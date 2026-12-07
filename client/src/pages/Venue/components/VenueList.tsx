import { useEffect, useMemo, useState, type FC, type ReactNode } from "react";
import {
  Building2,
  CircleCheck,
  CircleX,
  Download,
  Eye,
  MapPin,
  Package,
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
import VenueService from "../../../services/VenueService";
import type { VenueColumns } from "../../../interfaces/VenueColumns";

interface VenueListProps {
  venues: VenueColumns[];
  loading?: boolean;
  error?: string;
  tabs?: ReactNode; // rendered between the filters and the table
  onAddVenue?: () => void;
  onView: (venue: VenueColumns) => void;
  onEdit: (venue: VenueColumns) => void;
  onDelete: (venue: VenueColumns) => void;
  onRefresh?: () => void;
}

const ITEMS_PER_PAGE = 10;

// Palette shared with the User List
const GRADIENT = "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const PAGE_BUTTON =
  "rounded-lg border border-[#C9D6EE] bg-white px-3 py-2 text-sm font-medium text-[#1B3A80] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-40";

const ROW_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";

interface DatedOvertime {
  venue_id: number;
  overtime_rate: string | null;
  included_hours: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}

// ==========================================
// HELPERS
// ==========================================

const activeOvertimeLabel = (rates: DatedOvertime[]) => {
  const today = new Date().toISOString().slice(0, 10);
  const rate = rates
    .filter((item) => {
      if (!item.is_active || item.effective_from > today) return false;
      return !item.effective_to || item.effective_to >= today;
    })
    .sort((left, right) =>
      right.effective_from.localeCompare(left.effective_from),
    )[0];

  if (!rate) {
    return "Not yet configured";
  }

  return `${Number(rate.overtime_rate ?? 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  })} per hour`;
};

const getInitials = (venue: VenueColumns): string =>
  (venue.venue ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

const isAvailable = (status: string | null | undefined): boolean =>
  (status ?? "").toLowerCase() === "available";

const VenueList: FC<VenueListProps> = ({
  venues,
  loading = false,
  error,
  tabs,
  onAddVenue,
  onView,
  onEdit,
  onDelete,
  onRefresh,
}) => {
  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  const [overtimeLabels, setOvertimeLabels] = useState<Record<number, string>>(
    {},
  );

  // ==========================================
  // LOAD OVERTIME RATES
  // ==========================================

  useEffect(() => {
    let cancelled = false;

    Promise.all(
      venues.map(async (venue) => {
        try {
          const response = await VenueService.loadRates(venue.venue_id);
          return [
            venue.venue_id,
            activeOvertimeLabel(response.data.data ?? []),
          ] as const;
        } catch {
          return [venue.venue_id, "Not yet configured"] as const;
        }
      }),
    ).then((rows) => {
      if (!cancelled) {
        setOvertimeLabels(Object.fromEntries(rows));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [venues]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredVenues = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim();

    return venues.filter((venue) => {
      const matchesSearch =
        !keyword ||
        venue.venue.toLowerCase().includes(keyword) ||
        (venue.location ?? "").toLowerCase().includes(keyword) ||
        (venue.person_in_charge ?? "").toLowerCase().includes(keyword) ||
        (venue.description ?? "").toLowerCase().includes(keyword) ||
        (venue.facilities ?? []).some((facility) =>
          facility.toLowerCase().includes(keyword),
        ) ||
        (venue.resources ?? []).some((resource) =>
          resource.resource_name.toLowerCase().includes(keyword),
        );

      const matchesStatus = statusFilter === "" || venue.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [venues, searchTerm, statusFilter]);

  const hasActiveFilters = Boolean(searchTerm || statusFilter);

  const handleClearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setCurrentPage(1);
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredVenues.length / ITEMS_PER_PAGE),
  );

  const paginatedVenues = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    return filteredVenues.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredVenues, currentPage]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  // Keep current page valid when the number of results changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const totalVenues = venues.length;

  const availableVenues = venues.filter((venue) =>
    isAvailable(venue.status),
  ).length;

  const unavailableVenues = totalVenues - availableVenues;

  const totalCapacity = venues.reduce(
    (sum, venue) => sum + (venue.capacity ?? 0),
    0,
  );

  const totalResources = venues.reduce(
    (sum, venue) => sum + (venue.resources?.length ?? 0),
    0,
  );

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = () => {
    if (filteredVenues.length === 0) return;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(17, 33, 56);
    doc.text("Venue Management Report", 148.5, 15, {
      align: "center",
    });

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString("en-PH")}`, 14, 23);
    doc.text(`Total Records: ${filteredVenues.length}`, 14, 29);

    autoTable(doc, {
      startY: 35,
      head: [
        [
          "#",
          "Venue",
          "Location",
          "Capacity",
          "Person in Charge",
          "Overtime Rate",
          "Resources",
          "Status",
        ],
      ],
      body: filteredVenues.map((venue, index) => [
        index + 1,
        venue.venue,
        venue.location ?? "-",
        `${(venue.capacity ?? 0).toLocaleString()} persons`,
        venue.person_in_charge || "Not assigned",
        // The default PDF font can't render the peso sign
        (overtimeLabels[venue.venue_id] ?? "Not yet configured").replace(
          "₱",
          "PHP ",
        ),
        `${venue.resources?.length ?? 0} items`,
        isAvailable(venue.status) ? "Available" : "Unavailable",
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
        3: { halign: "center" },
        6: { halign: "center" },
        7: { halign: "center" },
      },
      margin: {
        top: 35,
        left: 14,
        right: 14,
      },
    });

    doc.save("filsched_venue_list.pdf");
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
            Venue Management
          </h1>
          <p className="text-lg leading-tight text-white">
            Browse and manage registered university venues.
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total Venues"
          value={totalVenues}
          icon={<Building2 size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Available Venues"
          value={availableVenues}
          icon={<CircleCheck size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Unavailable Venues"
          value={unavailableVenues}
          icon={<CircleX size={18} />}
          edge="var(--stat-8)"
        />
        <StatCard
          label="Total Capacity"
          value={totalCapacity}
          icon={<Users size={18} />}
          edge="var(--stat-2)"
        />
        <StatCard
          label="Total Resources"
          value={totalResources}
          icon={<Package size={18} />}
          edge="var(--stat-3)"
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
            placeholder="Search venue, location, PIC, or resources..."
            aria-label="Search venues"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by status"
          className={`${FIELD} min-w-0`}
        >
          <option value="">All Status</option>
          <option value="available">Available</option>
          <option value="unavailable">Unavailable</option>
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
            disabled={filteredVenues.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>

          {onAddVenue && (
            <button
              type="button"
              onClick={onAddVenue}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500]"
            >
              <Plus size={16} aria-hidden="true" />
              Add Venue
            </button>
          )}
        </div>
      </section>

      {/* TABS (passed in by the page) */}
      {tabs}

      {/* VENUE TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredVenues.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <MapPin size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">No venues found</h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              {hasActiveFilters
                ? "Try adjusting your search or filters."
                : "Start by adding your first university venue."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4 text-center">Image</th>
                    <th className="px-5 py-4">Venue</th>
                    <th className="px-5 py-4">Location</th>
                    <th className="px-5 py-4">Capacity</th>
                    <th className="px-5 py-4">Person in Charge</th>
                    <th className="px-5 py-4">Overtime Rate</th>
                    <th className="px-5 py-4 text-center">Resources</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {paginatedVenues.map((venue, index) => {
                    const available = isAvailable(venue.status);

                    return (
                      <tr
                        key={venue.venue_id}
                        className="transition hover:bg-[#F5F8FF]"
                      >
                        {/* NUMBER */}
                        <td className="px-5 py-4 text-center tabular-nums text-[#5B6678]">
                          {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                        </td>

                        {/* IMAGE */}
                        <td className="px-5 py-4">
                          {venue.venue_image ? (
                            <img
                              src={VenueService.getVenueImage(venue.venue_id)}
                              alt={venue.venue}
                              className="mx-auto h-10 w-14 rounded-lg border border-[#C9D6EE] object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div
                              className="mx-auto flex h-10 w-14 items-center justify-center rounded-lg text-xs font-bold text-white"
                              style={{ backgroundImage: GRADIENT }}
                            >
                              {getInitials(venue)}
                            </div>
                          )}
                        </td>

                        {/* VENUE */}
                        <td className="max-w-[260px] px-5 py-4">
                          <div className="font-semibold text-[#112138]">
                            {venue.venue}
                          </div>

                          {venue.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-[#8A97B8]">
                              {venue.description}
                            </p>
                          )}
                        </td>

                        {/* LOCATION */}
                        <td className="px-5 py-4 text-[#5B6678]">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin
                              size={14}
                              className="shrink-0 text-[#2E5A99]"
                            />
                            {venue.location || "-"}
                          </span>
                        </td>

                        {/* CAPACITY */}
                        <td className="px-5 py-4 tabular-nums text-[#5B6678]">
                          {(venue.capacity ?? 0).toLocaleString()} persons
                        </td>

                        {/* PERSON IN CHARGE */}
                        <td className="px-5 py-4 text-[#5B6678]">
                          {venue.person_in_charge || "Not assigned"}
                        </td>

                        {/* OVERTIME RATE */}
                        <td className="px-5 py-4 text-[#5B6678]">
                          {overtimeLabels[venue.venue_id] ??
                            "Not yet configured"}
                        </td>

                        {/* RESOURCES */}
                        <td className="px-5 py-4 text-center tabular-nums text-[#5B6678]">
                          {venue.resources?.length ?? 0}
                        </td>

                        {/* STATUS */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                              available
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : "bg-[#FEE2E2] text-[#B91C1C]"
                            }`}
                          >
                            {available ? "Available" : "Unavailable"}
                          </span>
                        </td>

                        {/* ACTIONS */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {/* VIEW */}
                            <button
                              type="button"
                              onClick={() => onView(venue)}
                              aria-label={`View ${venue.venue}`}
                              title="View"
                              className={`${ROW_BUTTON} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                            >
                              <Eye size={13} />
                              <span className="hidden 2xl:inline">View</span>
                            </button>

                            {/* EDIT */}
                            <button
                              type="button"
                              onClick={() => onEdit(venue)}
                              aria-label={`Edit ${venue.venue}`}
                              title="Edit"
                              className={`${ROW_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={13} />
                              <span className="hidden 2xl:inline">Edit</span>
                            </button>

                            {/* DELETE */}
                            <button
                              type="button"
                              onClick={() => onDelete(venue)}
                              aria-label={`Delete ${venue.venue}`}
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
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredVenues.length)}{" "}
                of {filteredVenues.length} venues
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

export default VenueList;