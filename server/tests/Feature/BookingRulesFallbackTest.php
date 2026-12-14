<?php

namespace Tests\Feature;

use App\Models\Office;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use App\Scheduling\AdvanceBookingPolicy;
use Carbon\Carbon;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class BookingRulesFallbackTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->seed(RoleSeeder::class);
    }

    public function test_booking_rules_and_trip_dates_survive_a_missing_settings_table(): void
    {
        Schema::drop('tbl_system_settings');

        $settings = SystemSetting::current();

        $this->assertSame(2, $settings['booking']['min_lead_days']);
        $this->assertSame(90, $settings['booking']['max_advance_days']);
        $this->assertSame([], $settings['blackout_dates']);

        $policy = app(AdvanceBookingPolicy::class);
        $this->assertNull($policy->messageFor('2026-09-01', Carbon::parse('2026-12-13'), true));

        $office = Office::create([
            'office_code' => 'BR-A',
            'office_name' => 'Booking Rules Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);
        $role = Role::where('slug', Role::SUPER_ADMIN)->firstOrFail();
        $user = User::create([
            'first_name' => 'Rules',
            'last_name' => 'Admin',
            'email' => 'rules-admin@example.com',
            'username' => 'rules-admin',
            'password' => Hash::make('password'),
            'office_id' => $office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);

        $this->actingAs($user, 'web')
            ->getJson('/api/booking-rules')
            ->assertOk()
            ->assertJsonPath('data.min_lead_days', 2)
            ->assertJsonPath('data.max_advance_days', 90)
            ->assertJsonPath('data.blackout_dates', []);
    }
}
