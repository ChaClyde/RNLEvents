<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->systemRoles() as $role) {
            $existing = Role::query()
                ->where('slug', $role['slug'])
                ->first();

            if ($existing) {
                $existing->fill([
                    'name' => $role['name'],
                    'description' => $role['description'],
                    'is_system_role' => true,
                ]);

                $existing->save();

                continue;
            }

            Role::create([
                'name' => $role['name'],
                'slug' => $role['slug'],
                'description' => $role['description'],
                'status' => 'active',
                'is_system_role' => true,
                'is_deleted' => false,
            ]);
        }
    }

    /**
     * @return list<array{name: string, slug: string, description: string}>
     */
    private function systemRoles(): array
    {
        return [
            [
                'name' => 'Super Admin',
                'slug' => Role::SUPER_ADMIN,
                'description' => 'Gives the final approval for venue bookings and trip bookings, and manages the rest of the system.',
            ],
            [
                'name' => 'Event Admin',
                'slug' => Role::EVENT_ADMIN,
                'description' => 'Manages school events. Can approve, reject, or return a venue booking only.',
            ],
            [
                'name' => 'Vehicle Admin',
                'slug' => Role::VEHICLE_ADMIN,
                'description' => 'Manages school trips. Can approve, reject, or return a trip booking only.',
            ],
            [
                'name' => 'Budget Approvals',
                'slug' => Role::BUDGET_APPROVALS,
                'description' => 'Checks venue and trip charges. Can approve, reject, or return those bookings, and can edit the venue charge and the trip charge.',
            ],
            [
                'name' => 'OIC, Accounting/Budgeting Office',
                'slug' => Role::OIC_BUDGET,
                'description' => 'Checks trip charges after Budget Approvals. Can approve, reject, or return a trip booking, and can edit the trip charge.',
            ],
            [
                'name' => 'Office Head/Dean',
                'slug' => Role::DEAN_OFFICE_HEAD,
                'description' => 'Looks after Faculty/Staff. Can book venue events and trips, and can add Faculty/Staff in their own office; a Super Admin must approve that account. Approves, rejects, or returns Faculty/Staff venue and trip bookings. Student Republic bookings stay with the Adviser.',
            ],
            [
                'name' => 'Adviser',
                'slug' => Role::ADVISER,
                'description' => 'Looks after Student Republic only. Approves, rejects, or returns Student Republic venue bookings. Can also book their own venue events and trips; those requests start at Event Admin or Vehicle Admin. Faculty/Staff bookings stay with the Office Head or Dean.',
            ],
            [
                'name' => 'Financial Approval',
                'slug' => Role::VP_FINANCE,
                'description' => 'Checks venue charges after Budget Approvals. Can approve, reject, or return a venue booking, and cannot edit the venue charge.',
            ],
            [
                'name' => 'Faculty/Staff',
                'slug' => Role::FACULTY_STAFF,
                'description' => 'Can book venue events and trips. Can track their own requests. Cannot approve bookings.',
            ],
            [
                'name' => 'Student Republic',
                'slug' => Role::STUDENT_REPUBLIC,
                'description' => 'Can book venue events only. Can track their own event requests. Cannot book trips or approve bookings.',
            ],
        ];
    }
}
