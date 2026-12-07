<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ConversationMember extends Model
{
    protected $table = 'tbl_conversation_members';

    protected $primaryKey = 'conversation_member_id';

    protected $fillable = [
        'conversation_id',
        'user_id',
        'archived_at',
        'deleted_at',
        'last_read_message_id',
    ];

    protected $casts = [
        'conversation_id' => 'integer',
        'user_id' => 'integer',
        'archived_at' => 'datetime',
        'deleted_at' => 'datetime',
        'last_read_message_id' => 'integer',
    ];

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class, 'conversation_id', 'conversation_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'user_id');
    }
}
