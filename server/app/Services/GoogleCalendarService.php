<?php

namespace App\Services;

use App\Http\Controllers\Api\CalendarController;
use App\Models\GoogleCalendarConnection;
use App\Models\GoogleCalendarEvent;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Throwable;

class GoogleCalendarService
{
    private const TIMEZONE = 'Asia/Manila';

    public function configured(): bool
    {
        return filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'));
    }

    public function authorizationUrl(User $user): string
    {
        $this->assertConfigured();

        $state = Crypt::encryptString(json_encode([
            'user_id' => $user->user_id,
            'exp' => now()->addMinutes(15)->getTimestamp(),
        ], JSON_THROW_ON_ERROR));

        $query = http_build_query([
            'client_id' => config('services.google.client_id'),
            'redirect_uri' => config('services.google.redirect'),
            'response_type' => 'code',
            'scope' => implode(' ', [
                'openid',
                'email',
                'https://www.googleapis.com/auth/calendar.events',
            ]),
            'access_type' => 'offline',
            'prompt' => 'consent',
            'include_granted_scopes' => 'true',
            'state' => $state,
        ]);

        return 'https://accounts.google.com/o/oauth2/v2/auth?' . $query;
    }

    public function userIdFromState(string $state): int
    {
        try {
            $payload = json_decode(Crypt::decryptString($state), true, 512, JSON_THROW_ON_ERROR);
        } catch (Throwable) {
            throw new GoogleCalendarException('The Google sign-in link expired. Connect again.');
        }

        $userId = (int) ($payload['user_id'] ?? 0);
        $expires = (int) ($payload['exp'] ?? 0);

        if ($userId < 1 || $expires < now()->getTimestamp()) {
            throw new GoogleCalendarException('The Google sign-in link expired. Connect again.');
        }

        return $userId;
    }

    public function connect(User $user, string $code): GoogleCalendarConnection
    {
        $this->assertConfigured();

        $token = $this->tokenRequest([
            'code' => $code,
            'grant_type' => 'authorization_code',
            'redirect_uri' => config('services.google.redirect'),
        ]);

        $existing = GoogleCalendarConnection::query()
            ->where('user_id', $user->user_id)
            ->first();

        $refreshToken = $token['refresh_token'] ?? $existing?->refresh_token;
        if (!is_string($refreshToken) || $refreshToken === '') {
            throw new GoogleCalendarException('Google did not allow calendar access. Connect again and approve the request.');
        }

        $email = $this->googleEmail($token['access_token']);

        return GoogleCalendarConnection::query()->updateOrCreate(
            ['user_id' => $user->user_id],
            [
                'google_email' => $email,
                'refresh_token' => $refreshToken,
            ],
        );
    }

    /**
     * @return array{synced: int, removed: int}
     */
    public function sync(User $user): array
    {
        @set_time_limit(0);

        $connection = $this->connectionFor($user);
        $accessToken = $this->accessToken($connection);
        [$from, $to] = $this->window();

        $items = app(CalendarController::class)->itemsBetween($user, $from, $to);
        $storedBySource = GoogleCalendarEvent::query()
            ->where('user_id', $user->user_id)
            ->get()
            ->keyBy('source_id');

        $seen = [];
        $synced = 0;
        $pending = [];

        foreach ($items as $item) {
            $sourceId = (string) ($item['id'] ?? '');
            if ($sourceId === '') {
                continue;
            }

            $body = $this->eventBody($item);
            $hash = hash('sha256', json_encode($body, JSON_THROW_ON_ERROR));
            $seen[] = $sourceId;
            $stored = $storedBySource->get($sourceId);

            if ($stored && hash_equals($stored->content_hash, $hash)) {
                $synced++;
                continue;
            }

            $pending[] = [
                'source_id' => $sourceId,
                'hash' => $hash,
                'starts_on' => substr((string) $item['start'], 0, 10),
                'ends_on' => substr((string) $item['end'], 0, 10),
                'body' => $body,
                'google_event_id' => $stored?->google_event_id,
            ];
        }

        $synced += $this->pushEvents($user, $accessToken, $pending);
        $removed = $this->removeMissing($user, $accessToken, $from, $to, $seen);

        return ['synced' => $synced, 'removed' => $removed];
    }

    public function disconnect(User $user): void
    {
        $connection = GoogleCalendarConnection::query()
            ->where('user_id', $user->user_id)
            ->first();

        if (!$connection) {
            return;
        }

        try {
            $accessToken = $this->accessToken($connection);
            $ids = GoogleCalendarEvent::query()
                ->where('user_id', $user->user_id)
                ->pluck('google_event_id')
                ->all();
            $this->deleteGoogleEvents($accessToken, $ids);
        } catch (GoogleCalendarException) {
            // The Gmail grant is already unusable. Drop the local link anyway.
        }

        GoogleCalendarEvent::query()->where('user_id', $user->user_id)->delete();
        $connection->delete();
    }

