import { useEffect, useMemo, useState, type FC, type ReactNode } from "react";
import {
  Building2,
  CalendarDays,
  Download,
  Eye,
  Filter,
  MapPin,
  RefreshCw,
  Search,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import Spinner from "../../../components/Spinner/Spinner";
import type { EventColumns } from "../../../interfaces/EventColumns";

interface EventListProps {
  events: EventColumns[];
  loading: boolean;
  onViewEvent: (event: EventColumns) => void;
  onRefresh?: () => void;
}

const ITEMS_PER_PAGE = 10;

// Palette shared with the Venue List and User List
const GRADIENT = "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const PAGE_BUTTON =
  "rounded-lg border border-[#C9D6EE] bg-white px-3 py-2 text-sm font-medium text-[#1B3A80] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-40";

const ROW_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";

// ==========================================
// HELPERS
// ==========================================

const dateKey = (value?: string | null): string => (value ?? "").slice(0, 10);

const formatDate = (value?: string | null): string => {
  const key = dateKey(value);
  if (!key) return "—";
  const [year, month, day] = key.split("-").map(Number);
  if (!year || !month || !day) return key;
  return new Date(year, month - 1, day).toLocaleDateString("en-PH");
};

const formatClock = (value?: string | null): string => {
  if (!value) return "—";
  const match = value.match(/(\d{2}):(\d{2})/);
  if (!match) return value;
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date.toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatApproved = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatSchedule = (event: EventColumns): string =>
  dateKey(event.date_start) === dateKey(event.date_end)
    ? formatDate(event.date_start)
    : `${formatDate(event.date_start)} – ${formatDate(event.date_end)}`;

const EventList: FC<EventListProps> = ({
  events,
  loading,
  onViewEvent,
  onRefresh,
}) => {
  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [filterOffice, setFilterOffice] = useState("");
  const [filterVenue, setFilterVenue] = useState("");
  const [filterDate, setFilterDate] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // ==========================================
  // FILTER OPTIONS
  // ==========================================

  const offices = useMemo(
    () =>
      Array.from(
        new Map(
          events
            .filter((event) => event.office)
            .map((event) => [event.office_id, event.office.office_name]),
        ).entries(),
      ),
    [events],
  );

  const venues = useMemo(
    () =>
      Array.from(
        new Map(
          events
            .filter((event) => event.venue)
            .map((event) => [event.venue_id, event.venue.venue]),
        ).entries(),
      ),
    [events],
  );

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredEvents = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return events.filter((event) => {
      const matchesSearch =
        keyword === "" ||
        event.purpose.toLowerCase().includes(keyword) ||
        (event.venue?.venue ?? "").toLowerCase().includes(keyword) ||
        (event.requested_by ?? "").toLowerCase().includes(keyword) ||
        (event.office?.office_name ?? "").toLowerCase().includes(keyword);

      const matchesOffice =
        filterOffice === "" || String(event.office_id) === filterOffice;
      const matchesVenue =
        filterVenue === "" || String(event.venue_id) === filterVenue;
      const matchesDate =
        filterDate === "" || dateKey(event.date_start) === filterDate;

      return matchesSearch && matchesOffice && matchesVenue && matchesDate;
    });
  }, [events, searchTerm, filterOffice, filterVenue, filterDate]);

  const hasActiveFilters = Boolean(
    searchTerm || filterOffice || filterVenue || filterDate,
  );

  const handleClearFilters = () => {
    setSearchTerm("");
    setFilterOffice("");
    setFilterVenue("");
    setFilterDate("");
    setCurrentPage(1);
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEvents.length / ITEMS_PER_PAGE),
  );

  const paginatedEvents = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    return filteredEvents.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredEvents, currentPage]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterOffice, filterVenue, filterDate]);

  // Keep current page valid when the number of results changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = () => {
    if (filteredEvents.length === 0) return;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(17, 33, 56);
    doc.text("Event Management Report", 148.5, 15, {
      align: "center",
    });

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString("en-PH")}`, 14, 23);
    doc.text(`Total Records: ${filteredEvents.length}`, 14, 29);

    autoTable(doc, {
      startY: 35,
      head: [
        [
          "#",
          "Purpose",
          "Venue",
          "Office",
          "Schedule",
          "Time",
          "Requested By",
          "Approved",
        ],
      ],
      body: filteredEvents.map((event, index) => [
        index + 1,
        event.purpose,
        event.venue?.venue ?? "-",
        event.office?.office_name ?? "-",
        formatSchedule(event),
        `${formatClock(event.time_start)} - ${formatClock(event.time_end)}`,
        event.requested_by ?? "-",
        formatApproved(event.approved_at),
      ]),
      theme: "grid",
      styles: {
        fontSize: 8,
        cellPadding: 3,
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: {
        fillColor: [46, 90, 153],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      alternateRowStyles: {
        fillColor: [245, 248, 255],
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
      },
      margin: {
        top: 35,
        left: 14,
        right: 14,
      },
    });

    doc.save("filsched_event_list.pdf");
  };

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="space-y-6">
      {/* BANNER */}
      <header
        className="flex flex-col gap-4 rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] lg:flex-row lg:items-center lg:justify-between"
        style={{
          backgroundImage: "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            Event Management
          </h1>
          <p className="text-lg leading-tight text-white">
            Approved bookings appear here after every approver has signed off.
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

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Events"
          value={events.length}
          icon={<CalendarDays size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Venues"
          value={venues.length}
          icon={<MapPin size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Offices"
          value={offices.length}
          icon={<Building2 size={18} />}
          edge="var(--stat-2)"
        />
        <StatCard
          label="Filtered Results"
          value={filteredEvents.length}
          icon={<Filter size={18} />}
          edge="var(--stat-3)"
        />
      </div>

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
            placeholder="Search purpose, venue, office, or requestor..."
            aria-label="Search events"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={filterVenue}
          onChange={(event) => setFilterVenue(event.target.value)}
          aria-label="Filter by venue"
          className={`${FIELD} min-w-0`}
        >
          <option value="">All Venues</option>
          {venues.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>

        <select
          value={filterOffice}
          onChange={(event) => setFilterOffice(event.target.value)}
          aria-label="Filter by office"
          className={`${FIELD} min-w-0`}
        >
          <option value="">All Offices</option>
          {offices.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filterDate}
          onChange={(event) => setFilterDate(event.target.value)}
          aria-label="Filter by start date"
          className={`${FIELD} min-w-0`}
        />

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
            disabled={filteredEvents.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>
        </div>
      </section>

      {/* EVENT TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <CalendarDays size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">
              No approved events found
            </h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              {hasActiveFilters
                ? "Try adjusting your search or filters."
                : "A booking is added here after every approver has signed off."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4">Purpose</th>
                    <th className="px-5 py-4">Venue</th>
                    <th className="px-5 py-4">Office</th>
                    <th className="px-5 py-4">Schedule</th>
                    <th className="px-5 py-4">Requested By</th>
                    <th className="px-5 py-4">Approved</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {paginatedEvents.map((event, index) => (
                    <tr
                      key={event.event_id}
                      className="transition hover:bg-[#F5F8FF]"
                    >
                      {/* NUMBER */}
                      <td className="px-5 py-4 text-center tabular-nums text-[#5B6678]">
                        {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                      </td>

                      {/* PURPOSE */}
                      <td className="max-w-[260px] px-5 py-4">
                        <div className="font-semibold text-[#112138]">
                          {event.purpose}
                        </div>
                      </td>

                      {/* VENUE */}
                      <td className="px-5 py-4 text-[#5B6678]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            size={14}
                            className="shrink-0 text-[#2E5A99]"
                          />
                          {event.venue?.venue ?? "—"}
                        </span>
                      </td>

                      {/* OFFICE */}
                      <td className="px-5 py-4 text-[#5B6678]">
                        {event.office?.office_name ?? "—"}
                      </td>

                      {/* SCHEDULE */}
                      <td className="px-5 py-4 text-[#5B6678]">
                        <div className="font-medium text-[#112138]">
                          {formatSchedule(event)}
                        </div>
                        <div className="text-xs text-[#8A97B8]">
                          {formatClock(event.time_start)} –{" "}
                          {formatClock(event.time_end)}
                        </div>
                      </td>

                      {/* REQUESTED BY */}
                      <td className="px-5 py-4 text-[#5B6678]">
                        {event.requested_by || "—"}
                      </td>

                      {/* APPROVED */}
                      <td className="px-5 py-4 text-[#5B6678]">
                        {formatApproved(event.approved_at)}
                      </td>

                      {/* ACTIONS */}
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => onViewEvent(event)}
                            aria-label={`View ${event.purpose}`}
                            title="View"
                            className={`${ROW_BUTTON} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                          >
                            <Eye size={13} />
                            <span className="hidden 2xl:inline">View</span>
                          </button>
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
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredEvents.length)}{" "}
                of {filteredEvents.length} events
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
          {value.toLocaleString()}
        </p>
      </div>

      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6E6E6] text-[#1B3A80]">
        {icon}
      </span>
    </article>
  );
};

export default EventList;