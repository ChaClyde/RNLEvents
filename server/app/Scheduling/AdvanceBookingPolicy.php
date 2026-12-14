<?php

namespace App\Scheduling;

use App\Models\SystemSetting;
use Carbon\Carbon;

final class AdvanceBookingPolicy
{
    public const MINIMUM_DAYS = 2;

    public const HISTORY_START = '2026-09-01';

    public const HISTORY_END = '2026-12-31';

    public const MESSAGE = 'Book at least 2 days before the event. Same-day and next-day bookings are not allowed.';

    public const HISTORY_MESSAGE = 'Past records can be entered from September 1, 2026 through today.';

    public function leadDays(): int
    {
        $days = SystemSetting::current()['booking']['min_lead_days'] ?? self::MINIMUM_DAYS;

        return max(0, (int) $days);
    }

    public function advanceDays(): int
    {
        $days = SystemSetting::current()['booking']['max_advance_days'] ?? 90;

        return max(1, (int) $days);
    }

    public function earliestDate(?Carbon $today = null): string
    {
        return ($today ?? Carbon::today())->startOfDay()
            ->addDays($this->leadDays())
            ->toDateString();
    }

    public function latestDate(?Carbon $today = null): string
    {
        return ($today ?? Carbon::today())->startOfDay()
            ->addDays($this->advanceDays())
            ->toDateString();
    }

    public function blackoutLabel(string $date): ?string
    {
        $value = substr($date, 0, 10);
        $rows = SystemSetting::current()['blackout_dates'] ?? [];

        if (!is_array($rows)) {
            return null;
        }

        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }

            if (substr((string) ($row['date'] ?? ''), 0, 10) !== $value) {
                continue;
            }

            $label = trim((string) ($row['label'] ?? ''));

            return $label !== '' ? $label : 'Blackout date';
        }

        return null;
    }

    public function accepts(string $date, ?Carbon $today = null, bool $historyBypass = false): bool
    {
        $today = ($today ?? Carbon::today())->startOfDay();
        $day = Carbon::parse(substr($date, 0, 10))->startOfDay();
        $value = $day->toDateString();

        if ($value < self::HISTORY_START) {
            return false;
        }

        // A blackout date stays closed, including Super Admin special bookings.
        if ($this->blackoutLabel($value) !== null) {
            return false;
        }

        // Super Admin special bookings keep the existing window through December 31, 2026.
        if ($historyBypass && $value <= self::HISTORY_END) {
            return true;
        }

        if ($day->lte($today)) {
            return true;
        }

        return $day->gte($today->copy()->addDays($this->leadDays()))
            && $day->lte($today->copy()->addDays($this->advanceDays()));
    }

    public function messageFor(string $date, ?Carbon $today = null, bool $historyBypass = false): ?string
    {
        if ($this->accepts($date, $today, $historyBypass)) {
            return null;
        }

        $today = ($today ?? Carbon::today())->startOfDay();
        $day = Carbon::parse(substr($date, 0, 10))->startOfDay();
        $label = $day->format('D, M j, Y');

        if ($day->toDateString() < self::HISTORY_START) {
            return $label.' is before the records window. '.self::HISTORY_MESSAGE;
        }

        $closed = $this->blackoutLabel($day->toDateString());
        if ($closed !== null) {
            return $label.' is a blackout date ('.$closed.'). No event or trip can be booked that day.';
        }

        if ($day->gt($today->copy()->addDays($this->advanceDays()))) {
            $days = $this->advanceDays();
            $word = $days === 1 ? 'day' : 'days';

            return $label.' is too far ahead. Bookings can be made up to '.$days.' '.$word.' ahead.';
        }

        $lead = $this->leadDays();
        $word = $lead === 1 ? 'day' : 'days';

        return $label.' is too soon. Book at least '.$lead.' '.$word.' before the event.';
    }

    public function rule(bool $historyBypass = false): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) use ($historyBypass): void {
            if (!is_string($value) || $value === '') {
                return;
            }

            $message = $this->messageFor($value, null, $historyBypass);
            if ($message !== null) {
                $fail($message);
            }
        };
    }

    /**
     * @param  list<array{date: string, time_start?: string, time_end?: string}>  $occurrences
     * @return list<string>
     */
    public function violations(array $occurrences, bool $historyBypass = false): array
    {
        $messages = [];

        foreach ($occurrences as $occurrence) {
            $date = substr((string) $occurrence['date'], 0, 10);
            $message = $this->messageFor($date, null, $historyBypass);

            if ($message !== null) {
                $messages[] = $message;
            }
        }

        if (count($messages) <= 3) {
            return $messages;
        }

        $extra = count($messages) - 3;

        return array_merge(array_slice($messages, 0, 3), [
            "and {$extra} more date(s) are outside the booking window.",
        ]);
    }
}
