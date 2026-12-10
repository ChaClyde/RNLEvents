import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { FiEdit2, FiLogIn, FiLogOut, FiPlus, FiTrash2 } from "react-icons/fi";
import { Permission } from "../../permissions";
import { usePermissions } from "../../hooks/usePermissions";
import { LazyLoadSpinner, useLoadMoreSentinel } from "../../components/LazyList/useLazyList";
import AuditLogService, {
  type AuditCounts,
  type AuditLogDetail,
  type AuditLogRow,
} from "../../services/AuditLogService";

const ACTIONS = [
  { value: "", label: "All actions" },
  { value: "login", label: "Login" },
  { value: "logout", label: "Logout" },
  { value: "created", label: "Added" },
  { value: "updated", label: "Edited" },
  { value: "deleted", label: "Removed" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

const MODULES = [
  "",
  "Auth",
  "Account",
  "Role",
  "Office",
  "Venue",
  "Event",
  "Driver",
  "Vehicle",
  "Event booking",
  "Vehicle booking",
  "Event approval",
  "Vehicle approval",
  "Announcement",
];

const emptyCounts: AuditCounts = { login: 0, created: 0, updated: 0, deleted: 0 };

const stamp = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

const initial = (name: string) => (name.trim()[0] || "?").toUpperCase();

const pill: Record<string, string> = {
  login: "bg-[#DCFCE7] text-[#15803D]",
  logout: "bg-[#E5E8EF] text-[#5B6678]",
  created: "bg-[#E3EBFF] text-[#1F4FC0]",
  updated: "bg-[#FFF1C2] text-[#7A5600]",
  deleted: "bg-[#FEE2E2] text-[#B91C1C]",
  approved: "bg-[#DCFCE7] text-[#15803D]",
  rejected: "bg-[#FEE2E2] text-[#B91C1C]",
  cancelled: "bg-[#E5E8EF] text-[#5B6678]",
  failed_login: "bg-[#FEE2E2] text-[#B91C1C]",
};

export default function AuditLogsPage() {
  const { can } = usePermissions();
  const [action, setAction] = useState("");
  const [module, setModule] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [counts, setCounts] = useState<AuditCounts>(emptyCounts);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [detail, setDetail] = useState<AuditLogDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const loadingMoreRef = useRef(false);

  const load = useCallback(async () => {
    if (!can(Permission.AUDIT_LOGS_VIEW)) {
      setLoading(false);
      return;
    }
    const appending = page > 1;
    if (appending) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const response = await AuditLogService.index({
        action: action || undefined,
        module: module || undefined,
        search: appliedSearch || undefined,
        page,
        per_page: 15,
      });
      setRows((current) =>
        appending ? [...current, ...response.data.data] : response.data.data,
      );
      setCounts(response.data.counts);
      setMeta(response.data.meta);
    } catch (err) {
      setError(
        isAxiosError(err) && err.response?.status === 403
          ? "You do not have permission to view activity logs."
          : "Unable to load activity logs.",
      );
    } finally {
      setLoading(false);
      setLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, [action, appliedSearch, can, module, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const canLoadMore = !loading && !loadingMore && page < meta.last_page;
  const sentinelRef = useLoadMoreSentinel(canLoadMore, () => {
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setPage((current) => current + 1);
  });

  if (!can(Permission.AUDIT_LOGS_VIEW)) {
    return (
      <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white p-8">
        <h1 className="text-2xl font-bold text-[#1E3A5F]">Activity Logs</h1>
        <p className="mt-2 text-sm text-slate-500">Activity logs are not available for this role.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header
        className="rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
        style={{ backgroundImage: "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)" }}
      >
        <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
          FilSched
        </p>
        <h1 className="mt-1 text-[32px] font-bold leading-[1.15]">Activity Logs</h1>
        <p className="mt-1 text-lg leading-tight text-white">
          Sign-ins, user changes, and event or vehicle bookings, with the full action on View.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={<FiLogIn />} label="Sign-ins" value={counts.login} />
        <Stat icon={<FiPlus />} label="Added" value={counts.created} />
        <Stat icon={<FiEdit2 />} label="Edited" value={counts.updated} />
        <Stat icon={<FiTrash2 />} label="Removed" value={counts.deleted} />
      </div>

      <form
        className="grid gap-3 rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF] md:grid-cols-[1fr_220px_220px]"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setAppliedSearch(search.trim());
        }}
      >
        <input
          className="rounded-xl border border-[#E5E8EF] bg-white px-3 py-2 text-sm text-[#1B3A80] outline-none focus:ring-2 focus:ring-[#FFB800]"
          placeholder="Search activity..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select className="rounded-xl border border-[#E5E8EF] bg-white px-3 py-2 text-sm text-[#1B3A80] outline-none focus:ring-2 focus:ring-[#FFB800]" value={module} onChange={(event) => { setModule(event.target.value); setPage(1); }}>
          {MODULES.map((item) => <option key={item || "all"} value={item}>{item || "All modules"}</option>)}
        </select>
        <select className="rounded-xl border border-[#E5E8EF] bg-white px-3 py-2 text-sm text-[#1B3A80] outline-none focus:ring-2 focus:ring-[#FFB800]" value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }}>
          {ACTIONS.map((item) => <option key={item.value || "all"} value={item.value}>{item.label}</option>)}
        </select>
      </form>

      {error ? <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p> : null}

      <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Date & time</th>
                <th className="px-3 py-2">User</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Module</th>
                <th className="px-3 py-2">Description</th>
                <th className="px-3 py-2">IP</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-3 py-6 text-slate-500" colSpan={9}>Loading activity...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td className="px-3 py-6 text-slate-500" colSpan={9}>No activity has been recorded yet.</td></tr>
              ) : rows.map((row, index) => (
                <tr key={row.audit_log_id} className="border-t border-slate-100">
                  <td className="px-3 py-3 text-slate-500">{index + 1}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-slate-700">{stamp(row.created_at)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E3EBFF] text-xs font-bold text-[#1F4FC0]">
                        {initial(row.actor_name)}
                      </span>
                      <span>
                        <span className="block font-medium text-[#1E3A5F]">{row.actor_name}</span>
                        <span className="block text-xs text-slate-500">{row.username ? `@${row.username}` : ""}</span>
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{row.role_name || "—"}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${pill[row.action] || "bg-slate-100 text-slate-600"}`}>
                      {row.action === "login" ? <FiLogIn /> : null}
                      {row.action === "logout" ? <FiLogOut /> : null}
                      {row.action_label}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{row.module}</td>
                  <td className="px-3 py-3 text-slate-700">{row.summary}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-slate-500">{row.ip_address || "—"}</td>
                  <td className="px-3 py-3 text-right">
                    <div className="flex justify-end gap-3">
                      {row.has_details ? (
                        <button
                          type="button"
                          className="text-sm font-semibold text-[#1E3A5F]"
                          onClick={() => void AuditLogService.show(row.audit_log_id).then((response) => setDetail(response.data.data))}
                        >
                          View
                        </button>
                      ) : null}
                      {row.link ? (
                        <Link to={row.link} className="text-sm font-semibold text-[#1B3A80]">
                          {row.link_label || "Open"}
                        </Link>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 text-sm text-slate-500">
          <p>Showing {rows.length} of {meta.total} records</p>
          {canLoadMore || loadingMore ? (
            <LazyLoadSpinner sentinelRef={sentinelRef} />
          ) : null}
        </div>
      </section>

      {detail ? <DetailModal detail={detail} onClose={() => setDetail(null)} /> : null}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <section className="rounded-[20px] border-l-[7px] border-l-[var(--stat-1)] bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.22)]">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[#4A5568]">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6E6E6] text-[#1B3A80]">{icon}</span>
        {label}
      </p>
      <p className="mt-2 text-4xl font-extrabold leading-none text-[#1B3A80]">{value}</p>
    </section>
  );
}

function DetailModal({ detail, onClose }: { detail: AuditLogDetail; onClose: () => void }) {
  const compare = detail.action === "updated" || detail.action === "deleted";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E3A5F]/40 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-5xl overflow-auto rounded-2xl border border-[#1E3A5F]/15 bg-white p-5 text-[#1E3A5F]" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">{detail.action_label} · {detail.module}</h2>
            <p className="mt-1 text-sm text-slate-500">{detail.actor_name} · {stamp(detail.created_at)}</p>
            <p className="mt-1 text-sm">{detail.summary}</p>
            {detail.link ? (
              <Link to={detail.link} className="mt-2 inline-block text-sm font-semibold text-[#1B3A80]" onClick={onClose}>
                {detail.link_label || "Open record"}
              </Link>
            ) : null}
          </div>
          <button type="button" className="text-sm font-semibold text-slate-500" onClick={onClose}>Close</button>
        </div>
        {compare ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-500">Before</h3>
              <RecordBlock value={detail.before} />
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-500">{detail.action === "deleted" ? "Removed" : "After"}</h3>
              <RecordBlock value={detail.action === "deleted" ? detail.before : detail.after} />
            </section>
          </div>
        ) : (
          <section className="mt-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-500">What was recorded</h3>
            <RecordBlock value={detail.after} />
          </section>
        )}
      </div>
    </div>
  );
}

function RecordBlock({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-slate-500">—</span>;
  }
  if (Array.isArray(value)) {
    return (
      <div className="space-y-1">
        {value.map((item, index) => (
          <div key={index} className="rounded-lg bg-[#F4F7FB] px-3 py-2"><RecordBlock value={item} /></div>
        ))}
      </div>
    );
  }
  if (typeof value === "object") {
    return (
      <dl className="space-y-3 rounded-xl border border-[#1E3A5F]/10 bg-[#F8FAFC] p-3">
        {Object.entries(value as Record<string, unknown>).map(([key, item]) => (
          <div key={key}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{key}</dt>
            <dd className="mt-1 text-sm text-[#1E3A5F]"><RecordBlock value={item} /></dd>
          </div>
        ))}
      </dl>
    );
  }
  return <span>{String(value)}</span>;
}
