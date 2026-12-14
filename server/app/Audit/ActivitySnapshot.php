<?php

namespace App\Audit;

use App\Models\EventBooking;
use App\Models\User;
use App\Models\VehicleBooking;
use App\Permissions\ApprovalStage;
use Illuminate\Database\Eloquent\Model;

class ActivitySnapshot
{
    public static function eventBooking(EventBooking $booking): array
    {
        $booking->loadMissing([
            'venue',
            'office',
            'requester',
            'schedules',
            'resources',
            'feeSnapshot.lines',
        ]);

        $schedules = $booking->schedules
            ->sortBy('schedule_date')
            ->map(function ($schedule) {
                $date = $schedule->schedule_date?->format('M j, Y') ?? '';
                $start = $schedule->time_start_label ?: substr((string) $schedule->time_start, 0, 5);
                $end = $schedule->time_end_label ?: substr((string) $schedule->time_end, 0, 5);

                return trim("{$date} {$start} – {$end}");
            })
            ->filter()
            ->values()
            ->all();

        $resources = $booking->resources
            ->map(fn ($resource) => trim($resource->resource_name.' × '.$resource->quantity))
            ->filter()
            ->values()
            ->all();

        $fees = $booking->feeSnapshot?->lines
            ?->sortBy('sort_order')
            ->map(fn ($line) => trim($line->label.' · '.$line->quantity.' × '.$line->unit_amount.' = '.$line->line_amount))
            ->values()
            ->all() ?? [];

        return array_filter([
            'Purpose' => $booking->purpose,
            'Description' => $booking->description,
            'Venue' => $booking->venue?->venue,
            'Office' => $booking->office?->office_name,
            'Requested by' => $booking->requester?->full_name ?: $booking->requested_by,
            'Email' => $booking->email,
            'Contact' => $booking->tel_number,
            'Schedule' => $booking->schedule_type,
            'From' => self::date($booking->date_start),
            'To' => self::date($booking->date_end),
            'Time' => trim(($booking->time_start_label ?: '').' – '.($booking->time_end_label ?: ''), ' –'),
            'Days' => $booking->number_of_days,
            'Expected attendees' => $booking->expected_attendees,
            'University-wide' => $booking->university_wide_activity ? 'Yes' : 'No',
            'Dates' => $schedules,
            'Resources' => $resources,
            'Fees' => $fees,
            'Status' => $booking->status,
            'Approval stage' => self::stage($booking->approval_stage),
            'Remarks' => $booking->approval_remarks,
            'Cancellation reason' => $booking->cancellation_reason,
        ], fn ($value) => $value !== null && $value !== '' && $value !== []);
    }

    public static function vehicleBooking(VehicleBooking $booking): array
    {
        $booking->loadMissing(['office', 'requester', 'vehicle', 'driver']);

        $charges = collect($booking->charge_lines ?? [])
            ->map(function ($line) {
                if (! is_array($line)) {
                    return null;
                }
                $total = round(((float) ($line['quantity'] ?? 0)) * ((float) ($line['unit_amount'] ?? 0)), 2);
                $who = $line['added_by_name'] ?? null;
                $text = trim(($line['label'] ?? 'Charge').' · '.($line['quantity'] ?? 0).' × '.($line['unit_amount'] ?? 0).' = '.$total);
                if ($who) {
                    $text .= ' · added by '.$who;
                }
                if (! empty($line['edited_by_name'])) {
                    $from = $line['previous_amount'] ?? $line['previous_unit_amount'] ?? 'the previous amount';
                    $text .= ' · edited by '.$line['edited_by_name'].' from '.$from;
                }

                return $text;
            })
            ->filter()
            ->values()
            ->all();

        return array_filter([
            'Destination' => $booking->destination,
            'Address' => $booking->destination_address,
            'Purpose' => $booking->purpose,
            'Remarks' => $booking->remarks,
            'Office' => $booking->office?->office_name,
            'Requested by' => $booking->requester?->full_name ?: $booking->requested_by,
            'Email' => $booking->email,
            'Contact' => $booking->tel_number,
            'Travel date' => self::date($booking->travel_date),
            'Departure' => substr((string) $booking->departure_time, 0, 5),
            'Return date' => self::date($booking->expected_return_date),
            'Return time' => substr((string) $booking->expected_return_time, 0, 5),
            'Passengers' => $booking->passenger_count,
            'Passenger details' => $booking->passenger_details,
            'Vehicle' => $booking->vehicle?->vehicle_name,
            'Driver' => $booking->driver?->driver_name,
            'Charges' => $charges,
            'Charge total' => $booking->charge_total,
            'Status' => $booking->status,
            'Approval stage' => self::stage($booking->approval_stage),
            'Approval remarks' => $booking->approval_remarks,
            'Cancellation reason' => $booking->cancellation_reason,
        ], fn ($value) => $value !== null && $value !== '' && $value !== []);
    }

    public static function approval(string $decision, string $stage, ?string $remarks, array $booking): array
    {
        return array_filter([
            'Decision' => $decision,
            'Stage' => self::stage($stage),
            'Remarks' => $remarks,
            'Booking' => $booking,
        ], fn ($value) => $value !== null && $value !== '' && $value !== []);
    }

    public static function model(Model $model, bool $changedPassword = false): array
    {
        $hidden = ['password', 'two_factor_secret', 'remember_token', 'requester_signature_path', 'signature_path'];
        $skip = ['updated_at', 'created_at', 'last_activity_at', 'last_login_at'];
        $snapshot = [];

        foreach ($model->attributesToArray() as $key => $value) {
            if (in_array($key, $hidden, true) || in_array($key, $skip, true)) {
                continue;
            }
            $snapshot[ucfirst(str_replace('_', ' ', $key))] = self::plain($value);
        }

        if ($model instanceof User) {
            $snapshot['Name'] = $model->full_name;
            unset($snapshot['First name'], $snapshot['Middle name'], $snapshot['Last name'], $snapshot['Suffix name']);
        }

        if ($changedPassword) {
            $snapshot['Password'] = 'Changed';
        }

        return $snapshot;
    }

    public static function stage(?string $stage): ?string
    {
        return match ($stage) {
            ApprovalStage::OFFICE_HEAD => 'Office Head / Dean / Advisers',
            ApprovalStage::EVENT_ADMIN => 'Event Admin',
            ApprovalStage::EVENT_APPROVAL => 'Budget Approvals',
            ApprovalStage::VP_FINANCE => 'Financial Approval',
            ApprovalStage::VEHICLE_ADMIN => 'Vehicle Admin',
            ApprovalStage::VEHICLE_APPROVAL => 'Budget Approvals',
            ApprovalStage::OIC_BUDGET => 'OIC, Accounting/Budgeting Office',
            ApprovalStage::SUPER_ADMIN => 'Super Admin',
            default => $stage,
        };
    }

    private static function date(mixed $value): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('M j, Y');
        }

        return is_string($value) && $value !== '' ? $value : null;
    }

    private static function plain(mixed $value): mixed
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('M j, Y g:i A');
        }

        if (is_bool($value)) {
            return $value ? 'Yes' : 'No';
        }

        return $value;
    }
}
