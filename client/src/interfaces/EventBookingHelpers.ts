import type {
  EventBookingColumns,
  EventBookingFeeLine,
  EventBookingStatus,
} from "./EventBookingColumns";
import { ApprovalStage } from "../permissions/constants";

export const EVENT_APPROVAL_PIPELINE = [
  ApprovalStage.OFFICE_HEAD,
  ApprovalStage.EVENT_ADMIN,
  ApprovalStage.EVENT_APPROVAL,
  ApprovalStage.VP_FINANCE,
  ApprovalStage.SUPER_ADMIN,
] as const;

export const EVENT_STAGE_LABELS: Record<string, string> = {
  [ApprovalStage.OFFICE_HEAD]: "Pending Office Head / Dean / Advisers",
  [ApprovalStage.EVENT_ADMIN]: "Pending Event Admin",
  [ApprovalStage.EVENT_APPROVAL]: "Pending Budget Approvals",
  [ApprovalStage.VP_FINANCE]: "Pending Financial Approval",
  [ApprovalStage.SUPER_ADMIN]: "Pending Super Admin Approval",
};

export const EVENT_STAGE_NAMES: Record<string, string> = {
  [ApprovalStage.OFFICE_HEAD]: "Office Head / Dean / Advisers",
  [ApprovalStage.EVENT_ADMIN]: "Event Admin",
  [ApprovalStage.EVENT_APPROVAL]: "Budget Approvals",
  [ApprovalStage.VP_FINANCE]: "Financial Approval",
  [ApprovalStage.SUPER_ADMIN]: "Super Admin",
};

export const getApprovalStageLabel = (stage: string | null | undefined): string =>
  EVENT_STAGE_LABELS[stage ?? ""] ?? (stage ? stage.replace(/_/g, " ") : "N/A");

export const getApprovalStageName = (stage: string | null | undefined): string =>
  EVENT_STAGE_NAMES[stage ?? ""] ?? (stage ? stage.replace(/_/g, " ") : "N/A");

