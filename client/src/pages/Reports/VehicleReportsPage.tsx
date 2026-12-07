import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { Car, FileDown, FileSpreadsheet } from "lucide-react";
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

const emptyFilters: VehicleReportFilters = {
  start_date: openingRange.start,
  end_date: openingRange.end,
  status: "",
  office_id: "",
  vehicle_id: "",
  driver_id: "",
  destination: "",
  search: "",
  list: "",
  page: 1,
  per_page: 10,
  sort: "travel_date",
  direction: "desc",
  report: "daily",
};

type VehicleReportMode = "bookings" | "driver" | "usage";

const VehicleReportsPage = ({ mode = "bookings" }: { mode?: VehicleReportMode }) => {
  const fixedReport = mode === "driver" ? "driver" : mode === "usage" ? "usage" : null;
  const startingFilters: VehicleReportFilters = {
    ...emptyFilters,
    report: fixedReport ?? "daily",
  };
  const { can, canAny } = usePermissions();
  const canOpen = canAny([
    Permission.REPORTS_VIEW_VEHICLE,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OFFICE,
  ]);

  const [filters, setFilters] = useState<VehicleReportFilters>(startingFilters);
  const [applied, setApplied] = useState<VehicleReportFilters>(startingFilters);
  const [periodKind, setPeriodKind] = useState<PeriodKind>("daily");
  const [summary, setSummary] = useState<VehicleReportSummary | null>(null);
  const [trends, setTrends] = useState<VehicleReportTrends | null>(null);
  const [utilization, setUtilization] =
    useState<VehicleReportUtilization | null>(null);
  const [drivers, setDrivers] = useState<VehicleReportDrivers | null>(null);
  const [offices, setOffices] = useState<VehicleReportOfficeRow[]>([]);
  const [bookings, setBookings] = useState<VehicleReportBookingRow[]>([]);
  const [operations, setOperations] = useState<VehicleOperations | null>(null);
  const [exportDocument, setExportDocument] = useState<
    NonNullable<VehicleReportFilters["document"]>
  >(mode === "driver" ? "driver_summary" : mode === "usage" ? "usage_summary" : "summary");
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
  const [groupSort, setGroupSort] = useState<"count" | "name">("count");

  const queryFilters = useMemo(() => applied, [applied]);

  const loadReports = useCallback(async () => {
    if (!canOpen) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [
        summaryRes,
        trendsRes,
        utilizationRes,
        driversRes,
        officesRes,
        bookingsRes,
        operationsRes,
      ] = await Promise.all([
        VehicleReportService.summary(queryFilters),
        VehicleReportService.trends(queryFilters),
        VehicleReportService.utilization(queryFilters),
        VehicleReportService.drivers(queryFilters),
        VehicleReportService.offices(queryFilters),
        VehicleReportService.bookings(queryFilters),
        mode === "bookings"
          ? VehicleReportService.operations(queryFilters)
          : Promise.resolve(null),
      ]);

      setSummary(summaryRes.data.data);
      setTrends(trendsRes.data.data);
      setUtilization(utilizationRes.data.data);
      setDrivers(driversRes.data.data);
      setOffices(officesRes.data.data);
      setBookings(bookingsRes.data.data);
      setMeta(bookingsRes.data.meta);
      setOperations(operationsRes?.data.data ?? null);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 403) {
        setError("You do not have permission to view vehicle reports.");
      } else {
        setError("Unable to load vehicle reports. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [canOpen, mode, queryFilters]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const exportFilters = useMemo(() => {
    const { page: _page, per_page: _perPage, ...rest } = applied;
    if (mode === "bookings") {
      return { ...rest, document: exportDocument || "summary" };
    }
    if (mode === "driver") {
      return { ...rest, document: exportDocument || "driver_summary" };
    }
    if (mode === "usage") {
      return { ...rest, document: exportDocument || "usage_summary" };
    }
    return rest;
  }, [applied, exportDocument, mode]);

  const applyPeriod = (kind: PeriodKind, day: string, source = filters) => {
    const dated = periodRange(kind, day);
    const next = {
      ...source,
      report: fixedReport ?? kind,
      start_date: dated.start,
      end_date: dated.end,
      page: 1,
    };
    setPeriodKind(kind);
    setFilters(next);
    setApplied(next);
  };

  const updateFilter = <K extends keyof VehicleReportFilters>(
    key: K,
    value: VehicleReportFilters[K],
  ) => {
    setFilters((current) => {
      const next = { ...current, [key]: value, page: 1 };
      if (key !== "search" && key !== "destination") {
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

  const exportReport = async (format: "pdf" | "excel" | "print") => {
    if (exporting) {
      return;
    }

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

  const reportKind = periodKind;
  const showPeriod = mode === "bookings";
  const showDriver = mode === "driver";
  const showUsage = mode === "usage";
  const sortedOffices = useMemo(() => {
    const rows = [...offices];
    rows.sort((left, right) =>
      groupSort === "name"
        ? left.office_name.localeCompare(right.office_name)
        : right.total - left.total || left.office_name.localeCompare(right.office_name),
    );
    return rows;
  }, [offices, groupSort]);
  const sortedVehicles = useMemo(() => {
    const rows = [...(utilization?.trips_per_vehicle ?? [])];
    rows.sort((left, right) =>
      groupSort === "name"
        ? left.label.localeCompare(right.label)
        : right.value - left.value || left.label.localeCompare(right.label),
    );
    return rows;
  }, [utilization, groupSort]);
  const sortedDrivers = useMemo(() => {
    const rows = [...(drivers?.assignments ?? [])];
    rows.sort((left, right) =>
      groupSort === "name"
        ? left.label.localeCompare(right.label)
        : right.value - left.value || left.label.localeCompare(right.label),
    );
    return rows;
  }, [drivers, groupSort]);
  const topOffice = [...offices].sort((left, right) => right.total - left.total)[0];
  const topVehicle = utilization?.most_frequent?.[0];
  const topDriver = drivers?.assignments?.[0];

  const pageTitle =
    mode === "driver"
      ? "Driver Reports"
      : mode === "usage"
        ? "Vehicle Usage Reports"
        : "Vehicle Reports";
  const pageSubtitle =
    mode === "driver"
      ? "Driver assignments, workload, availability, leave, and license expiration."
      : mode === "usage"
        ? "How often each vehicle is used during the selected period, separate from current availability."
        : "Daily, weekly, monthly, and yearly trip reports.";
  const tableTitle =
    mode === "driver"
      ? "Driver assignments and trips"
      : mode === "usage"
        ? "Vehicle usage bookings"
        : reportKind === "weekly"
          ? "Weekly vehicle bookings and trips"
          : reportKind === "monthly"
            ? "Monthly vehicle bookings and trips"
            : reportKind === "6m"
              ? "Vehicle bookings from the last 6 months"
              : reportKind === "yearly" || reportKind === "12m"
                ? "Vehicle bookings for the selected year"
                : "Daily vehicle bookings and trips";

  if (!can(Permission.REPORTS_VIEW) || !canOpen) {
    return (
      <div className={`${cardClass} p-8`}>
        <h1 className="text-2xl font-bold text-[#002583]">{pageTitle}</h1>
        <p className="mt-2 text-sm text-[#5B6678]">
          This report is not available for this role.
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
              <Car className="h-6 w-6 text-white" />
            </div>
            <div>
              <Link
                to="/reports"
                className="text-sm font-bold text-[#FFB800] hover:underline"
              >
                Reports
              </Link>
              <h1 className="mt-0.5 text-2xl font-bold">{pageTitle}</h1>
              <p className="mt-1 text-sm text-white/80">{pageSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === "bookings" && (
              <label className="text-sm font-semibold text-white">
                <span className="sr-only">Export</span>
                <select
                  value={exportDocument}
                  onChange={(event) =>
                    setExportDocument(
                      event.target.value as NonNullable<VehicleReportFilters["document"]>,
                    )
                  }
                  className="rounded-xl border border-white/40 bg-white px-3 py-2 text-sm font-semibold text-[#002583]"
                >
                  <option value="summary">Vehicle booking summary</option>
                  <option value="history">Booking history</option>
                  <option value="department">Department transportation</option>
                  <option value="destination">Trip destinations</option>
                  <option value="assignment">Assignment history</option>
                  <option value="approval">Approval history</option>
                  <option value="performance">Trip performance</option>
                </select>
              </label>
            )}
            {mode === "driver" && (
              <label className="text-sm font-semibold text-white">
                <span className="sr-only">Export</span>
                <select
                  value={exportDocument}
                  onChange={(event) =>
                    setExportDocument(
                      event.target.value as NonNullable<VehicleReportFilters["document"]>,
                    )
                  }
                  className="rounded-xl border border-white/40 bg-white px-3 py-2 text-sm font-semibold text-[#002583]"
                >
                  <option value="driver_summary">Driver summary</option>
                  <option value="driver_information">Driver information</option>
                  <option value="driver_assignment">Assignment history</option>
                  <option value="driver_workload">Workload</option>
                  <option value="driver_leave">Leave</option>
                  <option value="driver_license">License monitoring</option>
                  <option value="driver_availability">Availability</option>
                </select>
              </label>
            )}
            {mode === "usage" && (
              <label className="text-sm font-semibold text-white">
                <span className="sr-only">Export</span>
                <select
                  value={exportDocument}
                  onChange={(event) =>
                    setExportDocument(
                      event.target.value as NonNullable<VehicleReportFilters["document"]>,
                    )
                  }
                  className="rounded-xl border border-white/40 bg-white px-3 py-2 text-sm font-semibold text-[#002583]"
                >
                  <option value="usage_summary">Usage summary</option>
                  <option value="usage_utilization">Utilization</option>
                  <option value="usage_most">Most used vehicles</option>
                  <option value="usage_least">Least used vehicles</option>
                  <option value="usage_availability">Availability</option>
                  <option value="usage_department">Department usage</option>
                  <option value="usage_demand">Demand</option>
                  <option value="usage_history">Usage history</option>
                </select>
              </label>
            )}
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
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-[#5B6678]">
            Showing{" "}
            <span className="font-semibold text-[#002583]">
              {applied.start_date} to {applied.end_date}
            </span>
          </p>
          <div className="flex gap-1 rounded-xl border border-[#E5E8EF] p-1">
            <button
              type="button"
              className={toggleClass(groupSort === "count")}
              onClick={() => setGroupSort("count")}
            >
              Most trips
            </button>
            <button
              type="button"
              className={toggleClass(groupSort === "name")}
              onClick={() => setGroupSort("name")}
            >
              Name
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className={fieldLabelClass}>
            Period
            <select
              value={periodKind}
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
          {!isRollingPeriod(periodKind) && (
          <label className={fieldLabelClass}>
            {periodKind === "monthly"
              ? "Month"
              : periodKind === "yearly"
                ? "Year"
                : periodKind === "weekly"
                  ? "Week containing"
                  : "Day"}
            <input
              type={periodKind === "monthly" ? "month" : periodKind === "yearly" ? "number" : "date"}
              min={periodKind === "yearly" ? 2000 : undefined}
              max={periodKind === "yearly" ? 2100 : undefined}
              value={
                periodKind === "monthly"
                  ? anchor.slice(0, 7)
                  : periodKind === "yearly"
                    ? anchor.slice(0, 4)
                    : anchor
              }
              onChange={(event) => {
                const value =
                  periodKind === "yearly" && event.target.value
                    ? `${event.target.value}-01-01`
                    : periodKind === "monthly" && event.target.value
                      ? `${event.target.value}-01`
                      : event.target.value;
                setAnchor(value);
                if (value) {
                  applyPeriod(periodKind, value);
                }
              }}
              className={inputClass}
            />
          </label>
          )}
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
            Destination / search
            <input
              type="search"
              value={filters.search ?? ""}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Purpose, destination, vehicle, driver"
              className={inputClass}
            />
          </label>
          <label className={fieldLabelClass}>
            Destination
            <input
              type="text"
              value={filters.destination ?? ""}
              onChange={(event) => updateFilter("destination", event.target.value)}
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
          {summary?.options.can_filter_vehicles && (
            <label className={fieldLabelClass}>
              Vehicle
              <select
                value={filters.vehicle_id ?? ""}
                onChange={(event) =>
                  updateFilter(
                    "vehicle_id",
                    event.target.value ? Number(event.target.value) : "",
                  )
                }
                className={inputClass}
              >
                <option value="">All vehicles</option>
                {summary.options.vehicles.map((vehicle) => (
                  <option key={vehicle.vehicle_id} value={vehicle.vehicle_id}>
                    {vehicle.vehicle_name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {summary?.options.can_filter_drivers && (
            <label className={fieldLabelClass}>
              Driver
              <select
                value={filters.driver_id ?? ""}
                onChange={(event) =>
                  updateFilter(
                    "driver_id",
                    event.target.value ? Number(event.target.value) : "",
                  )
                }
                className={inputClass}
              >
                <option value="">All drivers</option>
                {summary.options.drivers.map((driver) => (
                  <option key={driver.driver_id} value={driver.driver_id}>
                    {driver.driver_name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={fieldLabelClass}>
            Approval stage
            <select
              value={filters.approval_stage ?? ""}
              onChange={(event) => updateFilter("approval_stage", event.target.value)}
              className={inputClass}
            >
              <option value="">All stages</option>
              <option value="office_head">Unit Head</option>
              <option value="vehicle_admin">Vehicle Admin</option>
              <option value="vehicle_approval">Admin Approvals</option>
              <option value="oic_budget">OIC, Accounting/Budgeting</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </label>
          {showUsage && (
            <>
              <label className={fieldLabelClass}>
                Vehicle type
                <select
                  value={filters.vehicle_type ?? ""}
                  onChange={(event) => updateFilter("vehicle_type", event.target.value)}
                  className={inputClass}
                >
                  <option value="">All types</option>
                  {(summary?.options.vehicle_types ?? []).map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <label className={fieldLabelClass}>
                Current vehicle status
                <select
                  value={filters.vehicle_status ?? ""}
                  onChange={(event) => updateFilter("vehicle_status", event.target.value)}
                  className={inputClass}
                >
                  <option value="">All current statuses</option>
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </label>
              <label className={fieldLabelClass}>
                Utilization
                <select
                  value={filters.utilization_class ?? ""}
                  onChange={(event) => updateFilter("utilization_class", event.target.value)}
                  className={inputClass}
                >
                  <option value="">All utilization levels</option>
                  <option value="unused">Unused, 0%</option>
                  <option value="low">Low, 1–25%</option>
                  <option value="moderate">Moderate, 26–50%</option>
                  <option value="high">High, 51–75%</option>
                  <option value="very_high">Very high, 76–100%</option>
                </select>
              </label>
            </>
          )}
          {showDriver && (
            <>
              <label className={fieldLabelClass}>
                Driver status
                <select
                  value={filters.driver_status ?? ""}
                  onChange={(event) => updateFilter("driver_status", event.target.value)}
                  className={inputClass}
                >
                  <option value="">All driver statuses</option>
                  <option value="Available">Available</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Unavailable">Unavailable</option>
                </select>
              </label>
              <label className={fieldLabelClass}>
                Leave
                <select
                  value={filters.leave_status ?? ""}
                  onChange={(event) => updateFilter("leave_status", event.target.value)}
                  className={inputClass}
                >
                  <option value="">All leave states</option>
                  <option value="on_leave">On leave</option>
                  <option value="sick">Sick leave</option>
                  <option value="none">Not on leave</option>
                </select>
              </label>
              <label className={fieldLabelClass}>
                License status
                <select
                  value={filters.license_status ?? ""}
                  onChange={(event) => updateFilter("license_status", event.target.value)}
                  className={inputClass}
                >
                  <option value="">All license states</option>
                  <option value="valid">Valid, more than 90 days</option>
                  <option value="expiring">Expiring soon, 31–90 days</option>
                  <option value="critical">Critical, 1–30 days</option>
                  <option value="expired">Expired</option>
                  <option value="unrecorded">No expiration recorded</option>
                </select>
              </label>
              <label className={fieldLabelClass}>
                License warning
                <select
                  value={filters.license_window ?? 30}
                  onChange={(event) =>
                    updateFilter("license_window", Number(event.target.value) as 30 | 60 | 90)
                  }
                  className={inputClass}
                >
                  <option value={30}>30 days</option>
                  <option value={60}>60 days</option>
                  <option value={90}>90 days</option>
                </select>
              </label>
            </>
          )}
          <label className={fieldLabelClass}>
            Trip list
            <select
              value={filters.list ?? ""}
              onChange={(event) =>
                updateFilter("list", event.target.value as VehicleReportFilters["list"])
              }
              className={inputClass}
            >
              <option value="">All matching trips</option>
              <option value="upcoming">Upcoming approved</option>
              <option value="past">Return date has passed</option>
            </select>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const day = todayIso();
              setAnchor(day);
              setPeriodKind("daily");
              const range = periodRange("daily", day);
              const next = {
                ...emptyFilters,
                start_date: range.start,
                end_date: range.end,
                report: fixedReport ?? ("daily" as const),
              };
              setFilters(next);
              setApplied(next);
            }}
            className={outlineBtn}
          >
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
          {!showDriver && !showUsage && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {(summary?.cards ?? []).map((card: VehicleReportCard) => (
                <StatCard key={card.key} label={card.label} value={card.value} />
              ))}
            </div>
          )}

          {showPeriod && trends && (
            <div className="grid gap-4 xl:grid-cols-2">
              <DashboardChart
                chart={
                  reportKind === "weekly"
                    ? trends.weekly
                    : reportKind === "monthly" || reportKind === "6m"
                      ? trends.monthly
                      : reportKind === "yearly" || reportKind === "12m"
                        ? trends.yearly
                        : trends.daily
                }
                variant="bar"
              />
              <DashboardChart chart={trends.status_distribution} variant="distribution" />
            </div>
          )}

          {showPeriod && operations && (
            <>
              <p className="rounded-2xl border border-[#E5E8EF] bg-white px-4 py-3 text-sm text-[#5B6678]">
                Completed trips stay at zero because FilSched does not store a trip completion record. Past approved bookings are not counted as completed. Distance and actual departure or return times are not recorded.
              </p>
              <div className="grid gap-4 xl:grid-cols-2">
                <DashboardChart chart={operations.monthly} variant="line" />
                <DashboardChart chart={operations.status} variant="distribution" />
                <DashboardChart chart={operations.departments} variant="bar" />
                <HorizontalBars
                  title={operations.destinations.title}
                  points={operations.destinations.series}
                />
                <DashboardChart chart={operations.vehicles} variant="bar" />
              </div>
            </>
          )}

          {!showDriver && !showUsage && (
          <div className="grid gap-4 md:grid-cols-3">
            <section className={highlightCardClass}>
              <h2 className={highlightLabelClass}>Department with the most trips</h2>
              <p className={highlightValueClass}>
                {topOffice
                  ? `${topOffice.office_name} · ${topOffice.total}`
                  : "None in this period."}
              </p>
            </section>
            <section className={highlightCardClass}>
              <h2 className={highlightLabelClass}>Most frequently used vehicle</h2>
              <p className={highlightValueClass}>
                {topVehicle
                  ? `${topVehicle.label} · ${topVehicle.value}`
                  : "None in this period."}
              </p>
            </section>
            <section className={highlightCardClass}>
              <h2 className={highlightLabelClass}>Most frequently booked driver</h2>
              <p className={highlightValueClass}>
                {topDriver
                  ? `${topDriver.label} · ${topDriver.value}`
                  : "None in this period."}
              </p>
            </section>
          </div>
          )}

          {showUsage && utilization?.usage && (
            <>
              <p className="rounded-2xl border border-[#E5E8EF] bg-white px-4 py-3 text-sm text-[#5B6678]">
                Utilization rate is booked days divided by eligible days in the selected period. Maintenance days are removed from eligible days. Available, unavailable, and maintenance cards are the fleet today, not the usage during the period. A vehicle marked unavailable today is not removed from past eligible days. Scheduled hours are shown when both times are recorded and are not the utilization rate.
              </p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {utilization.usage.cards.map((card) => (
                  <StatCard
                    key={card.key}
                    label={card.key === "average_utilization" ? `${card.label} %` : card.label}
                    value={card.value}
                  />
                ))}
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                {utilization.usage.monthly && (
                  <DashboardChart chart={utilization.usage.monthly} variant="line" />
                )}
                {utilization.usage.availability && (
                  <DashboardChart chart={utilization.usage.availability} variant="distribution" />
                )}
                <HorizontalBars
                  title="Most used vehicles"
                  points={utilization.usage.most_used.map((row) => ({
                    label: row.vehicle_name,
                    value: row.assignments,
                  }))}
                />
                <HorizontalBars
                  title="Least used vehicles"
                  points={utilization.usage.least_used.map((row) => ({
                    label: row.vehicle_name,
                    value: row.assignments,
                  }))}
                />
                <DashboardChart chart={utilization.usage.departments_chart} variant="bar" />
                <HorizontalBars title="Requests by weekday" points={utilization.usage.demand.weekdays} />
              </div>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Vehicle utilization</h2>
                {utilization.usage.vehicles.length === 0 ? (
                  <p className={emptyClass}>No vehicles match the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Vehicle</th>
                          <th className={thClass}>Plate</th>
                          <th className={thClass}>Type</th>
                          <th className={thClass}>Assignments</th>
                          <th className={thClass}>Booked days</th>
                          <th className={thClass}>Hours</th>
                          <th className={thClass}>Rate</th>
                          <th className={thClass}>Class</th>
                          <th className={thClass}>Current status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {utilization.usage.vehicles.map((row) => (
                          <tr key={row.vehicle_id} className={trClass}>
                            <td className={tdStrongClass}>{row.vehicle_name}</td>
                            <td className={tdClass}>{row.plate_number || "—"}</td>
                            <td className={tdClass}>{row.vehicle_type}</td>
                            <td className={tdClass}>{row.assignments}</td>
                            <td className={tdClass}>{row.scheduled_days}</td>
                            <td className={tdClass}>{row.scheduled_hours ?? "Not recorded"}</td>
                            <td className={tdClass}>
                              {row.utilization_rate === null ? "—" : `${row.utilization_rate}%`}
                            </td>
                            <td className={tdClass}>{row.classification}</td>
                            <td className={tdClass}>{row.availability}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Least used vehicles</h2>
                {utilization.usage.least_used.length === 0 ? (
                  <p className={emptyClass}>No vehicles match the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Vehicle</th>
                          <th className={thClass}>Assignments</th>
                          <th className={thClass}>Last assignment</th>
                          <th className={thClass}>Days without assignment</th>
                          <th className={thClass}>Rate</th>
                          <th className={thClass}>Current status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {utilization.usage.least_used.map((row) => (
                          <tr key={row.vehicle_id} className={trClass}>
                            <td className={tdStrongClass}>{row.vehicle_name}</td>
                            <td className={tdClass}>{row.assignments}</td>
                            <td className={tdClass}>{row.last_assignment}</td>
                            <td className={tdClass}>
                              {row.days_without_assignment ?? "No assignment on record"}
                            </td>
                            <td className={tdClass}>
                              {row.utilization_rate === null ? "—" : `${row.utilization_rate}%`}
                            </td>
                            <td className={tdClass}>{row.availability}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Availability and maintenance</h2>
                <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                  <table className="min-w-full text-left text-sm">
                    <thead className={tableHeadClass}>
                      <tr>
                        <th className={thClass}>Vehicle</th>
                        <th className={thClass}>Current status</th>
                        <th className={thClass}>Approved</th>
                        <th className={thClass}>Unavailable days</th>
                        <th className={thClass}>Maintenance</th>
                        <th className={thClass}>Upcoming</th>
                        <th className={thClass}>Open days</th>
                      </tr>
                    </thead>
                    <tbody>
                      {utilization.usage.vehicles.map((row) => (
                        <tr key={`availability-${row.vehicle_id}`} className={trClass}>
                          <td className={tdStrongClass}>{row.vehicle_name}</td>
                          <td className={tdClass}>{row.availability}</td>
                          <td className={tdClass}>{row.approved}</td>
                          <td className={tdClass}>Not recorded</td>
                          <td className={tdClass}>{row.maintenance}</td>
                          <td className={tdClass}>{row.upcoming}</td>
                          <td className={tdClass}>{row.open_days ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Department usage</h2>
                {utilization.usage.departments.length === 0 ? (
                  <p className={emptyClass}>No department usage for the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Department</th>
                          <th className={thClass}>Requests</th>
                          <th className={thClass}>Approved</th>
                          <th className={thClass}>Assignments</th>
                          <th className={thClass}>Vehicles</th>
                          <th className={thClass}>Destinations</th>
                          <th className={thClass}>Monthly</th>
                        </tr>
                      </thead>
                      <tbody>
                        {utilization.usage.departments.map((row) => (
                          <tr key={row.office_name} className={trClass}>
                            <td className={tdStrongClass}>{row.office_name}</td>
                            <td className={tdClass}>{row.requests}</td>
                            <td className={tdClass}>{row.approved}</td>
                            <td className={tdClass}>{row.assignments}</td>
                            <td className={tdClass}>{row.vehicles || "—"}</td>
                            <td className={tdClass}>{row.destinations || "—"}</td>
                            <td className={tdClass}>{row.monthly || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Demand</h2>
                <p className="mt-2 text-sm text-[#5B6678]">
                  {utilization.usage.demand.overlapping_requests} requests overlap another request.
                  {` ${utilization.usage.demand.overlap_days} days have more than one request.`}
                </p>
                <div className="mt-4 grid gap-4 xl:grid-cols-2">
                  <HorizontalBars title="Departure periods" points={utilization.usage.demand.departures} />
                  <HorizontalBars title="Return periods" points={utilization.usage.demand.returns} />
                </div>
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Usage history</h2>
                {utilization.usage.history.length === 0 ? (
                  <p className={emptyClass}>No assignments for the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Vehicle</th>
                          <th className={thClass}>Booking</th>
                          <th className={thClass}>Requester</th>
                          <th className={thClass}>Driver</th>
                          <th className={thClass}>Destination</th>
                          <th className={thClass}>Departure</th>
                          <th className={thClass}>Return</th>
                          <th className={thClass}>Status</th>
                          <th className={thClass}>Hours</th>
                        </tr>
                      </thead>
                      <tbody>
                        {utilization.usage.history.map((row) => (
                          <tr key={row.vehicle_booking_id} className={trClass}>
                            <td className={tdStrongClass}>{row.vehicle}</td>
                            <td className={tdClass}>{row.vehicle_booking_id}</td>
                            <td className={tdClass}>{row.requested_by}</td>
                            <td className={tdClass}>{row.driver}</td>
                            <td className={tdClass}>{row.destination}</td>
                            <td className={tdClass}>{row.travel_date}</td>
                            <td className={tdClass}>{row.expected_return_date}</td>
                            <td className={tdClass}>{row.status}</td>
                            <td className={tdClass}>{row.scheduled_hours ?? "Not recorded"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {showDriver && drivers && (
            <>
              <p className="rounded-2xl border border-[#E5E8EF] bg-white px-4 py-3 text-sm text-[#5B6678]">
                License numbers are not stored. Contact details are included only for users who can view driver records.
                Leave dates are the current status window. Filing dates, leave approvals, and completed trips are not recorded.
                License categories stay Valid (more than 90 days), Expiring Soon (31–90), Critical (1–30), and Expired. The Expiring Licenses card uses the selected {drivers.license_window ?? 30}-day warning.
              </p>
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

              {drivers.can_view_drivers && (
                <section className={cardClass}>
                  <h2 className={cardTitleClass}>Driver information</h2>
                  {(drivers.profiles ?? []).length === 0 ? (
                    <p className={emptyClass}>No drivers match the selected filters.</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                      <table className="min-w-full text-left text-sm">
                        <thead className={tableHeadClass}>
                          <tr>
                            <th className={thClass}>ID</th>
                            <th className={thClass}>Name</th>
                            <th className={thClass}>Contact</th>
                            <th className={thClass}>License expiration</th>
                            <th className={thClass}>Account</th>
                            <th className={thClass}>Availability</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(drivers.profiles ?? []).map((row) => (
                            <tr key={row.driver_id} className={trClass}>
                              <td className={tdClass}>{row.driver_id}</td>
                              <td className={tdStrongClass}>{row.driver_name}</td>
                              <td className={tdClass}>
                                {row.contact_number || "—"}
                                {row.email ? ` · ${row.email}` : ""}
                              </td>
                              <td className={tdClass}>{row.license_expiry || "Not recorded"}</td>
                              <td className={tdClass}>{row.account_status}</td>
                              <td className={tdClass}>{row.availability}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Assignment history</h2>
                {(drivers.assignment_history ?? []).length === 0 ? (
                  <p className={emptyClass}>No driver assignments for the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Driver</th>
                          <th className={thClass}>Vehicle</th>
                          <th className={thClass}>Plate</th>
                          <th className={thClass}>Booking</th>
                          <th className={thClass}>Department</th>
                          <th className={thClass}>Destination</th>
                          <th className={thClass}>Purpose</th>
                          <th className={thClass}>Departure</th>
                          <th className={thClass}>Return</th>
                          <th className={thClass}>Assigned</th>
                          <th className={thClass}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(drivers.assignment_history ?? []).map((row) => (
                          <tr key={row.vehicle_booking_id} className={trClass}>
                            <td className={tdStrongClass}>{row.driver_name}</td>
                            <td className={tdClass}>{row.vehicle}</td>
                            <td className={tdClass}>{row.plate_number || "—"}</td>
                            <td className={tdClass}>{row.vehicle_booking_id}</td>
                            <td className={tdClass}>{row.office}</td>
                            <td className={tdClass}>{row.destination}</td>
                            <td className={tdClass}>{row.purpose}</td>
                            <td className={tdClass}>{row.travel_date}</td>
                            <td className={tdClass}>{row.expected_return_date}</td>
                            <td className={tdClass}>{row.assigned_at}</td>
                            <td className={tdClass}>{row.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Workload comparison</h2>
                {(drivers.workload ?? []).length === 0 ? (
                  <p className={emptyClass}>No workload rows for the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Driver</th>
                          <th className={thClass}>Total</th>
                          <th className={thClass}>This month</th>
                          <th className={thClass}>This week</th>
                          <th className={thClass}>Driving days</th>
                          <th className={thClass}>Completed</th>
                          <th className={thClass}>Most recent</th>
                          <th className={thClass}>Average / month</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(drivers.workload ?? []).map((row) => (
                          <tr key={row.driver_id} className={trClass}>
                            <td className={tdStrongClass}>{row.driver_name}</td>
                            <td className={tdClass}>{row.total}</td>
                            <td className={tdClass}>{row.monthly}</td>
                            <td className={tdClass}>{row.weekly}</td>
                            <td className={tdClass}>{row.driving_days}</td>
                            <td className={tdClass}>Not recorded</td>
                            <td className={tdClass}>{row.recent_assignment}</td>
                            <td className={tdClass}>{row.average_per_month}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {drivers.can_view_drivers && (
                <section className={cardClass}>
                  <h2 className={cardTitleClass}>Leave records</h2>
                  {drivers.leave.filter((row) => row.status === "On Leave" || row.status === "Sick Leave").length === 0 ? (
                    <p className={emptyClass}>No drivers are currently on leave.</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                      <table className="min-w-full text-left text-sm">
                        <thead className={tableHeadClass}>
                          <tr>
                            <th className={thClass}>Driver</th>
                            <th className={thClass}>Type</th>
                            <th className={thClass}>Start</th>
                            <th className={thClass}>End</th>
                            <th className={thClass}>Days</th>
                            <th className={thClass}>Remarks</th>
                            <th className={thClass}>Filed</th>
                            <th className={thClass}>Approval</th>
                          </tr>
                        </thead>
                        <tbody>
                          {drivers.leave
                            .filter((row) => row.status === "On Leave" || row.status === "Sick Leave")
                            .map((row) => (
                              <tr key={row.driver_id} className={trClass}>
                                <td className={tdStrongClass}>{row.driver_name}</td>
                                <td className={tdClass}>{row.status}</td>
                                <td className={tdClass}>{row.status_start_date || "—"}</td>
                                <td className={tdClass}>{row.status_end_date || "—"}</td>
                                <td className={tdClass}>{row.leave_days ?? "—"}</td>
                                <td className={tdClass}>{row.status_remarks || "—"}</td>
                                <td className={tdClass}>Not recorded</td>
                                <td className={tdClass}>Not recorded</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {drivers.can_view_drivers && (
                <section className={cardClass}>
                  <h2 className={cardTitleClass}>License monitoring</h2>
                  {(drivers.license_rows ?? []).length === 0 ? (
                    <p className={emptyClass}>No license records for the selected filters.</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                      <table className="min-w-full text-left text-sm">
                        <thead className={tableHeadClass}>
                          <tr>
                            <th className={thClass}>Driver</th>
                            <th className={thClass}>Expiration</th>
                            <th className={thClass}>Days remaining</th>
                            <th className={thClass}>Category</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(drivers.license_rows ?? []).map((row) => (
                            <tr key={row.driver_id} className={trClass}>
                              <td className={tdStrongClass}>{row.driver_name}</td>
                              <td className={tdClass}>{row.license_expiry || "Not recorded"}</td>
                              <td className={tdClass}>{row.days_remaining ?? "—"}</td>
                              <td className={tdClass}>{row.category}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {!showDriver && !showUsage && (
          <>
          {/* Departments */}
          <section className={cardClass}>
            <h2 className={cardTitleClass}>Departments sorted by trips</h2>
            {offices.length === 0 ? (
              <p className={emptyClass}>No office trip totals for the selected filters.</p>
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
                      <th className={thClass}>Passengers</th>
                      <th className={thClass}>Destinations</th>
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
                        <td className={tdClass}>{row.passengers ?? 0}</td>
                        <td className={tdClass}>{row.top_destinations || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {showPeriod && operations && (
            <>
              <section className={cardClass}>
                <h2 className={cardTitleClass}>Trip destinations</h2>
                {operations.destination_rows.length === 0 ? (
                  <p className={emptyClass}>No destinations for the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Destination</th>
                          <th className={thClass}>Trips</th>
                          <th className={thClass}>Departments</th>
                          <th className={thClass}>Period</th>
                          <th className={thClass}>Passengers</th>
                          <th className={thClass}>Distance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {operations.destination_rows.map((row) => (
                          <tr key={row.destination} className={trClass}>
                            <td className={tdStrongClass}>{row.destination}</td>
                            <td className={tdClass}>{row.trips}</td>
                            <td className={tdClass}>{row.departments || "—"}</td>
                            <td className={tdClass}>{row.top_period}</td>
                            <td className={tdClass}>{row.passengers}</td>
                            <td className={tdClass}>Not recorded</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Vehicle assignments</h2>
                {operations.assignments.length === 0 ? (
                  <p className={emptyClass}>No vehicle assignments for the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Vehicle</th>
                          <th className={thClass}>Booking</th>
                          <th className={thClass}>Driver</th>
                          <th className={thClass}>Department</th>
                          <th className={thClass}>Destination</th>
                          <th className={thClass}>Departure</th>
                          <th className={thClass}>Return</th>
                          <th className={thClass}>Assigned</th>
                        </tr>
                      </thead>
                      <tbody>
                        {operations.assignments.map((row) => (
                          <tr key={row.vehicle_booking_id} className={trClass}>
                            <td className={tdStrongClass}>{row.vehicle}</td>
                            <td className={tdClass}>{row.vehicle_booking_id}</td>
                            <td className={tdClass}>{row.driver}</td>
                            <td className={tdClass}>{row.office}</td>
                            <td className={tdClass}>{row.destination}</td>
                            <td className={tdClass}>{row.departure}</td>
                            <td className={tdClass}>{row.return}</td>
                            <td className={tdClass}>{row.assigned_at}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Approval history</h2>
                {operations.approvals.length === 0 ? (
                  <p className={emptyClass}>No approval records for the selected filters.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                    <table className="min-w-full text-left text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className={thClass}>Booking</th>
                          <th className={thClass}>Stage</th>
                          <th className={thClass}>Approver</th>
                          <th className={thClass}>Decision</th>
                          <th className={thClass}>Date</th>
                          <th className={thClass}>Rejection reason</th>
                          <th className={thClass}>Days</th>
                          <th className={thClass}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {operations.approvals.map((row, index) => (
                          <tr key={`${row.vehicle_booking_id}-${index}`} className={trClass}>
                            <td className={tdClass}>{row.vehicle_booking_id}</td>
                            <td className={tdClass}>{row.stage}</td>
                            <td className={tdClass}>{row.approver}</td>
                            <td className={tdClass}>{row.decision}</td>
                            <td className={tdClass}>{row.decided_at}</td>
                            <td className={tdClass}>{row.rejection_reason || "—"}</td>
                            <td className={tdClass}>{row.processing_days ?? "—"}</td>
                            <td className={tdClass}>{row.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <h2 className={cardTitleClass}>Trip performance</h2>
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
                <p className="mt-4 text-sm text-[#5B6678]">
                  Scheduled versus actual departure and return times are not recorded.
                </p>
              </section>
            </>
          )}

          {/* Bookings */}
          <section className={cardClass}>
            <h2 className={cardTitleClass}>{tableTitle}</h2>
            {bookings.length === 0 ? (
              <p className={emptyClass}>
                No vehicle bookings match the selected filters.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
                <table className="min-w-full text-left text-sm">
                  <thead className={tableHeadClass}>
                    <tr>
                      {[
                        ["vehicle_booking_id", "ID"],
                        ["requested_by", "Requester"],
                        ["office_name", "Office"],
                        ["destination", "Destination"],
                        ["purpose", "Purpose"],
                        ["vehicle_name", "Vehicle"],
                        ["driver_name", "Driver"],
                        ["travel_date", "Departure"],
                        ["expected_return_date", "Return"],
                        ["passenger_count", "Passengers"],
                        ["status", "Status"],
                        ["approval_stage", "Stage"],
                      ].map(([column, label]) => (
                        <th key={column} className={thClass}>
                          <button
                            type="button"
                            onClick={() =>
                              setApplied((current) => ({
                                ...current,
                                sort: column,
                                direction:
                                  current.sort === column && current.direction === "asc"
                                    ? "desc"
                                    : "asc",
                                page: 1,
                              }))
                            }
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
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((row) => (
                      <tr key={row.vehicle_booking_id} className={trClass}>
                        <td className={tdClass}>{row.vehicle_booking_id}</td>
                        <td className={tdStrongClass}>{row.requested_by}</td>
                        <td className={tdClass}>{row.office ?? "—"}</td>
                        <td className={tdClass}>{row.destination}</td>
                        <td className={tdClass}>{row.purpose}</td>
                        <td className={tdClass}>{row.vehicle ?? "—"}</td>
                        <td className={tdClass}>{row.driver ?? "—"}</td>
                        <td className={tdClass}>
                          {row.travel_date} {row.departure_time}
                        </td>
                        <td className={tdClass}>
                          {row.expected_return_date} {row.expected_return_time}
                        </td>
                        <td className={tdClass}>{row.passenger_count}</td>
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
        </>
      )}
    </div>
  );
};

const RankedList = ({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: number }[];
}) => (
  <section className={cardClass}>
    <h2 className={cardTitleClass}>{title}</h2>
    {rows.length === 0 ? (
      <p className={emptyClass}>No records for the selected filters.</p>
    ) : (
      <ul className="mt-4 divide-y divide-[#E5E8EF]">
        {rows.map((row) => (
          <li
            key={row.label}
            className="flex items-center justify-between py-2.5 text-sm"
          >
            <span className="text-[#1B3A80]">{row.label}</span>
            <span className="rounded-full bg-[#E3EBFF] px-2.5 py-0.5 text-xs font-bold text-[#1B3A80]">
              {row.value}
            </span>
          </li>
        ))}
      </ul>
    )}
  </section>
);

export default VehicleReportsPage;