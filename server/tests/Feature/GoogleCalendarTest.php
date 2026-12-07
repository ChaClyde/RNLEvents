<?php

namespace Tests\Feature;

use App\Models\EventBooking;
use App\Models\GoogleCalendarConnection;
use App\Models\GoogleCalendarEvent;
use App\Models\Office;
use App\Models\Role;
use App\Models\User;
use App\Models\Venue;
use App\Permissions\ApprovalStage;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GoogleCalendarTest extends TestCase
{
    use RefreshDatabase;

    public function test_connect_reports_when_google_is_not_configured(): void
    {
        config([
            'services.google.client_id' => null,
            'services.google.client_secret' => null,
        ]);

        $user = $this->faculty();

        $this->actingAs($user, 'web')
            ->getJson('/api/google-calendar')
            ->assertOk()
            ->assertJsonPath('configured', false)
            ->assertJsonPath('connected', false);

        $this->actingAs($user, 'web')
            ->getJson('/api/google-calendar/connect')
            ->assertStatus(422)
            ->assertJsonPath('message', 'Google sign-in is not set up on this server yet.');
    }

    public function test_gmail_callback_sends_the_users_schedule_to_google_calendar(): void
    {
        config([
            'services.google.client_id' => 'google-client',
            'services.google.client_secret' => 'google-secret',
            'services.google.redirect' => 'http://localhost:8000/api/google-calendar/callback',
        ]);

        $user = $this->faculty();
        $office = Office::query()->firstOrFail();
        $venue = Venue::create([
            'venue' => 'Google Hall',
            'capacity' => 40,
            'location' => 'Campus',
            'status' => 'available',
            'is_deleted' => false,
        ]);

        EventBooking::create([
            'venue_id' => $venue->venue_id,
            'purpose' => 'Choir practice',
            'date_start' => now()->addDays(3)->toDateString(),
            'date_end' => now()->addDays(3)->toDateString(),
            'time_start' => '09:00:00',
            'time_end' => '11:00:00',
            'number_of_days' => 1,
            'expected_attendees' => 12,
            'requested_by' => 'Cal Faculty',
            'requested_by_user_id' => $user->user_id,
            'office_id' => $office->office_id,
            'email' => $user->email,
            'tel_number' => '1234567',
            'status' => 'pending',
            'approval_stage' => ApprovalStage::OFFICE_HEAD,
            'is_deleted' => false,
        ]);

        Http::fake(function ($request) {
            $url = $request->url();

            if (str_contains($url, 'oauth2.googleapis.com/token')) {
                return Http::response([
                    'access_token' => 'access-token',
                    'refresh_token' => 'refresh-token',
                ]);
            }

            if (str_contains($url, 'userinfo')) {
                return Http::response(['email' => 'owner@gmail.com']);
            }

            if ($request->method() === 'POST' && str_contains($url, '/batch/calendar/v3')) {
                preg_match_all('/Content-ID:\s*<([^>]+)>/', $request->body(), $ids);
                $boundary = 'batch_test';
                $parts = '';
                foreach ($ids[1] as $index => $id) {
                    $slice = strstr($request->body(), 'Content-ID: <' . $id . '>');
                    $isDelete = is_string($slice) && preg_match('/\nDELETE /', $slice) === 1;
                    $status = $isDelete
                        ? 'HTTP/1.1 204 No Content'
                        : 'HTTP/1.1 200 OK' . "\r\n" . 'Content-Type: application/json' . "\r\n\r\n" . '{"id":"google-event-' . $index . '"}';
                    $parts .= "--{$boundary}\r\nContent-Type: application/http\r\nContent-ID: <response-{$id}>\r\n\r\n{$status}\r\n";
                }
                $parts .= "--{$boundary}--";

                return Http::response($parts, 200, [
                    'Content-Type' => 'multipart/mixed; boundary=' . $boundary,
                ]);
            }

            return Http::response(['message' => 'unexpected'], 500);
        });

        $state = Crypt::encryptString(json_encode([
            'user_id' => $user->user_id,
            'exp' => now()->addMinutes(10)->getTimestamp(),
        ]));

        $this->get('/api/google-calendar/callback?code=auth-code&state=' . urlencode($state))
            ->assertRedirect();

        $this->assertDatabaseHas('google_calendar_connections', [
            'user_id' => $user->user_id,
            'google_email' => 'owner@gmail.com',
        ]);
        $this->assertSame(1, GoogleCalendarEvent::query()->where('user_id', $user->user_id)->count());

        Http::assertSent(function ($request) {
            if ($request->method() !== 'POST' || !str_contains($request->url(), '/batch/calendar/v3')) {
                return false;
            }

            $body = $request->body();

            return str_contains($body, 'Choir practice')
                && str_contains($body, 'Asia\\/Manila')
                && str_contains($body, 'T09:00:00');
        });

        $this->actingAs($user, 'web')
            ->deleteJson('/api/google-calendar')
            ->assertOk();

        $this->assertSame(0, GoogleCalendarConnection::query()->count());
        $this->assertSame(0, GoogleCalendarEvent::query()->count());
    }

    private function faculty(): User
    {
        $this->seed(RoleSeeder::class);

        $office = Office::create([
            'office_code' => 'GGL',
            'office_name' => 'Google Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);

        return User::create([
            'first_name' => 'Cal',
            'last_name' => 'Faculty',
            'email' => 'faculty-google@example.com',
            'username' => 'faculty-google',
            'password' => Hash::make('password'),
            'office_id' => $office->office_id,
            'role_id' => Role::where('slug', Role::FACULTY_STAFF)->firstOrFail()->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);
    }
}
