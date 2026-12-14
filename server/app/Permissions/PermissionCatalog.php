<?php

namespace App\Permissions;

use App\Models\Role;

final class PermissionCatalog
{
    /**
     * @return array<string, array<string, AbilityRule>>
     */
    public static function map(): array
    {
        static $map = null;

        return $map ??= [
            Role::SUPER_ADMIN => self::superAdmin(),
            Role::EVENT_ADMIN => self::eventAdmin(),
            Role::VEHICLE_ADMIN => self::vehicleAdmin(),
            Role::ADMIN_APPROVALS => self::adminApprovals(),
            Role::OIC_BUDGET => self::oicBudget(),
            Role::DEAN_OFFICE_HEAD => self::deanOfficeHead(),
            Role::ADVISER => self::adviser(),
            Role::VP_FINANCE => self::vpFinance(),
            Role::FACULTY_STAFF => self::facultyStaff(),
            Role::STUDENT_REPUBLIC => self::studentRepublic(),
        ];
    }

    public static function ruleFor(?string $roleSlug, string $ability): ?AbilityRule
    {
        if ($roleSlug === null) {
            return null;
        }

        return self::map()[$roleSlug][$ability] ?? null;
    }

    /**
     * @return array<string, AbilityRule>
     */
    public static function rulesFor(?string $roleSlug): array
    {
        if ($roleSlug === null) {
            return [];
        }

        return self::map()[$roleSlug] ?? [];
    }

