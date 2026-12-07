<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GoogleCalendarConnection;
use App\Models\User;
use App\Services\GoogleCalendarException;
use App\Services\GoogleCalendarService;
use Illuminate\Http\Request;

class GoogleCalendarController extends Controller
{
    public function __construct(private readonly GoogleCalendarService $google)
    {
    }

    public function status(Request $request)
    {
        $connection = GoogleCalendarConnection::query()
            ->where('user_id', $request->user()->user_id)
            ->first();

        return response()->json([
            'configured' => $this->google->configured(),
            'connected' => $connection !== null,
            'email' => $connection?->google_email,
        ]);
    }

    public function connect(Request $request)
    {
        try {
            return response()->json([
                'url' => $this->google->authorizationUrl($request->user()),
            ]);
        } catch (GoogleCalendarException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }
    }

    public function callback(Request $request)
    {
        $code = (string) $request->query('code', '');
        $state = (string) $request->query('state', '');

        if ($code === '' || $state === '') {
            return $this->redirectToCalendar('error', 'Google did not finish the sign-in.');
        }

        try {
            $user = User::query()
                ->where('user_id', $this->google->userIdFromState($state))
                ->where('is_deleted', false)
                ->first();

            if (!$user) {
                return $this->redirectToCalendar('error', 'The signed-in FilSched account could not be found.');
            }

            $connection = $this->google->connect($user, $code);
            $result = $this->google->sync($user);

            return $this->redirectToCalendar('connected', sprintf(
                'Connected %s. %d schedule%s sent to Google Calendar.',
                $connection->google_email,
                $result['synced'],
                $result['synced'] === 1 ? '' : 's',
            ));
        } catch (GoogleCalendarException $exception) {
            return $this->redirectToCalendar('error', $exception->getMessage());
        }
    }

    public function sync(Request $request)
    {
        try {
            $result = $this->google->sync($request->user());
            $email = GoogleCalendarConnection::query()
                ->where('user_id', $request->user()->user_id)
                ->value('google_email');

            return response()->json([
                'message' => sprintf(
                    '%d schedule%s sent to %s.',
                    $result['synced'],
                    $result['synced'] === 1 ? '' : 's',
                    $email,
                ),
                'synced' => $result['synced'],
                'removed' => $result['removed'],
                'email' => $email,
            ]);
        } catch (GoogleCalendarException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }
    }

    public function disconnect(Request $request)
    {
        $this->google->disconnect($request->user());

        return response()->json([
            'message' => 'Gmail was disconnected from the schedule calendar.',
        ]);
    }

    private function redirectToCalendar(string $status, string $message)
    {
        $frontend = rtrim((string) config('app.frontend_url'), '/');

        return redirect()->away($frontend . '/calendar?' . http_build_query([
            'google' => $status,
            'message' => $message,
        ]));
    }
}
