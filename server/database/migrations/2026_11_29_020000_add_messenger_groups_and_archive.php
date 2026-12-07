<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tbl_conversations')) {
            Schema::table('tbl_conversations', function (Blueprint $table) {
                if (!Schema::hasColumn('tbl_conversations', 'kind')) {
                    $table->string('kind', 20)->default('direct')->after('conversation_id');
                }
                if (!Schema::hasColumn('tbl_conversations', 'title')) {
                    $table->string('title', 120)->nullable()->after('kind');
                }
                if (!Schema::hasColumn('tbl_conversations', 'created_by_user_id')) {
                    $table->foreignId('created_by_user_id')
                        ->nullable()
                        ->after('title')
                        ->constrained('tbl_users', 'user_id')
                        ->nullOnDelete();
                }
            });

            if (Schema::getConnection()->getDriverName() === 'mysql') {
                DB::statement('ALTER TABLE tbl_conversations MODIFY user_low_id BIGINT UNSIGNED NULL');
                DB::statement('ALTER TABLE tbl_conversations MODIFY user_high_id BIGINT UNSIGNED NULL');
                DB::statement('ALTER TABLE tbl_messages MODIFY sender_user_id BIGINT UNSIGNED NULL');
            }
        }

        if (Schema::hasTable('tbl_messages') && !Schema::hasColumn('tbl_messages', 'from_assistant')) {
            Schema::table('tbl_messages', function (Blueprint $table) {
                $table->boolean('from_assistant')->default(false)->after('sender_user_id');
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

        if (Schema::hasTable('tbl_conversations') && Schema::hasTable('tbl_conversation_members')) {
            $existing = DB::table('tbl_conversations')->select('conversation_id', 'user_low_id', 'user_high_id')->get();
            foreach ($existing as $row) {
                foreach (array_filter([(int) $row->user_low_id, (int) $row->user_high_id]) as $userId) {
                    $already = DB::table('tbl_conversation_members')
                        ->where('conversation_id', $row->conversation_id)
                        ->where('user_id', $userId)
                        ->exists();
                    if (!$already) {
                        DB::table('tbl_conversation_members')->insert([
                            'conversation_id' => $row->conversation_id,
                            'user_id' => $userId,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                }
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tbl_conversation_members');

        if (Schema::hasColumn('tbl_messages', 'from_assistant')) {
            Schema::table('tbl_messages', function (Blueprint $table) {
                $table->dropColumn('from_assistant');
            });
        }

        if (Schema::hasColumn('tbl_conversations', 'created_by_user_id')) {
            Schema::table('tbl_conversations', function (Blueprint $table) {
                $table->dropConstrainedForeignId('created_by_user_id');
            });
        }

        if (Schema::hasColumn('tbl_conversations', 'title')) {
            Schema::table('tbl_conversations', function (Blueprint $table) {
                $table->dropColumn('title');
            });
        }

        if (Schema::hasColumn('tbl_conversations', 'kind')) {
            Schema::table('tbl_conversations', function (Blueprint $table) {
                $table->dropColumn('kind');
            });
        }
    }
};
