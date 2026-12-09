<?php

namespace App\Scheduling;

use Carbon\Carbon;

final class AdvanceBookingPolicy
{
    public const MINIMUM_DAYS = 2;

    public const HISTORY_START = '2026-09-01';

    public const HISTORY_END = '2026-12-31';

    public const MESSAGE = 'Book at least 2 days before the event. Same-day and next-day bookings are not allowed.';

    public const HISTORY_MESSAGE = 'Past records can be entered from September 1, 2026 through today.';

    public function earliestDate(?Carbon $today = null): string
    {
        return ($today ?? Carbon::today())->startOfDay()
            ->addDays(self::MINIMUM_DAYS)
            ->toDateString();
    }

    public function accepts(string $date, ?Carbon $today = null, bool $historyBypass = false): bool
    {
        $today = ($today ?? Carbon::today())->startOfDay();
        $day = Carbon::parse(substr($date, 0, 10))->startOfDay();
        $value = $day->toDateString();

        if ($value < self::HISTORY_START) {
            return false;
        }

        if ($historyBypass && $value <= self::HISTORY_END) {
            return true;
        }

        if ($day->lte($today)) {
            return true;
        }

        return $day->gte($today->copy()->addDays(self::MINIMUM_DAYS));
    }

    public function messageFor(string $date, ?Carbon $today = null, bool $historyBypass = false): ?string
    {
        if ($this->accepts($date, $today, $historyBypass)) {
            return null;
        }

        $day = Carbon::parse(substr($date, 0, 10))->startOfDay();
        $label = $day->format('D, M j, Y');

        if ($day->toDateString() < self::HISTORY_START) {
            return $label.' is before the records window. '.self::HISTORY_MESSAGE;
        }

        return $label.' is too soon. '.self::MESSAGE;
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
    public function violations(array $occurrences): array
    {
        $messages = [];

        foreach ($occurrences as $occurrence) {
            $date = substr((string) $occurrence['date'], 0, 10);
            $message = $this->messageFor($date);

            if ($message !== null) {
                $messages[] = $message;
            }
        }

        if (count($messages) <= 3) {
            return $messages;
        }

        $extra = count($messages) - 3;

        return array_merge(array_slice($messages, 0, 3), [
            "and {$extra} more date(s) are inside the 2-day advance period.",
        ]);
    }
}
