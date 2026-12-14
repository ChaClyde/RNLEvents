<?php

namespace App\Http\Controllers\Api;

use App\Audit\AuditLogger;
use App\Auth\Totp;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserSession;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $validated = $request->validate([
            'login' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()
            ->with(['role', 'office'])
            ->where('is_deleted', false)
            ->where(function ($query) use ($validated) {
                $query->where('email', $validated['login'])
                    ->orWhere('username', $validated['login']);
            })
            ->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            AuditLogger::failedLogin($validated['login']);

            throw ValidationException::withMessages([
                'login' => ['The provided credentials are incorrect.'],
            ]);
        }

        if ($user->account_status !== 'Active') {
            $waitingForApproval = $user->role_id === null && $user->email_verified_at !== null;

            return response()->json([
                'message' => $waitingForApproval
                    ? 'Your email is confirmed. A Super Admin must approve this account and assign a role before you can sign in.'
                    : 'This account is inactive. Contact an administrator.',
            ], 403);
        }

        if ($user->role === null || $user->role->is_deleted || $user->role->status !== 'active') {
            return response()->json([
                'message' => 'This account does not have an active role.',
            ], 403);
        }

        if ($user->two_factor_enabled && $user->two_factor_secret) {
            $challenge = Str::random(64);
            Cache::put('filsched-two-factor:'.$challenge, $user->user_id, now()->addMinutes(5));

            return response()->json([
                'message' => 'Enter the code from your authenticator app.',
                'two_factor_required' => true,
                'challenge' => $challenge,
            ]);
        }

        return $this->completeLogin($request, $user);
    }

    public function confirmTwoFactor(Request $request)
    {
        $validated = $request->validate([
            'challenge' => ['required', 'string'],
            'code' => ['required', 'string', 'size:6'],
        ]);

        $cacheKey = 'filsched-two-factor:'.$validated['challenge'];
        $userId = Cache::get($cacheKey);
        $user = $userId ? User::query()->with(['role', 'office'])->find($userId) : null;

        if (! $user || ! $user->two_factor_secret || ! Totp::verify($user->two_factor_secret, $validated['code'])) {
            throw ValidationException::withMessages([
                'code' => ['That code does not match. Use the current 6-digit code from the authenticator app. This sign-in step stays open for 5 minutes.'],
            ]);
        }

        Cache::forget($cacheKey);

        return $this->completeLogin($request, $user);
    }

    private function completeLogin(Request $request, User $user)
    {
        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        $user->forceFill([
            'last_login_at' => now(),
            'last_activity_at' => now(),
        ])->save();
        UserSession::record($user, $request);
        AuditLogger::login($user);

        return response()->json([
            'message' => 'Logged in successfully.',
            ...$user->fresh()->toAuthenticatedArray(),
        ]);
    }

    public function logout(Request $request)
    {
        $user = $request->user();
        AuditLogger::logout($user instanceof User ? $user : null);

        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    public function me(Request $request)
    {
        /** @var User $user */
        $user = $request->user();

        $user->forceFill([
            'last_activity_at' => now(),
        ])->save();
        UserSession::record($user, $request);

        return response()->json($user->toAuthenticatedArray());
    }
}
