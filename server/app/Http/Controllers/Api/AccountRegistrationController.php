<?php

namespace App\Http\Controllers\Api;

use App\Auth\AccountRegistration;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class AccountRegistrationController extends Controller
{
    private const NAME_REGEX = '/^[\p{L}\s.\'-]+$/u';

    public function __construct(private readonly AccountRegistration $registration)
    {
    }

    public function offices()
    {
        return response()->json([
            'offices' => $this->registration->offices(),
        ]);
    }

    public function sendCode(Request $request)
    {
        $validated = $request->validate([
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('tbl_users', 'email'),
            ],
        ], [
            'email.unique' => 'This email address is already registered.',
        ]);

        try {
            $this->registration->sendCode($validated['email']);
        } catch (RuntimeException $exception) {
            $message = str_contains($exception->getMessage(), 'not configured')
                ? 'The server is not set up to send email yet, so the verification code could not be sent.'
                : 'The verification code could not be sent. Try again in a moment.';

            throw ValidationException::withMessages([
                'email' => [$message],
            ]);
        }

        return response()->json([
            'message' => 'A verification code was sent to that email. It expires in 10 minutes.',
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'min:2', 'max:55', 'regex:'.self::NAME_REGEX],
            'middle_name' => ['nullable', 'string', 'min:2', 'max:55', 'regex:'.self::NAME_REGEX],
            'last_name' => ['required', 'string', 'min:2', 'max:55', 'regex:'.self::NAME_REGEX],
            'suffix_name' => ['nullable', 'string', 'max:10', 'regex:'.self::NAME_REGEX],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('tbl_users', 'email'),
            ],
            'username' => [
                'required',
                'string',
                'min:3',
                'max:255',
                Rule::unique('tbl_users', 'username'),
            ],
            'position' => ['nullable', 'string', 'max:100'],
            'contact_number' => ['nullable', 'string', 'max:30'],
            'office_id' => [
                'required',
                'integer',
                Rule::exists('tbl_offices', 'office_id')->where(
                    fn ($query) => $query->where('is_deleted', false)->where('status', 'active')
                ),
            ],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'code' => ['required', 'string'],
        ], [
            'first_name.regex' => 'The first name may only contain letters, spaces, periods, apostrophes, and hyphens.',
            'middle_name.regex' => 'The middle name may only contain letters, spaces, periods, apostrophes, and hyphens.',
            'last_name.regex' => 'The last name may only contain letters, spaces, periods, apostrophes, and hyphens.',
            'suffix_name.regex' => 'The suffix may only contain letters, spaces, periods, apostrophes, and hyphens.',
            'email.unique' => 'This email address is already registered.',
            'username.unique' => 'This username is already taken.',
            'office_id.exists' => 'The selected office is unavailable or inactive.',
        ]);

        $user = $this->registration->create($validated, $validated['code']);

        return response()->json([
            'message' => 'Your email is confirmed. A Super Admin must approve this account and assign a role before you can sign in.',
            'user_id' => $user->user_id,
        ], 201);
    }
}
