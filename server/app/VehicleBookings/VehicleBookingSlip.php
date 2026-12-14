<?php

namespace App\VehicleBookings;

use App\Models\VehicleBooking;
use App\Models\VehicleBookingApproval;
use App\Models\VehicleBookingAttachment;
use App\Permissions\ApprovalStage;
use App\Scheduling\TimeFormat;
use App\Signatures\SignatureStorage;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use setasign\Fpdi\Fpdi;
use Throwable;

final class VehicleBookingSlip
{
    public static function response(VehicleBooking $booking, string $disposition): Response
    {
        $pdf = Pdf::loadView('vehicle-bookings.slip', [
            'slip' => self::data($booking),
        ])
            ->setPaper('a4', 'portrait')
            ->setOption('isRemoteEnabled', false)
            ->setOption('isPhpEnabled', false)
            ->setOption('defaultFont', 'DejaVu Sans');

        $filename = 'FCU-Vehicle-Booking-Slip-'.$booking->vehicle_booking_id.'.pdf';
        $document = self::appendLetter($booking, $pdf->output());

        return response($document, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => $disposition.'; filename="'.$filename.'"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function data(VehicleBooking $booking): array
    {
        $booking->loadMissing(['office', 'vehicle', 'driver', 'approvals.approver', 'attachments']);

        $labels = [
            ApprovalStage::OFFICE_HEAD => 'Unit Head',
            ApprovalStage::VEHICLE_ADMIN => 'Vehicle Admin',
            ApprovalStage::VEHICLE_APPROVAL => 'Budget Approvals',
            ApprovalStage::OIC_BUDGET => 'OIC, Accounting/Budgeting Office',
            ApprovalStage::SUPER_ADMIN => 'Super Admin',
        ];

        $stages = [];
        foreach (ApprovalStage::vehiclePipelineFor((bool) $booking->emergency_bypass) as $stage) {
            $decision = $booking->approvals->firstWhere('approval_stage', $stage);
            $stages[] = self::stageRow($labels[$stage] ?? $stage, $decision);
        }

        $lines = collect($booking->charge_lines ?? [])->map(function ($line) {
            if (!is_array($line)) {
                return null;
            }

            $quantity = (float) ($line['quantity'] ?? 0);
            $unit = (float) ($line['unit_amount'] ?? 0);
            $note = VehicleUseSchedule::changeNote($line);
            if ($note === null && !empty($line['removable']) && !empty($line['added_by_name'])) {
                $when = !empty($line['added_at'])
                    ? \Carbon\Carbon::parse($line['added_at'])->format('M j, Y g:i A')
                    : 'time not recorded';
                $note = 'Added by '.$line['added_by_name'].' on '.$when.'.';
            }

            return [
                'label' => (string) ($line['label'] ?? 'Charge'),
                'rows' => VehicleUseSchedule::presentLine($line),
                'note' => $note,
                'detail' => implode(' ', VehicleUseSchedule::presentLine($line)),
                'quantity' => number_format($quantity, 2),
                'unit_amount' => number_format($unit, 2),
                'amount' => number_format(round($quantity * $unit, 2), 2),
            ];
        })->filter()->values()->all();

        $vehicle = $booking->vehicle;
        $vehicleLabel = $vehicle
            ? trim($vehicle->vehicle_name.($vehicle->plate_number ? ' · '.$vehicle->plate_number : ''))
            : 'Not assigned';

        return [
            'organization' => 'Filamer Christian University , Inc.',
            'title' => 'Permission for the Use of Vehicle',
            'booking_id' => $booking->vehicle_booking_id,
            'generated_at' => now()->format('M j, Y g:i A'),
            'status' => ucfirst((string) $booking->status),
            'approved_at' => self::approvedAt($booking),
            'current_stage' => $labels[$booking->approval_stage] ?? (string) $booking->approval_stage,
            'date_schedule' => self::dateSpan($booking),
            'number_of_days' => self::dayCount($booking),
            'time_start' => TimeFormat::label($booking->departure_time),
            'time_end' => TimeFormat::label($booking->expected_return_time),
            'time_range' => TimeFormat::range($booking->departure_time, $booking->expected_return_time),
            'requested_by' => $booking->requested_by,
            'requester_signer_name' => $booking->requester_signer_name,
            'requester_signer_position' => $booking->requester_signer_position,
            'requester_signature_uri' => SignatureStorage::fileDataUri(
                SignatureStorage::APPROVAL_DISK,
                $booking->requester_signature_path,
                $booking->requester_signature_mime,
            ),
            'office' => $booking->office->office_name ?? null,
            'email' => $booking->email,
            'telephone' => $booking->tel_number,
            'destination' => $booking->destination,
            'destination_address' => $booking->destination_address,
            'purpose' => $booking->purpose,
            'remarks' => $booking->remarks,
            'travel' => trim(
                ($booking->travel_date?->format('M j, Y') ?? '')
                .' '.substr((string) $booking->departure_time, 0, 5)
                .' to '
                .($booking->expected_return_date?->format('M j, Y') ?? '')
                .' '.substr((string) $booking->expected_return_time, 0, 5)
            ),
            'passengers' => $booking->passenger_count,
            'passenger_details' => $booking->passenger_details,
            'vehicle' => $vehicleLabel,
            'driver' => $booking->driver->driver_name ?? 'Not assigned',
            'seating' => VehicleUseSchedule::seatingNote($vehicle?->vehicle_name),
            'charges' => $lines,
            'charge_total' => $booking->charge_total !== null
                ? number_format((float) $booking->charge_total, 2)
                : null,
            'letters' => $booking->attachments->pluck('original_filename')->filter()->values()->all(),
            'letter_image' => self::letterImage($booking),
            'stages' => $stages,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function approvedAt(VehicleBooking $booking): ?string
    {
        if ($booking->status !== 'approved') {
            return null;
        }

        $decision = $booking->approvals
            ->filter(fn (VehicleBookingApproval $row) => $row->approval_stage === ApprovalStage::SUPER_ADMIN
                && $row->action === 'approved')
            ->sortByDesc(fn (VehicleBookingApproval $row) => $row->created_at)
            ->first();

        return $decision?->created_at?->format('M j, Y g:i A');
    }

    private static function dateSpan(VehicleBooking $booking): string
    {
        $start = $booking->travel_date?->format('M j, Y');
        $end = $booking->expected_return_date?->format('M j, Y');

        if ($start && $end && $start !== $end) {
            return $start.' – '.$end;
        }

        return $start ?: 'Not recorded';
    }

    private static function dayCount(VehicleBooking $booking): int
    {
        $start = $booking->travel_date?->copy()?->startOfDay();
        $end = ($booking->expected_return_date ?? $booking->travel_date)?->copy()?->startOfDay();

        if ($start === null || $end === null) {
            return 1;
        }

        return max(1, (int) $start->diffInDays($end) + 1);
    }

    private static function stageRow(string $label, ?VehicleBookingApproval $decision): array
    {
        return [
            'label' => $label,
            'action' => $decision?->action ? ucfirst((string) $decision->action) : 'Waiting',
            'name' => $decision?->signer_name ?: $decision?->approver?->full_name,
            'position' => $decision?->signer_position,
            'remarks' => $decision?->remarks,
            'decided_at' => $decision?->created_at?->format('M j, Y g:i A'),
            'signature_uri' => $decision
                ? SignatureStorage::fileDataUri(
                    SignatureStorage::APPROVAL_DISK,
                    $decision->signature_path,
                    $decision->signature_mime,
                )
                : null,
        ];
    }

    private static function letter(VehicleBooking $booking): ?VehicleBookingAttachment
    {
        return $booking->attachments->first(
            fn (VehicleBookingAttachment $row) => $row->attachment_type === VehicleBookingAttachment::TYPE_LETTER
        );
    }

    private static function letterImage(VehicleBooking $booking): ?string
    {
        $letter = self::letter($booking);
        if ($letter === null) {
            return null;
        }

        $mime = strtolower((string) $letter->mime_type);
        if (!in_array($mime, ['image/jpeg', 'image/jpg', 'image/png'], true)) {
            return null;
        }

        $disk = Storage::disk('vehicle_booking_attachments');
        if (!$disk->exists($letter->stored_path)) {
            return null;
        }

        return 'data:'.$mime.';base64,'.base64_encode($disk->get($letter->stored_path));
    }

    private static function appendLetter(VehicleBooking $booking, string $slipPdf): string
    {
        $letter = self::letter($booking);
        if ($letter === null || strtolower((string) $letter->mime_type) !== 'application/pdf') {
            return $slipPdf;
        }

        $path = Storage::disk('vehicle_booking_attachments')->path($letter->stored_path);
        if (!is_file($path)) {
            return $slipPdf;
        }

        $temp = tempnam(sys_get_temp_dir(), 'filsched-slip-');
        if ($temp === false) {
            return $slipPdf;
        }

        file_put_contents($temp, $slipPdf);

        try {
            $pdf = new Fpdi();
            foreach ([$temp, $path] as $file) {
                $count = $pdf->setSourceFile($file);
                for ($page = 1; $page <= $count; $page++) {
                    $template = $pdf->importPage($page);
                    $size = $pdf->getTemplateSize($template);
                    $pdf->AddPage($size['orientation'], [$size['width'], $size['height']]);
                    $pdf->useTemplate($template);
                }
            }

            return $pdf->Output('S');
        } catch (Throwable $error) {
            report($error);

            return $slipPdf;
        } finally {
            @unlink($temp);
        }
    }
}
