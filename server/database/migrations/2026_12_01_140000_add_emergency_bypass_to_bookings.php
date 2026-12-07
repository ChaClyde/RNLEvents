<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tbl_event_bookings', function (Blueprint $table) {
            $table->boolean('emergency_bypass')->default(false)->after('approval_stage');
        });

        Schema::table('tbl_vehicle_bookings', function (Blueprint $table) {
            $table->boolean('emergency_bypass')->default(false)->after('approval_stage');
        });
    }

    public function down(): void
    {
        Schema::table('tbl_event_bookings', function (Blueprint $table) {
            $table->dropColumn('emergency_bypass');
        });

        Schema::table('tbl_vehicle_bookings', function (Blueprint $table) {
            $table->dropColumn('emergency_bypass');
        });
    }
};
