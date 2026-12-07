<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tbl_users') && ! Schema::hasColumn('tbl_users', 'two_factor_enabled')) {
            Schema::table('tbl_users', function (Blueprint $table) {
                $table->boolean('two_factor_enabled')->default(false);
                $table->text('two_factor_secret')->nullable();
            });
        }

        if (! Schema::hasTable('tbl_user_sessions')) {
            Schema::create('tbl_user_sessions', function (Blueprint $table) {
                $table->id('user_session_id');
                $table->foreignId('user_id')->constrained('tbl_users', 'user_id')->cascadeOnDelete();
                $table->string('session_id', 120);
                $table->string('ip_address', 45)->nullable();
                $table->string('user_agent', 255)->nullable();
                $table->timestamp('last_seen_at')->nullable();
                $table->timestamps();
                $table->unique(['user_id', 'session_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tbl_user_sessions');

        if (Schema::hasColumn('tbl_users', 'two_factor_enabled')) {
            Schema::table('tbl_users', function (Blueprint $table) {
                $table->dropColumn(['two_factor_enabled', 'two_factor_secret']);
            });
        }
    }
};
