import type {
  VehicleApprovalStage,
  VehicleBooking,
  VehicleBookingFormData,
  VehicleBookingStatus,
} from "./VehicleBookingColumns";
import {
  HISTORY_END,
  HISTORY_START,
  bookingDateError,
  firstClosedDay,
  isAllowedBookingDate,
  DEFAULT_BOOKING_LIMITS,
  type BookingLimits,
} from "./EventBookingSchedule";

// One message per field, e.g. { vehicle_id: "This vehicle is already booked..." }
export type VehicleBookingFieldErrors = Record<string, string | undefined>;

// ============================================================
// API ERRORS
// ============================================================

export interface ParsedApiError {
  status?: number;
  message: string;
  fieldErrors: VehicleBookingFieldErrors;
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
      };
    };
  };

  const fieldErrors: VehicleBookingFieldErrors = {};

  Object.entries(err.response?.data?.errors ?? {}).forEach(([key, value]) => {
    fieldErrors[key] = Array.isArray(value) ? value[0] : String(value);
  });

  return {
    status: err.response?.status,
    message: err.response?.data?.message ?? fallback,
    fieldErrors,
  };
};

export const getApiValidationErrors = (error: unknown) =>
  parseApiError(error).fieldErrors;

export const getApiErrorMessage = (error: unknown) =>
  parseApiError(error).message;

// The first field error if there is one, otherwise the general message
export const getVehicleBookingErrorMessage = (error: unknown): string => {
  const { message, fieldErrors } = parseApiError(error);

  return Object.values(fieldErrors).find(Boolean) ?? message;
};

// ============================================================
// DATES AND TIMES
// ============================================================

const pad = (value: number) => String(value).padStart(2, "0");

const parseDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);

  return new Date(year, month - 1, day);
};

export const getToday = (): string => {
  const now = new Date();

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

// "Nov 20, 2026"
export const formatDate = (value?: string | null): string => {
  if (!value) return "—";

  const parsed = parseDate(value);

  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const formatDateRange = (start: string, end: string): string =>
  start === end
    ? formatDate(start)
    : `${formatDate(start)} – ${formatDate(end)}`;

// "13:00:00" -> "13:00" (value for <input type="time">)
export const toTimeInput = (value?: string | null): string =>
  value ? value.slice(0, 5) : "";

// "13:00" or "13:00:00" -> "1:00 PM"
export const formatTime = (value?: string | null): string => {
  const time = toTimeInput(value);

  if (!time) return "—";

  const [hour, minute] = time.split(":").map(Number);

  return `${hour % 12 === 0 ? 12 : hour % 12}:${pad(minute)} ${
    hour >= 12 ? "PM" : "AM"
  }`;
};

export const formatVehicleBookingDate = formatDate;
export const formatVehicleBookingTime = formatTime;

// ============================================================
// STATUS AND STAGE LABELS
// ============================================================

const STATUS_LABELS: Record<VehicleBookingStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  returned: "Returned",
};

const STATUS_STYLES: Record<VehicleBookingStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
  cancelled: "bg-gray-100 text-gray-600",
  returned: "bg-orange-100 text-orange-700",
};

const STAGE_LABELS: Record<VehicleApprovalStage, string> = {
  office_head: "Unit Head",
  vehicle_admin: "Vehicle Admin",
  vehicle_approval: "Budget Approvals",
  oic_budget: "OIC, Accounting/Budgeting Office",
  super_admin: "Super Admin",
};

export const getVehicleStatusLabel = (status: string): string =>
  STATUS_LABELS[status as VehicleBookingStatus] ?? status;

export const getVehicleStatusStyle = (status: string): string =>
  STATUS_STYLES[status as VehicleBookingStatus] ?? "bg-gray-100 text-gray-600";

export const getVehicleStageLabel = (stage?: string | null): string =>
  stage ? (STAGE_LABELS[stage as VehicleApprovalStage] ?? stage) : "—";

// ============================================================
// BOOKING RULES (mirror the backend)
// ============================================================

// Vehicle and driver can only be assigned at these stages
export const isAssignmentStage = (
  stage?: string | null,
  emergency = false,
): boolean =>
  emergency
    ? stage === "vehicle_approval" || stage === "super_admin"
    : stage === "vehicle_admin" || stage === "super_admin";

