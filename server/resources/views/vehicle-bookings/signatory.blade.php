<td class="center" style="width: 33%; padding: 0 8px 2px;">
    <div class="sign-space">
        @if (!empty($stage['signature_uri']))
            <img src="{{ $stage['signature_uri'] }}" alt="Approval e-signature" style="height: 26px;">
        @endif
    </div>
    <div class="sign-line"></div>
    @if (!empty($stage['name']))
        <div class="sign-name">{{ mb_strtoupper($stage['name'], 'UTF-8') }}</div>
    @endif
    <div class="sign-role">{{ $stage['position'] ?: $stage['label'] }}</div>
    @if (($stage['action'] ?? '') === 'Approved' && !empty($stage['decided_at']))
        <div class="sign-role">{{ $stage['decided_at'] }}</div>
    @endif
</td>
