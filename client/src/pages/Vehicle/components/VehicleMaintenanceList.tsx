import { useMemo, useState, type FC, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  CalendarClock,
  Plus,
  RefreshCw,
  Search,
  Truck,
  Wrench,
} from "lucide-react";

import Spinner from "../../../components/Spinner/Spinner";
import type { VehicleColumns } from "../../../interfaces/VehicleColumns";
import type {
  MaintenancePhase,
  MaintenanceStatus,
  VehicleMaintenanceColumns,
} from "../../../interfaces/VehicleMaintenanceColumns";
import {
  formatDateRange,
  getMaintenancePhaseLabel,
  getMaintenancePhaseStyle,
  MAINTENANCE_PHASE_OPTIONS,
} from "../../../interfaces/VehicleHelpers";

interface VehicleMaintenanceListProps {
  records: VehicleMaintenanceColumns[];
  vehicles: VehicleColumns[];
  loading: boolean;
  busyId: number | null;
  onAdd: () => void;
  onEdit: (record: VehicleMaintenanceColumns) => void;
  onDelete: (record: VehicleMaintenanceColumns) => void;
  onStatusChange: (
    record: VehicleMaintenanceColumns,
    status: MaintenanceStatus,
  ) => void;
  onRefresh?: () => void;
}

const ITEMS_PER_PAGE = 10;

// Palette taken from the top header / dashboard banner
const GRADIENT = "linear-gradient(90deg, #112138 0%, #2E5A99 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const PAGE_BUTTON =
  "rounded-lg border border-[#C9D6EE] bg-white px-3 py-2 text-sm font-medium text-[#1B3A80] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-40";

const actionClass =
  "inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40";

