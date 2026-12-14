import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { isAxiosError } from "axios";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  FileDown,
  FileSpreadsheet,
  Inbox,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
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
import EventReportService, {
  type EventApprovalRow,
  type EventReportAnalytics,
  type EventReportBookingRow,
  type EventReportCard,
  type EventReportFilters,
  type EventReportFinance,
  type EventReportOfficeRow,
  type EventReportSummary,
  type EventReportTrends,
  type EventReportVenues,
} from "../../services/EventReportService";
import { LazyLoadSpinner, useLoadMoreSentinel } from "../../components/LazyList/useLazyList";
import DashboardChart from "../Dashboard/components/DashboardChart";
import DashboardSkeleton from "../Dashboard/components/DashboardSkeleton";
import StatCard from "../Dashboard/components/StatCard";
import { BackToReports } from "./reportParts";
import {
  bannerClass,
  bannerExcelBtn,
  bannerPdfBtn,
  bannerPrintBtn,
  cardClass,
  cardTitleClass,
  errorBoxClass,
  fieldLabelClass,
  highlightCardClass,
  highlightLabelClass,
  highlightValueClass,
  inputClass,
  outlineBtn,
  primaryBtn,
  statusPillClass,
  tableHeadClass,
  tdClass,
  tdStrongClass,
  thClass,
  toggleClass,
  trClass,
} from "./reportStyles";

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

type ExportDocument = NonNullable<EventReportFilters["document"]>;
type TabKey = "overview" | "venues" | "departments" | "approvals" | "finance" | "bookings";

const TAB_DOCUMENT: Record<TabKey, ExportDocument> = {
  overview: "summary",
  venues: "venue",
  departments: "department",
  approvals: "approval",
  finance: "financial",
  bookings: "history",
};

