<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tbl_audit_logs')) {
            return;
        }

        Schema::create('tbl_audit_logs', function (Blueprint $table) {
            $table->id('audit_log_id');
            $table->foreignId('user_id')->nullable()->constrained('tbl_users', 'user_id')->nullOnDelete();
            $table->string('actor_name')->nullable();
            $table->string('action', 40);
            $table->string('module', 80);
            $table->string('subject_type')->nullable();
            $table->string('subject_id')->nullable();
            $table->string('summary', 500);
            $table->json('before')->nullable();
            $table->json('after')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['created_at', 'action']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tbl_audit_logs');
    }
};
