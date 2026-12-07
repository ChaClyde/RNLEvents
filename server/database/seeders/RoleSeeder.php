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
                    'is_system_role' => true,
                ]);

                if (blank($existing->description)) {
                    $existing->description = $role['description'];
                }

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
                'description' => 'Manages the entire system, including roles and offices. May book with an explicit emergency bypass and provides the final approval step.',
            ],
            [
                'name' => 'Event Admin',
                'slug' => Role::EVENT_ADMIN,
                'description' => 'Manages venues and events. Approves the event-admin step. Cannot create bookings.',
            ],
            [
                'name' => 'Vehicle Admin',
                'slug' => Role::VEHICLE_ADMIN,
                'description' => 'Manages vehicles and drivers. Approves the vehicle-admin step. Cannot create bookings.',
            ],
            [
                'name' => 'Admin Approvals',
                'slug' => Role::ADMIN_APPROVALS,
                'description' => 'Approves the Admin Approvals step for event bookings and vehicle bookings. Cannot create bookings.',
            ],
            [
                'name' => 'OIC, Accounting/Budget Office',
                'slug' => Role::OIC_BUDGET,
                'description' => 'Confirms availability of funds after Admin Approvals on a vehicle booking.',
            ],
            [
                'name' => 'Dean / Office Head',
                'slug' => Role::DEAN_OFFICE_HEAD,
                'description' => 'Approves the first step of Faculty/Staff event bookings and vehicle bookings for their office. Student Republic event bookings are approved by an Adviser instead.',
            ],
            [
                'name' => 'Adviser',
                'slug' => Role::ADVISER,
                'description' => 'Approves the first step of Student Republic event bookings for their office, in place of the Dean or Office Head.',
            ],
            [
                'name' => 'VP Finance',
                'slug' => Role::VP_FINANCE,
                'description' => 'Approves or rejects the financial step for event bookings after Admin Approvals.',
            ],
            [
                'name' => 'Faculty/Staff',
                'slug' => Role::FACULTY_STAFF,
                'description' => 'May book events and vehicles. Can track their own approval requests. Cannot approve others.',
            ],
            [
                'name' => 'Student Republic',
                'slug' => Role::STUDENT_REPUBLIC,
                'description' => 'May book events only. Can track their own event approval requests. Cannot approve others.',
            ],
        ];
    }
}
