<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('tbl_conversations')) {
            Schema::create('tbl_conversations', function (Blueprint $table) {
                $table->id('conversation_id');
                $table->string('kind', 20)->default('direct');
                $table->string('title', 120)->nullable();
                $table->foreignId('created_by_user_id')
                    ->nullable()
                    ->constrained('tbl_users', 'user_id')
                    ->nullOnDelete();
                $table->foreignId('user_low_id')
                    ->nullable()
                    ->constrained('tbl_users', 'user_id')
                    ->cascadeOnDelete();
                $table->foreignId('user_high_id')
                    ->nullable()
                    ->constrained('tbl_users', 'user_id')
                    ->cascadeOnDelete();
                $table->timestamp('last_message_at')->nullable();
                $table->timestamps();
                $table->unique(['user_low_id', 'user_high_id'], 'conversations_pair_unique');
            });
        }

        if (!Schema::hasTable('tbl_conversation_members')) {
            Schema::create('tbl_conversation_members', function (Blueprint $table) {
                $table->id('conversation_member_id');
                $table->foreignId('conversation_id')
                    ->constrained('tbl_conversations', 'conversation_id')
                    ->cascadeOnDelete();
                $table->foreignId('user_id')
                    ->constrained('tbl_users', 'user_id')
                    ->cascadeOnDelete();
                $table->timestamp('archived_at')->nullable();
                $table->unsignedBigInteger('last_read_message_id')->nullable();
                $table->timestamps();
                $table->unique(['conversation_id', 'user_id'], 'conversation_member_unique');
            });
        }

        if (!Schema::hasTable('tbl_messages')) {
            Schema::create('tbl_messages', function (Blueprint $table) {
                $table->id('message_id');
                $table->foreignId('conversation_id')
                    ->constrained('tbl_conversations', 'conversation_id')
                    ->cascadeOnDelete();
                $table->foreignId('sender_user_id')
                    ->nullable()
                    ->constrained('tbl_users', 'user_id')
                    ->nullOnDelete();
                $table->boolean('from_assistant')->default(false);
                $table->text('body');
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
                $table->index(['conversation_id', 'message_id'], 'messages_conversation_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tbl_messages');
        Schema::dropIfExists('tbl_conversation_members');
        Schema::dropIfExists('tbl_conversations');
    }
};
