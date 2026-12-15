<?php

namespace App\Auth;

use App\Mail\AccountVerificationCodeMail;
use App\Mail\ResendHttpMail;
use App\Models\Office;
use App\Models\User;
use App\Notifications\SystemNotifier;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use RuntimeException;

final class AccountRegistration
{
    public const CODE_MINUTES = 10;

    public function sendCode(string $email): void
    {
        $email = $this->email($email);
        $sentAt = Cache::get($this->sentKey($email));
        if (is_numeric($sentAt) && (now()->timestamp - (int) $sentAt) < 20) {
            throw ValidationException::withMessages([
                'email' => ['A code was just sent to that email. Wait a few seconds, then send another if you still need it.'],
            ]);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $this->assertMailCanSend();

        try {
            app(ResendHttpMail::class)->send($email, new AccountVerificationCodeMail($code));
        } catch (\Throwable $exception) {
            report($exception);
            throw new RuntimeException('The verification code could not be sent. Try again in a moment.', 0, $exception);
        }

        Cache::put($this->codeKey($email), Hash::make($code), now()->addMinutes(self::CODE_MINUTES));
        Cache::put($this->sentKey($email), now()->timestamp, now()->addSeconds(20));
    }

    /**
     * @param  array<string, mixed>  $fields
     */
    public function create(array $fields, string $code): User
    {
        $email = $this->email((string) $fields['email']);
        $stored = Cache::get($this->codeKey($email));
        $digits = preg_replace('/\D+/', '', $code) ?? '';

        if (! is_string($stored) || strlen($digits) !== 6 || ! Hash::check($digits, $stored)) {
            throw ValidationException::withMessages([
                'code' => ['That verification code does not match. Send a new code if this one has expired.'],
            ]);
        }

        $user = User::create([
            'first_name' => trim((string) $fields['first_name']),
            'middle_name' => $this->blank($fields['middle_name'] ?? null),
            'last_name' => trim((string) $fields['last_name']),
            'suffix_name' => $this->blank($fields['suffix_name'] ?? null),
            'email' => $email,
            'email_verified_at' => now(),
            'username' => trim((string) $fields['username']),
            'password' => $fields['password'],
            'position' => $this->blank($fields['position'] ?? null),
            'contact_number' => $this->blank($fields['contact_number'] ?? null),
            'office_id' => (int) $fields['office_id'],
            'role_id' => null,
            'account_status' => 'Inactive',
            'must_change_password' => false,
            'is_deleted' => false,
        ]);

        Cache::forget($this->codeKey($email));
        app(SystemNotifier::class)->registrationAwaitingApproval($user->load('office'));

        return $user;
    }

    /**
     * @return list<array{office_id: int, office_name: string}>
     */
    public function offices(): array
    {
        return Office::query()
            ->where('is_deleted', false)
            ->where('status', 'active')
            ->orderBy('office_name')
            ->get(['office_id', 'office_name'])
            ->map(fn (Office $office) => [
                'office_id' => (int) $office->office_id,
                'office_name' => $office->office_name,
            ])
            ->values()
            ->all();
    }

    private function assertMailCanSend(): void
    {
        if (app(ResendHttpMail::class)->configured()) {
            return;
        }

        $mailer = (string) config('mail.default');

        if ($mailer === 'log') {
            throw new RuntimeException('Email delivery is not configured on the server.');
        }

        if ($mailer !== 'smtp') {
            return;
        }

        $host = strtolower(trim((string) config('mail.mailers.smtp.host')));
        $username = config('mail.mailers.smtp.username');

        if ($host === '' || in_array($host, ['127.0.0.1', 'localhost'], true) || ! filled($username)) {
            throw new RuntimeException('Email delivery is not configured on the server.');
        }
    }

    private function email(string $email): string
    {
        return strtolower(trim($email));
    }

    private function blank(mixed $value): ?string
    {
        $text = trim((string) $value);

        return $text === '' ? null : $text;
    }

    private function codeKey(string $email): string
    {
        return 'signup-code:'.hash('sha256', $email);
    }

    private function sentKey(string $email): string
    {
        return 'signup-sent:'.hash('sha256', $email);
    }
}
