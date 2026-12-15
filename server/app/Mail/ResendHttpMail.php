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
        return $this->apiKey() !== '';
    }

    private function apiKey(): string
    {
        return trim((string) config('services.resend.key'), " \t\n\r\0\x0B\"'");
    }

    public function send(string $to, Mailable $mail): void
    {
        if (! $this->configured()) {
            if (app()->environment('production')) {
                throw new RuntimeException('RESEND_API_KEY is missing on the server.');
            }

            Mail::to($to)->send($mail);

            return;
        }

        $fromAddress = trim((string) config('mail.from.address'));
        $fromName = trim(str_replace(['<', '>'], '', (string) config('mail.from.name')));
        if ($fromAddress === '' || ! filter_var($fromAddress, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException('MAIL_FROM_ADDRESS must be an address on your verified Resend domain.');
        }

        $response = Http::withToken($this->apiKey())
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
            $detail = $response->json('message');
            if (! is_string($detail) || trim($detail) === '') {
                $detail = 'Resend returned HTTP '.$response->status().'.';
            }

            throw new RuntimeException(trim($detail));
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
