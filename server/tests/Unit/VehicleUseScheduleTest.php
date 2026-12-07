<?php

namespace Tests\Unit;

use App\VehicleBookings\VehicleUseSchedule;
use PHPUnit\Framework\TestCase;

class VehicleUseScheduleTest extends TestCase
{
    public function test_meal_allowance_follows_the_printed_sheet(): void
    {
        $within = VehicleUseSchedule::mealQuote('Roxas City and around', '2026-11-25', '2026-11-25');
        $outside = VehicleUseSchedule::mealQuote('Iloilo City', '2026-11-25', '2026-11-26', '08:00', '17:00');
        $meals = VehicleUseSchedule::mealQuote('Bailan', '2026-11-25', '2026-11-25', '11:00', '19:00');

        $this->assertSame(200.0, $within['meal_rate']);
        $this->assertSame(200.0, $within['driver_meal_amount']);
        $this->assertSame(300.0, $outside['meal_rate']);
        $this->assertSame(1200.0, $outside['driver_meal_amount']);
        $this->assertSame(2, $meals['meal_count']);
        $this->assertSame(400.0, $meals['driver_meal_amount']);
        $bailan = VehicleUseSchedule::chargeLines('Bailan', '2026-11-25', '2026-11-25', 4);
        $this->assertSame(240.0, VehicleUseSchedule::total($bailan));
        $this->assertSame(['vehicle_charge'], array_column($bailan, 'id'));
        $this->assertSame(60.0, $bailan[0]['unit_amount']);
        $this->assertSame(4, $bailan[0]['quantity']);
        $vigil = VehicleUseSchedule::chargeLines('Vigil Service', '2026-11-25', '2026-11-25', 1);
        $this->assertSame([], $vigil);
        $roxas = VehicleUseSchedule::chargeLines('Roxas City and around', '2026-11-25', '2026-11-25', 4);
        $this->assertSame([], $roxas);
        $iloilo = VehicleUseSchedule::chargeLines('Iloilo City', '2026-11-25', '2026-11-25', 3, '08:00', '17:00', 'Hi-Ace');
        $this->assertSame(7000.0, VehicleUseSchedule::total($iloilo));
        $this->assertSame(14, $iloilo[0]['seats']);
        $commuter = VehicleUseSchedule::chargeLines('Iloilo City', '2026-11-25', '2026-11-25', 2, '08:00', '17:00', 'Commuter');
        $this->assertSame(12, $commuter[0]['seats']);
        $this->assertSame(7000.0, VehicleUseSchedule::total($commuter));
        $overnight = VehicleUseSchedule::chargeLines('Bailan', '2026-11-25', '2026-11-27', 4);
        $this->assertSame(['vehicle_charge', 'overnight'], array_column($overnight, 'id'));
        $this->assertSame(2, $overnight[1]['quantity']);
        $this->assertSame(1000.0, $overnight[1]['unit_amount']);
        $this->assertSame(2240.0, VehicleUseSchedule::total($overnight));
        $roxasNight = VehicleUseSchedule::chargeLines('Roxas City and around', '2026-11-25', '2026-11-26', 4);
        $this->assertSame(['overnight'], array_column($roxasNight, 'id'));
        $this->assertSame(1000.0, VehicleUseSchedule::total($roxasNight));
        $this->assertFalse(VehicleUseSchedule::allowsOutsideRoxas('Frontier'));
        $this->assertFalse(VehicleUseSchedule::allowsOutsideRoxas('Canter'));
        $this->assertTrue(VehicleUseSchedule::allowsOutsideRoxas('Hi-Ace'));
        $edited = VehicleUseSchedule::presentLine([
            'id' => 'fuel',
            'quantity' => 1,
            'unit_amount' => 550,
            'default_unit_amount' => 400,
            'edited_by_name' => 'Vehicle Admin',
            'edited_at' => '2026-11-29T09:15:00+08:00',
            'previous_unit_amount' => 400,
        ]);
        $this->assertTrue(collect($edited)->contains(fn ($row) => str_contains($row, 'Edited by Vehicle Admin')));
        $this->assertSame('Official seating: 14 passengers.', VehicleUseSchedule::seatingNote('FCU Urvan'));
    }
}
