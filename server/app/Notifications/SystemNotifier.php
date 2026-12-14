<?php

namespace App\Notifications;

use App\Models\Announcement;
use App\Models\EventBooking;
use App\Models\Role;
use App\Models\SystemNotification;
use App\Models\User;
use App\Models\VehicleBooking;
use App\Permissions\ApprovalStage;
use Illuminate\Support\Collection;

class SystemNotifier
{
    public function bookingSubmitted(EventBooking|VehicleBooking $booking, User $actor): void
    {
        $module = $booking instanceof EventBooking ? 'event' : 'vehicle';
        $stage = $this->openingStage($booking);
        $this->notify(
            $this->recipients($stage, $booking->office_id, $actor->user_id, $booking),
            'booking_submitted',
            $module === 'event' ? 'New event booking' : 'New vehicle booking',
            $this->summary($booking).' is waiting for '.$this->stageLabel($stage, $booking).'.',
            $this->approverLink($module),
        );
    }

    public function bookingDecided(EventBooking|VehicleBooking $booking, User $actor): void
    {
        $module = $booking instanceof EventBooking ? 'event' : 'vehicle';
        $summary = $this->summary($booking);

        $by = $this->actorLabel($actor);

        if ($booking->status === 'approved') {
            $this->notify(
                $this->requester($booking, $actor->user_id),
                'booking_approved',
                $module === 'event' ? 'Event booking approved' : 'Vehicle booking approved',
                $by.' approved '.$summary.'.',
                $this->requesterLink($module),
            );

            return;
        }

        if ($booking->status === 'rejected') {
            $reason = trim((string) ($booking->approval_remarks ?? ''));
            $this->notify(
                $this->requester($booking, $actor->user_id),
                'booking_rejected',
                $module === 'event' ? 'Event booking rejected' : 'Vehicle booking rejected',
                $by.' rejected '.$summary.'.'.($reason !== '' ? ' '.$reason : ''),
                $this->requesterLink($module),
            );

            return;
        }

        if ($booking->status === 'returned') {
            $this->bookingReturned($booking, $actor);

            return;
        }

        if ($booking->status === 'cancelled') {
            $this->notify(
                $this->requester($booking, $actor->user_id),
                'booking_cancelled',
                $module === 'event' ? 'Event booking cancelled' : 'Vehicle booking cancelled',
                $summary.' was cancelled.',
                $this->requesterLink($module),
            );
            $this->notify(
                $this->recipients((string) $booking->approval_stage, $booking->office_id, $actor->user_id, $booking),
                'booking_cancelled',
                $module === 'event' ? 'Event booking cancelled' : 'Vehicle booking cancelled',
                $summary.' was cancelled and left your queue.',
                $this->approverLink($module),
            );

            return;
        }

        $this->notify(
            $this->requester($booking, $actor->user_id),
            'booking_advanced',
            $module === 'event' ? 'Event booking moved forward' : 'Vehicle booking moved forward',
            $by.' approved '.$summary.'. It is now with '.$this->stageLabel((string) $booking->approval_stage, $booking).'.',
            $this->requesterLink($module),
        );
        $this->notify(
            $this->recipients((string) $booking->approval_stage, $booking->office_id, $actor->user_id, $booking),
            'booking_advanced',
            $module === 'event' ? 'Event booking needs your review' : 'Vehicle booking needs your review',
            $summary.' moved to your approval step.',
            $this->approverLink($module),
        );
    }

    public function bookingReturned(EventBooking|VehicleBooking $booking, User $actor): void
    {
        $module = $booking instanceof EventBooking ? 'event' : 'vehicle';
        $reason = trim((string) ($booking->return_reason ?? ''));

        $this->notify(
            $this->requester($booking, $actor->user_id),
            'booking_returned',
            $module === 'event' ? 'Event booking returned' : 'Vehicle booking returned',
            $this->actorLabel($actor).' returned '.$this->summary($booking).' for correction.'.($reason !== '' ? ' '.$reason : ''),
            $this->requesterLink($module),
        );
    }

