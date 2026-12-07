<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;

class UserSession extends Model
{
    protected $table = 'tbl_user_sessions';

    protected $primaryKey = 'user_session_id';

    protected $fillable = [
        'user_id',
        'session_id',
        'ip_address',
        'user_agent',
        'last_seen_at',
    ];

    protected $casts = [
        'user_id' => 'integer',
        'last_seen_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'user_id');
    }

    public static function record(User $user, Request $request): void
    {
        if (! $request->hasSession()) {
            return;
        }

        $agent = substr((string) $request->userAgent(), 0, 255);

        self::query()->updateOrCreate(
            [
                'user_id' => $user->user_id,
                'session_id' => $request->session()->getId(),
            ],
            [
                'ip_address' => $request->ip(),
                'user_agent' => $agent !== '' ? $agent : null,
                'last_seen_at' => now(),
            ],
        );
    }
}