    /**
     * @return array{0: string, 1: string}
     */
    public function window(): array
    {
        return [
            now()->subMonth()->startOfMonth()->toDateString(),
            now()->addMonths(5)->endOfMonth()->toDateString(),
        ];
    }

    private function connectionFor(User $user): GoogleCalendarConnection
    {
        $connection = GoogleCalendarConnection::query()
            ->where('user_id', $user->user_id)
            ->first();

        if (!$connection) {
            throw new GoogleCalendarException('Connect a Gmail account before syncing the schedule.');
        }

        return $connection;
    }

    private function assertConfigured(): void
    {
        if (!$this->configured()) {
            throw new GoogleCalendarException('Google sign-in is not set up on this server yet.');
        }
    }

    /**
     * @param  array<string, string>  $fields
     * @return array<string, mixed>
     */
    private function tokenRequest(array $fields): array
    {
        $response = Http::asForm()
            ->acceptJson()
            ->timeout(20)
            ->post('https://oauth2.googleapis.com/token', array_merge($fields, [
                'client_id' => config('services.google.client_id'),
                'client_secret' => config('services.google.client_secret'),
            ]));

        $token = $response->json();
        if (!$response->successful() || !is_array($token) || !is_string($token['access_token'] ?? null)) {
            throw new GoogleCalendarException('Google did not accept the sign-in. Connect again.');
        }

        return $token;
    }

    private function accessToken(GoogleCalendarConnection $connection): string
    {
        $token = $this->tokenRequest([
            'refresh_token' => $connection->refresh_token,
            'grant_type' => 'refresh_token',
        ]);

        return $token['access_token'];
    }

