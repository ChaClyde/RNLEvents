<?php

namespace App\VehicleBookings;

use Carbon\Carbon;

/**
 * Rates from FCU-EOMS-BO-001-D, effectivity October 1, 2025.
 * A slash on the printed sheet is stored as a separate destination with its own fare.
 */
final class VehicleUseSchedule
{
    public const MEAL_WITHIN_CAPIZ = 200.0;

    public const MEAL_OUTSIDE_CAPIZ = 300.0;

    /**
     * @return list<array{name: string, within_capiz: bool, basis: string, fare: float|null}>
     */
    public static function destinations(): array
    {
        $perPerson = [
            ['Caticlan', false, 240],
            ['Altavas', false, 80],
            ['Banga', false, 130],
            ['Batan', false, 110],
            ['Kalibo', false, 170],
            ['San Jose', false, 280],
            ['Lawaan', false, 260],
            ['Bailan', true, 60],
            ['Cuartero', true, 70],
            ['Dao', true, 65],
            ['Dumalag', true, 70],
            ['Dumarao', true, 85],
            ['Ivisan', true, 35],
            ['Jamindan', true, 100],
            ['Pres. Roxas (Lutod-lutod)', true, 70],
            ['Maayon', true, 70],
            ['Mambusao', true, 80],
            ['Panay', true, 40],
            ['Panitan', true, 30],
            ['Pilar', true, 80],
            ['Pontevedra', true, 55],
            ['Sapi-an', true, 70],
            ['Sigma', true, 60],
            ['Tapaz', true, 100],
            ['Timpas, Panitan', true, 50],
            ['Balasan', false, 90],
            ['Barotac Viejo (Camp HG)', false, 200],
            ['Batad', false, 140],
            ['Bingawan', false, 100],
            ['Dumangas', false, 130],
            ['Dumaguete', false, 350],
            ['Bacolod', false, 300],
            ['Kabankalan', false, 400],
            ['Estancia', false, 100],
            ['Iloilo City', false, 250],
            ['Leon / Oton', false, 200],
            ['Passi', false, 125],
            ['Pototan', false, 130],
            ['San Dionisio', false, 140],
            ['Carles', false, 100],
            ['San Enrique', false, 110],
        ];

        $rows = array_map(fn (array $row) => [
            'name' => $row[0],
            'within_capiz' => $row[1],
            'basis' => 'per_person',
            'fare' => (float) $row[2],
        ], $perPerson);

        $rows[] = [
            'name' => 'Roxas City and around',
            'within_capiz' => true,
            'basis' => 'whole_day',
            'fare' => null,
        ];
        $rows[] = [
            'name' => 'Vigil Service',
            'within_capiz' => true,
            'basis' => 'fuel_only',
            'fare' => null,
        ];

        return $rows;
    }

    public static function find(string $destination): ?array
    {
        $needle = self::normalize($destination);

        foreach (self::destinations() as $row) {
            if (self::normalize($row['name']) === $needle) {
                return $row;
            }
        }

        return null;
    }

    /**
     * Breakfast 7:00 AM, lunch 12:00 PM, and dinner 6:00 PM.
     * A meal is counted when the trip covers that time.
     *
     * @return array{area: string, meal_rate: float, meal_count: int, day_count: int, meals: list<array{name: string, days: int}>, driver_meal_amount: float}|null
     */
    public static function mealQuote(
        string $destination,
        string $travelDate,
        string $returnDate,
        string $departureTime = '08:00',
        string $returnTime = '17:00',
    ): ?array {
        $row = self::find($destination);

        if ($row === null) {
            return null;
        }

        $start = Carbon::parse($travelDate.' '.substr($departureTime, 0, 5));
        $end = Carbon::parse($returnDate.' '.substr($returnTime, 0, 5));

        if ($end->lt($start)) {
            return null;
        }

        $counts = [
            'Breakfast' => 0,
            'Lunch' => 0,
            'Dinner' => 0,
        ];
        $clocks = [
            'Breakfast' => '07:00',
            'Lunch' => '12:00',
            'Dinner' => '18:00',
        ];

        for ($day = $start->copy()->startOfDay(); $day->lte($end->copy()->startOfDay()); $day->addDay()) {
            foreach ($clocks as $name => $clock) {
                $moment = Carbon::parse($day->toDateString().' '.$clock);
                if ($moment->gte($start) && $moment->lte($end)) {
                    $counts[$name]++;
                }
            }
        }

        $meals = [];
        foreach ($counts as $name => $days) {
            if ($days > 0) {
                $meals[] = ['name' => $name, 'days' => $days];
            }
        }

        $mealCount = array_sum($counts);
        $rate = $row['within_capiz'] ? self::MEAL_WITHIN_CAPIZ : self::MEAL_OUTSIDE_CAPIZ;

        return [
            'area' => $row['within_capiz'] ? 'within_capiz' : 'outside_capiz',
            'meal_rate' => $rate,
            'meal_count' => $mealCount,
            'day_count' => self::days($travelDate, $returnDate),
            'meals' => $meals,
            'driver_meal_amount' => round($rate * $mealCount, 2),
        ];
    }

