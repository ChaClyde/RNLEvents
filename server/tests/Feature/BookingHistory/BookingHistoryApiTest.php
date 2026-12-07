<?php

namespace Tests\Feature\BookingHistory;

use App\Models\EventBooking;
use App\Models\EventBookingApproval;
use App\Models\Office;
use App\Models\Role;
use App\Models\User;
use App\Models\VehicleBooking;
use App\Models\VehicleBookingApproval;
use App\Models\Venue;
use App\Permissions\ApprovalStage;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class BookingHistoryApiTest extends TestCase
{
    use RefreshDatabase;

    private User $superAdmin;

    private User $faculty;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->seed(RoleSeeder::class);

        $office = Office::create([
            'office_code' => 'BH-A',
            'office_name' => 'History Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);
        $venue = Venue::create([
            'venue' => 'History Hall',
            'capacity' => 20,
            'location' => 'Campus',
            'status' => 'available',
            'is_deleted' => false,
        ]);

        $this->superAdmin = $this->userFor(Role::SUPER_ADMIN, $office);
        $this->faculty = $this->userFor(Role::FACULTY_STAFF, $office);

        foreach (['approved', 'rejected', 'pending', 'cancelled'] as $status) {
            EventBooking::create([
                'venue_id' => $venue->venue_id,
                'purpose' => 'Event '.$status,
                'date_start' => now()->toDateString(),
                'date_end' => now()->toDateString(),
                'time_start' => '08:00:00',
                'time_end' => '10:00:00',
                'number_of_days' => 1,
                'expected_attendees' => 10,
                'requested_by' => 'History Requester',
                'requested_by_user_id' => $this->faculty->user_id,
                'office_id' => $office->office_id,
                'email' => $this->faculty->email,
                'tel_number' => '1234567',
                'status' => $status,
                'approval_stage' => ApprovalStage::OFFICE_HEAD,
                'is_deleted' => false,
            ]);

            VehicleBooking::create([
                'requested_by_user_id' => $this->faculty->user_id,
                'office_id' => $office->office_id,
                'requested_by' => 'History Requester',
                'email' => $this->faculty->email,
                'tel_number' => '1234567',
                'destination' => 'History destination',
                'purpose' => 'Trip '.$status,
                'travel_date' => now()->toDateString(),
                'departure_time' => '08:00',
                'expected_return_date' => now()->toDateString(),
                'expected_return_time' => '17:00',
                'passenger_count' => 2,
                'status' => $status,
                'approval_stage' => ApprovalStage::OFFICE_HEAD,
                'is_deleted' => false,
            ]);
        }
    }

    public function test_history_lists_only_approved_and_rejected_bookings(): void
    {
        $events = $this->actingAs($this->superAdmin, 'web')
            ->getJson('/api/booking-history?module=events')
            ->assertOk();

        $purposes = collect($events->json('data'))->pluck('purpose')->all();
        $this->assertEqualsCanonicalizing(['Event approved', 'Event rejected'], $purposes);
        $this->assertSame(1, $events->json('summary.events_approved'));
        $this->assertSame(1, $events->json('summary.events_rejected'));

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $vehicles = $this->actingAs($this->superAdmin, 'web')
            ->getJson('/api/booking-history?module=vehicles&status=approved')
            ->assertOk();

        $this->assertSame(['Trip approved'], collect($vehicles->json('data'))->pluck('purpose')->all());
    }

    public function test_pending_status_is_not_a_history_filter(): void
    {
        $this->actingAs($this->superAdmin, 'web')
            ->getJson('/api/booking-history?status=pending')
            ->assertStatus(422);
    }

    public function test_a_user_sees_bookings_they_requested_and_approvals_they_made(): void
    {
        $own = $this->actingAs($this->faculty, 'web')
            ->getJson('/api/booking-history?module=events')
            ->assertOk();

        $this->assertEqualsCanonicalizing(
            ['Event approved', 'Event rejected'],
            collect($own->json('data'))->pluck('purpose')->all(),
        );
        $this->assertSame(1, $own->json('summary.events_approved'));
        $this->assertSame(1, $own->json('summary.events_rejected'));

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $other = $this->userFor(
            Role::FACULTY_STAFF,
            Office::where('office_code', 'BH-A')->firstOrFail(),
            'other',
        );
        $hidden = $this->actingAs($other, 'web')
            ->getJson('/api/booking-history?module=events')
            ->assertOk();
        $this->assertSame([], $hidden->json('data'));

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $dean = $this->userFor(Role::DEAN_OFFICE_HEAD, Office::where('office_code', 'BH-A')->firstOrFail());
        $approved = EventBooking::query()->where('purpose', 'Event approved')->firstOrFail();
        EventBookingApproval::create([
            'event_booking_id' => $approved->event_booking_id,
            'approver_user_id' => $dean->user_id,
            'approval_stage' => ApprovalStage::OFFICE_HEAD,
            'action' => EventBookingApproval::ACTION_APPROVED,
        ]);

        $reviewed = $this->actingAs($dean, 'web')
            ->getJson('/api/booking-history?module=events')
            ->assertOk();

        $this->assertSame(['Event approved'], collect($reviewed->json('data'))->pluck('purpose')->all());
        $this->assertSame('approval', $reviewed->json('access.mode'));
        $this->assertTrue($reviewed->json('access.vehicles'));
    }

    public function test_history_modules_follow_the_role(): void
    {
        $office = Office::where('office_code', 'BH-A')->firstOrFail();
        $student = $this->userFor(Role::STUDENT_REPUBLIC, $office, 'student');
        $eventAdmin = $this->userFor(Role::EVENT_ADMIN, $office, 'events');
        $vehicleAdmin = $this->userFor(Role::VEHICLE_ADMIN, $office, 'vehicles');
        $budget = $this->userFor(Role::OIC_BUDGET, $office, 'budget');

        $approvedEvent = EventBooking::query()->where('purpose', 'Event approved')->firstOrFail();
        $approvedTrip = VehicleBooking::query()->where('purpose', 'Trip approved')->firstOrFail();

        EventBookingApproval::create([
            'event_booking_id' => $approvedEvent->event_booking_id,
            'approver_user_id' => $eventAdmin->user_id,
            'approval_stage' => ApprovalStage::EVENT_ADMIN,
            'action' => EventBookingApproval::ACTION_APPROVED,
        ]);
        VehicleBookingApproval::create([
            'vehicle_booking_id' => $approvedTrip->vehicle_booking_id,
            'approver_user_id' => $vehicleAdmin->user_id,
            'approval_stage' => ApprovalStage::VEHICLE_ADMIN,
            'action' => VehicleBookingApproval::ACTION_APPROVED,
        ]);
        VehicleBookingApproval::create([
            'vehicle_booking_id' => $approvedTrip->vehicle_booking_id,
            'approver_user_id' => $budget->user_id,
            'approval_stage' => ApprovalStage::OIC_BUDGET,
            'action' => VehicleBookingApproval::ACTION_APPROVED,
        ]);

        $this->actingAs($this->faculty, 'web')
            ->getJson('/api/booking-history?module=vehicles')
            ->assertOk()
            ->assertJsonPath('access.mode', 'booking')
            ->assertJsonPath('data.0.purpose', 'Trip rejected');

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $studentHistory = $this->actingAs($student, 'web')
            ->getJson('/api/booking-history?module=vehicles')
            ->assertOk();
        $this->assertSame([], $studentHistory->json('data'));
        $this->assertFalse($studentHistory->json('access.vehicles'));

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $eventHistory = $this->actingAs($eventAdmin, 'web')
            ->getJson('/api/booking-history?module=vehicles')
            ->assertOk();
        $this->assertSame([], $eventHistory->json('data'));
        $this->assertFalse($eventHistory->json('access.vehicles'));

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $this->actingAs($eventAdmin, 'web')
            ->getJson('/api/booking-history?module=events')
            ->assertOk()
            ->assertJsonPath('data.0.purpose', 'Event approved');

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $vehicleEvents = $this->actingAs($vehicleAdmin, 'web')
            ->getJson('/api/booking-history?module=events')
            ->assertOk();
        $this->assertSame([], $vehicleEvents->json('data'));
        $this->assertFalse($vehicleEvents->json('access.events'));

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $this->actingAs($budget, 'web')
            ->getJson('/api/booking-history?module=vehicles')
            ->assertOk()
            ->assertJsonPath('access.events', false)
            ->assertJsonPath('data.0.purpose', 'Trip approved');
    }

    private function userFor(string $slug, Office $office, string $suffix = ''): User
    {
        $role = Role::where('slug', $slug)->firstOrFail();
        $key = $suffix === '' ? $slug : $slug.'-'.$suffix;

        return User::create([
            'first_name' => 'History',
            'last_name' => $slug,
            'email' => $key.'-history@example.com',
            'username' => $key.'-history',
            'password' => Hash::make('password'),
            'office_id' => $office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ])->load('role');
    }
}
