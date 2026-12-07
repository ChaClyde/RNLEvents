import AxiosInstance from "./AxiosInstance";
import type { DashboardChart } from "./DashboardService";

export interface VehicleReportFilters {
  start_date?: string;
  end_date?: string;
  status?: string;
  office_id?: number | "";
  vehicle_id?: number | "";
  driver_id?: number | "";
  destination?: string;
  search?: string;
  list?: "upcoming" | "past" | "";
  approval_stage?: string;
  driver_status?: string;
  leave_status?: string;
  license_status?: string;
  license_window?: 30 | 60 | 90 | "";
  vehicle_type?: string;
  vehicle_status?: string;
  utilization_class?: string;
  page?: number;
  per_page?: number;
  sort?: string;
  direction?: "asc" | "desc";
  report?: "daily" | "weekly" | "monthly" | "yearly" | "6m" | "12m" | "driver" | "usage" | "";
  document?:
    | "summary"
    | "history"
    | "department"
    | "destination"
    | "assignment"
    | "approval"
    | "performance"
    | "driver_summary"
    | "driver_information"
    | "driver_assignment"
    | "driver_workload"
    | "driver_leave"
    | "driver_license"
    | "driver_availability"
    | "usage_summary"
    | "usage_utilization"
    | "usage_most"
    | "usage_least"
    | "usage_availability"
    | "usage_department"
    | "usage_demand"
    | "usage_history"
    | "";
}

export interface VehicleReportCard {
  key: string;
  label: string;
  value: number;
}

export interface VehicleReportOfficeRow {
  office_id: number | null;
  office_name: string;
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  cancelled: number;
  passengers?: number;
  top_destinations?: string;
}

export interface VehicleDestinationRow {
  destination: string;
  trips: number;
  departments: string;
  top_period: string;
  passengers: number;
  distance: number | null;
}

export interface VehicleAssignmentRow {
  vehicle_booking_id: number;
  vehicle: string;
  driver: string;
  office: string;
  destination: string;
  departure: string;
  return: string;
  assigned_at: string;
  status: string;
}

export interface VehicleApprovalRow {
  vehicle_booking_id: number;
  purpose: string;
  stage: string;
  approver: string;
  decision: string;
  decided_at: string;
  rejection_reason: string;
  processing_days: number | null;
  status: string;
}

export interface VehicleOperations {
  monthly: DashboardChart;
  status: DashboardChart;
  departments: DashboardChart;
  destinations: DashboardChart;
  vehicles: DashboardChart;
  distance_recorded: boolean;
  destination_rows: VehicleDestinationRow[];
  assignments: VehicleAssignmentRow[];
  approvals: VehicleApprovalRow[];
  performance: {
    completion_recorded: boolean;
    completed_trips: number;
    scheduled_trips: number;
    distance_recorded: boolean;
    total_distance: number | null;
    average_distance: number | null;
    actual_times_recorded: boolean;
    destinations: VehicleDestinationRow[];
    assignments: { label: string; value: number }[];
  };
}

export interface VehicleReportBookingRow {
  vehicle_booking_id: number;
  requested_by: string;
  office: string | null;
  destination: string;
  purpose: string;
  vehicle: string | null;
  plate_number: string | null;
  driver: string | null;
  travel_date: string | null;
  departure_time: string | null;
  expected_return_date: string | null;
  expected_return_time: string | null;
  passenger_count: number;
  status: string;
  approval_stage: string;
}

export interface VehicleReportSummary {
  cards: VehicleReportCard[];
  limited: boolean;
  options: {
    can_filter_offices: boolean;
    can_filter_vehicles: boolean;
    can_filter_drivers: boolean;
    locked_office_id: number | null;
    offices: { office_id: number; office_code: string; office_name: string }[];
    vehicles: {
      vehicle_id: number;
      vehicle_name: string;
      plate_number: string;
      status: string;
    }[];
    vehicle_types?: string[];
    drivers: {
      driver_id: number;
      driver_name: string;
      driver_status: string;
    }[];
  };
}

export interface VehicleReportTrends {
  daily: DashboardChart;
  weekly: DashboardChart;
  monthly: DashboardChart;
  yearly: DashboardChart;
  status_distribution: DashboardChart;
}

export interface VehicleReportUtilization {
  can_view_fleet: boolean;
  fleet: {
    available: number;
    unavailable: number;
    maintenance: number;
    total: number;
  };
  most_frequent: { label: string; value: number }[];
  least_utilized: { label: string; value: number }[];
  trips_per_vehicle: { label: string; value: number }[];
  frequency: DashboardChart;
  distribution: DashboardChart;
  usage?: VehicleUsageReport | null;
}

export interface VehicleUsageRow {
  vehicle_id: number;
  vehicle_name: string;
  plate_number: string | null;
  vehicle_type: string;
  assignments: number;
  approved: number;
  scheduled_days: number;
  scheduled_hours: number | null;
  eligible_days: number | null;
  utilization_rate: number | null;
  classification: string;
  availability: string;
  recent_assignment: string;
  last_assignment: string;
  days_without_assignment: number | null;
  maintenance: string;
  upcoming: number;
  open_days: number | null;
}

