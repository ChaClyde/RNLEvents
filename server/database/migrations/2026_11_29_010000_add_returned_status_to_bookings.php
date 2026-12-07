<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tbl_event_bookings', function (Blueprint $table) {
            $table->text('return_reason')->nullable()->after('approval_remarks');
        });

        Schema::table('tbl_vehicle_bookings', function (Blueprint $table) {
            $table->text('return_reason')->nullable()->after('approval_remarks');
        });

        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE tbl_event_bookings MODIFY COLUMN status ENUM('pending','approved','rejected','cancelled','returned') NOT NULL DEFAULT 'pending'");
            DB::statement("ALTER TABLE tbl_vehicle_bookings MODIFY COLUMN status ENUM('pending','approved','rejected','cancelled','returned') NOT NULL DEFAULT 'pending'");
        }
    }

    public function down(): void
    {
        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE tbl_event_bookings MODIFY COLUMN status ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending'");
            DB::statement("ALTER TABLE tbl_vehicle_bookings MODIFY COLUMN status ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending'");
        }

        Schema::table('tbl_event_bookings', function (Blueprint $table) {
            $table->dropColumn('return_reason');
        });

        Schema::table('tbl_vehicle_bookings', function (Blueprint $table) {
            $table->dropColumn('return_reason');
        });
    }
};
