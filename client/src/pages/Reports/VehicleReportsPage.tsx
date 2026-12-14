import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { isAxiosError } from "axios";
import {
  Car,
  ChevronDown,
  FileDown,
  FileSpreadsheet,
  Gauge,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Permission } from "../../permissions";
import { usePermissions } from "../../hooks/usePermissions";
import {
  downloadReportResponse,
  printReportResponse,
} from "../../services/downloadReport";
import {
  isRollingPeriod,
  PERIOD_OPTIONS,
  periodRange,
  todayIso,
  type PeriodKind,
} from "./reportPeriod";
import VehicleReportService, {
  type VehicleOperations,
  type VehicleReportBookingRow,
  type VehicleReportCard,
  type VehicleReportDrivers,
  type VehicleReportFilters,
  type VehicleReportOfficeRow,
  type VehicleReportSummary,
  type VehicleReportTrends,
  type VehicleReportUtilization,
} from "../../services/VehicleReportService";
import { LazyLoadSpinner, useLoadMoreSentinel } from "../../components/LazyList/useLazyList";
import DashboardChart from "../Dashboard/components/DashboardChart";
import DashboardSkeleton from "../Dashboard/components/DashboardSkeleton";
import StatCard from "../Dashboard/components/StatCard";
import { formatDate, formatDateTime, formatRange, formatTime, humanize } from "./reportFormat";
import {
  BackToReports,
  DataTable,
  EmptyState,
  HorizontalBars,
  InfoNote,
  InlineBar,
  Pill,
  SectionCard,
  SortToggle,
  TabBar,
  type Column,
  type Tone,
} from "./reportParts";
import {
  bannerClass,
  bannerExcelBtn,
  bannerPdfBtn,
  bannerPrintBtn,
  cardClass,
  errorBoxClass,
  fieldLabelClass,
  highlightCardClass,
  highlightLabelClass,
  highlightValueClass,
  inputClass,
  outlineBtn,
  primaryBtn,
  statusPillClass,
} from "./reportStyles";

/* ------------------------------------------------------------------ */
/* Config                                                             */
/* ------------------------------------------------------------------ */

type VehicleReportMode = "bookings" | "driver" | "usage";
type ExportDocument = NonNullable<VehicleReportFilters["document"]>;

const MODE_META: Record<
  VehicleReportMode,
  { title: string; subtitle: string; Icon: LucideIcon }
> = {
  bookings: {
    title: "Vehicle Reports",
    subtitle: "Daily, weekly, monthly, and yearly trip reports.",
    Icon: Car,
  },
  driver: {
    title: "Driver Reports",
    subtitle: "Driver assignments, workload, availability, leave, and license expiration.",
    Icon: UserRound,
  },
  usage: {
    title: "Vehicle Usage Reports",
    subtitle:
      "How often each vehicle is used during the selected period, separate from current availability.",
    Icon: Gauge,
  },
};

const EXPORT_OPTIONS: Record<VehicleReportMode, { value: string; label: string }[]> = {
  bookings: [
    { value: "summary", label: "Vehicle booking summary" },
    { value: "history", label: "Booking history" },
    { value: "department", label: "Department transportation" },
    { value: "destination", label: "Trip destinations" },
    { value: "assignment", label: "Assignment history" },
    { value: "approval", label: "Approval history" },
    { value: "performance", label: "Trip performance" },
  ],
  driver: [
    { value: "driver_summary", label: "Driver summary" },
    { value: "driver_information", label: "Driver information" },
    { value: "driver_assignment", label: "Assignment history" },
    { value: "driver_workload", label: "Workload" },
    { value: "driver_leave", label: "Leave" },
    { value: "driver_license", label: "License monitoring" },
    { value: "driver_availability", label: "Availability" },
  ],
  usage: [
    { value: "usage_summary", label: "Usage summary" },
    { value: "usage_utilization", label: "Utilization" },
    { value: "usage_most", label: "Most used vehicles" },
    { value: "usage_least", label: "Least used vehicles" },
    { value: "usage_availability", label: "Availability" },
    { value: "usage_department", label: "Department usage" },
    { value: "usage_demand", label: "Demand" },
    { value: "usage_history", label: "Usage history" },
  ],
};

const TABS: Record<VehicleReportMode, { key: string; label: string; document: string }[]> = {
  bookings: [
    { key: "overview", label: "Overview", document: "summary" },
    { key: "departments", label: "Departments", document: "department" },
    { key: "destinations", label: "Destinations", document: "destination" },
    { key: "assignments", label: "Assignments", document: "assignment" },
    { key: "approvals", label: "Approvals", document: "approval" },
    { key: "performance", label: "Performance", document: "performance" },
    { key: "bookings", label: "Bookings", document: "history" },
  ],
  driver: [
    { key: "overview", label: "Overview", document: "driver_summary" },
    { key: "drivers", label: "Drivers", document: "driver_information" },
    { key: "assignments", label: "Assignments", document: "driver_assignment" },
    { key: "workload", label: "Workload", document: "driver_workload" },
    { key: "leave", label: "Leave", document: "driver_leave" },
    { key: "licenses", label: "Licenses", document: "driver_license" },
  ],
  usage: [
    { key: "overview", label: "Overview", document: "usage_summary" },
    { key: "utilization", label: "Utilization", document: "usage_utilization" },
    { key: "availability", label: "Availability", document: "usage_availability" },
    { key: "departments", label: "Departments", document: "usage_department" },
    { key: "demand", label: "Demand", document: "usage_demand" },
    { key: "history", label: "History", document: "usage_history" },
  ],
};

const DRIVER_ONLY_TABS = ["drivers", "leave", "licenses"];

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

const STAGE_OPTIONS = [
  { value: "", label: "All stages" },
  { value: "office_head", label: "Unit Head" },
  { value: "vehicle_admin", label: "Vehicle Admin" },
  { value: "vehicle_approval", label: "Budget Approvals" },
  { value: "oic_budget", label: "OIC, Accounting/Budgeting" },
  { value: "super_admin", label: "Super Admin" },
];

const LIST_OPTIONS = [
  { value: "", label: "All matching trips" },
  { value: "upcoming", label: "Upcoming approved" },
  { value: "past", label: "Return date has passed" },
];

const VEHICLE_STATUS_OPTIONS = [
  { value: "", label: "All current statuses" },
  { value: "available", label: "Available" },
  { value: "unavailable", label: "Unavailable" },
  { value: "maintenance", label: "Maintenance" },
];

const UTILIZATION_OPTIONS = [
  { value: "", label: "All utilization levels" },
  { value: "unused", label: "Unused, 0%" },
  { value: "low", label: "Low, 1–25%" },
  { value: "moderate", label: "Moderate, 26–50%" },
  { value: "high", label: "High, 51–75%" },
  { value: "very_high", label: "Very high, 76–100%" },
];

const DRIVER_STATUS_OPTIONS = [
  { value: "", label: "All driver statuses" },
  { value: "Available", label: "Available" },
  { value: "On Leave", label: "On Leave" },
  { value: "Sick Leave", label: "Sick Leave" },
  { value: "Unavailable", label: "Unavailable" },
];

