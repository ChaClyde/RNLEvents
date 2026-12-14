<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tbl_users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
        });

        Schema::table('tbl_users', function (Blueprint $table) {
            $table->unsignedBigInteger('role_id')->nullable()->change();
            $table->foreign('role_id')
                ->references('role_id')
                ->on('tbl_roles')
                ->cascadeOnUpdate()
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tbl_users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
        });

        Schema::table('tbl_users', function (Blueprint $table) {
            $table->unsignedBigInteger('role_id')->nullable(false)->change();
            $table->foreign('role_id')
                ->references('role_id')
                ->on('tbl_roles')
                ->cascadeOnUpdate()
                ->restrictOnDelete();
        });
    }
};
