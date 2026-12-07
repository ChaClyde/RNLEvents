<?php

namespace App\Audit;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Throwable;

class AuditLogger
{
    private static bool $recording = false;

    /** @var list<string> */
    private const HIDDEN = [
        'password',
        'two_factor_secret',
        'remember_token',
    ];

    /** @var list<string> */
    private const IGNORED = [
        'updated_at',
        'created_at',
        'last_activity_at',
        'last_login_at',
    ];

    public static function login(User $user): void
    {
        $role = $user->role?->name ?: 'User';
        self::write('login', 'Auth', 'Logged in ('.$role.')', null, null, $user, null);
    }

    public static function logout(?User $user): void
    {
        $role = $user?->role?->name ?: 'User';
        self::write('logout', 'Auth', 'Logged out ('.$role.')', null, null, $user, null);
    }

    public static function failedLogin(string $login): void
    {
        self::write(
            'failed_login',
            'Sign in',
            'Failed sign-in for '.$login,
            null,
            ['login' => $login],
            null,
            null,
        );
    }

    public static function created(Model $model): void
    {
        if ($model instanceof \App\Models\Vehicle) {
            return;
        }

        if ($model instanceof \App\Models\Event && filled($model->event_booking_id)) {
            return;
        }

        $module = self::module($model);
        self::added($module, 'Added '.$module.' '.self::label($model), ActivitySnapshot::model($model), $model);
    }

    public static function updated(Model $model): void
    {
        $changes = array_diff_key($model->getChanges(), array_flip(self::IGNORED));
        if ($changes === []) {
            return;
        }

        $passwordChanged = array_key_exists('password', $changes);
        $original = new $model;
        $original->setRawAttributes($model->getRawOriginal(), true);
        $original->syncOriginal();

        $before = ActivitySnapshot::model($original);
        $after = ActivitySnapshot::model($model, $passwordChanged);
        if ($passwordChanged) {
            $before['Password'] = 'Hidden';
        }

        $module = self::module($model);
        self::edited(
            $module,
            'Edited '.$module.' '.self::label($model),
            $before,
            $after,
            $model,
        );
    }

    public static function deleted(Model $model): void
    {
        $module = self::module($model);
        self::removed($module, 'Removed '.$module.' '.self::label($model), ActivitySnapshot::model($model), $model);
    }

    public static function added(string $module, string $summary, array $after, ?Model $subject): void
    {
        self::write('created', $module, $summary, null, $after, null, $subject);
    }

    public static function edited(string $module, string $summary, array $before, array $after, ?Model $subject): void
    {
        self::write('updated', $module, $summary, $before, $after, null, $subject);
    }

    public static function removed(string $module, string $summary, array $before, ?Model $subject): void
    {
        self::write('deleted', $module, $summary, $before, null, null, $subject);
    }

    public static function decision(string $action, string $module, string $summary, array $detail, ?Model $subject): void
    {
        self::write($action, $module, $summary, null, $detail, null, $subject);
    }

    /**
     * @param  array<string, mixed>|null  $before
     * @param  array<string, mixed>|null  $after
     */
    private static function write(
        string $action,
        string $module,
        string $summary,
        ?array $before,
        ?array $after,
        ?User $actor,
        ?Model $subject,
    ): void {
        if (self::$recording) {
            return;
        }

        if (app()->runningInConsole() && ! app()->runningUnitTests()) {
            return;
        }

        self::$recording = true;

        try {
            $user = $actor ?? (Auth::user() instanceof User ? Auth::user() : null);
            $request = request();

            $user?->loadMissing('role');

            AuditLog::query()->create([
                'user_id' => $user?->user_id,
                'actor_name' => $user?->full_name ?: $user?->username,
                'username' => $user?->username,
                'role_name' => $user?->role?->name,
                'action' => $action,
                'module' => $module,
                'subject_type' => $subject ? $subject::class : null,
                'subject_id' => $subject ? (string) $subject->getKey() : null,
                'summary' => mb_substr($summary, 0, 500),
                'before' => $before === [] ? null : $before,
                'after' => $after === [] ? null : $after,
                'ip_address' => $request?->ip(),
                'user_agent' => $request ? mb_substr((string) $request->userAgent(), 0, 255) : null,
                'created_at' => now(),
            ]);
        } catch (Throwable) {
            // A logging failure must not block the action the user just took.
        } finally {
            self::$recording = false;
        }
    }

    private static function module(Model $model): string
    {
        return match ($model::class) {
            \App\Models\User::class => 'Account',
            \App\Models\Role::class => 'Role',
            \App\Models\Office::class => 'Office',
            \App\Models\Venue::class => 'Venue',
            \App\Models\VenueRate::class => 'Venue rate',
            \App\Models\VenueRateCharge::class => 'Venue charge',
            \App\Models\VenueResource::class => 'Venue resource',
            \App\Models\VenueMaintenance::class => 'Venue maintenance',
            \App\Models\Event::class => 'Event',
            \App\Models\EventBooking::class => 'Event booking',
            \App\Models\EventBookingSchedule::class => 'Event schedule',
            \App\Models\EventBookingResource::class => 'Event resource',
            \App\Models\EventBookingApproval::class => 'Event approval',
            \App\Models\EventBookingAttachment::class => 'Event attachment',
            \App\Models\EventBookingFeeLine::class => 'Event fee',
            \App\Models\EventBookingFeeRate::class => 'Event fee rate',
            \App\Models\EventBookingFeeSnapshot::class => 'Event fee snapshot',
            \App\Models\Vehicle::class => 'Vehicle',
            \App\Models\VehicleMaintenance::class => 'Vehicle maintenance',
            \App\Models\Driver::class => 'Driver',
            \App\Models\VehicleBooking::class => 'Vehicle booking',
            \App\Models\VehicleBookingApproval::class => 'Vehicle approval',
            \App\Models\VehicleBookingAttachment::class => 'Vehicle attachment',
            \App\Models\Announcement::class => 'Announcement',
            \App\Models\Conversation::class => 'Conversation',
            \App\Models\Message::class => 'Message',
            default => class_basename($model),
        };
    }

    private static function label(Model $model): string
    {
        foreach (['office_name', 'venue_name', 'event_name', 'vehicle_name', 'full_name', 'name', 'title', 'destination', 'username', 'body'] as $key) {
            $value = $model->getAttribute($key);
            if (is_string($value) && trim($value) !== '') {
                return mb_substr(trim($value), 0, 120);
            }
        }

        $key = $model->getKey();

        return $key ? '#'.$key : 'record';
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    private static function visibleAttributes(array $attributes): array
    {
        $visible = [];
        foreach ($attributes as $key => $value) {
            if (in_array($key, self::IGNORED, true) || in_array($key, self::HIDDEN, true)) {
                continue;
            }
            $visible[$key] = self::plain($value);
        }

        return $visible;
    }

    private static function plain(mixed $value): mixed
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('Y-m-d H:i:s');
        }

        if (is_string($value)) {
            $decoded = json_decode($value, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                return $decoded;
            }
        }

        return $value;
    }
}
