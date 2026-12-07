import AxiosInstance from "./AxiosInstance";

export interface AuditLogRow {
  audit_log_id: number;
  actor_name: string;
  username: string | null;
  role_name: string | null;
  action: string;
  action_label: string;
  module: string;
  summary: string;
  ip_address: string | null;
  created_at: string | null;
  has_details: boolean;
  link: string | null;
  link_label: string | null;
}

export interface AuditLogDetail extends AuditLogRow {
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface AuditCounts {
  login: number;
  created: number;
  updated: number;
  deleted: number;
}

const AuditLogService = {
  index: (params: { action?: string; module?: string; search?: string; page?: number; per_page?: number }) =>
    AxiosInstance.get<{
      data: AuditLogRow[];
      counts: AuditCounts;
      meta: { current_page: number; last_page: number; per_page: number; total: number };
    }>("/audit-logs", { params }),
  show: (id: number) => AxiosInstance.get<{ data: AuditLogDetail }>(`/audit-logs/${id}`),
};

export default AuditLogService;
