import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FC,
  type ReactNode,
} from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  Layers,
  RefreshCw,
  Route,
  Search,
  TriangleAlert,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import Spinner from "../../components/Spinner/Spinner";
import VehicleBookingService from "../../services/VehicleBookingService";
import type { VehicleBooking } from "../../interfaces/VehicleBookingColumns";
import { getVehicleBookingErrorMessage } from "../../interfaces/VehicleBookingHelpers";
import VehicleBookingView from "../VehicleBooking/components/VehicleBookingView";

const ITEMS_PER_PAGE = 10;

// Palette shared with the Vehicle List, Venue List and User List
const GRADIENT =
  "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const PAGE_BUTTON =
  "rounded-lg border border-[#C9D6EE] bg-white px-3 py-2 text-sm font-medium text-[#1B3A80] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-40";

const ICON_BUTTON =
  "inline-flex h-8 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40";

export default function TripListPage() {
  const [trips, setTrips] = useState<VehicleBooking[]>([]);
  const [selected, setSelected] = useState<VehicleBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [searchTerm, setSearchTerm] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // ==========================================
  // LOAD TRIPS
  // ==========================================

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await VehicleBookingService.getAll({
        status: "approved",
      });
      setTrips(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(getVehicleBookingErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredTrips = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim();

    return trips.filter(
      (trip) =>
        keyword === "" ||
        (trip.purpose ?? "").toLowerCase().includes(keyword) ||
        (trip.destination ?? "").toLowerCase().includes(keyword) ||
        (trip.vehicle?.vehicle_name ?? "").toLowerCase().includes(keyword) ||
        (trip.driver?.driver_name ?? "").toLowerCase().includes(keyword),
    );
  }, [trips, searchTerm]);

  const hasActiveFilters = Boolean(searchTerm);

  const handleClearFilters = () => {
    setSearchTerm("");
    setCurrentPage(1);
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTrips.length / ITEMS_PER_PAGE),
  );

  const paginatedTrips = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    return filteredTrips.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredTrips, currentPage]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  // Keep current page valid when the list shrinks
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const fullyAssignedCount = trips.filter(
    (trip) => trip.vehicle && trip.driver,
  ).length;

  const needsAssignmentCount = trips.length - fullyAssignedCount;

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = () => {
    if (filteredTrips.length === 0) return;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(17, 33, 56);
    doc.text("Trip List Report", 148.5, 15, { align: "center" });

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString("en-PH")}`, 14, 23);
    doc.text(`Total Records: ${filteredTrips.length}`, 14, 29);

    autoTable(doc, {
      startY: 35,
      head: [["#", "Purpose", "Destination", "Travel", "Vehicle", "Driver"]],
      body: filteredTrips.map((trip, index) => [
        index + 1,
        trip.purpose,
        trip.destination,
        trip.travel_date,
        trip.vehicle?.vehicle_name ?? "Not assigned",
        trip.driver?.driver_name ?? "Not assigned",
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

    doc.save("filsched_trip_list.pdf");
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
          backgroundImage:
            "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">Trip List</h1>
          <p className="text-lg leading-tight text-white">
            Approved vehicle bookings are listed here as trips.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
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
          label="Total Trips"
          value={trips.length}
          icon={<Route size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Fully Assigned"
          value={fullyAssignedCount}
          icon={<CheckCircle2 size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Needs Assignment"
          value={needsAssignmentCount}
          icon={<TriangleAlert size={18} />}
          edge="var(--stat-6)"
        />
        <StatCard
          label="Filtered Results"
          value={filteredTrips.length}
          icon={<Layers size={18} />}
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

          <button
            type="button"
            onClick={() => void load()}
            className="font-semibold underline"
          >
            Try again
          </button>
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
            placeholder="Search purpose, destination, vehicle, or driver..."
            aria-label="Search trips"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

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
            disabled={filteredTrips.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>
        </div>
      </section>

      {/* TRIP TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Route size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">No trips found</h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              {hasActiveFilters
                ? "Try adjusting your search."
                : "No approved trip yet."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4">Purpose</th>
                    <th className="px-5 py-4">Destination</th>
                    <th className="px-5 py-4">Travel</th>
                    <th className="px-5 py-4">Vehicle</th>
                    <th className="px-5 py-4">Driver</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {paginatedTrips.map((trip, index) => (
                    <tr
                      key={trip.vehicle_booking_id}
                      className="transition hover:bg-[#F5F8FF]"
                    >
                      {/* NUMBER */}
                      <td className="px-5 py-5 text-center tabular-nums text-[#5B6678]">
                        {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                      </td>

                      {/* PURPOSE */}
                      <td className="max-w-[240px] px-5 py-5">
                        <span className="line-clamp-2 font-bold text-[#112138]">
                          {trip.purpose}
                        </span>
                      </td>

                      {/* DESTINATION */}
                      <td className="max-w-[220px] px-5 py-5 text-[#5B6678]">
                        <span className="line-clamp-2">{trip.destination}</span>
                      </td>

                      {/* TRAVEL */}
                      <td className="px-5 py-5 text-[#5B6678]">
                        {trip.travel_date}
                      </td>

                      {/* VEHICLE */}
                      <td className="px-5 py-5">
                        {trip.vehicle?.vehicle_name ? (
                          <span className="text-[#5B6678]">
                            {trip.vehicle.vehicle_name}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-[#FFF1C2] px-2.5 py-1 text-xs font-semibold text-[#7A5600]">
                            Not assigned
                          </span>
                        )}
                      </td>

                      {/* DRIVER */}
                      <td className="px-5 py-5">
                        {trip.driver?.driver_name ? (
                          <span className="text-[#5B6678]">
                            {trip.driver.driver_name}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-[#FFF1C2] px-2.5 py-1 text-xs font-semibold text-[#7A5600]">
                            Not assigned
                          </span>
                        )}
                      </td>

                      {/* ACTIONS */}
                      <td className="px-5 py-5">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelected(trip)}
                            aria-label={`Open trip ${trip.purpose}`}
                            title="Open"
                            className={`${ICON_BUTTON} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                          >
                            <Eye size={14} />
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
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredTrips.length)}{" "}
                of {filteredTrips.length} trips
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

      {selected && (
        <VehicleBookingView
          isOpen
          booking={selected}
          canApprove={false}
          canCancel={false}
          canAssign={false}
          isActing={false}
          onClose={() => setSelected(null)}
          onApprove={() => undefined}
          onReject={() => undefined}
          onCancelBooking={() => undefined}
          onAssign={() => undefined}
        />
      )}
    </div>
  );
}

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