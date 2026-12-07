<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Messenger\FilSchedAssistant;
use App\Models\Conversation;
use App\Models\ConversationMember;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MessengerController extends Controller
{
    public function users(Request $request)
    {
        $actor = $request->user();
        $search = trim((string) $request->query('search', ''));

        $query = User::query()
            ->with(['office:office_id,office_name', 'role:role_id,name'])
            ->where('is_deleted', false)
            ->where('account_status', 'Active')
            ->where('user_id', '!=', $actor->user_id)
            ->orderBy('last_name')
            ->orderBy('first_name');

        if ($search !== '') {
            $terms = preg_split('/\s+/', $search) ?: [];
            foreach ($terms as $term) {
                $like = '%'.$this->escapeLike($term).'%';
                $query->where(function ($inner) use ($like) {
                    $inner->where('first_name', 'like', $like)
                        ->orWhere('middle_name', 'like', $like)
                        ->orWhere('last_name', 'like', $like)
                        ->orWhere('suffix_name', 'like', $like)
                        ->orWhere('username', 'like', $like)
                        ->orWhereHas('office', function ($office) use ($like) {
                            $office->where('office_name', 'like', $like);
                        })
                        ->orWhereHas('role', function ($role) use ($like) {
                            $role->where('name', 'like', $like);
                        });
                });
            }
        }

        return response()->json([
            'message' => 'Messenger directory loaded.',
            'data' => $query->limit(20)->get()->map(fn (User $user) => $this->person($user))->values(),
        ]);
    }

    public function conversations(Request $request)
    {
        $actorId = (int) $request->user()->user_id;
        $archived = $request->query('archived') === '1';

        $conversations = Conversation::query()
            ->with([
                'lowUser.office',
                'lowUser.role',
                'highUser.office',
                'highUser.role',
                'members.user.office',
                'members.user.role',
            ])
            ->whereHas('members', function ($query) use ($actorId, $archived) {
                $query->where('user_id', $actorId)
                    ->whereNull('deleted_at')
                    ->when(
                        $archived,
                        fn ($inner) => $inner->whereNotNull('archived_at'),
                        fn ($inner) => $inner->whereNull('archived_at'),
                    );
            })
            ->orderByDesc('last_message_at')
            ->orderByDesc('conversation_id')
            ->get();

        $latest = $this->latestMessages($conversations);

        return response()->json([
            'message' => 'Conversations loaded.',
            'data' => $conversations->map(function (Conversation $conversation) use ($actorId, $latest) {
                return $this->summary($conversation, $actorId, $latest->get($conversation->conversation_id));
            })->values(),
        ]);
    }

    public function open(Request $request)
    {
        $validated = $request->validate([
            'user_id' => ['required', 'integer'],
        ]);

        $actor = $request->user();
        $other = $this->activeUser((int) $validated['user_id']);

        if ((int) $other->user_id === (int) $actor->user_id) {
            throw ValidationException::withMessages([
                'user_id' => ['Choose another person to message.'],
            ]);
        }

        $low = min((int) $actor->user_id, (int) $other->user_id);
        $high = max((int) $actor->user_id, (int) $other->user_id);

        $conversation = Conversation::query()->firstOrCreate(
            ['user_low_id' => $low, 'user_high_id' => $high],
            ['kind' => 'direct'],
        );

        $this->ensureMember($conversation, (int) $actor->user_id, true);
        $this->ensureMember($conversation, (int) $other->user_id, false);

        return response()->json([
            'message' => 'Conversation ready.',
            'data' => [
                'conversation_id' => $conversation->conversation_id,
                'kind' => 'direct',
                'title' => null,
                'person' => $this->person($other),
                'members' => [],
            ],
        ]);
    }

    public function group(Request $request)
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:80'],
            'user_ids' => ['required', 'array', 'min:2', 'max:20'],
            'user_ids.*' => ['integer', 'distinct'],
        ]);

        $actor = $request->user();
        $title = trim($validated['title']);
        if ($title === '') {
            throw ValidationException::withMessages([
                'title' => ['Give the group a name.'],
            ]);
        }

        $ids = collect($validated['user_ids'])
            ->map(fn ($id) => (int) $id)
            ->reject(fn (int $id) => $id === (int) $actor->user_id)
            ->unique()
            ->values();

        if ($ids->count() < 2) {
            throw ValidationException::withMessages([
                'user_ids' => ['Choose at least two other people for a group.'],
            ]);
        }

        $people = $ids->map(fn (int $id) => $this->activeUser($id));

        $conversation = DB::transaction(function () use ($actor, $title, $people) {
            $conversation = Conversation::query()->create([
                'kind' => 'group',
                'title' => $title,
                'created_by_user_id' => $actor->user_id,
                'user_low_id' => null,
                'user_high_id' => null,
                'last_message_at' => now(),
            ]);
            $this->ensureMember($conversation, (int) $actor->user_id, false);
            foreach ($people as $person) {
                $this->ensureMember($conversation, (int) $person->user_id, false);
            }

            return $conversation;
        });

        $conversation->load(['members.user.office', 'members.user.role']);

        return response()->json([
            'message' => 'Group ready.',
            'data' => $this->summary($conversation, (int) $actor->user_id, null),
        ], 201);
    }

    public function archive(Request $request, int $conversation)
    {
        $member = $this->membership($request->user(), $conversation);
        $member->update(['archived_at' => now()]);

        return response()->json(['message' => 'Conversation archived.']);
    }

    public function restore(Request $request, int $conversation)
    {
        $member = $this->membership($request->user(), $conversation);
        $member->update(['archived_at' => null]);

        return response()->json(['message' => 'Conversation restored.']);
    }

    public function destroy(Request $request, int $conversation)
    {
        $member = $this->membership($request->user(), $conversation);
        $member->update(['deleted_at' => now()]);

        return response()->json(['message' => 'Conversation deleted.']);
    }

    public function ask(Request $request, FilSchedAssistant $assistant)
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);
        $body = trim($validated['body']);
        if ($body === '') {
            throw ValidationException::withMessages([
                'body' => ['Write a question before sending.'],
            ]);
        }

        $actor = $request->user();
        $thread = Conversation::query()
            ->where('kind', 'assistant')
            ->where('created_by_user_id', $actor->user_id)
            ->first();

        if (!$thread) {
            $thread = Conversation::query()->create([
                'kind' => 'assistant',
                'title' => 'FilSched Guide',
                'created_by_user_id' => $actor->user_id,
                'last_message_at' => now(),
            ]);
        }

        $this->ensureMember($thread, (int) $actor->user_id, true);

        $reply = $assistant->reply($body);
        $stored = DB::transaction(function () use ($thread, $actor, $body, $reply) {
            $question = Message::query()->create([
                'conversation_id' => $thread->conversation_id,
                'sender_user_id' => $actor->user_id,
                'from_assistant' => false,
                'body' => $body,
            ]);
            $answer = Message::query()->create([
                'conversation_id' => $thread->conversation_id,
                'sender_user_id' => null,
                'from_assistant' => true,
                'body' => $reply,
            ]);
            $thread->update(['last_message_at' => $answer->created_at]);
            ConversationMember::query()
                ->where('conversation_id', $thread->conversation_id)
                ->where('user_id', $actor->user_id)
                ->update([
                    'last_read_message_id' => $answer->message_id,
                    'archived_at' => null,
                    'deleted_at' => null,
                ]);

            return [$question, $answer];
        });

        return response()->json([
            'message' => 'Guide replied.',
            'data' => [
                'conversation_id' => $thread->conversation_id,
                'kind' => 'assistant',
                'title' => 'FilSched Guide',
                'messages' => [
                    $this->messagePayload($stored[0], (int) $actor->user_id),
                    $this->messagePayload($stored[1], (int) $actor->user_id),
                ],
            ],
        ], 201);
    }

    public function messages(Request $request, int $conversation)
    {
        $conversation = $this->conversationFor($request->user(), $conversation);
        $actorId = (int) $request->user()->user_id;
        $this->markRead($conversation, $actorId);

        $messages = $conversation->messages()
            ->with('sender')
            ->orderByDesc('message_id')
            ->limit(100)
            ->get()
            ->sortBy('message_id')
            ->values();

        $conversation->load(['members.user.office', 'members.user.role', 'lowUser.office', 'lowUser.role', 'highUser.office', 'highUser.role']);

        return response()->json([
            'message' => 'Messages loaded.',
            'data' => [
                ...$this->summary($conversation, $actorId, $messages->last()),
                'messages' => $messages->map(fn (Message $message) => $this->messagePayload($message, $actorId))->all(),
            ],
        ]);
    }

    public function send(Request $request, int $conversation)
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $body = trim($validated['body']);
        if ($body === '') {
            throw ValidationException::withMessages([
                'body' => ['Write a message before sending.'],
            ]);
        }

        $thread = $this->conversationFor($request->user(), $conversation);

        $message = DB::transaction(function () use ($thread, $request, $body) {
            $message = Message::query()->create([
                'conversation_id' => $thread->conversation_id,
                'sender_user_id' => $request->user()->user_id,
                'body' => $body,
            ]);
            $thread->update(['last_message_at' => $message->created_at]);
            ConversationMember::query()
                ->where('conversation_id', $thread->conversation_id)
                ->whereNotNull('deleted_at')
                ->update(['deleted_at' => null, 'archived_at' => null]);

            return $message;
        });

        return response()->json([
            'message' => 'Message sent.',
            'data' => $this->messagePayload($message->load('sender'), (int) $request->user()->user_id),
        ], 201);
    }

    private function conversationFor(User $actor, int $conversationId): Conversation
    {
        $conversation = Conversation::query()->find($conversationId);

        if (!$conversation || !$conversation->includes((int) $actor->user_id)) {
            abort(404, 'Conversation not found.');
        }

        $this->ensureMember($conversation, (int) $actor->user_id, false);
        if ($conversation->kind !== 'group' && $conversation->kind !== 'assistant') {
            $otherId = $conversation->otherUserId((int) $actor->user_id);
            if ($otherId > 0) {
                $this->ensureMember($conversation, $otherId, false);
            }
        }

        return $conversation;
    }

    private function membership(User $actor, int $conversationId): ConversationMember
    {
        $conversation = $this->conversationFor($actor, $conversationId);
        $member = ConversationMember::query()
            ->where('conversation_id', $conversation->conversation_id)
            ->where('user_id', $actor->user_id)
            ->first();

        if (!$member) {
            abort(404, 'Conversation not found.');
        }

        return $member;
    }

    private function ensureMember(Conversation $conversation, int $userId, bool $restore): void
    {
        $member = ConversationMember::query()->firstOrCreate(
            ['conversation_id' => $conversation->conversation_id, 'user_id' => $userId],
        );

        $updates = [];
        if ($restore && $member->archived_at !== null) {
            $updates['archived_at'] = null;
        }
        if ($restore && $member->deleted_at !== null) {
            $updates['deleted_at'] = null;
        }
        if ($updates !== []) {
            $member->update($updates);
        }
    }

    private function markRead(Conversation $conversation, int $actorId): void
    {
        $latestId = (int) $conversation->messages()->max('message_id');
        ConversationMember::query()
            ->where('conversation_id', $conversation->conversation_id)
            ->where('user_id', $actorId)
            ->update(['last_read_message_id' => $latestId > 0 ? $latestId : null]);

        Message::query()
            ->where('conversation_id', $conversation->conversation_id)
            ->where(function ($query) use ($actorId) {
                $query->where('sender_user_id', '!=', $actorId)
                    ->orWhereNull('sender_user_id');
            })
            ->whereNull('read_at')
            ->update(['read_at' => now()]);
    }

    private function summary(Conversation $conversation, int $actorId, ?Message $last): array
    {
        $member = $conversation->members->firstWhere('user_id', $actorId);
        $lastRead = (int) ($member?->last_read_message_id ?? 0);
        $unread = Message::query()
            ->where('conversation_id', $conversation->conversation_id)
            ->where('message_id', '>', $lastRead)
            ->where(function ($query) use ($actorId) {
                $query->where('sender_user_id', '!=', $actorId)
                    ->orWhereNull('sender_user_id');
            })
            ->count();

        $kind = $conversation->kind ?: 'direct';
        $other = null;
        if ($kind === 'direct') {
            $other = (int) $conversation->user_low_id === $actorId
                ? $conversation->highUser
                : $conversation->lowUser;
        }

        $members = $conversation->members
            ->map(fn (ConversationMember $row) => $row->user ? $this->person($row->user) : null)
            ->filter()
            ->values()
            ->all();

        return [
            'conversation_id' => $conversation->conversation_id,
            'kind' => $kind,
            'title' => $kind === 'assistant' ? 'FilSched Guide' : $conversation->title,
            'person' => $other ? $this->person($other) : null,
            'members' => $kind === 'group' ? $members : [],
            'last_message' => $last?->body,
            'last_message_at' => $this->stamp($conversation->last_message_at),
            'unread_count' => $unread,
            'archived' => $member?->archived_at !== null,
        ];
    }

    private function messagePayload(Message $message, int $actorId): array
    {
        return [
            'message_id' => $message->message_id,
            'sender_user_id' => $message->sender_user_id,
            'sender_name' => $message->from_assistant
                ? 'FilSched Guide'
                : ($message->sender?->full_name),
            'sender_photo_url' => $message->from_assistant
                ? null
                : $message->sender?->profile_photo_url,
            'from_assistant' => (bool) $message->from_assistant,
            'body' => $message->body,
            'mine' => !$message->from_assistant && (int) $message->sender_user_id === $actorId,
            'read_at' => $this->stamp($message->read_at),
            'created_at' => $this->stamp($message->created_at),
        ];
    }

    /**
     * @param  \Illuminate\Support\Collection<int, Conversation>  $conversations
     */
    private function latestMessages($conversations)
    {
        if ($conversations->isEmpty()) {
            return collect();
        }

        return Message::query()
            ->whereIn('message_id', function ($query) use ($conversations) {
                $query->selectRaw('MAX(message_id)')
                    ->from('tbl_messages')
                    ->whereIn('conversation_id', $conversations->pluck('conversation_id'))
                    ->groupBy('conversation_id');
            })
            ->get()
            ->keyBy('conversation_id');
    }

    private function activeUser(int $userId): User
    {
        $user = User::query()
            ->with(['office', 'role'])
            ->where('is_deleted', false)
            ->where('account_status', 'Active')
            ->find($userId);

        if (!$user) {
            throw ValidationException::withMessages([
                'user_id' => ['That person cannot receive messages.'],
            ]);
        }

        return $user;
    }

    private function person(User $user): array
    {
        return [
            'user_id' => $user->user_id,
            'full_name' => $user->full_name,
            'position' => $user->position,
            'office' => $user->office?->office_name,
            'role' => $user->role?->name,
            'profile_photo_url' => $user->profile_photo_url,
        ];
    }

    private function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $value);
    }

    private function stamp(mixed $value): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('Y-m-d H:i');
        }

        return $value !== null ? (string) $value : null;
    }
}
