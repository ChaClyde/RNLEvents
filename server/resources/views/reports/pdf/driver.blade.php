@extends('reports.pdf.layout')

@section('content')
    @php($document = $report['document'] ?? 'driver_summary')
    <p class="muted">License numbers are not recorded. Contact details appear only for users who can view driver records. Leave filing and approval are not recorded; the dates below are the current status window. Completed trips are not recorded.</p>

    @if (in_array($document, ['driver_summary', 'driver_information', 'driver_availability'], true))
        <h2>Driver information</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Name</th>
                    @if (!empty($report['can_view_drivers']))
                        <th>Contact</th>
                    @endif
                    <th>License expiration</th>
                    <th>Availability</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['profiles'] as $row)
                    <tr>
                        <td>{{ $row['driver_id'] }}</td>
                        <td>{{ $row['driver_name'] }}</td>
                        @if (!empty($report['can_view_drivers']))
                            <td>{{ $row['contact_number'] ?: '—' }} {{ $row['email'] ?: '' }}</td>
                        @endif
                        <td>{{ $row['license_expiry'] ?: 'Not recorded' }}</td>
                        <td>{{ $row['availability'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="5">Driver records are limited to authorized viewers, or none match the filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if (in_array($document, ['driver_summary', 'driver_assignment'], true))
        <h2>Assignment history</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Driver</th>
                    <th>Vehicle</th>
                    <th>Plate</th>
                    <th>Booking</th>
                    <th>Department</th>
                    <th>Destination</th>
                    <th>Departure</th>
                    <th>Return</th>
                    <th>Assigned</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['assignment_history'] as $row)
                    <tr>
                        <td>{{ $row['driver_name'] }}</td>
                        <td>{{ $row['vehicle'] }}</td>
                        <td>{{ $row['plate_number'] ?: '—' }}</td>
                        <td>{{ $row['vehicle_booking_id'] }}</td>
                        <td>{{ $row['office'] }}</td>
                        <td>{{ $row['destination'] }}</td>
                        <td>{{ $row['travel_date'] }}</td>
                        <td>{{ $row['expected_return_date'] }}</td>
                        <td>{{ $row['assigned_at'] }}</td>
                        <td>{{ ucfirst($row['status']) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="10">No driver assignments for the selected filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if (in_array($document, ['driver_summary', 'driver_workload'], true))
        <h2>Workload</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Driver</th>
                    <th>Total</th>
                    <th>Month</th>
                    <th>Week</th>
                    <th>Driving days</th>
                    <th>Completed</th>
                    <th>Most recent</th>
                    <th>Average / month</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['workload'] as $row)
                    <tr>
                        <td>{{ $row['driver_name'] }}</td>
                        <td>{{ $row['total'] }}</td>
                        <td>{{ $row['monthly'] }}</td>
                        <td>{{ $row['weekly'] }}</td>
                        <td>{{ $row['driving_days'] }}</td>
                        <td>Not recorded</td>
                        <td>{{ $row['recent_assignment'] }}</td>
                        <td>{{ $row['average_per_month'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="8">No workload rows for the selected filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if ($document === 'driver_leave')
        <h2>Current leave records</h2>
        <p class="muted">FilSched keeps the current leave window on the driver record. It does not store separate leave applications, filing dates, or leave approvals.</p>
        <table class="data">
            <thead>
                <tr>
                    <th>Driver</th>
                    <th>Type</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Days</th>
                    <th>Status</th>
                    <th>Filed</th>
                    <th>Approval</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['leave'] as $row)
                    @if (in_array($row['status'], ['On Leave', 'Sick Leave'], true))
                        <tr>
                            <td>{{ $row['driver_name'] }}</td>
                            <td>{{ $row['leave_type'] }}</td>
                            <td>{{ $row['status_start_date'] ?: '—' }}</td>
                            <td>{{ $row['status_end_date'] ?: '—' }}</td>
                            <td>{{ $row['leave_days'] ?? '—' }}</td>
                            <td>{{ $row['status'] }}</td>
                            <td>Not recorded</td>
                            <td>Not recorded</td>
                        </tr>
                    @endif
                @empty
                    <tr><td colspan="8">No current leave records.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if ($document === 'driver_license')
        <h2>License monitoring</h2>
        <p class="muted">Valid is more than 90 days. Expiring Soon is 31–90 days. Critical is 1–30 days. Expired is past the expiration date. The summary card uses the selected warning period of {{ $report['license_window'] }} days. License numbers are not recorded.</p>
        <table class="data">
            <thead>
                <tr>
                    <th>Driver</th>
                    <th>Expiration</th>
                    <th>Days remaining</th>
                    <th>Category</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['license_rows'] as $row)
                    <tr>
                        <td>{{ $row['driver_name'] }}</td>
                        <td>{{ $row['license_expiry'] ?: 'Not recorded' }}</td>
                        <td>{{ $row['days_remaining'] ?? '—' }}</td>
                        <td>{{ $row['category'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="4">No licenses in the selected warning period.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif
@endsection