    /**
     * Sidebar groups for Phase 2. A group is visible when the user has
     * any of the listed abilities.
     *
     * @return array<string, list<string>>
     */
    public static function sidebarGroups(): array
    {
        return [
            'dashboard' => [Permission::DASHBOARD_VIEW],
            'user_management' => [
                Permission::USERS_VIEW,
                Permission::ROLES_VIEW,
                Permission::OFFICES_VIEW,
            ],
            'event_management' => [
                Permission::VENUES_VIEW,
                Permission::EVENTS_VIEW,
            ],
            'vehicle_management' => [
                Permission::VEHICLES_VIEW,
                Permission::DRIVERS_VIEW,
                Permission::VEHICLE_BOOKINGS_VIEW,
            ],
            'booking_management' => [
                Permission::EVENT_BOOKINGS_VIEW,
                Permission::EVENT_BOOKINGS_CREATE,
                Permission::VEHICLE_BOOKINGS_VIEW,
                Permission::VEHICLE_BOOKINGS_CREATE,
            ],
            'approval_management' => [
                Permission::EVENT_APPROVALS_VIEW,
                Permission::VEHICLE_APPROVALS_VIEW,
            ],
            'reports' => [Permission::REPORTS_VIEW],
            'system_history' => [Permission::SYSTEM_HISTORY_VIEW],
            'audit_logs' => [Permission::AUDIT_LOGS_VIEW],
            'messenger' => [Permission::MESSENGER_VIEW],
            'settings' => [Permission::SETTINGS_VIEW],
            'trash' => [Permission::TRASH_VIEW],
        ];
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function superAdmin(): array
    {
        return array_merge(
            self::crud(Permission::MODULE_USERS),
            self::crud(Permission::MODULE_ROLES),
            self::crud(Permission::MODULE_OFFICES),
            self::crud(Permission::MODULE_VENUES),
            self::crud(Permission::MODULE_VENUE_RATES),
            self::crud(Permission::MODULE_EVENTS),
            self::crud(Permission::MODULE_VEHICLES),
            self::crud(Permission::MODULE_DRIVERS),
            [
                Permission::DASHBOARD_VIEW => AbilityRule::global(),
                Permission::EVENT_BOOKINGS_VIEW => AbilityRule::global(),
                Permission::EVENT_BOOKINGS_EDIT => AbilityRule::global(),
                Permission::EVENT_BOOKINGS_DELETE => AbilityRule::global(),
                Permission::EVENT_BOOKINGS_DESIGNATE_UNIVERSITY_WIDE => AbilityRule::global(),
                Permission::EVENT_BOOKINGS_CREATE => AbilityRule::global([
                    'requires_emergency_bypass' => true,
                ]),
                Permission::VEHICLE_BOOKINGS_VIEW => AbilityRule::global(),
                Permission::VEHICLE_BOOKINGS_EDIT => AbilityRule::global(),
                Permission::VEHICLE_BOOKINGS_DELETE => AbilityRule::global(),
                Permission::VEHICLE_BOOKINGS_CREATE => AbilityRule::global([
                    'requires_emergency_bypass' => true,
                ]),
                Permission::EVENT_APPROVALS_VIEW => AbilityRule::global(),
                Permission::EVENT_APPROVALS_APPROVE => AbilityRule::global([
                    'approval_pipeline' => ApprovalStage::PIPELINE_EVENT,
                    'approval_stages' => [ApprovalStage::SUPER_ADMIN],
                ]),
                Permission::VEHICLE_APPROVALS_VIEW => AbilityRule::global(),
                Permission::VEHICLE_APPROVALS_APPROVE => AbilityRule::global([
                    'approval_pipeline' => ApprovalStage::PIPELINE_VEHICLE,
                    'approval_stages' => [ApprovalStage::SUPER_ADMIN],
                ]),
                Permission::MESSENGER_VIEW => AbilityRule::global(),
                Permission::REPORTS_VIEW => AbilityRule::global(),
                Permission::REPORTS_VIEW_ALL => AbilityRule::global(),
                Permission::REPORTS_VIEW_EVENT => AbilityRule::global(),
                Permission::REPORTS_VIEW_VEHICLE => AbilityRule::global(),
                Permission::REPORTS_VIEW_OFFICE => AbilityRule::global(),
                Permission::SYSTEM_HISTORY_VIEW => AbilityRule::global(),
                Permission::AUDIT_LOGS_VIEW => AbilityRule::global(),
                Permission::SETTINGS_VIEW => AbilityRule::global(),
                Permission::SETTINGS_EDIT => AbilityRule::global(),
                Permission::TRASH_VIEW => AbilityRule::global(),
                Permission::TRASH_RESTORE => AbilityRule::global(),
                Permission::TRASH_FORCE_DELETE => AbilityRule::global(),
                Permission::EMERGENCY_BYPASS => AbilityRule::global(),
            ],
        );
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function eventAdmin(): array
    {
        return array_merge(
            self::crud(Permission::MODULE_VENUES),
            self::crud(Permission::MODULE_VENUE_RATES),
            self::crud(Permission::MODULE_EVENTS),
            [
                Permission::DASHBOARD_VIEW => AbilityRule::global(),
                Permission::EVENT_BOOKINGS_VIEW => AbilityRule::global(),
                Permission::EVENT_BOOKINGS_DESIGNATE_UNIVERSITY_WIDE => AbilityRule::global(),
                Permission::EVENT_APPROVALS_VIEW => AbilityRule::global(),
                Permission::EVENT_APPROVALS_APPROVE => AbilityRule::global([
                    'approval_pipeline' => ApprovalStage::PIPELINE_EVENT,
                    'approval_stages' => [ApprovalStage::EVENT_ADMIN],
                ]),
                Permission::MESSENGER_VIEW => AbilityRule::global(),
                Permission::REPORTS_VIEW => AbilityRule::global(),
                Permission::REPORTS_VIEW_EVENT => AbilityRule::global(),
                Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
                Permission::SETTINGS_VIEW => AbilityRule::global(),
            ],
        );
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function vehicleAdmin(): array
    {
        return array_merge(
            self::crud(Permission::MODULE_VEHICLES),
            self::crud(Permission::MODULE_DRIVERS),
            [
                Permission::DASHBOARD_VIEW => AbilityRule::global(),
                Permission::VEHICLE_BOOKINGS_VIEW => AbilityRule::global(),
                Permission::VEHICLE_APPROVALS_VIEW => AbilityRule::global(),
                Permission::VEHICLE_APPROVALS_APPROVE => AbilityRule::global([
                    'approval_pipeline' => ApprovalStage::PIPELINE_VEHICLE,
                    'approval_stages' => [ApprovalStage::VEHICLE_ADMIN],
                ]),
                Permission::MESSENGER_VIEW => AbilityRule::global(),
                Permission::REPORTS_VIEW => AbilityRule::global(),
                Permission::REPORTS_VIEW_VEHICLE => AbilityRule::global(),
                Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
                Permission::SETTINGS_VIEW => AbilityRule::global(),
            ],
        );
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function adminApprovals(): array
    {
        return [
            Permission::DASHBOARD_VIEW => AbilityRule::global(),
            Permission::EVENTS_VIEW => AbilityRule::global(),
            Permission::EVENT_BOOKINGS_VIEW => AbilityRule::global(),
            Permission::EVENT_APPROVALS_VIEW => AbilityRule::global(),
            Permission::EVENT_APPROVALS_APPROVE => AbilityRule::global([
                'approval_pipeline' => ApprovalStage::PIPELINE_EVENT,
                'approval_stages' => [ApprovalStage::EVENT_APPROVAL],
            ]),
            Permission::VEHICLE_BOOKINGS_VIEW => AbilityRule::global(),
            Permission::VEHICLE_APPROVALS_VIEW => AbilityRule::global(),
            Permission::VEHICLE_APPROVALS_APPROVE => AbilityRule::global([
                'approval_pipeline' => ApprovalStage::PIPELINE_VEHICLE,
                'approval_stages' => [ApprovalStage::VEHICLE_APPROVAL],
            ]),
            Permission::MESSENGER_VIEW => AbilityRule::global(),
            Permission::REPORTS_VIEW => AbilityRule::global(['limited' => true]),
            Permission::REPORTS_VIEW_EVENT => AbilityRule::global(['limited' => true]),
            Permission::REPORTS_VIEW_VEHICLE => AbilityRule::global(['limited' => true]),
            Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
            Permission::SETTINGS_VIEW => AbilityRule::global(),
        ];
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function oicBudget(): array
    {
        return [
            Permission::DASHBOARD_VIEW => AbilityRule::global(),
            Permission::VEHICLE_BOOKINGS_VIEW => AbilityRule::global(),
            Permission::VEHICLE_APPROVALS_VIEW => AbilityRule::global(),
            Permission::VEHICLE_APPROVALS_APPROVE => AbilityRule::global([
                'approval_pipeline' => ApprovalStage::PIPELINE_VEHICLE,
                'approval_stages' => [ApprovalStage::OIC_BUDGET],
            ]),
            Permission::MESSENGER_VIEW => AbilityRule::global(),
            Permission::REPORTS_VIEW => AbilityRule::global(['limited' => true]),
            Permission::REPORTS_VIEW_VEHICLE => AbilityRule::global(['limited' => true]),
            Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
            Permission::SETTINGS_VIEW => AbilityRule::global(),
        ];
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function deanOfficeHead(): array
    {
        return array_merge(
            self::crud(Permission::MODULE_USERS, AbilityRule::SCOPE_OFFICE),
            [
                Permission::DASHBOARD_VIEW => AbilityRule::global(),
                Permission::EVENTS_VIEW => AbilityRule::office(),
                Permission::EVENT_BOOKINGS_VIEW => AbilityRule::office(['optional' => true]),
                Permission::EVENT_BOOKINGS_CREATE => AbilityRule::office(['optional' => true]),
                Permission::EVENT_BOOKINGS_EDIT => AbilityRule::office(['optional' => true]),
                Permission::EVENT_BOOKINGS_DELETE => AbilityRule::office(['optional' => true]),
                Permission::VEHICLE_BOOKINGS_VIEW => AbilityRule::office(['optional' => true]),
                Permission::VEHICLE_BOOKINGS_CREATE => AbilityRule::office(['optional' => true]),
                Permission::VEHICLE_BOOKINGS_EDIT => AbilityRule::office(['optional' => true]),
                Permission::VEHICLE_BOOKINGS_DELETE => AbilityRule::office(['optional' => true]),
                Permission::EVENT_APPROVALS_VIEW => AbilityRule::office(),
                Permission::EVENT_APPROVALS_APPROVE => AbilityRule::office([
                    'approval_pipeline' => ApprovalStage::PIPELINE_EVENT,
                    'approval_stages' => [ApprovalStage::OFFICE_HEAD],
                ]),
                Permission::VEHICLE_APPROVALS_VIEW => AbilityRule::office(),
                Permission::VEHICLE_APPROVALS_APPROVE => AbilityRule::office([
                    'approval_pipeline' => ApprovalStage::PIPELINE_VEHICLE,
                    'approval_stages' => [ApprovalStage::OFFICE_HEAD],
                ]),
                Permission::MESSENGER_VIEW => AbilityRule::global(),
                Permission::REPORTS_VIEW => AbilityRule::office(),
                Permission::REPORTS_VIEW_OFFICE => AbilityRule::office(),
                Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
                Permission::SETTINGS_VIEW => AbilityRule::global(),
            ],
        );
    }

    /**
     * Looks after Student Republic venue bookings, and can file their own venue events and trips.
     *
     * @return array<string, AbilityRule>
     */
    private static function adviser(): array
    {
        return [
            Permission::DASHBOARD_VIEW => AbilityRule::global(),
            Permission::EVENTS_VIEW => AbilityRule::office(),
            Permission::EVENT_BOOKINGS_VIEW => AbilityRule::office(),
            Permission::EVENT_BOOKINGS_CREATE => AbilityRule::office(),
            Permission::EVENT_BOOKINGS_EDIT => AbilityRule::office(),
            Permission::EVENT_BOOKINGS_DELETE => AbilityRule::office(),
            Permission::VEHICLE_BOOKINGS_VIEW => AbilityRule::office(),
            Permission::VEHICLE_BOOKINGS_CREATE => AbilityRule::office(),
            Permission::VEHICLE_BOOKINGS_EDIT => AbilityRule::office(),
            Permission::VEHICLE_BOOKINGS_DELETE => AbilityRule::office(),
            Permission::EVENT_APPROVALS_VIEW => AbilityRule::office(),
            Permission::EVENT_APPROVALS_APPROVE => AbilityRule::office([
                'approval_pipeline' => ApprovalStage::PIPELINE_EVENT,
                'approval_stages' => [ApprovalStage::OFFICE_HEAD],
            ]),
            Permission::VEHICLE_APPROVALS_VIEW => AbilityRule::office(),
            Permission::MESSENGER_VIEW => AbilityRule::global(),
            Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
            Permission::SETTINGS_VIEW => AbilityRule::global(),
        ];
    }

    /**
     * Financial approve or reject for event bookings, after Admin Approvals.
     *
     * @return array<string, AbilityRule>
     */
    private static function vpFinance(): array
    {
        return [
            Permission::DASHBOARD_VIEW => AbilityRule::global(),
            Permission::EVENTS_VIEW => AbilityRule::global(),
            Permission::EVENT_BOOKINGS_VIEW => AbilityRule::global(),
            Permission::EVENT_APPROVALS_VIEW => AbilityRule::global(),
            Permission::EVENT_APPROVALS_APPROVE => AbilityRule::global([
                'approval_pipeline' => ApprovalStage::PIPELINE_EVENT,
                'approval_stages' => [ApprovalStage::VP_FINANCE],
            ]),
            Permission::MESSENGER_VIEW => AbilityRule::global(),
            Permission::REPORTS_VIEW => AbilityRule::global(['limited' => true]),
            Permission::REPORTS_VIEW_EVENT => AbilityRule::global(['limited' => true]),
            Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
            Permission::SETTINGS_VIEW => AbilityRule::global(),
        ];
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function facultyStaff(): array
    {
        return [
            Permission::DASHBOARD_VIEW => AbilityRule::global(),
            Permission::EVENTS_VIEW => AbilityRule::own(),
            Permission::EVENT_BOOKINGS_VIEW => AbilityRule::own(),
            Permission::EVENT_BOOKINGS_CREATE => AbilityRule::global(),
            Permission::EVENT_BOOKINGS_EDIT => AbilityRule::own(),
            Permission::EVENT_BOOKINGS_DELETE => AbilityRule::own(),
            Permission::VEHICLE_BOOKINGS_VIEW => AbilityRule::own(),
            Permission::VEHICLE_BOOKINGS_CREATE => AbilityRule::global(),
            Permission::VEHICLE_BOOKINGS_EDIT => AbilityRule::own(),
            Permission::VEHICLE_BOOKINGS_DELETE => AbilityRule::own(),
            Permission::EVENT_APPROVALS_VIEW => AbilityRule::own(),
            Permission::VEHICLE_APPROVALS_VIEW => AbilityRule::own(),
            Permission::MESSENGER_VIEW => AbilityRule::global(),
            Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
            Permission::SETTINGS_VIEW => AbilityRule::global(),
        ];
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function studentRepublic(): array
    {
        return [
            Permission::DASHBOARD_VIEW => AbilityRule::global(),
            Permission::EVENTS_VIEW => AbilityRule::own(),
            Permission::EVENT_BOOKINGS_VIEW => AbilityRule::own(),
            Permission::EVENT_BOOKINGS_CREATE => AbilityRule::global(),
            Permission::EVENT_BOOKINGS_EDIT => AbilityRule::own(),
            Permission::EVENT_BOOKINGS_DELETE => AbilityRule::own(),
            Permission::EVENT_APPROVALS_VIEW => AbilityRule::own(),
            Permission::MESSENGER_VIEW => AbilityRule::global(),
            Permission::SYSTEM_HISTORY_VIEW => AbilityRule::own(),
            Permission::SETTINGS_VIEW => AbilityRule::global(),
        ];
    }

    /**
     * @return array<string, AbilityRule>
     */
    private static function crud(string $module, string $scope = AbilityRule::SCOPE_GLOBAL): array
    {
        $rule = AbilityRule::make($scope);

        return [
            $module . '.' . Permission::ACTION_VIEW => $rule,
            $module . '.' . Permission::ACTION_CREATE => $rule,
            $module . '.' . Permission::ACTION_EDIT => $rule,
            $module . '.' . Permission::ACTION_DELETE => $rule,
        ];
    }
}
