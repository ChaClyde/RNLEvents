import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { BarChart3, FileDown, FileSpreadsheet } from "lucide-react";
import { Link } from "react-router-dom";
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
import DashboardChart from "../Dashboard/components/DashboardChart";
import DashboardSkeleton from "../Dashboard/components/DashboardSkeleton";
import StatCard from "../Dashboard/components/StatCard";
import {
  bannerClass,
  bannerExcelBtn,
  bannerPdfBtn,
  bannerPrintBtn,
  cardClass,
  cardTitleClass,
  emptyClass,
  errorBoxClass,
  fieldLabelClass,
  highlightCardClass,
  highlightLabelClass,
  highlightValueClass,
  inputClass,
  outlineBtn,
  pagerBtn,
  primaryBtn,
  statusPillClass,
  tableHeadClass,
  tdClass,
  tdStrongClass,
  thClass,
  toggleClass,
  trClass,
} from "./reportStyles";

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
        <p className={emptyClass}>No data for this period.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {points.map((point) => (
            <li key={point.label}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="font-semibold text-[#112138]">{point.label}</span>
                <span className="text-[#5B6678]">{point.value}</span>
              </div>
              <div className="h-2 rounded-full bg-[#E8EEF8]">
                <div
                  className="h-2 rounded-full bg-[#00679E]"
                  style={{ width: `${Math.max(4, (point.value / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const openingDay = todayIso();
const openingRange = periodRange("daily", openingDay);

const emptyFilters: EventReportFilters = {
  start_date: openingRange.start,
  end_date: openingRange.end,
  status: "",
  office_id: "",
  venue_id: "",
  search: "",
  list: "",
  page: 1,
  per_page: 10,
  sort: "date_start",
  direction: "desc",
  report: "daily",
};

const EventReportsPage = () => {
  const { can, canAny } = usePermissions();
  const canOpenEventReports = canAny([
    Permission.REPORTS_VIEW_EVENT,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OFFICE,
  ]);

  const [filters, setFilters] = useState<EventReportFilters>(emptyFilters);
  const [applied, setApplied] = useState<EventReportFilters>(emptyFilters);
  const [summary, setSummary] = useState<EventReportSummary | null>(null);
  const [trends, setTrends] = useState<EventReportTrends | null>(null);
  const [venues, setVenues] = useState<EventReportVenues | null>(null);
  const [offices, setOffices] = useState<EventReportOfficeRow[]>([]);
  const [bookings, setBookings] = useState<EventReportBookingRow[]>([]);
  const [analytics, setAnalytics] = useState<EventReportAnalytics | null>(null);
  const [finance, setFinance] = useState<EventReportFinance | null>(null);
  const [approvals, setApprovals] = useState<EventApprovalRow[]>([]);
  const [exportDocument, setExportDocument] = useState<
    NonNullable<EventReportFilters["document"]>
  >("summary");
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "excel" | "print" | null>(null);
  const [exportError, setExportError] = useState("");
  const [anchor, setAnchor] = useState(openingDay);
  const [officeSort, setOfficeSort] = useState<"total" | "name">("total");
  const [venueSort, setVenueSort] = useState<"bookings" | "name">("bookings");

  const queryFilters = useMemo(() => {
    const { page, per_page, sort, direction, ...rest } = applied;
    return { ...rest, page, per_page, sort, direction };
  }, [applied]);

  const loadReports = useCallback(async () => {
    if (!canOpenEventReports) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [summaryRes, trendsRes, venuesRes, officesRes, bookingsRes, analyticsRes, financeRes, approvalRes] =
        await Promise.all([
          EventReportService.summary(queryFilters),
          EventReportService.trends(queryFilters),
          EventReportService.venues(queryFilters),
          EventReportService.offices(queryFilters),
          EventReportService.bookings(queryFilters),
          EventReportService.analytics(queryFilters),
          EventReportService.finance(queryFilters),
          EventReportService.approvals(queryFilters),
        ]);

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
      if (isAxiosError(err) && err.response?.status === 403) {
        setError("You do not have permission to view event reports.");
      } else {
        setError("Unable to load event reports. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [canOpenEventReports, queryFilters]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const updateFilter = <K extends keyof EventReportFilters>(
    key: K,
    value: EventReportFilters[K],
  ) => {
    setFilters((current) => {
      const next = { ...current, [key]: value, page: 1 };
      if (key !== "search" && key !== "requester") {
        setApplied(next);
      }
      return next;
    });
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

  const resetFilters = () => {
    const day = todayIso();
    setAnchor(day);
    const range = periodRange("daily", day);
    const next = {
      ...emptyFilters,
      start_date: range.start,
      end_date: range.end,
      report: "daily" as const,
    };
    setFilters(next);
    setApplied(next);
  };

  const exportFilters = useMemo(() => {
    const { page: _page, per_page: _perPage, ...rest } = applied;
    return { ...rest, document: exportDocument || "summary" };
  }, [applied, exportDocument]);

  const applyPeriod = (report: PeriodKind, day: string, source = filters) => {
    const range = periodRange(report, day);
    const next = {
      ...source,
      report,
      start_date: range.start,
      end_date: range.end,
      page: 1,
    };
    setFilters(next);
    setApplied(next);
  };

  const exportReport = async (format: "pdf" | "excel" | "print") => {
    if (exporting) {
      return;
    }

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

  const sortBy = (column: string) => {
    setApplied((current) => ({
      ...current,
      sort: column,
      direction:
        current.sort === column && current.direction === "asc" ? "desc" : "asc",
      page: 1,
    }));
  };

  const reportKind = (applied.report || "daily") as PeriodKind;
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
  const topOffice = [...offices].sort((left, right) => right.total - left.total)[0];
  const topVenue = venues?.most_frequent?.[0];
  const departmentUse = venues?.department_use;
  const topDepartment = departmentUse?.top_department;

  if (!can(Permission.REPORTS_VIEW) || !canOpenEventReports) {
    return (
      <div className={`${cardClass} p-8`}>
        <h1 className="text-2xl font-bold text-[#002583]">
          Event Reports
        </h1>
        <p className="mt-2 text-sm text-[#5B6678]">
          Event reports are not available for this role. Vehicle reports will be
          added in a later phase.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner */}
      <header className={bannerClass}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <BarChart3 className="h-6 w-6 text-white" />
            </div>
            <div>
              <Link
                to="/reports"
                className="text-sm font-bold text-[#FFB800] hover:underline"
              >
                Reports
              </Link>
              <h1 className="mt-0.5 text-2xl font-bold">
                Event Reports & Analytics
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Event bookings, approval progress, department activity, venue use, and recorded fees.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm font-semibold text-white">
              <span className="sr-only">Export</span>
              <select
                value={exportDocument}
                onChange={(event) =>
                  setExportDocument(event.target.value as NonNullable<EventReportFilters["document"]>)
                }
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
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {exportError}
        </p>
      ) : null}

      {/* Filters */}
      <section className={cardClass}>
        <p className="mb-4 text-sm text-[#5B6678]">
          Showing{" "}
          <span className="font-semibold text-[#002583]">
            {applied.start_date} to {applied.end_date}
          </span>
        </p>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className={fieldLabelClass}>
            Period
            <select
              value={reportKind}
              onChange={(event) =>
                applyPeriod(event.target.value as PeriodKind, anchor)
              }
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
            <input
              type={reportKind === "monthly" ? "month" : reportKind === "yearly" ? "number" : "date"}
              value={
                reportKind === "monthly"
                  ? anchor.slice(0, 7)
                  : reportKind === "yearly"
                    ? anchor.slice(0, 4)
                    : anchor
              }
              onChange={(event) => {
                const value =
                  reportKind === "yearly" && event.target.value
                    ? `${event.target.value}-01-01`
                    : reportKind === "monthly" && event.target.value
                      ? `${event.target.value}-01`
                      : event.target.value;
                setAnchor(value);
                if (value) {
                  applyPeriod(reportKind, value);
                }
              }}
              className={inputClass}
            />
          </label>
          )}
          <label className={fieldLabelClass}>
            From
            <input
              type="date"
              value={filters.start_date ?? ""}
              onChange={(event) => updateFilter("start_date", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={fieldLabelClass}>
            To
            <input
              type="date"
              value={filters.end_date ?? ""}
              onChange={(event) => updateFilter("end_date", event.target.value)}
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
              <option value="event_approval">Admin Approvals</option>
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
          <label className={fieldLabelClass}>
            Search
            <input
              type="search"
              value={filters.search ?? ""}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Event title, requester, venue"
              className={inputClass}
            />
          </label>
          {summary?.options.can_filter_offices && (
            <label className={fieldLabelClass}>
              Office
              <select
                value={filters.office_id ?? ""}
                onChange={(event) =>
                  updateFilter(
                    "office_id",
                    event.target.value ? Number(event.target.value) : "",
                  )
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
                  updateFilter(
                    "venue_id",
                    event.target.value ? Number(event.target.value) : "",
                  )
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

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={resetFilters} className={outlineBtn}>
            Reset
          </button>
        </div>
      </section>

      {loading && <DashboardSkeleton />}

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

      {!loading && !error && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(summary?.cards ?? []).map((card: EventReportCard) => (
              <StatCard key={card.key} label={card.label} value={card.value} />
            ))}
          </div>

          {analytics && (
            <div className="grid gap-4 xl:grid-cols-2">
              <DashboardChart chart={analytics.monthly} variant="line" />
              <DashboardChart chart={analytics.status} variant="distribution" />
              <DashboardChart chart={analytics.departments} variant="bar" />
              <HorizontalBars
                title="Most frequently used venues"
                points={analytics.venues.series}
              />
              <DashboardChart chart={analytics.weekday} variant="bar" />
              <HorizontalBars
                title="Venue utilization"
                points={(venues?.details ?? [])
                  .filter((row) => row.total > 0)
                  .map((row) => ({
                    label: `${row.venue} · ${row.utilization}%`,
                    value: row.booked_days,
                  }))}
              />
              <DashboardChart chart={analytics.approval_approved} variant="line" />
              <DashboardChart chart={analytics.approval_rejected} variant="line" />
            </div>
          )}

          {trends && !analytics && (
            <DashboardChart chart={trends.monthly} variant="line" />
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <section className={highlightCardClass}>
              <h2 className={highlightLabelClass}>Department with the most events</h2>
              <p className={highlightValueClass}>
                {topOffice
                  ? `${topOffice.office_name} · ${topOffice.total} events`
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

          {departmentUse && (
            <div className="grid gap-4 xl:grid-cols-2">
              <DashboardChart chart={departmentUse.chart} variant="bar" />
              <section className={cardClass}>
                <h2 className={cardTitleClass}>Department that used each venue the most</h2>
                {departmentUse.leaders.length === 0 ? (
                  <p className={emptyClass}>No venue bookings in this period.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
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
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Venues */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={cardTitleClass}>Venues</h2>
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
            </div>
            {venueRows.length === 0 ? (
              <p className={emptyClass}>No venue bookings in this period.</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                <table className="min-w-full text-left text-sm">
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
                        <td className={tdClass}>{row.total}</td>
                        <td className={tdClass}>{row.approved}</td>
                        <td className={tdClass}>{row.cancelled}</td>
                        <td className={tdClass}>{row.booked_days}</td>
                        <td className={tdClass}>{row.top_period}</td>
                        <td className={tdClass}>{row.utilization}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Departments */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={cardTitleClass}>Departments</h2>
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
            </div>
            {offices.length === 0 ? (
              <p className={emptyClass}>
                No office booking totals for the selected filters.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                <table className="min-w-full text-left text-sm">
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
                        <td className={tdClass}>{row.total}</td>
                        <td className={tdClass}>{row.pending}</td>
                        <td className={tdClass}>{row.approved}</td>
                        <td className={tdClass}>{row.rejected}</td>
                        <td className={tdClass}>{row.cancelled}</td>
                        <td className={tdClass}>{row.top_venues || "—"}</td>
                        <td className={tdClass}>{row.monthly || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={cardClass}>
            <h2 className={cardTitleClass}>Event approval report</h2>
            <p className="mt-1 text-sm text-[#5B6678]">
              Office Head, Event Admin, Business Manager, and VP-Finance are separate steps. Processing days run from the booking date to the latest decision.
            </p>
            {approvals.length === 0 ? (
              <p className={emptyClass}>No approval records for this period.</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                <table className="min-w-full text-left text-sm">
                  <thead className={tableHeadClass}>
                    <tr>
                      {["Event", "Requester", "Office Head", "Event Admin", "Business Manager", "VP-Finance", "Super Admin", "Rejection reason", "Days"].map((label) => (
                        <th key={label} className={thClass}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {approvals.map((row) => (
                      <tr key={row.event_booking_id} className={trClass}>
                        <td className={tdStrongClass}>{row.purpose}</td>
                        <td className={tdClass}>{row.requested_by}</td>
                        <td className={tdClass}>{row.office_head}</td>
                        <td className={tdClass}>{row.event_admin}</td>
                        <td className={tdClass}>{row.business_manager}</td>
                        <td className={tdClass}>{row.vp_finance}</td>
                        <td className={tdClass}>{row.super_admin}</td>
                        <td className={tdClass}>{row.rejection_reasons || "—"}</td>
                        <td className={tdClass}>{row.processing_days ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={cardClass}>
            <h2 className={cardTitleClass}>Event financial report</h2>
            <p className="mt-1 text-sm text-[#5B6678]">
              Amounts come from each booking&apos;s saved fee snapshot. Later rate changes do not rewrite these figures.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {[
                ["Venue charges", finance?.venue_charges],
                ["Equipment", finance?.equipment_charges],
                ["Services", finance?.service_charges],
                ["Overtime", finance?.overtime_charges],
                ["Total fees", finance?.total_fees],
              ].map(([label, amount]) => (
                <div key={label} className="rounded-xl bg-[#F5F8FF] px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6678]">{label}</p>
                  <p className="mt-1 text-lg font-bold text-[#002583]">₱ {amount ?? "0.00"}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <div>
                <h3 className="font-semibold text-[#112138]">Department expenses</h3>
                {(finance?.departments.length ?? 0) === 0 ? (
                  <p className={emptyClass}>No recorded fees.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm">
                    {finance?.departments.map((row) => (
                      <li key={row.office_name} className="flex justify-between gap-3">
                        <span>{row.office_name}</span>
                        <span>₱ {row.total}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="font-semibold text-[#112138]">Venue revenue</h3>
                {(finance?.venues.length ?? 0) === 0 ? (
                  <p className={emptyClass}>No recorded fees.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm">
                    {finance?.venues.map((row) => (
                      <li key={row.venue} className="flex justify-between gap-3">
                        <span>{row.venue}</span>
                        <span>₱ {row.total}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className={cardClass}>
            <h2 className={cardTitleClass}>Event booking history</h2>
            {bookings.length === 0 ? (
              <p className={emptyClass}>
                No event bookings match the selected filters.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                <table className="min-w-full text-left text-sm">
                  <thead className={tableHeadClass}>
                    <tr>
                      {[
                        ["event_booking_id", "ID"],
                        ["purpose", "Event title"],
                        ["office_name", "Office"],
                        ["requested_by", "Requester"],
                        ["venue", "Venue"],
                        ["date_start", "Event date"],
                        ["date_end", "End"],
                        ["status", "Status"],
                        ["approval_stage", "Stage"],
                      ].map(([column, label]) => (
                        <Fragment key={column}>
                          <th className={thClass}>
                            <button
                              type="button"
                              onClick={() => sortBy(column)}
                              className="font-semibold uppercase tracking-wide hover:underline"
                            >
                              {label}
                              {applied.sort === column
                                ? applied.direction === "asc"
                                  ? " ↑"
                                  : " ↓"
                                : ""}
                            </button>
                          </th>
                          {column === "date_end" && <th className={thClass}>Time</th>}
                        </Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((row) => (
                      <tr key={row.event_booking_id} className={trClass}>
                        <td className={tdClass}>{row.event_booking_id}</td>
                        <td className={tdStrongClass}>{row.purpose}</td>
                        <td className={tdClass}>{row.office ?? "—"}</td>
                        <td className={tdClass}>{row.requested_by}</td>
                        <td className={tdClass}>{row.venue ?? "—"}</td>
                        <td className={tdClass}>{row.date_start ?? "—"}</td>
                        <td className={tdClass}>{row.date_end ?? "—"}</td>
                        <td className={tdClass}>
                          {row.time_start || row.time_end
                            ? `${row.time_start ?? "—"} – ${row.time_end ?? "—"}`
                            : "—"}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={statusPillClass(row.status)}>
                            {row.status}
                          </span>
                        </td>
                        <td className={`${tdClass} capitalize`}>
                          {row.approval_stage.replaceAll("_", " ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-[#5B6678]">
              <span>
                Page {meta.current_page} of {meta.last_page} · {meta.total} records
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={meta.current_page <= 1}
                  onClick={() =>
                    setApplied((current) => ({
                      ...current,
                      page: Math.max(1, (current.page ?? 1) - 1),
                    }))
                  }
                  className={pagerBtn}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() =>
                    setApplied((current) => ({
                      ...current,
                      page: (current.page ?? 1) + 1,
                    }))
                  }
                  className={pagerBtn}
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default EventReportsPage;