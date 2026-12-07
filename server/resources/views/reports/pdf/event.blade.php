@extends('reports.pdf.layout')

@section('content')
    @php $document = $report['document'] ?? 'summary'; @endphp

    @if ($document === 'financial' && !empty($report['finance']))
        <h2>Recorded event fees</h2>
        <table class="data">
            <tbody>
                <tr><td>Venue charges</td><td>{{ $report['finance']['venue_charges'] }}</td></tr>
                <tr><td>Equipment charges</td><td>{{ $report['finance']['equipment_charges'] }}</td></tr>
                <tr><td>Service charges</td><td>{{ $report['finance']['service_charges'] }}</td></tr>
                <tr><td>Overtime charges</td><td>{{ $report['finance']['overtime_charges'] }}</td></tr>
                <tr><td>Total booking fees</td><td>{{ $report['finance']['total_fees'] }}</td></tr>
            </tbody>
        </table>
        <h2>Department expenses</h2>
        <table class="data">
            <thead><tr><th>Department</th><th>Recorded fees</th></tr></thead>
            <tbody>
                @forelse ($report['finance']['departments'] as $row)
                    <tr><td>{{ $row['office_name'] }}</td><td>{{ $row['total'] }}</td></tr>
                @empty
                    <tr><td colspan="2">No recorded fees.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if ($document === 'approval')
        <h2>Event approval history</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Event</th>
                    <th>Office Head</th>
                    <th>Event Admin</th>
                    <th>Business Manager</th>
                    <th>VP-Finance</th>
                    <th>Super Admin</th>
                    <th>Days</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['approvals'] ?? [] as $row)
                    <tr>
                        <td>{{ $row['purpose'] }}</td>
                        <td>{{ $row['office_head'] }}</td>
                        <td>{{ $row['event_admin'] }}</td>
                        <td>{{ $row['business_manager'] }}</td>
                        <td>{{ $row['vp_finance'] }}</td>
                        <td>{{ $row['super_admin'] }}</td>
                        <td>{{ $row['processing_days'] ?? '—' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7">No approval records.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if ($document === 'venue')
        <h2>Venue utilization</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Venue</th><th>Total</th><th>Approved</th><th>Cancelled</th><th>Booked days</th><th>Usual period</th><th>Utilization %</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['venue_details'] ?? [] as $row)
                    <tr>
                        <td>{{ $row['venue'] }}</td>
                        <td>{{ $row['total'] }}</td>
                        <td>{{ $row['approved'] }}</td>
                        <td>{{ $row['cancelled'] }}</td>
                        <td>{{ $row['booked_days'] }}</td>
                        <td>{{ $row['top_period'] }}</td>
                        <td>{{ $row['utilization'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7">No venue activity.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if (in_array($document, ['summary', 'department'], true))
    <h2>Office-based reports</h2>
    <table class="data">
        <thead>
            <tr>
                <th>Office</th>
                <th>Total</th>
                <th>Pending</th>
                <th>Approved</th>
                <th>Rejected</th>
                <th>Cancelled</th>
                <th>Venues</th>
                <th>Monthly</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($report['offices'] as $office)
                <tr>
                    <td>{{ $office['office_name'] }}</td>
                    <td>{{ $office['total'] }}</td>
                    <td>{{ $office['pending'] }}</td>
                    <td>{{ $office['approved'] }}</td>
                    <td>{{ $office['rejected'] }}</td>
                    <td>{{ $office['cancelled'] }}</td>
                    <td>{{ $office['top_venues'] ?? '' }}</td>
                    <td>{{ $office['monthly'] ?? '' }}</td>
                </tr>
            @empty
                <tr><td colspan="6">No office totals for the selected filters.</td></tr>
            @endforelse
        </tbody>
    </table>
    @endif

    @if (in_array($document, ['summary', 'history'], true))
    @if ($document === 'summary')
    <h2>Venue utilization</h2>
    <table class="data">
        <thead>
            <tr><th>Venue</th><th>Bookings</th></tr>
        </thead>
        <tbody>
            @forelse ($report['venues_most'] as $venue)
                <tr>
                    <td>{{ $venue['label'] }}</td>
                    <td>{{ $venue['value'] }}</td>
                </tr>
            @empty
                <tr><td colspan="2">No venue activity for the selected filters.</td></tr>
            @endforelse
        </tbody>
    </table>
    @endif

    <h2>Event bookings</h2>
    <table class="data">
        <thead>
            <tr>
                <th>ID</th>
                <th>Purpose</th>
                <th>Requested by</th>
                <th>Office</th>
                <th>Venue</th>
                <th>Start</th>
                <th>End</th>
                <th>Time</th>
                <th>Status</th>
                <th>Stage</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($report['bookings'] as $row)
                <tr>
                    <td>{{ $row['event_booking_id'] }}</td>
                    <td>{{ $row['purpose'] }}</td>
                    <td>{{ $row['requested_by'] }}</td>
                    <td>{{ $row['office'] }}</td>
                    <td>{{ $row['venue'] }}</td>
                    <td>{{ $row['date_start'] }}</td>
                    <td>{{ $row['date_end'] }}</td>
                    <td>{{ trim(($row['time_start'] ?? '').' – '.($row['time_end'] ?? '')) }}</td>
                    <td>{{ ucfirst($row['status']) }}</td>
                    <td>{{ $row['approval_stage'] }}</td>
                </tr>
            @empty
                <tr><td colspan="10">No matching event bookings.</td></tr>
            @endforelse
        </tbody>
    </table>
    @endif
@endsection
