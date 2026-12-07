<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('google_calendar_connections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->unique()
                ->constrained('tbl_users', 'user_id')
                ->cascadeOnDelete();
            $table->string('google_email');
            $table->text('refresh_token');
            $table->timestamps();
        });

        Schema::create('google_calendar_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->constrained('tbl_users', 'user_id')
                ->cascadeOnDelete();
            $table->string('source_id', 80);
            $table->string('google_event_id');
            $table->string('content_hash', 64);
            $table->date('starts_on');
            $table->date('ends_on');
            $table->timestamps();

            $table->unique(['user_id', 'source_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('google_calendar_events');
        Schema::dropIfExists('google_calendar_connections');
    }
};
