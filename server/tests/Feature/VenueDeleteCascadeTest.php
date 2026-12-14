<?php

namespace Tests\Feature;

use App\Models\Office;
use App\Models\Role;
use App\Models\User;
use App\Models\Venue;
use App\Models\VenueRate;
use App\Models\VenueResource;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class VenueDeleteCascadeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->seed(RoleSeeder::class);
    }

    public function test_deleting_a_venue_removes_its_resources_and_overtime_rates(): void
    {
        $office = Office::create([
            'office_code' => 'VD-A',
            'office_name' => 'Venue Delete Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);
        $role = Role::where('slug', Role::SUPER_ADMIN)->firstOrFail();
        $user = User::create([
            'first_name' => 'Venue',
            'last_name' => 'Admin',
            'email' => 'venue-delete@example.com',
            'username' => 'venue-delete',
            'password' => Hash::make('password'),
            'office_id' => $office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);

        $venue = Venue::create([
            'venue' => 'Cascade Hall',
            'capacity' => 40,
            'location' => 'Campus',
            'status' => 'available',
            'overtime_rate' => 150,
            'overtime_policy' => 'After 5:00 PM',
            'is_deleted' => false,
        ]);

        $resource = VenueResource::create([
            'venue_id' => $venue->venue_id,
            'resource_name' => 'Projector',
            'total_quantity' => 2,
            'availability_type' => 'available',
            'condition' => 'good',
        ]);

        $rate = VenueRate::create([
            'venue_id' => $venue->venue_id,
            'pricing_basis' => 'hourly',
            'hourly_rate' => 100,
            'overtime_rate' => 150,
            'effective_from' => '2026-09-01',
            'is_active' => true,
        ]);

        $this->actingAs($user, 'web')
            ->deleteJson('/api/venues/destroyVenue/'.$venue->venue_id)
            ->assertOk();

        $this->assertTrue($venue->fresh()->is_deleted);
        $this->assertSame('0.00', $venue->fresh()->overtime_rate);
        $this->assertNull($venue->fresh()->overtime_policy);
        $this->assertNull(VenueResource::query()->find($resource->resource_id));
        $this->assertNull(VenueRate::query()->find($rate->venue_rate_id));

        $this->actingAs($user, 'web')
            ->getJson('/api/venues/loadVenues')
            ->assertOk()
            ->assertJsonMissing(['venue' => 'Cascade Hall']);
    }
}