    public function bookingResubmitted(EventBooking|VehicleBooking $booking, User $actor): void
    {
        $module = $booking instanceof EventBooking ? 'event' : 'vehicle';

        $this->notify(
            $this->recipients((string) $booking->approval_stage, $booking->office_id, $actor->user_id, $booking),
            'booking_resubmitted',
            $module === 'event' ? 'Event booking resent' : 'Vehicle booking resent',
            $this->summary($booking).' was corrected and resent for your review.',
            $this->approverLink($module),
        );
    }

    public function registrationAwaitingApproval(User $applicant): void
    {
        $recipients = User::query()
            ->where('is_deleted', false)
            ->where('account_status', 'Active')
            ->whereHas('role', fn ($roles) => $roles
                ->where('slug', Role::SUPER_ADMIN)
                ->where('status', 'active')
                ->where('is_deleted', false))
            ->pluck('user_id');

        $name = trim($applicant->first_name.' '.$applicant->last_name);
        $office = $applicant->office?->office_name;

        $this->notify(
            $recipients,
            'account_pending',
            'New account needs approval',
            $name.' confirmed '.$applicant->email.($office ? ' ('.$office.')' : '').' and is waiting for a role and access.',
            '/users',
        );
    }

    public function announcementPosted(Announcement $announcement, User $actor): void
    {
        $recipients = User::query()
            ->where('is_deleted', false)
            ->where('account_status', 'Active')
            ->where('user_id', '!=', $actor->user_id)
            ->pluck('user_id');

        $this->notify(
            $recipients,
            'announcement',
            'New announcement',
            $announcement->title,
            '/announcements',
        );
    }

    /**
     * @param  Collection<int, int>|list<int>  $userIds
     */
    private function notify(Collection|array $userIds, string $kind, string $title, string $body, string $link): void
    {
        $ids = collect($userIds)->filter()->unique()->values();
        if ($ids->isEmpty()) {
            return;
        }

        $now = now();
        $rows = $ids->map(fn ($id) => [
            'user_id' => (int) $id,
            'kind' => $kind,
            'title' => mb_substr($title, 0, 150),
            'body' => mb_substr($body, 0, 500),
            'link' => $link,
            'created_at' => $now,
            'updated_at' => $now,
        ])->all();

        SystemNotification::query()->insert($rows);
    }

    /**
     * @return Collection<int, int>
     */
    private function recipients(
        string $stage,
        ?int $officeId,
        int $exceptUserId,
        EventBooking|VehicleBooking|null $booking = null,
    ): Collection {
        $role = match ($stage) {
            ApprovalStage::OFFICE_HEAD => $this->firstApproverRole($booking),
            ApprovalStage::EVENT_ADMIN => Role::EVENT_ADMIN,
            ApprovalStage::EVENT_APPROVAL, ApprovalStage::VEHICLE_APPROVAL => Role::ADMIN_APPROVALS,
            ApprovalStage::VP_FINANCE => Role::VP_FINANCE,
            ApprovalStage::VEHICLE_ADMIN => Role::VEHICLE_ADMIN,
            ApprovalStage::OIC_BUDGET => Role::OIC_BUDGET,
            ApprovalStage::SUPER_ADMIN => Role::SUPER_ADMIN,
            default => null,
        };

        if ($role === null) {
            return collect();
        }

        $query = User::query()
            ->where('is_deleted', false)
            ->where('account_status', 'Active')
            ->where('user_id', '!=', $exceptUserId)
            ->whereHas('role', fn ($roles) => $roles->where('slug', $role));

        if ($stage === ApprovalStage::OFFICE_HEAD && $officeId) {
            $query->where('office_id', $officeId);
        }

        return $query->pluck('user_id');
    }

