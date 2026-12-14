import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  FiActivity,
  FiAlertCircle,
  FiArrowRight,
  FiCheckCircle,
  FiEdit2,
  FiLogIn,
  FiLogOut,
  FiPlus,
  FiSearch,
  FiSlash,
  FiTrash2,
  FiX,
  FiXCircle,
} from "react-icons/fi";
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

/* ---------- shared look (same card language as the dashboard) ---------- */

const CARD =
  "rounded-2xl border border-[#E5E8EF] bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)] dark:border-[#1E40AF]/45 dark:bg-[#0A1640] dark:shadow-none";
const TEXT = "text-[#112138] dark:text-white";
const MUTED = "text-[#5B6678] dark:text-[#9FB0D9]";
const DIVIDER = "border-[#E5E8EF] dark:border-[#1E40AF]/35";
const TILE = "bg-[#E3EBFF] text-[#1B3A80] dark:bg-[#142A6B] dark:text-[#6EA0FF]";
const FIELD =
  "w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2.5 text-sm text-[#1B3A80] outline-none transition placeholder:text-[#8A97B8] focus:border-[#FFB800] focus:ring-2 focus:ring-[#FFB800] dark:border-[#1E40AF]/45 dark:bg-[#071033] dark:text-white dark:placeholder:text-[#6B7BA8]";
const PILL_BUTTON =
  "inline-flex items-center gap-1.5 rounded-full bg-[#E3EBFF] px-3.5 py-1.5 text-xs font-semibold text-[#1B3A80] transition hover:bg-[#d4e0ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] dark:bg-[#0F2461] dark:text-white dark:hover:bg-[#16318A]";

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

const stampParts = (value: string | null) => {
  if (!value) return { date: "—", time: "" };
  const date = new Date(value);
  return {
    date: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    time: date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
  };
};

const initial = (name: string) => (name.trim()[0] || "?").toUpperCase();

const pill: Record<string, string> = {
  login: "bg-[#DCFCE7] text-[#15803D] dark:bg-green-500/15 dark:text-green-300",
  logout: "bg-[#E5E8EF] text-[#5B6678] dark:bg-white/10 dark:text-[#C3CEEE]",
  created: "bg-[#E3EBFF] text-[#1F4FC0] dark:bg-blue-500/20 dark:text-blue-300",
  updated: "bg-[#FFF1C2] text-[#7A5600] dark:bg-[#FFB800]/15 dark:text-[#FFD36B]",
  deleted: "bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/15 dark:text-red-300",
  approved: "bg-[#DCFCE7] text-[#15803D] dark:bg-green-500/15 dark:text-green-300",
  rejected: "bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/15 dark:text-red-300",
  cancelled: "bg-[#E5E8EF] text-[#5B6678] dark:bg-white/10 dark:text-[#C3CEEE]",
  failed_login: "bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/15 dark:text-red-300",
};

