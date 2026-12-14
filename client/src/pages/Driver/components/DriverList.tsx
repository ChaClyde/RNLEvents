import {
  useMemo,
  useState,
  type FC,
  type ReactNode,
} from "react";
import { LazyListFooter, useLazyList } from "../../../components/LazyList/useLazyList";
import {
  Download,
  Layers,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import Spinner from "../../../components/Spinner/Spinner";
import {
  DRIVER_STATUSES,
  type DriverColumns,
  type DriverStatus,
} from "../../../interfaces/DriverColumns";
import {
  getAvailabilityPeriod,
  getDriverStatusStyle,
} from "../../../interfaces/DriverHelpers";

interface DriverListProps {
  drivers: DriverColumns[];
  loading: boolean;
  onAddDriver: () => void;
  onEditDriver: (driver: DriverColumns) => void;
  onDeleteDriver: (driver: DriverColumns) => void;
  onRefresh?: () => void;
}

// Palette shared with the Vehicle List, Venue List and User List
const GRADIENT =
  "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const ICON_BUTTON =
  "inline-flex h-8 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40";

// ==========================================
// HELPERS
// ==========================================

const getInitials = (driver: DriverColumns): string =>
  (driver.driver_name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

const DriverList: FC<DriverListProps> = ({
  drivers,
  loading,
  onAddDriver,
  onEditDriver,
  onDeleteDriver,
  onRefresh,
}) => {
  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | DriverStatus>("all");

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredDrivers = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim();

    return drivers.filter((driver) => {
      const matchesSearch =
        keyword === "" ||
        driver.driver_name.toLowerCase().includes(keyword) ||
        (driver.contact_number ?? "").toLowerCase().includes(keyword) ||
        (driver.email ?? "").toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "all" || driver.driver_status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [drivers, searchTerm, statusFilter]);

  const hasActiveFilters = Boolean(searchTerm || statusFilter !== "all");

  const handleClearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
  };

  const list = useLazyList(filteredDrivers);

  // ==========================================
  // STATISTICS
  // ==========================================

  const availableCount = drivers.filter(
    (driver) => driver.driver_status === "Available",
  ).length;

  const notAvailableCount = drivers.length - availableCount;

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = async () => {
    if (filteredDrivers.length === 0) return;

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
    doc.text("Driver Management Report", margin, 40);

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

    const onLeaveCount = drivers.filter(
      (driver) => driver.driver_status === "On Leave" || driver.driver_status === "Sick Leave",
    ).length;
    const unavailableCount = drivers.filter(
      (driver) => driver.driver_status === "Unavailable",
    ).length;
    const cards: [string, number][] = [
      ["Total Drivers", drivers.length],
      ["Available", availableCount],
      ["On Leave", onLeaveCount],
      ["Unavailable", unavailableCount],
      ["Filtered Results", filteredDrivers.length],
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
      doc.setFontSize(7);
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
      if (label === "On Leave" || label === "Sick Leave") return "amber";
      return "gray";
    };

    autoTable(doc, {
      startY: boxTop + boxHeight + 6,
      margin: { left: margin, right: margin },
      head: [["Driver", "Contact Number", "Email", "Status", "Availability Period", "Remarks"]],
      body: filteredDrivers.map((driver) => [
        driver.driver_name,
        driver.contact_number || "—",
        driver.email || "—",
        driver.driver_status,
        getAvailabilityPeriod(driver) || "—",
        driver.status_remarks || "—",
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
        0: { cellWidth: 36, fontStyle: "bold" },
        1: { cellWidth: 28 },
        3: { cellWidth: 26, halign: "left", cellPadding: { left: 6, right: 2, top: 2.2, bottom: 2.2 } },
        4: { cellWidth: 32 },
      },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        if (data.column.index === 0) {
          data.cell.styles.fillColor = [232, 241, 255];
          data.cell.styles.textColor = navy;
        }
        if (data.column.index === 3) {
          const tone = statusTone(String(data.cell.raw));
          data.cell.styles.textColor =
            tone === "green" ? [22, 163, 74] : tone === "amber" ? [161, 98, 7] : [100, 116, 139];
          data.cell.styles.fontStyle = "bold";
        }
      },
      didDrawCell: (data) => {
        if (data.section !== "body" || data.column.index !== 3) return;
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

    doc.save("driver-management-report.pdf");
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
            "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            Driver Management
          </h1>
          <p className="text-lg leading-tight text-white">
            Manage drivers and their availability.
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
          label="Total Drivers"
          value={drivers.length}
          icon={<Users size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Available"
          value={availableCount}
          icon={<UserCheck size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Not Available"
          value={notAvailableCount}
          icon={<UserX size={18} />}
          edge="var(--stat-6)"
        />
        <StatCard
          label="Filtered Results"
          value={filteredDrivers.length}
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
            placeholder="Search name, contact or email..."
            aria-label="Search drivers"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as "all" | DriverStatus)
          }
          aria-label="Filter by status"
          className={`${FIELD} min-w-0`}
        >
          <option value="all">All Status</option>
          {DRIVER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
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
            disabled={filteredDrivers.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={onAddDriver}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500]"
          >
            <UserPlus size={16} aria-hidden="true" />
            Add Driver
          </button>
        </div>
      </section>

      {/* DRIVER TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredDrivers.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Users size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">No drivers found</h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              {hasActiveFilters
                ? "Try adjusting your search or filters."
                : "Start by adding your first driver."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4">Driver</th>
                    <th className="px-5 py-4">Contact</th>
                    <th className="px-5 py-4">Availability</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {list.visible.map((driver, index) => {
                    const period = getAvailabilityPeriod(driver);

                    return (
                      <tr
                        key={driver.driver_id}
                        className="transition hover:bg-[#F5F8FF]"
                      >
                        {/* NUMBER */}
                        <td className="px-5 py-5 text-center tabular-nums text-[#5B6678]">
                          {index + 1}
                        </td>

                        {/* DRIVER (avatar + name) */}
                        <td className="max-w-[260px] px-5 py-5">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                              style={{ backgroundImage: GRADIENT }}
                            >
                              {getInitials(driver)}
                            </div>

                            <div className="font-bold text-[#112138]">
                              {driver.driver_name}
                            </div>
                          </div>
                        </td>

                        {/* CONTACT */}
                        <td className="px-5 py-5 text-[#5B6678]">
                          <p>{driver.contact_number || "—"}</p>
                          {driver.email && (
                            <p className="mt-0.5 text-xs text-[#8A97B8]">
                              {driver.email}
                            </p>
                          )}
                        </td>

                        {/* AVAILABILITY */}
                        <td className="max-w-[260px] px-5 py-5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${getDriverStatusStyle(
                              driver.driver_status,
                            )}`}
                          >
                            {driver.driver_status}
                          </span>

                          {period && (
                            <p className="mt-1.5 text-xs text-[#5B6678]">
                              {period}
                            </p>
                          )}

                          {driver.status_remarks && (
                            <p
                              title={driver.status_remarks}
                              className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#8A97B8]"
                            >
                              {driver.status_remarks}
                            </p>
                          )}
                        </td>

                        {/* ACTIONS */}
                        <td className="px-5 py-5">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => onEditDriver(driver)}
                              aria-label={`Edit ${driver.driver_name}`}
                              title="Edit"
                              className={`${ICON_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteDriver(driver)}
                              aria-label={`Delete ${driver.driver_name}`}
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
              noun="drivers"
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

export default DriverList;