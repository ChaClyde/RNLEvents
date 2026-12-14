<?php

namespace Tests\Feature\Auth;

use App\Models\Office;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SanctumAuthTest extends TestCase
{
    use RefreshDatabase;

    private Office $office;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->seed(RoleSeeder::class);

        $this->office = Office::create([
            'office_code' => 'AUTH',
            'office_name' => 'Auth Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);
    }

    public function test_login_succeeds_with_email_and_regenerates_session(): void
    {
        $user = $this->makeUser();
        $sessionId = $this->app['session']->getId();

        $response = $this->withStatefulOrigin()
            ->postJson('/api/auth/login', [
                'login' => $user->email,
                'password' => 'password',
            ]);

        $response->assertOk()
            ->assertJsonPath('user.user_id', $user->user_id)
            ->assertJsonPath('user.email', $user->email)
            ->assertJsonPath('user.role.slug', Role::SUPER_ADMIN)
            ->assertJsonMissingPath('user.password')
            ->assertJsonStructure([
                'message',
                'user' => ['user_id', 'email', 'username', 'role', 'office'],
                'permissions' => ['role_slug', 'abilities', 'sidebar_groups'],
            ]);

        $this->assertAuthenticated('web');
        $this->assertNotSame($sessionId, $this->app['session']->getId());
        $this->assertNotNull($user->fresh()->last_login_at);
    }

    public function test_login_succeeds_with_username(): void
    {
        $user = $this->makeUser();

        $this->withStatefulOrigin()
            ->postJson('/api/auth/login', [
                'login' => $user->username,
                'password' => 'password',
            ])
            ->assertOk()
            ->assertJsonPath('user.username', $user->username);
    }

    public function test_login_rejects_invalid_credentials(): void
    {
        $user = $this->makeUser();

        $this->withStatefulOrigin()
            ->postJson('/api/auth/login', [
                'login' => $user->email,
                'password' => 'wrong-password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['login']);

        $this->assertGuest('web');
    }

    public function test_login_rejects_inactive_roles(): void
    {
        $role = Role::where('slug', Role::SUPER_ADMIN)->firstOrFail();
        $role->forceFill(['status' => 'inactive'])->save();
        $user = $this->makeUser();

        $this->withStatefulOrigin()
            ->postJson('/api/auth/login', [
                'login' => $user->email,
                'password' => 'password',
            ])
            ->assertStatus(403)
            ->assertJsonPath('message', 'This account does not have an active role.');

        $this->assertGuest('web');
    }

    public function test_login_rejects_inactive_accounts(): void
    {
        $user = $this->makeUser(['account_status' => 'Inactive']);

        $this->withStatefulOrigin()
            ->postJson('/api/auth/login', [
                'login' => $user->email,
                'password' => 'password',
            ])
            ->assertStatus(403)
            ->assertJsonPath('message', 'This account is inactive. Contact an administrator.');

        $this->assertGuest('web');
    }

    public function test_me_requires_authentication(): void
    {
        $this->withStatefulOrigin()
            ->getJson('/api/auth/me')
            ->assertUnauthorized();
    }

    public function test_authenticated_me_returns_user_and_permissions(): void
    {
        $user = $this->makeUser();

        $this->withStatefulOrigin()
            ->actingAs($user, 'web')
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.user_id', $user->user_id)
            ->assertJsonPath('permissions.role_slug', Role::SUPER_ADMIN)
            ->assertJsonMissingPath('user.password');
    }

    public function test_logout_invalidates_the_session(): void
    {
        $user = $this->makeUser();

        $this->withStatefulOrigin()
            ->postJson('/api/auth/login', [
                'login' => $user->email,
                'password' => 'password',
            ])
            ->assertOk();

        $this->assertAuthenticated('web');

        $this->withStatefulOrigin()
            ->postJson('/api/auth/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Logged out successfully.');

        $this->assertGuest('web');
    }

    public function test_two_factor_login_waits_for_a_matching_code(): void
    {
        $secret = \App\Auth\Totp::secret();
        $user = $this->makeUser([
            'two_factor_enabled' => true,
            'two_factor_secret' => $secret,
        ]);

        $login = $this->withStatefulOrigin()
            ->postJson('/api/auth/login', [
                'login' => $user->email,
                'password' => 'password',
            ]);

        $login->assertOk()->assertJsonPath('two_factor_required', true);
        $this->assertGuest('web');

        $this->withStatefulOrigin()
            ->postJson('/api/auth/two-factor', [
                'challenge' => $login->json('challenge'),
                'code' => \App\Auth\Totp::code($secret),
            ])
            ->assertOk()
            ->assertJsonPath('user.user_id', $user->user_id);
    }

    public function test_faculty_can_open_account_settings(): void
    {
        $role = Role::where('slug', Role::FACULTY_STAFF)->firstOrFail();
        $user = $this->makeUser([
            'email' => 'faculty-settings@example.com',
            'username' => 'facultysettings',
            'role_id' => $role->role_id,
        ]);

        $this->withStatefulOrigin()
            ->actingAs($user, 'web')
            ->getJson('/api/settings/account')
            ->assertOk()
            ->assertJsonPath('data.username', 'facultysettings');
    }

    public function test_super_admin_can_change_password_from_settings(): void
    {
        $user = $this->makeUser();

        $this->actingAs($user, 'web')
            ->putJson('/api/settings/password', [
                'current_password' => 'password',
                'new_password' => 'new-password',
                'new_password_confirmation' => 'new-password',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('new-password', $user->fresh()->password));
    }

    public function test_super_admin_can_load_and_save_system_settings(): void
    {
        $user = $this->makeUser([
            'email' => 'system-settings@example.com',
            'username' => 'systemsettings',
        ]);

        $this->actingAs($user, 'web')
            ->getJson('/api/settings/system')
            ->assertOk()
            ->assertJsonPath('data.booking.min_lead_days', 2);

        $this->actingAs($user, 'web')
            ->putJson('/api/settings/system', [
                'booking' => [
                    'min_lead_days' => 3,
                    'max_advance_days' => 60,
                    'opening_time' => '08:00',
                    'closing_time' => '17:00',
                    'student_republic_can_book_vehicles' => true,
                ],
                'blackout_dates' => [
                    ['date' => '2026-12-25', 'label' => 'Christmas Day'],
                ],
                'approval' => ['secretary_can_act_for_office_head' => true],
                'security' => [
                    'min_password_length' => 10,
                    'idle_timeout_minutes' => 20,
                    'max_failed_logins' => 4,
                    'require_2fa_for_admins' => true,
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.booking.min_lead_days', 3)
            ->assertJsonPath('data.blackout_dates.0.label', 'Christmas Day');
    }

    public function test_faculty_cannot_open_system_settings(): void
    {
        $role = Role::where('slug', Role::FACULTY_STAFF)->firstOrFail();
        $user = $this->makeUser([
            'email' => 'faculty-system@example.com',
            'username' => 'facultysystem',
            'role_id' => $role->role_id,
        ]);

        $this->actingAs($user, 'web')
            ->getJson('/api/settings/system')
            ->assertForbidden();
    }

    public function test_csrf_cookie_endpoint_is_available(): void
    {
        $this->withStatefulOrigin()
            ->get('/sanctum/csrf-cookie')
            ->assertNoContent();
    }

    private function withStatefulOrigin()
    {
        return $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
            'Accept' => 'application/json',
        ]);
    }

    private function makeUser(array $overrides = []): User
    {
        $role = Role::where('slug', Role::SUPER_ADMIN)->firstOrFail();

        return User::create(array_merge([
            'first_name' => 'Auth',
            'last_name' => 'Admin',
            'email' => 'auth-admin@example.com',
            'username' => 'authadmin',
            'password' => Hash::make('password'),
            'office_id' => $this->office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ], $overrides));
    }
}
