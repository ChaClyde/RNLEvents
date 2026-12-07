<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('tbl_audit_logs')) {
            return;
        }

        Schema::table('tbl_audit_logs', function (Blueprint $table) {
            if (! Schema::hasColumn('tbl_audit_logs', 'username')) {
                $table->string('username')->nullable()->after('actor_name');
            }
            if (! Schema::hasColumn('tbl_audit_logs', 'role_name')) {
                $table->string('role_name')->nullable()->after('username');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('tbl_audit_logs')) {
            return;
        }

        Schema::table('tbl_audit_logs', function (Blueprint $table) {
            if (Schema::hasColumn('tbl_audit_logs', 'role_name')) {
                $table->dropColumn('role_name');
            }
            if (Schema::hasColumn('tbl_audit_logs', 'username')) {
                $table->dropColumn('username');
            }
        });
    }
};
