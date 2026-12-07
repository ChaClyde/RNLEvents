import {
  useEffect,
  useMemo,
  useState,
  type FC,
  type ReactNode,
} from "react";
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  Clock,
  Download,
  Eye,
  Hourglass,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import Spinner from "../../../components/Spinner/Spinner";
import type { EventBookingColumns } from "../../../interfaces/EventBookingColumns";
import {
  EVENT_STAGE_LABELS,
  getLifecycleLabel,
  getStatusStyle,
  isRequesterEditable,
} from "../../../interfaces/EventBookingHelpers";
import { getScheduleSummary } from "../../../interfaces/EventBookingSchedule";

interface EventBookingListProps {
  bookings: EventBookingColumns[];
  onView: (booking: EventBookingColumns) => void;
  onEdit: (booking: EventBookingColumns) => void;
  onDelete: (booking: EventBookingColumns) => void;
  isAwaitingReview?: (booking: EventBookingColumns) => boolean;
  loading?: boolean;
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

const EventBookingList: FC<EventBookingListProps> = ({
  bookings,
  onView,
  onEdit,
  onDelete,
  isAwaitingReview,
  loading = false,
  error,
  onAdd,
  addLabel = "Add Booking",
  onRefresh,
}) => {
  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filterOffice, setFilterOffice] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const officeOptions = useMemo(
    () =>
      Array.from(
        new Set(
          bookings
            .map((booking) => booking.office?.office_name)
            .filter((name): name is string => Boolean(name)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [bookings],
  );

  const filteredBookings = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim();

    return bookings.filter((booking) => {
      const matchesSearch =
        !keyword ||
        booking.purpose?.toLowerCase().includes(keyword) ||
        booking.requested_by?.toLowerCase().includes(keyword) ||
        booking.venue?.venue?.toLowerCase().includes(keyword) ||
        booking.venue?.location?.toLowerCase().includes(keyword) ||
        booking.office?.office_name?.toLowerCase().includes(keyword) ||
        booking.office?.office_code?.toLowerCase().includes(keyword) ||
        booking.email?.toLowerCase().includes(keyword) ||
        booking.description?.toLowerCase().includes(keyword) ||
        (booking.resources ?? []).some((resource) =>
          resource.resource_name.toLowerCase().includes(keyword),
        );

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "awaiting_me" &&
          Boolean(isAwaitingReview?.(booking))) ||
        (statusFilter !== "awaiting_me" &&
          (booking.status === statusFilter ||
            (booking.status === "pending" &&
              booking.approval_stage === statusFilter)));

      const matchesOffice =
        filterOffice === "" || booking.office?.office_name === filterOffice;

      return matchesSearch && matchesStatus && matchesOffice;
    });
  }, [bookings, searchTerm, statusFilter, filterOffice, isAwaitingReview]);

  const hasActiveFilters = Boolean(
    searchTerm || statusFilter !== "all" || filterOffice,
  );

