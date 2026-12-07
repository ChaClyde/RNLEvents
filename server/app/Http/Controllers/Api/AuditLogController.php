<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request)
    {
        $validated = $request->validate([
            'action' => ['nullable', 'string', 'max:40'],
            'module' => ['nullable', 'string', 'max:80'],
            'search' => ['nullable', 'string', 'max:120'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = AuditLog::query()->orderByDesc('created_at')->orderByDesc('audit_log_id');

        if (! empty($validated['action'])) {
            $query->where('action', $validated['action']);
        }

        if (! empty($validated['module'])) {
            $query->where('module', $validated['module']);
        }

        if (! empty($validated['search'])) {
            $term = '%'.$validated['search'].'%';
            $query->where(function ($inner) use ($term) {
                $inner->where('actor_name', 'like', $term)
                    ->orWhere('module', 'like', $term)
                    ->orWhere('summary', 'like', $term);
            });
        }

        $page = $query->paginate($validated['per_page'] ?? 15);

        return response()->json([
            'message' => 'Audit logs loaded.',
            'data' => collect($page->items())->map(fn (AuditLog $log) => $this->row($log))->values(),
            'counts' => [
                'login' => AuditLog::query()->where('action', 'login')->count(),
                'created' => AuditLog::query()->where('action', 'created')->count(),
                'updated' => AuditLog::query()->where('action', 'updated')->count(),
                'deleted' => AuditLog::query()->where('action', 'deleted')->count(),
            ],
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function show(int $auditLog)
    {
        $log = AuditLog::query()->findOrFail($auditLog);

        return response()->json([
            'message' => 'Audit log loaded.',
            'data' => [
                ...$this->row($log),
                'before' => $log->before,
                'after' => $log->after,
            ],
        ]);
    }

    private function row(AuditLog $log): array
    {
        return [
            'audit_log_id' => $log->audit_log_id,
            'actor_name' => $log->actor_name ?: 'Unknown',
            'username' => $log->username,
            'role_name' => $log->role_name,
            'action' => $log->action,
            'action_label' => $this->actionLabel($log->action),
            'module' => $log->module,
            'summary' => $log->summary,
            'ip_address' => $log->ip_address,
            'created_at' => $log->created_at?->toIso8601String(),
            'has_details' => filled($log->before) || filled($log->after),
            'link' => $this->recordLink($log),
            'link_label' => $this->recordLabel($log),
        ];
    }

    private function recordLink(AuditLog $log): ?string
    {
        $path = match ($log->module) {
            'Event booking' => '/event-bookings',
            'Event approval' => '/approvals/venues',
            'Vehicle booking' => '/vehicle-bookings',
            'Vehicle approval' => '/approvals/vehicles',
            'Account' => '/users',
            'Role' => '/roles',
            'Office' => '/offices',
            'Venue' => '/venues',
            'Event' => '/events',
            'Vehicle' => '/vehicles',
            'Driver' => '/drivers',
            'Announcement' => '/announcements',
            default => null,
        };

        if ($path === null) {
            return null;
        }

        $bookingModules = ['Event booking', 'Event approval', 'Vehicle booking', 'Vehicle approval'];
        if (in_array($log->module, $bookingModules, true) && filled($log->subject_id)) {
            return $path.'?booking='.$log->subject_id;
        }

        return $path;
    }

    private function recordLabel(AuditLog $log): ?string
    {
        return match ($log->module) {
            'Event booking', 'Event approval' => 'Open event booking',
            'Vehicle booking', 'Vehicle approval' => 'Open vehicle booking',
            'Account' => 'Open users',
            'Role' => 'Open roles',
            'Office' => 'Open offices',
            'Venue' => 'Open venues',
            'Event' => 'Open events',
            'Vehicle' => 'Open vehicles',
            'Driver' => 'Open drivers',
            'Announcement' => 'Open announcements',
            default => null,
        };
    }

    /**
     * @return list<array{field: string, before: mixed, after: mixed}>
     */
    private function changes(AuditLog $log): array
    {
        $before = $log->before ?? [];
        $after = $log->after ?? [];
        $keys = array_values(array_unique([...array_keys($before), ...array_keys($after)]));

        return array_map(fn (string $key) => [
            'field' => ucfirst(str_replace('_', ' ', $key)),
            'before' => $before[$key] ?? null,
            'after' => $after[$key] ?? null,
        ], $keys);
    }

    private function actionLabel(string $action): string
    {
        return match ($action) {
            'created' => 'Added',
            'updated' => 'Edited',
            'deleted' => 'Removed',
            'login' => 'Login',
            'logout' => 'Logout',
            'failed_login' => 'Failed login',
            'approved' => 'Approved',
            'rejected' => 'Rejected',
            'cancelled' => 'Cancelled',
            default => ucfirst(str_replace('_', ' ', $action)),
        };
    }
}
