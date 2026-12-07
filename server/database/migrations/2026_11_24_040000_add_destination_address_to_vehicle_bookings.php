<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('tbl_vehicle_bookings') || Schema::hasColumn('tbl_vehicle_bookings', 'destination_address')) {
            return;
        }

        Schema::table('tbl_vehicle_bookings', function (Blueprint $table) {
            $table->string('destination_address', 255)->nullable()->after('destination');
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('tbl_vehicle_bookings', 'destination_address')) {
            Schema::table('tbl_vehicle_bookings', function (Blueprint $table) {
                $table->dropColumn('destination_address');
            });
        }
    }
};