    /**
     * @return list<int>
     */
    private function requester(EventBooking|VehicleBooking $booking, int $exceptUserId): array
    {
        $id = (int) $booking->requested_by_user_id;

        return $id > 0 && $id !== $exceptUserId ? [$id] : [];
    }

    private function actorLabel(User $actor): string
    {
        $actor->loadMissing('role');

        return match ($actor->role?->slug) {
            Role::DEAN_OFFICE_HEAD => 'Unit Head',
            Role::ADVISER => 'Adviser',
            Role::VP_FINANCE => 'Financial Approval',
            Role::EVENT_ADMIN => 'Event Admin',
            Role::VEHICLE_ADMIN => 'Vehicle Admin',
            Role::ADMIN_APPROVALS => 'Budget Approvals',
            Role::OIC_BUDGET => 'OIC, Accounting/Budgeting Office',
            Role::SUPER_ADMIN => 'Super Admin',
            default => 'An approver',
        };
    }

    private function stageLabel(string $stage, EventBooking|VehicleBooking|null $booking = null): string
    {
        if (
            $stage === ApprovalStage::OFFICE_HEAD
            && $booking instanceof EventBooking
            && $booking->isStudentRepublicRequest()
        ) {
            return 'the Adviser';
        }

        return match ($stage) {
            ApprovalStage::OFFICE_HEAD => 'the Office Head / Dean',
            ApprovalStage::EVENT_ADMIN => 'Event Admin',
            ApprovalStage::VEHICLE_ADMIN => 'Vehicle Admin',
            ApprovalStage::EVENT_APPROVAL, ApprovalStage::VEHICLE_APPROVAL => 'Budget Approvals',
            ApprovalStage::VP_FINANCE => 'Financial Approval',
            ApprovalStage::OIC_BUDGET => 'OIC, Accounting/Budgeting Office',
            ApprovalStage::SUPER_ADMIN => 'Super Admin',
            default => 'the next approver',
        };
    }

    private function openingStage(EventBooking|VehicleBooking $booking): string
    {
        $stage = (string) $booking->approval_stage;

        if ($stage !== '') {
            return $stage;
        }

        return $booking instanceof EventBooking
            ? ApprovalStage::openingEventStage((bool) $booking->emergency_bypass)
            : ApprovalStage::openingVehicleStage((bool) $booking->emergency_bypass);
    }

    public function officeFacultyAwaitingApproval(User $faculty, User $actor): void
    {
        $recipients = User::query()
            ->where('is_deleted', false)
            ->where('account_status', 'Active')
            ->whereHas('role', fn ($roles) => $roles
                ->where('slug', Role::SUPER_ADMIN)
                ->where('status', 'active')
                ->where('is_deleted', false))
            ->pluck('user_id');

        $name = trim($faculty->first_name.' '.$faculty->last_name);
        $office = $faculty->office?->office_name;
        $by = trim($actor->first_name.' '.$actor->last_name);

        $this->notify(
            $recipients,
            'account_pending',
            'Office faculty needs approval',
            $by.' added '.$name.($office ? ' ('.$office.')' : '').'. Approve the account before they can sign in.',
            '/users',
        );
    }

    private function firstApproverRole(EventBooking|VehicleBooking|null $booking): string
    {
        if ($booking instanceof EventBooking && $booking->isStudentRepublicRequest()) {
            return Role::ADVISER;
        }

        return Role::DEAN_OFFICE_HEAD;
    }

    private function summary(EventBooking|VehicleBooking $booking): string
    {
        if ($booking instanceof EventBooking) {
            return '“'.$booking->purpose.'”';
        }

        $place = $booking->destination ? ' to '.$booking->destination : '';

        return '“'.$booking->purpose.'”'.$place;
    }

    private function approverLink(string $module): string
    {
        return $module === 'event' ? '/approvals/venues' : '/approvals/vehicles';
    }

    private function requesterLink(string $module): string
    {
        return $module === 'event' ? '/event-bookings' : '/vehicle-bookings';
    }
}