const actionIcon: Record<string, ReactNode> = {
  login: <FiLogIn />,
  logout: <FiLogOut />,
  created: <FiPlus />,
  updated: <FiEdit2 />,
  deleted: <FiTrash2 />,
  approved: <FiCheckCircle />,
  rejected: <FiXCircle />,
  cancelled: <FiSlash />,
  failed_login: <FiAlertCircle />,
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

  const openDetail = (row: AuditLogRow) => {
    void AuditLogService.show(row.audit_log_id)
      .then((response) => setDetail(response.data.data))
      .catch(() => setError("Unable to load the details of that record."));
  };

  const filtersActive = Boolean(action || module || appliedSearch);

  const clearFilters = () => {
    setAction("");
    setModule("");
    setSearch("");
    setAppliedSearch("");
    setPage(1);
  };

  if (!can(Permission.AUDIT_LOGS_VIEW)) {
    return (
      <div className={`${CARD} p-8`}>
        <h1 className={`text-2xl font-bold ${TEXT}`}>Activity Logs</h1>
        <p className={`mt-2 text-sm ${MUTED}`}>Activity logs are not available for this role.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Hero */}
      <header
        className="flex flex-col justify-between gap-4 rounded-[28px] px-6 py-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] sm:flex-row sm:items-center sm:px-8 sm:py-7"
        style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
      >
        <div className="min-w-0">
          <p className="text-sm font-extrabold uppercase leading-tight tracking-wide text-[#FFB800] sm:text-base">
            FilSched
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-[1.15] sm:text-[32px]">Activity Logs</h1>
          <p className="mt-1 text-sm leading-snug text-white/90 sm:text-lg">
            Sign-ins, user changes, and event or vehicle bookings, with the full action on View.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15 backdrop-blur-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-lg text-[#FFB800]">
            <FiActivity />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/70">Total records</p>
            <p className="text-2xl font-extrabold leading-none">{meta.total}</p>
          </div>
        </div>
      </header>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={<FiLogIn />} label="Sign-ins" value={counts.login} accent="#2563EB" />
        <Stat icon={<FiPlus />} label="Added" value={counts.created} accent="#22C55E" />
        <Stat icon={<FiEdit2 />} label="Edited" value={counts.updated} accent="#FFB800" />
        <Stat icon={<FiTrash2 />} label="Removed" value={counts.deleted} accent="#F87171" />
      </div>

      {/* Filters */}
      <form
        className={`${CARD} grid gap-3 p-4 sm:p-5 md:grid-cols-[1fr_200px_200px_auto]`}
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setAppliedSearch(search.trim());
        }}
      >
        <div className="relative">
          <FiSearch className={`absolute left-3 top-1/2 -translate-y-1/2 ${MUTED}`} />
          <input
            className={`${FIELD} pl-10`}
            placeholder="Search activity..."
            aria-label="Search activity"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          className={FIELD}
          aria-label="Module"
          value={module}
          onChange={(event) => {
            setModule(event.target.value);
            setPage(1);
          }}
        >
          {MODULES.map((item) => (
            <option key={item || "all"} value={item}>
              {item || "All modules"}
            </option>
          ))}
        </select>

        <select
          className={FIELD}
          aria-label="Action"
          value={action}
          onChange={(event) => {
            setAction(event.target.value);
            setPage(1);
          }}
        >
          {ACTIONS.map((item) => (
            <option key={item.value || "all"} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <button
            type="submit"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-4 py-2.5 text-sm font-bold text-[#112138] transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] focus-visible:ring-offset-2 dark:ring-offset-[#0A1640] md:flex-none"
          >
            <FiSearch size={15} />
            Search
          </button>
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D5DBE6] px-3.5 py-2.5 text-sm font-semibold text-[#5B6678] transition hover:bg-[#F3F5F9] dark:border-[#1E40AF]/45 dark:text-[#C3CEEE] dark:hover:bg-[#0F2461]"
            >
              <FiX size={15} />
              Clear
            </button>
          )}
        </div>
      </form>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}

      {/* Activity list */}
      <section className={`${CARD} overflow-hidden`}>
        <div className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${DIVIDER}`}>
          <h2 className={`text-lg font-bold ${TEXT}`}>Recent activity</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TILE}`}>
            {rows.length} of {meta.total}
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className="h-14 animate-pulse rounded-xl bg-[#F1F4FA] dark:bg-[#0F2461]/60" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <div className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-14 text-center ${DIVIDER}`}>
              <span className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl ${TILE}`}>
                <FiActivity />
              </span>
              <h3 className={`mt-3 font-semibold ${TEXT}`}>
                {filtersActive ? "No matching activity" : "No activity yet"}
              </h3>
              <p className={`mt-1 text-sm ${MUTED}`}>
                {filtersActive
                  ? "Try a different search or clear the filters."
                  : "Actions taken in FilSched will show up here."}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className={`text-[11px] font-bold uppercase tracking-wide ${MUTED}`}>
                    <th className="px-5 py-3">#</th>
                    <th className="px-3 py-3">Date &amp; time</th>
                    <th className="px-3 py-3">User</th>
                    <th className="px-3 py-3">Action</th>
                    <th className="px-3 py-3">Module</th>
                    <th className="px-3 py-3">Description</th>
                    <th className="px-3 py-3">IP</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className={`divide-y ${DIVIDER}`}>
                  {rows.map((row, index) => {
                    const when = stampParts(row.created_at);

                    return (
                      <tr key={row.audit_log_id} className="transition hover:bg-[#F1F4FA] dark:hover:bg-[#0F2461]/40">
                        <td className={`px-5 py-3.5 ${MUTED}`}>{index + 1}</td>
                        <td className="whitespace-nowrap px-3 py-3.5">
                          <p className={`font-medium ${TEXT}`}>{when.date}</p>
                          <p className={`text-xs ${MUTED}`}>{when.time}</p>
                        </td>
                        <td className="px-3 py-3.5">
                          <Actor row={row} />
                        </td>
                        <td className="px-3 py-3.5">
                          <ActionBadge row={row} />
                        </td>
                        <td className="px-3 py-3.5">
                          <ModuleChip name={row.module} />
                        </td>
                        <td className={`max-w-sm px-3 py-3.5 ${TEXT}`}>
                          <p className="line-clamp-2">{row.summary}</p>
                        </td>
                        <td className={`whitespace-nowrap px-3 py-3.5 ${MUTED}`}>{row.ip_address || "—"}</td>
                        <td className="px-5 py-3.5">
                          <RowActions row={row} onView={() => openDetail(row)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className={`divide-y md:hidden ${DIVIDER}`}>
              {rows.map((row) => {
                const when = stampParts(row.created_at);

                return (
                  <li key={row.audit_log_id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <Actor row={row} />
                      <ActionBadge row={row} />
                    </div>
                    <p className={`text-sm ${TEXT}`}>{row.summary}</p>
                    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${MUTED}`}>
                      <ModuleChip name={row.module} />
                      <span>
                        {when.date} · {when.time}
                      </span>
                      {row.ip_address ? <span>IP {row.ip_address}</span> : null}
                    </div>
                    <RowActions row={row} onView={() => openDetail(row)} align="start" />
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className={`border-t px-5 py-4 text-sm ${DIVIDER} ${MUTED}`}>
          <p>
            Showing {rows.length} of {meta.total} records
          </p>
          {canLoadMore || loadingMore ? <LazyLoadSpinner sentinelRef={sentinelRef} /> : null}
        </div>
      </section>

      {detail ? <DetailModal detail={detail} onClose={() => setDetail(null)} /> : null}
    </div>
  );
}

/* ---------- pieces ---------- */

function Stat({
  icon,
  label,
  value,
  accent,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <section
      className={`${CARD} stat-card relative flex items-center justify-between overflow-hidden p-5 pl-6`}
      style={{ "--stat-edge": accent } as React.CSSProperties}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-[7px]" style={{ backgroundColor: accent }} />
      <div>
        <p className={`text-[11px] font-bold uppercase tracking-wide ${MUTED}`}>{label}</p>
        <p className={`mt-2 text-4xl font-extrabold leading-none ${TEXT}`}>{value}</p>
      </div>
      <span className={`stat-icon flex h-11 w-11 items-center justify-center rounded-xl text-lg ${TILE}`}>{icon}</span>
    </section>
  );
}

function Actor({ row }: { row: AuditLogRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${TILE}`}>
        {initial(row.actor_name)}
      </span>
      <span className="min-w-0">
        <span className={`block truncate font-semibold ${TEXT}`}>{row.actor_name}</span>
        <span className={`block truncate text-xs ${MUTED}`}>
          {[row.username ? `@${row.username}` : "", row.role_name].filter(Boolean).join(" · ") || "—"}
        </span>
      </span>
    </div>
  );
}

function ActionBadge({ row }: { row: AuditLogRow }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        pill[row.action] || "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-[#C3CEEE]"
      }`}
    >
      {actionIcon[row.action]}
      {row.action_label}
    </span>
  );
}

function ModuleChip({ name }: { name: string }) {
  return (
    <span className="inline-block whitespace-nowrap rounded-md bg-[#F1F4FA] px-2 py-0.5 text-xs font-medium text-[#1B3A80] dark:bg-[#0F2461] dark:text-[#C3CEEE]">
      {name}
    </span>
  );
}

function RowActions({
  row,
  onView,
  align = "end",
}: {
  row: AuditLogRow;
  onView: () => void;
  align?: "start" | "end";
}) {
  if (!row.has_details && !row.link) return null;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${align === "end" ? "justify-end" : "justify-start"}`}>
      {row.has_details ? (
        <button type="button" onClick={onView} className={PILL_BUTTON}>
          View details
          <FiArrowRight size={13} />
        </button>
      ) : null}
      {row.link ? (
        <Link
          to={row.link}
          className="text-xs font-semibold text-[#1B3A80] hover:underline dark:text-[#6EA0FF]"
        >
          {row.link_label || "Open"}
        </Link>
      ) : null}
    </div>
  );
}

function DetailModal({ detail, onClose }: { detail: AuditLogDetail; onClose: () => void }) {
  const compare = detail.action === "updated" || detail.action === "deleted";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040A22]/60 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Activity details"
        className={`${CARD} max-h-[88vh] w-full max-w-5xl overflow-auto`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`flex items-start justify-between gap-4 border-b p-5 ${DIVIDER}`}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  pill[detail.action] || "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-[#C3CEEE]"
                }`}
              >
                {actionIcon[detail.action]}
                {detail.action_label}
              </span>
              <ModuleChip name={detail.module} />
            </div>
            <p className={`mt-2 text-sm ${MUTED}`}>
              {detail.actor_name} · {stamp(detail.created_at)}
            </p>
            <p className={`mt-1 text-base font-semibold ${TEXT}`}>{detail.summary}</p>
            {detail.link ? (
              <Link
                to={detail.link}
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B3A80] hover:underline dark:text-[#6EA0FF]"
                onClick={onClose}
              >
                {detail.link_label || "Open record"}
                <FiArrowRight size={14} />
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className={`rounded-xl p-2 transition hover:bg-[#F1F4FA] dark:hover:bg-[#0F2461] ${MUTED}`}
          >
            <FiX size={20} />
          </button>
        </div>

        <div className="p-5">
          {compare ? (
            <div className="grid gap-4 md:grid-cols-2">
              <section>
                <h3 className={`mb-2 text-xs font-bold uppercase tracking-wide ${MUTED}`}>Before</h3>
                <RecordBlock value={detail.before} />
              </section>
              <section>
                <h3 className={`mb-2 text-xs font-bold uppercase tracking-wide ${MUTED}`}>
                  {detail.action === "deleted" ? "Removed" : "After"}
                </h3>
                <RecordBlock value={detail.action === "deleted" ? detail.before : detail.after} />
              </section>
            </div>
          ) : (
            <section>
              <h3 className={`mb-2 text-xs font-bold uppercase tracking-wide ${MUTED}`}>What was recorded</h3>
              <RecordBlock value={detail.after} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function RecordBlock({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") {
    return <span className={MUTED}>—</span>;
  }
  if (Array.isArray(value)) {
    return (
      <div className="space-y-1.5">
        {value.map((item, index) => (
          <div key={index} className="audit-record rounded-lg bg-[#F4F7FB] px-3 py-2">
            <RecordBlock value={item} />
          </div>
        ))}
      </div>
    );
  }
  if (typeof value === "object") {
    return (
      <dl className="audit-record space-y-3 rounded-xl border border-[#E5E8EF] bg-[#F8FAFC] p-3">
        {Object.entries(value as Record<string, unknown>).map(([key, item]) => (
          <div key={key}>
            <dt className={`text-[11px] font-bold uppercase tracking-wide ${MUTED}`}>{key}</dt>
            <dd className={`mt-1 break-words text-sm ${TEXT}`}>
              <RecordBlock value={item} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return <span>{String(value)}</span>;
}