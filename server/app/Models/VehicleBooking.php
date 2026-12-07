<?php

namespace App\Models;

use App\Permissions\ApprovalStage;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VehicleBooking extends Model
{
    use HasFactory;

    protected $table = 'tbl_vehicle_bookings';
    protected $primaryKey = 'vehicle_booking_id';

    protected $fillable = [
        // Requestor
        'requested_by_user_id',
        'office_id',
        'requested_by',
        'email',
        'tel_number',

        // Trip
        'destination',
        'destination_address',
        'purpose',
        'remarks',

        // Schedule
        'travel_date',
        'departure_time',
        'expected_return_date',
        'expected_return_time',

        // Passengers
        'passenger_count',
        'passenger_details',

        'charge_area',
        'driver_meal_rate',
        'meal_count',
        'driver_meal_amount',
        'charge_lines',
        'charge_total',
        'calculation_confirmed_at',
        'calculation_confirmed_stage',

        'requester_signature_path',
        'requester_signature_mime',
        'requester_signer_name',
        'requester_signer_position',

        // Vehicle and Driver
        'vehicle_id',
        'driver_id',

        // Status and Approval
        'status',
        'approval_stage',
        'emergency_bypass',
        'approval_remarks',
        'return_reason',
        'cancellation_reason',

        'is_deleted',
    ];

    protected function casts(): array
    {
        return [
            'travel_date' => 'date:Y-m-d',
            'expected_return_date' => 'date:Y-m-d',
            'passenger_count' => 'integer',
            'meal_count' => 'integer',
            'driver_meal_rate' => 'decimal:2',
            'driver_meal_amount' => 'decimal:2',
            'charge_lines' => 'array',
            'charge_total' => 'decimal:2',
            'calculation_confirmed_at' => 'datetime',
            'requested_by_user_id' => 'integer',
            'office_id' => 'integer',
            'vehicle_id' => 'integer',
            'driver_id' => 'integer',
            'emergency_bypass' => 'boolean',
            'is_deleted' => 'boolean',
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Relationships
    |--------------------------------------------------------------------------
    */

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by_user_id', 'user_id');
    }

    public function office(): BelongsTo
    {
        return $this->belongsTo(Office::class, 'office_id', 'office_id');
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class, 'vehicle_id', 'vehicle_id');
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class, 'driver_id', 'driver_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(
            VehicleBookingApproval::class,
            'vehicle_booking_id',
            'vehicle_booking_id'
        )->orderBy('vehicle_booking_approval_id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(
            VehicleBookingAttachment::class,
            'vehicle_booking_id',
            'vehicle_booking_id'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Scopes
    |--------------------------------------------------------------------------
    */

    public function scopeActive($query)
    {
        return $query->where('is_deleted', false);
    }

    public function scopeDeleted($query)
    {
        return $query->where('is_deleted', true);
    }

    public function scopePending($query)
    {
        return $query->where('status', 'pending');
    }

    // Bookings that still hold their vehicle and driver
    public function scopeScheduleBlocking($query)
    {
        return $query
            ->where('is_deleted', false)
            ->whereIn('status', ['pending', 'approved', 'returned']);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    public function isRequesterEditable(): bool
    {
        if ($this->status === 'returned') {
            return true;
        }

        $firstStage = $this->emergency_bypass
            ? ApprovalStage::VEHICLE_APPROVAL
            : ApprovalStage::OFFICE_HEAD;

        return $this->status === 'pending'
            && $this->approval_stage === $firstStage
            && !$this->approvals()->exists();
    }

    public function hasAssignment(): bool
    {
        return $this->vehicle_id !== null && $this->driver_id !== null;
    }

    public function tripStartsAt(): Carbon
    {
        return Carbon::parse(
            $this->travel_date->toDateString() . ' ' . $this->timeValue($this->departure_time)
        );
    }

    public function tripEndsAt(): Carbon
    {
        return Carbon::parse(
            $this->expected_return_date->toDateString() . ' ' . $this->timeValue($this->expected_return_time)
        );
    }

    public function overlapsTrip(Carbon $start, Carbon $end): bool
    {
        return $this->tripStartsAt()->lt($end) && $this->tripEndsAt()->gt($start);
    }

    private function timeValue(mixed $time): string
    {
        if (is_string($time)) {
            return strlen($time) === 5 ? $time . ':00' : $time;
        }

        return (string) $time;
    }
}