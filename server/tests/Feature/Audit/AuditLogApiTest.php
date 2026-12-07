<?php

namespace Tests\Feature\Audit;

use App\Models\AuditLog;
use App\Models\Office;
use App\Models\Vehicle;
use App\Models\Venue;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuditLogApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->seed(RoleSeeder::class);
    }

    public function test_edits_keep_the_previous_and_current_values(): void
    {
        $office = Office::create([
            'office_code' => 'AUD',
            'office_name' => 'Audit Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);

        $office->update(['office_name' => 'Renamed Office']);

        $log = AuditLog::query()
            ->where('action', 'updated')
            ->where('subject_id', (string) $office->office_id)
            ->first();

        $this->assertNotNull($log);
        $this->assertSame('Audit Office', $log->before['Office name']);
        $this->assertSame('Renamed Office', $log->after['Office name']);
        $this->assertArrayHasKey('Office code', $log->before);
        $this->assertArrayHasKey('Office code', $log->after);
        $this->assertNotNull($log->created_at);
    }

    public function test_editing_a_venue_keeps_its_facility_list(): void
    {
        $venue = Venue::create([
            'venue' => 'Audit Hall',
            'description' => 'Hall',
            'capacity' => 40,
            'location' => 'Campus',
            'facilities' => ['Chairs'],
            'status' => 'available',
            'is_deleted' => false,
        ]);

        $venue->update([
            'venue' => 'Audit Hall Updated',
            'facilities' => ['Chairs', 'Sound'],
        ]);

        $log = AuditLog::query()
            ->where('action', 'updated')
            ->where('subject_id', (string) $venue->venue_id)
            ->first();

        $this->assertNotNull($log);
        $this->assertSame(['Chairs'], $log->before['Facilities']);
        $this->assertSame(['Chairs', 'Sound'], $log->after['Facilities']);

        $venue->update(['is_deleted' => true]);

        $this->assertTrue($venue->fresh()->is_deleted);
    }

    public function test_adding_a_vehicle_is_not_logged_until_it_is_part_of_an_edit(): void
    {
        $vehicle = Vehicle::create([
            'vehicle_name' => 'Campus Van',
            'plate_number' => 'AUD-100',
            'vehicle_type' => 'Van',
            'capacity' => 12,
            'status' => 'available',
            'is_deleted' => false,
        ]);

        $this->assertFalse(
            AuditLog::query()->where('action', 'created')->where('module', 'Vehicle')->exists()
        );

        $vehicle->update(['vehicle_name' => 'Campus Van 2']);

        $log = AuditLog::query()->where('action', 'updated')->where('module', 'Vehicle')->first();
        $this->assertNotNull($log);
        $this->assertSame('Campus Van', $log->before['Vehicle name']);
        $this->assertSame('Campus Van 2', $log->after['Vehicle name']);
        $this->assertSame('AUD-100', $log->before['Plate number']);
        $this->assertSame('AUD-100', $log->after['Plate number']);
    }

    public function test_login_is_recorded_and_only_the_super_admin_can_read_the_log(): void
    {
        $admin = $this->user(Role::SUPER_ADMIN, 'audit-admin');

        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
            'Accept' => 'application/json',
        ])->postJson('/api/auth/login', [
            'login' => $admin->email,
            'password' => 'password',
        ])->assertOk();

        $this->assertTrue(
            AuditLog::query()->where('action', 'login')->where('user_id', $admin->user_id)->exists()
        );

        $this->actingAs($admin, 'web')
            ->getJson('/api/audit-logs?action=login')
            ->assertOk()
            ->assertJsonPath('data.0.action', 'login');

        $faculty = $this->user(Role::FACULTY_STAFF, 'audit-faculty');
        $this->flushSession();
        auth()->forgetGuards();

        $this->actingAs($faculty, 'web')
            ->getJson('/api/audit-logs')
            ->assertForbidden();
    }

    private function user(string $slug, string $username): User
    {
        $role = Role::where('slug', $slug)->firstOrFail();
        $office = Office::create([
            'office_code' => strtoupper($username),
            'office_name' => $username,
            'status' => 'active',
            'is_deleted' => false,
        ]);

        return User::create([
            'first_name' => 'Audit',
            'last_name' => $username,
            'email' => $username.'@example.com',
            'username' => $username,
            'password' => Hash::make('password'),
            'office_id' => $office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);
    }
}
