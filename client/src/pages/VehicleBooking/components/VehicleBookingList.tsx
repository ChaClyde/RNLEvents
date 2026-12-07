import React, {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  Download,
  Eye,
  Hourglass,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import Spinner from "../../../components/Spinner/Spinner";
import type { VehicleBooking } from "../../../interfaces/VehicleBookingColumns";

import {
  formatVehicleBookingDate,
  getVehicleStageLabel,
  getVehicleStatusLabel,
  getVehicleStatusStyle,
  isRequesterEditable,
} from "../../../interfaces/VehicleBookingHelpers";

type VehicleBookingStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "returned";

type VehicleApprovalStage =
  | "office_head"
  | "vehicle_approval"
  | "vehicle_admin"
  | "super_admin";

interface VehicleBookingListProps {
  bookings: VehicleBooking[];
  loading?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onView: (booking: VehicleBooking) => void;
  onEdit: (booking: VehicleBooking) => void;
  onDelete: (booking: VehicleBooking) => void;
  // Optional, same as the Event Booking list
  error?: string;
  onAdd?: () => void;
  addLabel?: string;
  onRefresh?: () => void;
}

const ITEMS_PER_PAGE = 10;

// Palette taken from the top header / dashboard banner
const GRADIENT =
  "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const PAGE_BUTTON =
  "rounded-lg border border-[#C9D6EE] bg-white px-3 py-2 text-sm font-medium text-[#1B3A80] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-40";

const ROW_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";

const VehicleBookingList: React.FC<VehicleBookingListProps> = ({
  bookings,
  loading = false,
  canEdit = false,
  canDelete = false,
  onView,
  onEdit,
  onDelete,
  error,
  onAdd,
  addLabel = "Add Booking",
  onRefresh,
}) => {
  // Filters
  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState<
    VehicleBookingStatus | "all"
  >("all");

  const [stageFilter, setStageFilter] = useState<VehicleApprovalStage | "all">(
    "all",
  );

  const [officeFilter, setOfficeFilter] = useState<string>("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // Office options, built from the bookings that are actually in the list
  const officeOptions = useMemo(() => {
    const map = new Map<number, string>();

    bookings.forEach((booking) => {
      const name = booking.office?.office_name;
      if (booking.office_id != null && name) {
        map.set(booking.office_id, name);
      }
    });

    return Array.from(map, ([id, name]) => ({ id: String(id), name })).sort(
      (a, b) => a.name.localeCompare(b.name),
    );
  }, [bookings]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredBookings = useMemo(() => {
    const query = search.toLowerCase().trim();

    return bookings.filter((booking) => {
      const matchesSearch =
        !query ||
        booking.requested_by?.toLowerCase().includes(query) ||
        booking.destination?.toLowerCase().includes(query) ||
        booking.purpose?.toLowerCase().includes(query) ||
        booking.email?.toLowerCase().includes(query) ||
        booking.office?.office_name?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" || booking.status === statusFilter;

      const matchesStage =
        stageFilter === "all" || booking.approval_stage === stageFilter;

      const matchesOffice =
        officeFilter === "all" || String(booking.office_id) === officeFilter;

      return matchesSearch && matchesStatus && matchesStage && matchesOffice;
    });
  }, [bookings, search, statusFilter, stageFilter, officeFilter]);

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setStageFilter("all");
    setOfficeFilter("all");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    statusFilter !== "all" ||
    stageFilter !== "all" ||
    officeFilter !== "all";

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredBookings.length / ITEMS_PER_PAGE),
  );

  const paginatedBookings = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    return filteredBookings.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredBookings, currentPage]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, stageFilter, officeFilter]);

  // Keep current page valid when the number of results changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const countByStatus = (status: VehicleBookingStatus) =>
    bookings.filter((booking) => booking.status === status).length;

  const totalBookings = bookings.length;
  const pendingBookings = countByStatus("pending");
  const approvedBookings = countByStatus("approved");
  const rejectedBookings = countByStatus("rejected");
  const cancelledBookings = countByStatus("cancelled");

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = () => {
    if (filteredBookings.length === 0) return;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(17, 33, 56);
    doc.text("Vehicle Booking Report", 148.5, 15, {
      align: "center",
    });

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString("en-PH")}`, 14, 23);
    doc.text(`Total Records: ${filteredBookings.length}`, 14, 29);

    autoTable(doc, {
      startY: 35,
      head: [
        [
          "#",
          "Requester",
          "Office",
          "Destination",
          "Purpose",
          "Travel Date",
          "Passengers",
          "Stage",
          "Status",
        ],
      ],
      body: filteredBookings.map((booking, index) => [
        index + 1,
        booking.requested_by,
        booking.office?.office_name ?? "-",
        booking.destination,
        booking.purpose,
        formatVehicleBookingDate(booking.travel_date),
        booking.passenger_count,
        getVehicleStageLabel(booking.approval_stage),
        getVehicleStatusLabel(booking.status),
      ]),
      theme: "grid",
      styles: {
        fontSize: 8,
        cellPadding: 3,
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: {
        fillColor: [46, 90, 153], // header blue #2E5A99
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      alternateRowStyles: {
        fillColor: [245, 248, 255],
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        6: { halign: "center" },
        7: { halign: "center" },
        8: { halign: "center" },
      },
      margin: {
        top: 35,
        left: 14,
        right: 14,
      },
    });

    doc.save("filsched_vehicle_booking_list.pdf");
  };

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="space-y-6">
      {/* STATISTICS (same cards as the dashboard) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total Bookings"
          value={totalBookings}
          icon={<CalendarDays size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Pending"
          value={pendingBookings}
          icon={<Hourglass size={18} />}
          edge="var(--stat-6)"
        />
        <StatCard
          label="Approved"
          value={approvedBookings}
          icon={<CalendarCheck size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Rejected"
          value={rejectedBookings}
          icon={<CalendarX size={18} />}
          edge="var(--stat-8)"
        />
        <StatCard
          label="Cancelled"
          value={cancelledBookings}
          icon={<Ban size={18} />}
          edge="var(--stat-2)"
        />
      </div>

      {/* LOAD ERROR */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-2 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center"
        >
          <span>{error}</span>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="font-semibold underline"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {/* FILTERS */}
      <section className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
        <div className="relative min-w-[240px] flex-1 basis-64">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A97B8]"
            aria-hidden="true"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search requester, destination, purpose, or office..."
            aria-label="Search vehicle bookings"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={officeFilter}
          onChange={(event) => setOfficeFilter(event.target.value)}
          aria-label="Filter by office"
          className={`${FIELD} min-w-0`}
        >
          <option value="all">All Offices</option>
          {officeOptions.map((office) => (
            <option key={office.id} value={office.id}>
              {office.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as VehicleBookingStatus | "all")
          }
          aria-label="Filter by status"
          className={`${FIELD} min-w-0`}
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </select>

        <select
          value={stageFilter}
          onChange={(event) =>
            setStageFilter(event.target.value as VehicleApprovalStage | "all")
          }
          aria-label="Filter by approval stage"
          className={`${FIELD} min-w-0`}
        >
          <option value="all">All Approval Stages</option>
          <option value="office_head">Office Head</option>
          <option value="vehicle_approval">Vehicle Approval</option>
          <option value="vehicle_admin">Vehicle Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-sm font-semibold text-[#5B6678] underline transition hover:text-[#2E5A99]"
          >
            Clear Filters
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          {/* REFRESH (moved here from the removed banner) */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh bookings"
              title="Refresh"
              className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-4 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={filteredBookings.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>

          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500]"
            >
              <Plus size={16} aria-hidden="true" />
              {addLabel}
            </button>
          )}
        </div>
      </section>

      {/* VEHICLE BOOKING TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <CalendarDays size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">
              No vehicle bookings found
            </h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              {hasActiveFilters
                ? "Try adjusting your search or filters."
                : "There are currently no vehicle booking requests."}
            </p>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 text-sm font-semibold text-[#2E5A99] hover:underline"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4">Requester</th>
                    <th className="px-5 py-4">Destination</th>
                    <th className="px-5 py-4">Travel Date</th>
                    <th className="px-5 py-4">Passengers</th>
                    <th className="px-5 py-4">Approval Stage</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {paginatedBookings.map((booking, index) => (
                    <tr
                      key={booking.vehicle_booking_id}
                      className="transition hover:bg-[#F5F8FF]"
                    >
                      {/* NUMBER */}
                      <td className="px-5 py-4 text-center tabular-nums text-[#5B6678]">
                        {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                      </td>

                      {/* REQUESTER (name + office) */}
                      <td className="max-w-[220px] px-5 py-4">
                        <div
                          className="truncate font-semibold text-[#112138]"
                          title={booking.requested_by}
                        >
                          {booking.requested_by}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[#8A97B8]">
                          {booking.office?.office_name || "—"}
                        </div>
                      </td>

                      {/* DESTINATION (+ purpose) */}
                      <td className="max-w-[240px] px-5 py-4">
                        <div className="flex items-center gap-2 text-[#5B6678]">
                          <MapPin
                            size={14}
                            className="shrink-0 text-[#2E5A99]"
                          />
                          <span className="line-clamp-2">
                            {booking.destination}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[#8A97B8]">
                          {booking.purpose}
                        </div>
                      </td>

                      {/* TRAVEL DATE */}
                      <td className="px-5 py-4 font-semibold text-[#112138]">
                        {formatVehicleBookingDate(booking.travel_date)}
                      </td>

                      {/* PASSENGERS */}
                      <td className="px-5 py-4">
                        <div className="inline-flex items-center gap-2 text-[#5B6678]">
                          <Users size={15} className="shrink-0" />
                          <span className="tabular-nums">
                            {booking.passenger_count}
                          </span>
                        </div>
                      </td>

                      {/* APPROVAL STAGE */}
                      <td className="px-5 py-4">
                        <span className="text-xs font-semibold text-[#2E5A99]">
                          {getVehicleStageLabel(booking.approval_stage)}
                        </span>
                      </td>

                      {/* STATUS */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getVehicleStatusStyle(
                            booking.status,
                          )}`}
                        >
                          {getVehicleStatusLabel(booking.status)}
                        </span>
                      </td>

                      {/* ACTIONS */}
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {/* VIEW */}
                          <button
                            type="button"
                            onClick={() => onView(booking)}
                            aria-label="View booking"
                            title="View Booking"
                            className={`${ROW_BUTTON} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                          >
                            <Eye size={13} />
                            <span className="hidden 2xl:inline">View</span>
                          </button>

                          {/* EDIT */}
                          {canEdit && isRequesterEditable(booking) && (
                            <button
                              type="button"
                              onClick={() => onEdit(booking)}
                              aria-label="Edit booking"
                              title="Edit Booking"
                              className={`${ROW_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={13} />
                              <span className="hidden 2xl:inline">Edit</span>
                            </button>
                          )}

                          {/* DELETE */}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(booking)}
                              aria-label="Move booking to trash"
                              title="Move to Trash"
                              className={`${ROW_BUTTON} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                            >
                              <Trash2 size={13} />
                              <span className="hidden 2xl:inline">Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col justify-between gap-3 border-t border-[#E5E8EF] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-sm text-[#5B6678]">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
                {Math.min(
                  currentPage * ITEMS_PER_PAGE,
                  filteredBookings.length,
                )}{" "}
                of {filteredBookings.length} bookings
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((page) => page - 1)}
                  className={PAGE_BUTTON}
                >
                  Previous
                </button>

                <span className="text-sm text-[#5B6678]">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((page) => page + 1)}
                  className={PAGE_BUTTON}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

// ==========================================
// STAT CARD COMPONENT
// ==========================================

interface StatCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  edge: string; // left edge color
}

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, edge }) => {
  return (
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
};

export default VehicleBookingList;