export const hasVehicleAssignment = (
  booking: Pick<VehicleBooking, "vehicle_id" | "driver_id">,
): boolean => Boolean(booking.vehicle_id && booking.driver_id);

// The requester can edit until the first approval decision
export const isRequesterEditable = (booking: VehicleBooking): boolean =>
  booking.status === "returned" ||
  (booking.status === "pending" &&
    booking.approval_stage ===
      (booking.emergency_bypass ? "vehicle_approval" : "office_head") &&
    (booking.approvals?.length ?? 0) === 0);

export const canEditVehicleBooking = isRequesterEditable;

export const canAssignVehicle = (booking: VehicleBooking): boolean =>
  booking.status === "pending" &&
  isAssignmentStage(booking.approval_stage, Boolean(booking.emergency_bypass));

// At the assignment stages both a vehicle and a driver are needed to approve
export const canApproveVehicleBooking = (booking: VehicleBooking): boolean =>
  booking.status === "pending" &&
  (!isAssignmentStage(booking.approval_stage, Boolean(booking.emergency_bypass)) ||
    hasVehicleAssignment(booking));

// ============================================================
// FORM
// ============================================================

export const initialVehicleBookingForm: VehicleBookingFormData = {
  requested_by: "",
  email: "",
  tel_number: "",
  office_id: undefined,

  destination: "",
  specific_destination: false,
  destination_address: "",
  purpose: "",
  remarks: "",

  travel_date: "",
  departure_time: "",
  expected_return_date: "",
  expected_return_time: "",

  passenger_count: 1,
  passenger_details: "",

  vehicle_id: null,
  driver_id: null,
};

export const mapBookingToForm = (
  booking: VehicleBooking,
): VehicleBookingFormData => ({
  requested_by: booking.requested_by ?? "",
  email: booking.email ?? "",
  tel_number: booking.tel_number ?? "",
  office_id: booking.office_id ?? undefined,

  destination: booking.destination ?? "",
  specific_destination:
    booking.charge_area === "custom" ||
    !vehicleDestinations.some((row) => row.name === (booking.destination ?? "")),
  destination_address: booking.destination_address ?? "",
  purpose: booking.purpose ?? "",
  remarks: booking.remarks ?? "",

  travel_date: booking.travel_date.slice(0, 10),
  departure_time: toTimeInput(booking.departure_time),
  expected_return_date: booking.expected_return_date.slice(0, 10),
  expected_return_time: toTimeInput(booking.expected_return_time),

  passenger_count: booking.passenger_count ?? 1,
  passenger_details: booking.passenger_details ?? "",

  vehicle_id: booking.vehicle_id ?? null,
  driver_id: booking.driver_id ?? null,
});

export const isValidEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const isValidReturnDateTime = (
  departureDate: string,
  departureTime: string,
  returnDate: string,
  returnTime: string,
): boolean => {
  const departure = new Date(`${departureDate}T${departureTime}`).getTime();
  const returning = new Date(`${returnDate}T${returnTime}`).getTime();

  return (
    Number.isFinite(departure) &&
    Number.isFinite(returning) &&
    returning > departure
  );
};

export const isValidPassengerCount = (count: number): boolean =>
  Number.isInteger(count) && count >= 1 && count <= 200;

