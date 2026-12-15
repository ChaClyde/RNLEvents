<?php

namespace App\Auth;

use App\Audit\AuditLogger;
use App\Mail\PasswordResetLinkMail;
use App\Mail\ResendHttpMail;
use App\Models\User;
use App\Models\UserSession;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class EmailPasswordReset
{
    public const MINUTES = 15;

    public function send(string $email): array
    {
        $normalized = strtolower(trim($email));
        if (! filter_var($normalized, FILTER_VALIDATE_EMAIL)) {
            throw ValidationException::withMessages([
                'email' => ['Enter the email address on the account.'],
            ]);
        }

        $user = User::query()
            ->where('is_deleted', false)
            ->whereRaw('LOWER(email) = ?', [$normalized])
            ->first();

        if ($user === null) {
            throw ValidationException::withMessages([
                'email' => ['No FilSched account uses that email address.'],
            ]);
        }

        $token = Str::random(64);
        $cacheKey = $this->cacheKey($token);
        $previous = Cache::get($this->userKey($user->user_id));
        if (is_string($previous) && $previous !== '') {
            Cache::forget($previous);
        }

        Cache::put($cacheKey, [
            'user_id' => $user->user_id,
        ], now()->addMinutes(self::MINUTES));
        Cache::put($this->userKey($user->user_id), $cacheKey, now()->addMinutes(self::MINUTES));

        $url = rtrim((string) config('app.frontend_url'), '/').'/login?reset='.$token;

        try {
            app(ResendHttpMail::class)->send($user->email, new PasswordResetLinkMail($url));
        } catch (\Throwable $error) {
            Cache::forget($cacheKey);
            Cache::forget($this->userKey($user->user_id));
            report($error);

            $reason = trim($error->getMessage());

            throw ValidationException::withMessages([
                'email' => [$reason !== '' ? $reason : 'The reset link could not be sent. Try again in a moment.'],
            ]);
        }

        return [
            'message' => 'A reset link was sent to that email. It expires in 15 minutes.',
        ];
    }

    public function complete(string $token, string $password): array
    {
        $cacheKey = $this->cacheKey($token);
        $stored = Cache::get($cacheKey);
        $userId = is_array($stored) ? ($stored['user_id'] ?? null) : null;
        $user = $userId === null
            ? null
            : User::query()->where('is_deleted', false)->find($userId);

        if ($user === null) {
            throw ValidationException::withMessages([
                'password' => ['This reset link has expired. Request a new one from Forgot password.'],
            ]);
        }

        if (Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'password' => ['Choose a password that is different from the current one.'],
            ]);
        }

        $user->forceFill([
            'password' => $password,
            'must_change_password' => false,
            'remember_token' => Str::random(60),
        ])->save();

        UserSession::query()->where('user_id', $user->user_id)->delete();
        AuditLogger::decision('password_reset', 'Auth', 'Password reset from the email link', [], $user);
        Cache::forget($cacheKey);
        Cache::forget($this->userKey($user->user_id));

        return [
            'message' => 'Password updated. Sign in with the new password.',
        ];
    }

    private function cacheKey(string $token): string
    {
        return 'email-reset:'.hash_hmac('sha256', $token, (string) config('app.key'));
    }

    private function userKey(int $userId): string
    {
        return 'email-reset-user:'.$userId;
    }
}
