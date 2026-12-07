<?php

namespace App\Http\Controllers\Api;

use App\Auth\Totp;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserSession;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class SystemSettingsController extends Controller
{
    public function account(Request $request)
    {
        $user = $request->user();
        UserSession::record($user, $request);

        return response()->json([
            'message' => 'Account security loaded.',
            'data' => $this->accountData($user, $request),
        ]);
    }

    public function password(Request $request)
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'new_password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $request->user();
        $user->password = $validated['new_password'];
        $user->must_change_password = false;
        $user->save();

        return response()->json([
            'message' => 'Password changed.',
        ]);
    }

    public function beginTwoFactor(Request $request)
    {
        $user = $request->user();
        $secret = Totp::secret();
        $user->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_enabled' => false,
        ])->save();

        return response()->json([
            'message' => 'Enter this key in an authenticator app, then confirm the 6-digit code.',
            'data' => [
                'secret' => $secret,
                'account' => $user->email,
                'issuer' => 'FilSched',
            ],
        ]);
    }

    public function confirmTwoFactor(Request $request)
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $user = $request->user();
        if (! $user->two_factor_secret || ! Totp::verify($user->two_factor_secret, $validated['code'])) {
            throw ValidationException::withMessages([
                'code' => ['That code does not match the authenticator key.'],
            ]);
        }

        $user->forceFill(['two_factor_enabled' => true])->save();

        return response()->json([
            'message' => 'Two-factor authentication is on.',
            'data' => $this->accountData($user->fresh(), $request),
        ]);
    }

    public function disableTwoFactor(Request $request)
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
        ]);

        $user = $request->user();
        if (! Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password is incorrect.'],
            ]);
        }

        $user->forceFill([
            'two_factor_enabled' => false,
            'two_factor_secret' => null,
        ])->save();

        return response()->json([
            'message' => 'Two-factor authentication is off.',
            'data' => $this->accountData($user->fresh(), $request),
        ]);
    }

    public function sessions(Request $request)
    {
        $current = $request->session()->getId();
        $rows = UserSession::query()
            ->where('user_id', $request->user()->user_id)
            ->orderByDesc('last_seen_at')
            ->limit(20)
            ->get();

        return response()->json([
            'message' => 'Sessions loaded.',
            'data' => $rows->map(fn (UserSession $row) => [
                'user_session_id' => $row->user_session_id,
                'ip_address' => $row->ip_address,
                'user_agent' => $row->user_agent,
                'last_seen_at' => $row->last_seen_at?->format('M j, Y g:i A'),
                'current' => $row->session_id === $current,
            ])->values(),
        ]);
    }

    public function revokeSession(Request $request, int $userSession)
    {
        $row = UserSession::query()
            ->where('user_id', $request->user()->user_id)
            ->findOrFail($userSession);

        if ($row->session_id === $request->session()->getId()) {
            throw ValidationException::withMessages([
                'session' => ['Use Sign out to close the session you are using now.'],
            ]);
        }

        $request->session()->getHandler()->destroy($row->session_id);
        $row->delete();

        return response()->json([
            'message' => 'That session was signed out.',
        ]);
    }

    private function accountData(User $user, Request $request): array
    {
        return [
            'username' => $user->username,
            'last_login_at' => $user->last_login_at?->format('M j, Y g:i A'),
            'last_activity_at' => $user->last_activity_at?->format('M j, Y g:i A'),
            'two_factor_enabled' => (bool) $user->two_factor_enabled,
            'two_factor_pending' => filled($user->two_factor_secret) && ! $user->two_factor_enabled,
        ];
    }
}
