<?php

namespace App\Permissions;

use App\Models\EventBooking;
use App\Models\Role;
use App\Models\User;
use App\Models\VehicleBooking;
use Illuminate\Database\Eloquent\Builder;

/**
 * Advisers look after Student Republic. Office Heads and Deans look after Faculty/Staff.
 * Either role can still open a booking they filed themselves.
 */
final class ManagedConstituency
{
    public static function roleFor(User $actor): ?string
    {
        $actor->loadMissing('role');

        return match ($actor->role?->slug) {
            Role::ADVISER => Role::STUDENT_REPUBLIC,
            Role::DEAN_OFFICE_HEAD => Role::FACULTY_STAFF,
            default => null,
        };
    }

    public static function allowsResource(User $actor, object $resource): bool
    {
        $managed = self::roleFor($actor);

        if ($managed === null) {
            return true;
        }

        if ($resource instanceof EventBooking || $resource instanceof VehicleBooking) {
            if ((int) $resource->requested_by_user_id === (int) $actor->user_id) {
                return true;
            }

            $resource->loadMissing('requester.role');

            return $resource->requester?->role?->slug === $managed;
        }

        if ($resource instanceof User) {
            if ((int) $resource->user_id === (int) $actor->user_id) {
                return true;
            }

            $resource->loadMissing('role');

            return $resource->role?->slug === $managed;
        }

        return true;
    }

    public static function apply(Builder $query, User $actor, string $ownerColumn): Builder
    {
        $managed = self::roleFor($actor);

        if ($managed === null) {
            return $query;
        }

        $model = $query->getModel();

        if ($model instanceof EventBooking || $model instanceof VehicleBooking) {
            return $query->where(function (Builder $inner) use ($actor, $ownerColumn, $managed) {
                $inner->where($ownerColumn, $actor->user_id)
                    ->orWhereHas(
                        'requester.role',
                        fn (Builder $role) => $role->where('slug', $managed),
                    );
            });
        }

        if ($model instanceof User) {
            $idColumn = $model->getTable().'.user_id';

            return $query->where(function (Builder $inner) use ($actor, $idColumn, $managed) {
                $inner->where($idColumn, $actor->user_id)
                    ->orWhereHas(
                        'role',
                        fn (Builder $role) => $role->where('slug', $managed),
                    );
            });
        }

        return $query;
    }
}
