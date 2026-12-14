import { useCallback, useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { Permission, RoleSlug } from "../../permissions";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { LazyLoadSpinner, useLoadMoreSentinel } from "../../components/LazyList/useLazyList";
import BookingHistoryService, {
  type BookingHistoryRow,
  type BookingHistorySummary,
} from "../../services/BookingHistoryService";
import EventBookingService from "../../services/EventBookingService";
import VehicleBookingService from "../../services/VehicleBookingService";
import EventBookingView from "../EventBooking/components/EventBookingView";
import VehicleBookingView from "../VehicleBooking/components/VehicleBookingView";
import type { EventBookingColumns } from "../../interfaces/EventBookingColumns";
import type { VehicleBooking } from "../../interfaces/VehicleBookingColumns";

const emptySummary: BookingHistorySummary = {
  events_approved: 0,
  events_rejected: 0,
  vehicles_approved: 0,
  vehicles_rejected: 0,
};

type HistoryAccess = {
  events: boolean;
  vehicles: boolean;
  mode: "overall" | "booking" | "approval";
};

const historyAccess = (slug?: string | null): HistoryAccess => {
  switch (slug) {
    case RoleSlug.SUPER_ADMIN:
      return { events: true, vehicles: true, mode: "overall" };
    case RoleSlug.FACULTY_STAFF:
      return { events: true, vehicles: true, mode: "booking" };
    case RoleSlug.STUDENT_REPUBLIC:
      return { events: true, vehicles: false, mode: "booking" };
    case RoleSlug.DEAN_OFFICE_HEAD:
    case RoleSlug.ADMIN_APPROVALS:
      return { events: true, vehicles: true, mode: "approval" };
    case RoleSlug.ADVISER:
    case RoleSlug.VP_FINANCE:
    case RoleSlug.EVENT_ADMIN:
      return { events: true, vehicles: false, mode: "approval" };
    case RoleSlug.VEHICLE_ADMIN:
    case RoleSlug.OIC_BUDGET:
      return { events: false, vehicles: true, mode: "approval" };
    default:
      return { events: false, vehicles: false, mode: "booking" };
  }
};

const historyCopy = (access: HistoryAccess): string => {
  if (access.mode === "overall") {
    return "Approved and rejected event and vehicle bookings. Pending requests stay in the approval queue.";
  }

  if (access.mode === "approval") {
    if (access.events && access.vehicles) {
      return "Event and vehicle bookings you approved or rejected.";
    }
    return access.events
      ? "Event bookings you approved or rejected."
      : "Vehicle bookings you approved or rejected.";
  }

  if (access.events && access.vehicles) {
    return "Approved and rejected event and vehicle bookings you requested.";
  }

  return "Approved and rejected event bookings you requested.";
};

const BookingHistoryPage = () => {
  const { can } = usePermissions();
  const { user } = useAuth();
  const access = historyAccess(user?.role?.slug);
  const [module, setModule] = useState<"events" | "vehicles">(
    access.events ? "events" : "vehicles",
  );
  const [status, setStatus] = useState<"" | "approved" | "rejected">("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<BookingHistoryRow[]>([]);
  const [summary, setSummary] = useState<BookingHistorySummary>(emptySummary);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const loadingMoreRef = useRef(false);
  const [viewError, setViewError] = useState("");
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [eventBooking, setEventBooking] = useState<EventBookingColumns | null>(null);
  const [vehicleBooking, setVehicleBooking] = useState<VehicleBooking | null>(null);

  const loadHistory = useCallback(async () => {
    if (!can(Permission.SYSTEM_HISTORY_VIEW)) {
      setLoading(false);
      return;
    }

    const appending = page > 1;
    if (appending) setLoadingMore(true);
    else setLoading(true);
    setError("");

    try {
      const response = await BookingHistoryService.index({
        module,
        status,
        search: appliedSearch,
        page,
        per_page: 15,
      });
      setRows((current) =>
        appending ? [...current, ...response.data.data] : response.data.data,
      );
      setSummary(response.data.summary);
      setMeta(response.data.meta);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 403) {
        setError("You do not have permission to view booking history.");
      } else {
        setError("Unable to load booking history. Please try again.");
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, [appliedSearch, can, module, page, status]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Auto-search: apply the typed text shortly after the user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = search.trim();
      if (next === appliedSearch) return;
      setAppliedSearch(next);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search, appliedSearch]);

  const canLoadMore = !loading && !loadingMore && page < meta.last_page;
  const sentinelRef = useLoadMoreSentinel(canLoadMore, () => {
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setPage((current) => current + 1);
  });

  useEffect(() => {
    if (module === "events" && !access.events && access.vehicles) {
      setModule("vehicles");
      setPage(1);
    }
    if (module === "vehicles" && !access.vehicles && access.events) {
      setModule("events");
      setPage(1);
    }
  }, [access.events, access.vehicles, module]);

  const openBooking = async (row: BookingHistoryRow) => {
    setViewError("");
    setOpeningId(row.id);
    try {
      if (row.module === "event") {
        const response = await EventBookingService.getEventBooking(row.id);
        setEventBooking(response.data.data);
        return;
      }
      const response = await VehicleBookingService.getById(row.id);
      setVehicleBooking(response.data);
    } catch {
      setViewError("Unable to open this booking.");
    } finally {
      setOpeningId(null);
    }
  };

  if (!can(Permission.SYSTEM_HISTORY_VIEW)) {
    return (
      <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white p-8 dark:border-slate-700 dark:bg-slate-900">
        <h1 className="text-2xl font-bold text-[#1E3A5F] dark:text-white">
          Booking History
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Booking history is not available for this role.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header card */}
      <header
        className="rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
        style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
      >
        <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
          FilSched
        </p>
        <h1 className="mt-1 text-[32px] font-bold leading-[1.15]">
          {access.mode === "approval" ? "Approval History" : "Booking History"}
        </h1>
        <p className="mt-1 text-lg leading-tight text-white">{historyCopy(access)}</p>
      </header>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {access.events && (
          <>
            <SummaryCard label="Approved events" value={summary.events_approved} tone="approved" />
            <SummaryCard label="Rejected events" value={summary.events_rejected} tone="rejected" />
          </>
        )}
        {access.vehicles && (
          <>
            <SummaryCard label="Approved trips" value={summary.vehicles_approved} tone="approved" />
            <SummaryCard label="Rejected trips" value={summary.vehicles_rejected} tone="rejected" />
          </>
        )}
      </div>

      {/* Tabs + filter bar */}
      <section className="rounded-3xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.08)] ring-1 ring-[#E5E8EF]">
        {access.events && access.vehicles ? (
          <div className="history-tabs flex flex-wrap gap-2 rounded-2xl bg-[#E8EEF8] p-1.5">
            {(
              [
                ["events", "Event bookings"],
                ["vehicles", "Vehicle bookings"],
              ] as const
            )
              .filter(([value]) => access[value])
              .map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setModule(value);
                    setPage(1);
                  }}
                  className={`flex-1 rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                    module === value
                      ? "text-white shadow-md"
                      : "history-tab-idle text-[#1B3A80] hover:bg-white"
                  }`}
                  style={
                    module === value
                      ? { backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }
                      : undefined
                  }
                >
                  {label}
                </button>
              ))}
          </div>
        ) : null}
        <div className={`grid gap-3 md:grid-cols-3 ${access.events && access.vehicles ? "mt-4" : ""}`}>
          <label className="text-xs font-bold uppercase tracking-wide text-[#1B3A80]">
            Status
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "" | "approved" | "rejected");
                setPage(1);
              }}
              className="mt-1 w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-[#1B3A80] outline-none focus:border-[#2a5298] focus:ring-2 focus:ring-[#FFB800]"
            >
              <option value="">Approved and rejected</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <label className="text-xs font-bold uppercase tracking-wide text-[#1B3A80] md:col-span-2">
            Search
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                module === "events"
                  ? "Purpose, requester, office, or venue"
                  : "Purpose, requester, destination, vehicle, or driver"
              }
              className="mt-1 w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-[#1B3A80] outline-none focus:border-[#2a5298] focus:ring-2 focus:ring-[#FFB800]"
            />
          </label>
        </div>
      </section>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
      {viewError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {viewError}
        </p>
      ) : null}

      {/* Table card */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-[0_6px_16px_rgba(0,37,131,0.10)] ring-1 ring-[#E5E8EF]">
        <div className="flex items-center justify-between px-6 py-4">
          <h2 className="text-base font-bold text-[#002583]">
            {module === "events" ? "Event booking history" : "Vehicle booking history"}
          </h2>
          <span className="history-count rounded-full bg-[#F3F5FA] px-3 py-1 text-xs font-bold text-[#1B3A80]">
            {meta.total} {meta.total === 1 ? "record" : "records"}
          </span>
        </div>
        {loading ? (
          <p className="px-6 pb-8 pt-2 text-sm text-slate-500">Loading booking history...</p>
        ) : rows.length === 0 ? (
          <p className="px-6 pb-8 pt-2 text-sm text-slate-500">
            No approved or rejected bookings match this history.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead
                className="text-xs font-bold uppercase tracking-wider text-white"
                style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
              >
                <tr>
                  <th className="px-5 py-4">Purpose</th>
                  <th className="px-5 py-4">Requester</th>
                  <th className="px-5 py-4">Office</th>
                  <th className="px-5 py-4">
                    {module === "events" ? "Venue" : "Destination"}
                  </th>
                  {module === "vehicles" ? (
                    <>
                      <th className="px-5 py-4">Vehicle</th>
                      <th className="px-5 py-4">Driver</th>
                    </>
                  ) : null}
                  <th className="px-5 py-4">Schedule</th>
                  <th className="px-5 py-4 text-center">Status</th>
                  <th className="px-5 py-4">Recorded</th>
                  <th className="px-5 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((row) => (
                  <tr
                    key={`${row.module}-${row.id}`}
                    className="transition hover:bg-[#F3F7FF]"
                  >
                    <td className="px-5 py-4 font-bold text-[#1B3A80] dark:text-slate-100">
                      {row.purpose}
                      {row.remarks ? (
                        <p className="mt-1 text-xs font-normal text-slate-500">
                          {row.remarks}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-4 text-slate-700">{row.requested_by}</td>
                    <td className="px-5 py-4 text-slate-700">{row.office ?? "—"}</td>
                    <td className="px-5 py-4 text-slate-700">{row.place ?? "—"}</td>
                    {module === "vehicles" ? (
                      <>
                        <td className="px-5 py-4 text-slate-700">{row.vehicle ?? "—"}</td>
                        <td className="px-5 py-4 text-slate-700">{row.driver ?? "—"}</td>
                      </>
                    ) : null}
                    <td className="px-5 py-4 text-slate-700">
                      {row.date_start ?? "—"}
                      {row.date_end && row.date_end !== row.date_start
                        ? ` to ${row.date_end}`
                        : ""}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-xs font-bold capitalize ${
                          row.status === "approved"
                            ? "bg-green-100 text-green-700"
                            : row.status === "rejected"
                              ? "bg-red-100 text-red-600"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-700">{row.updated_at ?? "—"}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-center">
                        <button
                          type="button"
                          title="View booking"
                          disabled={openingId === row.id}
                          onClick={() => void openBooking(row)}
                          className="flex h-9 min-w-9 items-center justify-center rounded-lg bg-green-100 px-2 text-green-600 transition hover:bg-green-200 disabled:opacity-50"
                        >
                          {openingId === row.id ? (
                            <span className="text-xs font-semibold">Opening...</span>
                          ) : (
                            <EyeIcon />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-slate-100 px-6 py-4 text-sm text-slate-500">
          <p>
            Showing {rows.length} of {meta.total} records
          </p>
          {canLoadMore || loadingMore ? (
            <LazyLoadSpinner sentinelRef={sentinelRef} />
          ) : null}
        </div>
      </section>

      {eventBooking ? (
        <EventBookingView
          booking={eventBooking}
          onClose={() => setEventBooking(null)}
        />
      ) : null}
      {vehicleBooking ? (
        <VehicleBookingView
          isOpen
          booking={vehicleBooking}
          canApprove={false}
          canCancel={false}
          canAssign={false}
          onClose={() => setVehicleBooking(null)}
          onApprove={() => undefined}
          onReject={() => undefined}
          onCancelBooking={() => undefined}
          onAssign={() => undefined}
        />
      ) : null}
    </div>
  );
};

/* ---------- small presentational pieces ---------- */

const SummaryCard = ({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "approved" | "rejected";
}) => {
  const approved = tone === "approved";
  return (
    <section
      className={`flex items-center justify-between rounded-[20px] border-l-[7px] bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.22)] ${
        approved ? "border-l-green-500" : "border-l-red-500"
      }`}
    >
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#4A5568]">{label}</p>
        <p className="mt-2 text-4xl font-extrabold leading-none text-[#1B3A80]">{value}</p>
      </div>
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-xl ${
          approved ? "bg-green-100 text-green-600" : "bg-red-100 text-red-500"
        }`}
      >
        {approved ? <CheckIcon /> : <CrossIcon />}
      </div>
    </section>
  );
};

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const CheckIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12 3 3 5-6" />
  </svg>
);

const CrossIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="12" r="9" />
    <path d="m9 9 6 6M15 9l-6 6" />
  </svg>
);

const EyeIcon = () => (
  <svg {...iconProps} width={16} height={16}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export default BookingHistoryPage;