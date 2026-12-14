<?php

namespace App\Reports;

use App\Models\Driver;
use App\Models\Office;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleBookingApproval;
use App\Models\VehicleMaintenance;
use App\Permissions\ApprovalStage;
use App\Permissions\Permission;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class VehicleReportService
{
    public function __construct(private readonly VehicleReportQuery $query)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function summary(User $user, array $filters): array
    {
        $base = $this->query->bookings($user, $filters);
        $counts = $this->statusCounts($base);

        $today = now()->toDateString();
        $upcoming = (clone $base)
            ->where('tbl_vehicle_bookings.status', 'approved')
            ->whereDate('tbl_vehicle_bookings.travel_date', '>=', $today)
            ->count();
        $active = (clone $base)
            ->whereNotNull('tbl_vehicle_bookings.vehicle_id')
            ->whereNotNull('tbl_vehicle_bookings.driver_id')
            ->whereIn('tbl_vehicle_bookings.status', ['pending', 'approved'])
            ->whereDate('tbl_vehicle_bookings.expected_return_date', '>=', $today)
            ->count();

        return [
            'cards' => [
                ['key' => 'total', 'label' => 'Total Vehicle Bookings', 'value' => array_sum($counts)],
                ['key' => 'approved', 'label' => 'Approved Trips', 'value' => $counts['approved'] ?? 0],
                ['key' => 'pending', 'label' => 'Pending Trips', 'value' => $counts['pending'] ?? 0],
                ['key' => 'rejected', 'label' => 'Rejected Trips', 'value' => $counts['rejected'] ?? 0],
                ['key' => 'cancelled', 'label' => 'Cancelled Trips', 'value' => $counts['cancelled'] ?? 0],
                ['key' => 'upcoming', 'label' => 'Upcoming Trips', 'value' => $upcoming],
                ['key' => 'completed', 'label' => 'Completed Trips', 'value' => 0],
                ['key' => 'active_assignments', 'label' => 'Active Assignments', 'value' => $active],
            ],
            'completion_recorded' => false,
            'limited' => $user->isLimited(Permission::REPORTS_VIEW_VEHICLE)
                || $user->isLimited(Permission::REPORTS_VIEW),
            'options' => $this->filterOptions($user),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function trends(User $user, array $filters): array
    {
        $base = $this->query->bookings($user, $filters);
        $counts = $this->statusCounts($base);

        return [
            'daily' => $this->chart('Daily Vehicle Booking Trends', $this->trendSeries($base, 'day')),
            'weekly' => $this->chart('Weekly Vehicle Booking Trends', $this->trendSeries($base, 'week')),
            'monthly' => $this->chart('Monthly Vehicle Booking Trends', $this->trendSeries($base, 'month')),
            'yearly' => $this->chart('Yearly Vehicle Booking Trends', $this->trendSeries($base, 'year')),
            'status_distribution' => $this->chart('Vehicle Booking Status Distribution', $this->statusSeries($counts)),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function utilization(User $user, array $filters, bool $detailed = false): array
    {
        $rows = $this->vehicleTripCounts($user, $filters);
        $ranked = $rows->sortByDesc('value')->values();
        $least = $rows->sortBy('value')->values();
        $canViewFleet = $user->allows(Permission::VEHICLES_VIEW);

        $fleet = [
            'available' => 0,
            'unavailable' => 0,
            'maintenance' => 0,
            'total' => 0,
        ];

        if ($canViewFleet) {
            $activeFleet = Vehicle::query()->where('is_deleted', false);

            // As of today: available + unavailable + maintenance = total
            $fleet = [
                'available' => (clone $activeFleet)->availableToday()->count(),
                'unavailable' => (clone $activeFleet)->where('status', 'unavailable')->count(),
                'maintenance' => (clone $activeFleet)->underMaintenanceToday()->count(),
            ];

            $fleet['total'] = $fleet['available'] + $fleet['unavailable'] + $fleet['maintenance'];
        }

        return [
            'can_view_fleet' => $canViewFleet,
            'fleet' => $fleet,
            'most_frequent' => $ranked->take(8)->values()->all(),
            'least_utilized' => $least->take(8)->values()->all(),
            'trips_per_vehicle' => $ranked->all(),
            'frequency' => $this->chart('Vehicle Usage Frequency', $ranked->take(12)->values()->all()),
            'distribution' => $this->chart('Vehicle Booking Distribution', $ranked->take(12)->values()->all()),
            'usage' => $detailed ? $this->usageReport($user, $filters, $canViewFleet) : null,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function drivers(User $user, array $filters, bool $detailed = true): array
    {
        $canViewDrivers = $user->allows(Permission::DRIVERS_VIEW);
        $window = $this->licenseWindow($filters);
        $assignments = $this->driverTripCounts($user, $filters);
        $assignedIds = $this->currentAssignmentDriverIds($user, $filters);
        $roster = $canViewDrivers ? $this->filteredDriverRoster($filters) : collect();

        if ($canViewDrivers) {
            $assignedCount = $assignedIds->intersect($roster->pluck('driver_id')->map(fn ($id) => (int) $id))->count();
        } else {
            $assignedCount = $assignedIds->count();
        }

        $cards = [
            ['key' => 'assigned_drivers', 'label' => 'Assigned Drivers', 'value' => $assignedCount],
            ['key' => 'assigned_trips', 'label' => 'Assigned Drivers', 'value' => $assignedCount],
        ];
        $leave = [];
        $licenses = [];
        $licenseRows = [];
        $profiles = [];
        $inventory = [
            'total' => 0,
            'available' => 0,
            'on_leave' => 0,
            'unavailable' => 0,
        ];
        $availability = ['Available' => 0, 'Assigned' => 0, 'On leave' => 0, 'Inactive' => 0];
        $licenseCounts = ['Valid' => 0, 'Expiring Soon' => 0, 'Critical' => 0, 'Expired' => 0, 'No expiration recorded' => 0];

        if ($canViewDrivers) {
            $active = 0;
            $expiring = 0;
            $expired = 0;
            $assignedLookup = array_flip($assignedIds->all());

            foreach ($roster as $driver) {
                $days = $this->licenseDays($driver->license_expiry);
                $band = $this->licenseBand($days);
                $onLeave = in_array($driver->driver_status, ['On Leave', 'Sick Leave'], true);
                $inactive = $driver->driver_status === 'Unavailable';
                $statusAvailable = $driver->driver_status === 'Available';
                $isAssigned = isset($assignedLookup[(int) $driver->driver_id]);

                if ($statusAvailable) {
                    $active++;
                }
                if ($inactive) {
                    $inventory['unavailable']++;
                }
                if ($onLeave) {
                    $inventory['on_leave']++;
                }
                if ($statusAvailable && !$isAssigned) {
                    $inventory['available']++;
                }
                if ($days !== null && $days >= 0 && $days <= $window) {
                    $expiring++;
                }
                if ($band === 'expired') {
                    $expired++;
                }

                $availabilityLabel = $inactive ? 'Inactive' : ($onLeave ? 'On leave' : ($isAssigned ? 'Assigned' : 'Available'));
                $availability[$availabilityLabel]++;
                $licenseCounts[$this->licenseBandLabel($band)]++;

                if ($driver->driver_status !== 'Available') {
                    $leave[] = $this->leaveRow($driver);
                }
                $licenseRow = [
                    'driver_id' => (int) $driver->driver_id,
                    'driver_name' => $driver->driver_name,
                    'license_expiry' => $this->dateString($driver->license_expiry),
                    'days_remaining' => $days,
                    'category' => $this->licenseBandLabel($band),
                    'expired' => $band === 'expired',
                ];
                $licenseRows[] = $licenseRow;
                if ($band === 'expired' || ($days !== null && $days >= 0 && $days <= $window)) {
                    $licenses[] = $licenseRow;
                }
                $profiles[] = [
                    'driver_id' => (int) $driver->driver_id,
                    'driver_name' => $driver->driver_name,
                    'contact_number' => $driver->contact_number,
                    'email' => $driver->email,
                    'license_expiry' => $this->dateString($driver->license_expiry),
                    'account_status' => 'Active',
                    'availability' => $availabilityLabel,
                    'driver_status' => $driver->driver_status,
                ];
            }

            $inventory['total'] = $roster->count();
            usort($licenses, fn (array $left, array $right) => strcmp((string) $left['license_expiry'], (string) $right['license_expiry']));

            $cards = [
                ['key' => 'total_drivers', 'label' => 'Total Drivers', 'value' => $inventory['total']],
                ['key' => 'active_drivers', 'label' => 'Active Drivers', 'value' => $active],
                ['key' => 'inactive_drivers', 'label' => 'Inactive Drivers', 'value' => $inventory['unavailable']],
                ['key' => 'assigned_drivers', 'label' => 'Assigned Drivers', 'value' => $assignedCount],
                ['key' => 'assigned_trips', 'label' => 'Assigned Drivers', 'value' => $assignedCount],
                ['key' => 'available_drivers', 'label' => 'Available Drivers', 'value' => $inventory['available']],
                ['key' => 'on_leave', 'label' => 'Drivers on Leave', 'value' => $inventory['on_leave']],
                ['key' => 'expiring_licenses', 'label' => 'Expiring Licenses', 'value' => $expiring],
                ['key' => 'expired_licenses', 'label' => 'Expired Licenses', 'value' => $expired],
            ];
        }

        $history = $detailed ? $this->driverAssignmentHistory($user, $filters, $roster) : [];
        $workload = $detailed ? $this->driverWorkload($user, $filters, $roster, $history) : [];

        return [
            'can_view_drivers' => $canViewDrivers,
            'license_number_recorded' => false,
            'leave_history_recorded' => false,
            'completion_recorded' => false,
            'license_window' => $window,
            'cards' => $cards,
            'inventory' => $inventory,
            'assignments' => $assignments->sortByDesc('value')->values()->all(),
            'utilization' => $this->chart(
                'Driver Workload Distribution',
                $assignments->sortByDesc('value')->take(12)->values()->all()
            ),
            'monthly' => $detailed
                ? $this->chart('Driver Assignment Trends', $this->trendSeries(
                    $this->query->bookings($user, $filters)->whereNotNull('tbl_vehicle_bookings.driver_id'),
                    'month'
                ))
                : null,
            'availability' => $canViewDrivers
                ? $this->chart('Driver Availability', $this->labeledSeries($availability))
                : null,
            'license_chart' => $canViewDrivers
                ? $this->chart('License Expiration Monitoring', $this->labeledSeries($licenseCounts))
                : null,
            'leave_chart' => $canViewDrivers
                ? $this->chart('Driver Leave Records', $this->leaveMonthSeries($leave))
                : null,
            'departments' => $detailed
                ? $this->chart('Department Driver Assignments', $this->driverDepartmentSeries($user, $filters))
                : null,
            'leave' => $leave,
            'licenses' => $licenses,
            'license_rows' => $licenseRows,
            'profiles' => $profiles,
            'assignment_history' => $history,
            'workload' => $workload,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function driverExportPayload(User $user, array $filters): array
    {
        $drivers = $this->drivers($user, $filters, true);
        $document = (string) ($filters['document'] ?? 'driver_summary');
        $titles = [
            'driver_summary' => ['Driver Report', 'Driver availability, assignments, leave, and licenses'],
            'driver_information' => ['Driver Information Report', 'Registered drivers and current availability'],
            'driver_assignment' => ['Driver Assignment History', 'Vehicle assignments for each driver'],
            'driver_workload' => ['Driver Workload Report', 'How often each driver is assigned'],
            'driver_leave' => ['Driver Leave Report', 'Current leave and unavailability records'],
            'driver_license' => ['Driver License Monitoring Report', 'License expiration categories'],
            'driver_availability' => ['Driver Availability Report', 'Available, assigned, on leave, and inactive drivers'],
        ];
        $selected = $titles[$document] ?? $titles['driver_summary'];
        $topDriver = $drivers['assignments'][0] ?? null;

        return array_merge($drivers, [
            'module' => 'drivers',
            'document' => $document,
            'title' => $selected[0],
            'organization' => 'Filamer Christian University Inc.',
            'report_type' => $selected[1],
            'highlights' => [
                [
                    'label' => 'Most frequently assigned driver',
                    'value' => $topDriver
                        ? $topDriver['label'].' ('.$topDriver['value'].')'
                        : 'None in this period',
                ],
                [
                    'label' => 'License numbers',
                    'value' => 'Not recorded',
                ],
                [
                    'label' => 'Completed trips',
                    'value' => 'Not recorded',
                ],
            ],
            'generated_at' => now()->format('Y-m-d H:i'),
            'date_range' => ReportExportSupport::dateRangeLabel($filters),
            'filters' => $this->describeFilters($user, $filters),
            'exported_count' => count($drivers['assignment_history']),
            'total_matching' => count($drivers['assignment_history']),
            'truncated' => false,
        ]);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    public function offices(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->selectRaw("
                tbl_vehicle_bookings.office_id as office_id,
                COALESCE(tbl_offices.office_name, 'Unassigned') as office_name,
                COUNT(*) as total,
                SUM(CASE WHEN tbl_vehicle_bookings.status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN tbl_vehicle_bookings.status = 'approved' THEN 1 ELSE 0 END) as approved,
                SUM(CASE WHEN tbl_vehicle_bookings.status = 'rejected' THEN 1 ELSE 0 END) as rejected,
                SUM(CASE WHEN tbl_vehicle_bookings.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
                SUM(tbl_vehicle_bookings.passenger_count) as passengers
            ")
            ->groupBy('tbl_vehicle_bookings.office_id', 'tbl_offices.office_name')
            ->orderByRaw('total DESC')
            ->orderBy('office_name')
            ->get();

        $destinations = $this->officeDestinations($user, $filters);

        return $rows->map(function ($row) use ($destinations) {
            $officeId = $row->office_id ? (int) $row->office_id : 0;

            return [
                'office_id' => $row->office_id ? (int) $row->office_id : null,
                'office_name' => (string) $row->office_name,
                'total' => (int) $row->total,
                'pending' => (int) $row->pending,
                'approved' => (int) $row->approved,
                'rejected' => (int) $row->rejected,
                'cancelled' => (int) $row->cancelled,
                'passengers' => (int) $row->passengers,
                'top_destinations' => $destinations[$officeId] ?? '',
            ];
        })->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function bookings(User $user, array $filters): array
    {
        $sort = $this->query->sortColumn($filters);
        $direction = $this->query->sortDirection($filters);
        $perPage = (int) ($filters['per_page'] ?? 10);

        $paginator = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->leftJoin('tbl_vehicles', 'tbl_vehicles.vehicle_id', '=', 'tbl_vehicle_bookings.vehicle_id')
            ->leftJoin('tbl_drivers', 'tbl_drivers.driver_id', '=', 'tbl_vehicle_bookings.driver_id')
            ->select([
                'tbl_vehicle_bookings.vehicle_booking_id',
                'tbl_vehicle_bookings.requested_by',
                'tbl_vehicle_bookings.destination',
                'tbl_vehicle_bookings.purpose',
                'tbl_vehicle_bookings.travel_date',
                'tbl_vehicle_bookings.departure_time',
                'tbl_vehicle_bookings.expected_return_date',
                'tbl_vehicle_bookings.expected_return_time',
                'tbl_vehicle_bookings.passenger_count',
                'tbl_vehicle_bookings.status',
                'tbl_vehicle_bookings.approval_stage',
                'tbl_offices.office_name',
                'tbl_vehicles.vehicle_name',
                'tbl_vehicles.plate_number',
                'tbl_drivers.driver_name',
            ])
            ->orderBy($sort, $direction)
            ->orderBy('tbl_vehicle_bookings.vehicle_booking_id', 'desc')
            ->paginate($perPage);

        return [
            'data' => collect($paginator->items())->map(fn ($row) => $this->mapBookingRow($row))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function exportPayload(User $user, array $filters): array
    {
        $summary = $this->summary($user, $filters);
        $utilization = $this->utilization($user, $filters);
        $document = (string) ($filters['document'] ?? '');
        $drivers = $this->drivers(
            $user,
            $filters,
            ($filters['report'] ?? '') === 'driver' || str_starts_with($document, 'driver_')
        );
        $offices = $this->offices($user, $filters);
        $rows = $this->allBookingRows($user, $filters);

        $titles = [
            'daily' => ['Daily Vehicle Report', 'Summary of daily vehicle bookings and trips'],
            'weekly' => ['Weekly Vehicle Report', 'Summary of weekly vehicle usage and bookings'],
            'monthly' => ['Monthly Vehicle Report', 'Overview of monthly vehicle utilization'],
            '6m' => ['6-Month Vehicle Report', 'Vehicle bookings from the last 6 months'],
            'yearly' => ['Yearly Vehicle Report', 'Vehicle bookings for the selected year'],
            '12m' => ['Yearly Vehicle Report', 'Vehicle bookings from the last year'],
            'driver' => ['Driver Report', 'Record of driver assignments and trips'],
            'usage' => ['Vehicle Usage Report', 'Vehicle usage and availability'],
        ];
        $selected = $titles[$filters['report'] ?? ''] ?? ['FilSched Vehicle Report', 'Vehicle Booking, Utilization, Driver, and Office-Based Reports'];
        $topOffice = $offices[0] ?? null;
        $topVehicle = $utilization['most_frequent'][0] ?? null;
        $topDriver = $drivers['assignments'][0] ?? null;

        return [
            'module' => 'vehicles',
            'title' => $selected[0],
            'organization' => 'Filamer Christian University Inc.',
            'report_type' => $selected[1],
            'highlights' => [
                [
                    'label' => 'Department with the most trips',
                    'value' => $topOffice
                        ? $topOffice['office_name'].' ('.$topOffice['total'].')'
                        : 'None in this period',
                ],
                [
                    'label' => 'Most frequently used vehicle',
                    'value' => $topVehicle
                        ? $topVehicle['label'].' ('.$topVehicle['value'].')'
                        : 'None in this period',
                ],
                [
                    'label' => 'Most frequently booked driver',
                    'value' => $topDriver
                        ? $topDriver['label'].' ('.$topDriver['value'].')'
                        : 'None in this period',
                ],
            ],
            'generated_at' => now()->format('Y-m-d H:i'),
            'date_range' => ReportExportSupport::dateRangeLabel($filters),
            'filters' => $this->describeFilters($user, $filters),
            'cards' => $summary['cards'],
            'utilization' => $utilization,
            'drivers' => $drivers,
            'offices' => $offices,
            'document' => $filters['document'] ?? 'summary',
            'destinations' => ($filters['document'] ?? '') === 'destination' || ($filters['document'] ?? '') === 'performance'
                ? $this->destinations($user, $filters)
                : [],
            'assignments' => ($filters['document'] ?? '') === 'assignment' ? $this->assignments($user, $filters) : [],
            'approvals' => ($filters['document'] ?? '') === 'approval' ? $this->approvals($user, $filters) : [],
            'performance' => ($filters['document'] ?? '') === 'performance' ? $this->performance($user, $filters) : null,
            'bookings' => $rows['data'],
            'total_matching' => $rows['total'],
            'exported_count' => count($rows['data']),
            'truncated' => $rows['truncated'],
            'export_limit' => ReportExportSupport::LIMIT,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{data: list<array<string, mixed>>, total: int, truncated: bool}
     */
    public function allBookingRows(User $user, array $filters): array
    {
        $total = $this->query->bookings($user, $filters)->count();
        $sort = $this->query->sortColumn($filters);
        $direction = $this->query->sortDirection($filters);
        $rows = [];

        $this->query->bookings($user, $filters)
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->leftJoin('tbl_vehicles', 'tbl_vehicles.vehicle_id', '=', 'tbl_vehicle_bookings.vehicle_id')
            ->leftJoin('tbl_drivers', 'tbl_drivers.driver_id', '=', 'tbl_vehicle_bookings.driver_id')
            ->select([
                'tbl_vehicle_bookings.vehicle_booking_id',
                'tbl_vehicle_bookings.requested_by',
                'tbl_vehicle_bookings.destination',
                'tbl_vehicle_bookings.purpose',
                'tbl_vehicle_bookings.travel_date',
                'tbl_vehicle_bookings.departure_time',
                'tbl_vehicle_bookings.expected_return_date',
                'tbl_vehicle_bookings.expected_return_time',
                'tbl_vehicle_bookings.passenger_count',
                'tbl_vehicle_bookings.status',
                'tbl_vehicle_bookings.approval_stage',
                'tbl_offices.office_name',
                'tbl_vehicles.vehicle_name',
                'tbl_vehicles.plate_number',
                'tbl_drivers.driver_name',
            ])
            ->orderBy($sort, $direction)
            ->orderBy('tbl_vehicle_bookings.vehicle_booking_id', 'desc')
            ->limit(ReportExportSupport::LIMIT)
            ->lazy(250)
            ->each(function ($row) use (&$rows) {
                $rows[] = $this->mapBookingRow($row);
            });

        return [
            'data' => $rows,
            'total' => $total,
            'truncated' => $total > ReportExportSupport::LIMIT,
        ];
    }

    /**
     * @return array<string, int>
     */
    private function statusCounts(Builder $query): array
    {
        return (clone $query)
            ->selectRaw('tbl_vehicle_bookings.status as status, COUNT(*) as aggregate')
            ->groupBy('tbl_vehicle_bookings.status')
            ->pluck('aggregate', 'status')
            ->map(fn ($count) => (int) $count)
            ->all();
    }

    /**
     * @param  array<string, int>  $counts
     * @return list<array{label: string, value: int}>
     */
    private function statusSeries(array $counts): array
    {
        $series = [];

        foreach (['pending', 'approved', 'rejected', 'cancelled'] as $status) {
            $series[] = [
                'label' => ucfirst($status),
                'value' => (int) ($counts[$status] ?? 0),
            ];
        }

        return $series;
    }

    /**
     * @return list<array{label: string, value: int}>
     */
    private function trendSeries(Builder $query, string $granularity): array
    {
        $sql = $this->bucketSql('tbl_vehicle_bookings.travel_date', $granularity);

        $rows = (clone $query)
            ->selectRaw("{$sql} as bucket, COUNT(*) as aggregate")
            ->groupBy(DB::raw($sql))
            ->orderBy(DB::raw($sql))
            ->pluck('aggregate', 'bucket')
            ->map(fn ($count) => (int) $count)
            ->all();

        $series = [];

        foreach ($rows as $bucket => $value) {
            if ($bucket === null || $bucket === '') {
                continue;
            }

            $series[] = [
                'label' => (string) $bucket,
                'value' => $value,
            ];
        }

        return $series;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return \Illuminate\Support\Collection<int, array{label: string, value: int}>
     */
    /**
     * Day-based utilization for the selected period.
     * Booked days / eligible days. Eligible days are calendar days minus maintenance days.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function usageReport(User $user, array $filters, bool $canViewFleet): array
    {
        $start = $filters['start_date'] ?? null;
        $end = $filters['end_date'] ?? null;
        $windowReady = is_string($start) && $start !== '' && is_string($end) && $end !== '';
        $calendarDays = $windowReady ? count($this->eachDate($start, $end)) : 0;

        $fleet = collect();
        if ($canViewFleet) {
            $fleetQuery = Vehicle::query()->with('upcomingMaintenance')->where('is_deleted', false);
            if (!empty($filters['vehicle_id'])) {
                $fleetQuery->where('vehicle_id', (int) $filters['vehicle_id']);
            }
            if (!empty($filters['vehicle_type'])) {
                $fleetQuery->where('vehicle_type', $filters['vehicle_type']);
            }
            $fleet = $fleetQuery->orderBy('vehicle_name')->get()->filter(function (Vehicle $vehicle) use ($filters) {
                $status = $filters['vehicle_status'] ?? '';
                if ($status === '') {
                    return true;
                }

                return $vehicle->availability_status === $status;
            })->values();
        }

        $maintenanceDays = $this->maintenanceDaysByVehicle($windowReady ? $start : null, $windowReady ? $end : null);

        $bookings = $this->query->bookings($user, $filters)
            ->whereNotNull('tbl_vehicle_bookings.vehicle_id')
            ->leftJoin('tbl_vehicles', 'tbl_vehicles.vehicle_id', '=', 'tbl_vehicle_bookings.vehicle_id')
            ->leftJoin('tbl_drivers', 'tbl_drivers.driver_id', '=', 'tbl_vehicle_bookings.driver_id')
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->orderByDesc('tbl_vehicle_bookings.travel_date')
            ->limit(ReportExportSupport::LIMIT)
            ->get([
                'tbl_vehicle_bookings.vehicle_booking_id',
                'tbl_vehicle_bookings.vehicle_id',
                'tbl_vehicle_bookings.requested_by',
                'tbl_vehicle_bookings.destination',
                'tbl_vehicle_bookings.purpose',
                'tbl_vehicle_bookings.travel_date',
                'tbl_vehicle_bookings.departure_time',
                'tbl_vehicle_bookings.expected_return_date',
                'tbl_vehicle_bookings.expected_return_time',
                'tbl_vehicle_bookings.status',
                'tbl_vehicles.vehicle_name',
                'tbl_vehicles.plate_number',
                'tbl_vehicles.vehicle_type',
                'tbl_drivers.driver_name',
                'tbl_offices.office_name',
            ]);

        if ($canViewFleet) {
            $allowed = $fleet->pluck('vehicle_id')->map(fn ($id) => (int) $id)->all();
            $bookings = $bookings->filter(fn ($row) => in_array((int) $row->vehicle_id, $allowed, true))->values();
        }

        $latest = $this->latestAssignmentDates($user, $filters);
        $upcoming = $this->upcomingAssignmentCounts($user, $filters);
        $anchorEnd = $windowReady ? $end : now()->toDateString();

        $grouped = $bookings->groupBy(fn ($row) => (int) $row->vehicle_id);
        $catalog = $canViewFleet
            ? $fleet
            : $grouped->map(function ($rows) {
                $first = $rows->first();

                return (object) [
                    'vehicle_id' => (int) $first->vehicle_id,
                    'vehicle_name' => $first->vehicle_name,
                    'plate_number' => $first->plate_number,
                    'vehicle_type' => $first->vehicle_type,
                    'availability_status' => null,
                ];
            })->values();

        $rows = [];
        foreach ($catalog as $vehicle) {
            $vehicleId = (int) $vehicle->vehicle_id;
            $trips = $grouped->get($vehicleId, collect());
            $qualifying = $trips->filter(fn ($row) => in_array($row->status, ['pending', 'approved'], true));
            $booked = [];
            $hours = 0.0;
            $hoursKnown = 0;
            foreach ($qualifying as $trip) {
                $tripStart = $this->dateString($trip->travel_date);
                $tripEnd = $this->dateString($trip->expected_return_date) ?: $tripStart;
                if ($windowReady && $tripStart) {
                    foreach ($this->eachDate(max($tripStart, $start), min($tripEnd, $end)) as $day) {
                        $booked[$day] = true;
                    }
                }
                $span = $this->scheduledHours($trip);
                if ($span !== null) {
                    $hours += $span;
                    $hoursKnown++;
                }
            }

            $blocked = $windowReady ? count($maintenanceDays[$vehicleId] ?? []) : 0;
            $eligible = $windowReady ? max(0, $calendarDays - $blocked) : 0;
            $bookedDays = count($booked);
            $rate = $windowReady && $eligible > 0 ? round(min(100, ($bookedDays / $eligible) * 100), 1) : null;
            $last = $latest[$vehicleId] ?? null;
            $daysWithout = null;
            if ($last) {
                $daysWithout = max(0, (int) \Carbon\Carbon::parse($last)->startOfDay()->diffInDays(\Carbon\Carbon::parse($anchorEnd)->startOfDay()));
            }

            $availability = $vehicle instanceof Vehicle ? $vehicle->availability_status : 'Not recorded';
            $maintenanceLabel = $this->maintenanceLabel($vehicleId, $windowReady ? $start : null, $windowReady ? $end : null);

            $rows[] = [
                'vehicle_id' => $vehicleId,
                'vehicle_name' => (string) ($vehicle->vehicle_name ?: 'Vehicle'),
                'plate_number' => $vehicle->plate_number,
                'vehicle_type' => $vehicle->vehicle_type ?: 'Not recorded',
                'assignments' => $qualifying->count(),
                'approved' => $qualifying->where('status', 'approved')->count(),
                'scheduled_days' => $bookedDays,
                'scheduled_hours' => $hoursKnown > 0 ? round($hours, 1) : null,
                'eligible_days' => $windowReady ? $eligible : null,
                'utilization_rate' => $rate,
                'classification' => $this->utilizationClass($rate, $windowReady),
                'availability' => $availability,
                'recent_assignment' => $qualifying->map(fn ($row) => $this->dateString($row->travel_date))->filter()->sort()->last() ?: 'None in this period',
                'last_assignment' => $last ?: 'No assignment on record',
                'days_without_assignment' => $last ? $daysWithout : null,
                'maintenance' => $maintenanceLabel,
                'upcoming' => $upcoming[$vehicleId] ?? 0,
                'open_days' => $windowReady ? max(0, $eligible - $bookedDays) : null,
            ];
        }

        $class = $filters['utilization_class'] ?? '';
        if ($class !== '') {
            $wanted = [
                'unused' => 'Unused',
                'low' => 'Low Utilization',
                'moderate' => 'Moderate Utilization',
                'high' => 'High Utilization',
                'very_high' => 'Very High Utilization',
            ][$class] ?? '';
            $rows = array_values(array_filter($rows, fn (array $row) => $row['classification'] === $wanted));
        }

        usort($rows, fn (array $left, array $right) => $right['assignments'] <=> $left['assignments']
            ?: ((float) ($right['utilization_rate'] ?? 0)) <=> ((float) ($left['utilization_rate'] ?? 0))
            ?: strcmp($left['vehicle_name'], $right['vehicle_name']));

        $keptIds = array_map(fn (array $row) => $row['vehicle_id'], $rows);
        $visibleBookings = $bookings->filter(fn ($row) => in_array((int) $row->vehicle_id, $keptIds, true))->values();

        $rates = array_values(array_filter(array_map(fn (array $row) => $row['utilization_rate'], $rows), fn ($rate) => $rate !== null));
        $average = $rates === [] ? null : round(array_sum($rates) / count($rates), 1);
        $used = count(array_filter($rows, fn (array $row) => $row['assignments'] > 0));
        $current = ['available' => 0, 'unavailable' => 0, 'maintenance' => 0];
        if ($canViewFleet) {
            foreach ($fleet as $vehicle) {
                $status = $vehicle->availability_status;
                if (isset($current[$status])) {
                    $current[$status]++;
                }
            }
        }

        $history = $visibleBookings->map(function ($row) {
            $hours = $this->scheduledHours($row);

            return [
                'vehicle_booking_id' => (int) $row->vehicle_booking_id,
                'vehicle' => trim((string) $row->vehicle_name.($row->plate_number ? ' · '.$row->plate_number : '')),
                'requested_by' => $row->requested_by,
                'driver' => $row->driver_name ?: 'Unassigned',
                'destination' => $row->destination,
                'travel_date' => $this->dateString($row->travel_date),
                'expected_return_date' => $this->dateString($row->expected_return_date),
                'status' => $row->status,
                'scheduled_hours' => $hours,
            ];
        })->all();

        return [
            'measurement' => 'days',
            'window_ready' => $windowReady,
            'cards' => [
                ['key' => 'total_vehicles', 'label' => 'Total Vehicles', 'value' => $canViewFleet ? $fleet->count() : count($rows)],
                ['key' => 'available_vehicles', 'label' => 'Available Vehicles', 'value' => $current['available']],
                ['key' => 'unavailable_vehicles', 'label' => 'Unavailable Vehicles', 'value' => $current['unavailable']],
                ['key' => 'maintenance_vehicles', 'label' => 'Vehicles in Maintenance', 'value' => $current['maintenance']],
                ['key' => 'used_vehicles', 'label' => 'Used Vehicles', 'value' => $used],
                ['key' => 'unused_vehicles', 'label' => 'Unused Vehicles', 'value' => max(0, count($rows) - $used)],
                ['key' => 'total_assignments', 'label' => 'Total Assignments', 'value' => array_sum(array_map(fn (array $row) => $row['assignments'], $rows))],
                ['key' => 'average_utilization', 'label' => 'Average Utilization', 'value' => $average ?? 0],
            ],
            'vehicles' => $rows,
            'most_used' => array_slice($rows, 0, 8),
            'least_used' => array_slice(array_reverse($rows), 0, 8),
            'history' => $history,
            'departments' => $this->usageDepartments($visibleBookings),
            'demand' => $this->usageDemand($visibleBookings),
            'monthly' => $this->chart('Monthly Vehicle Usage', $this->usageMonthSeries($visibleBookings)),
            'availability' => $canViewFleet
                ? $this->chart('Vehicle Availability', $this->labeledSeries([
                    'Available' => $current['available'],
                    'Unavailable' => $current['unavailable'],
                    'Maintenance' => $current['maintenance'],
                ]))
                : null,
            'departments_chart' => $this->chart('Department Vehicle Usage', collect($this->usageDepartments($visibleBookings))->map(fn (array $row) => [
                'label' => $row['office_name'],
                'value' => $row['assignments'],
            ])->take(12)->all()),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function usageExportPayload(User $user, array $filters): array
    {
        $report = $this->utilization($user, $filters, true);
        $usage = $report['usage'];
        $document = (string) ($filters['document'] ?? 'usage_summary');
        $titles = [
            'usage_summary' => ['Vehicle Usage Report', 'How often university vehicles are used'],
            'usage_utilization' => ['Vehicle Utilization Report', 'Booked days compared with eligible days'],
            'usage_most' => ['Most Used Vehicles Report', 'Vehicles with the highest assignment frequency'],
            'usage_least' => ['Least Used Vehicles Report', 'Vehicles with the lowest assignment frequency'],
            'usage_availability' => ['Vehicle Availability Report', 'Current availability and maintenance'],
            'usage_department' => ['Department Vehicle Usage Report', 'Which departments use vehicles'],
            'usage_demand' => ['Vehicle Demand Report', 'When vehicles are requested'],
            'usage_history' => ['Vehicle Usage History', 'Assignments during the selected period'],
        ];
        $selected = $titles[$document] ?? $titles['usage_summary'];

        return array_merge($usage, [
            'module' => 'vehicle-usage',
            'document' => $document,
            'can_view_fleet' => $report['can_view_fleet'],
            'title' => $selected[0],
            'organization' => 'Filamer Christian University Inc.',
            'report_type' => $selected[1],
            'highlights' => [
                [
                    'label' => 'Utilization measurement',
                    'value' => 'Booked days / eligible days. Maintenance days are excluded from eligible days.',
                ],
                [
                    'label' => 'Average utilization',
                    'value' => ($usage['window_ready'] ?? false)
                        ? (($usage['cards'][7]['value'] ?? 0).'%')
                        : 'Select a date range',
                ],
            ],
            'cards' => $usage['cards'],
            'generated_at' => now()->format('Y-m-d H:i'),
            'date_range' => ReportExportSupport::dateRangeLabel($filters),
            'filters' => $this->describeFilters($user, $filters),
            'exported_count' => count($usage['history']),
            'total_matching' => count($usage['history']),
            'truncated' => false,
        ]);
    }

    /**
     * @return list<string>
     */
    private function eachDate(string $start, string $end): array
    {
        if ($start > $end) {
            return [];
        }

        $days = [];
        $cursor = \Carbon\Carbon::parse($start)->startOfDay();
        $last = \Carbon\Carbon::parse($end)->startOfDay();
        $guard = 0;
        while ($cursor->lte($last) && $guard < 800) {
            $days[] = $cursor->toDateString();
            $cursor->addDay();
            $guard++;
        }

        return $days;
    }

    /**
     * @return array<int, array<string, true>>
     */
    private function maintenanceDaysByVehicle(?string $start, ?string $end): array
    {
        if (!$start || !$end) {
            return [];
        }

        $records = VehicleMaintenance::query()
            ->whereIn('status', ['scheduled', 'completed'])
            ->whereDate('date_start', '<=', $end)
            ->whereDate('date_end', '>=', $start)
            ->get(['vehicle_id', 'date_start', 'date_end']);

        $days = [];
        foreach ($records as $record) {
            $vehicleId = (int) $record->vehicle_id;
            foreach ($this->eachDate(
                max($start, $record->date_start->toDateString()),
                min($end, $record->date_end->toDateString())
            ) as $day) {
                $days[$vehicleId][$day] = true;
            }
        }

        return $days;
    }

    private function maintenanceLabel(int $vehicleId, ?string $start, ?string $end): string
    {
        $query = VehicleMaintenance::query()
            ->where('vehicle_id', $vehicleId)
            ->whereIn('status', ['scheduled', 'completed'])
            ->orderBy('date_start');
        if ($start && $end) {
            $query->whereDate('date_start', '<=', $end)->whereDate('date_end', '>=', $start);
        }

        $labels = $query->limit(4)->get()->map(function (VehicleMaintenance $record) {
            return $record->date_start->format('M j, Y').'–'.$record->date_end->format('M j, Y').' '.$record->reason;
        })->all();

        return $labels === [] ? 'None in this period' : implode('; ', $labels);
    }

    private function scheduledHours(object $row): ?float
    {
        $travel = $this->dateString($row->travel_date);
        $return = $this->dateString($row->expected_return_date);
        $depart = $this->timeString($row->departure_time);
        $back = $this->timeString($row->expected_return_time);
        if (!$travel || !$return || !$depart || !$back) {
            return null;
        }

        $minutes = \Carbon\Carbon::parse($travel.' '.$depart)->diffInMinutes(\Carbon\Carbon::parse($return.' '.$back));

        return round(max(0, $minutes) / 60, 1);
    }

    private function utilizationClass(?float $rate, bool $windowReady): string
    {
        if (!$windowReady) {
            return 'Select a date range';
        }
        if ($rate === null) {
            return 'No eligible days';
        }
        if ($rate <= 0) {
            return 'Unused';
        }
        if ($rate <= 25) {
            return 'Low Utilization';
        }
        if ($rate <= 50) {
            return 'Moderate Utilization';
        }
        if ($rate <= 75) {
            return 'High Utilization';
        }

        return 'Very High Utilization';
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<int, string>
     */
    private function latestAssignmentDates(User $user, array $filters): array
    {
        $live = $filters;
        unset($live['start_date'], $live['end_date'], $live['list'], $live['utilization_class']);

        return $this->query->bookings($user, $live)
            ->whereNotNull('tbl_vehicle_bookings.vehicle_id')
            ->whereIn('tbl_vehicle_bookings.status', ['pending', 'approved'])
            ->selectRaw('tbl_vehicle_bookings.vehicle_id as vehicle_id, MAX(tbl_vehicle_bookings.travel_date) as latest')
            ->groupBy('tbl_vehicle_bookings.vehicle_id')
            ->pluck('latest', 'vehicle_id')
            ->mapWithKeys(fn ($date, $id) => [(int) $id => $this->dateString($date)])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<int, int>
     */
    private function upcomingAssignmentCounts(User $user, array $filters): array
    {
        $live = $filters;
        unset($live['start_date'], $live['end_date'], $live['list'], $live['utilization_class']);

        return $this->query->bookings($user, $live)
            ->whereNotNull('tbl_vehicle_bookings.vehicle_id')
            ->whereIn('tbl_vehicle_bookings.status', ['pending', 'approved'])
            ->whereDate('tbl_vehicle_bookings.travel_date', '>=', now()->toDateString())
            ->selectRaw('tbl_vehicle_bookings.vehicle_id as vehicle_id, COUNT(*) as aggregate')
            ->groupBy('tbl_vehicle_bookings.vehicle_id')
            ->pluck('aggregate', 'vehicle_id')
            ->mapWithKeys(fn ($count, $id) => [(int) $id => (int) $count])
            ->all();
    }

    /**
     * @param  \Illuminate\Support\Collection<int, object>  $bookings
     * @return list<array<string, mixed>>
     */
    private function usageDepartments($bookings): array
    {
        return $bookings->groupBy(fn ($row) => (string) ($row->office_name ?: 'Unassigned'))
            ->map(function ($rows, $office) {
                $qualifying = $rows->filter(fn ($row) => in_array($row->status, ['pending', 'approved'], true));
                $vehicles = $qualifying->countBy(fn ($row) => (string) ($row->vehicle_name ?: 'Unassigned'))->sortDesc();
                $destinations = $rows->countBy(fn ($row) => (string) ($row->destination ?: 'Unspecified'))->sortDesc();
                $months = $qualifying->countBy(fn ($row) => substr((string) $this->dateString($row->travel_date), 0, 7))->sortKeys();

                return [
                    'office_name' => (string) $office,
                    'requests' => $rows->count(),
                    'approved' => $rows->where('status', 'approved')->count(),
                    'assignments' => $qualifying->count(),
                    'vehicles' => $vehicles->take(3)->map(fn ($count, $name) => $name.' ('.$count.')')->implode(', '),
                    'destinations' => $destinations->take(3)->map(fn ($count, $name) => $name.' ('.$count.')')->implode(', '),
                    'monthly' => $months->map(fn ($count, $month) => $month.': '.$count)->implode(', '),
                ];
            })
            ->sortByDesc('assignments')
            ->values()
            ->all();
    }

    /**
     * @param  \Illuminate\Support\Collection<int, object>  $bookings
     * @return array<string, mixed>
     */
    private function usageDemand($bookings): array
    {
        $qualifying = $bookings->filter(fn ($row) => in_array($row->status, ['pending', 'approved'], true))->values();
        $weekdays = [];
        $months = [];
        $departures = [];
        $returns = [];
        $covered = [];

        foreach ($qualifying as $index => $row) {
            $travel = $this->dateString($row->travel_date);
            if ($travel) {
                $label = \Carbon\Carbon::parse($travel)->format('l');
                $weekdays[$label] = ($weekdays[$label] ?? 0) + 1;
                $month = substr($travel, 0, 7);
                $months[$month] = ($months[$month] ?? 0) + 1;
            }
            $departures[$this->dayPeriod($row->departure_time)] = ($departures[$this->dayPeriod($row->departure_time)] ?? 0) + 1;
            $returns[$this->dayPeriod($row->expected_return_time)] = ($returns[$this->dayPeriod($row->expected_return_time)] ?? 0) + 1;

            $tripStart = $travel;
            $tripEnd = $this->dateString($row->expected_return_date) ?: $travel;
            if ($tripStart && $tripEnd) {
                foreach ($this->eachDate($tripStart, $tripEnd) as $day) {
                    $covered[$day][$index] = true;
                }
            }
        }

        $overlapDays = 0;
        $overlapping = [];
        foreach ($covered as $ids) {
            if (count($ids) < 2) {
                continue;
            }
            $overlapDays++;
            foreach (array_keys($ids) as $index) {
                $overlapping[$index] = true;
            }
        }

        arsort($weekdays);
        arsort($months);

        return [
            'weekdays' => $this->labeledSeries($weekdays),
            'months' => $this->labeledSeries($months),
            'departures' => $this->labeledSeries($departures),
            'returns' => $this->labeledSeries($returns),
            'overlapping_requests' => count($overlapping),
            'overlap_days' => $overlapDays,
        ];
    }

    /**
     * @param  \Illuminate\Support\Collection<int, object>  $bookings
     * @return list<array{label: string, value: int}>
     */
    private function usageMonthSeries($bookings): array
    {
        $counts = [];
        foreach ($bookings as $row) {
            if (!in_array($row->status, ['pending', 'approved'], true)) {
                continue;
            }
            $month = substr((string) $this->dateString($row->travel_date), 0, 7);
            if ($month === '') {
                continue;
            }
            $counts[$month] = ($counts[$month] ?? 0) + 1;
        }
        ksort($counts);

        return $this->labeledSeries($counts);
    }

    private function vehicleTripCounts(User $user, array $filters)
    {
        $bookingCounts = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_vehicles', 'tbl_vehicles.vehicle_id', '=', 'tbl_vehicle_bookings.vehicle_id')
            ->selectRaw("COALESCE(tbl_vehicles.vehicle_name, 'Unassigned') as label, COUNT(*) as aggregate")
            ->groupBy(DB::raw("COALESCE(tbl_vehicles.vehicle_name, 'Unassigned')"))
            ->pluck('aggregate', 'label')
            ->map(fn ($count) => (int) $count);

        if ($user->allows(Permission::VEHICLES_VIEW) && $this->query->canFilterOffices($user)) {
            Vehicle::query()
                ->where('is_deleted', false)
                ->orderBy('vehicle_name')
                ->get(['vehicle_name'])
                ->each(function (Vehicle $vehicle) use ($bookingCounts) {
                    if (!$bookingCounts->has($vehicle->vehicle_name)) {
                        $bookingCounts[$vehicle->vehicle_name] = 0;
                    }
                });
        }

        return $bookingCounts->map(fn ($value, $label) => [
            'label' => (string) $label,
            'value' => (int) $value,
        ])->values();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return \Illuminate\Support\Collection<int, array{label: string, value: int}>
     */
    /**
     * @param  array<string, mixed>  $filters
     */
    private function licenseWindow(array $filters): int
    {
        $window = (int) ($filters['license_window'] ?? 30);

        return in_array($window, [30, 60, 90], true) ? $window : 30;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return \Illuminate\Support\Collection<int, Driver>
     */
    private function filteredDriverRoster(array $filters)
    {
        $query = Driver::query()->where('is_deleted', false);

        if (!empty($filters['driver_id'])) {
            $query->where('driver_id', (int) $filters['driver_id']);
        }
        if (!empty($filters['driver_status'])) {
            $query->where('driver_status', $filters['driver_status']);
        }

        $leave = $filters['leave_status'] ?? '';
        if ($leave === 'on_leave') {
            $query->whereIn('driver_status', ['On Leave', 'Sick Leave']);
        } elseif ($leave === 'sick') {
            $query->where('driver_status', 'Sick Leave');
        } elseif ($leave === 'none') {
            $query->whereNotIn('driver_status', ['On Leave', 'Sick Leave']);
        }

        $drivers = $query->orderBy('driver_name')->get();
        $wanted = $filters['license_status'] ?? '';
        if ($wanted === '') {
            return $drivers;
        }

        return $drivers
            ->filter(fn (Driver $driver) => $this->licenseBand($this->licenseDays($driver->license_expiry)) === $wanted)
            ->values();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return \Illuminate\Support\Collection<int, int>
     */
    private function currentAssignmentDriverIds(User $user, array $filters)
    {
        $live = $filters;
        unset($live['start_date'], $live['end_date'], $live['list']);

        return $this->query->bookings($user, $live)
            ->whereNotNull('tbl_vehicle_bookings.driver_id')
            ->whereIn('tbl_vehicle_bookings.status', ['pending', 'approved'])
            ->whereDate('tbl_vehicle_bookings.expected_return_date', '>=', now()->toDateString())
            ->distinct()
            ->pluck('tbl_vehicle_bookings.driver_id')
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->values();
    }

    private function licenseDays(mixed $expiry): ?int
    {
        if ($expiry === null || $expiry === '') {
            return null;
        }

        $date = $expiry instanceof \DateTimeInterface
            ? \Carbon\Carbon::instance(\DateTime::createFromInterface($expiry))->startOfDay()
            : \Carbon\Carbon::parse((string) $expiry)->startOfDay();

        return (int) now()->startOfDay()->diffInDays($date, false);
    }

    private function licenseBand(?int $days): string
    {
        if ($days === null) {
            return 'unrecorded';
        }
        if ($days < 0) {
            return 'expired';
        }
        if ($days <= 30) {
            return 'critical';
        }
        if ($days <= 90) {
            return 'expiring';
        }

        return 'valid';
    }

    private function licenseBandLabel(string $band): string
    {
        return [
            'valid' => 'Valid',
            'expiring' => 'Expiring Soon',
            'critical' => 'Critical',
            'expired' => 'Expired',
            'unrecorded' => 'No expiration recorded',
        ][$band] ?? $band;
    }

    /**
     * @return array<string, mixed>
     */
    private function leaveRow(Driver $driver): array
    {
        $start = $driver->status_start_date;
        $end = $driver->status_end_date;
        $days = null;
        if ($start && $end) {
            $days = max(0, (int) $start->copy()->startOfDay()->diffInDays($end->copy()->startOfDay())) + 1;
        }

        return [
            'driver_id' => (int) $driver->driver_id,
            'driver_name' => $driver->driver_name,
            'status' => $driver->driver_status,
            'leave_type' => $driver->driver_status,
            'status_remarks' => $driver->status_remarks,
            'status_start_date' => $this->dateString($start),
            'status_end_date' => $this->dateString($end),
            'leave_days' => $days,
            'filed_at' => null,
            'approval' => 'Not recorded',
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $leave
     * @return list<array{label: string, value: int}>
     */
    private function leaveMonthSeries(array $leave): array
    {
        $counts = [];
        foreach ($leave as $row) {
            if (!in_array($row['status'], ['On Leave', 'Sick Leave'], true)) {
                continue;
            }
            $label = $row['status_start_date']
                ? substr((string) $row['status_start_date'], 0, 7)
                : 'Open ended';
            $counts[$label] = ($counts[$label] ?? 0) + 1;
        }
        ksort($counts);

        return $this->labeledSeries($counts);
    }

    /**
     * @param  array<string, int>  $counts
     * @return list<array{label: string, value: int}>
     */
    private function labeledSeries(array $counts): array
    {
        $series = [];
        foreach ($counts as $label => $value) {
            if ((int) $value === 0) {
                continue;
            }
            $series[] = ['label' => (string) $label, 'value' => (int) $value];
        }

        return $series;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @param  \Illuminate\Support\Collection<int, Driver>  $roster
     * @return list<array<string, mixed>>
     */
    private function driverAssignmentHistory(User $user, array $filters, $roster): array
    {
        $query = $this->query->bookings($user, $filters)
            ->whereNotNull('tbl_vehicle_bookings.driver_id');

        if (!empty($filters['license_status'])) {
            $ids = $roster->pluck('driver_id');
            if ($ids->isEmpty()) {
                return [];
            }
            $query->whereIn('tbl_vehicle_bookings.driver_id', $ids);
        }

        $rows = $query
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->leftJoin('tbl_vehicles', 'tbl_vehicles.vehicle_id', '=', 'tbl_vehicle_bookings.vehicle_id')
            ->leftJoin('tbl_drivers', 'tbl_drivers.driver_id', '=', 'tbl_vehicle_bookings.driver_id')
            ->orderByDesc('tbl_vehicle_bookings.travel_date')
            ->limit(ReportExportSupport::LIMIT)
            ->get([
                'tbl_vehicle_bookings.vehicle_booking_id',
                'tbl_vehicle_bookings.driver_id',
                'tbl_vehicle_bookings.destination',
                'tbl_vehicle_bookings.purpose',
                'tbl_vehicle_bookings.travel_date',
                'tbl_vehicle_bookings.expected_return_date',
                'tbl_vehicle_bookings.status',
                'tbl_drivers.driver_name',
                'tbl_offices.office_name',
                'tbl_vehicles.vehicle_name',
                'tbl_vehicles.plate_number',
            ]);

        $ids = $rows->pluck('vehicle_booking_id');
        $decisions = $ids->isEmpty()
            ? collect()
            : VehicleBookingApproval::query()
                ->whereIn('vehicle_booking_id', $ids)
                ->where('approval_stage', ApprovalStage::VEHICLE_ADMIN)
                ->where('action', 'approved')
                ->get()
                ->keyBy('vehicle_booking_id');

        return $rows->map(function ($row) use ($decisions) {
            $assigned = $decisions->get($row->vehicle_booking_id);

            return [
                'vehicle_booking_id' => (int) $row->vehicle_booking_id,
                'driver_id' => $row->driver_id ? (int) $row->driver_id : null,
                'driver_name' => $row->driver_name ?: 'Unassigned',
                'vehicle' => $row->vehicle_name ?: 'Unassigned',
                'plate_number' => $row->plate_number,
                'office' => $row->office_name ?: 'Unassigned',
                'destination' => $row->destination,
                'purpose' => $row->purpose,
                'travel_date' => $this->dateString($row->travel_date),
                'expected_return_date' => $this->dateString($row->expected_return_date),
                'assigned_at' => $assigned?->created_at?->format('M j, Y g:i A') ?: 'Not recorded',
                'status' => $row->status,
            ];
        })->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @param  \Illuminate\Support\Collection<int, Driver>  $roster
     * @param  list<array<string, mixed>>  $history
     * @return list<array<string, mixed>>
     */
    private function driverWorkload(User $user, array $filters, $roster, array $history): array
    {
        $anchor = \Carbon\Carbon::parse($filters['end_date'] ?? now()->toDateString())->startOfDay();
        $weekStart = $anchor->copy()->startOfWeek()->toDateString();
        $weekEnd = $anchor->copy()->endOfWeek()->toDateString();
        $month = $anchor->format('Y-m');
        $span = 1;
        if (!empty($filters['start_date']) && !empty($filters['end_date'])) {
            $span = max(1, (int) \Carbon\Carbon::parse($filters['start_date'])->startOfMonth()->diffInMonths($anchor->copy()->startOfMonth()) + 1);
        }

        $grouped = collect($history)->groupBy('driver_id');
        $rows = [];
        $seen = [];

        $push = function (int $driverId, string $name) use (&$rows, &$seen, $grouped, $weekStart, $weekEnd, $month, $span) {
            if (isset($seen[$driverId])) {
                return;
            }
            $seen[$driverId] = true;
            $items = $grouped->get($driverId, collect());
            $dates = $items->pluck('travel_date')->filter();
            $recent = $dates->sort()->last();
            $drivingDays = $items
                ->where('status', '!=', 'cancelled')
                ->pluck('travel_date')
                ->filter()
                ->unique()
                ->count();

            $rows[] = [
                'driver_id' => $driverId,
                'driver_name' => $name,
                'total' => $items->count(),
                'monthly' => $items->filter(fn (array $row) => str_starts_with((string) $row['travel_date'], $month))->count(),
                'weekly' => $items->filter(fn (array $row) => $row['travel_date'] >= $weekStart && $row['travel_date'] <= $weekEnd)->count(),
                'driving_days' => $drivingDays,
                'completed_trips' => null,
                'recent_assignment' => $recent ?: 'None',
                'average_per_month' => round($items->count() / $span, 1),
            ];
        };

        foreach ($roster as $driver) {
            $push((int) $driver->driver_id, (string) $driver->driver_name);
        }
        foreach ($history as $row) {
            if ($row['driver_id']) {
                $push((int) $row['driver_id'], (string) $row['driver_name']);
            }
        }

        usort($rows, fn (array $left, array $right) => $right['total'] <=> $left['total'] ?: strcmp($left['driver_name'], $right['driver_name']));

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array{label: string, value: int}>
     */
    private function driverDepartmentSeries(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->whereNotNull('tbl_vehicle_bookings.driver_id')
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->selectRaw("COALESCE(tbl_offices.office_name, 'Unassigned') as label, COUNT(*) as aggregate")
            ->groupBy(DB::raw("COALESCE(tbl_offices.office_name, 'Unassigned')"))
            ->orderByRaw('aggregate DESC')
            ->limit(12)
            ->pluck('aggregate', 'label');

        return $rows->map(fn ($count, $label) => [
            'label' => (string) $label,
            'value' => (int) $count,
        ])->values()->all();
    }

    private function driverTripCounts(User $user, array $filters)
    {
        return $this->query->bookings($user, $filters)
            ->whereNotNull('tbl_vehicle_bookings.driver_id')
            ->leftJoin('tbl_drivers', 'tbl_drivers.driver_id', '=', 'tbl_vehicle_bookings.driver_id')
            ->selectRaw("COALESCE(tbl_drivers.driver_name, 'Unassigned') as label, COUNT(*) as aggregate")
            ->groupBy(DB::raw("COALESCE(tbl_drivers.driver_name, 'Unassigned')"))
            ->pluck('aggregate', 'label')
            ->map(fn ($count, $label) => [
                'label' => (string) $label,
                'value' => (int) $count,
            ])
            ->values();
    }

    /**
     * @return array<string, mixed>
     */
    private function filterOptions(User $user): array
    {
        $canFilterOffices = $this->query->canFilterOffices($user);

        $offices = [];
        if ($canFilterOffices && $user->allows(Permission::OFFICES_VIEW)) {
            $offices = Office::query()
                ->where('is_deleted', false)
                ->orderBy('office_name')
                ->get(['office_id', 'office_code', 'office_name'])
                ->map(fn (Office $office) => [
                    'office_id' => $office->office_id,
                    'office_code' => $office->office_code,
                    'office_name' => $office->office_name,
                ])
                ->all();
        }

        $vehicles = [];
        if ($user->allows(Permission::VEHICLES_VIEW)) {
            $vehicles = Vehicle::query()
                ->with('upcomingMaintenance')
                ->where('is_deleted', false)
                ->orderBy('vehicle_name')
                ->get(['vehicle_id', 'vehicle_name', 'plate_number', 'status'])
                ->map(fn (Vehicle $vehicle) => [
                    'vehicle_id' => $vehicle->vehicle_id,
                    'vehicle_name' => $vehicle->vehicle_name,
                    'plate_number' => $vehicle->plate_number,
                    'status' => $vehicle->status,
                    'availability_status' => $vehicle->availability_status,
                ])
                ->all();
        }

        $drivers = [];
        if ($user->allows(Permission::DRIVERS_VIEW)) {
            $drivers = Driver::query()
                ->where('is_deleted', false)
                ->orderBy('driver_name')
                ->get(['driver_id', 'driver_name', 'driver_status'])
                ->map(fn (Driver $driver) => [
                    'driver_id' => $driver->driver_id,
                    'driver_name' => $driver->driver_name,
                    'driver_status' => $driver->driver_status,
                ])
                ->all();
        }

        return [
            'can_filter_offices' => $canFilterOffices,
            'can_filter_vehicles' => $user->allows(Permission::VEHICLES_VIEW),
            'can_filter_drivers' => $user->allows(Permission::DRIVERS_VIEW),
            'locked_office_id' => $canFilterOffices ? null : $user->office_id,
            'offices' => $offices,
            'vehicles' => $vehicles,
            'vehicle_types' => $user->allows(Permission::VEHICLES_VIEW)
                ? Vehicle::query()->where('is_deleted', false)->whereNotNull('vehicle_type')->distinct()->orderBy('vehicle_type')->pluck('vehicle_type')->filter()->values()->all()
                : [],
            'drivers' => $drivers,
        ];
    }

    private function bucketSql(string $column, string $granularity): string
    {
        $driver = DB::connection()->getDriverName();

        if ($driver === 'sqlite') {
            return match ($granularity) {
                'week' => "strftime('%Y-%W', {$column})",
                'month' => "strftime('%Y-%m', {$column})",
                'year' => "strftime('%Y', {$column})",
                default => "strftime('%Y-%m-%d', {$column})",
            };
        }

        return match ($granularity) {
            'week' => "DATE_FORMAT({$column}, '%x-%v')",
            'month' => "DATE_FORMAT({$column}, '%Y-%m')",
            'year' => "DATE_FORMAT({$column}, '%Y')",
            default => "DATE_FORMAT({$column}, '%Y-%m-%d')",
        };
    }

    /**
     * @return array<string, mixed>
     */
    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function operations(User $user, array $filters): array
    {
        $base = $this->query->bookings($user, $filters);
        $offices = collect($this->offices($user, $filters))->map(fn (array $row) => [
            'label' => $row['office_name'],
            'value' => $row['total'],
        ])->take(12)->values()->all();
        $vehicles = $this->vehicleTripCounts($user, $filters)->sortByDesc('value')->take(12)->values()->all();

        return [
            'monthly' => $this->chart('Monthly Trip Trends', $this->trendSeries($base, 'month')),
            'status' => $this->chart('Trip Status Distribution', $this->statusSeries($this->statusCounts($base))),
            'departments' => $this->chart('Trips by Department', $offices),
            'destinations' => $this->chart('Trips by Destination', collect($this->destinations($user, $filters))->map(fn (array $row) => [
                'label' => $row['destination'],
                'value' => $row['trips'],
            ])->take(12)->all()),
            'vehicles' => $this->chart('Vehicle Assignment Frequency', $vehicles),
            'distance_recorded' => false,
            'destination_rows' => $this->destinations($user, $filters),
            'assignments' => $this->assignments($user, $filters),
            'approvals' => $this->approvals($user, $filters),
            'performance' => $this->performance($user, $filters),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    public function destinations(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->get([
                'tbl_vehicle_bookings.destination',
                'tbl_vehicle_bookings.departure_time',
                'tbl_vehicle_bookings.passenger_count',
                'tbl_offices.office_name',
            ]);

        return $rows->groupBy(fn ($row) => (string) ($row->destination ?: 'Unspecified'))
            ->map(function ($group, $destination) {
                $offices = $group->countBy(fn ($row) => (string) ($row->office_name ?: 'Unassigned'))->sortDesc();
                $periods = $group->countBy(fn ($row) => $this->dayPeriod($row->departure_time))->sortDesc();
                $period = $periods->keys()->first();

                return [
                    'destination' => (string) $destination,
                    'trips' => $group->count(),
                    'departments' => $offices->take(3)->map(fn ($count, $name) => $name.' ('.$count.')')->implode(', '),
                    'top_period' => $period ? $period.' ('.$periods->first().')' : '—',
                    'passengers' => (int) $group->sum('passenger_count'),
                    'distance' => null,
                ];
            })
            ->sortByDesc('trips')
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    public function assignments(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->whereNotNull('tbl_vehicle_bookings.vehicle_id')
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_vehicle_bookings.office_id')
            ->leftJoin('tbl_vehicles', 'tbl_vehicles.vehicle_id', '=', 'tbl_vehicle_bookings.vehicle_id')
            ->leftJoin('tbl_drivers', 'tbl_drivers.driver_id', '=', 'tbl_vehicle_bookings.driver_id')
            ->orderByDesc('tbl_vehicle_bookings.vehicle_booking_id')
            ->limit(ReportExportSupport::LIMIT)
            ->get([
                'tbl_vehicle_bookings.vehicle_booking_id',
                'tbl_vehicle_bookings.destination',
                'tbl_vehicle_bookings.travel_date',
                'tbl_vehicle_bookings.departure_time',
                'tbl_vehicle_bookings.expected_return_date',
                'tbl_vehicle_bookings.expected_return_time',
                'tbl_vehicle_bookings.status',
                'tbl_offices.office_name',
                'tbl_vehicles.vehicle_name',
                'tbl_vehicles.plate_number',
                'tbl_drivers.driver_name',
            ]);

        $ids = $rows->pluck('vehicle_booking_id');
        $decisions = $ids->isEmpty()
            ? collect()
            : VehicleBookingApproval::query()
                ->whereIn('vehicle_booking_id', $ids)
                ->where('approval_stage', ApprovalStage::VEHICLE_ADMIN)
                ->where('action', 'approved')
                ->get()
                ->keyBy('vehicle_booking_id');

        return $rows->map(function ($row) use ($decisions) {
            $assigned = $decisions->get($row->vehicle_booking_id);

            return [
                'vehicle_booking_id' => (int) $row->vehicle_booking_id,
                'vehicle' => trim((string) $row->vehicle_name.($row->plate_number ? ' · '.$row->plate_number : '')),
                'driver' => $row->driver_name ?: 'Unassigned',
                'office' => $row->office_name ?: 'Unassigned',
                'destination' => $row->destination,
                'departure' => trim($this->dateString($row->travel_date).' '.$this->timeString($row->departure_time)),
                'return' => trim($this->dateString($row->expected_return_date).' '.$this->timeString($row->expected_return_time)),
                'assigned_at' => $assigned?->created_at?->format('M j, Y g:i A') ?: 'Not recorded',
                'status' => $row->status,
            ];
        })->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    public function approvals(User $user, array $filters): array
    {
        $bookings = $this->query->bookings($user, $filters)
            ->orderByDesc('tbl_vehicle_bookings.vehicle_booking_id')
            ->limit(ReportExportSupport::LIMIT)
            ->get([
                'tbl_vehicle_bookings.vehicle_booking_id',
                'tbl_vehicle_bookings.purpose',
                'tbl_vehicle_bookings.status',
                'tbl_vehicle_bookings.created_at',
            ]);

        if ($bookings->isEmpty()) {
            return [];
        }

        $decisions = VehicleBookingApproval::query()
            ->with('approver:user_id,first_name,last_name')
            ->whereIn('vehicle_booking_id', $bookings->pluck('vehicle_booking_id'))
            ->orderBy('created_at')
            ->get()
            ->groupBy('vehicle_booking_id');

        $labels = [
            ApprovalStage::OFFICE_HEAD => 'Unit Head',
            ApprovalStage::VEHICLE_ADMIN => 'Vehicle Admin',
            ApprovalStage::VEHICLE_APPROVAL => 'Budget Approvals',
            ApprovalStage::OIC_BUDGET => 'OIC, Accounting/Budgeting Office',
            ApprovalStage::SUPER_ADMIN => 'Super Admin',
        ];

        $rows = [];
        foreach ($bookings as $booking) {
            $items = $decisions->get($booking->vehicle_booking_id, collect());
            if ($items->isEmpty()) {
                $rows[] = [
                    'vehicle_booking_id' => (int) $booking->vehicle_booking_id,
                    'purpose' => $booking->purpose,
                    'stage' => '—',
                    'approver' => '—',
                    'decision' => '—',
                    'decided_at' => '—',
                    'rejection_reason' => '',
                    'processing_days' => null,
                    'status' => $booking->status,
                ];
                continue;
            }

            foreach ($items as $decision) {
                $latest = $items->sortByDesc(fn ($row) => $row->created_at)->first();
                $days = $booking->created_at && $latest?->created_at
                    ? max(0, (int) $booking->created_at->diffInDays($latest->created_at))
                    : null;
                $rows[] = [
                    'vehicle_booking_id' => (int) $booking->vehicle_booking_id,
                    'purpose' => $booking->purpose,
                    'stage' => $labels[$decision->approval_stage] ?? $decision->approval_stage,
                    'approver' => $decision->signer_name ?: ($decision->approver?->full_name ?: '—'),
                    'decision' => ucfirst((string) $decision->action),
                    'decided_at' => $decision->created_at?->format('M j, Y g:i A') ?: '—',
                    'rejection_reason' => $decision->action === 'rejected' ? (string) $decision->remarks : '',
                    'processing_days' => $days,
                    'status' => $booking->status,
                ];
            }
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function performance(User $user, array $filters): array
    {
        $base = $this->query->bookings($user, $filters);
        $scheduled = (clone $base)->where('tbl_vehicle_bookings.status', 'approved')->count();
        $destinations = $this->destinations($user, $filters);

        return [
            'completion_recorded' => false,
            'completed_trips' => 0,
            'scheduled_trips' => $scheduled,
            'distance_recorded' => false,
            'total_distance' => null,
            'average_distance' => null,
            'actual_times_recorded' => false,
            'destinations' => array_slice($destinations, 0, 8),
            'assignments' => $this->vehicleTripCounts($user, $filters)->sortByDesc('value')->take(8)->values()->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<int, string>
     */
    private function officeDestinations(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)->get([
            'tbl_vehicle_bookings.office_id',
            'tbl_vehicle_bookings.destination',
        ]);
        $grouped = [];
        foreach ($rows as $row) {
            $officeId = $row->office_id ? (int) $row->office_id : 0;
            $destination = (string) ($row->destination ?: 'Unspecified');
            $grouped[$officeId][$destination] = ($grouped[$officeId][$destination] ?? 0) + 1;
        }

        $labels = [];
        foreach ($grouped as $officeId => $counts) {
            arsort($counts);
            $labels[$officeId] = collect($counts)->take(3)->map(fn ($count, $name) => $name.' ('.$count.')')->implode(', ');
        }

        return $labels;
    }

    private function dayPeriod(mixed $time): string
    {
        $hour = (int) substr((string) $time, 0, 2);
        if ($hour < 12) {
            return 'Morning';
        }
        if ($hour < 17) {
            return 'Afternoon';
        }

        return 'Evening';
    }

    private function mapBookingRow(object $row): array
    {
        return [
            'vehicle_booking_id' => (int) $row->vehicle_booking_id,
            'requested_by' => $row->requested_by,
            'office' => $row->office_name,
            'destination' => $row->destination,
            'purpose' => $row->purpose,
            'vehicle' => $row->vehicle_name,
            'plate_number' => $row->plate_number,
            'driver' => $row->driver_name,
            'travel_date' => $this->dateString($row->travel_date),
            'departure_time' => $this->timeString($row->departure_time),
            'expected_return_date' => $this->dateString($row->expected_return_date),
            'expected_return_time' => $this->timeString($row->expected_return_time),
            'passenger_count' => (int) $row->passenger_count,
            'status' => $row->status,
            'approval_stage' => $row->approval_stage,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array{label: string, value: string}>
     */
    private function describeFilters(User $user, array $filters): array
    {
        $officeId = $this->query->authorizedOfficeId($user, $filters['office_id'] ?? null);
        $officeName = 'All offices';
        if ($officeId) {
            $officeName = Office::query()->where('office_id', $officeId)->value('office_name') ?: 'Office #'.$officeId;
        }

        $vehicleId = $filters['vehicle_id'] ?? null;
        $vehicleName = 'All vehicles';
        if ($vehicleId) {
            $vehicle = Vehicle::query()->where('vehicle_id', (int) $vehicleId)->first(['vehicle_name', 'plate_number']);
            $vehicleName = $vehicle
                ? trim($vehicle->vehicle_name.($vehicle->plate_number ? ' ('.$vehicle->plate_number.')' : ''))
                : 'Vehicle #'.$vehicleId;
        }

        $driverId = $filters['driver_id'] ?? null;
        $driverName = 'All drivers';
        if ($driverId) {
            $driverName = Driver::query()->where('driver_id', (int) $driverId)->value('driver_name') ?: 'Driver #'.$driverId;
        }

        $list = $filters['list'] ?? '';

        $reportNames = [
            'daily' => 'Daily report',
            'weekly' => 'Weekly report',
            'monthly' => 'Monthly report',
            '6m' => 'Last 6 months',
            '12m' => '1 year',
            'driver' => 'Driver report',
            'usage' => 'Vehicle usage report',
        ];

        return [
            ['label' => 'Report', 'value' => $reportNames[$filters['report'] ?? ''] ?? 'Vehicle report'],
            ['label' => 'Date range', 'value' => ReportExportSupport::dateRangeLabel($filters)],
            ['label' => 'Status', 'value' => !empty($filters['status']) ? ucfirst((string) $filters['status']) : 'All statuses'],
            ['label' => 'Office', 'value' => $officeName],
            ['label' => 'Vehicle', 'value' => $vehicleName],
            ['label' => 'Vehicle type', 'value' => !empty($filters['vehicle_type']) ? (string) $filters['vehicle_type'] : 'All types'],
            ['label' => 'Vehicle status', 'value' => !empty($filters['vehicle_status']) ? ucfirst((string) $filters['vehicle_status']) : 'All current statuses'],
            ['label' => 'Utilization', 'value' => !empty($filters['utilization_class']) ? (string) $filters['utilization_class'] : 'All utilization levels'],
            ['label' => 'Driver', 'value' => $driverName],
            ['label' => 'Destination', 'value' => trim((string) ($filters['destination'] ?? '')) !== '' ? (string) $filters['destination'] : 'All destinations'],
            ['label' => 'Search', 'value' => trim((string) ($filters['search'] ?? '')) !== '' ? (string) $filters['search'] : 'None'],
            ['label' => 'List', 'value' => $list === 'upcoming' ? 'Upcoming' : ($list === 'past' ? 'Past' : 'All records')],
            ['label' => 'Driver status', 'value' => !empty($filters['driver_status']) ? (string) $filters['driver_status'] : 'All driver statuses'],
            ['label' => 'Leave', 'value' => !empty($filters['leave_status']) ? (string) $filters['leave_status'] : 'All leave states'],
            ['label' => 'License status', 'value' => !empty($filters['license_status']) ? (string) $filters['license_status'] : 'All license states'],
            ['label' => 'License warning', 'value' => $this->licenseWindow($filters).' days'],
        ];
    }

    private function dateString(mixed $value): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('Y-m-d');
        }

        return $value !== null ? (string) $value : null;
    }

    private function timeString(mixed $value): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('H:i');
        }

        if (!is_string($value) || $value === '') {
            return $value !== null ? (string) $value : null;
        }

        return substr($value, 0, 5);
    }

    /**
     * @param  list<array{label: string, value: int}>  $series
     * @return array{title: string, series: list<array{label: string, value: int}>}
     */
    private function chart(string $title, array $series): array
    {
        return [
            'title' => $title,
            'series' => $series,
        ];
    }
}
