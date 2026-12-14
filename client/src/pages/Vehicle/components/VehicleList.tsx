import {
  useMemo,
  useState,
  type FC,
  type ReactNode,
} from "react";
import { LazyListFooter, useLazyList } from "../../../components/LazyList/useLazyList";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  Eye,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  Wrench,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import Spinner from "../../../components/Spinner/Spinner";
import type {
  VehicleAvailabilityStatus,
  VehicleColumns,
} from "../../../interfaces/VehicleColumns";
import {
  getVehicleAvailability,
  getVehicleStatusLabel,
  getVehicleStatusStyle,
  VEHICLE_AVAILABILITY_OPTIONS,
} from "../../../interfaces/VehicleHelpers";

interface VehicleListProps {
  vehicles: VehicleColumns[];
  loading: boolean;
  onAddVehicle: () => void;
  onViewVehicle: (vehicle: VehicleColumns) => void;
  onEditVehicle: (vehicle: VehicleColumns) => void;
  onDeleteVehicle: (vehicle: VehicleColumns) => void;
  onRefresh?: () => void;
}

// Palette shared with the Venue List and User List
const GRADIENT = "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const ICON_BUTTON =
  "inline-flex h-8 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40";

// ==========================================
// HELPERS
// ==========================================

const getInitials = (vehicle: VehicleColumns): string =>
  (vehicle.vehicle_name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

const VehicleList: FC<VehicleListProps> = ({
  vehicles,
  loading,
  onAddVehicle,
  onViewVehicle,
  onEditVehicle,
  onDeleteVehicle,
  onRefresh,
}) => {
  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | VehicleAvailabilityStatus
  >("all");

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredVehicles = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim();

    return vehicles.filter((vehicle) => {
      const matchesSearch =
        keyword === "" ||
        vehicle.vehicle_name.toLowerCase().includes(keyword) ||
        vehicle.plate_number.toLowerCase().includes(keyword) ||
        (vehicle.person_in_charge ?? "").toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "all" ||
        getVehicleAvailability(vehicle) === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [vehicles, searchTerm, statusFilter]);

  const hasActiveFilters = Boolean(searchTerm || statusFilter !== "all");

  const handleClearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
  };

  const list = useLazyList(filteredVehicles);

  // ==========================================
  // STATISTICS
  // ==========================================

  const availableCount = vehicles.filter(
    (vehicle) => getVehicleAvailability(vehicle) === "available",
  ).length;

  const maintenanceCount = vehicles.filter(
    (vehicle) => getVehicleAvailability(vehicle) === "maintenance",
  ).length;

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = async () => {
    if (filteredVehicles.length === 0) return;

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 12;
    const navy: [number, number, number] = [18, 58, 140];
    const gold: [number, number, number] = [255, 184, 0];
    const ink: [number, number, number] = [30, 41, 59];
    const muted: [number, number, number] = [100, 116, 139];

    const loadImage = async (src: string) => {
      const response = await fetch(src);
      if (!response.ok) return null;
      const blob = await response.blob();
      return await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    };

    const [seal, mark] = await Promise.all([
      loadImage("/fcu-seal.png"),
      loadImage("/filsched-logo.png"),
    ]);

    if (seal) doc.addImage(seal, "PNG", margin, 10, 18, 18);
    if (mark) doc.addImage(mark, "PNG", margin + 22, 12, 18, 14);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    const wordX = margin + 44;
    doc.setTextColor(...navy);
    doc.text("FILS", wordX, 21);
    doc.setTextColor(...gold);
    doc.text("CHED", wordX + doc.getTextWidth("FILS"), 21);

    doc.setTextColor(...navy);
    doc.setFontSize(20);
    doc.text("Vehicle Management Report", margin, 40);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    const generated = new Date().toLocaleString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    doc.text(`Generated: ${generated}`, margin, 46);

    const unavailableCount = vehicles.filter(
      (vehicle) => getVehicleAvailability(vehicle) === "unavailable",
    ).length;
    const cards: [string, number][] = [
      ["Total Vehicles", vehicles.length],
      ["Available", availableCount],
      ["Unavailable", unavailableCount],
      ["Under Maintenance", maintenanceCount],
      ["Filtered Results", filteredVehicles.length],
    ];
    const gap = 3;
    const boxWidth = (pageWidth - margin * 2 - gap * (cards.length - 1)) / cards.length;
    const boxTop = 52;
    const boxHeight = 20;

    cards.forEach(([label, value], index) => {
      const x = margin + index * (boxWidth + gap);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, boxTop, boxWidth, boxHeight, 2, 2);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(...muted);
      const labelWidth = doc.getTextWidth(label);
      doc.text(label, x + (boxWidth - labelWidth) / 2, boxTop + 7);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(...navy);
      const valueText = String(value);
      const valueWidth = doc.getTextWidth(valueText);
      doc.text(valueText, x + (boxWidth - valueWidth) / 2, boxTop + 15);
    });

    const statusTone = (label: string): "green" | "amber" | "gray" => {
      if (label === "Available") return "green";
      if (label === "Under Maintenance") return "amber";
      return "gray";
    };

    autoTable(doc, {
      startY: boxTop + boxHeight + 6,
      margin: { left: margin, right: margin },
      head: [["Plate No.", "Vehicle", "Capacity", "Person in Charge", "Status", "Notes"]],
      body: filteredVehicles.map((vehicle) => [
        vehicle.plate_number,
        vehicle.vehicle_name,
        `${vehicle.capacity} seats`,
        vehicle.person_in_charge || "Not assigned",
        getVehicleStatusLabel(getVehicleAvailability(vehicle)),
        vehicle.availability_message || "—",
      ]),
      styles: {
        fontSize: 7.5,
        cellPadding: 2.2,
        textColor: ink,
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: navy,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
      },
      columnStyles: {
        0: { cellWidth: 28, halign: "center", fontStyle: "bold" },
        1: { cellWidth: 38 },
        2: { cellWidth: 22, halign: "center" },
        4: { cellWidth: 34, halign: "left", cellPadding: { left: 6, right: 2, top: 2.2, bottom: 2.2 } },
      },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        if (data.column.index === 0) {
          data.cell.styles.fillColor = [232, 241, 255];
          data.cell.styles.textColor = navy;
        }
        if (data.column.index === 4) {
          const tone = statusTone(String(data.cell.raw));
          data.cell.styles.textColor =
            tone === "green" ? [22, 163, 74] : tone === "amber" ? [161, 98, 7] : [100, 116, 139];
          data.cell.styles.fontStyle = "bold";
        }
      },
      didDrawCell: (data) => {
        if (data.section !== "body" || data.column.index !== 4) return;
        const tone = statusTone(String(data.cell.raw));
        const color =
          tone === "green" ? [34, 197, 94] : tone === "amber" ? [217, 164, 6] : [148, 163, 184];
        doc.setFillColor(color[0], color[1], color[2]);
        doc.circle(data.cell.x + 3.2, data.cell.y + data.cell.height / 2, 1.15, "F");
      },
    });

    const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80;
    let notesY = finalY + 12;
    if (notesY > 275) {
      doc.addPage();
      notesY = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...navy);
    doc.text("NOTES:", margin, notesY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...ink);
    doc.text("Add notes here.", margin, notesY + 6);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margin, notesY + 12, margin + 70, notesY + 12);

    doc.save("vehicle-management-report.pdf");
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
          backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            Vehicle Management
          </h1>
          <p className="text-lg leading-tight text-white">
            Manage the vehicles available for trip bookings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/vehicle-maintenance"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
          >
            <Wrench size={16} aria-hidden="true" />
            Maintenance Sheet
          </Link>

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
        </div>
      </header>

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Vehicles"
          value={vehicles.length}
          icon={<Truck size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Available"
          value={availableCount}
          icon={<CheckCircle2 size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Under Maintenance"
          value={maintenanceCount}
          icon={<Wrench size={18} />}
          edge="var(--stat-6)"
        />
        <StatCard
          label="Filtered Results"
          value={filteredVehicles.length}
          icon={<Layers size={18} />}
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
            placeholder="Search name, plate, or person in charge..."
            aria-label="Search vehicles"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(
              event.target.value as "all" | VehicleAvailabilityStatus,
            )
          }
          aria-label="Filter by status"
          className={`${FIELD} min-w-0`}
        >
          <option value="all">All Status</option>
          {VEHICLE_AVAILABILITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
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
            onClick={() => void handleExportPDF()}
            disabled={filteredVehicles.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={onAddVehicle}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500]"
          >
            <Plus size={16} aria-hidden="true" />
            Add Vehicle
          </button>
        </div>
      </section>

      {/* VEHICLE TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Truck size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">No vehicles found</h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              {hasActiveFilters
                ? "Try adjusting your search or filters."
                : "Start by adding your first vehicle."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4 text-center">Photo</th>
                    <th className="px-5 py-4">Vehicle</th>
                    <th className="px-5 py-4">Capacity</th>
                    <th className="px-5 py-4">Person in Charge</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Maintenance</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {list.visible.map((vehicle, index) => {
                    const availability = getVehicleAvailability(vehicle);

                    return (
                      <tr
                        key={vehicle.vehicle_id}
                        className="transition hover:bg-[#F5F8FF]"
                      >
                        {/* NUMBER */}
                        <td className="px-5 py-5 text-center tabular-nums text-[#5B6678]">
                          {index + 1}
                        </td>

                        {/* PHOTO */}
                        <td className="px-5 py-5">
                          {vehicle.image_url ? (
                            <img
                              src={vehicle.image_url}
                              alt={vehicle.vehicle_name}
                              loading="lazy"
                              className="mx-auto h-10 w-10 rounded-full border-2 border-[#C9D6EE] object-cover"
                            />
                          ) : (
                            <div
                              className="mx-auto flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
                              style={{ backgroundImage: GRADIENT }}
                            >
                              {getInitials(vehicle)}
                            </div>
                          )}
                        </td>

                        {/* VEHICLE (name + plate) */}
                        <td className="max-w-[220px] px-5 py-5">
                          <div className="font-bold text-[#112138]">
                            {vehicle.vehicle_name}
                          </div>
                          <div className="mt-0.5 text-xs tracking-wide text-[#8A97B8]">
                            {vehicle.plate_number}
                          </div>
                        </td>

                        {/* CAPACITY */}
                        <td className="px-5 py-5 tabular-nums text-[#5B6678]">
                          {vehicle.capacity} seats
                        </td>

                        {/* PERSON IN CHARGE */}
                        <td className="px-5 py-5 text-[#5B6678]">
                          {vehicle.person_in_charge || "Not assigned"}
                        </td>

                        {/* STATUS */}
                        <td className="max-w-[220px] px-5 py-5">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getVehicleStatusStyle(
                              availability,
                            )}`}
                          >
                            {getVehicleStatusLabel(availability)}
                          </span>

                          {/* Reason the vehicle can't be booked (not maintenance) */}
                          {availability === "unavailable" &&
                            vehicle.availability_message && (
                              <p
                                title={vehicle.availability_message}
                                className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[#8A97B8]"
                              >
                                {vehicle.availability_message}
                              </p>
                            )}
                        </td>

                        {/* MAINTENANCE */}
                        <td className="max-w-[240px] px-5 py-5">
                          {availability !== "unavailable" &&
                          vehicle.availability_message ? (
                            <p
                              title={vehicle.availability_message}
                              className="flex items-start gap-1.5 text-xs leading-snug text-[#5B6678]"
                            >
                              <Wrench
                                size={13}
                                className="mt-0.5 shrink-0 text-[#D98A00]"
                              />
                              <span className="line-clamp-2">
                                {vehicle.availability_message}
                              </span>
                            </p>
                          ) : (
                            <span className="text-[#8A97B8]">—</span>
                          )}
                        </td>

                        {/* ACTIONS */}
                        <td className="px-5 py-5">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => onViewVehicle(vehicle)}
                              aria-label={`View ${vehicle.vehicle_name}`}
                              title="View"
                              className={`${ICON_BUTTON} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                            >
                              <Eye size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => onEditVehicle(vehicle)}
                              aria-label={`Edit ${vehicle.vehicle_name}`}
                              title="Edit"
                              className={`${ICON_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteVehicle(vehicle)}
                              aria-label={`Delete ${vehicle.vehicle_name}`}
                              title="Delete"
                              className={`${ICON_BUTTON} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

                        <LazyListFooter
              shown={list.shown}
              total={list.total}
              hasMore={list.hasMore}
              noun="vehicles"
              sentinelRef={list.sentinelRef}
            />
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
      className="stat-card flex min-h-28 items-center justify-between gap-4 rounded-[20px] border-l-[7px] bg-white py-4 pl-5 pr-5 font-['Nunito',ui-sans-serif,system-ui,sans-serif] shadow-[0_6px_10px_rgba(0,0,0,0.22)]"
      style={{ borderLeftColor: edge, "--stat-edge": edge } as React.CSSProperties}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase leading-snug tracking-wide text-[#4A5568]">
          {label}
        </p>
        <p className="mt-1 text-4xl font-extrabold leading-none tabular-nums text-[#1B3A80]">
          {value.toLocaleString()}
        </p>
      </div>

      <span className="stat-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6E6E6] text-[#1B3A80]">
        {icon}
      </span>
    </article>
  );
};

export default VehicleList;