  const handleClearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setFilterOffice("");
    setCurrentPage(1);
  };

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
  }, [searchTerm, statusFilter, filterOffice]);

  // Keep current page valid when the number of results changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const countByStatus = (status: string) =>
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
    doc.text("Event Booking Report", 148.5, 15, {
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
          "Event",
          "Venue",
          "Schedule",
          "Requested By",
          "Office",
          "Attendees",
          "Status",
        ],
      ],
      body: filteredBookings.map((booking, index) => {
        const schedule = getScheduleSummary(booking);

        return [
          index + 1,
          booking.purpose,
          booking.venue?.venue ?? "-",
          `${schedule.dateText} ${schedule.timeText}`,
          booking.requested_by,
          booking.office?.office_name ?? "-",
          booking.expected_attendees,
          getLifecycleLabel(booking),
        ];
      }),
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
      },
      margin: {
        top: 35,
        left: 14,
        right: 14,
      },
    });

    doc.save("filsched_event_booking_list.pdf");
  };

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="space-y-6">
      {/* BANNER (same as the dashboard banner) */}
      <header
        className="flex flex-col gap-4 rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] lg:flex-row lg:items-center lg:justify-between"
        style={{
          backgroundImage:
            "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            Event Bookings
          </h1>
          <p className="text-lg leading-tight text-white">
            Browse and manage university event booking requests.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={!onRefresh || loading}
          className="inline-flex items-center gap-3 rounded-full bg-white py-3 pl-3 pr-6 text-sm font-bold text-[#1B3A80] shadow-sm transition hover:bg-[#F1F4FA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] disabled:opacity-70"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2F63D4] text-white">
            <RefreshCw
              size={14}
              aria-hidden="true"
              className={loading ? "animate-spin" : ""}
            />
          </span>
          Refresh
        </button>
      </header>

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
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search purpose, venue, requestor, office, or resources..."
            aria-label="Search event bookings"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by status"
          className={`${FIELD} min-w-0`}
        >
          <option value="all">All Status</option>
          <option value="awaiting_me">Pending my approval</option>
          <option value="pending">Pending</option>
          {Object.entries(EVENT_STAGE_LABELS).map(([stage, label]) => (
            <option key={stage} value={stage}>
              {label}
            </option>
          ))}
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </select>

        <select
          value={filterOffice}
          onChange={(event) => setFilterOffice(event.target.value)}
          aria-label="Filter by office"
          className={`${FIELD} min-w-0`}
        >
          <option value="">All Offices</option>

          {officeOptions.map((officeName) => (
            <option key={officeName} value={officeName}>
              {officeName}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="text-sm font-semibold text-[#5B6678] underline transition hover:text-[#2E5A99]"
          >
            Clear Filters
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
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

      {/* EVENT BOOKING TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <CalendarDays size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">
              No event bookings found
            </h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              {hasActiveFilters
                ? "Try adjusting your search or filters."
                : "Start by adding your first event booking."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4">Event</th>
                    <th className="px-5 py-4">Venue</th>
                    <th className="px-5 py-4">Schedule</th>
                    <th className="px-5 py-4">Requested By</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {paginatedBookings.map((booking, index) => {
                    const schedule = getScheduleSummary(booking);
                    const editable = isRequesterEditable(booking);

                    return (
                      <tr
                        key={booking.event_booking_id}
                        className="transition hover:bg-[#F5F8FF]"
                      >
                        {/* NUMBER */}
                        <td className="px-5 py-4 text-center tabular-nums text-[#5B6678]">
                          {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                        </td>

                        {/* EVENT (purpose + booking number) */}
                        <td className="max-w-[260px] px-5 py-4">
                          <div className="line-clamp-2 font-semibold text-[#112138]">
                            {booking.purpose}
                          </div>
                          <div className="mt-0.5 text-xs text-[#8A97B8]">
                            Booking #{booking.event_booking_id}
                          </div>
                        </td>

                        {/* VENUE */}
                        <td className="max-w-[200px] px-5 py-4 text-[#5B6678]">
                          <span className="line-clamp-2">
                            {booking.venue?.venue ?? "Venue unavailable"}
                          </span>
                        </td>

                        {/* SCHEDULE */}
                        <td className="px-5 py-4">
                          <div className="font-semibold text-[#112138]">
                            {schedule.dateText}
                          </div>
                          <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#5B6678]">
                            <Clock size={12} className="shrink-0" />
                            {schedule.timeText}
                          </div>
                        </td>

                        {/* REQUESTED BY (name + office) */}
                        <td className="max-w-[200px] px-5 py-4">
                          <div
                            className="truncate font-semibold text-[#112138]"
                            title={booking.requested_by}
                          >
                            {booking.requested_by}
                          </div>
                          <div className="mt-0.5 truncate text-xs text-[#8A97B8]">
                            {booking.office?.office_name ?? "Office unavailable"}
                          </div>
                        </td>

                        {/* STATUS */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(
                              booking.status,
                            )}`}
                          >
                            {getLifecycleLabel(booking)}
                          </span>
                        </td>

                        {/* ACTIONS */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {/* VIEW */}
                            <button
                              type="button"
                              onClick={() => onView(booking)}
                              aria-label={`View ${booking.purpose}`}
                              title="View"
                              className={`${ROW_BUTTON} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                            >
                              <Eye size={13} />
                              <span className="hidden 2xl:inline">View</span>
                            </button>

                            {/* EDIT */}
                            <button
                              type="button"
                              onClick={() => onEdit(booking)}
                              disabled={!editable}
                              aria-label={`Edit ${booking.purpose}`}
                              title={
                                editable
                                  ? "Edit"
                                  : "Only unreviewed pending bookings can be edited"
                              }
                              className={`${ROW_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={13} />
                              <span className="hidden 2xl:inline">Edit</span>
                            </button>

                            {/* DELETE */}
                            <button
                              type="button"
                              onClick={() => onDelete(booking)}
                              aria-label={`Delete ${booking.purpose}`}
                              title="Delete"
                              className={`${ROW_BUTTON} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                            >
                              <Trash2 size={13} />
                              <span className="hidden 2xl:inline">Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

const StatCard: FC<StatCardProps> = ({ label, value, icon, edge }) => {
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

export default EventBookingList;