    /**
     * @return list<array{id: string, label: string, quantity: float, unit_amount: float, removable: bool}>
     */
    public static function outsideRoxas(string $destination): bool
    {
        $row = self::find($destination);

        return $row !== null && $row['within_capiz'] === false;
    }

    public static function vehicleFamily(?string $name): string
    {
        $name = self::normalize((string) $name);

        return match (true) {
            str_contains($name, 'hiace') || str_contains($name, 'hi ace') => 'hiace',
            str_contains($name, 'commuter') => 'commuter',
            str_contains($name, 'frontier') => 'frontier',
            str_contains($name, 'canter') => 'canter',
            default => 'other',
        };
    }

    public static function outsideSeats(?string $name): ?int
    {
        return match (self::vehicleFamily($name)) {
            'hiace' => 14,
            'commuter' => 12,
            default => null,
        };
    }

    public static function allowsOutsideRoxas(?string $name): bool
    {
        return self::outsideSeats($name) !== null;
    }

    public static function chargeLines(
        string $destination,
        string $travelDate,
        string $returnDate,
        int $passengers,
        string $departureTime = '08:00',
        string $returnTime = '17:00',
        ?string $vehicleName = null,
    ): array {
        $row = self::find($destination);

        if ($row === null) {
            return [];
        }

        $passengers = max(1, $passengers);
        $lines = [];

        if ($row['within_capiz'] === false) {
            $seats = self::outsideSeats($vehicleName);
            $seatText = $seats === null
                ? 'A Hi-Ace has 14 seats and a Commuter has 12 seats.'
                : 'This vehicle has '.$seats.' seats.';

            $lines[] = [
                'id' => 'vehicle_charge',
                'label' => 'Vehicle charge',
                'detail' => 'Outside Roxas is charged for every seat, whether or not they are all used. '.$seatText.' The total is ₱7,000.00.',
                'basis' => 'full_seats',
                'quantity' => 1,
                'unit_amount' => 7000.0,
                'seats' => $seats,
                'removable' => false,
            ];
        } elseif ($row['basis'] === 'per_person' && $row['fare'] !== null) {
            $lines[] = [
                'id' => 'vehicle_charge',
                'label' => 'Vehicle charge',
                'detail' => 'Within Roxas the vehicle is charged once for each passenger.',
                'basis' => 'per_person',
                'quantity' => $passengers,
                'unit_amount' => (float) $row['fare'],
                'removable' => false,
            ];
        }

        $nights = self::overnightNights($travelDate, $returnDate);
        if ($nights > 0) {
            $lines[] = [
                'id' => 'overnight',
                'label' => 'Overnight',
                'detail' => 'Overnight adds ₱1,000 for each night the vehicle is out.',
                'quantity' => $nights,
                'unit_amount' => 1000.0,
                'removable' => false,
            ];
        }

        return $lines;
    }

    public static function overnightNights(string $travelDate, string $returnDate): int
    {
        return max(0, self::days($travelDate, $returnDate) - 1);
    }