const LEAVE_OPTIONS = [
  { value: "", label: "All leave states" },
  { value: "on_leave", label: "On leave" },
  { value: "sick", label: "Sick leave" },
  { value: "none", label: "Not on leave" },
];

const LICENSE_OPTIONS = [
  { value: "", label: "All license states" },
  { value: "valid", label: "Valid, more than 90 days" },
  { value: "expiring", label: "Expiring soon, 31–90 days" },
  { value: "critical", label: "Critical, 1–30 days" },
  { value: "expired", label: "Expired" },
  { value: "unrecorded", label: "No expiration recorded" },
];

const LICENSE_WINDOW_OPTIONS = [
  { value: 30, label: "30 days" },
  { value: 60, label: "60 days" },
  { value: 90, label: "90 days" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const errorMessage = (err: unknown): string =>
  isAxiosError(err) && err.response?.status === 403
    ? "You do not have permission to view vehicle reports."
    : "Unable to load vehicle reports. Please try again.";

const buildFilters = (day: string, mode: VehicleReportMode): VehicleReportFilters => {
  const range = periodRange("daily", day);
  return {
    start_date: range.start,
    end_date: range.end,
    status: "",
    office_id: "",
    vehicle_id: "",
    driver_id: "",
    destination: "",
    search: "",
    list: "",
    page: 1,
    per_page: 15,
    sort: "travel_date",
    direction: "desc",
    report: mode === "driver" ? "driver" : mode === "usage" ? "usage" : "daily",
  };
};

const availabilityTone = (value?: string | null): Tone => {
  const text = (value ?? "").toLowerCase();
  if (text.includes("unavailable")) return "bad";
  if (text.includes("available")) return "good";
  if (text.includes("maintenance") || text.includes("leave") || text.includes("sick")) return "warn";
  return "neutral";
};

const licenseTone = (value?: string | null): Tone => {
  const text = (value ?? "").toLowerCase();
  if (text.includes("expired") || text.includes("critical")) return "bad";
  if (text.includes("expiring")) return "warn";
  if (text.includes("valid")) return "good";
  return "neutral";
};

const daysRemainingLabel = (days: number | null | undefined): string => {
  if (days === null || days === undefined) return "—";
  if (days < 0) return `${Math.abs(days)} overdue`;
  return String(days);
};

const rateLabel = (rate: number | null | undefined): string =>
  rate === null || rate === undefined ? "—" : `${rate}%`;

function SelectField({
  label,
  value,
  onChange,
  options,
  className = "",
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  options: { value: string | number; label: string }[];
  className?: string;
}) {
  return (
    <label className={`${fieldLabelClass} ${className}`}>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={inputClass}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

const VehicleReportsContent = ({ mode }: { mode: VehicleReportMode }) => {
  const { Icon, title: pageTitle, subtitle: pageSubtitle } = MODE_META[mode];
  const fixedReport: "driver" | "usage" | null =
    mode === "driver" ? "driver" : mode === "usage" ? "usage" : null;
  const isBookings = mode === "bookings";

  const { can, canAny } = usePermissions();
  const canOpen = canAny([
    Permission.REPORTS_VIEW_VEHICLE,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OFFICE,
  ]);

  const [initial] = useState(() => {
    const day = todayIso();
    return { day, filters: buildFilters(day, mode) };
  });

  const [filters, setFilters] = useState<VehicleReportFilters>(initial.filters);
  const [applied, setApplied] = useState<VehicleReportFilters>(initial.filters);
  const [periodKind, setPeriodKind] = useState<PeriodKind>("daily");
  const [anchor, setAnchor] = useState(initial.day);
  const [tab, setTab] = useState("overview");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [summary, setSummary] = useState<VehicleReportSummary | null>(null);
  const [trends, setTrends] = useState<VehicleReportTrends | null>(null);
  const [utilization, setUtilization] = useState<VehicleReportUtilization | null>(null);
  const [drivers, setDrivers] = useState<VehicleReportDrivers | null>(null);
  const [offices, setOffices] = useState<VehicleReportOfficeRow[]>([]);
  const [bookings, setBookings] = useState<VehicleReportBookingRow[]>([]);
  const [operations, setOperations] = useState<VehicleOperations | null>(null);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });

  const [exportDocument, setExportDocument] = useState<ExportDocument>(
    TABS[mode][0].document as ExportDocument,
  );
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "excel" | "print" | null>(null);
  const [exportError, setExportError] = useState("");
  const [groupSort, setGroupSort] = useState<"count" | "name">("count");

  const loadingMoreRef = useRef(false);
  const requestRef = useRef(0);

  /* ----- loading ----- */

  const loadReports = useCallback(async () => {
    if (!canOpen) {
      setLoading(false);
      return;
    }

    const requestId = ++requestRef.current;
    const isCurrent = () => requestId === requestRef.current;
    const page = applied.page ?? 1;

    if (page > 1) {
      setLoadingMore(true);
      setLoadMoreError("");
      try {
        const response = await VehicleReportService.bookings(applied);
        if (!isCurrent()) return;
        setBookings((current) => {
          const seen = new Set(current.map((row) => row.vehicle_booking_id));
          return [
            ...current,
            ...response.data.data.filter((row) => !seen.has(row.vehicle_booking_id)),
          ];
        });
        setMeta(response.data.meta);
      } catch (err) {
        if (isCurrent()) setLoadMoreError(errorMessage(err));
      } finally {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
      return;
    }

    setLoading(true);
    setLoadingMore(false);
    setError("");
    setLoadMoreError("");

    try {
      // Each mode only fetches what it actually renders.
      const [
        summaryRes,
        trendsRes,
        utilizationRes,
        driversRes,
        officesRes,
        bookingsRes,
        operationsRes,
      ] = await Promise.all([
        VehicleReportService.summary(applied),
        isBookings ? VehicleReportService.trends(applied) : Promise.resolve(null),
        mode !== "driver" ? VehicleReportService.utilization(applied) : Promise.resolve(null),
        mode !== "usage" ? VehicleReportService.drivers(applied) : Promise.resolve(null),
        isBookings ? VehicleReportService.offices(applied) : Promise.resolve(null),
        isBookings ? VehicleReportService.bookings(applied) : Promise.resolve(null),
        isBookings ? VehicleReportService.operations(applied) : Promise.resolve(null),
      ]);
      if (!isCurrent()) return;

      setSummary(summaryRes.data.data);
      setTrends(trendsRes?.data.data ?? null);
      setUtilization(utilizationRes?.data.data ?? null);
      setDrivers(driversRes?.data.data ?? null);
      setOffices(officesRes?.data.data ?? []);
      setBookings(bookingsRes?.data.data ?? []);
      setMeta(
        bookingsRes?.data.meta ?? { current_page: 1, last_page: 1, per_page: 15, total: 0 },
      );
      setOperations(operationsRes?.data.data ?? null);
    } catch (err) {
      if (isCurrent()) setError(errorMessage(err));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [canOpen, mode, isBookings, applied]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const canLoadMore =
    isBookings &&
    !loading &&
    !loadingMore &&
    !loadMoreError &&
    (applied.page ?? 1) < meta.last_page;
  const sentinelRef = useLoadMoreSentinel(canLoadMore, () => {
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setApplied((current) => ({ ...current, page: (current.page ?? 1) + 1 }));
  });

  const retryLoadMore = () => {
    loadingMoreRef.current = true;
    void loadReports();
  };

  /* ----- filters ----- */

  // Merge only the changed keys so sort/page/other applied values are never overwritten.
  const commit = useCallback((patch: Partial<VehicleReportFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setApplied((current) => ({ ...current, ...patch, page: 1 }));
  }, []);

  const updateFilter = <K extends keyof VehicleReportFilters>(
    key: K,
    value: VehicleReportFilters[K],
  ) => {
    if (key === "search" || key === "destination") {
      // Text inputs are debounced below.
      setFilters((current) => ({ ...current, [key]: value }));
      return;
    }
    commit({ [key]: value } as Partial<VehicleReportFilters>);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setApplied((current) => {
        if (
          (current.search ?? "") === (filters.search ?? "") &&
          (current.destination ?? "") === (filters.destination ?? "")
        ) {
          return current;
        }
        return {
          ...current,
          search: filters.search,
          destination: filters.destination,
          page: 1,
        };
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [filters.search, filters.destination]);

  const applyPeriod = (kind: PeriodKind, day: string) => {
    const range = periodRange(kind, day);
    setPeriodKind(kind);
    commit({ report: fixedReport ?? kind, start_date: range.start, end_date: range.end });
  };

  const changeAnchor = (day: string) => {
    setAnchor(day);
    applyPeriod(periodKind, day);
  };

  const resetFilters = () => {
    const day = todayIso();
    const next = buildFilters(day, mode);
    setAnchor(day);
    setPeriodKind("daily");
    setFilters(next);
    setApplied(next);
  };

  const sortBy = (column: string) => {
    setApplied((current) => ({
      ...current,
      sort: column,
      direction: current.sort === column && current.direction === "asc" ? "desc" : "asc",
      page: 1,
    }));
  };

  /* ----- export ----- */

  const exportFilters = useMemo(() => {
    const { page: _page, per_page: _perPage, ...rest } = applied;
    return { ...rest, document: exportDocument };
  }, [applied, exportDocument]);

  const exportReport = async (format: "pdf" | "excel" | "print") => {
    if (exporting) return;

    setExporting(format);
    setExportError("");

    try {
      if (format === "excel") {
        const excel = await VehicleReportService.exportExcel(exportFilters);
        await downloadReportResponse(excel, "FilSched-Vehicle-Report.xlsx");
        return;
      }
      const response = await VehicleReportService.exportPdf(exportFilters);
      if (format === "print") {
        await printReportResponse(response);
        return;
      }
      await downloadReportResponse(response, "FilSched-Vehicle-Report.pdf");
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : "Unable to export the vehicle report. Please try again.",
      );
    } finally {
      setExporting(null);
    }
  };

  /* ----- derived data ----- */

  const reportKind = periodKind;
  const usage = utilization?.usage;
  const canViewDrivers = !!drivers?.can_view_drivers;

  const sortedOffices = useMemo(() => {
    const rows = [...offices];
    rows.sort((left, right) =>
      groupSort === "name"
        ? left.office_name.localeCompare(right.office_name)
        : right.total - left.total || left.office_name.localeCompare(right.office_name),
    );
    return rows;
  }, [offices, groupSort]);

  const topOffice = useMemo(
    () => [...offices].filter((row) => row.total > 0).sort((a, b) => b.total - a.total)[0],
    [offices],
  );
  const maxOfficeTotal = Math.max(1, ...offices.map((row) => row.total));
  const topVehicle = utilization?.most_frequent?.[0];
  const topDriver = drivers?.assignments?.[0];

  const leaveRows = useMemo(
    () =>
      (drivers?.leave ?? []).filter(
        (row) => row.status === "On Leave" || row.status === "Sick Leave",
      ),
    [drivers],
  );

  const counts: Record<string, number | undefined> = {
    departments: isBookings ? offices.length : usage?.departments.length,
    destinations: operations?.destination_rows.length,
    assignments: isBookings
      ? operations?.assignments.length
      : (drivers?.assignment_history ?? []).length,
    approvals: operations?.approvals.length,
    bookings: meta.total,
    drivers: (drivers?.profiles ?? []).length,
    workload: (drivers?.workload ?? []).length,
    leave: leaveRows.length,
    licenses: (drivers?.license_rows ?? []).length,
    utilization: usage?.vehicles.length,
    availability: usage?.vehicles.length,
    history: usage?.history.length,
  };

  const tabs = useMemo(
    () =>
      TABS[mode]
        .filter((item) => !(mode === "driver" && DRIVER_ONLY_TABS.includes(item.key) && !canViewDrivers))
        .map((item) => ({ ...item, count: counts[item.key] })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, canViewDrivers, offices, operations, drivers, usage, leaveRows, meta.total],
  );
  const activeTab = tabs.some((item) => item.key === tab) ? tab : tabs[0].key;

  const selectTab = (key: string) => {
    setTab(key);
    const doc = TABS[mode].find((item) => item.key === key)?.document;
    if (doc) setExportDocument(doc as ExportDocument);
  };

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const anchorYear = Number(anchor.slice(0, 4)) || currentYear;
    const top = Math.max(currentYear + 1, anchorYear);
    const bottom = Math.min(currentYear - 9, anchorYear);
    const years: number[] = [];
    for (let year = top; year >= bottom; year -= 1) years.push(year);
    return years;
  }, [anchor]);

  const initialLoading = loading && !summary;
  const refreshing = loading && !!summary;
  const showResults = !error && !initialLoading;

  /* ----- permission gate (all hooks are above) ----- */

  if (!can(Permission.REPORTS_VIEW) || !canOpen) {
    return (
      <div className={`${cardClass} p-8`}>
        <h1 className="text-2xl font-bold text-[#002583]">{pageTitle}</h1>
        <p className="mt-2 text-sm text-[#5B6678]">This report is not available for this role.</p>
      </div>
    );
  }

  /* ----- filter chips ----- */

  const chips: { key: string; label: string; clear: () => void }[] = [];
  const addChip = (key: keyof VehicleReportFilters, label: string, text?: string) => {
    const value = filters[key];
    if (value === undefined || value === null || value === "") return;
    chips.push({
      key: String(key),
      label: `${label}: ${text ?? String(value)}`,
      clear: () => commit({ [key]: "" } as Partial<VehicleReportFilters>),
    });
  };
  addChip("status", "Status");
  addChip("approval_stage", "Stage", humanize(filters.approval_stage));
  addChip(
    "office_id",
    "Office",
    summary?.options.offices.find((o) => o.office_id === Number(filters.office_id))?.office_name,
  );
  addChip(
    "vehicle_id",
    "Vehicle",
    summary?.options.vehicles.find((v) => v.vehicle_id === Number(filters.vehicle_id))
      ?.vehicle_name,
  );
  addChip(
    "driver_id",
    "Driver",
    summary?.options.drivers.find((d) => d.driver_id === Number(filters.driver_id))?.driver_name,
  );
  addChip("destination", "Destination");
  addChip("search", "Search");
  addChip("list", "Trips", filters.list === "upcoming" ? "Upcoming approved" : "Return date passed");
  if (mode === "usage") {
    addChip("vehicle_type", "Type");
    addChip("vehicle_status", "Vehicle status");
    addChip("utilization_class", "Utilization", humanize(filters.utilization_class));
  }
  if (mode === "driver") {
    addChip("driver_status", "Driver status");
    addChip("leave_status", "Leave", humanize(filters.leave_status));
    addChip("license_status", "License", humanize(filters.license_status));
  }
  const advancedCount = chips.filter((chip) => chip.key !== "status" && chip.key !== "search").length;

  /* ----- shared bits ----- */

  const tableTitle =
    reportKind === "weekly"
      ? "Weekly vehicle bookings and trips"
      : reportKind === "monthly"
        ? "Monthly vehicle bookings and trips"
        : reportKind === "6m"
          ? "Vehicle bookings from the last 6 months"
          : reportKind === "yearly" || reportKind === "12m"
            ? "Vehicle bookings for the selected year"
            : "Daily vehicle bookings and trips";

  const trendChart = trends
    ? reportKind === "weekly"
      ? trends.weekly
      : reportKind === "monthly" || reportKind === "6m"
        ? trends.monthly
        : reportKind === "yearly" || reportKind === "12m"
          ? trends.yearly
          : trends.daily
    : null;

  const bookingColumns: Column<VehicleReportBookingRow>[] = [
    { key: "id", header: "ID", sortKey: "vehicle_booking_id", render: (r) => r.vehicle_booking_id },
    { key: "req", header: "Requester", sortKey: "requested_by", strong: true, render: (r) => r.requested_by },
    { key: "office", header: "Office", sortKey: "office_name", render: (r) => r.office ?? "—" },
    { key: "dest", header: "Destination", sortKey: "destination", render: (r) => r.destination },
    { key: "purpose", header: "Purpose", sortKey: "purpose", render: (r) => r.purpose },
    { key: "vehicle", header: "Vehicle", sortKey: "vehicle_name", render: (r) => r.vehicle ?? "—" },
    { key: "driver", header: "Driver", sortKey: "driver_name", render: (r) => r.driver ?? "—" },
    {
      key: "dep",
      header: "Departure",
      sortKey: "travel_date",
      nowrap: true,
      render: (r) => (
        <>
          <div>{formatDate(r.travel_date)}</div>
          <div className="text-xs text-[#5B6678]">{formatTime(r.departure_time) ?? ""}</div>
        </>
      ),
    },
    {
      key: "ret",
      header: "Return",
      sortKey: "expected_return_date",
      nowrap: true,
      render: (r) => (
        <>
          <div>{formatDate(r.expected_return_date)}</div>
          <div className="text-xs text-[#5B6678]">{formatTime(r.expected_return_time) ?? ""}</div>
        </>
      ),
    },
    { key: "pax", header: "Passengers", sortKey: "passenger_count", render: (r) => r.passenger_count },
    {
      key: "status",
      header: "Status",
      sortKey: "status",
      render: (r) => <span className={`${statusPillClass(r.status)} capitalize`}>{r.status}</span>,
    },
    {
      key: "stage",
      header: "Stage",
      sortKey: "approval_stage",
      render: (r) => <span className="capitalize">{humanize(r.approval_stage)}</span>,
    },
  ];

  /* ----- panels: bookings ----- */

  const bookingsPanel = () => {
    switch (activeTab) {
      case "overview":
        return (
          <>
            {operations ? (
              <InfoNote>
                <p>
                  Completed trips stay at zero because FilSched does not store a trip completion
                  record. Past approved bookings are not counted as completed. Distance and actual
                  departure or return times are not recorded.
                </p>
              </InfoNote>
            ) : null}

            <div className="grid gap-4 md:grid-cols-3">
              <section className={highlightCardClass}>
                <h2 className={highlightLabelClass}>Department with the most trips</h2>
                <p className={highlightValueClass}>
                  {topOffice ? `${topOffice.office_name} · ${topOffice.total}` : "None in this period."}
                </p>
              </section>
              <section className={highlightCardClass}>
                <h2 className={highlightLabelClass}>Most frequently used vehicle</h2>
                <p className={highlightValueClass}>
                  {topVehicle ? `${topVehicle.label} · ${topVehicle.value}` : "None in this period."}
                </p>
              </section>
              <section className={highlightCardClass}>
                <h2 className={highlightLabelClass}>Most frequently booked driver</h2>
                <p className={highlightValueClass}>
                  {topDriver ? `${topDriver.label} · ${topDriver.value}` : "None in this period."}
                </p>
              </section>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              {trendChart ? <DashboardChart chart={trendChart} variant="bar" /> : null}
              {operations ? (
                <DashboardChart chart={operations.status} variant="distribution" />
              ) : trends ? (
                <DashboardChart chart={trends.status_distribution} variant="distribution" />
              ) : null}
              {operations ? (
                <>
                  <DashboardChart chart={operations.monthly} variant="line" />
                  <DashboardChart chart={operations.departments} variant="bar" />
                  <HorizontalBars
                    title={operations.destinations.title}
                    points={operations.destinations.series}
                  />
                  <DashboardChart chart={operations.vehicles} variant="bar" />
                </>
              ) : null}
            </div>
          </>
        );

      case "departments":
        return (
          <SectionCard
            title="Departments sorted by trips"
            actions={
              <SortToggle
                value={groupSort}
                onChange={setGroupSort}
                options={[
                  { value: "count", label: "Most trips" },
                  { value: "name", label: "Name" },
                ]}
              />
            }
          >
            {offices.length === 0 ? (
              <EmptyState message="No office trip totals for the selected filters." />
            ) : (
              <DataTable
                rows={sortedOffices}
                rowKey={(r) => r.office_id ?? r.office_name}
                columns={[
                  { key: "office", header: "Office", strong: true, render: (r) => r.office_name },
                  {
                    key: "total",
                    header: "Total",
                    render: (r) => (
                      <>
                        <span className="font-semibold tabular-nums">{r.total}</span>
                        <InlineBar value={r.total} max={maxOfficeTotal} />
                      </>
                    ),
                  },
                  { key: "pending", header: "Pending", render: (r) => r.pending },
                  { key: "approved", header: "Approved", render: (r) => r.approved },
                  { key: "rejected", header: "Rejected", render: (r) => r.rejected },
                  { key: "cancelled", header: "Cancelled", render: (r) => r.cancelled },
                  { key: "pax", header: "Passengers", render: (r) => r.passengers ?? 0 },
                  { key: "dest", header: "Destinations", render: (r) => r.top_destinations || "—" },
                ]}
              />
            )}
          </SectionCard>
        );

      case "destinations": {
        const rows = operations?.destination_rows ?? [];
        const max = Math.max(1, ...rows.map((r) => r.trips));
        return (
          <SectionCard title="Trip destinations" description="Distance is not recorded for trips.">
            {rows.length === 0 ? (
              <EmptyState message="No destinations for the selected filters." />
            ) : (
              <DataTable
                rows={rows}
                rowKey={(r) => r.destination}
                columns={[
                  { key: "dest", header: "Destination", strong: true, render: (r) => r.destination },
                  {
                    key: "trips",
                    header: "Trips",
                    render: (r) => (
                      <>
                        <span className="tabular-nums">{r.trips}</span>
                        <InlineBar value={r.trips} max={max} />
                      </>
                    ),
                  },
                  { key: "dept", header: "Departments", render: (r) => r.departments || "—" },
                  { key: "period", header: "Usual period", render: (r) => r.top_period || "—" },
                  { key: "pax", header: "Passengers", render: (r) => r.passengers },
                ]}
              />
            )}
          </SectionCard>
        );
      }

      case "assignments": {
        const rows = operations?.assignments ?? [];
        return (
          <SectionCard title="Vehicle assignments">
            {rows.length === 0 ? (
              <EmptyState message="No vehicle assignments for the selected filters." />
            ) : (
              <DataTable
                rows={rows}
                rowKey={(r) => r.vehicle_booking_id}
                columns={[
                  { key: "vehicle", header: "Vehicle", strong: true, render: (r) => r.vehicle },
                  { key: "booking", header: "Booking", render: (r) => r.vehicle_booking_id },
                  { key: "driver", header: "Driver", render: (r) => r.driver },
                  { key: "office", header: "Department", render: (r) => r.office },
                  { key: "dest", header: "Destination", render: (r) => r.destination },
                  { key: "dep", header: "Departure", nowrap: true, render: (r) => formatDateTime(r.departure) },
                  { key: "ret", header: "Return", nowrap: true, render: (r) => formatDateTime(r.return) },
                  { key: "assigned", header: "Assigned", nowrap: true, render: (r) => formatDateTime(r.assigned_at) },
                ]}
              />
            )}
          </SectionCard>
        );
      }

      case "approvals": {
        const rows = operations?.approvals ?? [];
        return (
          <SectionCard title="Approval history">
            {rows.length === 0 ? (
              <EmptyState message="No approval records for the selected filters." />
            ) : (
              <DataTable
                rows={rows}
                rowKey={(r, i) => `${r.vehicle_booking_id}-${i}`}
                columns={[
                  { key: "booking", header: "Booking", render: (r) => r.vehicle_booking_id },
                  { key: "stage", header: "Stage", render: (r) => <span className="capitalize">{humanize(r.stage)}</span> },
                  { key: "approver", header: "Approver", render: (r) => r.approver },
                  { key: "decision", header: "Decision", render: (r) => <span className="capitalize">{r.decision}</span> },
                  { key: "date", header: "Date", nowrap: true, render: (r) => formatDateTime(r.decided_at) },
                  { key: "reason", header: "Rejection reason", render: (r) => r.rejection_reason || "—" },
                  { key: "days", header: "Days", render: (r) => r.processing_days ?? "—" },
                  { key: "status", header: "Status", render: (r) => <span className="capitalize">{r.status}</span> },
                ]}
              />
            )}
          </SectionCard>
        );
      }

      case "performance":
        return (
          <SectionCard
            title="Trip performance"
            description="Scheduled versus actual departure and return times are not recorded."
          >
            {operations ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <section className={highlightCardClass}>
                  <h3 className={highlightLabelClass}>Completed trips</h3>
                  <p className={highlightValueClass}>Not recorded</p>
                </section>
                <StatCard
                  label="Scheduled approved trips"
                  value={operations.performance.scheduled_trips}
                />
                <section className={highlightCardClass}>
                  <h3 className={highlightLabelClass}>Total distance</h3>
                  <p className={highlightValueClass}>Not recorded</p>
                </section>
                <section className={highlightCardClass}>
                  <h3 className={highlightLabelClass}>Average distance</h3>
                  <p className={highlightValueClass}>Not recorded</p>
                </section>
              </div>
            ) : (
              <EmptyState message="No performance data for this period." />
            )}
          </SectionCard>
        );

      case "bookings":
      default:
        return (
          <SectionCard title={tableTitle}>
            {bookings.length === 0 ? (
              <EmptyState message="No vehicle bookings match the selected filters." />
            ) : (
              <DataTable
                rows={bookings}
                rowKey={(r) => r.vehicle_booking_id}
                columns={bookingColumns}
                sort={applied.sort}
                direction={applied.direction}
                onSort={sortBy}
              />
            )}

            <div className="mt-4 flex flex-col items-center gap-2 text-sm text-[#5B6678]">
              <p>
                Showing {bookings.length} of {meta.total} records
              </p>
              {loadMoreError ? (
                <div
                  role="alert"
                  className="flex items-center gap-3 rounded-xl bg-rose-50 px-3 py-2 text-rose-700 ring-1 ring-rose-200"
                >
                  <span>{loadMoreError}</span>
                  <button
                    type="button"
                    onClick={retryLoadMore}
                    className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                  >
                    Retry
                  </button>
                </div>
              ) : (applied.page ?? 1) < meta.last_page || loadingMore ? (
                <LazyLoadSpinner sentinelRef={sentinelRef as RefObject<HTMLDivElement>} />
              ) : null}
            </div>
          </SectionCard>
        );
    }
  };

  /* ----- panels: driver ----- */

  const driverPanel = () => {
    if (!drivers) {
      return (
        <section className={cardClass}>
          <EmptyState message="No driver data for this period." />
        </section>
      );
    }

    switch (activeTab) {
      case "overview":
        return (
          <>
            <InfoNote>
              <p>
                License numbers are not stored. Contact details are included only for users who can
                view driver records. Leave dates are the current status window. Filing dates, leave
                approvals, and completed trips are not recorded.
              </p>
              <p>
                License categories stay Valid (more than 90 days), Expiring Soon (31–90), Critical
                (1–30), and Expired. The Expiring Licenses card uses the selected{" "}
                {drivers.license_window ?? 30}-day warning.
              </p>
            </InfoNote>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {drivers.cards
                .filter((card) => card.key !== "assigned_trips")
                .map((card) => (
                  <StatCard key={card.key} label={card.label} value={card.value} />
                ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              {drivers.monthly && <DashboardChart chart={drivers.monthly} variant="line" />}
              <DashboardChart chart={drivers.utilization} variant="bar" />
              {drivers.availability && (
                <DashboardChart chart={drivers.availability} variant="distribution" />
              )}
              {drivers.license_chart && (
                <DashboardChart chart={drivers.license_chart} variant="distribution" />
              )}
              {drivers.leave_chart && <DashboardChart chart={drivers.leave_chart} variant="bar" />}
              {drivers.departments && <DashboardChart chart={drivers.departments} variant="bar" />}
            </div>
          </>
        );

      case "drivers": {
        const rows = drivers.profiles ?? [];
        return (
          <SectionCard title="Driver information">
            {rows.length === 0 ? (
              <EmptyState message="No drivers match the selected filters." />
            ) : (
              <DataTable
                rows={rows}
                rowKey={(r) => r.driver_id}
                columns={[
                  { key: "id", header: "ID", render: (r) => r.driver_id },
                  { key: "name", header: "Name", strong: true, render: (r) => r.driver_name },
                  {
                    key: "contact",
                    header: "Contact",
                    render: (r) => (
                      <>
                        <div>{r.contact_number || "—"}</div>
                        {r.email ? <div className="text-xs text-[#5B6678]">{r.email}</div> : null}
                      </>
                    ),
                  },
                  {
                    key: "license",
                    header: "License expiration",
                    nowrap: true,
                    render: (r) => (r.license_expiry ? formatDate(r.license_expiry) : "Not recorded"),
                  },
                  { key: "account", header: "Account", render: (r) => r.account_status },
                  {
                    key: "availability",
                    header: "Availability",
                    render: (r) => <Pill tone={availabilityTone(r.availability)}>{r.availability}</Pill>,
                  },
                ]}
              />
            )}
          </SectionCard>
        );
      }

      case "assignments": {
        const rows = drivers.assignment_history ?? [];
        return (
          <SectionCard title="Assignment history">
            {rows.length === 0 ? (
              <EmptyState message="No driver assignments for the selected filters." />
            ) : (
              <DataTable
                rows={rows}
                rowKey={(r) => r.vehicle_booking_id}
                columns={[
                  { key: "driver", header: "Driver", strong: true, render: (r) => r.driver_name },
                  { key: "vehicle", header: "Vehicle", render: (r) => r.vehicle },
                  { key: "plate", header: "Plate", render: (r) => r.plate_number || "—" },
                  { key: "booking", header: "Booking", render: (r) => r.vehicle_booking_id },
                  { key: "office", header: "Department", render: (r) => r.office },
                  { key: "dest", header: "Destination", render: (r) => r.destination },
                  { key: "purpose", header: "Purpose", render: (r) => r.purpose },
                  { key: "dep", header: "Departure", nowrap: true, render: (r) => formatDate(r.travel_date) },
                  { key: "ret", header: "Return", nowrap: true, render: (r) => formatDate(r.expected_return_date) },
                  { key: "assigned", header: "Assigned", nowrap: true, render: (r) => formatDateTime(r.assigned_at) },
                  { key: "status", header: "Status", render: (r) => <span className="capitalize">{r.status}</span> },
                ]}
              />
            )}
          </SectionCard>
        );
      }

      case "workload": {
        const rows = drivers.workload ?? [];
        const max = Math.max(1, ...rows.map((r) => r.total));
        return (
          <SectionCard title="Workload comparison">
            {rows.length === 0 ? (
              <EmptyState message="No workload rows for the selected filters." />
            ) : (
              <DataTable
                rows={rows}
                rowKey={(r) => r.driver_id}
                columns={[
                  { key: "driver", header: "Driver", strong: true, render: (r) => r.driver_name },
                  {
                    key: "total",
                    header: "Total",
                    render: (r) => (
                      <>
                        <span className="font-semibold tabular-nums">{r.total}</span>
                        <InlineBar value={r.total} max={max} />
                      </>
                    ),
                  },
                  { key: "month", header: "This month", render: (r) => r.monthly },
                  { key: "week", header: "This week", render: (r) => r.weekly },
                  { key: "days", header: "Driving days", render: (r) => r.driving_days },
                  { key: "recent", header: "Most recent", nowrap: true, render: (r) => formatDate(r.recent_assignment) },
                  { key: "avg", header: "Average / month", render: (r) => r.average_per_month },
                ]}
              />
            )}
          </SectionCard>
        );
      }

      case "leave":
        return (
          <SectionCard title="Leave records">
            {leaveRows.length === 0 ? (
              <EmptyState message="No drivers are currently on leave." />
            ) : (
              <DataTable
                rows={leaveRows}
                rowKey={(r) => r.driver_id}
                columns={[
                  { key: "driver", header: "Driver", strong: true, render: (r) => r.driver_name },
                  { key: "type", header: "Type", render: (r) => <Pill tone="warn">{r.status}</Pill> },
                  { key: "start", header: "Start", nowrap: true, render: (r) => formatDate(r.status_start_date) },
                  { key: "end", header: "End", nowrap: true, render: (r) => formatDate(r.status_end_date) },
                  { key: "days", header: "Days", render: (r) => r.leave_days ?? "—" },
                  { key: "remarks", header: "Remarks", render: (r) => r.status_remarks || "—" },
                ]}
              />
            )}
          </SectionCard>
        );

      case "licenses":
      default: {
        const rows = drivers.license_rows ?? [];
        return (
          <SectionCard title="License monitoring">
            {rows.length === 0 ? (
              <EmptyState message="No license records for the selected filters." />
            ) : (
              <DataTable
                rows={rows}
                rowKey={(r) => r.driver_id}
                columns={[
                  { key: "driver", header: "Driver", strong: true, render: (r) => r.driver_name },
                  {
                    key: "exp",
                    header: "Expiration",
                    nowrap: true,
                    render: (r) => (r.license_expiry ? formatDate(r.license_expiry) : "Not recorded"),
                  },
                  { key: "days", header: "Days remaining", render: (r) => daysRemainingLabel(r.days_remaining) },
                  { key: "cat", header: "Category", render: (r) => <Pill tone={licenseTone(r.category)}>{r.category}</Pill> },
                ]}
              />
            )}
          </SectionCard>
        );
      }
    }
  };

  /* ----- panels: usage ----- */

  const usagePanel = () => {
    if (!usage) {
      return (
        <section className={cardClass}>
          <EmptyState message="No usage data for this period." />
        </section>
      );
    }

    switch (activeTab) {
      case "overview":
        return (
          <>
            <InfoNote>
              <p>
                Utilization rate is booked days divided by eligible days in the selected period.
                Maintenance days are removed from eligible days. Available, unavailable, and
                maintenance cards are the fleet today, not the usage during the period.
              </p>
              <p>
                A vehicle marked unavailable today is not removed from past eligible days. Scheduled
                hours are shown when both times are recorded and are not the utilization rate.
                Unavailable days are not recorded.
              </p>
            </InfoNote>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {usage.cards.map((card) => (
                <StatCard
                  key={card.key}
                  label={card.key === "average_utilization" ? `${card.label} %` : card.label}
                  value={card.value}
                />
              ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              {usage.monthly && <DashboardChart chart={usage.monthly} variant="line" />}
              {usage.availability && (
                <DashboardChart chart={usage.availability} variant="distribution" />
              )}
              <HorizontalBars
                title="Most used vehicles"
                points={usage.most_used.map((row) => ({
                  label: row.vehicle_name,
                  value: row.assignments,
                }))}
              />
              <DashboardChart chart={usage.departments_chart} variant="bar" />
            </div>
          </>
        );

      case "utilization":
        return (
          <>
            <SectionCard title="Vehicle utilization">
              {usage.vehicles.length === 0 ? (
                <EmptyState message="No vehicles match the selected filters." />
              ) : (
                <DataTable
                  rows={usage.vehicles}
                  rowKey={(r) => r.vehicle_id}
                  columns={[
                    { key: "vehicle", header: "Vehicle", strong: true, render: (r) => r.vehicle_name },
                    { key: "plate", header: "Plate", render: (r) => r.plate_number || "—" },
                    { key: "type", header: "Type", render: (r) => r.vehicle_type },
                    { key: "assign", header: "Assignments", render: (r) => r.assignments },
                    { key: "days", header: "Booked days", render: (r) => r.scheduled_days },
                    { key: "hours", header: "Hours", render: (r) => r.scheduled_hours ?? "—" },
                    {
                      key: "rate",
                      header: "Rate",
                      render: (r) => (
                        <>
                          <span className="tabular-nums">{rateLabel(r.utilization_rate)}</span>
                          <InlineBar value={r.utilization_rate ?? 0} max={100} />
                        </>
                      ),
                    },
                    { key: "class", header: "Class", render: (r) => <span className="capitalize">{r.classification}</span> },
                    { key: "status", header: "Current status", render: (r) => <Pill tone={availabilityTone(r.availability)}>{r.availability}</Pill> },
                  ]}
                />
              )}
            </SectionCard>

            <SectionCard title="Least used vehicles">
              {usage.least_used.length === 0 ? (
                <EmptyState message="No vehicles match the selected filters." />
              ) : (
                <DataTable
                  rows={usage.least_used}
                  rowKey={(r) => r.vehicle_id}
                  columns={[
                    { key: "vehicle", header: "Vehicle", strong: true, render: (r) => r.vehicle_name },
                    { key: "assign", header: "Assignments", render: (r) => r.assignments },
                    { key: "last", header: "Last assignment", nowrap: true, render: (r) => formatDate(r.last_assignment) },
                    { key: "gap", header: "Days without assignment", render: (r) => r.days_without_assignment ?? "No assignment on record" },
                    { key: "rate", header: "Rate", render: (r) => rateLabel(r.utilization_rate) },
                    { key: "status", header: "Current status", render: (r) => <Pill tone={availabilityTone(r.availability)}>{r.availability}</Pill> },
                  ]}
                />
              )}
            </SectionCard>
          </>
        );

      case "availability":
        return (
          <SectionCard title="Availability and maintenance">
            {usage.vehicles.length === 0 ? (
              <EmptyState message="No vehicles match the selected filters." />
            ) : (
              <DataTable
                rows={usage.vehicles}
                rowKey={(r) => `availability-${r.vehicle_id}`}
                columns={[
                  { key: "vehicle", header: "Vehicle", strong: true, render: (r) => r.vehicle_name },
                  { key: "status", header: "Current status", render: (r) => <Pill tone={availabilityTone(r.availability)}>{r.availability}</Pill> },
                  { key: "approved", header: "Approved", render: (r) => r.approved },
                  { key: "maint", header: "Maintenance", render: (r) => r.maintenance },
                  { key: "upcoming", header: "Upcoming", render: (r) => r.upcoming },
                  { key: "open", header: "Open days", render: (r) => r.open_days ?? "—" },
                ]}
              />
            )}
          </SectionCard>
        );

      case "departments":
        return (
          <SectionCard title="Department usage">
            {usage.departments.length === 0 ? (
              <EmptyState message="No department usage for the selected filters." />
            ) : (
              <DataTable
                rows={usage.departments}
                rowKey={(r) => r.office_name}
                columns={[
                  { key: "dept", header: "Department", strong: true, render: (r) => r.office_name },
                  { key: "req", header: "Requests", render: (r) => r.requests },
                  { key: "approved", header: "Approved", render: (r) => r.approved },
                  { key: "assign", header: "Assignments", render: (r) => r.assignments },
                  { key: "vehicles", header: "Vehicles", render: (r) => r.vehicles || "—" },
                  { key: "dest", header: "Destinations", render: (r) => r.destinations || "—" },
                  { key: "monthly", header: "Monthly", render: (r) => r.monthly || "—" },
                ]}
              />
            )}
          </SectionCard>
        );

      case "demand":
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard
                label="Requests overlapping another request"
                value={usage.demand.overlapping_requests}
              />
              <StatCard label="Days with more than one request" value={usage.demand.overlap_days} />
            </div>
            <div className="grid gap-4 xl:grid-cols-3">
              <HorizontalBars title="Requests by weekday" points={usage.demand.weekdays} />
              <HorizontalBars title="Departure periods" points={usage.demand.departures} />
              <HorizontalBars title="Return periods" points={usage.demand.returns} />
            </div>
          </>
        );

      case "history":
      default:
        return (
          <SectionCard title="Usage history">
            {usage.history.length === 0 ? (
              <EmptyState message="No assignments for the selected filters." />
            ) : (
              <DataTable
                rows={usage.history}
                rowKey={(r) => r.vehicle_booking_id}
                columns={[
                  { key: "vehicle", header: "Vehicle", strong: true, render: (r) => r.vehicle },
                  { key: "booking", header: "Booking", render: (r) => r.vehicle_booking_id },
                  { key: "req", header: "Requester", render: (r) => r.requested_by },
                  { key: "driver", header: "Driver", render: (r) => r.driver },
                  { key: "dest", header: "Destination", render: (r) => r.destination },
                  { key: "dep", header: "Departure", nowrap: true, render: (r) => formatDate(r.travel_date) },
                  { key: "ret", header: "Return", nowrap: true, render: (r) => formatDate(r.expected_return_date) },
                  { key: "status", header: "Status", render: (r) => <span className="capitalize">{r.status}</span> },
                  { key: "hours", header: "Hours", render: (r) => r.scheduled_hours ?? "—" },
                ]}
              />
            )}
          </SectionCard>
        );
    }
  };

  /* ----- render ----- */

  return (
    <div className="space-y-6">
      {/* Banner */}
      <header className={bannerClass}>
        <BackToReports />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="text-sm font-bold text-[#FFB800]">Reports</span>
              <h1 className="mt-0.5 text-2xl font-bold">{pageTitle}</h1>
              <p className="mt-1 text-sm text-white/80">{pageSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm font-semibold text-white">
              <span className="sr-only">Export document</span>
              <select
                value={exportDocument}
                onChange={(event) => setExportDocument(event.target.value as ExportDocument)}
                className="rounded-xl border border-white/40 bg-white px-3 py-2 text-sm font-semibold text-[#002583]"
              >
                {EXPORT_OPTIONS[mode].map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => void exportReport("print")}
              disabled={!!exporting}
              className={bannerPrintBtn}
            >
              <Printer className="h-4 w-4" />
              {exporting === "print" ? "Preparing print..." : "Print"}
            </button>
            <button
              type="button"
              onClick={() => void exportReport("pdf")}
              disabled={!!exporting}
              className={bannerPdfBtn}
            >
              <FileDown className="h-4 w-4" />
              {exporting === "pdf" ? "Preparing PDF..." : "Export PDF"}
            </button>
            <button
              type="button"
              onClick={() => void exportReport("excel")}
              disabled={!!exporting}
              className={bannerExcelBtn}
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exporting === "excel" ? "Preparing Excel..." : "Export Excel"}
            </button>
          </div>
        </div>
      </header>

      {exportError ? (
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {exportError}
        </p>
      ) : null}

      {/* Filters */}
      <section className={cardClass}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#5B6678]">
            Showing{" "}
            <span className="font-semibold text-[#002583]">
              {formatRange(applied.start_date, applied.end_date)}
            </span>
            {isBookings && summary && !initialLoading ? (
              <span className="ml-2 rounded-full bg-[#F1F4FA] px-2 py-0.5 text-xs font-semibold text-[#1B3A80]">
                {meta.total} {meta.total === 1 ? "booking" : "bookings"}
              </span>
            ) : null}
          </p>
          <button type="button" onClick={resetFilters} className={`${outlineBtn} gap-1.5`}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SelectField
            label="Period"
            value={periodKind}
            onChange={(value) => applyPeriod(value as PeriodKind, anchor)}
            options={PERIOD_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
          />

          {!isRollingPeriod(periodKind) && (
            <label className={fieldLabelClass}>
              {periodKind === "monthly"
                ? "Month"
                : periodKind === "yearly"
                  ? "Year"
                  : periodKind === "weekly"
                    ? "Week containing"
                    : "Day"}
              {periodKind === "yearly" ? (
                <select
                  value={anchor.slice(0, 4)}
                  onChange={(event) => changeAnchor(`${event.target.value}-01-01`)}
                  className={inputClass}
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={periodKind === "monthly" ? "month" : "date"}
                  value={periodKind === "monthly" ? anchor.slice(0, 7) : anchor}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (!value) return;
                    changeAnchor(periodKind === "monthly" ? `${value}-01` : value);
                  }}
                  className={inputClass}
                />
              )}
            </label>
          )}

          <SelectField
            label="Status"
            value={filters.status ?? ""}
            onChange={(value) => updateFilter("status", value)}
            options={STATUS_OPTIONS}
          />

          <label className={`${fieldLabelClass} md:col-span-2`}>
            Search
            <input
              type="search"
              value={filters.search ?? ""}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Purpose, destination, vehicle, driver"
              className={inputClass}
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((open) => !open)}
          aria-expanded={showAdvanced}
          className="mt-4 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#002583] hover:bg-[#F1F4FA]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          More filters
          {advancedCount > 0 ? (
            <span className="rounded-full bg-[#FFB800] px-2 py-0.5 text-[10px] font-extrabold text-[#112138]">
              {advancedCount}
            </span>
          ) : null}
          <ChevronDown className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
        </button>

        {showAdvanced ? (
          <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <SelectField
              label="Approval stage"
              value={filters.approval_stage ?? ""}
              onChange={(value) => updateFilter("approval_stage", value)}
              options={STAGE_OPTIONS}
            />
            <label className={fieldLabelClass}>
              Destination
              <input
                type="text"
                value={filters.destination ?? ""}
                onChange={(event) => updateFilter("destination", event.target.value)}
                placeholder="Destination"
                className={inputClass}
              />
            </label>
            {summary?.options.can_filter_offices && (
              <SelectField
                label="Office"
                value={filters.office_id ?? ""}
                onChange={(value) => updateFilter("office_id", value ? Number(value) : "")}
                options={[
                  { value: "", label: "All offices" },
                  ...summary.options.offices.map((o) => ({ value: o.office_id, label: o.office_name })),
                ]}
              />
            )}
            {summary?.options.can_filter_vehicles && (
              <SelectField
                label="Vehicle"
                value={filters.vehicle_id ?? ""}
                onChange={(value) => updateFilter("vehicle_id", value ? Number(value) : "")}
                options={[
                  { value: "", label: "All vehicles" },
                  ...summary.options.vehicles.map((v) => ({ value: v.vehicle_id, label: v.vehicle_name })),
                ]}
              />
            )}
            {summary?.options.can_filter_drivers && (
              <SelectField
                label="Driver"
                value={filters.driver_id ?? ""}
                onChange={(value) => updateFilter("driver_id", value ? Number(value) : "")}
                options={[
                  { value: "", label: "All drivers" },
                  ...summary.options.drivers.map((d) => ({ value: d.driver_id, label: d.driver_name })),
                ]}
              />
            )}
            <SelectField
              label="Trip list"
              value={filters.list ?? ""}
              onChange={(value) => updateFilter("list", value as VehicleReportFilters["list"])}
              options={LIST_OPTIONS}
            />

            {mode === "usage" && (
              <>
                <SelectField
                  label="Vehicle type"
                  value={filters.vehicle_type ?? ""}
                  onChange={(value) => updateFilter("vehicle_type", value)}
                  options={[
                    { value: "", label: "All types" },
                    ...(summary?.options.vehicle_types ?? []).map((type) => ({ value: type, label: type })),
                  ]}
                />
                <SelectField
                  label="Current vehicle status"
                  value={filters.vehicle_status ?? ""}
                  onChange={(value) => updateFilter("vehicle_status", value)}
                  options={VEHICLE_STATUS_OPTIONS}
                />
                <SelectField
                  label="Utilization"
                  value={filters.utilization_class ?? ""}
                  onChange={(value) => updateFilter("utilization_class", value)}
                  options={UTILIZATION_OPTIONS}
                />
              </>
            )}

            {mode === "driver" && (
              <>
                <SelectField
                  label="Driver status"
                  value={filters.driver_status ?? ""}
                  onChange={(value) => updateFilter("driver_status", value)}
                  options={DRIVER_STATUS_OPTIONS}
                />
                <SelectField
                  label="Leave"
                  value={filters.leave_status ?? ""}
                  onChange={(value) => updateFilter("leave_status", value)}
                  options={LEAVE_OPTIONS}
                />
                <SelectField
                  label="License status"
                  value={filters.license_status ?? ""}
                  onChange={(value) => updateFilter("license_status", value)}
                  options={LICENSE_OPTIONS}
                />
                <SelectField
                  label="License warning"
                  value={filters.license_window ?? 30}
                  onChange={(value) => updateFilter("license_window", Number(value) as 30 | 60 | 90)}
                  options={LICENSE_WINDOW_OPTIONS}
                />
              </>
            )}
          </div>
        ) : null}

        {chips.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((chip) => (
              <li key={chip.key}>
                <button
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EBFF] px-3 py-1 text-xs font-semibold capitalize text-[#002583] hover:bg-[#D3E0FF]"
                >
                  {chip.label}
                  <X className="h-3 w-3" />
                  <span className="sr-only">Remove filter</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {initialLoading && <DashboardSkeleton />}

      {!loading && error && (
        <div className={errorBoxClass}>
          <p>{error}</p>
          <button type="button" onClick={() => void loadReports()} className={`${primaryBtn} mt-3`}>
            Retry
          </button>
        </div>
      )}

      {showResults && (
        <div
          className={`space-y-6 transition-opacity ${refreshing ? "pointer-events-none opacity-60" : ""}`}
          aria-busy={refreshing}
        >
          {refreshing ? (
            <p className="text-center text-xs font-semibold text-[#5B6678]" aria-live="polite">
              Updating report…
            </p>
          ) : null}

          {isBookings && (summary?.cards ?? []).length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {(summary?.cards ?? []).map((card: VehicleReportCard) => (
                <StatCard key={card.key} label={card.label} value={card.value} />
              ))}
            </div>
          ) : null}

          <TabBar tabs={tabs} active={activeTab} onSelect={selectTab} idPrefix="vehicle-report" />

          <div
            role="tabpanel"
            id="vehicle-report-panel"
            aria-labelledby={`vehicle-report-tab-${activeTab}`}
            className="space-y-6"
          >
            {mode === "bookings" && bookingsPanel()}
            {mode === "driver" && driverPanel()}
            {mode === "usage" && usagePanel()}
          </div>
        </div>
      )}
    </div>
  );
};

// Remount when the route switches between bookings, driver and usage so filters,
// export document and period never carry over from another report.
const VehicleReportsPage = ({ mode = "bookings" }: { mode?: VehicleReportMode }) => (
  <VehicleReportsContent key={mode} mode={mode} />
);

export default VehicleReportsPage;