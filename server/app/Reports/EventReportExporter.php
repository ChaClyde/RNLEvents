<?php

namespace App\Reports;

use App\Models\User;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class EventReportExporter
{
    public function __construct(private readonly EventReportService $reports)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function pdf(User $user, array $filters): Response
    {
        $payload = $this->reports->exportPayload($user, $filters);
        $document = $filters['document'] ?? 'summary';
        $name = $document === 'summary' ? 'Event' : 'Event-'.ucfirst((string) $document);

        return ReportExportSupport::pdf(
            'reports.pdf.event',
            $payload,
            ReportExportSupport::filename($name, 'pdf')
        );
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function excel(User $user, array $filters): BinaryFileResponse
    {
        $payload = $this->reports->exportPayload($user, $filters);
        $document = $filters['document'] ?? 'summary';
        if ($document !== 'summary') {
            return ReportExportSupport::excel(
                $payload,
                $this->sheetsFor($document, $payload),
                ReportExportSupport::filename($document === 'summary' ? 'Event' : 'Event-'.ucfirst($document), 'xlsx')
            );
        }

        $bookingRows = array_map(fn (array $row) => [
            $row['event_booking_id'],
            $row['purpose'],
            $row['requested_by'],
            $row['office'],
            $row['venue'],
            $row['date_start'],
            $row['date_end'],
            trim(($row['time_start'] ?? '').' – '.($row['time_end'] ?? '')),
            ucfirst((string) $row['status']),
            $row['approval_stage'],
        ], $payload['bookings']);

        $venueRows = array_map(fn (array $row) => [$row['label'], $row['value']], $payload['venues_most']);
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

        return ReportExportSupport::excel($payload, [
            [
                'name' => 'Highlights',
                'headers' => ['Finding', 'Result'],
                'rows' => $highlightRows,
                'widths' => [42, 36],
            ],
            [
                'name' => 'Event Bookings',
                'headers' => ['ID', 'Purpose', 'Requested by', 'Office', 'Venue', 'Start date', 'End date', 'Time', 'Status', 'Approval stage'],
                'rows' => $bookingRows,
                'widths' => [10, 36, 22, 24, 22, 14, 14, 16, 14, 18],
            ],
            [
                'name' => 'Venue Utilization',
                'headers' => ['Venue', 'Bookings'],
                'rows' => $venueRows,
                'widths' => [36, 14],
            ],
            [
                'name' => 'Office-Based Reports',
                'headers' => ['Office', 'Total', 'Pending', 'Approved', 'Rejected', 'Cancelled'],
                'rows' => $officeRows,
                'widths' => [32, 12, 12, 12, 12, 12],
            ],
        ], ReportExportSupport::filename('Event', 'xlsx'));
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
                'headers' => ['Reference', 'Event', 'Requester', 'Department', 'Venue', 'Start', 'End', 'Time', 'Status', 'Stage'],
                'rows' => array_map(fn (array $row) => [
                    $row['event_booking_id'],
                    $row['purpose'],
                    $row['requested_by'],
                    $row['office'],
                    $row['venue'],
                    $row['date_start'],
                    $row['date_end'],
                    trim(($row['time_start'] ?? '').' – '.($row['time_end'] ?? '')),
                    ucfirst((string) $row['status']),
                    $row['approval_stage'],
                ], $payload['bookings']),
                'widths' => [12, 32, 22, 24, 22, 14, 14, 16, 14, 18],
            ]];
        }

        if ($document === 'department') {
            return [[
                'name' => 'Departments',
                'headers' => ['Department', 'Total', 'Approved', 'Pending', 'Rejected', 'Cancelled', 'Venues', 'Monthly activity'],
                'rows' => array_map(fn (array $row) => [
                    $row['office_name'],
                    $row['total'],
                    $row['approved'],
                    $row['pending'],
                    $row['rejected'],
                    $row['cancelled'],
                    $row['top_venues'] ?? '',
                    $row['monthly'] ?? '',
                ], $payload['offices']),
                'widths' => [28, 12, 12, 12, 12, 12, 36, 28],
            ]];
        }

        if ($document === 'venue') {
            return [[
                'name' => 'Venue Utilization',
                'headers' => ['Venue', 'Total', 'Approved', 'Cancelled', 'Booked days', 'Usual period', 'Utilization %'],
                'rows' => array_map(fn (array $row) => [
                    $row['venue'],
                    $row['total'],
                    $row['approved'],
                    $row['cancelled'],
                    $row['booked_days'],
                    $row['top_period'],
                    $row['utilization'],
                ], $payload['venue_details'] ?? []),
                'widths' => [28, 12, 12, 12, 14, 22, 16],
            ]];
        }

        if ($document === 'approval') {
            return [[
                'name' => 'Approvals',
                'headers' => ['Reference', 'Event', 'Requester', 'Office Head', 'Event Admin', 'Business Manager', 'VP-Finance', 'Super Admin', 'Rejection reasons', 'Processing days'],
                'rows' => array_map(fn (array $row) => [
                    $row['event_booking_id'],
                    $row['purpose'],
                    $row['requested_by'],
                    $row['office_head'],
                    $row['event_admin'],
                    $row['business_manager'],
                    $row['vp_finance'],
                    $row['super_admin'],
                    $row['rejection_reasons'],
                    $row['processing_days'],
                ], $payload['approvals'] ?? []),
                'widths' => [12, 28, 20, 22, 22, 22, 22, 22, 28, 16],
            ]];
        }

        $finance = $payload['finance'] ?? [];

        return [
            [
                'name' => 'Fee Totals',
                'headers' => ['Charge', 'Amount'],
                'rows' => [
                    ['Venue charges', $finance['venue_charges'] ?? '0.00'],
                    ['Equipment charges', $finance['equipment_charges'] ?? '0.00'],
                    ['Service charges', $finance['service_charges'] ?? '0.00'],
                    ['Overtime charges', $finance['overtime_charges'] ?? '0.00'],
                    ['Total booking fees', $finance['total_fees'] ?? '0.00'],
                ],
                'widths' => [28, 16],
            ],
            [
                'name' => 'Department Expenses',
                'headers' => ['Department', 'Recorded fees'],
                'rows' => array_map(fn (array $row) => [$row['office_name'], $row['total']], $finance['departments'] ?? []),
                'widths' => [32, 16],
            ],
            [
                'name' => 'Venue Revenue',
                'headers' => ['Venue', 'Recorded fees'],
                'rows' => array_map(fn (array $row) => [$row['venue'], $row['total']], $finance['venues'] ?? []),
                'widths' => [32, 16],
            ],
        ];
    }
}