    public static function lineDetail(string $id): string
    {
        return match ($id) {
            'passenger_fare' => 'Passenger fare from the October 1, 2025 computation sheet. It is charged once for each passenger.',
            'fuel' => 'Default fuel is ₱400 for the whole vehicle on each travel day. This applies to every destination, inside and outside Roxas City. Vehicle Admin and Admin Approvals can change it. Later steps cannot.',
            'wear_tear' => 'Default wear and tear is ₱300 for the whole vehicle on each travel day. This applies to every destination, inside and outside Roxas City. Vehicle Admin and Admin Approvals can change it. Later steps cannot.',
            'fuel_open' => 'Default fuel is ₱400 for the whole vehicle on each travel day. Vehicle Admin and Admin Approvals can change it.',
            'wear_open' => 'Default wear and tear is ₱300 for the whole vehicle on each travel day. Vehicle Admin and Admin Approvals can change it.',
            'fuel_only' => 'Vigil service is marked Fuel Only on the sheet. No peso amount is printed, so this line starts at zero until Vehicle Admin or Admin Approvals enters the fuel cost.',
            'driver_meal' => 'Driver\'s meal allowance, paid directly to the driver. Within Capiz is ₱200 per meal. Outside Capiz is ₱300 per meal. Breakfast is counted at 7:00 AM, lunch at 12:00 PM, and dinner at 6:00 PM when the trip covers that time.',
            default => 'Additional charge. This amount is not printed on the October 1, 2025 fare sheet.',
        };
    }

    /**
     * Who last changed this line, and the amount it replaced.
     */
    public static function changeNote(array $line): ?string
    {
        if (empty($line['edited_by_name'])) {
            return null;
        }

        $when = !empty($line['edited_at'])
            ? Carbon::parse($line['edited_at'])->format('M j, Y g:i A')
            : 'time not recorded';
        $note = 'Edited by '.$line['edited_by_name'].' on '.$when.'.';

        if (!empty($line['previous_label']) && (string) $line['previous_label'] !== (string) ($line['label'] ?? '')) {
            $note .= ' Previous name: '.$line['previous_label'].'.';
        }

        if (isset($line['previous_amount']) && $line['previous_amount'] !== '' && $line['previous_amount'] !== null) {
            $note .= ' Previous amount: ₱'.number_format((float) $line['previous_amount'], 2).'.';
        } elseif (isset($line['previous_unit_amount']) && $line['previous_unit_amount'] !== '' && $line['previous_unit_amount'] !== null) {
            $note .= ' Previous price: ₱'.number_format((float) $line['previous_unit_amount'], 2).'.';
        }

        return $note;
    }

    /**
     * @return list<string>
     */
    public static function presentLine(array $line): array
    {
        $rows = self::describeStoredLine($line);
        $note = self::changeNote($line);
        if ($note !== null) {
            $rows[] = $note;
        }

        return $rows;
    }

