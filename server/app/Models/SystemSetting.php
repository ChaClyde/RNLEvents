<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Throwable;

class SystemSetting extends Model
{
    protected $table = 'tbl_system_settings';

    protected $fillable = ['payload'];

    protected $casts = [
        'payload' => 'array',
    ];

    public static function defaults(): array
    {
        return [
            'booking' => [
                'min_lead_days' => 2,
                'max_advance_days' => 90,
                'opening_time' => '08:00',
                'closing_time' => '17:00',
                'student_republic_can_book_vehicles' => false,
            ],
            'blackout_dates' => [],
            'approval' => [
                'secretary_can_act_for_office_head' => false,
            ],
            'security' => [
                'min_password_length' => 8,
                'idle_timeout_minutes' => 30,
                'max_failed_logins' => 5,
                'require_2fa_for_admins' => false,
            ],
        ];
    }

    public static function current(): array
    {
        try {
            $row = static::query()->first();
            $payload = is_array($row?->payload) ? $row->payload : [];
        } catch (Throwable) {
            $payload = [];
        }

        $merged = array_replace_recursive(static::defaults(), $payload);
        $defaults = static::defaults();

        foreach (['booking', 'approval', 'security'] as $section) {
            if (! is_array($merged[$section] ?? null)) {
                $merged[$section] = $defaults[$section];
            }
        }

        if (! is_array($merged['blackout_dates'] ?? null)) {
            $merged['blackout_dates'] = [];
        }

        return $merged;
    }
}
