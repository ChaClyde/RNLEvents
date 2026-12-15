<?php

namespace Tests\Feature\Auth;

use App\Mail\PasswordResetCodeMail;
use App\Mail\PasswordResetLinkMail;
use App\Models\Office;
use App\Models\Role;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PasswordRecoveryTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $office = Office::create([
            'office_code' => 'PWD',
            'office_name' => 'Password Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);
        $role = Role::where('slug', Role::FACULTY_STAFF)->firstOrFail();
        $this->user = User::create([
            'first_name' => 'Password',
            'last_name' => 'Owner',
            'email' => 'owner@filamer.edu.ph',
            'username' => 'passwordowner',
            'password' => 'old-password',
            'contact_number' => '09171234567',
            'office_id' => $office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);
    }

    public function test_email_code_can_be_used_once_to_set_a_new_password(): void
    {
        Mail::fake();
        Carbon::setTestNow('2026-12-06 10:00:00');

        $sent = $this->postJson('/api/auth/forgot-password', [
            'channel' => 'email',
            'credential' => 'Owner@filamer.edu.ph',
        ])->assertOk();

        $code = $this->sentCode();
        $this->assertSame(60, $sent->json('expires_in'));
        $this->assertSame(3, $sent->json('resends_remaining'));

        $this->postJson('/api/auth/forgot-password', [
            'channel' => 'email',
            'credential' => 'owner@filamer.edu.ph',
        ])->assertOk()->assertJsonPath('reset_id', $sent->json('reset_id'));
        Mail::assertSent(PasswordResetCodeMail::class, 1);

        Carbon::setTestNow('2026-12-06 10:00:30');
        $this->postJson('/api/auth/forgot-password/resend', [
            'reset_id' => $sent->json('reset_id'),
        ])->assertStatus(422);

        Carbon::setTestNow('2026-12-06 10:01:01');
        $resent = $this->postJson('/api/auth/forgot-password/resend', [
            'reset_id' => $sent->json('reset_id'),
        ])->assertOk();
        $this->assertSame(2, $resent->json('resends_remaining'));
        $this->postJson('/api/auth/forgot-password/verify', [
            'reset_id' => $sent->json('reset_id'),
            'code' => $code,
        ])->assertStatus(422);

        $code = $this->sentCode();
        $verified = $this->postJson('/api/auth/forgot-password/verify', [
            'reset_id' => $sent->json('reset_id'),
            'code' => $code,
        ])->assertOk();

        $this->postJson('/api/auth/forgot-password/reset', [
            'reset_id' => $sent->json('reset_id'),
            'grant' => $verified->json('grant'),
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertOk();

        $this->assertTrue(Hash::check('new-password', $this->user->fresh()->password));
        $this->postJson('/api/auth/forgot-password/reset', [
            'reset_id' => $sent->json('reset_id'),
            'grant' => $verified->json('grant'),
            'password' => 'another-password',
            'password_confirmation' => 'another-password',
        ])->assertStatus(422);
    }

    public function test_three_unused_resends_make_the_account_wait(): void
    {
        Mail::fake();
        Carbon::setTestNow('2026-12-06 10:00:00');
        $sent = $this->postJson('/api/auth/forgot-password', [
            'channel' => 'email',
            'credential' => 'owner@filamer.edu.ph',
        ])->assertOk();

        foreach ([1, 2, 3] as $step) {
            Carbon::setTestNow(Carbon::parse('2026-12-06 10:00:00')->addSeconds($step * 61));
            $this->postJson('/api/auth/forgot-password/resend', [
                'reset_id' => $sent->json('reset_id'),
            ])->assertOk()->assertJsonPath('resends_remaining', 3 - $step);
        }

        Carbon::setTestNow(Carbon::parse('2026-12-06 10:00:00')->addSeconds(4 * 61));
        $locked = $this->postJson('/api/auth/forgot-password/resend', [
            'reset_id' => $sent->json('reset_id'),
        ])->assertStatus(429);
        $this->assertSame(300, $locked->json('cooldown_seconds'));

        $this->postJson('/api/auth/forgot-password', [
            'channel' => 'email',
            'credential' => 'owner@filamer.edu.ph',
        ])->assertStatus(429);
    }

    public function test_a_mobile_number_receives_the_code_when_texting_is_configured(): void
    {
        config([
            'services.semaphore.key' => 'test-key',
            'services.semaphore.sender' => 'FILSCHED',
        ]);
        Http::fake([
            'https://api.semaphore.co/*' => Http::response(['message_id' => 1], 200),
        ]);

        $this->postJson('/api/auth/forgot-password', [
            'channel' => 'phone',
            'credential' => '+63 917 123 4567',
        ])->assertOk();

        Http::assertSent(function ($request) {
            $body = urldecode($request->body());

            return str_contains($body, '09171234567')
                && str_contains($body, 'FilSched password code');
        });
    }

    public function test_the_password_code_email_shows_the_code_and_privacy_notice(): void
    {
        $html = (new PasswordResetCodeMail('482913'))->render();

        $this->assertStringContainsString('482913', $html);
        $this->assertStringContainsString('ONE-TIME PASSCODE', $html);
        $this->assertStringContainsString('This code expires in', $html);
        $this->assertStringContainsString('60 seconds', $html);
        $this->assertStringContainsString('carca@filamer.edu.ph', $html);
        $this->assertStringContainsString('https://filamer.edu.ph/about-us/data-privacy-policy/', $html);
        $this->assertStringContainsString('Data Privacy Act of 2012/RA 10173', $html);
    }

    public function test_an_unknown_email_does_not_send_mail_and_a_wrong_code_does_not_match(): void
    {
        Mail::fake();

        $this->postJson('/api/auth/forgot-password', [
            'channel' => 'email',
            'credential' => 'missing@filamer.edu.ph',
        ])->assertStatus(422)->assertJsonPath(
            'errors.credential.0',
            'No FilSched account uses that email or mobile number.',
        );

        Mail::assertNothingSent();
    }

    public function test_a_resend_api_key_sends_the_password_code_over_http(): void
    {
        config([
            'services.resend.key' => 're_test',
            'mail.from.address' => 'noreply@filsched.com',
            'mail.from.name' => 'FilSched',
        ]);
        Mail::fake();
        Http::fake([
            'https://api.resend.com/emails' => Http::response(['id' => 'email_1'], 200),
        ]);

        $this->postJson('/api/auth/forgot-password', [
            'channel' => 'email',
            'credential' => 'owner@filamer.edu.ph',
        ])->assertOk();

        Http::assertSent(function ($request) {
            return $request->url() === 'https://api.resend.com/emails'
                && $request->hasHeader('Authorization', 'Bearer re_test')
                && ($request['to'][0] ?? null) === 'owner@filamer.edu.ph'
                && $request['subject'] === 'FilSched password code'
                && str_contains((string) $request['html'], 'ONE-TIME PASSCODE');
        });
        Mail::assertNothingSent();
    }

    public function test_email_verification_sets_a_csrf_cookie(): void
    {
        $this->get('/api/auth/forgot-password/csrf-cookie')
            ->assertNoContent()
            ->assertCookie('XSRF-TOKEN');
    }

    public function test_an_email_link_sets_a_new_password_once(): void
    {
        Mail::fake();
        config(['app.frontend_url' => 'https://rnl-events.vercel.app']);

        $this->postJson('/api/auth/forgot-password/email', [
            'email' => 'Owner@filamer.edu.ph',
        ])->assertOk();

        $url = null;
        Mail::assertSent(PasswordResetLinkMail::class, function (PasswordResetLinkMail $mail) use (&$url) {
            $url = $mail->url;

            return $mail->hasTo('owner@filamer.edu.ph')
                && str_starts_with($mail->url, 'https://rnl-events.vercel.app/login?reset=');
        });

        parse_str((string) parse_url((string) $url, PHP_URL_QUERY), $query);
        $token = (string) ($query['reset'] ?? '');

        $this->postJson('/api/auth/forgot-password/email/complete', [
            'token' => $token,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertOk();

        $this->assertTrue(Hash::check('new-password', $this->user->fresh()->password));

        $this->postJson('/api/auth/forgot-password/email/complete', [
            'token' => $token,
            'password' => 'another-password',
            'password_confirmation' => 'another-password',
        ])->assertStatus(422);
    }

    public function test_the_reset_link_is_sent_through_the_resend_http_api(): void
    {
        config([
            'services.resend.key' => 're_test',
            'mail.from.address' => 'noreply@filsched.com',
            'mail.from.name' => 'FilSched',
            'app.frontend_url' => 'https://rnl-events.vercel.app',
        ]);
        Mail::fake();
        Http::fake([
            'https://api.resend.com/emails' => Http::response(['id' => 'email_1'], 200),
        ]);

        $this->postJson('/api/auth/forgot-password/email', [
            'email' => 'owner@filamer.edu.ph',
        ])->assertOk();

        Http::assertSent(function ($request) {
            return $request->url() === 'https://api.resend.com/emails'
                && $request->hasHeader('Authorization', 'Bearer re_test')
                && ($request['to'][0] ?? null) === 'owner@filamer.edu.ph'
                && $request['subject'] === 'Reset your FilSched password'
                && str_contains((string) $request['html'], 'https://rnl-events.vercel.app/login?reset=');
        });
        Mail::assertNothingSent();
    }

    public function test_a_rejected_resend_response_is_shown_to_the_user(): void
    {
        config([
            'services.resend.key' => 're_test',
            'mail.from.address' => 'noreply@filsched.com',
            'mail.from.name' => 'FilSched',
        ]);
        Http::fake([
            'https://api.resend.com/emails' => Http::response([
                'message' => 'The filsched.com domain is not verified.',
            ], 403),
        ]);

        $this->postJson('/api/auth/forgot-password/email', [
            'email' => 'owner@filamer.edu.ph',
        ])->assertStatus(422)->assertJsonPath(
            'errors.email.0',
            'The filsched.com domain is not verified.',
        );
    }

    private function sentCode(): string
    {
        $code = null;
        Mail::assertSent(PasswordResetCodeMail::class, function (PasswordResetCodeMail $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        return (string) $code;
    }
}
