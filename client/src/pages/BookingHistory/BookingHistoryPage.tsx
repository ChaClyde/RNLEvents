import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { Permission, RoleSlug } from "../../permissions";
import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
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
  const [error, setError] = useState("");
  const [viewError, setViewError] = useState("");
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [eventBooking, setEventBooking] = useState<EventBookingColumns | null>(null);
  const [vehicleBooking, setVehicleBooking] = useState<VehicleBooking | null>(null);

  const loadHistory = useCallback(async () => {
    if (!can(Permission.SYSTEM_HISTORY_VIEW)) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await BookingHistoryService.index({
        module,
        status,
        search: appliedSearch,
        page,
        per_page: 10,
      });
      setRows(response.data.data);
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
    }
  }, [appliedSearch, can, module, page, status]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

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
      <header
        className="rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
        style={{ backgroundImage: "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)" }}
      >
        <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
          FilSched
        </p>
        <h1 className="mt-1 text-[32px] font-bold leading-[1.15]">
          {access.mode === "approval" ? "Approval History" : "Booking History"}
        </h1>
        <p className="mt-1 text-lg leading-tight text-white">{historyCopy(access)}</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {access.events && (
          <>
            <SummaryCard label="Approved events" value={summary.events_approved} />
            <SummaryCard label="Rejected events" value={summary.events_rejected} />
          </>
        )}
        {access.vehicles && (
          <>
            <SummaryCard label="Approved trips" value={summary.vehicles_approved} />
            <SummaryCard label="Rejected trips" value={summary.vehicles_rejected} />
          </>
        )}
      </div>

      <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
        {access.events && access.vehicles ? (
        <div className="flex flex-wrap gap-2">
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
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                module === value
                  ? "bg-[#002583] text-white"
                  : "border border-[#E5E8EF] bg-white text-[#1B3A80]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        ) : null}
        <div className={`grid gap-3 md:grid-cols-3 ${access.events && access.vehicles ? "mt-4" : ""}`}>
          <label className="text-sm font-semibold text-[#1B3A80]">
            Status
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "" | "approved" | "rejected");
                setPage(1);
              }}
              className="mt-1 w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2 text-[#1B3A80] outline-none focus:ring-2 focus:ring-[#FFB800]"
            >
              <option value="">Approved and rejected</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-[#1B3A80] md:col-span-2">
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
              className="mt-1 w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2 text-[#1B3A80] outline-none focus:ring-2 focus:ring-[#FFB800]"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => {
            setAppliedSearch(search.trim());
            setPage(1);
          }}
          className="mt-4 rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-bold text-[#112138]"
        >
          Search
        </button>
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

      <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
        <h2 className="text-base font-semibold text-[#002583]">
          {module === "events" ? "Event booking history" : "Vehicle booking history"}
        </h2>
        {loading ? (
          <p className="mt-6 text-sm text-slate-500">Loading booking history...</p>
        ) : rows.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">
            No approved or rejected bookings match this history.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2">Purpose</th>
                  <th className="px-3 py-2">Requester</th>
                  <th className="px-3 py-2">Office</th>
                  <th className="px-3 py-2">
                    {module === "events" ? "Venue" : "Destination"}
                  </th>
                  {module === "vehicles" ? (
                    <>
                      <th className="px-3 py-2">Vehicle</th>
                      <th className="px-3 py-2">Driver</th>
                    </>
                  ) : null}
                  <th className="px-3 py-2">Schedule</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Recorded</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={`${row.module}-${row.id}`}
                    className="border-t border-slate-100 dark:border-slate-800"
                  >
                    <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-100">
                      {row.purpose}
                      {row.remarks ? (
                        <p className="mt-1 text-xs font-normal text-slate-500">
                          {row.remarks}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">{row.requested_by}</td>
                    <td className="px-3 py-2">{row.office ?? "—"}</td>
                    <td className="px-3 py-2">{row.place ?? "—"}</td>
                    {module === "vehicles" ? (
                      <>
                        <td className="px-3 py-2">{row.vehicle ?? "—"}</td>
                        <td className="px-3 py-2">{row.driver ?? "—"}</td>
                      </>
                    ) : null}
                    <td className="px-3 py-2">
                      {row.date_start ?? "—"}
                      {row.date_end && row.date_end !== row.date_start
                        ? ` to ${row.date_end}`
                        : ""}
                    </td>
                    <td className="px-3 py-2 capitalize">{row.status}</td>
                    <td className="px-3 py-2">{row.updated_at ?? "—"}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        disabled={openingId === row.id}
                        onClick={() => void openBooking(row)}
                        className="text-sm font-semibold text-[#1E3A5F] disabled:opacity-50"
                      >
                        {openingId === row.id ? "Opening..." : "View"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
          <span>
            Page {meta.current_page} of {meta.last_page} · {meta.total} records
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={meta.current_page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-lg border border-[#1E3A5F]/20 px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={meta.current_page >= meta.last_page}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-[#1E3A5F]/20 px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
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

const SummaryCard = ({ label, value }: { label: string; value: number }) => (
  <section className="rounded-[20px] border-l-[7px] border-l-[var(--stat-1)] bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.22)]">
    <p className="text-[11px] font-bold uppercase tracking-wide text-[#4A5568]">{label}</p>
    <p className="mt-2 text-4xl font-extrabold leading-none text-[#1B3A80]">{value}</p>
  </section>
);

export default BookingHistoryPage;