const VehicleMaintenanceList: FC<VehicleMaintenanceListProps> = ({
  records,
  vehicles,
  loading,
  busyId,
  onAdd,
  onEdit,
  onDelete,
  onStatusChange,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState<"all" | MaintenancePhase>(
    "all",
  );
  const [currentPage, setCurrentPage] = useState(1);

  const filteredRecords = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return records.filter((record) => {
      const matchesSearch =
        query === "" ||
        record.reason.toLowerCase().includes(query) ||
        (record.notes ?? "").toLowerCase().includes(query) ||
        (record.vehicle?.vehicle_name ?? "").toLowerCase().includes(query) ||
        (record.vehicle?.plate_number ?? "").toLowerCase().includes(query);

      const matchesVehicle =
        vehicleFilter === "all" || String(record.vehicle_id) === vehicleFilter;

      const matchesPhase =
        phaseFilter === "all" || record.phase === phaseFilter;

      return matchesSearch && matchesVehicle && matchesPhase;
    });
  }, [records, searchQuery, vehicleFilter, phaseFilter]);

  const countOf = (phase: MaintenancePhase) =>
    records.filter((record) => record.phase === phase).length;

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRecords.length / ITEMS_PER_PAGE),
  );
  const page = Math.min(currentPage, totalPages);

  const paginatedRecords = filteredRecords.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE,
  );

  const resetPage = () => setCurrentPage(1);

  return (
    <div className="space-y-6">
      {/* BANNER (same as the dashboard banner) */}
      <header
        className="flex flex-col gap-4 rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] lg:flex-row lg:items-center lg:justify-between"
        style={{
          backgroundImage: "linear-gradient(90deg, #2E5A99 0%, #101F35 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            Maintenance Sheet
          </h1>
          <p className="max-w-xl text-lg leading-tight text-white">
            Schedule the days a vehicle is out of service. Requesters are told
            it isn't available on those dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/vehicles"
            className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
          >
            <Truck size={16} aria-hidden="true" />
            Vehicles
          </Link>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-3 rounded-full bg-white py-3 pl-3 pr-6 text-sm font-bold text-[#1B3A80] shadow-sm transition hover:bg-[#F1F4FA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2F63D4] text-white">
              <RefreshCw size={14} aria-hidden="true" />
            </span>
            Refresh
          </button>
        </div>
      </header>

      {/* Stats (same cards as the dashboard) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          label="Ongoing now"
          value={countOf("ongoing")}
          icon={<Wrench size={18} />}
          edge="#F5C400"
        />
        <StatCard
          label="Upcoming"
          value={countOf("upcoming")}
          icon={<CalendarClock size={18} />}
          edge="#2F4FC0"
        />
        <StatCard
          label="Overdue (not marked done)"
          value={countOf("overdue")}
          icon={<CalendarClock size={18} />}
          edge="#C62828"
        />
      </div>

      {/* Filters */}
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF] lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A97B8]"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Search reason, notes, vehicle or plate..."
            aria-label="Search maintenance"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              resetPage();
            }}
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={vehicleFilter}
          onChange={(e) => {
            setVehicleFilter(e.target.value);
            resetPage();
          }}
          aria-label="Filter by vehicle"
          className={FIELD}
        >
          <option value="all">All Vehicles</option>
          {vehicles.map((vehicle) => (
            <option key={vehicle.vehicle_id} value={vehicle.vehicle_id}>
              {vehicle.vehicle_name} ({vehicle.plate_number})
            </option>
          ))}
        </select>

        <select
          value={phaseFilter}
          onChange={(e) => {
            setPhaseFilter(e.target.value as "all" | MaintenancePhase);
            resetPage();
          }}
          aria-label="Filter by status"
          className={FIELD}
        >
          <option value="all">All Status</option>
          {MAINTENANCE_PHASE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] lg:ml-auto"
        >
          <Plus size={16} aria-hidden="true" />
          Schedule Maintenance
        </button>
      </section>

      {/* Sheet */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="md" />
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Wrench size={36} className="mx-auto mb-3 text-[#8A97B8]" />
            <h3 className="font-semibold text-[#112138]">
              No maintenance records found
            </h3>
            <p className="mt-1 text-sm text-[#5B6678]">
              Try adjusting your search or filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-190 text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4">Vehicle</th>
                    <th className="px-5 py-4">Maintenance</th>
                    <th className="px-5 py-4">Dates</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {paginatedRecords.map((record) => {
                    const busy = busyId === record.maintenance_id;
                    const isScheduled = record.status === "scheduled";

                    return (
                      <tr
                        key={record.maintenance_id}
                        className={`transition hover:bg-[#F5F8FF] ${
                          record.phase === "overdue" ? "bg-[#FEF6F6]" : ""
                        }`}
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-[#112138]">
                            {record.vehicle?.vehicle_name ??
                              "Vehicle unavailable"}
                          </p>
                          <p className="text-xs tracking-wide text-[#5B6678]">
                            {record.vehicle?.plate_number}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-[#112138]">
                            {record.reason}
                          </p>
                          {record.notes && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-[#8A97B8]">
                              {record.notes}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 text-[#5B6678]">
                          {formatDateRange(record.date_start, record.date_end)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${getMaintenancePhaseStyle(
                              record.phase,
                            )}`}
                          >
                            {getMaintenancePhaseLabel(record.phase)}
                          </span>

                          {record.phase === "overdue" && (
                            <p className="mt-1 text-[11px] text-[#B91C1C]">
                              End date passed. Mark it done.
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-wrap justify-end gap-2">
                            {isScheduled ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => onEdit(record)}
                                  className={`${actionClass} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    onStatusChange(record, "completed")
                                  }
                                  className={`${actionClass} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                                >
                                  Mark done
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    onStatusChange(record, "cancelled")
                                  }
                                  className={`${actionClass} border-[#D3D9E6] bg-[#EDF0F5] text-[#5B6678] hover:bg-[#E3EBFF]`}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  onStatusChange(record, "scheduled")
                                }
                                className={`${actionClass} border-[#F0DC8C] bg-[#FFF1C2] text-[#7A5600] hover:bg-[#FFE89A]`}
                              >
                                Reopen
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onDelete(record)}
                              className={`${actionClass} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col justify-between gap-3 border-t border-[#E5E8EF] px-5 py-4 sm:flex-row sm:items-center">
                <p className="text-sm text-[#5B6678]">
                  Showing {(page - 1) * ITEMS_PER_PAGE + 1}–
                  {Math.min(page * ITEMS_PER_PAGE, filteredRecords.length)} of{" "}
                  {filteredRecords.length} records
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(Math.max(page - 1, 1))}
                    disabled={page === 1}
                    className={PAGE_BUTTON}
                  >
                    Previous
                  </button>

                  <span className="px-2 text-sm text-[#5B6678]">
                    Page {page} of {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage(Math.min(page + 1, totalPages))
                    }
                    disabled={page === totalPages}
                    className={PAGE_BUTTON}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

// Dashboard-style stat card: colored left edge, big number, icon chip
interface StatCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  edge: string;
}

const StatCard: FC<StatCardProps> = ({ label, value, icon, edge }) => (
  <article
    className="flex min-h-28 items-center justify-between gap-4 rounded-[20px] border-l-[7px] bg-white py-4 pl-5 pr-5 font-['Nunito',ui-sans-serif,system-ui,sans-serif] shadow-[0_6px_10px_rgba(0,0,0,0.22)]"
    style={{ borderLeftColor: edge }}
  >
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase leading-snug tracking-wide text-[#4A5568]">
        {label}
      </p>
      <p className="mt-1 text-4xl font-extrabold leading-none tabular-nums text-[#1B3A80]">
        {value}
      </p>
    </div>

    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6E6E6] text-[#1B3A80]">
      {icon}
    </span>
  </article>
);

export default VehicleMaintenanceList;