export const validateVehicleBookingForm = (
  form: VehicleBookingFormData,
  historyBypass = false,
  limits: BookingLimits = DEFAULT_BOOKING_LIMITS,
): VehicleBookingFieldErrors => {
  const errors: VehicleBookingFieldErrors = {};
  const today = getToday();

  if (!form.requested_by.trim()) {
    errors.requested_by = "Requester name is required.";
  }

  if (!form.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(form.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }

  if (!form.tel_number.trim()) {
    errors.tel_number = "Contact number is required.";
  }

  if (!form.destination.trim()) {
    errors.destination = form.specific_destination
      ? "Enter the specific destination."
      : "Destination is required.";
  }

  if ((form.destination_address ?? "").trim().length > 255) {
    errors.destination_address = "Address must be 255 characters or fewer.";
  }

  if (!form.purpose.trim()) {
    errors.purpose = "Purpose of travel is required.";
  }

  if (!form.travel_date) {
    errors.travel_date = "Travel date is required.";
  } else if (!isAllowedBookingDate(form.travel_date, today, historyBypass, limits)) {
    errors.travel_date = bookingDateError(form.travel_date, today, limits);
  }

  if (!form.departure_time) {
    errors.departure_time = "Departure time is required.";
  }

  if (!form.expected_return_date) {
    errors.expected_return_date = "Return date is required.";
  } else if (form.travel_date && form.expected_return_date < form.travel_date) {
    errors.expected_return_date =
      "Return date cannot be before the travel date.";
  } else if (
    !isAllowedBookingDate(form.expected_return_date, today, historyBypass, limits)
  ) {
    errors.expected_return_date = bookingDateError(
      form.expected_return_date,
      today,
      limits,
    );
  } else if (form.travel_date && !errors.travel_date) {
    const blocked = firstClosedDay(
      form.travel_date,
      form.expected_return_date,
      today,
      historyBypass,
      limits,
    );
    if (blocked) {
      errors.expected_return_date = bookingDateError(blocked, today, limits);
    }
  }

  if (!form.expected_return_time) {
    errors.expected_return_time = "Return time is required.";
  }

  if (
    !errors.travel_date &&
    !errors.departure_time &&
    !errors.expected_return_date &&
    !errors.expected_return_time
  ) {
    const departure = new Date(
      `${form.travel_date}T${form.departure_time}`,
    ).getTime();

    const travelDay = form.travel_date.slice(0, 10);
    const recordingHistory =
      historyBypass && travelDay >= HISTORY_START && travelDay <= HISTORY_END;

    if (!recordingHistory && departure < Date.now()) {
      errors.departure_time =
        "The departure date and time cannot be in the past.";
    } else if (
      !isValidReturnDateTime(
        form.travel_date,
        form.departure_time,
        form.expected_return_date,
        form.expected_return_time,
      )
    ) {
      errors.expected_return_time =
        "The return date and time must be after departure.";
    }
  }

  if (!isValidPassengerCount(Number(form.passenger_count))) {
    errors.passenger_count = "Passengers must be between 1 and 200.";
  }

  // The backend needs both or neither
  if (form.vehicle_id && !form.driver_id) {
    errors.driver_id = "Select a driver together with the vehicle.";
  } else if (form.driver_id && !form.vehicle_id) {
    errors.vehicle_id = "Select a vehicle together with the driver.";
  }

  return errors;
};

export type VehicleDestination = {
  name: string;
  withinCapiz: boolean;
  basis: "per_person" | "whole_day" | "fuel_only";
  fare: number | null;
};

const perPerson = (
  name: string,
  withinCapiz: boolean,
  fare: number,
): VehicleDestination => ({ name, withinCapiz, basis: "per_person", fare });

export const vehicleDestinations: VehicleDestination[] = [
  perPerson("Caticlan", false, 240),
  perPerson("Altavas", false, 80),
  perPerson("Banga", false, 130),
  perPerson("Batan", false, 110),
  perPerson("Kalibo", false, 170),
  perPerson("San Jose", false, 280),
  perPerson("Lawaan", false, 260),
  perPerson("Bailan", true, 60),
  perPerson("Cuartero", true, 70),
  perPerson("Dao", true, 65),
  perPerson("Dumalag", true, 70),
  perPerson("Dumarao", true, 85),
  perPerson("Ivisan", true, 35),
  perPerson("Jamindan", true, 100),
  perPerson("Pres. Roxas (Lutod-lutod)", true, 70),
  perPerson("Maayon", true, 70),
  perPerson("Mambusao", true, 80),
  perPerson("Panay", true, 40),
  perPerson("Panitan", true, 30),
  perPerson("Pilar", true, 80),
  perPerson("Pontevedra", true, 55),
  perPerson("Sapi-an", true, 70),
  perPerson("Sigma", true, 60),
  perPerson("Tapaz", true, 100),
  perPerson("Timpas, Panitan", true, 50),
  perPerson("Balasan", false, 90),
  perPerson("Barotac Viejo (Camp HG)", false, 200),
  perPerson("Batad", false, 140),
  perPerson("Bingawan", false, 100),
  perPerson("Dumangas", false, 130),
  perPerson("Dumaguete", false, 350),
  perPerson("Bacolod", false, 300),
  perPerson("Kabankalan", false, 400),
  perPerson("Estancia", false, 100),
  perPerson("Iloilo City", false, 250),
  perPerson("Leon / Oton", false, 200),
  perPerson("Passi", false, 125),
  perPerson("Pototan", false, 130),
  perPerson("San Dionisio", false, 140),
  perPerson("Carles", false, 100),
  perPerson("San Enrique", false, 110),
  { name: "Roxas City and around", withinCapiz: true, basis: "whole_day", fare: null },
  { name: "Vigil Service", withinCapiz: true, basis: "fuel_only", fare: null },
];

export const vehicleMealQuote = (
  destination: string,
  travelDate: string,
  returnDate: string,
) => {
  const row = vehicleDestinations.find((item) => item.name === destination);
  if (!row || !travelDate || !returnDate || returnDate < travelDate) return null;

  const start = new Date(`${travelDate}T00:00:00`);
  const end = new Date(`${returnDate}T00:00:00`);
  const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  const mealRate = row.withinCapiz ? 200 : 300;

  return {
    area: row.withinCapiz ? "within_capiz" : "outside_capiz",
    mealRate,
    mealCount: days,
    driverMealAmount: mealRate * days,
    basis: row.basis,
    fare: row.fare,
  };
};

export const vehicleChargeDetail = (id: string): string => {
  switch (id) {
    case "passenger_fare":
      return "Passenger fare from the October 1, 2025 computation sheet. It is charged once for each passenger.";
    case "fuel":
      return "Default fuel is ₱400 for the whole vehicle on each travel day. This applies to every destination, inside and outside Roxas City. Vehicle Admin and Admin Approvals can change it. Later steps cannot.";
    case "wear_tear":
      return "Default wear and tear is ₱300 for the whole vehicle on each travel day. This applies to every destination, inside and outside Roxas City. Vehicle Admin and Admin Approvals can change it. Later steps cannot.";
    case "fuel_open":
      return "Default fuel is ₱400 for the whole vehicle on each travel day. Vehicle Admin and Admin Approvals can change it.";
    case "wear_open":
      return "Default wear and tear is ₱300 for the whole vehicle on each travel day. Vehicle Admin and Admin Approvals can change it.";
    case "fuel_only":
      return "Vigil service is marked Fuel Only on the sheet. No peso amount is printed, so this line starts at zero until Vehicle Admin or Admin Approvals enters the fuel cost.";
    case "driver_meal":
      return "Driver's meal allowance, paid directly to the driver. Within Capiz is ₱200 per meal. Outside Capiz is ₱300 per meal. One meal is counted for each day from the travel date through the return date.";
    default:
      return "Additional charge added by Vehicle Admin or Admin Approvals. This amount is not printed on the October 1, 2025 fare sheet.";
  }
};

export type VehicleChargeLine = {
  id: string;
  label: string;
  detail: string;
  quantity: number;
  unit_amount: number;
  removable: boolean;
  basis?: "per_person" | "full_seats";
  seats?: number | null;
  meal_rate?: number;
  day_count?: number;
  meal_breakdown?: { name: string; days: number }[];
  added_by_name?: string | null;
  added_at?: string | null;
  default_unit_amount?: number;
  edited_by_name?: string | null;
  edited_at?: string | null;
  previous_unit_amount?: number | null;
};

const money = (amount: number) =>
  `₱${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const destinationChargeLabel = (row: VehicleDestination): string => {
  if (!row.withinCapiz) return "₱7,000.00 for every seat";
  if (row.basis === "per_person" && row.fare != null) {
    return `${money(row.fare)} per person`;
  }
  return "No printed rate";
};

export const driverMealPlan = (
  travelDate: string,
  returnDate: string,
  departureTime: string,
  returnTime: string,
) => {
  if (!travelDate || !returnDate || !departureTime || !returnTime || returnDate < travelDate) {
    return null;
  }

  const start = new Date(`${travelDate}T${departureTime}`);
  const end = new Date(`${returnDate}T${returnTime}`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;

  const counts = [
    { name: "Breakfast", time: "07:00", days: 0 },
    { name: "Lunch", time: "12:00", days: 0 },
    { name: "Dinner", time: "18:00", days: 0 },
  ];
  const cursor = new Date(`${travelDate}T00:00:00`);
  const last = new Date(`${returnDate}T00:00:00`);

  while (cursor <= last) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, "0");
    const day = String(cursor.getDate()).padStart(2, "0");
    counts.forEach((meal) => {
      const moment = new Date(`${year}-${month}-${day}T${meal.time}:00`);
      if (moment >= start && moment <= end) meal.days += 1;
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  return counts.filter((meal) => meal.days > 0);
};

export const describeChargeLine = (line: {
  id: string;
  label: string;
  quantity: number;
  unit_amount: number;
  removable?: boolean;
  meal_rate?: number;
  meal_breakdown?: { name: string; days: number }[];
  added_by_name?: string | null;
  added_at?: string | null;
  default_unit_amount?: number;
  edited_by_name?: string | null;
  edited_at?: string | null;
  previous_unit_amount?: number | null;
  previous_amount?: number | null;
  basis?: "per_person" | "full_seats" | null;
  seats?: number | null;
}): string[] => {
  const quantity = Number(line.quantity) || 0;
  const unit = Number(line.unit_amount) || 0;
  const total = quantity * unit;
  const countLabel = Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(2);
  const withEdit = (rows: string[]) => {
    if (!line.edited_by_name) return rows;
    const when = line.edited_at
      ? new Date(line.edited_at).toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : "time not recorded";
    const previous =
      line.previous_amount != null
        ? ` Previous amount: ${money(Number(line.previous_amount))}.`
        : line.previous_unit_amount != null
          ? ` Previous price: ${money(Number(line.previous_unit_amount))}.`
          : "";
    return [...rows, `Edited by ${line.edited_by_name} on ${when}.${previous}`];
  };

  if (line.id === "vehicle_charge" || line.id === "passenger_fare") {
    const fullSeats =
      line.basis === "full_seats" ||
      (line.id === "vehicle_charge" &&
        line.basis !== "per_person" &&
        Math.abs(unit - 7000) < 0.01 &&
        Math.abs(quantity - 1) < 0.01);

    if (fullSeats) {
      const seats = line.seats;
      return withEdit([
        "Outside Roxas is charged for every seat, whether or not they are all used.",
        seats
          ? `This vehicle has ${seats} seats.`
          : "A Hi-Ace has 14 seats and a Commuter has 12 seats.",
        `Total: ${money(total)}`,
      ]);
    }

    return withEdit([
      `Charge per person: ${money(unit)}`,
      `Number of passengers: ${countLabel}`,
      `Total: ${money(total)}`,
    ]);
  }

  if (line.id === "overnight") {
    const nights = Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(2);
    return withEdit([
      `Overnight: ${money(unit)} per night`,
      `Nights: ${nights}`,
      `Total: ${money(total)}`,
    ]);
  }

  if (line.id === "fuel" || line.id === "wear_tear") {
    const name = line.id === "fuel" ? "Fuel" : "Wear and tear";
    const fallback = line.id === "fuel" ? 400 : 300;
    const defaultRate = Number(line.default_unit_amount ?? fallback);
    return withEdit([
      `${name}: ${money(unit)} for the whole vehicle`,
      `Default: ${money(defaultRate)} per travel day, for every destination`,
      `Travel days: ${countLabel}`,
      `Total: ${money(total)}`,
    ]);
  }

  if (line.id === "driver_meal") {
    const storedRate = Number(line.meal_rate ?? unit);
    const rate = Math.abs(storedRate - unit) > 0.001 ? unit : storedRate;
    const meals = line.meal_breakdown ?? [];
    const rows = [`${money(rate)} per meal`];
    if (meals.length === 0) {
      rows.push("No breakfast, lunch, or dinner falls within this schedule.");
      rows.push(`Total: ${money(total)}`);
      return withEdit(rows);
    }
    const dayCounts = meals.map((item) => item.days);
    const same = dayCounts.every((days) => days === dayCounts[0]);
    if (same) {
      const daily = rate * meals.length;
      rows.unshift(meals.map((item) => item.name).join(" and "));
      rows.push(`${money(rate)} × ${meals.length} = ${money(daily)} per day`);
      rows.push(`${money(daily)} × ${dayCounts[0]} day${dayCounts[0] === 1 ? "" : "s"}`);
    } else {
      meals.forEach((item) => {
        rows.push(`${item.name}: ${money(rate)} × ${item.days} day${item.days === 1 ? "" : "s"} = ${money(rate * item.days)}`);
      });
    }
    rows.push(`Total: ${money(total)}`);
    return withEdit(rows);
  }

  if (line.removable) {
    const rows = [
      `Name: ${line.label}`,
      `Quantity: ${countLabel}`,
      `Price: ${money(unit)}`,
      `Total: ${money(total)}`,
    ];
    if (line.added_by_name) {
      const when = line.added_at
        ? new Date(line.added_at).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })
        : "time not recorded";
      rows.push(`Added by ${line.added_by_name} on ${when}`);
    }
    return withEdit(rows);
  }

  return withEdit([`${line.label}: ${money(unit)} × ${countLabel} = ${money(total)}`]);
};

export const computedExpenseRows = (
  destination: string,
  lines: {
    id: string;
    label: string;
    quantity: number;
    unit_amount: number;
    basis?: "per_person" | "full_seats" | null;
    seats?: number | null;
  }[] = [],
): { title: string; rows: string[] }[] => {
  const charge = lines.find(
    (line) => line.id === "vehicle_charge" || line.id === "passenger_fare",
  );
  const overnight = lines.find((line) => line.id === "overnight");

  return [
    {
      title: "Destination",
      rows: [destination || "Not recorded"],
    },
    {
      title: "Vehicle charge",
      rows: charge
        ? describeChargeLine(charge)
        : ["No vehicle charge is recorded for this destination."],
    },
    ...(overnight
      ? [{ title: "Overnight", rows: describeChargeLine(overnight) }]
      : []),
  ];
};

export const vehicleFamily = (vehicleName?: string | null): string => {
  const name = (vehicleName ?? "").toLowerCase();

  if (name.includes("hiace") || name.includes("hi-ace") || name.includes("hi ace")) return "hiace";
  if (name.includes("commuter")) return "commuter";
  if (name.includes("frontier")) return "frontier";
  if (name.includes("canter")) return "canter";

  return "other";
};

export const outsideSeats = (vehicleName?: string | null): number | null => {
  const family = vehicleFamily(vehicleName);
  if (family === "hiace") return 14;
  if (family === "commuter") return 12;
  return null;
};

export const vehicleAllowedOutsideRoxas = (vehicleName?: string | null): boolean =>
  outsideSeats(vehicleName) !== null;

export const SPECIFIC_DESTINATION = "__specific__";

export const outsideRoxasDestination = (destination: string): boolean => {
  const row = vehicleDestinations.find((item) => item.name === destination);
  return Boolean(row && !row.withinCapiz);
};

export const OUTSIDE_ROXAS_VEHICLE_ERROR =
  "Frontier, Canter, and other vehicles can only be booked within Roxas. Outside Roxas, choose a Hi-Ace (14 seats) or a Commuter (12 seats).";

export const overnightNights = (travelDate: string, returnDate: string): number => {
  if (!travelDate || !returnDate) return 0;
  const start = new Date(`${travelDate}T00:00:00`);
  const end = new Date(`${returnDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  return Math.max(0, days - 1);
};

export const vehicleChargeEstimate = (
  destination: string,
  travelDate: string,
  returnDate: string,
  passengers: number,
  _departureTime = "",
  _returnTime = "",
  vehicleName?: string | null,
): VehicleChargeLine[] | null => {
  const row = vehicleDestinations.find((item) => item.name === destination);
  if (!row) return null;

  const count = Math.max(1, Number(passengers) || 1);
  const lines: VehicleChargeLine[] = [];

  if (!row.withinCapiz) {
    const seats = outsideSeats(vehicleName);
    lines.push({
      id: "vehicle_charge",
      label: "Vehicle charge",
      detail: `Outside Roxas is charged for every seat, whether or not they are all used. ${
        seats
          ? `This vehicle has ${seats} seats.`
          : "A Hi-Ace has 14 seats and a Commuter has 12 seats."
      } The total is ₱7,000.00.`,
      basis: "full_seats",
      seats,
      quantity: 1,
      unit_amount: 7000,
      removable: false,
    });
  } else if (row.basis === "per_person" && row.fare != null) {
    lines.push({
      id: "vehicle_charge",
      label: "Vehicle charge",
      detail: "Within Roxas the vehicle is charged once for each passenger.",
      basis: "per_person",
      quantity: count,
      unit_amount: row.fare,
      removable: false,
    });
  }

  const nights = overnightNights(travelDate, returnDate);
  if (nights > 0) {
    lines.push({
      id: "overnight",
      label: "Overnight",
      detail: "Overnight adds ₱1,000 for each night the vehicle is out.",
      quantity: nights,
      unit_amount: 1000,
      removable: false,
    });
  }

  return lines.length > 0 ? lines : null;
};

const SHEET_ORDER: { group: string; name: string }[] = [
  { group: "Aklan", name: "Caticlan" },
  { group: "Aklan", name: "Altavas" },
  { group: "Aklan", name: "Banga" },
  { group: "Aklan", name: "Batan" },
  { group: "Aklan", name: "Kalibo" },
  { group: "Antique", name: "San Jose" },
  { group: "Antique", name: "Lawaan" },
  { group: "Capiz", name: "Bailan" },
  { group: "Capiz", name: "Cuartero" },
  { group: "Capiz", name: "Dao" },
  { group: "Capiz", name: "Dumalag" },
  { group: "Capiz", name: "Dumarao" },
  { group: "Capiz", name: "Ivisan" },
  { group: "Capiz", name: "Jamindan" },
  { group: "Capiz", name: "Pres. Roxas (Lutod-lutod)" },
  { group: "Capiz", name: "Maayon" },
  { group: "Capiz", name: "Mambusao" },
  { group: "Capiz", name: "Panay" },
  { group: "Capiz", name: "Panitan" },
  { group: "Capiz", name: "Pilar" },
  { group: "Capiz", name: "Pontevedra" },
  { group: "Capiz", name: "Roxas City and around" },
  { group: "Capiz", name: "Sapi-an" },
  { group: "Capiz", name: "Sigma" },
  { group: "Capiz", name: "Tapaz" },
  { group: "Capiz", name: "Timpas, Panitan" },
  { group: "Iloilo", name: "Balasan" },
  { group: "Iloilo", name: "Barotac Viejo (Camp HG)" },
  { group: "Iloilo", name: "Batad" },
  { group: "Iloilo", name: "Bingawan" },
  { group: "Iloilo", name: "Dumangas" },
  { group: "Iloilo", name: "Dumaguete" },
  { group: "Iloilo", name: "Bacolod" },
  { group: "Iloilo", name: "Kabankalan" },
  { group: "Iloilo", name: "Estancia" },
  { group: "Iloilo", name: "Iloilo City" },
  { group: "Iloilo", name: "Leon / Oton" },
  { group: "Iloilo", name: "Passi" },
  { group: "Iloilo", name: "Pototan" },
  { group: "Iloilo", name: "San Dionisio" },
  { group: "Iloilo", name: "Carles" },
  { group: "Iloilo", name: "San Enrique" },
  { group: "Other charges", name: "Vigil Service" },
];

export const vehicleRateSheet = (): {
  group: string;
  name: string;
  charge: string;
}[] =>
  SHEET_ORDER.map((item) => {
    const row = vehicleDestinations.find((destination) => destination.name === item.name);
    if (!row) return { ...item, charge: "—" };
    if (!row.withinCapiz) return { ...item, charge: "₱7,000.00 for every seat" };
    if (row.basis === "per_person" && row.fare != null) {
      return { ...item, charge: `${money(row.fare)} per person` };
    }
    return { ...item, charge: "Per person" };
  });

export const vehicleSeatingNote = (vehicleName?: string | null): string | null => {
  const name = (vehicleName ?? "").toLowerCase();

  if (name.includes("urvan")) return "Official seating: 14 passengers.";
  if (name.includes("hiace") || name.includes("hi-ace") || name.includes("hi ace")) {
    return "Official seating: 14 passengers.";
  }
  if (name.includes("crosswind")) return "Official seating: 8 passengers.";
  if (name.includes("canter")) return "Official seating: 3 passengers plus 11 in the back.";
  if (name.includes("frontier")) return "Official seating: 4 passengers plus 5 in the back.";
  if (name.includes("commuter")) return "Official seating: 12 passengers.";

  return null;
};