const toNumber = (value: unknown): number => {
  const parsed =
    typeof value === "number" ? value : parseFloat(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatPeso = (value: unknown): string =>
  `₱${toNumber(value).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value?: string | null): string => {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
};

const formatTime = (value?: string | null): string | null => {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return value;
  const hours = Number(match[1]);
  return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? "PM" : "AM"}`;
};

const formatRange = (start?: string | null, end?: string | null): string => {
  if (!start && !end) return "All dates";
  if (start && end && start === end) return formatDate(start);
  return `${formatDate(start)} – ${formatDate(end)}`;
};

const errorMessage = (err: unknown): string =>
  isAxiosError(err) && err.response?.status === 403
    ? "You do not have permission to view event reports."
    : "Unable to load event reports. Please try again.";

const buildFilters = (day: string): EventReportFilters => {
  const range = periodRange("daily", day);
  return {
    start_date: range.start,
    end_date: range.end,
    status: "",
    office_id: "",
    venue_id: "",
    search: "",
    list: "",
    page: 1,
    per_page: 15,
    sort: "date_start",
    direction: "desc",
    report: "daily",
  };
};

const BOOKING_COLUMNS: { key: string; label: string; sortable?: boolean }[] = [
  { key: "event_booking_id", label: "ID" },
  { key: "purpose", label: "Event title" },
  { key: "office_name", label: "Office" },
  { key: "requested_by", label: "Requester" },
  { key: "venue", label: "Venue" },
  { key: "date_start", label: "Start date" },
  { key: "date_end", label: "End date" },
  { key: "time", label: "Time", sortable: false },
  { key: "status", label: "Status" },
  { key: "approval_stage", label: "Stage" },
];

/* ------------------------------------------------------------------ */
/* Small presentational pieces                                        */
/* ------------------------------------------------------------------ */

function EmptyState({ message }: { message: string }) {
  return (
    <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-[#D6DDEB] bg-[#F5F8FF] px-6 py-8 text-center">
      <Inbox className="h-6 w-6 text-[#8A97B2]" />
      <p className="mt-2 text-sm text-[#5B6678]">{message}</p>
    </div>
  );
}

function DataTable({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
      <table className="min-w-full text-left text-sm">{children}</table>
    </div>
  );
}

function SectionCard({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={cardTitleClass}>{title}</h2>
          {description ? <p className="mt-1 text-sm text-[#5B6678]">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function InlineBar({ value, max }: { value: number; max: number }) {
  const width = max > 0 && value > 0 ? Math.max(4, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="mt-1 h-1.5 w-24 rounded-full bg-[#E8EEF8]">
      <div className="h-1.5 rounded-full bg-[#00679E]" style={{ width: `${width}%` }} />
    </div>
  );
}

function HorizontalBars({
  title,
  points,
}: {
  title: string;
  points: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...points.map((point) => point.value));

  return (
    <section className={cardClass}>
      <h2 className={cardTitleClass}>{title}</h2>
      {points.length === 0 ? (
        <EmptyState message="No data for this period." />
      ) : (
        <ul className="mt-4 space-y-3">
          {points.map((point, index) => (
            <li key={`${point.label}-${index}`}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="font-semibold text-[#112138]">{point.label}</span>
                <span className="tabular-nums text-[#5B6678]">{point.value}</span>
              </div>
              <div className="h-2 rounded-full bg-[#E8EEF8]">
                <div
                  className="h-2 rounded-full bg-[#00679E]"
                  style={{
                    width: point.value > 0 ? `${Math.max(4, (point.value / max) * 100)}%` : "0%",
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RankedAmounts({ rows }: { rows: { label: string; amount: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.amount));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  if (rows.length === 0) return <EmptyState message="No recorded fees." />;

  return (
    <ul className="mt-3 space-y-3">
      {rows.map((row, index) => (
        <li key={`${row.label}-${index}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-[#112138]">{row.label}</span>
            <span className="shrink-0 tabular-nums font-semibold text-[#002583]">
              {formatPeso(row.amount)}
              <span className="ml-2 text-xs font-normal text-[#5B6678]">
                {total > 0 ? `${Math.round((row.amount / total) * 100)}%` : ""}
              </span>
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-[#E8EEF8]">
            <div
              className="h-1.5 rounded-full bg-[#FFB800]"
              style={{ width: `${Math.max(3, (row.amount / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

const EventReportsPage = () => {
  const { can, canAny } = usePermissions();
  const canOpenEventReports = canAny([
    Permission.REPORTS_VIEW_EVENT,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OFFICE,
  ]);

  const [initial] = useState(() => {
    const day = todayIso();
    return { day, filters: buildFilters(day) };
  });

  const [filters, setFilters] = useState<EventReportFilters>(initial.filters);
  const [applied, setApplied] = useState<EventReportFilters>(initial.filters);
  const [anchor, setAnchor] = useState(initial.day);
  const [tab, setTab] = useState<TabKey>("overview");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [summary, setSummary] = useState<EventReportSummary | null>(null);
  const [trends, setTrends] = useState<EventReportTrends | null>(null);
  const [venues, setVenues] = useState<EventReportVenues | null>(null);
  const [offices, setOffices] = useState<EventReportOfficeRow[]>([]);
  const [bookings, setBookings] = useState<EventReportBookingRow[]>([]);
  const [analytics, setAnalytics] = useState<EventReportAnalytics | null>(null);
  const [finance, setFinance] = useState<EventReportFinance | null>(null);
  const [approvals, setApprovals] = useState<EventApprovalRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });

  const [exportDocument, setExportDocument] = useState<ExportDocument>("summary");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "excel" | "print" | null>(null);
  const [exportError, setExportError] = useState("");
  const [officeSort, setOfficeSort] = useState<"total" | "name">("total");
  const [venueSort, setVenueSort] = useState<"bookings" | "name">("bookings");

  const loadingMoreRef = useRef(false);
  const requestRef = useRef(0);

  /* ----- loading ----- */

  const loadReports = useCallback(async () => {
    if (!canOpenEventReports) {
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
        const response = await EventReportService.bookings(applied);
        if (!isCurrent()) return;
        setBookings((current) => {
          const seen = new Set(current.map((row) => row.event_booking_id));
          return [
            ...current,
            ...response.data.data.filter((row) => !seen.has(row.event_booking_id)),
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
      const [
        summaryRes,
        trendsRes,
        venuesRes,
        officesRes,
        bookingsRes,
        analyticsRes,
        financeRes,
        approvalRes,
      ] = await Promise.all([
        EventReportService.summary(applied),
        EventReportService.trends(applied),
        EventReportService.venues(applied),
        EventReportService.offices(applied),
        EventReportService.bookings(applied),
        EventReportService.analytics(applied),
        EventReportService.finance(applied),
        EventReportService.approvals(applied),
      ]);
      if (!isCurrent()) return;

      setSummary(summaryRes.data.data);
      setTrends(trendsRes.data.data);
      setVenues(venuesRes.data.data);
      setOffices(officesRes.data.data);
      setBookings(bookingsRes.data.data);
      setMeta(bookingsRes.data.meta);
      setAnalytics(analyticsRes.data.data);
      setFinance(financeRes.data.data);
      setApprovals(approvalRes.data.data);
    } catch (err) {
      if (isCurrent()) setError(errorMessage(err));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [canOpenEventReports, applied]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const canLoadMore =
    !loading && !loadingMore && !loadMoreError && (applied.page ?? 1) < meta.last_page;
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
  const commit = useCallback((patch: Partial<EventReportFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setApplied((current) => ({ ...current, ...patch, page: 1 }));
  }, []);

  const updateFilter = <K extends keyof EventReportFilters>(
    key: K,
    value: EventReportFilters[K],
  ) => {
    if (key === "search" || key === "requester") {
      // Text inputs are debounced below.
      setFilters((current) => ({ ...current, [key]: value }));
      return;
    }
    commit({ [key]: value } as Partial<EventReportFilters>);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setApplied((current) => {
        if (
          (current.search ?? "") === (filters.search ?? "") &&
          (current.requester ?? "") === (filters.requester ?? "")
        ) {
          return current;
        }
        return {
          ...current,
          search: filters.search,
          requester: filters.requester,
          page: 1,
        };
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [filters.search, filters.requester]);

  const reportKind = (applied.report || "daily") as PeriodKind;

  const applyPeriod = (kind: PeriodKind, day: string) => {
    const range = periodRange(kind, day);
    commit({ report: kind, start_date: range.start, end_date: range.end });
  };

  const changeAnchor = (day: string) => {
    setAnchor(day);
    applyPeriod(reportKind, day);
  };

  const rangeInvalid =
    !!filters.start_date && !!filters.end_date && filters.start_date > filters.end_date;

  const changeDate = (key: "start_date" | "end_date", value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    if (!value) return;
    const start = key === "start_date" ? value : filters.start_date;
    const end = key === "end_date" ? value : filters.end_date;
    if (!start || !end || start > end) return;
    setApplied((current) => ({ ...current, start_date: start, end_date: end, page: 1 }));
  };

  const resetFilters = () => {
    const day = todayIso();
    const next = buildFilters(day);
    setAnchor(day);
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

  const selectTab = (key: TabKey) => {
    setTab(key);
    setExportDocument(TAB_DOCUMENT[key]);
  };

  /* ----- export ----- */

  const exportFilters = useMemo(() => {
    const { page: _page, per_page: _perPage, ...rest } = applied;
    return { ...rest, document: exportDocument || "summary" };
  }, [applied, exportDocument]);

  const exportReport = async (format: "pdf" | "excel" | "print") => {
    if (exporting) return;

    setExporting(format);
    setExportError("");

    try {
      if (format === "excel") {
        const excel = await EventReportService.exportExcel(exportFilters);
        await downloadReportResponse(excel, "FilSched-Event-Report.xlsx");
        return;
      }
      const response = await EventReportService.exportPdf(exportFilters);
      if (format === "print") {
        await printReportResponse(response);
        return;
      }
      await downloadReportResponse(response, "FilSched-Event-Report.pdf");
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : "Unable to export the event report. Please try again.",
      );
    } finally {
      setExporting(null);
    }
  };

  /* ----- derived data ----- */

  const sortedOffices = useMemo(() => {
    const rows = [...offices];
    rows.sort((left, right) =>
      officeSort === "name"
        ? left.office_name.localeCompare(right.office_name)
        : right.total - left.total || left.office_name.localeCompare(right.office_name),
    );
    return rows;
  }, [offices, officeSort]);

  const venueRows = useMemo(() => {
    const rows = [...(venues?.details ?? [])].filter((row) => row.total > 0);
    rows.sort((left, right) =>
      venueSort === "name"
        ? left.venue.localeCompare(right.venue)
        : right.total - left.total || left.venue.localeCompare(right.venue),
    );
    return rows;
  }, [venues, venueSort]);

  const topOffice = useMemo(
    () => [...offices].filter((row) => row.total > 0).sort((a, b) => b.total - a.total)[0],
    [offices],
  );
  const maxOfficeTotal = Math.max(1, ...offices.map((row) => row.total));
  const maxVenueTotal = Math.max(1, ...venueRows.map((row) => row.total));

  const topVenue = venues?.most_frequent?.[0];
  const departmentUse = venues?.department_use;
  const topDepartment = departmentUse?.top_department;

  const financeTiles = [
    { label: "Venue charges", amount: finance?.venue_charges },
    { label: "Equipment", amount: finance?.equipment_charges },
    { label: "Services", amount: finance?.service_charges },
    { label: "Overtime", amount: finance?.overtime_charges },
  ];
  const financeComponentSum = financeTiles.reduce((sum, tile) => sum + toNumber(tile.amount), 0);
  const financeMismatch =
    !!finance && Math.abs(financeComponentSum - toNumber(finance.total_fees)) > 0.01;

  const departmentExpenses = useMemo(
    () =>
      (finance?.departments ?? [])
        .map((row) => ({ label: row.office_name, amount: toNumber(row.total) }))
        .filter((row) => row.amount > 0)
        .sort((a, b) => b.amount - a.amount),
    [finance],
  );
  const venueRevenue = useMemo(
    () =>
      (finance?.venues ?? [])
        .map((row) => ({ label: row.venue, amount: toNumber(row.total) }))
        .filter((row) => row.amount > 0)
        .sort((a, b) => b.amount - a.amount),
    [finance],
  );

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const anchorYear = Number(anchor.slice(0, 4)) || currentYear;
    const top = Math.max(currentYear + 1, anchorYear);
    const bottom = Math.min(currentYear - 9, anchorYear);
    const years: number[] = [];
    for (let year = top; year >= bottom; year -= 1) years.push(year);
    return years;
  }, [anchor]);

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; clear: () => void }[] = [];
    if (filters.status) {
      chips.push({
        key: "status",
        label: `Status: ${filters.status}`,
        clear: () => commit({ status: "" }),
      });
    }
    if (filters.approval_stage) {
      chips.push({
        key: "stage",
        label: `Stage: ${filters.approval_stage.replaceAll("_", " ")}`,
        clear: () => commit({ approval_stage: "" }),
      });
    }
    if (filters.office_id) {
      const name = summary?.options.offices.find(
        (office) => office.office_id === Number(filters.office_id),
      )?.office_name;
      chips.push({
        key: "office",
        label: `Office: ${name ?? filters.office_id}`,
        clear: () => commit({ office_id: "" }),
      });
    }
    if (filters.venue_id) {
      const name = summary?.options.venues.find(
        (venue) => venue.venue_id === Number(filters.venue_id),
      )?.venue;
      chips.push({
        key: "venue",
        label: `Venue: ${name ?? filters.venue_id}`,
        clear: () => commit({ venue_id: "" }),
      });
    }
    if (filters.list) {
      chips.push({
        key: "list",
        label: filters.list === "upcoming" ? "Upcoming approved" : "Past events",
        clear: () => commit({ list: "" }),
      });
    }
    if (filters.requester) {
      chips.push({
        key: "requester",
        label: `Requester: ${filters.requester}`,
        clear: () => commit({ requester: "" }),
      });
    }
    if (filters.search) {
      chips.push({
        key: "search",
        label: `Search: ${filters.search}`,
        clear: () => commit({ search: "" }),
      });
    }
    return chips;
  }, [filters, summary, commit]);

  const advancedCount = [
    filters.approval_stage,
    filters.office_id,
    filters.venue_id,
    filters.list,
    filters.requester,
  ].filter(Boolean).length;

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: "overview", label: "Overview" },
    { key: "venues", label: "Venues", count: venueRows.length },
    { key: "departments", label: "Departments", count: offices.length },
    { key: "approvals", label: "Approvals", count: approvals.length },
    { key: "finance", label: "Finance" },
    { key: "bookings", label: "Bookings", count: meta.total },
  ];

  const initialLoading = loading && !summary;
  const refreshing = loading && !!summary;
  const showResults = !error && !initialLoading;

  /* ----- permission gate (all hooks are above) ----- */

  if (!can(Permission.REPORTS_VIEW) || !canOpenEventReports) {
    return (
      <div className={`${cardClass} p-8`}>
        <h1 className="text-2xl font-bold text-[#002583]">Event Reports</h1>
        <p className="mt-2 text-sm text-[#5B6678]">
          Event reports are not available for this role.
        </p>
      </div>
    );
  }

  /* ----- sections ----- */

  const overview = (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <section className={highlightCardClass}>
          <h2 className={highlightLabelClass}>Department with the most events</h2>
          <p className={highlightValueClass}>
            {topOffice
              ? `${topOffice.office_name} · ${topOffice.total} ${topOffice.total === 1 ? "event" : "events"}`
              : "No events in this period."}
          </p>
        </section>
        <section className={highlightCardClass}>
          <h2 className={highlightLabelClass}>Most frequently used venue</h2>
          <p className={highlightValueClass}>
            {topVenue
              ? `${topVenue.label} · ${topVenue.value} bookings`
              : "No venue bookings in this period."}
          </p>
        </section>
        <section className={highlightCardClass}>
          <h2 className={highlightLabelClass}>Department that used venues the most</h2>
          <p className={highlightValueClass}>
            {topDepartment
              ? `${topDepartment.label} · ${topDepartment.value} venue bookings`
              : "No venue bookings in this period."}
          </p>
        </section>
      </div>

      {analytics ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <DashboardChart chart={analytics.monthly} variant="line" />
          <DashboardChart chart={analytics.status} variant="distribution" />
          <DashboardChart chart={analytics.departments} variant="bar" />
          <DashboardChart chart={analytics.weekday} variant="bar" />
        </div>
      ) : trends ? (
        <DashboardChart chart={trends.monthly} variant="line" />
      ) : (
        <section className={cardClass}>
          <EmptyState message="No chart data for this period." />
        </section>
      )}
    </>
  );

  const venuesPanel = (
    <>
      {analytics ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <HorizontalBars title="Most frequently used venues" points={analytics.venues.series} />
          <HorizontalBars
            title="Venue utilization (booked days)"
            points={venueRows.map((row) => ({
              label: `${row.venue} · ${row.utilization}%`,
              value: row.booked_days,
            }))}
          />
        </div>
      ) : null}

      {departmentUse ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <DashboardChart chart={departmentUse.chart} variant="bar" />
          <SectionCard title="Department that used each venue the most">
            {departmentUse.leaders.length === 0 ? (
              <EmptyState message="No venue bookings in this period." />
            ) : (
              <DataTable>
                <thead className={tableHeadClass}>
                  <tr>
                    <th className={thClass}>Venue</th>
                    <th className={thClass}>Department</th>
                    <th className={thClass}>Bookings</th>
                  </tr>
                </thead>
                <tbody>
                  {departmentUse.leaders.map((row) => (
                    <tr key={row.venue} className={trClass}>
                      <td className={tdStrongClass}>{row.venue}</td>
                      <td className={tdClass}>{row.office_name}</td>
                      <td className={tdClass}>{row.bookings}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </SectionCard>
        </div>
      ) : null}

      <SectionCard
        title="Venues"
        actions={
          <div className="flex gap-1 rounded-xl border border-[#E5E8EF] p-1">
            <button
              type="button"
              className={toggleClass(venueSort === "bookings")}
              onClick={() => setVenueSort("bookings")}
            >
              Most used
            </button>
            <button
              type="button"
              className={toggleClass(venueSort === "name")}
              onClick={() => setVenueSort("name")}
            >
              Name
            </button>
          </div>
        }
      >
        {venueRows.length === 0 ? (
          <EmptyState message="No venue bookings in this period." />
        ) : (
          <DataTable>
            <thead className={tableHeadClass}>
              <tr>
                <th className={thClass}>Venue</th>
                <th className={thClass}>Bookings</th>
                <th className={thClass}>Approved</th>
                <th className={thClass}>Cancelled</th>
                <th className={thClass}>Booked days</th>
                <th className={thClass}>Usual period</th>
                <th className={thClass}>Utilization</th>
              </tr>
            </thead>
            <tbody>
              {venueRows.map((row) => (
                <tr key={row.venue} className={trClass}>
                  <td className={tdStrongClass}>{row.venue}</td>
                  <td className={tdClass}>
                    <span className="tabular-nums">{row.total}</span>
                    <InlineBar value={row.total} max={maxVenueTotal} />
                  </td>
                  <td className={tdClass}>{row.approved}</td>
                  <td className={tdClass}>{row.cancelled}</td>
                  <td className={tdClass}>{row.booked_days}</td>
                  <td className={tdClass}>{row.top_period || "—"}</td>
                  <td className={tdClass}>
                    <span className="tabular-nums">{row.utilization}%</span>
                    <InlineBar value={Math.min(100, toNumber(row.utilization))} max={100} />
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </SectionCard>
    </>
  );

  const departmentsPanel = (
    <SectionCard
      title="Departments"
      actions={
        <div className="flex gap-1 rounded-xl border border-[#E5E8EF] p-1">
          <button
            type="button"
            className={toggleClass(officeSort === "total")}
            onClick={() => setOfficeSort("total")}
          >
            Most events
          </button>
          <button
            type="button"
            className={toggleClass(officeSort === "name")}
            onClick={() => setOfficeSort("name")}
          >
            Name
          </button>
        </div>
      }
    >
      {offices.length === 0 ? (
        <EmptyState message="No office booking totals for the selected filters." />
      ) : (
        <DataTable>
          <thead className={tableHeadClass}>
            <tr>
              <th className={thClass}>Office</th>
              <th className={thClass}>Total</th>
              <th className={thClass}>Pending</th>
              <th className={thClass}>Approved</th>
              <th className={thClass}>Rejected</th>
              <th className={thClass}>Cancelled</th>
              <th className={thClass}>Venues used</th>
              <th className={thClass}>Monthly activity</th>
            </tr>
          </thead>
          <tbody>
            {sortedOffices.map((row) => (
              <tr key={row.office_id ?? row.office_name} className={trClass}>
                <td className={tdStrongClass}>{row.office_name}</td>
                <td className={tdClass}>
                  <span className="tabular-nums font-semibold">{row.total}</span>
                  <InlineBar value={row.total} max={maxOfficeTotal} />
                </td>
                <td className={tdClass}>{row.pending}</td>
                <td className={tdClass}>{row.approved}</td>
                <td className={tdClass}>{row.rejected}</td>
                <td className={tdClass}>{row.cancelled}</td>
                <td className={tdClass}>{row.top_venues || "—"}</td>
                <td className={tdClass}>{row.monthly || "—"}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </SectionCard>
  );

  const approvalsPanel = (
    <>
      {analytics ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <DashboardChart chart={analytics.approval_approved} variant="line" />
          <DashboardChart chart={analytics.approval_rejected} variant="line" />
        </div>
      ) : null}

      <SectionCard
        title="Event approval report"
        description="Office Head, Event Admin, Business Manager, and VP-Finance are separate steps. Processing days run from the booking date to the latest decision."
      >
        {approvals.length === 0 ? (
          <EmptyState message="No approval records for this period." />
        ) : (
          <DataTable>
            <thead className={tableHeadClass}>
              <tr>
                {[
                  "Event",
                  "Requester",
                  "Office Head",
                  "Event Admin",
                  "Business Manager",
                  "VP-Finance",
                  "Super Admin",
                  "Rejection reason",
                  "Days",
                ].map((label) => (
                  <th key={label} className={thClass}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {approvals.map((row) => (
                <tr key={row.event_booking_id} className={trClass}>
                  <td className={tdStrongClass}>{row.purpose}</td>
                  <td className={tdClass}>{row.requested_by}</td>
                  <td className={tdClass}>{row.office_head || "—"}</td>
                  <td className={tdClass}>{row.event_admin || "—"}</td>
                  <td className={tdClass}>{row.business_manager || "—"}</td>
                  <td className={tdClass}>{row.vp_finance || "—"}</td>
                  <td className={tdClass}>{row.super_admin || "—"}</td>
                  <td className={tdClass}>{row.rejection_reasons || "—"}</td>
                  <td className={tdClass}>{row.processing_days ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </SectionCard>
    </>
  );

  const financePanel = (
    <SectionCard
      title="Event financial report"
      description="Amounts come from each booking's saved fee snapshot. Later rate changes do not rewrite these figures."
    >
      {financeMismatch ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            The four charge categories add up to {formatPeso(financeComponentSum)}, but Total fees
            reads {formatPeso(finance?.total_fees)}. Check the fee snapshots for this period.
          </span>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {financeTiles.map((tile) => (
          <div key={tile.label} className="rounded-xl bg-[#F5F8FF] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6678]">
              {tile.label}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#002583]">
              {formatPeso(tile.amount)}
            </p>
          </div>
        ))}
        <div className="rounded-xl bg-[#002583] px-4 py-3 text-white">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#FFB800]">
            Total fees
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">{formatPeso(finance?.total_fees)}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <div>
          <h3 className="font-semibold text-[#112138]">Department expenses</h3>
          <RankedAmounts rows={departmentExpenses} />
        </div>
        <div>
          <h3 className="font-semibold text-[#112138]">Venue revenue</h3>
          <RankedAmounts rows={venueRevenue} />
        </div>
      </div>
    </SectionCard>
  );

  const bookingsPanel = (
    <SectionCard title="Event booking history">
      {bookings.length === 0 ? (
        <EmptyState message="No event bookings match the selected filters." />
      ) : (
        <DataTable>
          <thead className={tableHeadClass}>
            <tr>
              {BOOKING_COLUMNS.map((column) => {
                const active = applied.sort === column.key;
                const sortable = column.sortable !== false;
                return (
                  <th
                    key={column.key}
                    className={thClass}
                    aria-sort={
                      !sortable || !active
                        ? "none"
                        : applied.direction === "asc"
                          ? "ascending"
                          : "descending"
                    }
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => sortBy(column.key)}
                        className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide hover:underline"
                      >
                        {column.label}
                        {!active ? (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        ) : applied.direction === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )}
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {bookings.map((row) => {
              const start = formatTime(row.time_start);
              const end = formatTime(row.time_end);
              return (
                <tr key={row.event_booking_id} className={trClass}>
                  <td className={tdClass}>{row.event_booking_id}</td>
                  <td className={tdStrongClass}>{row.purpose}</td>
                  <td className={tdClass}>{row.office ?? "—"}</td>
                  <td className={tdClass}>{row.requested_by}</td>
                  <td className={tdClass}>{row.venue ?? "—"}</td>
                  <td className={`${tdClass} whitespace-nowrap`}>{formatDate(row.date_start)}</td>
                  <td className={`${tdClass} whitespace-nowrap`}>{formatDate(row.date_end)}</td>
                  <td className={`${tdClass} whitespace-nowrap`}>
                    {start || end ? `${start ?? "—"} – ${end ?? "—"}` : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`${statusPillClass(row.status)} capitalize`}>
                      {row.status}
                    </span>
                  </td>
                  <td className={`${tdClass} capitalize`}>
                    {row.approval_stage.replaceAll("_", " ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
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

  /* ----- render ----- */

  return (
    <div className="space-y-6">
      {/* Banner */}
      <header className={bannerClass}>
        <BackToReports />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <BarChart3 className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="text-sm font-bold text-[#FFB800]">Reports</span>
              <h1 className="mt-0.5 text-2xl font-bold">Event Reports &amp; Analytics</h1>
              <p className="mt-1 text-sm text-white/80">
                Event bookings, approval progress, department activity, venue use, and recorded
                fees.
              </p>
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
                <option value="summary">Event booking summary</option>
                <option value="history">Booking history</option>
                <option value="department">Department report</option>
                <option value="venue">Venue utilization</option>
                <option value="approval">Approval history</option>
                <option value="financial">Financial report</option>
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
            {summary && !initialLoading ? (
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
          <label className={fieldLabelClass}>
            Period
            <select
              value={reportKind}
              onChange={(event) => applyPeriod(event.target.value as PeriodKind, anchor)}
              className={inputClass}
            >
              {PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {!isRollingPeriod(reportKind) && (
            <label className={fieldLabelClass}>
              {reportKind === "monthly"
                ? "Month"
                : reportKind === "yearly"
                  ? "Year"
                  : reportKind === "weekly"
                    ? "Week containing"
                    : "Day"}
              {reportKind === "yearly" ? (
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
                  type={reportKind === "monthly" ? "month" : "date"}
                  value={reportKind === "monthly" ? anchor.slice(0, 7) : anchor}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (!value) return;
                    changeAnchor(reportKind === "monthly" ? `${value}-01` : value);
                  }}
                  className={inputClass}
                />
              )}
            </label>
          )}

          <label className={fieldLabelClass}>
            From
            <input
              type="date"
              value={filters.start_date ?? ""}
              max={filters.end_date || undefined}
              onChange={(event) => changeDate("start_date", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={fieldLabelClass}>
            To
            <input
              type="date"
              value={filters.end_date ?? ""}
              min={filters.start_date || undefined}
              onChange={(event) => changeDate("end_date", event.target.value)}
              className={inputClass}
            />
          </label>

          <label className={fieldLabelClass}>
            Status
            <select
              value={filters.status ?? ""}
              onChange={(event) => updateFilter("status", event.target.value)}
              className={inputClass}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>

          <label className={`${fieldLabelClass} md:col-span-2`}>
            Search
            <input
              type="search"
              value={filters.search ?? ""}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Event title, requester, venue"
              className={inputClass}
            />
          </label>
        </div>

        {rangeInvalid ? (
          <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-amber-700">
            <AlertTriangle className="h-4 w-4" />
            The From date is after the To date, so the range was not applied.
          </p>
        ) : null}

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
          <ChevronDown
            className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
          />
        </button>

        {showAdvanced ? (
          <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label className={fieldLabelClass}>
              Approval stage
              <select
                value={filters.approval_stage ?? ""}
                onChange={(event) => updateFilter("approval_stage", event.target.value)}
                className={inputClass}
              >
                <option value="">All stages</option>
                <option value="office_head">Office Head / Dean</option>
                <option value="event_admin">Event Admin</option>
                <option value="event_approval">Budget Approvals</option>
                <option value="vp_finance">VP-Finance</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </label>
            <label className={fieldLabelClass}>
              Requester
              <input
                type="search"
                value={filters.requester ?? ""}
                onChange={(event) => updateFilter("requester", event.target.value)}
                placeholder="Requester name"
                className={inputClass}
              />
            </label>
            {summary?.options.can_filter_offices && (
              <label className={fieldLabelClass}>
                Office
                <select
                  value={filters.office_id ?? ""}
                  onChange={(event) =>
                    updateFilter("office_id", event.target.value ? Number(event.target.value) : "")
                  }
                  className={inputClass}
                >
                  <option value="">All offices</option>
                  {summary.options.offices.map((office) => (
                    <option key={office.office_id} value={office.office_id}>
                      {office.office_name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {summary?.options.can_filter_venues && (
              <label className={fieldLabelClass}>
                Venue
                <select
                  value={filters.venue_id ?? ""}
                  onChange={(event) =>
                    updateFilter("venue_id", event.target.value ? Number(event.target.value) : "")
                  }
                  className={inputClass}
                >
                  <option value="">All venues</option>
                  {summary.options.venues.map((venue) => (
                    <option key={venue.venue_id} value={venue.venue_id}>
                      {venue.venue}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={fieldLabelClass}>
              Event list
              <select
                value={filters.list ?? ""}
                onChange={(event) =>
                  updateFilter("list", event.target.value as EventReportFilters["list"])
                }
                className={inputClass}
              >
                <option value="">All matching events</option>
                <option value="upcoming">Upcoming approved</option>
                <option value="past">Past events</option>
              </select>
            </label>
          </div>
        ) : null}

        {activeChips.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
            {activeChips.map((chip) => (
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
          <button
            type="button"
            onClick={() => void loadReports()}
            className={`${primaryBtn} mt-3`}
          >
            Retry
          </button>
        </div>
      )}

      {showResults && (
        <div
          className={`space-y-6 transition-opacity ${
            refreshing ? "pointer-events-none opacity-60" : ""
          }`}
          aria-busy={refreshing}
        >
          {refreshing ? (
            <p className="text-center text-xs font-semibold text-[#5B6678]" aria-live="polite">
              Updating report…
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(summary?.cards ?? []).map((card: EventReportCard) => (
              <StatCard key={card.key} label={card.label} value={card.value} />
            ))}
          </div>

          <div
            role="tablist"
            aria-label="Report sections"
            className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]"
          >
            {tabs.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  id={`event-tab-${item.key}`}
                  aria-selected={active}
                  aria-controls="event-report-panel"
                  onClick={() => selectTab(item.key)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-[#002583] text-white shadow-sm"
                      : "text-[#1B3A80] hover:bg-[#F1F4FA]"
                  }`}
                >
                  {item.label}
                  {item.count !== undefined ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        active ? "bg-white/20 text-white" : "bg-[#E3EBFF] text-[#002583]"
                      }`}
                    >
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id="event-report-panel"
            aria-labelledby={`event-tab-${tab}`}
            className="space-y-6"
          >
            {tab === "overview" && overview}
            {tab === "venues" && venuesPanel}
            {tab === "departments" && departmentsPanel}
            {tab === "approvals" && approvalsPanel}
            {tab === "finance" && financePanel}
            {tab === "bookings" && bookingsPanel}
          </div>
        </div>
      )}
    </div>
  );
};

export default EventReportsPage;