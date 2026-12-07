<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        $this->upsert('vp-finance', 'VP Finance', 'Approves or rejects the financial step for event bookings after Admin Approvals.', $now);
        $this->upsert('adviser', 'Adviser', 'Approves the first step of Student Republic event bookings for their office, in place of the Dean or Office Head.', $now);

        DB::table('tbl_roles')
            ->where('slug', 'dean-office-head')
            ->update([
                'description' => 'Approves the first step of Faculty/Staff event bookings and vehicle bookings for their office. Student Republic event bookings are approved by an Adviser instead.',
                'updated_at' => $now,
            ]);
    }

    public function down(): void
    {
        DB::table('tbl_roles')
            ->where('slug', 'adviser')
            ->update([
                'status' => 'inactive',
                'is_system_role' => false,
                'is_deleted' => true,
                'updated_at' => now(),
            ]);

        DB::table('tbl_roles')
            ->where('slug', 'vp-finance')
            ->update([
                'status' => 'inactive',
                'is_system_role' => false,
                'is_deleted' => true,
                'updated_at' => now(),
            ]);
    }

    private function upsert(string $slug, string $name, string $description, mixed $now): void
    {
        $existing = DB::table('tbl_roles')->where('slug', $slug)->first();

        if ($existing) {
            DB::table('tbl_roles')->where('slug', $slug)->update([
                'name' => $name,
                'description' => $description,
                'status' => 'active',
                'is_system_role' => true,
                'is_deleted' => false,
                'updated_at' => $now,
            ]);

            return;
        }

        DB::table('tbl_roles')->insert([
            'name' => $name,
            'slug' => $slug,
            'description' => $description,
            'status' => 'active',
            'is_system_role' => true,
            'is_deleted' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }
};
