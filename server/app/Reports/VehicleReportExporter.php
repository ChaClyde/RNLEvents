<?php

namespace App\Reports;

use App\Models\User;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class VehicleReportExporter
{
    public function __construct(private readonly VehicleReportService $reports)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function pdf(User $user, array $filters): Response
    {
        if (str_starts_with((string) ($filters['document'] ?? ''), 'usage_')) {
            $payload = $this->reports->usageExportPayload($user, $filters);

            return ReportExportSupport::pdf(
                'reports.pdf.usage',
                $payload,
                $this->usageFilename((string) $payload['document'], 'pdf')
            );
        }

        if (str_starts_with((string) ($filters['document'] ?? ''), 'driver_')) {
            $payload = $this->reports->driverExportPayload($user, $filters);

            return ReportExportSupport::pdf(
                'reports.pdf.driver',
                $payload,
                $this->driverFilename((string) $payload['document'], 'pdf')
            );
        }

        $payload = $this->reports->exportPayload($user, $filters);
        $document = $filters['document'] ?? 'summary';
        $name = $document === 'summary' ? 'Vehicle' : 'Vehicle-'.ucfirst((string) $document);

        return ReportExportSupport::pdf(
            'reports.pdf.vehicle',
            $payload,
            ReportExportSupport::filename($name, 'pdf')
        );
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function excel(User $user, array $filters): BinaryFileResponse
    {
        if (str_starts_with((string) ($filters['document'] ?? ''), 'usage_')) {
            $payload = $this->reports->usageExportPayload($user, $filters);

            return ReportExportSupport::excel(
                $payload,
                $this->usageSheets((string) $payload['document'], $payload),
                $this->usageFilename((string) $payload['document'], 'xlsx')
            );
        }

        if (str_starts_with((string) ($filters['document'] ?? ''), 'driver_')) {
            $payload = $this->reports->driverExportPayload($user, $filters);

            return ReportExportSupport::excel(
                $payload,
                $this->driverSheets((string) $payload['document'], $payload),
                $this->driverFilename((string) $payload['document'], 'xlsx')
            );
        }

        $payload = $this->reports->exportPayload($user, $filters);
        $document = $filters['document'] ?? 'summary';
        if ($document !== 'summary') {
            return ReportExportSupport::excel(
                $payload,
                $this->sheetsFor($document, $payload),
                ReportExportSupport::filename('Vehicle-'.ucfirst($document), 'xlsx')
            );
        }
        $utilization = $payload['utilization'];
        $drivers = $payload['drivers'];

        $bookingRows = array_map(fn (array $row) => [
            $row['vehicle_booking_id'],
            $row['requested_by'],
            $row['office'],
            $row['destination'],
            $row['purpose'],
            $row['vehicle'],
            $row['plate_number'],
            $row['driver'],
            $row['travel_date'],
            $row['departure_time'],
            $row['expected_return_date'],
            $row['expected_return_time'],
            $row['passenger_count'],
            ucfirst((string) $row['status']),
            $row['approval_stage'],
        ], $payload['bookings']);

        $vehicleRows = array_map(fn (array $row) => [$row['label'], $row['value']], $utilization['trips_per_vehicle'] ?? []);
        $driverAssignmentRows = array_map(fn (array $row) => [$row['label'], $row['value']], $drivers['assignments'] ?? []);
        $leaveRows = array_map(fn (array $row) => [
            $row['driver_name'],
            $row['status'],
            $row['status_remarks'],
            $row['status_start_date'],
            $row['status_end_date'],
        ], $drivers['leave'] ?? []);
        $licenseRows = array_map(fn (array $row) => [
            $row['driver_name'],
            $row['license_expiry'],
            !empty($row['expired']) ? 'Expired' : 'Expiring',
        ], $drivers['licenses'] ?? []);
        $officeRows = array_map(fn (array $row) => [
            $row['office_name'],
            $row['total'],
            $row['pending'],
            $row['approved'],
            $row['rejected'],
            $row['cancelled'],
        ], $payload['offices']);

        $highlightRows = array_map(
            fn (array $row) => [$row['label'], $row['value']],
            $payload['highlights'] ?? []
        );

        $sheets = [
            [
                'name' => 'Highlights',
                'headers' => ['Finding', 'Result'],
                'rows' => $highlightRows,
                'widths' => [42, 36],
            ],
            [
                'name' => 'Vehicle Bookings',
                'headers' => [
                    'ID', 'Requested by', 'Office', 'Destination', 'Purpose', 'Vehicle', 'Plate', 'Driver',
                    'Travel date', 'Departure', 'Return date', 'Return time', 'Passengers', 'Status', 'Approval stage',
                ],
                'rows' => $bookingRows,
                'widths' => [10, 20, 22, 20, 28, 18, 12, 18, 14, 12, 14, 12, 12, 12, 16],
            ],
            [
                'name' => 'Vehicle Utilization',
                'headers' => ['Vehicle', 'Trips'],
                'rows' => $vehicleRows,
                'widths' => [36, 12],
            ],
            [
                'name' => 'Driver Reports',
                'headers' => ['Driver', 'Assigned trips'],
                'rows' => $driverAssignmentRows,
                'widths' => [32, 16],
            ],
            [
                'name' => 'Office-Based Reports',
                'headers' => ['Office', 'Total', 'Pending', 'Approved', 'Rejected', 'Cancelled'],
                'rows' => $officeRows,
                'widths' => [32, 12, 12, 12, 12, 12],
            ],
        ];

        if (!empty($drivers['can_view_drivers'])) {
            $sheets[] = [
                'name' => 'Driver Leave',
                'headers' => ['Driver', 'Status', 'Remarks', 'Start date', 'End date'],
                'rows' => $leaveRows,
                'widths' => [28, 16, 28, 14, 14],
            ];
            $sheets[] = [
                'name' => 'License Alerts',
                'headers' => ['Driver', 'License expiry', 'State'],
                'rows' => $licenseRows,
                'widths' => [28, 16, 14],
            ];
        }

        return ReportExportSupport::excel(
            $payload,
            $sheets,
            ReportExportSupport::filename('Vehicle', 'xlsx')
        );
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return list<array<string, mixed>>
     */
    private function sheetsFor(string $document, array $payload): array
    {
        if ($document === 'history') {
            return [[
                'name' => 'Booking History',
                'headers' => ['Reference', 'Requester', 'Department', 'Destination', 'Purpose', 'Departure', 'Return', 'Departure time', 'Return time', 'Passengers', 'Status'],
                'rows' => array_map(fn (array $row) => [
                    $row['vehicle_booking_id'], $row['requested_by'], $row['office'], $row['destination'], $row['purpose'],
                    $row['travel_date'], $row['expected_return_date'], $row['departure_time'], $row['expected_return_time'],
                    $row['passenger_count'], ucfirst((string) $row['status']),
                ], $payload['bookings']),
                'widths' => [12, 22, 22, 22, 28, 14, 14, 14, 14, 12, 14],
            ]];
        }

        if ($document === 'department') {
            return [[
                'name' => 'Departments',
                'headers' => ['Department', 'Total', 'Approved', 'Pending', 'Rejected', 'Cancelled', 'Passengers', 'Destinations'],
                'rows' => array_map(fn (array $row) => [
                    $row['office_name'], $row['total'], $row['approved'], $row['pending'], $row['rejected'], $row['cancelled'],
                    $row['passengers'] ?? 0, $row['top_destinations'] ?? '',
                ], $payload['offices']),
                'widths' => [28, 12, 12, 12, 12, 12, 14, 36],
            ]];
        }

        if ($document === 'destination') {
            return [[
                'name' => 'Destinations',
                'headers' => ['Destination', 'Trips', 'Departments', 'Travel period', 'Passengers', 'Distance'],
                'rows' => array_map(fn (array $row) => [
                    $row['destination'], $row['trips'], $row['departments'], $row['top_period'], $row['passengers'], 'Not recorded',
                ], $payload['destinations'] ?? []),
                'widths' => [28, 12, 36, 22, 14, 16],
            ]];
        }

        if ($document === 'assignment') {
            return [[
                'name' => 'Assignments',
                'headers' => ['Vehicle', 'Booking', 'Driver', 'Department', 'Destination', 'Departure', 'Return', 'Assignment date', 'Status'],
                'rows' => array_map(fn (array $row) => [
                    $row['vehicle'], $row['vehicle_booking_id'], $row['driver'], $row['office'], $row['destination'],
                    $row['departure'], $row['return'], $row['assigned_at'], ucfirst((string) $row['status']),
                ], $payload['assignments'] ?? []),
                'widths' => [24, 12, 20, 22, 22, 22, 22, 22, 14],
            ]];
        }

        if ($document === 'approval') {
            return [[
                'name' => 'Approvals',
                'headers' => ['Booking', 'Purpose', 'Stage', 'Approver', 'Decision', 'Date', 'Rejection reason', 'Processing days', 'Status'],
                'rows' => array_map(fn (array $row) => [
                    $row['vehicle_booking_id'], $row['purpose'], $row['stage'], $row['approver'], $row['decision'],
                    $row['decided_at'], $row['rejection_reason'], $row['processing_days'], ucfirst((string) $row['status']),
                ], $payload['approvals'] ?? []),
                'widths' => [12, 28, 22, 22, 14, 22, 28, 16, 14],
            ]];
        }

        $performance = $payload['performance'] ?? [];

        return [[
            'name' => 'Trip Performance',
            'headers' => ['Measure', 'Result'],
            'rows' => [
                ['Completed trips', 'Not recorded'],
                ['Scheduled approved trips', $performance['scheduled_trips'] ?? 0],
                ['Total distance', 'Not recorded'],
                ['Average distance', 'Not recorded'],
                ['Actual departure and return', 'Not recorded'],
            ],
            'widths' => [36, 24],
        ]];
    }

    private function driverFilename(string $document, string $extension): string
    {
        $names = [
            'driver_summary' => 'Driver',
            'driver_information' => 'Driver-Information',
            'driver_assignment' => 'Driver-Assignment',
            'driver_workload' => 'Driver-Workload',
            'driver_leave' => 'Driver-Leave',
            'driver_license' => 'Driver-License',
            'driver_availability' => 'Driver-Availability',
        ];

        return ReportExportSupport::filename($names[$document] ?? 'Driver', $extension);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return list<array<string, mixed>>
     */
    private function driverSheets(string $document, array $payload): array
    {
        $authorized = !empty($payload['can_view_drivers']);
        $profiles = array_map(function (array $row) use ($authorized) {
            $line = [
                $row['driver_id'],
                $row['driver_name'],
                $row['license_expiry'] ?: 'Not recorded',
                $row['account_status'],
                $row['availability'],
            ];
            if ($authorized) {
                array_splice($line, 2, 0, [$row['contact_number'] ?: '—', $row['email'] ?: '—']);
            }

            return $line;
        }, $payload['profiles'] ?? []);

        $profileHeaders = $authorized
            ? ['Driver ID', 'Name', 'Contact', 'Email', 'License expiration', 'Account', 'Availability']
            : ['Driver ID', 'Name', 'License expiration', 'Account', 'Availability'];

        $assignments = array_map(fn (array $row) => [
            $row['driver_name'], $row['vehicle'], $row['plate_number'] ?: '—', $row['vehicle_booking_id'],
            $row['office'], $row['destination'], $row['purpose'], $row['travel_date'], $row['expected_return_date'],
            $row['assigned_at'], ucfirst((string) $row['status']),
        ], $payload['assignment_history'] ?? []);

        $workload = array_map(fn (array $row) => [
            $row['driver_name'], $row['total'], $row['monthly'], $row['weekly'], $row['driving_days'],
            'Not recorded', $row['recent_assignment'], $row['average_per_month'],
        ], $payload['workload'] ?? []);

        $leave = array_map(fn (array $row) => [
            $row['driver_name'], $row['leave_type'], $row['status_start_date'] ?: '—', $row['status_end_date'] ?: '—',
            $row['leave_days'] ?? '—', $row['status'], 'Not recorded', 'Not recorded',
        ], array_values(array_filter($payload['leave'] ?? [], fn (array $row) => in_array($row['status'], ['On Leave', 'Sick Leave'], true))));

        $licenses = array_map(fn (array $row) => [
            $row['driver_name'], $row['license_expiry'] ?: 'Not recorded', $row['days_remaining'] ?? '—', $row['category'],
        ], $payload['license_rows'] ?? $payload['licenses'] ?? []);

        $information = [[
            'name' => 'Driver Information',
            'headers' => $profileHeaders,
            'rows' => $profiles,
            'widths' => [12, 24, 18, 24, 18, 14, 16],
        ]];
        $assignmentSheet = [[
            'name' => 'Assignment History',
            'headers' => ['Driver', 'Vehicle', 'Plate', 'Booking', 'Department', 'Destination', 'Purpose', 'Departure', 'Return', 'Assigned', 'Status'],
            'rows' => $assignments,
            'widths' => [20, 18, 12, 12, 20, 18, 24, 14, 14, 20, 12],
        ]];
        $workloadSheet = [[
            'name' => 'Workload',
            'headers' => ['Driver', 'Total', 'This month', 'This week', 'Driving days', 'Completed trips', 'Most recent', 'Average per month'],
            'rows' => $workload,
            'widths' => [24, 12, 14, 12, 14, 16, 16, 18],
        ]];
        $leaveSheet = [[
            'name' => 'Leave',
            'headers' => ['Driver', 'Leave type', 'Start', 'End', 'Days', 'Status', 'Filed', 'Approval'],
            'rows' => $leave,
            'widths' => [24, 16, 14, 14, 10, 16, 16, 16],
        ]];
        $licenseSheet = [[
            'name' => 'Licenses',
            'headers' => ['Driver', 'Expiration', 'Days remaining', 'Category'],
            'rows' => $licenses,
            'widths' => [24, 16, 16, 22],
        ]];

        return match ($document) {
            'driver_information' => $information,
            'driver_assignment' => $assignmentSheet,
            'driver_workload' => $workloadSheet,
            'driver_leave' => $leaveSheet,
            'driver_license' => $licenseSheet,
            'driver_availability' => $information,
            default => array_merge($information, $workloadSheet, $assignmentSheet),
        };
    }

    private function usageFilename(string $document, string $extension): string
    {
        $names = [
            'usage_summary' => 'Vehicle-Usage',
            'usage_utilization' => 'Vehicle-Utilization',
            'usage_most' => 'Vehicle-Most-Used',
            'usage_least' => 'Vehicle-Least-Used',
            'usage_availability' => 'Vehicle-Availability',
            'usage_department' => 'Vehicle-Department-Usage',
            'usage_demand' => 'Vehicle-Demand',
            'usage_history' => 'Vehicle-Usage-History',
        ];

        return ReportExportSupport::filename($names[$document] ?? 'Vehicle-Usage', $extension);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return list<array<string, mixed>>
     */
    private function usageSheets(string $document, array $payload): array
    {
        $vehicles = array_map(fn (array $row) => [
            $row['vehicle_name'], $row['plate_number'] ?: '—', $row['vehicle_type'], $row['assignments'],
            $row['scheduled_days'], $row['scheduled_hours'] ?? 'Not recorded',
            $row['utilization_rate'] === null ? '—' : $row['utilization_rate'].'%',
            $row['classification'], $row['availability'],
        ], $payload['vehicles'] ?? []);
        $vehicleSheet = [[
            'name' => 'Utilization',
            'headers' => ['Vehicle', 'Plate', 'Type', 'Assignments', 'Booked days', 'Scheduled hours', 'Utilization', 'Classification', 'Current status'],
            'rows' => $vehicles,
            'widths' => [22, 14, 16, 14, 14, 16, 14, 20, 16],
        ]];
        $least = array_map(fn (array $row) => [
            $row['vehicle_name'], $row['plate_number'] ?: '—', $row['vehicle_type'], $row['assignments'],
            $row['last_assignment'], $row['days_without_assignment'] ?? 'No assignment on record',
            $row['utilization_rate'] === null ? '—' : $row['utilization_rate'].'%', $row['availability'],
        ], $payload['least_used'] ?? []);
        $availability = array_map(fn (array $row) => [
            $row['vehicle_name'], $row['plate_number'] ?: '—', $row['availability'], $row['approved'],
            'Not recorded', $row['maintenance'], $row['upcoming'], $row['open_days'] ?? '—',
        ], $payload['vehicles'] ?? []);
        $departments = array_map(fn (array $row) => [
            $row['office_name'], $row['requests'], $row['approved'], $row['assignments'], $row['vehicles'], $row['destinations'], $row['monthly'],
        ], $payload['departments'] ?? []);
        $demand = $payload['demand'] ?? [];
        $demandRows = array_merge(
            array_map(fn (array $row) => ['Weekday', $row['label'], $row['value']], $demand['weekdays'] ?? []),
            array_map(fn (array $row) => ['Month', $row['label'], $row['value']], $demand['months'] ?? []),
            array_map(fn (array $row) => ['Departure', $row['label'], $row['value']], $demand['departures'] ?? []),
            array_map(fn (array $row) => ['Return', $row['label'], $row['value']], $demand['returns'] ?? []),
            [['Overlapping requests', '', $demand['overlapping_requests'] ?? 0]],
            [['Days with overlapping requests', '', $demand['overlap_days'] ?? 0]],
        );
        $history = array_map(fn (array $row) => [
            $row['vehicle'], $row['vehicle_booking_id'], $row['requested_by'], $row['driver'], $row['destination'],
            $row['travel_date'], $row['expected_return_date'], ucfirst((string) $row['status']),
            $row['scheduled_hours'] ?? 'Not recorded',
        ], $payload['history'] ?? []);

        return match ($document) {
            'usage_most' => $vehicleSheet,
            'usage_least' => [[
                'name' => 'Least Used',
                'headers' => ['Vehicle', 'Plate', 'Type', 'Assignments', 'Last assignment', 'Days without assignment', 'Utilization', 'Current status'],
                'rows' => $least,
                'widths' => [22, 14, 16, 14, 18, 24, 14, 16],
            ]],
            'usage_availability' => [[
                'name' => 'Availability',
                'headers' => ['Vehicle', 'Plate', 'Current status', 'Approved assignments', 'Unavailable days', 'Maintenance', 'Upcoming', 'Open days'],
                'rows' => $availability,
                'widths' => [22, 14, 16, 18, 18, 28, 12, 12],
            ]],
            'usage_department' => [[
                'name' => 'Departments',
                'headers' => ['Department', 'Requests', 'Approved', 'Assignments', 'Vehicles', 'Destinations', 'Monthly'],
                'rows' => $departments,
                'widths' => [24, 12, 12, 14, 28, 28, 24],
            ]],
            'usage_demand' => [[
                'name' => 'Demand',
                'headers' => ['Group', 'Label', 'Count'],
                'rows' => $demandRows,
                'widths' => [28, 24, 12],
            ]],
            'usage_history' => [[
                'name' => 'Usage History',
                'headers' => ['Vehicle', 'Booking', 'Requester', 'Driver', 'Destination', 'Departure', 'Return', 'Status', 'Scheduled hours'],
                'rows' => $history,
                'widths' => [24, 12, 20, 18, 20, 14, 14, 14, 16],
            ]],
            default => $vehicleSheet,
        };
    }
}
