<?php

namespace App\Http\Controllers\Api;

use App\Auth\EmailPasswordReset;
use App\Auth\PasswordRecovery;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class PasswordRecoveryController extends Controller
{
    public function requestCode(Request $request, PasswordRecovery $recovery)
    {
        $validated = $request->validate([
            'channel' => ['required', 'in:email,phone'],
            'credential' => ['required', 'string', 'max:255'],
        ]);

        return $this->respond($recovery->request($validated['channel'], $validated['credential']));
    }

    public function resend(Request $request, PasswordRecovery $recovery)
    {
        $validated = $request->validate([
            'reset_id' => ['required', 'string', 'max:80'],
        ]);

        return $this->respond($recovery->resend($validated['reset_id']));
    }

    public function verify(Request $request, PasswordRecovery $recovery)
    {
        $validated = $request->validate([
            'reset_id' => ['required', 'string', 'max:80'],
            'code' => ['required', 'digits:6'],
        ]);

        return $this->respond($recovery->verify($validated['reset_id'], $validated['code']));
    }

    public function csrfCookie(Request $request)
    {
        $request->session()->token();

        return response()->noContent();
    }

    public function sendLink(Request $request, EmailPasswordReset $reset)
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'max:255'],
        ]);

        return response()->json($reset->send($validated['email']));
    }

    public function completeLink(Request $request, EmailPasswordReset $reset)
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'max:80'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        return response()->json($reset->complete($validated['token'], $validated['password']));
    }

    public function reset(Request $request, PasswordRecovery $recovery)
    {
        $validated = $request->validate([
            'reset_id' => ['required', 'string', 'max:80'],
            'grant' => ['required', 'string', 'max:80'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        return $this->respond($recovery->complete(
            $validated['reset_id'],
            $validated['grant'],
            $validated['password'],
        ));
    }

    /**
     * @param  array<string, mixed>  $result
     */
    private function respond(array $result)
    {
        $status = (int) ($result['status'] ?? 200);
        unset($result['status']);

        return response()->json($result, $status);
    }
}
