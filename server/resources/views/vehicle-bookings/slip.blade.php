<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>FCU Vehicle Booking Slip {{ $slip['booking_id'] }}</title>
    <style>
        @page { margin: 9mm 12mm 12mm 12mm; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; line-height: 1.2; color: #1a2744; }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: bottom; text-align: left; }
        .center { text-align: center; }
        .university { font-size: 13px; font-weight: bold; margin: 0; line-height: 1.15; }
        .address { margin: 1px 0 0; font-size: 9px; line-height: 1.2; }
        .rule-navy { height: 3px; background: #0B2F86; margin: 5px 0 0; }
        .rule-gold { height: 2px; background: #F5C400; margin: 2px 0 6px; }
        h1 { font-size: 15px; letter-spacing: 0.4px; margin: 0 0 4px; text-align: center; font-weight: bold; }
        .meta { font-size: 9px; color: #5c6b80; margin: 0 0 12px; }
        .meta td { padding: 0 14px 0 0; vertical-align: top; }
        .row td { padding: 0 0 7px 0; }
        .lbl { font-weight: bold; white-space: nowrap; padding-right: 4px; font-size: 11px; }
        .colon { width: 10px; font-weight: bold; }
        .line { border-bottom: 1px solid #1a2744; padding: 0 4px 1px; font-size: 11px; }
        .slot { width: 54px; border-bottom: 1px solid #1a2744; text-align: center; padding: 0 2px 1px; }
        .fees { background: #e8eef5; border: 1px solid #d5deea; padding: 8px 18px 6px; margin: 4px 0 12px; }
        .fees h2 { text-align: center; font-size: 11px; margin: 0 0 8px; letter-spacing: 0.5px; font-weight: bold; text-decoration: underline; }
        .fees td { padding: 3px 0; font-size: 11px; vertical-align: top; }
        .fee-note { font-size: 8px; color: #4A5568; line-height: 1.25; }
        .sign-space { height: 20px; text-align: center; }
        .sign-line { border-bottom: 1px solid #1a2744; margin: 0 14px; }
        .sign-name { font-size: 10px; font-weight: bold; text-align: center; margin-top: 2px; }
        .sign-role { font-size: 9px; text-align: center; line-height: 1.15; }
    </style>
</head>
<body>
    @php
        $seal = resource_path('images/fcu-seal.png');
        $logo = resource_path('images/fs-logo.png');
        $top = array_slice($slip['stages'], 0, 3);
        $bottom = array_slice($slip['stages'], 3);
    @endphp
    <table>
        <tr>
            <td style="width: 78px;" class="center">
                @if (is_file($seal))
                    <img src="{{ $seal }}" alt="Filamer Christian University" style="height: 68px; width: 68px;">
                @endif
            </td>
            <td class="center">
                <p class="university">{{ $slip['organization'] }}</p>
                <p class="address">Roxas Avenue, Roxas City, Capiz, Philippines 5800</p>
                <p class="address">www.filamer.edu.ph</p>
            </td>
            <td style="width: 78px;" class="center">
                @if (is_file($logo))
                    <img src="{{ $logo }}" alt="FilSched" style="height: 64px;">
                @endif
            </td>
        </tr>
    </table>
    <div class="rule-navy"></div>
    <div class="rule-gold"></div>

    <h1>VEHICLE BOOKING SLIP</h1>
    <table class="meta">
        <tr>
            <td><strong>Booking record:</strong> {{ $slip['booking_id'] }}</td>
            <td><strong>Generated:</strong> {{ $slip['generated_at'] }}</td>
            <td><strong>Status:</strong> {{ $slip['status'] }}</td>
            <td><strong>Approved:</strong> {{ $slip['approved_at'] ?? '—' }}</td>
        </tr>
    </table>
    <table>
        <tr>
            <td></td>
            <td style="width: 46%; text-align: right; padding-bottom: 14px;"><strong>Date:</strong> ______________________________</td>
        </tr>
    </table>

    <table>
        <tr class="row">
            <td class="lbl" style="width: 104px;">Destination</td>
            <td class="colon">:</td>
            <td class="line" style="width: 38%; padding-right: 16px;">{{ $slip['destination'] ?: '' }}@if (!empty($slip['destination_address'])) — {{ $slip['destination_address'] }}@endif</td>
            <td class="lbl" style="width: 112px;">Passenger Details</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['passenger_details'] ?: '' }}</td>
        </tr>
        <tr class="row">
            <td class="lbl">Purpose</td>
            <td class="colon">:</td>
            <td class="line" style="padding-right: 16px;">{{ $slip['purpose'] ?: '' }}</td>
            <td class="lbl">Passengers</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['passengers'] }}</td>
        </tr>
        <tr class="row">
            <td class="lbl">Travel</td>
            <td class="colon">:</td>
            <td class="line" style="padding-right: 16px;">{{ $slip['travel'] }}</td>
            <td colspan="3"></td>
        </tr>
        <tr class="row">
            <td class="lbl">Vehicle</td>
            <td class="colon">:</td>
            <td class="line" style="padding-right: 16px;">{{ $slip['vehicle'] === 'Not assigned' ? '' : $slip['vehicle'] }}</td>
            <td class="lbl">Driver</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['driver'] === 'Not assigned' ? '' : $slip['driver'] }}</td>
        </tr>
        <tr>
            <td colspan="6" style="height: 12px;"></td>
        </tr>
        <tr class="row">
            <td class="lbl">Date Schedule</td>
            <td class="colon">:</td>
            <td class="line" style="padding-right: 16px;">{{ $slip['date_schedule'] === 'Not recorded' ? '' : $slip['date_schedule'] }}</td>
            <td class="lbl">Time</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['time_range'] ?? '' }}</td>
        </tr>
        <tr class="row">
            <td class="lbl">Number of Days</td>
            <td class="colon">:</td>
            <td class="line" style="padding-right: 16px;">{{ $slip['number_of_days'] }}</td>
            <td colspan="3"></td>
        </tr>
    </table>

    <p style="margin: 6px 0 8px;">
        <strong>Letter of Request:</strong>
        @if (count($slip['letters']) === 0)
            No Letter attached.
        @else
            {{ implode(', ', $slip['letters']) }}
        @endif
    </p>

    <div class="fees">
        <h2>Charges</h2>
        @if (count($slip['charges']) === 0)
            <p style="margin: 0;">No charges are recorded for this booking.</p>
        @else
            <table>
                @foreach ($slip['charges'] as $line)
                    <tr>
                        <td>
                            {{ $line['label'] }}
                            @if (!empty($line['note']))
                                <div class="fee-note">{{ $line['note'] }}</div>
                            @endif
                        </td>
                        <td style="text-align: right; white-space: nowrap; width: 110px;">&#8369; {{ $line['amount'] }}</td>
                    </tr>
                @endforeach
                <tr>
                    <td style="text-align: right; padding-top: 6px;"><strong>Grand total</strong></td>
                    <td style="text-align: right; border-top: 1px solid #1a2744; padding-top: 4px; white-space: nowrap;"><strong>&#8369; {{ $slip['charge_total'] ?? '0.00' }}</strong></td>
                </tr>
            </table>
        @endif
    </div>

    <table>
        <tr>
            <td style="width: 56%; padding-right: 18px;">
                <table>
                    <tr class="row">
                        <td class="lbl" style="width: 104px;">Email</td>
                        <td class="colon">:</td>
                        <td class="line">{{ $slip['email'] ?: '' }}</td>
                    </tr>
                    <tr class="row">
                        <td class="lbl">Telephone No.</td>
                        <td class="colon">:</td>
                        <td class="line">{{ $slip['telephone'] ?: '' }}</td>
                    </tr>
                    <tr class="row">
                        <td class="lbl">Office</td>
                        <td class="colon">:</td>
                        <td class="line">{{ $slip['office'] ?: '' }}</td>
                    </tr>
                </table>
            </td>
            <td class="center" style="vertical-align: middle;">
                <p style="margin: 0 0 2px;"><strong>Requested by :</strong></p>
                <div class="sign-space">
                    @if (!empty($slip['requester_signature_uri']))
                        <img src="{{ $slip['requester_signature_uri'] }}" alt="Requester e-signature" style="height: 18px;">
                    @else
                        <div class="sign-name">{{ mb_strtoupper($slip['requester_signer_name'] ?: $slip['requested_by'], 'UTF-8') }}</div>
                    @endif
                </div>
                <div class="sign-line"></div>
                <div class="sign-role">Signature over Printed Name</div>
            </td>
        </tr>
    </table>

    <p style="margin: 14px 0 6px;"><strong>Approved by:</strong></p>
    <table>
        <tr>
            @foreach ($top as $stage)
                @include('vehicle-bookings.signatory', ['stage' => $stage])
            @endforeach
        </tr>
        @if (count($bottom) > 0)
            <tr>
                <td colspan="3" style="padding-top: 16px;">
                    <table>
                        <tr>
                            <td style="width: 16%;"></td>
                            @foreach ($bottom as $stage)
                                @include('vehicle-bookings.signatory', ['stage' => $stage])
                            @endforeach
                            <td style="width: 16%;"></td>
                        </tr>
                    </table>
                </td>
            </tr>
        @endif
    </table>

    @if (!empty($slip['letter_image']))
        <div style="page-break-before: always;">
            <p style="margin: 0 0 8px; font-weight: bold;">Letter of Request</p>
            <img src="{{ $slip['letter_image'] }}" style="width: 100%;" alt="Letter of Request" />
        </div>
    @endif
</body>
</html>
