<?php

namespace App\Auth;

use App\Mail\PasswordResetCodeMail;
use App\Mail\ResendHttpMail;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use RuntimeException;

final class RecoveryMessenger
{
    public function smsConfigured(): bool
    {
        return filled(config('services.semaphore.key'));
    }

    public function send(User $user, string $channel, string $code): void
    {
        if ($channel === 'email') {
            app(ResendHttpMail::class)->send($user->email, new PasswordResetCodeMail($code));

            return;
        }

        $number = preg_replace('/\D+/', '', (string) $user->contact_number) ?? '';
        if ($number === '' || ! $this->smsConfigured()) {
            throw new RuntimeException('Text delivery is not available.');
        }

        $payload = [
            'apikey' => config('services.semaphore.key'),
            'number' => $number,
            'message' => 'Your FilSched password code is '.$code.'. It expires in 60 seconds.',
        ];
        if (filled(config('services.semaphore.sender'))) {
            $payload['sendername'] = config('services.semaphore.sender');
        }

        $response = Http::asForm()
            ->timeout(10)
            ->post('https://api.semaphore.co/api/v4/messages', $payload);

        if (! $response->successful()) {
            throw new RuntimeException('Text delivery failed.');
        }
    }
}