    /**
     * @return list<string>
     */
    private static function describeStoredLine(array $line): array
    {
        $money = fn ($amount) => '₱'.number_format((float) $amount, 2);
        $quantity = (float) ($line['quantity'] ?? 0);
        $unit = (float) ($line['unit_amount'] ?? 0);
        $total = self::lineTotal($line);
        $id = (string) ($line['id'] ?? '');

        if ($id === 'vehicle_charge' || $id === 'passenger_fare') {
            $fullSeats = ($line['basis'] ?? null) === 'full_seats'
                || ($id === 'vehicle_charge'
                    && ($line['basis'] ?? null) !== 'per_person'
                    && abs($unit - 7000) < 0.01
                    && abs($quantity - 1) < 0.01);

            if ($fullSeats) {
                $seats = $line['seats'] ?? null;
                $seatText = $seats
                    ? 'This vehicle has '.$seats.' seats.'
                    : 'A Hi-Ace has 14 seats and a Commuter has 12 seats.';

                return [
                    'Outside Roxas is charged for every seat, whether or not they are all used.',
                    $seatText,
                    'Total: '.$money($total),
                ];
            }

            return [
                'Charge per person: '.$money($unit),
                'Number of passengers: '.rtrim(rtrim(number_format($quantity, 2), '0'), '.'),
                'Total: '.$money($total),
            ];
        }

        if ($id === 'overnight') {
            $nights = rtrim(rtrim(number_format($quantity, 2), '0'), '.');

            return [
                'Overnight: '.$money($unit).' per night',
                'Nights: '.$nights,
                'Total: '.$money($total),
            ];
        }

        if ($id === 'fuel' || $id === 'wear_tear') {
            $name = $id === 'fuel' ? 'Fuel' : 'Wear and tear';
            $default = (float) ($line['default_unit_amount'] ?? ($id === 'fuel' ? 400 : 300));

            return [
                $name.': '.$money($unit).' for the whole vehicle',
                'Default: '.$money($default).' per travel day, for every destination',
                'Travel days: '.rtrim(rtrim(number_format($quantity, 2), '0'), '.'),
                'Total: '.$money($total),
            ];
        }

        if ($id === 'driver_meal') {
            $storedRate = (float) ($line['meal_rate'] ?? $unit);
            $rate = abs($storedRate - $unit) > 0.001 ? $unit : $storedRate;
            $meals = is_array($line['meal_breakdown'] ?? null) ? $line['meal_breakdown'] : [];
            $rows = ['Rate: '.$money($rate).' per meal'];

            if ($meals === []) {
                $rows[] = 'No breakfast, lunch, or dinner falls within this schedule.';
                $rows[] = 'Total: '.$money($total);

                return $rows;
            }

            $dayCounts = array_map(fn ($item) => (int) ($item['days'] ?? 0), $meals);
            $sameDays = count(array_unique($dayCounts)) === 1;
            $names = implode(' and ', array_map(fn ($item) => $item['name'] ?? 'Meal', $meals));

            if ($sameDays) {
                $perDay = count($meals);
                $daily = $rate * $perDay;
                $rows[] = $names;
                $rows[] = $money($rate).' × '.$perDay.' = '.$money($daily).' per day';
                $rows[] = $money($daily).' × '.$dayCounts[0].' day'.($dayCounts[0] === 1 ? '' : 's');
            } else {
                foreach ($meals as $item) {
                    $days = (int) ($item['days'] ?? 0);
                    $rows[] = ($item['name'] ?? 'Meal').': '.$money($rate).' × '.$days.' day'.($days === 1 ? '' : 's').' = '.$money($rate * $days);
                }
            }

            $rows[] = 'Total: '.$money($total);

            return $rows;
        }

        if (!empty($line['removable'])) {
            $rows = [
                'Name: '.($line['label'] ?? 'Additional charge'),
                'Quantity: '.rtrim(rtrim(number_format($quantity, 2), '0'), '.'),
                'Price: '.$money($unit),
                'Total: '.$money($total),
            ];
            if (!empty($line['added_by_name'])) {
                $when = !empty($line['added_at'])
                    ? Carbon::parse($line['added_at'])->format('M j, Y g:i A')
                    : 'time not recorded';
                $rows[] = 'Added by '.$line['added_by_name'].' on '.$when;
            }

            return $rows;
        }

        return [
            ($line['label'] ?? 'Charge').': '.$money($unit).' × '.rtrim(rtrim(number_format($quantity, 2), '0'), '.').' = '.$money($total),
        ];
    }

    public static function lineTotal(array $line): float
    {
        return round(((float) $line['quantity']) * ((float) $line['unit_amount']), 2);
    }

    /**
     * @param  list<array{quantity: float|int, unit_amount: float|int}>  $lines
     */
    public static function total(array $lines): float
    {
        $sum = 0.0;
        foreach ($lines as $line) {
            $sum += self::lineTotal($line);
        }

        return round($sum, 2);
    }

    public static function seatingNote(?string $vehicleName): ?string
    {
        $name = self::normalize((string) $vehicleName);

        return match (true) {
            str_contains($name, 'urvan') => 'Official seating: 14 passengers.',
            str_contains($name, 'hiace'), str_contains($name, 'hi ace') => 'Official seating: 14 passengers.',
            str_contains($name, 'crosswind') => 'Official seating: 8 passengers.',
            str_contains($name, 'canter') => 'Official seating: 3 passengers plus 11 in the back.',
            str_contains($name, 'frontier') => 'Official seating: 4 passengers plus 5 in the back.',
            str_contains($name, 'commuter') => 'Official seating: 12 passengers.',
            default => null,
        };
    }

    private static function days(string $travelDate, string $returnDate): int
    {
        $start = strtotime($travelDate);
        $end = strtotime($returnDate);

        if ($start === false || $end === false || $end < $start) {
            return 1;
        }

        return (int) floor(($end - $start) / 86400) + 1;
    }

    private static function normalize(string $value): string
    {
        $value = strtolower(trim($value));
        $value = preg_replace('/[^a-z0-9]+/', ' ', $value) ?? $value;

        return trim(preg_replace('/\s+/', ' ', $value) ?? $value);
    }
}
