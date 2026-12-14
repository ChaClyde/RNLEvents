<?php

namespace App\Permissions;

final class ApprovalStage
{
    public const OFFICE_HEAD = 'office_head';
    public const EVENT_APPROVAL = 'event_approval';
    public const EVENT_ADMIN = 'event_admin';
    public const VP_FINANCE = 'vp_finance';
    public const VEHICLE_APPROVAL = 'vehicle_approval';
    public const VEHICLE_ADMIN = 'vehicle_admin';
    public const OIC_BUDGET = 'oic_budget';
    public const SUPER_ADMIN = 'super_admin';

    public const PIPELINE_EVENT = 'event';
    public const PIPELINE_VEHICLE = 'vehicle';

    /** Office Head, Dean, or Adviser -> Event Admin -> Budget Approvals -> Financial Approval -> Super Admin */
    public static function eventPipeline(): array
    {
        return [
            self::OFFICE_HEAD,
            self::EVENT_ADMIN,
            self::EVENT_APPROVAL,
            self::VP_FINANCE,
            self::SUPER_ADMIN,
        ];
    }

    public static function vehiclePipeline(): array
    {
        return [
            self::OFFICE_HEAD,
            self::VEHICLE_ADMIN,
            self::VEHICLE_APPROVAL,
            self::OIC_BUDGET,
            self::SUPER_ADMIN,
        ];
    }

    /** Super Admin files the request, then Event Admin continues. */
    public static function emergencyEventPipeline(): array
    {
        return [
            self::EVENT_ADMIN,
            self::EVENT_APPROVAL,
            self::VP_FINANCE,
            self::SUPER_ADMIN,
        ];
    }

    /** Super Admin files the request, then Admin Approvals continues. */
    public static function emergencyVehiclePipeline(): array
    {
        return [
            self::VEHICLE_APPROVAL,
            self::OIC_BUDGET,
            self::SUPER_ADMIN,
        ];
    }

    public static function eventPipelineFor(bool $emergency): array
    {
        return $emergency ? self::emergencyEventPipeline() : self::eventPipeline();
    }

    public static function vehiclePipelineFor(bool $emergency): array
    {
        return $emergency ? self::emergencyVehiclePipeline() : self::vehiclePipeline();
    }

    public static function openingEventStage(bool $emergency, bool $filedByOfficeHead = false): string
    {
        if ($emergency || $filedByOfficeHead) {
            return self::EVENT_ADMIN;
        }

        return self::OFFICE_HEAD;
    }

    public static function openingVehicleStage(bool $emergency, bool $filedByOfficeHead = false): string
    {
        if ($emergency) {
            return self::VEHICLE_APPROVAL;
        }

        return $filedByOfficeHead ? self::VEHICLE_ADMIN : self::OFFICE_HEAD;
    }

    public static function firstEventStage(): string
    {
        return self::eventPipeline()[0];
    }

    public static function isEventStage(string $stage): bool
    {
        return in_array($stage, self::eventPipeline(), true);
    }

    public static function nextEventStage(string $stage, bool $emergency = false): ?string
    {
        $pipeline = self::eventPipelineFor($emergency);
        $index = array_search($stage, $pipeline, true);

        return $index === false ? null : ($pipeline[$index + 1] ?? null);
    }

    public static function isFinalEventStage(string $stage): bool
    {
        return $stage === self::SUPER_ADMIN;
    }

    public static function isVehicleStage(string $stage): bool
    {
        return in_array($stage, self::vehiclePipeline(), true);
    }

    public static function nextVehicleStage(string $stage, bool $emergency = false): ?string
    {
        $pipeline = self::vehiclePipelineFor($emergency);
        $index = array_search($stage, $pipeline, true);

        return $index === false ? null : ($pipeline[$index + 1] ?? null);
    }

    public static function isFinalVehicleStage(string $stage): bool
    {
        return $stage === self::SUPER_ADMIN;
    }

    public static function isVehicleAssignmentStage(string $stage, bool $emergency = false): bool
    {
        $stages = $emergency
            ? [self::VEHICLE_APPROVAL, self::SUPER_ADMIN]
            : [self::VEHICLE_ADMIN, self::SUPER_ADMIN];

        return in_array($stage, $stages, true);
    }
}