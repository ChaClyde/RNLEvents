<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use RuntimeException;

/**
 * Sends a verification email through Resend's HTTP API when RESEND_API_KEY
 * is set. Railway blocks outbound SMTP, so the deployed API uses this path.
 * Without a key, Laravel mail is used so local Gmail SMTP and Mail::fake still work.
 */
final class ResendHttpMail
{
    public function configured(): bool
    {
        return filled(config('services.resend.key'));
    }

    public function send(string $to, Mailable $mail): void
    {
        if (! $this->configured()) {
            if (app()->environment('production')) {
                throw new RuntimeException('Email delivery is not configured on the server.');
            }

            Mail::to($to)->send($mail);

            return;
        }

        $fromAddress = trim((string) config('mail.from.address'));
        $fromName = trim(str_replace(['<', '>'], '', (string) config('mail.from.name')));
        if ($fromAddress === '') {
            throw new RuntimeException('MAIL_FROM_ADDRESS is not set.');
        }

        $response = Http::withToken((string) config('services.resend.key'))
            ->acceptJson()
            ->timeout(15)
            ->post('https://api.resend.com/emails', [
                'from' => $fromName !== '' ? $fromName.' <'.$fromAddress.'>' : $fromAddress,
                'to' => [$to],
                'subject' => $mail->envelope()->subject,
                'html' => $mail->render(),
                'text' => $this->text($mail),
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Resend could not send the verification email.');
        }
    }

    private function text(Mailable $mail): string
    {
        $textView = $mail->content()->text;
        if (! is_string($textView) || $textView === '') {
            return trim(strip_tags($mail->render()));
        }

        return trim(view($textView, $mail->buildViewData())->render());
    }
}