    private function googleEmail(string $accessToken): string
    {
        $response = Http::withToken($accessToken)
            ->acceptJson()
            ->timeout(20)
            ->get('https://www.googleapis.com/oauth2/v2/userinfo');

        $email = $response->json('email');
        if (!$response->successful() || !is_string($email) || $email === '') {
            throw new GoogleCalendarException('Google did not share the Gmail address for this account.');
        }

        return $email;
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function eventBody(array $item): array
    {
        $start = $this->wallClock((string) ($item['start'] ?? ''));
        $end = $this->wallClock((string) ($item['end'] ?? ''));
        if ($end <= $start) {
            $end = date('Y-m-d\TH:i:s', strtotime($start . ' +30 minutes'));
        }

        $lines = array_filter([
            ucfirst(str_replace('_', ' ', (string) ($item['type'] ?? 'schedule'))) . ' · ' . ($item['status'] ?? ''),
            $item['resource_label'] ?? null,
            filled($item['requested_by'] ?? null) ? 'Requested by ' . $item['requested_by'] : null,
            $item['office'] ?? null,
            $item['unavailability_reason'] ?? null,
            'From FilSched',
        ]);

        return [
            'summary' => (string) ($item['title'] ?? 'FilSched'),
            'description' => implode("\n", $lines),
            'location' => (string) ($item['destination'] ?? $item['resource_label'] ?? 'Filamer Christian University'),
            'start' => ['dateTime' => $start, 'timeZone' => self::TIMEZONE],
            'end' => ['dateTime' => $end, 'timeZone' => self::TIMEZONE],
        ];
    }

    private function wallClock(string $value): string
    {
        if (!preg_match('/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/', $value, $match)) {
            throw new GoogleCalendarException('A schedule is missing its time.');
        }

        return $match[1] . 'T' . $match[2] . ':' . ($match[3] ?? '00');
    }

    /**
     * @param  list<array<string, mixed>>  $pending
     */
    private function pushEvents(User $user, string $accessToken, array $pending): int
    {
        $synced = 0;
        $recreate = [];

        foreach (array_chunk($pending, 40) as $chunk) {
            $operations = [];
            foreach ($chunk as $row) {
                $operations[] = $row['google_event_id']
                    ? [
                        'key' => $row['source_id'],
                        'method' => 'PATCH',
                        'path' => '/calendar/v3/calendars/primary/events/' . rawurlencode((string) $row['google_event_id']),
                        'body' => $row['body'],
                    ]
                    : [
                        'key' => $row['source_id'],
                        'method' => 'POST',
                        'path' => '/calendar/v3/calendars/primary/events',
                        'body' => $row['body'],
                    ];
            }

            $results = $this->sendBatch($accessToken, $operations);
            foreach ($chunk as $row) {
                $result = $results[$row['source_id']] ?? null;
                if ($result === null || $result['status'] === 401) {
                    throw new GoogleCalendarException('Google Calendar refused the connected Gmail account. Connect again.');
                }
                if ($result['status'] === 404 && $row['google_event_id']) {
                    $recreate[] = $row;
                    continue;
                }
                if ($result['status'] >= 300 || !is_string($result['id']) || $result['id'] === '') {
                    throw new GoogleCalendarException('Google Calendar did not save a schedule.');
                }

                $this->storeEvent($user, $row, $result['id']);
                $synced++;
            }
        }

        if ($recreate !== []) {
            foreach ($recreate as &$row) {
                $row['google_event_id'] = null;
            }
            unset($row);
            $synced += $this->pushEvents($user, $accessToken, $recreate);
        }

        return $synced;
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function storeEvent(User $user, array $row, string $googleId): void
    {
        GoogleCalendarEvent::query()->updateOrCreate(
            [
                'user_id' => $user->user_id,
                'source_id' => $row['source_id'],
            ],
            [
                'google_event_id' => $googleId,
                'content_hash' => $row['hash'],
                'starts_on' => $row['starts_on'],
                'ends_on' => $row['ends_on'],
            ],
        );
    }

    /**
     * @param  list<string>  $seen
     */
    private function removeMissing(User $user, string $accessToken, string $from, string $to, array $seen): int
    {
        $stale = GoogleCalendarEvent::query()
            ->where('user_id', $user->user_id)
            ->whereDate('starts_on', '<=', $to)
            ->whereDate('ends_on', '>=', $from)
            ->when($seen !== [], fn ($query) => $query->whereNotIn('source_id', $seen))
            ->get();

        if ($stale->isEmpty()) {
            return 0;
        }

        $this->deleteGoogleEvents($accessToken, $stale->pluck('google_event_id')->all());
        GoogleCalendarEvent::query()
            ->whereIn('id', $stale->pluck('id')->all())
            ->delete();

        return $stale->count();
    }

    /**
     * @param  list<string>  $googleEventIds
     */
    private function deleteGoogleEvents(string $accessToken, array $googleEventIds): void
    {
        foreach (array_chunk($googleEventIds, 40) as $chunk) {
            $operations = [];
            foreach ($chunk as $googleEventId) {
                $operations[] = [
                    'key' => $googleEventId,
                    'method' => 'DELETE',
                    'path' => '/calendar/v3/calendars/primary/events/' . rawurlencode($googleEventId),
                    'body' => null,
                ];
            }

            $results = $this->sendBatch($accessToken, $operations);
            foreach ($chunk as $googleEventId) {
                $status = $results[$googleEventId]['status'] ?? 500;
                if ($status === 404 || $status < 300) {
                    continue;
                }
                throw new GoogleCalendarException('Google Calendar did not remove a schedule.');
            }
        }
    }

    /**
     * @param  list<array{key: string, method: string, path: string, body: array<string, mixed>|null}>  $operations
     * @return array<string, array{status: int, id: ?string}>
     */
    private function sendBatch(string $accessToken, array $operations): array
    {
        if ($operations === []) {
            return [];
        }

        $boundary = 'filsched_' . bin2hex(random_bytes(8));
        $payload = '';
        foreach ($operations as $operation) {
            $payload .= "--{$boundary}\r\n";
            $payload .= "Content-Type: application/http\r\n";
            $payload .= 'Content-ID: <' . $operation['key'] . ">\r\n\r\n";
            $payload .= $operation['method'] . ' ' . $operation['path'] . " HTTP/1.1\r\n";
            if ($operation['body'] !== null) {
                $json = json_encode($operation['body'], JSON_THROW_ON_ERROR);
                $payload .= "Content-Type: application/json\r\n\r\n";
                $payload .= $json . "\r\n";
            } else {
                $payload .= "\r\n";
            }
        }
        $payload .= "--{$boundary}--\r\n";

        $response = Http::withToken($accessToken)
            ->withBody($payload, 'multipart/mixed; boundary=' . $boundary)
            ->timeout(45)
            ->post('https://www.googleapis.com/batch/calendar/v3');

        if ($response->status() === 401) {
            throw new GoogleCalendarException('Google Calendar refused the connected Gmail account. Connect again.');
        }
        if (!$response->successful()) {
            throw new GoogleCalendarException('Google Calendar did not save the schedules.');
        }

        return $this->parseBatch($response->header('Content-Type'), $response->body());
    }

    /**
     * @return array<string, array{status: int, id: ?string}>
     */
    private function parseBatch(?string $contentType, string $raw): array
    {
        $boundary = '';
        if (is_string($contentType) && preg_match('/boundary="?([^";]+)"?/', $contentType, $match)) {
            $boundary = $match[1];
        }
        if ($boundary === '') {
            throw new GoogleCalendarException('Google Calendar returned an unreadable response.');
        }

        $results = [];
        foreach (explode('--' . $boundary, $raw) as $part) {
            if (!preg_match('/Content-ID:\s*<?([^>\r\n]+)>?/i', $part, $idMatch)) {
                continue;
            }
            if (!preg_match('/HTTP\/1\.[01]\s+(\d{3})/', $part, $statusMatch)) {
                continue;
            }

            $key = preg_replace('/^response-/', '', trim($idMatch[1], "<> \t")) ?? '';
            $eventId = null;
            if (preg_match('/\{.*\}/s', $part, $jsonMatch)) {
                $json = json_decode($jsonMatch[0], true);
                if (is_array($json) && is_string($json['id'] ?? null)) {
                    $eventId = $json['id'];
                }
            }

            $results[$key] = [
                'status' => (int) $statusMatch[1],
                'id' => $eventId,
            ];
        }

        return $results;
    }
}
