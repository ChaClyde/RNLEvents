<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (
            Schema::hasTable('tbl_conversation_members')
            && !Schema::hasColumn('tbl_conversation_members', 'deleted_at')
        ) {
            Schema::table('tbl_conversation_members', function (Blueprint $table) {
                $table->timestamp('deleted_at')->nullable()->after('archived_at');
            });
        }
    }

    public function down(): void
    {
        if (
            Schema::hasTable('tbl_conversation_members')
            && Schema::hasColumn('tbl_conversation_members', 'deleted_at')
        ) {
            Schema::table('tbl_conversation_members', function (Blueprint $table) {
                $table->dropColumn('deleted_at');
            });
        }
    }
};
