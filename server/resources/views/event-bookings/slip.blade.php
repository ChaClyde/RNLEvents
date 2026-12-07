<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>FCU Event Booking Slip {{ $slip['booking_id'] }}</title>
    <style>
        @page { margin: 10mm 12mm 12mm 12mm; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; line-height: 1.2; color: #1a2744; }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: bottom; text-align: left; }
        .center { text-align: center; }
        .university { font-size: 13px; font-weight: bold; margin: 0; line-height: 1.15; }
        .address { margin: 1px 0 0; font-size: 9px; line-height: 1.2; }
        .rule-navy { height: 3px; background: #0B2F86; margin: 5px 0 0; }
        .rule-gold { height: 2px; background: #F5C400; margin: 2px 0 6px; }
        h1 { font-size: 15px; letter-spacing: 0.4px; margin: 2px 0 4px; text-align: center; font-weight: bold; }
        .meta { font-size: 9px; color: #5c6b80; margin: 0 0 10px; }
        .meta td { padding: 0 12px 0 0; vertical-align: top; }
        .fields td { padding: 0 0 7px 0; font-size: 11px; }
        .lbl { font-weight: bold; white-space: nowrap; padding-right: 4px; }
        .colon { width: 10px; font-weight: bold; padding-right: 4px; }
        .line { border-bottom: 1px solid #1a2744; padding: 0 4px 1px; }
        .equip { border: 1px solid #1a2744; margin-top: 4px; }
        .equip th { background: #eef3f8; border: 1px solid #1a2744; padding: 4px 6px; font-size: 10px; font-weight: bold; text-align: center; }
        .equip td { border: 1px solid #1a2744; padding: 4px 6px; height: 16px; vertical-align: middle; font-size: 10px; }
        .fees { background: #eef3f8; border: 1px solid #d5deea; padding: 8px 12px 6px; }
        .fees h2 { text-align: center; font-size: 11px; margin: 0 0 8px; letter-spacing: 0.6px; font-weight: bold; color: #0B2F86; }
        .fees td { padding: 2px 0; font-size: 11px; vertical-align: bottom; }
        .note { font-size: 8px; color: #4A5568; }
        .sign-space { height: 22px; text-align: center; }
        .sign-line { border-bottom: 1px solid #1a2744; margin: 0 16px; }
        .sign-name { font-size: 10px; font-weight: bold; text-align: center; margin-top: 2px; }
        .sign-role { font-size: 9px; text-align: center; line-height: 1.15; }
    </style>
</head>
<body>
    @php
        $seal = resource_path('images/fcu-seal.png');
        $logo = resource_path('images/fs-logo.png');
        $signRows = array_chunk($slip['stages'], 3);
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

    <h1>EVENT BOOKING SLIP</h1>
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
            <td style="width: 46%; text-align: right; padding-bottom: 12px;">
                <strong>Date:</strong> ______________________________
            </td>
        </tr>
    </table>

    <table class="fields">
        <tr>
            <td class="lbl">Event Title</td>
            <td class="colon">:</td>
            <td class="line" style="width: 34%;">{{ $slip['purpose'] }}</td>
            <td class="lbl" style="padding-left: 16px;">Venue</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['venue'] ?? '' }}</td>
        </tr>
        <tr>
            <td class="lbl">Description</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['description'] ?? '' }}</td>
            <td class="lbl" style="padding-left: 16px;">Venue Capacity</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['capacity'] !== null ? $slip['capacity'] : '' }}</td>
        </tr>
        <tr>
            <td class="lbl">Current Stage</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['current_stage'] }}</td>
            <td class="lbl" style="padding-left: 16px;">Current State</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['status'] }}</td>
        </tr>
        <tr>
            <td class="lbl">Location</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['location'] ?? '' }}</td>
            <td class="lbl" style="padding-left: 16px;">Attendees</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['expected_attendees'] }}</td>
        </tr>
        <tr>
            <td class="lbl">Date Schedule</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['date_schedule'] }}</td>
            <td class="lbl" style="padding-left: 16px;" rowspan="2">Time</td>
            <td class="colon" rowspan="2">:</td>
            <td class="line" rowspan="2">{{ $slip['time_start'] ?? '' }} to {{ $slip['time_end'] ?? '' }}</td>
        </tr>
        <tr>
            <td class="lbl">Number of Days</td>
            <td class="colon">:</td>
            <td class="line">{{ $slip['number_of_days'] }}</td>
        </tr>
    </table>

    @if (count($slip['schedules']) > 1)
        <p class="note" style="margin: 0 0 6px;">
            Additional dates:
            @foreach ($slip['schedules'] as $row)
                {{ $row['date'] }} {{ $row['time'] }}@if (! $loop->last); @endif
            @endforeach
        </p>
    @endif

    <table style="margin-top: 6px;">
        <tr>
            <td style="width: 46%; padding-right: 14px;">
                <table class="equip">
                    <thead>
                        <tr>
                            <th>Equipment Needed</th>
                            <th style="width: 72px;">Quantity</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse ($slip['resources'] as $item)
                            <tr>
                                <td>
                                    {{ $item['name'] }}
                                    @if (!empty($item['notes']))
                                        <div class="note">{{ $item['notes'] }}</div>
                                    @endif
                                </td>
                                <td class="center">{{ $item['quantity'] }}</td>
                            </tr>
                        @empty
                            <tr>
                                <td>&nbsp;</td>
                                <td></td>
                            </tr>
                        @endforelse
                        @for ($pad = max(1, count($slip['resources'])); $pad < 4; $pad++)
                            <tr><td>&nbsp;</td><td></td></tr>
                        @endfor
                    </tbody>
                </table>
            </td>
            <td style="width: 54%;">
                <p style="margin: 0 0 8px;">
                    <strong>Letter of Request:</strong>
                    @if (count($slip['letters']) === 0)
                        No Letter attached.
                    @else
                        {{ implode(', ', $slip['letters']) }}
                    @endif
                </p>
                <div class="fees">
                    <h2>RENTAL FEES</h2>
                    @if (!$slip['fees']['recorded'])
                        <p style="margin: 0;">{{ $slip['fees']['note'] }}</p>
                    @else
                        <table>
                            @foreach ($slip['fees']['groups'] as $group)
                                <tr>
                                    <td>
                                        {{ $group['category'] === 'Overtime' ? 'Category: Overtime' : $group['category'] }}
                                    </td>
                                    <td style="text-align: right; white-space: nowrap;">
                                        &#8369; {{ number_format((float) $group['amount'], 2) }}
                                    </td>
                                </tr>
                            @endforeach
                            @if ($slip['fees']['total'] !== null)
                                <tr>
                                    <td style="text-align: right; padding-top: 6px;"><strong>Grand total:</strong></td>
                                    <td style="text-align: right; border-top: 1px solid #1a2744; padding-top: 6px; white-space: nowrap;">
                                        <strong>&#8369; {{ number_format((float) $slip['fees']['total'], 2) }}</strong>
                                    </td>
                                </tr>
                            @endif
                        </table>
                    @endif
                </div>
            </td>
        </tr>
    </table>

    @if ($slip['gym'])
        <p class="note" style="margin: 8px 0 0;">
            FCU Gym: {{ $slip['gym']['acknowledgment'] }}.
            {{ $slip['gym']['reservation_span'] }}.
            @if ($slip['gym']['university_wide'])
                University-wide activity designated by {{ $slip['gym']['designated_by'] }}.
            @endif
        </p>
    @endif

    <table style="margin-top: 14px;">
        <tr>
            <td style="width: 48%; padding-right: 18px;">
                <table class="fields">
                    <tr>
                        <td class="lbl" style="width: 92px;">Email</td>
                        <td class="colon">:</td>
                        <td class="line">{{ $slip['email'] ?? '' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">Telephone No.</td>
                        <td class="colon">:</td>
                        <td class="line">{{ $slip['telephone'] ?? '' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">Office</td>
                        <td class="colon">:</td>
                        <td class="line">{{ $slip['office'] ?? '' }}</td>
                    </tr>
                </table>
            </td>
            <td class="center" style="width: 52%;">
                <p style="margin: 8px 0 2px;"><strong>Requested by :</strong></p>
                <div class="sign-space">
                    @if (!empty($slip['requester_signature_uri']))
                        <img src="{{ $slip['requester_signature_uri'] }}" alt="Requester e-signature" style="height: 28px;">
                    @endif
                </div>
                <div class="sign-line"></div>
                <div class="sign-name">{{ mb_strtoupper($slip['requester_signer_name'] ?? $slip['requested_by'] ?? '', 'UTF-8') }}</div>
                <div class="sign-role">Signature over Printed Name</div>
            </td>
        </tr>
    </table>

    <p style="margin: 16px 0 10px;"><strong>Approved by:</strong></p>
    @foreach ($signRows as $row)
        <table style="margin-bottom: 12px;">
            <tr>
                @if (count($row) < 3)
                    <td style="width: {{ (3 - count($row)) * 16.5 }}%;"></td>
                @endif
                @foreach ($row as $stage)
                    <td class="center" style="width: 33%; padding: 0 8px;">
                        <div class="sign-space">
                            @if (!empty($stage['signature_uri']))
                                <img src="{{ $stage['signature_uri'] }}" alt="Approval signature" style="height: 26px;">
                            @endif
                        </div>
                        <div class="sign-line"></div>
                        @if (!empty($stage['approver']))
                            <div class="sign-name">{{ mb_strtoupper($stage['approver'], 'UTF-8') }}</div>
                        @endif
                        <div class="sign-role">{{ $stage['position'] ?: $stage['label'] }}</div>
                    </td>
                @endforeach
                @if (count($row) < 3)
                    <td style="width: {{ (3 - count($row)) * 16.5 }}%;"></td>
                @endif
            </tr>
        </table>
    @endforeach

    @if (!empty($slip['letter_image']))
        <div style="page-break-before: always;">
            <p style="margin: 0 0 8px; font-weight: bold;">Letter of Request</p>
            <img src="{{ $slip['letter_image'] }}" style="width: 100%;" alt="Letter of Request" />
        </div>
    @endif
</body>
</html>
