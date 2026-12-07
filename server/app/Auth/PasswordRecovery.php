<?php

namespace App\Auth;

use App\Audit\AuditLogger;
use App\Models\User;
use App\Models\UserSession;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

final class PasswordRecovery
{
    public const CODE_SECONDS = 60;

    public const MAX_RESENDS = 3;

    public const COOLDOWN_SECONDS = 300;

    public const MAX_ATTEMPTS = 5;

    public const GRANT_SECONDS = 600;

    public function __construct(private RecoveryMessenger $messenger)
    {
    }

    /**
     * @return array<string, mixed>
     */
    public function request(string $channel, string $credential): array
    {
        if ($channel === 'phone' && ! $this->messenger->smsConfigured()) {
            throw ValidationException::withMessages([
                'credential' => ['Text codes are not available yet. Enter the email on the account instead.'],
            ]);
        }

        $normalized = $this->normalize($channel, $credential);
        if ($normalized === null) {
            throw ValidationException::withMessages([
                'credential' => [$channel === 'email'
                    ? 'Enter the email address on the account.'
                    : 'Enter the mobile number on the account.'],
            ]);
        }

        return $this->exclusive($this->key($channel, $normalized), function () use ($channel, $normalized) {
            $key = $this->key($channel, $normalized);
            if ($wait = $this->cooldownLeft($key)) {
                return $this->locked($wait);
            }

            $existing = $this->openChallenge($key);
            if ($existing !== null && ($existing['user_id'] ?? null) === null) {
                $this->forget((string) $existing['id'], $key);

                throw ValidationException::withMessages([
                    'credential' => ['No FilSched account uses that email or mobile number.'],
                ]);
            }

            if ($existing !== null) {
                if ($this->secondsLeft($existing) > 0) {
                    return $this->payload($existing, 'A code is already waiting. Enter it before it expires.');
                }

                if ((int) $existing['resends_used'] >= self::MAX_RESENDS) {
                    return $this->beginCooldown($existing);
                }

                return $this->payload($existing, 'That code expired. Send another if a resend is still available.');
            }

            return $this->issue($channel, $normalized, $key, null, 0);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function resend(string $resetId): array
    {
        $challenge = $this->challenge($resetId);
        if ($challenge === null) {
            throw ValidationException::withMessages([
                'code' => ['This recovery session ended. Start again from Forgot password.'],
            ]);
        }

        return $this->exclusive($challenge['key'], function () use ($resetId, $challenge) {
            $challenge = $this->challenge($resetId) ?? $challenge;
            if ($wait = $this->cooldownLeft($challenge['key'])) {
                return $this->locked($wait);
            }

            if ($this->secondsLeft($challenge) > 0) {
                throw ValidationException::withMessages([
                    'code' => ['Wait for the current code to expire before sending another.'],
                ]);
            }

            if ((int) $challenge['resends_used'] >= self::MAX_RESENDS) {
                return $this->beginCooldown($challenge);
            }

            $user = $this->userFromChallenge($challenge);
            if ($user === null) {
                $this->forget($resetId, $challenge['key']);

                throw ValidationException::withMessages([
                    'credential' => ['No FilSched account uses that email or mobile number.'],
                ]);
            }

            return $this->issue(
                $challenge['channel'],
                null,
                $challenge['key'],
                $user,
                (int) $challenge['resends_used'] + 1,
                $resetId,
            );
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function verify(string $resetId, string $code): array
    {
        $challenge = $this->challenge($resetId);
        if ($challenge === null) {
            throw ValidationException::withMessages([
                'code' => ['This recovery session ended. Start again from Forgot password.'],
            ]);
        }

        return $this->exclusive($challenge['key'], function () use ($resetId, $code) {
            $challenge = $this->challenge($resetId);
            if ($challenge === null) {
                throw ValidationException::withMessages([
                    'code' => ['This recovery session ended. Start again from Forgot password.'],
                ]);
            }

            if ($challenge['grant_hash'] !== null) {
                throw ValidationException::withMessages([
                    'code' => ['That code was already used. Choose a new password.'],
                ]);
            }

            if ($this->secondsLeft($challenge) <= 0) {
                if ((int) $challenge['resends_used'] >= self::MAX_RESENDS) {
                    return $this->beginCooldown($challenge);
                }

                throw ValidationException::withMessages([
                    'code' => ['That code expired. Send another if a resend is still available.'],
                ]);
            }

            if ($challenge['code_hash'] === null || (int) $challenge['attempts'] >= self::MAX_ATTEMPTS) {
                $challenge['code_hash'] = null;
                $this->store($resetId, $challenge);

                throw ValidationException::withMessages([
                    'code' => ['Too many incorrect codes. Use Resend after this code expires, if a resend is still available.'],
                ]);
            }

            $expected = hash_hmac('sha256', $code, (string) config('app.key'));
            if (! hash_equals((string) $challenge['code_hash'], $expected)) {
                $challenge['attempts'] = (int) $challenge['attempts'] + 1;
                $this->store($resetId, $challenge);

                throw ValidationException::withMessages([
                    'code' => ['That code does not match.'],
                ]);
            }

            if ($this->userFromChallenge($challenge) === null) {
                throw ValidationException::withMessages([
                    'code' => ['That code does not match.'],
                ]);
            }

            $grant = Str::random(64);
            $challenge['code_hash'] = null;
            $challenge['grant_hash'] = hash_hmac('sha256', $grant, (string) config('app.key'));
            $challenge['grant_expires_at'] = now()->addSeconds(self::GRANT_SECONDS)->timestamp;
            $this->store($resetId, $challenge);

            return $this->payload($challenge, 'Code accepted. Choose a new password.', $grant);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function complete(string $resetId, string $grant, string $password): array
    {
        $challenge = $this->challenge($resetId);
        if ($challenge === null || $challenge['grant_hash'] === null) {
            throw ValidationException::withMessages([
                'password' => ['Confirm the code again before choosing a password.'],
            ]);
        }

        return $this->exclusive($challenge['key'], function () use ($resetId, $grant, $password) {
            $challenge = $this->challenge($resetId);
            $grantHash = hash_hmac('sha256', $grant, (string) config('app.key'));
            $grantOk = $challenge !== null
                && $challenge['grant_hash'] !== null
                && hash_equals((string) $challenge['grant_hash'], $grantHash)
                && (int) ($challenge['grant_expires_at'] ?? 0) >= now()->timestamp;

            if (! $grantOk) {
                throw ValidationException::withMessages([
                    'password' => ['Confirm the code again before choosing a password.'],
                ]);
            }

            $user = $this->userFromChallenge($challenge);
            if ($user === null) {
                $this->forget($resetId, $challenge['key']);

                throw ValidationException::withMessages([
                    'password' => ['This account can no longer be recovered from the sign-in page.'],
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
            AuditLogger::decision('password_reset', 'Auth', 'Password reset from the sign-in page', [], $user);
            $this->forget($resetId, $challenge['key']);

            return [
                'status' => 200,
                'message' => 'Password updated. Sign in with the new password.',
                'reset_id' => null,
                'expires_in' => 0,
                'resends_remaining' => 0,
                'cooldown_seconds' => 0,
            ];
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function issue(
        string $channel,
        ?string $normalized,
        string $key,
        ?User $knownUser,
        int $resendsUsed,
        ?string $resetId = null,
    ): array {
        $user = $knownUser ?? ($normalized !== null ? $this->findUser($channel, $normalized) : null);
        if ($user === null) {
            throw ValidationException::withMessages([
                'credential' => ['No FilSched account uses that email or mobile number.'],
            ]);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $resetId ??= Str::random(40);

        try {
            $this->messenger->send($user, $channel, $code);
        } catch (Throwable $error) {
            report($error);

            throw ValidationException::withMessages([
                'credential' => ['The code could not be sent. Try again in a moment, or use the other contact on the account.'],
            ]);
        }

        $challenge = [
            'user_id' => $user?->user_id,
            'channel' => $channel,
            'key' => $key,
            'code_hash' => hash_hmac('sha256', $code, (string) config('app.key')),
            'expires_at' => now()->addSeconds(self::CODE_SECONDS)->timestamp,
            'resends_used' => $resendsUsed,
            'attempts' => 0,
            'grant_hash' => null,
            'grant_expires_at' => null,
        ];
        $this->store($resetId, $challenge);
        Cache::put($this->openKey($key), $resetId, now()->addMinutes(20));

        return $this->payload(
            $challenge + ['id' => $resetId],
            $resendsUsed === 0
                ? 'The code was sent to the email or mobile number on the account. Enter it within 60 seconds.'
                : 'A new code was sent. Enter it within 60 seconds.',
        );
    }

    /**
     * @param  array<string, mixed>  $challenge
     * @return array<string, mixed>
     */
    private function beginCooldown(array $challenge): array
    {
        $resetId = (string) ($challenge['id'] ?? Cache::get($this->openKey($challenge['key'])) ?? '');
        $this->forget($resetId, $challenge['key']);
        Cache::put($this->coolKey($challenge['key']), now()->addSeconds(self::COOLDOWN_SECONDS)->timestamp, self::COOLDOWN_SECONDS);

        return $this->locked(self::COOLDOWN_SECONDS);
    }

    /**
     * @return array<string, mixed>
     */
    private function locked(int $seconds): array
    {
        return [
            'status' => 429,
            'message' => 'Too many codes were requested. Wait before trying again.',
            'reset_id' => null,
            'expires_in' => 0,
            'resends_remaining' => 0,
            'cooldown_seconds' => $seconds,
        ];
    }

    /**
     * @param  array<string, mixed>  $challenge
     * @return array<string, mixed>
     */
    private function payload(array $challenge, string $message, ?string $grant = null): array
    {
        $payload = [
            'status' => 200,
            'message' => $message,
            'reset_id' => $challenge['id'] ?? Cache::get($this->openKey($challenge['key'])),
            'expires_in' => $this->secondsLeft($challenge),
            'resends_remaining' => max(0, self::MAX_RESENDS - (int) $challenge['resends_used']),
            'cooldown_seconds' => 0,
        ];

        if ($grant !== null) {
            $payload['grant'] = $grant;
        }

        return $payload;
    }

    /**
     * @param  array<string, mixed>  $challenge
     */
    private function store(string $resetId, array $challenge): void
    {
        $challenge['id'] = $resetId;
        Cache::put($this->challengeKey($resetId), $challenge, now()->addMinutes(20));
    }

    private function forget(string $resetId, string $key): void
    {
        Cache::forget($this->challengeKey($resetId));
        Cache::forget($this->openKey($key));
    }

    /**
     * @return array<string, mixed>|null
     */
    private function challenge(string $resetId): ?array
    {
        $value = Cache::get($this->challengeKey($resetId));

        return is_array($value) ? $value : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function openChallenge(string $key): ?array
    {
        $resetId = Cache::get($this->openKey($key));
        if (! is_string($resetId) || $resetId === '') {
            return null;
        }

        return $this->challenge($resetId);
    }

    /**
     * @param  array<string, mixed>  $challenge
     */
    private function userFromChallenge(array $challenge): ?User
    {
        $userId = $challenge['user_id'] ?? null;
        if ($userId === null) {
            return null;
        }

        return User::query()->where('is_deleted', false)->find($userId);
    }

    private function findUser(string $channel, string $normalized): ?User
    {
        if ($channel === 'email') {
            return User::query()
                ->where('is_deleted', false)
                ->whereRaw('LOWER(email) = ?', [$normalized])
                ->first();
        }

        $tail = substr($normalized, -10);

        return User::query()
            ->where('is_deleted', false)
            ->where('contact_number', 'like', '%'.$tail)
            ->get()
            ->sortBy(fn (User $user) => $user->account_status === 'Active' ? 0 : 1)
            ->first(function (User $user) use ($tail) {
                $digits = preg_replace('/\D+/', '', (string) $user->contact_number) ?? '';

                return str_ends_with($digits, $tail);
            });
    }

    private function normalize(string $channel, string $credential): ?string
    {
        if ($channel === 'email') {
            $email = strtolower(trim($credential));

            return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null;
        }

        $digits = preg_replace('/\D+/', '', $credential) ?? '';
        if (str_starts_with($digits, '63') && strlen($digits) >= 12) {
            $digits = '0'.substr($digits, 2);
        }

        if (strlen($digits) < 10 || strlen($digits) > 15) {
            return null;
        }

        return $digits;
    }

    /**
     * @param  array<string, mixed>  $challenge
     */
    private function secondsLeft(array $challenge): int
    {
        return max(0, (int) $challenge['expires_at'] - now()->timestamp);
    }

    private function cooldownLeft(string $key): int
    {
        $until = Cache::get($this->coolKey($key));

        return is_numeric($until) ? max(0, (int) $until - now()->timestamp) : 0;
    }

    private function key(string $channel, string $normalized): string
    {
        return hash('sha256', $channel.'|'.$normalized);
    }

    private function challengeKey(string $resetId): string
    {
        return 'pw-recovery:'.$resetId;
    }

    private function openKey(string $key): string
    {
        return 'pw-recovery-open:'.$key;
    }

    private function coolKey(string $key): string
    {
        return 'pw-recovery-cool:'.$key;
    }

    /**
     * @template T
     * @param  callable(): T  $callback
     * @return T
     */
    private function exclusive(string $key, callable $callback): mixed
    {
        $lock = Cache::lock('pw-recovery-lock:'.$key, 8);

        try {
            $lock->block(5);

            return $callback();
        } catch (LockTimeoutException) {
            throw ValidationException::withMessages([
                'credential' => ['A recovery request is already being processed. Wait a moment and try again.'],
            ]);
        } finally {
            $lock->release();
        }
    }
}