export const formatApprovalTime = (value?: string | null): string => {
  if (!value) return "Time not recorded";
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export const getLifecycleLabel = (booking: EventBookingColumns): string => {
  if (booking.status === "pending") {
    if (booking.approval_stage === ApprovalStage.EVENT_APPROVAL) {
      return financialVerificationLabel(booking.approvals);
    }

    return getApprovalStageLabel(booking.approval_stage);
  }

  return getStatusLabel(booking.status);
};

export const financialVerificationLabel = (
  approvals: EventBookingColumns["approvals"],
): string => {
  const rows = (approvals ?? []).filter(
    (row) => row.approval_stage === ApprovalStage.EVENT_APPROVAL,
  );

  if (!rows.some((row) => row.decision_slot)) {
    return "Pending Budget Approvals";
  }

  const businessManager = rows.find(
    (row) => row.decision_slot === "business_manager",
  );

  if (businessManager?.action !== "approved") {
    return "Pending Business Manager";
  }

  return "Pending VP-Finance";
};

export const isFinancialTurn = (
  roleSlug: string | null | undefined,
  booking: {
    approval_stage: string;
    approvals?: {
      approval_stage: string;
      decision_slot?: string | null;
      action: string;
    }[];
  },
): boolean => {
  if (booking.approval_stage !== ApprovalStage.EVENT_APPROVAL) {
    return true;
  }

  const rows = (booking.approvals ?? []).filter(
    (row) => row.approval_stage === ApprovalStage.EVENT_APPROVAL,
  );

  if (!rows.some((row) => row.decision_slot)) {
    return true;
  }

  const businessManagerApproved = rows.some(
    (row) =>
      row.decision_slot === "business_manager" && row.action === "approved",
  );
  const vpDecided = rows.some((row) => row.decision_slot === "vp_finance");

  if (roleSlug === "business-manager") {
    return !rows.some((row) => row.decision_slot === "business_manager");
  }

  if (roleSlug === "vp-finance") {
    return businessManagerApproved && !vpDecided;
  }

  return false;
};

export const isRequesterEditable = (booking: EventBookingColumns): boolean => {
  const deanDecided = (booking.approvals ?? []).some(
    (row) =>
      row.approval_stage === ApprovalStage.OFFICE_HEAD &&
      (row.action === "approved" || row.action === "rejected"),
  );

  return (
    !deanDecided &&
    booking.approval_stage === ApprovalStage.OFFICE_HEAD &&
    (booking.status === "pending" || booking.status === "returned")
  );
};

// Today as YYYY-MM-DD in the user's local time
export const getToday = (): string => new Date().toLocaleDateString("en-CA");

export const formatDate = (date: string): string => {
  if (!date) return "N/A";

  const parsedDate = new Date(`${date.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) return date;

  return parsedDate.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

// 24-hour "HH:MM:SS" -> "8:00 AM"
export const formatTime = (time: string): string => {
  if (!time) return "N/A";

  const [hours, minutes] = time.split(":");
  const parsedHours = Number(hours);

  if (
    Number.isNaN(parsedHours) ||
    !minutes ||
    parsedHours < 0 ||
    parsedHours > 23
  ) {
    return time;
  }

  const period = parsedHours >= 12 ? "PM" : "AM";
  const formattedHours = parsedHours % 12 || 12;

  return `${formattedHours}:${minutes.slice(0, 2)} ${period}`;
};

// "08:00:00" -> "08:00" (for <input type="time">)
export const toTimeInput = (time: string | null | undefined): string =>
  time?.slice(0, 5) ?? "";

export const formatDateRange = (dateStart: string, dateEnd: string): string => {
  if (dateStart === dateEnd) return formatDate(dateStart);

  return `${formatDate(dateStart)} - ${formatDate(dateEnd)}`;
};

export const calculateDays = (dateStart: string, dateEnd: string): number => {
  if (!dateStart || !dateEnd) return 0;

  const start = new Date(`${dateStart}T00:00:00`);
  const end = new Date(`${dateEnd}T00:00:00`);

  const difference = end.getTime() - start.getTime();

  return Math.floor(difference / (1000 * 60 * 60 * 24)) + 1;
};

// ============================================================
// STATUS
// ============================================================

export const getStatusStyle = (status: EventBookingStatus): string => {
  switch (status) {
    case "approved":
      return "bg-green-100 text-green-700 dark:bg-green-900/80 dark:text-green-300";

    case "rejected":
      return "bg-red-100 text-red-700 dark:bg-red-900/80 dark:text-red-300";

    case "cancelled":
      return "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300";

    case "returned":
      return "bg-orange-100 text-orange-700 dark:bg-orange-900/80 dark:text-orange-300";

    default:
      return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/80 dark:text-yellow-300";
  }
};

export const getStatusLabel = (status: EventBookingStatus): string => {
  switch (status) {
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "cancelled":
      return "Cancelled";
    case "returned":
      return "Returned";
    default:
      return "Pending";
  }
};

// ============================================================
// API ERRORS
// ============================================================

export interface ScheduleConflict {
  type?: string;
  id?: number | null;
  purpose?: string | null;
  status?: string;
  date_start?: string;
  date_end?: string;
  time_start?: string;
  time_end?: string;
  travel_date?: string;
  expected_return_date?: string;
  departure_time?: string;
  expected_return_time?: string;
  requested_by?: string | null;
  visible?: boolean;
}

export interface ParsedApiError {
  status?: number;
  message: string;
  fieldErrors: Record<string, string>;
  conflicts: ScheduleConflict[];
}

export const parseApiError = (
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): ParsedApiError => {
  const err = error as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        errors?: Record<string, string[] | string>;
        conflicts?: ScheduleConflict[];
      };
    };
  };

  const fieldErrors: Record<string, string> = {};

  Object.entries(err.response?.data?.errors ?? {}).forEach(([key, value]) => {
    fieldErrors[key] = Array.isArray(value) ? String(value[0]) : String(value);
  });

  return {
    status: err.response?.status,
    message: err.response?.data?.message ?? fallback,
    fieldErrors,
    conflicts: Array.isArray(err.response?.data?.conflicts)
      ? err.response.data.conflicts
      : [],
  };
};

export const RENTAL_FEE_EXPLAINER =
  "Rental is the venue rate multiplied by the hours you use from 8:00 AM to 5:00 PM, Monday to Friday. Hours before 8:00 AM, from 5:00 PM onward, and all of Saturday and Sunday are added as overtime.";

export const formatPeso = (value: string | number | null | undefined): string => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Not recorded";
  return `₱${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const quantityText = (quantity: string, unit: string): string => {
  const amount = Number(quantity);
  const shown = Number.isFinite(amount)
    ? amount.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : quantity;

  if (unit === "hour") return `${shown} ${amount === 1 ? "hour" : "hours"}`;
  if (unit === "day") return `${shown} ${amount === 1 ? "day" : "days"}`;
  if (unit === "booking") return shown;
  return `${shown} ${unit}`;
};

export const describeFeeLine = (line: EventBookingFeeLine): string => {
  const name =
    line.line_type === "venue"
      ? "Rental"
      : line.line_type === "overtime"
        ? "Overtime"
        : line.label;
  const when = line.schedule_date ? ` on ${line.schedule_date.slice(0, 10)}` : "";

  return `${name}${when}: ${formatPeso(line.unit_amount)} × ${quantityText(line.quantity, line.unit)} = ${formatPeso(line.line_amount)}`;
};
