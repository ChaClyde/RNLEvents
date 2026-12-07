<?php

namespace Tests\Feature\Auth;

use App\Models\EventBooking;
use App\Models\Office;
use App\Models\Role;
use App\Models\User;
use App\Models\Venue;
use App\Permissions\ApprovalStage;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class LoginBookedEventsTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_sign_in_page_receives_only_the_newest_approved_bookings(): void
    {
        $this->seed(RoleSeeder::class);
        $office = Office::create([
            'office_code' => 'LGN',
            'office_name' => 'Login Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);
        $role = Role::where('slug', Role::FACULTY_STAFF)->firstOrFail();
        $user = User::create([
            'first_name' => 'Login',
            'last_name' => 'Requester',
            'email' => 'login-bookings@example.com',
            'username' => 'loginbookings',
            'password' => Hash::make('password'),
            'office_id' => $office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);
        $chapel = Venue::create([
            'venue' => 'University Chapel',
            'person_in_charge' => 'Ms. Chapel Lead',
            'location' => 'Main Campus',
            'capacity' => 80,
            'status' => 'available',
            'is_deleted' => false,
        ]);
        $hall = Venue::create([
            'venue' => 'Roblee Hall',
            'person_in_charge' => 'Mr. Hall Lead',
            'location' => 'Main Campus',
            'capacity' => 200,
            'status' => 'available',
            'is_deleted' => false,
        ]);
        $gym = Venue::create([
            'venue' => 'FCU Gym',
            'person_in_charge' => 'Ms. Gym Lead',
            'location' => 'Main Campus',
            'capacity' => 400,
            'status' => 'available',
            'is_deleted' => false,
        ]);

        $this->booking($user, $chapel, 'approved', now()->subDays(3));
        $newer = $this->booking($user, $hall, 'approved', now()->subHour());
        $newest = $this->booking($user, $gym, 'approved', now());
        $this->booking($user, $chapel, 'pending', now()->addMinute());

        $response = $this->getJson('/api/login/booked-events')->assertOk();

        $this->assertSame(
            [$newest->event_booking_id, $newer->event_booking_id],
            collect($response->json('data'))->pluck('id')->all(),
        );
        $this->assertSame('FCU Gym', $response->json('data.0.venue'));
        $this->assertSame('Ms. Gym Lead', $response->json('data.0.pic'));
        $this->assertArrayNotHasKey('email', $response->json('data.0'));
        $this->assertArrayNotHasKey('purpose', $response->json('data.0'));
    }

    private function booking(User $user, Venue $venue, string $status, $updatedAt): EventBooking
    {
        $booking = EventBooking::create([
            'venue_id' => $venue->venue_id,
            'purpose' => 'Private purpose '.$venue->venue,
            'date_start' => now()->toDateString(),
            'date_end' => now()->toDateString(),
            'time_start' => '09:00:00',
            'time_end' => '11:00:00',
            'number_of_days' => 1,
            'expected_attendees' => 20,
            'requested_by' => 'Login Requester',
            'requested_by_user_id' => $user->user_id,
            'office_id' => $user->office_id,
            'email' => $user->email,
            'tel_number' => '09170000000',
            'status' => $status,
            'approval_stage' => ApprovalStage::SUPER_ADMIN,
            'is_deleted' => false,
        ]);
        $booking->forceFill([
            'created_at' => $updatedAt,
            'updated_at' => $updatedAt,
        ])->save();

        return $booking;
    }
}
