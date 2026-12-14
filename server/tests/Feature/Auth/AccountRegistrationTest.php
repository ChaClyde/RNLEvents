<?php

namespace Tests\Feature\Auth;

use App\Mail\AccountVerificationCodeMail;
use App\Models\Office;
use App\Models\Role;
use App\Models\SystemNotification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AccountRegistrationTest extends TestCase
{
    use RefreshDatabase;

    private Office $office;

    private User $superAdmin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->office = Office::create([
            'office_code' => 'REG',
            'office_name' => 'Registrar',
            'status' => 'active',
            'is_deleted' => false,
        ]);
        $role = Role::create([
            'name' => 'Super Admin',
            'slug' => Role::SUPER_ADMIN,
            'description' => 'Manages the entire system.',
            'status' => 'active',
            'is_system_role' => true,
            'is_deleted' => false,
        ]);
        $this->superAdmin = User::create([
            'first_name' => 'Super',
            'last_name' => 'Admin',
            'email' => 'super@filamer.edu.ph',
            'username' => 'filsched.superadmin',
            'password' => 'password',
            'office_id' => $this->office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);
    }

    public function test_a_confirmed_email_creates_an_account_that_cannot_sign_in_yet(): void
    {
        Mail::fake();

        $this->postJson('/api/auth/register/offices')->assertStatus(405);
        $this->getJson('/api/auth/register/offices')
            ->assertOk()
            ->assertJsonPath('offices.0.office_name', 'Registrar');

        $this->postJson('/api/auth/register/code', [
            'email' => 'new.user@filamer.edu.ph',
        ])->assertOk();

        $code = null;
        Mail::assertSent(AccountVerificationCodeMail::class, function (AccountVerificationCodeMail $mail) use (&$code) {
            $code = $mail->code;

            return $mail->hasTo('new.user@filamer.edu.ph');
        });

        $this->postJson('/api/auth/register', [
            'first_name' => 'New',
            'last_name' => 'User',
            'email' => 'new.user@filamer.edu.ph',
            'username' => 'newuser',
            'office_id' => $this->office->office_id,
            'password' => 'password1',
            'password_confirmation' => 'password1',
            'code' => $code,
        ])->assertCreated();

        $user = User::where('username', 'newuser')->first();
        $this->assertNotNull($user);
        $this->assertNull($user->role_id);
        $this->assertSame('Inactive', $user->account_status);
        $this->assertNotNull($user->email_verified_at);

        $this->assertTrue(
            SystemNotification::query()
                ->where('user_id', $this->superAdmin->user_id)
                ->where('kind', 'account_pending')
                ->where('link', '/users')
                ->exists()
        );

        $this->postJson('/api/auth/login', [
            'login' => 'newuser',
            'password' => 'password1',
        ])->assertForbidden()
            ->assertJsonPath('message', 'Your email is confirmed. A Super Admin must approve this account and assign a role before you can sign in.');
    }

    public function test_a_wrong_code_does_not_create_an_account(): void
    {
        Mail::fake();

        $this->postJson('/api/auth/register/code', [
            'email' => 'wrong.code@filamer.edu.ph',
        ])->assertOk();

        $this->postJson('/api/auth/register', [
            'first_name' => 'Wrong',
            'last_name' => 'Code',
            'email' => 'wrong.code@filamer.edu.ph',
            'username' => 'wrongcode',
            'office_id' => $this->office->office_id,
            'password' => 'password1',
            'password_confirmation' => 'password1',
            'code' => '000000',
        ])->assertStatus(422);

        $this->assertNull(User::where('username', 'wrongcode')->first());
    }
}