export interface VehicleUsageReport {
  measurement: "days";
  window_ready: boolean;
  cards: VehicleReportCard[];
  vehicles: VehicleUsageRow[];
  most_used: VehicleUsageRow[];
  least_used: VehicleUsageRow[];
  history: {
    vehicle_booking_id: number;
    vehicle: string;
    requested_by: string;
    driver: string;
    destination: string;
    travel_date: string | null;
    expected_return_date: string | null;
    status: string;
    scheduled_hours: number | null;
  }[];
  departments: {
    office_name: string;
    requests: number;
    approved: number;
    assignments: number;
    vehicles: string;
    destinations: string;
    monthly: string;
  }[];
  demand: {
    weekdays: { label: string; value: number }[];
    months: { label: string; value: number }[];
    departures: { label: string; value: number }[];
    returns: { label: string; value: number }[];
    overlapping_requests: number;
    overlap_days: number;
  };
  monthly: DashboardChart;
  availability: DashboardChart | null;
  departments_chart: DashboardChart;
}

export interface DriverProfileRow {
  driver_id: number;
  driver_name: string;
  contact_number?: string | null;
  email?: string | null;
  license_expiry: string | null;
  account_status: string;
  availability: string;
  driver_status: string;
}

export interface DriverAssignmentHistoryRow {
  vehicle_booking_id: number;
  driver_id: number | null;
  driver_name: string;
  vehicle: string;
  plate_number: string | null;
  office: string;
  destination: string;
  purpose: string;
  travel_date: string | null;
  expected_return_date: string | null;
  assigned_at: string;
  status: string;
}

export interface DriverWorkloadRow {
  driver_id: number;
  driver_name: string;
  total: number;
  monthly: number;
  weekly: number;
  driving_days: number;
  completed_trips: number | null;
  recent_assignment: string;
  average_per_month: number;
}

export interface DriverLicenseRow {
  driver_id: number;
  driver_name: string;
  license_expiry: string | null;
  days_remaining: number | null;
  category: string;
  expired: boolean;
}

export interface VehicleReportDrivers {
  can_view_drivers: boolean;
  license_number_recorded?: boolean;
  leave_history_recorded?: boolean;
  completion_recorded?: boolean;
  license_window?: number;
  cards: VehicleReportCard[];
  inventory: {
    total: number;
    available: number;
    on_leave: number;
    unavailable: number;
  };
  assignments: { label: string; value: number }[];
  utilization: DashboardChart;
  monthly?: DashboardChart | null;
  availability?: DashboardChart | null;
  license_chart?: DashboardChart | null;
  leave_chart?: DashboardChart | null;
  departments?: DashboardChart | null;
  profiles?: DriverProfileRow[];
  assignment_history?: DriverAssignmentHistoryRow[];
  workload?: DriverWorkloadRow[];
  license_rows?: DriverLicenseRow[];
  leave: {
    driver_id: number;
    driver_name: string;
    status: string;
    status_remarks: string | null;
    status_start_date: string | null;
    status_end_date: string | null;
    leave_days?: number | null;
  }[];
  licenses: {
    driver_id: number;
    driver_name: string;
    license_expiry: string | null;
    expired: boolean;
  }[];
}

const paramsOf = (filters: VehicleReportFilters) => {
  const params: Record<string, string | number> = {};

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== null) {
      params[key] = value;
    }
  });

  return params;
};

const VehicleReportService = {
  summary: (filters: VehicleReportFilters) =>
    AxiosInstance.get<{ message: string; data: VehicleReportSummary }>(
      "/reports/vehicles/summary",
      { params: paramsOf(filters) },
    ),
  trends: (filters: VehicleReportFilters) =>
    AxiosInstance.get<{ message: string; data: VehicleReportTrends }>(
      "/reports/vehicles/trends",
      { params: paramsOf(filters) },
    ),
  utilization: (filters: VehicleReportFilters) =>
    AxiosInstance.get<{ message: string; data: VehicleReportUtilization }>(
      "/reports/vehicles/utilization",
      { params: paramsOf(filters) },
    ),
  drivers: (filters: VehicleReportFilters) =>
    AxiosInstance.get<{ message: string; data: VehicleReportDrivers }>(
      "/reports/vehicles/drivers",
      { params: paramsOf(filters) },
    ),
  offices: (filters: VehicleReportFilters) =>
    AxiosInstance.get<{ message: string; data: VehicleReportOfficeRow[] }>(
      "/reports/vehicles/offices",
      { params: paramsOf(filters) },
    ),
  operations: (filters: VehicleReportFilters) =>
    AxiosInstance.get<{ message: string; data: VehicleOperations }>(
      "/reports/vehicles/operations",
      { params: paramsOf(filters) },
    ),
  bookings: (filters: VehicleReportFilters) =>
    AxiosInstance.get<{
      message: string;
      data: VehicleReportBookingRow[];
      meta: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
      };
    }>("/reports/vehicles/bookings", { params: paramsOf(filters) }),
  exportPdf: (filters: VehicleReportFilters) =>
    AxiosInstance.get<Blob>("/reports/vehicles/export/pdf", {
      params: paramsOf(filters),
      responseType: "blob",
    }),
  exportExcel: (filters: VehicleReportFilters) =>
    AxiosInstance.get<Blob>("/reports/vehicles/export/excel", {
      params: paramsOf(filters),
      responseType: "blob",
    }),
};

export default VehicleReportService;
