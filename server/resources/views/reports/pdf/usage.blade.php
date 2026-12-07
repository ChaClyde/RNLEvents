@extends('reports.pdf.layout')

@section('content')
    @php($document = $report['document'] ?? 'usage_summary')
    <p class="muted">Utilization rate is booked days divided by eligible days in the selected period. Maintenance days are removed from eligible days. A vehicle marked unavailable today is not removed from past eligible days, because that status is current and has no day-by-day history. Scheduled hours are shown when both departure and return times are recorded. They are not the utilization rate.</p>

    @if (in_array($document, ['usage_summary', 'usage_utilization', 'usage_most'], true))
        <h2>Vehicle utilization</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Vehicle</th>
                    <th>Plate</th>
                    <th>Type</th>
                    <th>Assignments</th>
                    <th>Booked days</th>
                    <th>Hours</th>
                    <th>Rate</th>
                    <th>Class</th>
                    <th>Current status</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['vehicles'] as $row)
                    <tr>
                        <td>{{ $row['vehicle_name'] }}</td>
                        <td>{{ $row['plate_number'] ?: '—' }}</td>
                        <td>{{ $row['vehicle_type'] }}</td>
                        <td>{{ $row['assignments'] }}</td>
                        <td>{{ $row['scheduled_days'] }}</td>
                        <td>{{ $row['scheduled_hours'] ?? 'Not recorded' }}</td>
                        <td>{{ $row['utilization_rate'] === null ? '—' : $row['utilization_rate'].'%' }}</td>
                        <td>{{ $row['classification'] }}</td>
                        <td>{{ $row['availability'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="9">No vehicles for the selected filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if ($document === 'usage_least')
        <h2>Least used vehicles</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Vehicle</th>
                    <th>Plate</th>
                    <th>Assignments</th>
                    <th>Last assignment</th>
                    <th>Days without assignment</th>
                    <th>Rate</th>
                    <th>Current status</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['least_used'] as $row)
                    <tr>
                        <td>{{ $row['vehicle_name'] }}</td>
                        <td>{{ $row['plate_number'] ?: '—' }}</td>
                        <td>{{ $row['assignments'] }}</td>
                        <td>{{ $row['last_assignment'] }}</td>
                        <td>{{ $row['days_without_assignment'] ?? 'No assignment on record' }}</td>
                        <td>{{ $row['utilization_rate'] === null ? '—' : $row['utilization_rate'].'%' }}</td>
                        <td>{{ $row['availability'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7">No vehicles for the selected filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if ($document === 'usage_availability')
        <h2>Current availability</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Vehicle</th>
                    <th>Plate</th>
                    <th>Current status</th>
                    <th>Approved</th>
                    <th>Unavailable days</th>
                    <th>Maintenance</th>
                    <th>Upcoming</th>
                    <th>Open days</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['vehicles'] as $row)
                    <tr>
                        <td>{{ $row['vehicle_name'] }}</td>
                        <td>{{ $row['plate_number'] ?: '—' }}</td>
                        <td>{{ $row['availability'] }}</td>
                        <td>{{ $row['approved'] }}</td>
                        <td>Not recorded</td>
                        <td>{{ $row['maintenance'] }}</td>
                        <td>{{ $row['upcoming'] }}</td>
                        <td>{{ $row['open_days'] ?? '—' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="8">No vehicles for the selected filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if (in_array($document, ['usage_summary', 'usage_department'], true))
        <h2>Department vehicle usage</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Department</th>
                    <th>Requests</th>
                    <th>Approved</th>
                    <th>Assignments</th>
                    <th>Vehicles</th>
                    <th>Destinations</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['departments'] as $row)
                    <tr>
                        <td>{{ $row['office_name'] }}</td>
                        <td>{{ $row['requests'] }}</td>
                        <td>{{ $row['approved'] }}</td>
                        <td>{{ $row['assignments'] }}</td>
                        <td>{{ $row['vehicles'] ?: '—' }}</td>
                        <td>{{ $row['destinations'] ?: '—' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="6">No department usage for the selected filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif

    @if ($document === 'usage_demand')
        <h2>Demand</h2>
        <p class="muted">Overlapping requests: {{ $report['demand']['overlapping_requests'] ?? 0 }}. Days with more than one request: {{ $report['demand']['overlap_days'] ?? 0 }}.</p>
    @endif

    @if (in_array($document, ['usage_summary', 'usage_history'], true))
        <h2>Usage history</h2>
        <table class="data">
            <thead>
                <tr>
                    <th>Vehicle</th>
                    <th>Booking</th>
                    <th>Requester</th>
                    <th>Driver</th>
                    <th>Destination</th>
                    <th>Departure</th>
                    <th>Return</th>
                    <th>Status</th>
                    <th>Hours</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['history'] as $row)
                    <tr>
                        <td>{{ $row['vehicle'] }}</td>
                        <td>{{ $row['vehicle_booking_id'] }}</td>
                        <td>{{ $row['requested_by'] }}</td>
                        <td>{{ $row['driver'] }}</td>
                        <td>{{ $row['destination'] }}</td>
                        <td>{{ $row['travel_date'] }}</td>
                        <td>{{ $row['expected_return_date'] }}</td>
                        <td>{{ ucfirst($row['status']) }}</td>
                        <td>{{ $row['scheduled_hours'] ?? 'Not recorded' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="9">No usage history for the selected filters.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endif
@endsection
