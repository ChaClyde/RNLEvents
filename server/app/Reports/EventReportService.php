<?php

namespace App\Reports;

use App\Models\EventBookingApproval;
use App\Models\EventBookingFeeLine;
use App\Models\EventBookingFeeSnapshot;
use App\Models\EventBookingSchedule;
use App\Models\Office;
use App\Models\User;
use App\Models\Venue;
use App\Permissions\ApprovalStage;
use App\Permissions\Permission;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class EventReportService
{
    public function __construct(private readonly EventReportQuery $query)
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
        $completed = (clone $base)
            ->where('tbl_event_bookings.status', 'approved')
            ->whereDate('tbl_event_bookings.date_end', '<', $today)
            ->count();
        $upcoming = (clone $base)
            ->where('tbl_event_bookings.status', 'approved')
            ->whereDate('tbl_event_bookings.date_end', '>=', $today)
            ->count();

        return [
            'cards' => [
                ['key' => 'total', 'label' => 'Total Event Bookings', 'value' => array_sum($counts)],
                ['key' => 'approved', 'label' => 'Approved Events', 'value' => $counts['approved'] ?? 0],
                ['key' => 'pending', 'label' => 'Pending Events', 'value' => $counts['pending'] ?? 0],
                ['key' => 'rejected', 'label' => 'Rejected Events', 'value' => $counts['rejected'] ?? 0],
                ['key' => 'cancelled', 'label' => 'Cancelled Events', 'value' => $counts['cancelled'] ?? 0],
                ['key' => 'upcoming', 'label' => 'Upcoming Events', 'value' => $upcoming],
                ['key' => 'completed', 'label' => 'Completed Events', 'value' => $completed],
            ],
            'limited' => $user->isLimited(Permission::REPORTS_VIEW_EVENT)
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

        return [
            'daily' => $this->chart('Daily Event Booking Trends', $this->trendSeries($base, 'day')),
            'weekly' => $this->chart('Weekly Event Booking Trends', $this->trendSeries($base, 'week')),
            'monthly' => $this->chart('Monthly Event Booking Trends', $this->trendSeries($base, 'month')),
            'yearly' => $this->chart('Yearly Event Booking Trends', $this->trendSeries($base, 'year')),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function venues(User $user, array $filters): array
    {
        $rows = $this->venueCounts($user, $filters);
        $ranked = $rows->sortByDesc('value')->values();
        $least = $rows->sortBy('value')->values();

        $departmentUse = $this->venueUseByDepartment($user, $filters);

        return [
            'most_frequent' => $ranked->take(8)->values()->all(),
            'least_utilized' => $least->take(8)->values()->all(),
            'ranked' => $ranked->values()->all(),
            'frequency' => $this->chart('Venue Booking Frequency', $ranked->take(12)->values()->all()),
            'distribution' => $this->chart('Venue Reservation Distribution', $ranked->take(12)->values()->all()),
            'department_use' => $departmentUse,
            'details' => $this->venueDetails($user, $filters, $ranked->all()),
        ];
    }

    /**
     * Which department booked each venue the most, plus a chart of venue use by department.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function venueUseByDepartment(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_event_bookings.office_id')
            ->leftJoin('tbl_venues', 'tbl_venues.venue_id', '=', 'tbl_event_bookings.venue_id')
            ->selectRaw("
                COALESCE(tbl_offices.office_name, 'Unassigned') as office_name,
                COALESCE(tbl_venues.venue, 'Unassigned') as venue,
                COUNT(*) as total
            ")
            ->groupByRaw("COALESCE(tbl_offices.office_name, 'Unassigned'), COALESCE(tbl_venues.venue, 'Unassigned')")
            ->get();

        $leaders = $rows->groupBy('venue')->map(function ($group) {
            $top = $group->sortByDesc(fn ($row) => (int) $row->total)->first();

            return [
                'venue' => (string) $top->venue,
                'office_name' => (string) $top->office_name,
                'bookings' => (int) $top->total,
            ];
        })->sortByDesc('bookings')->values();

        $departments = $rows->groupBy('office_name')->map(function ($group, $name) {
            return [
                'label' => (string) $name,
                'value' => (int) $group->sum(fn ($row) => (int) $row->total),
            ];
        })->sortByDesc('value')->values();

        return [
            'top_department' => $departments->first(),
            'leaders' => $leaders->all(),
            'chart' => $this->chart(
                'Venue use by department',
                $departments->take(12)->all()
            ),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    public function offices(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_event_bookings.office_id')
            ->selectRaw("
                tbl_event_bookings.office_id as office_id,
                COALESCE(tbl_offices.office_name, 'Unassigned') as office_name,
                COUNT(*) as total,
                SUM(CASE WHEN tbl_event_bookings.status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN tbl_event_bookings.status = 'approved' THEN 1 ELSE 0 END) as approved,
                SUM(CASE WHEN tbl_event_bookings.status = 'rejected' THEN 1 ELSE 0 END) as rejected,
                SUM(CASE WHEN tbl_event_bookings.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
            ")
            ->groupBy('tbl_event_bookings.office_id', 'tbl_offices.office_name')
            ->orderByRaw('total DESC')
            ->orderBy('office_name')
            ->get();

        $activity = $this->officeActivity($user, $filters);

        return $rows->map(function ($row) use ($activity) {
            $officeId = $row->office_id ? (int) $row->office_id : null;
            $extra = $activity[$officeId ?? 0] ?? ['top_venues' => '', 'monthly' => ''];

            return [
                'office_id' => $officeId,
                'office_name' => (string) $row->office_name,
                'total' => (int) $row->total,
                'pending' => (int) $row->pending,
                'approved' => (int) $row->approved,
                'rejected' => (int) $row->rejected,
                'cancelled' => (int) $row->cancelled,
                'top_venues' => $extra['top_venues'],
                'monthly' => $extra['monthly'],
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
            ->leftJoin('tbl_venues', 'tbl_venues.venue_id', '=', 'tbl_event_bookings.venue_id')
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_event_bookings.office_id')
            ->select([
                'tbl_event_bookings.event_booking_id',
                'tbl_event_bookings.purpose',
                'tbl_event_bookings.requested_by',
                'tbl_event_bookings.status',
                'tbl_event_bookings.approval_stage',
                'tbl_event_bookings.date_start',
                'tbl_event_bookings.date_end',
                'tbl_event_bookings.time_start',
                'tbl_event_bookings.time_end',
                'tbl_event_bookings.office_id',
                'tbl_event_bookings.venue_id',
                'tbl_offices.office_name',
                'tbl_venues.venue',
            ])
            ->orderBy($sort, $direction)
            ->orderBy('tbl_event_bookings.event_booking_id', 'desc')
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
        $venues = $this->venues($user, $filters);
        $offices = $this->offices($user, $filters);
        $rows = $this->allBookingRows($user, $filters);

        $titles = [
            'daily' => ['Daily Event Report', 'Daily summary of event bookings'],
            'weekly' => ['Weekly Event Report', 'Weekly summary of event bookings'],
            'monthly' => ['Monthly Event Report', 'Monthly summary of event bookings'],
            '6m' => ['6-Month Event Report', 'Event bookings from the last 6 months'],
            'yearly' => ['Yearly Event Report', 'Event bookings for the selected year'],
            '12m' => ['Yearly Event Report', 'Event bookings from the last year'],
        ];
        $selected = $titles[$filters['report'] ?? ''] ?? ['FilSched Event Report', 'Event Reports'];
        $topOffice = $offices[0] ?? null;
        $topVenue = $venues['most_frequent'][0] ?? null;
        $topDepartment = $venues['department_use']['top_department'] ?? null;

        return [
            'module' => 'events',
            'title' => $selected[0],
            'organization' => 'Filamer Christian University Inc.',
            'report_type' => $selected[1],
            'highlights' => [
                [
                    'label' => 'Department with the most events',
                    'value' => $topOffice
                        ? $topOffice['office_name'].' ('.$topOffice['total'].')'
                        : 'None in this period',
                ],
                [
                    'label' => 'Most frequently used venue',
                    'value' => $topVenue
                        ? $topVenue['label'].' ('.$topVenue['value'].')'
                        : 'None in this period',
                ],
                [
                    'label' => 'Department that used venues the most',
                    'value' => $topDepartment
                        ? $topDepartment['label'].' ('.$topDepartment['value'].')'
                        : 'None in this period',
                ],
            ],
            'generated_at' => now()->format('Y-m-d H:i'),
            'date_range' => ReportExportSupport::dateRangeLabel($filters),
            'filters' => $this->describeFilters($user, $filters),
            'cards' => $summary['cards'],
            'venues_most' => $venues['most_frequent'],
            'venues_least' => $venues['least_utilized'],
            'venue_details' => $venues['details'] ?? [],
            'offices' => $offices,
            'document' => $filters['document'] ?? 'summary',
            'bookings' => $rows['data'],
            'total_matching' => $rows['total'],
            'exported_count' => count($rows['data']),
            'truncated' => $rows['truncated'],
            'export_limit' => ReportExportSupport::LIMIT,
            'finance' => ($filters['document'] ?? '') === 'financial' ? $this->finance($user, $filters) : null,
            'approvals' => ($filters['document'] ?? '') === 'approval' ? $this->approvals($user, $filters) : null,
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
            ->leftJoin('tbl_venues', 'tbl_venues.venue_id', '=', 'tbl_event_bookings.venue_id')
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_event_bookings.office_id')
            ->select([
                'tbl_event_bookings.event_booking_id',
                'tbl_event_bookings.purpose',
                'tbl_event_bookings.requested_by',
                'tbl_event_bookings.status',
                'tbl_event_bookings.approval_stage',
                'tbl_event_bookings.date_start',
                'tbl_event_bookings.date_end',
                'tbl_event_bookings.time_start',
                'tbl_event_bookings.time_end',
                'tbl_event_bookings.office_id',
                'tbl_event_bookings.venue_id',
                'tbl_offices.office_name',
                'tbl_venues.venue',
            ])
            ->orderBy($sort, $direction)
            ->orderBy('tbl_event_bookings.event_booking_id', 'desc')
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
            ->selectRaw('tbl_event_bookings.status as status, COUNT(*) as aggregate')
            ->groupBy('tbl_event_bookings.status')
            ->pluck('aggregate', 'status')
            ->map(fn ($count) => (int) $count)
            ->all();
    }

    /**
     * @return list<array{label: string, value: int}>
     */
    private function trendSeries(Builder $query, string $granularity): array
    {
        $sql = $this->bucketSql('tbl_event_bookings.date_start', $granularity);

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
    private function venueCounts(User $user, array $filters)
    {
        $bookingCounts = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_venues', 'tbl_venues.venue_id', '=', 'tbl_event_bookings.venue_id')
            ->selectRaw("COALESCE(tbl_venues.venue, 'Unassigned') as label, COUNT(*) as aggregate")
            ->groupBy(DB::raw("COALESCE(tbl_venues.venue, 'Unassigned')"))
            ->pluck('aggregate', 'label')
            ->map(fn ($count) => (int) $count);

        if ($user->allows(Permission::VENUES_VIEW) && $this->query->canFilterOffices($user)) {
            Venue::query()
                ->where('is_deleted', false)
                ->orderBy('venue')
                ->get(['venue'])
                ->each(function (Venue $venue) use ($bookingCounts) {
                    if (!$bookingCounts->has($venue->venue)) {
                        $bookingCounts[$venue->venue] = 0;
                    }
                });
        }

        return $bookingCounts->map(fn ($value, $label) => [
            'label' => (string) $label,
            'value' => (int) $value,
        ])->values();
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

        $venues = [];
        if ($user->allows(Permission::VENUES_VIEW)) {
            $venues = Venue::query()
                ->where('is_deleted', false)
                ->orderBy('venue')
                ->get(['venue_id', 'venue'])
                ->map(fn (Venue $venue) => [
                    'venue_id' => $venue->venue_id,
                    'venue' => $venue->venue,
                ])
                ->all();
        }

        return [
            'can_filter_offices' => $canFilterOffices,
            'can_filter_venues' => $user->allows(Permission::VENUES_VIEW),
            'locked_office_id' => $canFilterOffices ? null : $user->office_id,
            'offices' => $offices,
            'venues' => $venues,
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
    private function mapBookingRow(object $row): array
    {
        return [
            'event_booking_id' => (int) $row->event_booking_id,
            'purpose' => $row->purpose,
            'requested_by' => $row->requested_by,
            'office' => $row->office_name,
            'venue' => $row->venue,
            'date_start' => $this->dateString($row->date_start),
            'date_end' => $this->dateString($row->date_end),
            'time_start' => $row->time_start ? substr((string) $row->time_start, 0, 5) : null,
            'time_end' => $row->time_end ? substr((string) $row->time_end, 0, 5) : null,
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

        $venueId = $filters['venue_id'] ?? null;
        $venueName = 'All venues';
        if ($venueId) {
            $venueName = Venue::query()->where('venue_id', (int) $venueId)->value('venue') ?: 'Venue #'.$venueId;
        }

        $list = $filters['list'] ?? '';

        $reportNames = [
            'daily' => 'Daily report',
            'weekly' => 'Weekly report',
            'monthly' => 'Monthly report',
            'yearly' => 'Yearly report',
            '6m' => 'Last 6 months',
            '12m' => '1 year',
        ];

        return [
            ['label' => 'Report', 'value' => $reportNames[$filters['report'] ?? ''] ?? 'Event report'],
            ['label' => 'Date range', 'value' => ReportExportSupport::dateRangeLabel($filters)],
            ['label' => 'Status', 'value' => !empty($filters['status']) ? ucfirst((string) $filters['status']) : 'All statuses'],
            ['label' => 'Approval stage', 'value' => !empty($filters['approval_stage']) ? str_replace('_', ' ', (string) $filters['approval_stage']) : 'All stages'],
            ['label' => 'Requester', 'value' => trim((string) ($filters['requester'] ?? '')) !== '' ? (string) $filters['requester'] : 'All requesters'],
            ['label' => 'Office', 'value' => $officeName],
            ['label' => 'Venue', 'value' => $venueName],
            ['label' => 'Search', 'value' => trim((string) ($filters['search'] ?? '')) !== '' ? (string) $filters['search'] : 'None'],
            ['label' => 'List', 'value' => $list === 'upcoming' ? 'Upcoming' : ($list === 'past' ? 'Past' : 'All records')],
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function analytics(User $user, array $filters): array
    {
        $base = $this->query->bookings($user, $filters);
        $counts = $this->statusCounts($base);
        $status = [];
        foreach (['approved' => 'Approved', 'pending' => 'Pending', 'rejected' => 'Rejected', 'cancelled' => 'Cancelled'] as $key => $label) {
            $status[] = ['label' => $label, 'value' => $counts[$key] ?? 0];
        }

        $offices = collect($this->offices($user, $filters))->map(fn (array $row) => [
            'label' => $row['office_name'],
            'value' => $row['total'],
        ])->take(12)->values()->all();

        $venues = collect($this->venueCounts($user, $filters))
            ->sortByDesc('value')
            ->take(12)
            ->values()
            ->all();

        return [
            'status' => $this->chart('Event Status Distribution', $status),
            'monthly' => $this->chart('Monthly Event Trends', $this->trendSeries($base, 'month')),
            'departments' => $this->chart('Events by Department', $offices),
            'venues' => $this->chart('Events by Venue', $venues),
            'weekday' => $this->chart('Weekly Event Activity', $this->weekdaySeries($base)),
            'approval_approved' => $this->chart('Approvals over time', $this->approvalSeries($user, $filters, 'approved')),
            'approval_rejected' => $this->chart('Rejections over time', $this->approvalSeries($user, $filters, 'rejected')),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function finance(User $user, array $filters): array
    {
        $ids = $this->matchingIds($user, $filters);
        if ($ids === []) {
            return $this->emptyFinance();
        }

        $snapshots = EventBookingFeeSnapshot::query()
            ->whereIn('event_booking_id', $ids)
            ->get();

        if ($snapshots->isEmpty()) {
            return $this->emptyFinance();
        }

        $lines = EventBookingFeeLine::query()
            ->whereIn('event_booking_fee_snapshot_id', $snapshots->pluck('event_booking_fee_snapshot_id'))
            ->get(['event_booking_fee_snapshot_id', 'line_type', 'line_amount']);

        $bySnapshot = $lines->groupBy('event_booking_fee_snapshot_id');
        $sumType = function (string $type) use ($lines): float {
            return (float) $lines->where('line_type', $type)->sum(fn ($line) => (float) $line->line_amount);
        };

        $bookings = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_offices', 'tbl_offices.office_id', '=', 'tbl_event_bookings.office_id')
            ->leftJoin('tbl_venues', 'tbl_venues.venue_id', '=', 'tbl_event_bookings.venue_id')
            ->whereIn('tbl_event_bookings.event_booking_id', $ids)
            ->get([
                'tbl_event_bookings.event_booking_id',
                'tbl_event_bookings.purpose',
                'tbl_offices.office_name',
                'tbl_venues.venue',
            ]);

        $snapshotByBooking = $snapshots->keyBy('event_booking_id');
        $bookingRows = [];
        $departments = [];
        $venues = [];

        foreach ($bookings as $booking) {
            $snapshot = $snapshotByBooking->get($booking->event_booking_id);
            if ($snapshot === null) {
                continue;
            }

            $snapshotLines = $bySnapshot->get($snapshot->event_booking_fee_snapshot_id, collect());
            $equipment = (float) $snapshotLines->where('line_type', 'equipment')->sum(fn ($line) => (float) $line->line_amount);
            $service = (float) $snapshotLines->where('line_type', 'service')->sum(fn ($line) => (float) $line->line_amount);
            $total = (float) $snapshot->total_amount;
            $office = (string) ($booking->office_name ?: 'Unassigned');
            $venue = (string) ($booking->venue ?: 'Unassigned');

            $bookingRows[] = [
                'event_booking_id' => (int) $booking->event_booking_id,
                'purpose' => $booking->purpose,
                'office' => $office,
                'venue' => $venue,
                'venue_charges' => $this->money($snapshot->venue_amount),
                'equipment_charges' => $this->money($equipment),
                'service_charges' => $this->money($service),
                'overtime_charges' => $this->money($snapshot->overtime_amount),
                'total' => $this->money($total),
            ];

            $departments[$office] = ($departments[$office] ?? 0) + $total;
            $venues[$venue] = ($venues[$venue] ?? 0) + $total;
        }

        return [
            'venue_charges' => $this->money($snapshots->sum(fn ($row) => (float) $row->venue_amount)),
            'equipment_charges' => $this->money($sumType('equipment')),
            'service_charges' => $this->money($sumType('service')),
            'overtime_charges' => $this->money($snapshots->sum(fn ($row) => (float) $row->overtime_amount)),
            'total_fees' => $this->money($snapshots->sum(fn ($row) => (float) $row->total_amount)),
            'departments' => collect($departments)->map(fn ($amount, $name) => [
                'office_name' => $name,
                'total' => $this->money($amount),
            ])->sortByDesc('total')->values()->all(),
            'venues' => collect($venues)->map(fn ($amount, $name) => [
                'venue' => $name,
                'total' => $this->money($amount),
            ])->sortByDesc('total')->values()->all(),
            'bookings' => $bookingRows,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    public function approvals(User $user, array $filters): array
    {
        $bookings = $this->query->bookings($user, $filters)
            ->orderByDesc('tbl_event_bookings.event_booking_id')
            ->limit(ReportExportSupport::LIMIT)
            ->get([
                'tbl_event_bookings.event_booking_id',
                'tbl_event_bookings.purpose',
                'tbl_event_bookings.requested_by',
                'tbl_event_bookings.created_at',
            ]);

        if ($bookings->isEmpty()) {
            return [];
        }

        $decisions = EventBookingApproval::query()
            ->whereIn('event_booking_id', $bookings->pluck('event_booking_id'))
            ->orderBy('created_at')
            ->get();

        $grouped = $decisions->groupBy('event_booking_id');

        return $bookings->map(function ($booking) use ($grouped) {
            $rows = $grouped->get($booking->event_booking_id, collect());
            $pick = function (callable $match) use ($rows): ?EventBookingApproval {
                return $rows->first($match);
            };

            $office = $pick(fn (EventBookingApproval $row) => $row->approval_stage === ApprovalStage::OFFICE_HEAD && $row->decision_slot === null);
            $eventAdmin = $pick(fn (EventBookingApproval $row) => $row->approval_stage === ApprovalStage::EVENT_ADMIN);
            $business = $pick(fn (EventBookingApproval $row) => $row->decision_slot === EventBookingApproval::SLOT_BUSINESS_MANAGER);
            $vpSlot = $pick(fn (EventBookingApproval $row) => $row->decision_slot === EventBookingApproval::SLOT_VP_FINANCE);
            $vpStage = $pick(fn (EventBookingApproval $row) => $row->approval_stage === ApprovalStage::VP_FINANCE && $row->decision_slot === null);
            $president = $pick(fn (EventBookingApproval $row) => $row->approval_stage === ApprovalStage::SUPER_ADMIN && $row->decision_slot === null);
            $rejected = $rows->filter(fn (EventBookingApproval $row) => $row->action === EventBookingApproval::ACTION_REJECTED);
            $latest = $rows->sortByDesc(fn (EventBookingApproval $row) => $row->created_at)->first();
            $processing = null;
            if ($latest?->created_at && $booking->created_at) {
                $processing = max(0, (int) $booking->created_at->diffInDays($latest->created_at));
            }

            return [
                'event_booking_id' => (int) $booking->event_booking_id,
                'purpose' => $booking->purpose,
                'requested_by' => $booking->requested_by,
                'office_head' => $this->decisionText($office),
                'event_admin' => $this->decisionText($eventAdmin),
                'business_manager' => $this->decisionText($business),
                'vp_finance' => $this->decisionText($vpSlot ?? $vpStage),
                'super_admin' => $this->decisionText($president),
                'rejection_reasons' => $rejected->pluck('remarks')->filter()->implode('; '),
                'processing_days' => $processing,
            ];
        })->all();
    }

    /**
     * @param  list<array{label: string, value: int}>  $ranked
     * @param  array<string, mixed>  $filters
     * @return list<array<string, mixed>>
     */
    private function venueDetails(User $user, array $filters, array $ranked): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_venues', 'tbl_venues.venue_id', '=', 'tbl_event_bookings.venue_id')
            ->get([
                'tbl_event_bookings.event_booking_id',
                'tbl_event_bookings.status',
                'tbl_event_bookings.date_start',
                'tbl_event_bookings.date_end',
                'tbl_event_bookings.time_start',
                'tbl_venues.venue',
            ]);

        $bookingIds = $rows->pluck('event_booking_id')->filter()->values();
        $schedules = $bookingIds->isEmpty()
            ? collect()
            : EventBookingSchedule::query()
                ->whereIn('event_booking_id', $bookingIds)
                ->get(['event_booking_id', 'schedule_date']);
        $datesByBooking = $schedules->groupBy('event_booking_id');
        $span = $this->rangeDays($filters, $rows);
        $grouped = $rows->groupBy(fn ($row) => (string) ($row->venue ?: 'Unassigned'));

        return collect($ranked)->map(function (array $item) use ($grouped, $datesByBooking, $span) {
            $matches = $grouped->get($item['label'], collect());
            $days = [];
            $periods = [];
            $approved = 0;
            $cancelled = 0;

            foreach ($matches as $booking) {
                if ($booking->status === 'approved') {
                    $approved++;
                }
                if ($booking->status === 'cancelled') {
                    $cancelled++;
                }
                $period = $this->dayPeriod($booking->time_start);
                $periods[$period] = ($periods[$period] ?? 0) + 1;
                $scheduled = $datesByBooking->get($booking->event_booking_id, collect());
                if ($scheduled->isNotEmpty()) {
                    foreach ($scheduled as $schedule) {
                        $days[$this->dateString($schedule->schedule_date)] = true;
                    }
                } else {
                    $cursor = \Carbon\Carbon::parse($booking->date_start)->startOfDay();
                    $end = \Carbon\Carbon::parse($booking->date_end ?? $booking->date_start)->startOfDay();
                    while ($cursor->lte($end)) {
                        $days[$cursor->toDateString()] = true;
                        $cursor->addDay();
                    }
                }
            }

            arsort($periods);
            $topPeriod = array_key_first($periods);

            return [
                'venue' => $item['label'],
                'total' => (int) $item['value'],
                'approved' => $approved,
                'cancelled' => $cancelled,
                'booked_days' => count($days),
                'top_period' => $topPeriod ? $topPeriod.' ('.$periods[$topPeriod].')' : '—',
                'utilization' => $span > 0 ? round(min(100, (count($days) / $span) * 100), 1) : 0,
            ];
        })->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<int, array{top_venues: string, monthly: string}>
     */
    private function officeActivity(User $user, array $filters): array
    {
        $rows = $this->query->bookings($user, $filters)
            ->leftJoin('tbl_venues', 'tbl_venues.venue_id', '=', 'tbl_event_bookings.venue_id')
            ->get([
                'tbl_event_bookings.office_id',
                'tbl_event_bookings.date_start',
                'tbl_venues.venue',
            ]);

        $grouped = [];
        foreach ($rows as $row) {
            $officeId = $row->office_id ? (int) $row->office_id : 0;
            $grouped[$officeId][] = $row;
        }

        $activity = [];
        foreach ($grouped as $officeId => $items) {
            $venues = [];
            $months = [];
            foreach ($items as $item) {
                $venue = (string) ($item->venue ?: 'Unassigned');
                $venues[$venue] = ($venues[$venue] ?? 0) + 1;
                $month = substr($this->dateString($item->date_start) ?? '', 0, 7);
                if ($month !== '') {
                    $months[$month] = ($months[$month] ?? 0) + 1;
                }
            }
            arsort($venues);
            ksort($months);
            $activity[$officeId] = [
                'top_venues' => collect($venues)->take(3)->map(fn ($count, $name) => $name.' ('.$count.')')->implode(', '),
                'monthly' => collect($months)->map(fn ($count, $month) => $month.': '.$count)->implode(', '),
            ];
        }

        return $activity;
    }

    /**
     * @return list<array{label: string, value: int}>
     */
    private function weekdaySeries(Builder $query): array
    {
        $driver = DB::connection()->getDriverName();
        $sql = $driver === 'sqlite'
            ? "strftime('%w', tbl_event_bookings.date_start)"
            : 'DAYOFWEEK(tbl_event_bookings.date_start)';

        $rows = (clone $query)
            ->selectRaw("{$sql} as bucket, COUNT(*) as aggregate")
            ->groupBy(DB::raw($sql))
            ->pluck('aggregate', 'bucket');

        $names = $driver === 'sqlite'
            ? ['0' => 'Sunday', '1' => 'Monday', '2' => 'Tuesday', '3' => 'Wednesday', '4' => 'Thursday', '5' => 'Friday', '6' => 'Saturday']
            : ['1' => 'Sunday', '2' => 'Monday', '3' => 'Tuesday', '4' => 'Wednesday', '5' => 'Thursday', '6' => 'Friday', '7' => 'Saturday'];
        $order = $driver === 'sqlite'
            ? ['1', '2', '3', '4', '5', '6', '0']
            : ['2', '3', '4', '5', '6', '7', '1'];

        $series = [];
        foreach ($order as $bucket) {
            $series[] = [
                'label' => $names[$bucket],
                'value' => (int) ($rows[$bucket] ?? $rows[(int) $bucket] ?? 0),
            ];
        }

        return $series;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<array{label: string, value: int}>
     */
    private function approvalSeries(User $user, array $filters, string $action): array
    {
        $ids = $this->matchingIds($user, $filters);
        if ($ids === []) {
            return [];
        }

        $column = 'tbl_event_booking_approvals.created_at';
        $sql = $this->bucketSql($column, 'month');

        $rows = EventBookingApproval::query()
            ->whereIn('event_booking_id', $ids)
            ->where('action', $action)
            ->selectRaw("{$sql} as bucket, COUNT(*) as aggregate")
            ->groupBy(DB::raw($sql))
            ->orderBy(DB::raw($sql))
            ->pluck('aggregate', 'bucket');

        $series = [];
        foreach ($rows as $bucket => $value) {
            if ($bucket === null || $bucket === '') {
                continue;
            }
            $series[] = ['label' => (string) $bucket, 'value' => (int) $value];
        }

        return $series;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<int>
     */
    private function matchingIds(User $user, array $filters): array
    {
        return $this->query->bookings($user, $filters)
            ->pluck('tbl_event_bookings.event_booking_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    private function decisionText(?EventBookingApproval $decision): string
    {
        if ($decision === null) {
            return '—';
        }

        $when = $decision->created_at?->format('M j, Y g:i A');
        $text = ucfirst((string) $decision->action);
        if ($when) {
            $text .= ' · '.$when;
        }

        return $text;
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

    /**
     * @param  array<string, mixed>  $filters
     * @param  \Illuminate\Support\Collection<int, mixed>  $rows
     */
    private function rangeDays(array $filters, $rows): int
    {
        $start = $filters['start_date'] ?? null;
        $end = $filters['end_date'] ?? null;
        if (!$start || !$end) {
            return max(1, $rows->count());
        }

        $from = \Carbon\Carbon::parse($start)->startOfDay();
        $to = \Carbon\Carbon::parse($end)->startOfDay();

        return max(1, (int) $from->diffInDays($to) + 1);
    }

    private function money(mixed $amount): string
    {
        return number_format((float) $amount, 2, '.', '');
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyFinance(): array
    {
        return [
            'venue_charges' => '0.00',
            'equipment_charges' => '0.00',
            'service_charges' => '0.00',
            'overtime_charges' => '0.00',
            'total_fees' => '0.00',
            'departments' => [],
            'venues' => [],
            'bookings' => [],
        ];
    }

    private function dateString(mixed $value): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('Y-m-d');
        }

        return $value !== null ? (string) $value : null;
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
