<?php

namespace App\VehicleBookings;

use App\Models\Driver;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleBooking;
use App\Permissions\ApprovalStage;
use App\Scheduling\VehicleConflictChecker;
use Illuminate\Validation\ValidationException;

class VehicleAssignmentService
{
    public function __construct(private readonly VehicleConflictChecker $conflicts)
    {
    }

    public function assign(User $actor, VehicleBooking $booking, int $vehicleId, int $driverId): VehicleBooking
    {
        if ($booking->status !== 'pending') {
            throw ValidationException::withMessages([
                'status' => ['Only pending vehicle bookings can receive an assignment.'],
            ]);
        }

        if (!ApprovalStage::isVehicleAssignmentStage(
            (string) $booking->approval_stage,
            (bool) $booking->emergency_bypass,
        )) {
            throw ValidationException::withMessages([
                'approval_stage' => [
                    'Vehicle and driver assignment is not available at this step.',
                ],
            ]);
        }

        $vehicle = Vehicle::query()
            ->where('is_deleted', false)
            ->lockForUpdate()
            ->findOrFail($vehicleId);

        $this->assertOutsideRoxasVehicle($booking, $vehicle);

        $driver = Driver::query()
            ->where('is_deleted', false)
            ->lockForUpdate()
            ->findOrFail($driverId);

        // Status, scheduled maintenance, capacity and trip conflicts
        $this->conflicts->assertVehicleAvailable($actor, $vehicle, $booking);
        $this->conflicts->assertDriverAvailable($actor, $driver, $booking);

        $booking->update([
            'vehicle_id' => $vehicle->vehicle_id,
            'driver_id' => $driver->driver_id,
        ]);

        return $booking;
    }

    public function assertReadyForAdvancement(User $actor, VehicleBooking $booking): void
    {
        if (!ApprovalStage::isVehicleAssignmentStage(
            (string) $booking->approval_stage,
            (bool) $booking->emergency_bypass,
        )) {
            return;
        }

        if (!$booking->hasAssignment()) {
            throw ValidationException::withMessages([
                'vehicle_id' => [
                    'A vehicle and driver must be assigned before this stage can be approved.',
                ],
            ]);
        }

        $vehicle = Vehicle::query()
            ->where('is_deleted', false)
            ->lockForUpdate()
            ->findOrFail($booking->vehicle_id);

        $driver = Driver::query()
            ->where('is_deleted', false)
            ->lockForUpdate()
            ->findOrFail($booking->driver_id);

        $this->conflicts->assertVehicleAvailable($actor, $vehicle, $booking);
        $this->conflicts->assertDriverAvailable($actor, $driver, $booking);
    }

    private function assertOutsideRoxasVehicle(VehicleBooking $booking, Vehicle $vehicle): void
    {
        $destination = (string) ($booking->destination ?? '');
        $vehicleName = $vehicle->vehicle_name;

        if (!VehicleUseSchedule::outsideRoxas($destination) || !is_string($vehicleName) || $vehicleName === '') {
            return;
        }

        if (VehicleUseSchedule::allowsOutsideRoxas($vehicleName)) {
            return;
        }

        throw ValidationException::withMessages([
            'vehicle_id' => ['Frontier, Canter, and other vehicles can only be booked within Roxas. Outside Roxas, choose a Hi-Ace (14 seats) or a Commuter (12 seats).'],
        ]);
    }
}