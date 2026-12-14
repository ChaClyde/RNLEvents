import React, { useEffect, useMemo, useState, type FC, type ReactNode } from "react";
import { toast } from "sonner";
import { guideFormMistakes } from "../../../components/FormGuide/formGuide";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Save,
  Search,
  Trash2,
  Upload,
  UserRound,
  Users,
  X,
} from "lucide-react";

import type {
  VehicleBookingDriver,
  VehicleBookingFormData,
  VehicleBookingOffice,
  VehicleBookingVehicle,
} from "../../../interfaces/VehicleBookingColumns";
import type { UserColumns } from "../../../interfaces/UserColumns";
import UserService from "../../../services/UserService";
import { RoleSlug } from "../../../permissions";

import {
  describeChargeLine,
  formatDate,
  formatTime,
  getToday,
  initialVehicleBookingForm,
  OUTSIDE_ROXAS_VEHICLE_ERROR,
  SPECIFIC_DESTINATION,
  outsideRoxasDestination,
  validateVehicleBookingForm,
  vehicleAllowedOutsideRoxas,
  destinationChargeLabel,
  vehicleChargeEstimate,
  vehicleDestinations,
  vehicleSeatingNote,
  type VehicleBookingFieldErrors,
} from "../../../interfaces/VehicleBookingHelpers";
import {
  HISTORY_START,
  bookingWindowHint,
  furthestSelectableDate,
} from "../../../interfaces/EventBookingSchedule";
import { useAuth } from "../../../contexts/AuthContext";
import { useBookingLimits } from "../../../hooks/useBookingLimits";

import AvailabilityService, {
  type AvailabilityResponse,
} from "../../../services/AvailabilityService";
import VehicleBookingService from "../../../services/VehicleBookingService";
import OptionImage from "./OptionImage";
import ResourceCalendarModal from "./ResourceCalendarModal";

const bookingStatusLabel = (status?: string | null) => {
  if (status === "pending") return "Pending";
  if (status === "approved") return "Approved";
  if (status === "returned") return "Returned";
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Booked";
};

const describeTripConflict = (
  row: AvailabilityResponse["conflicts"][number],
) => {
  const when = [
    row.travel_date ? formatDate(row.travel_date) : null,
    formatTime(row.departure_time),
    "to",
    row.expected_return_date ? formatDate(row.expected_return_date) : null,
    formatTime(row.expected_return_time),
  ]
    .filter(Boolean)
    .join(" ");

  return `${bookingStatusLabel(row.status)} · ${row.destination || row.purpose || "Another trip"} · ${when}`;
};

// ============================================================
// STYLES (same palette as the Event Booking form)
// ============================================================

const GRADIENT =
  "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-2 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF] disabled:opacity-50";

const NOTICE_BOX =
  "rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4 text-sm text-[#7A5600]";

const ALERT_BOX =
  "rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]";

const DROPDOWN =
  "absolute left-0 right-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#C9D6EE] bg-white p-2 shadow-xl";

const getStatus = (status?: string) => {
  const value = (status || "available").toLowerCase();

  if (value === "unavailable" || value.includes("leave")) {
    return {
      label: status || "Unavailable",
      className: "bg-[#FEE2E2] text-[#B91C1C]",
    };
  }

  if (value === "available" || value === "active") {
    return {
      label: "Available",
      className: "bg-[#DCFCE7] text-[#15803D]",
    };
  }

  if (value.includes("maintenance")) {
    return {
      label: "Under Maintenance",
      className: "bg-[#FFF1C2] text-[#7A5600]",
    };
  }

  return {
    label: status || "Unavailable",
    className: "bg-[#FEE2E2] text-[#B91C1C]",
  };
};

// ============================================================
// SMALL LAYOUT HELPERS
// ============================================================

// Card heading with an icon, same pattern as the Event Booking form
const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

// Inline validation message
const ErrorMessage = ({ message }: { message?: string }) => {
  if (!message) return null;

  return (
    <p className="mt-1 flex items-center gap-1 text-xs text-[#B91C1C]">
      <AlertCircle size={13} />
      {message}
    </p>
  );
};

const Section: FC<{
  title: string;
  description: string;
  icon: ReactNode;
  children: ReactNode;
}> = ({ title, description, icon, children }) => (
  <section className={CARD}>
    <SectionTitle icon={icon} title={title} />
    <p className="-mt-2 mb-4 text-sm text-[#5B6678]">{description}</p>
    {children}
  </section>
);

const Field: FC<{
  label: string;
  error?: string;
  field?: string;
  children: ReactNode;
}> = ({ label, error, field, children }) => (
  <div data-field={field}>
    <label className={LABEL}>{label}</label>
    {children}
    <ErrorMessage message={error} />
  </div>
);

const shortDate = (value?: string | null) => {
  if (!value) return "";
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const dayAfterLabel = (value?: string | null) => {
  if (!value) return null;
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setDate(parsed.getDate() + 1);
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const rangesOverlap = (
  start?: string | null,
  end?: string | null,
  tripStart?: string,
  tripEnd?: string,
) => {
  if (!tripStart || !tripEnd) return false;
  const from = (start || "0000-01-01").slice(0, 10);
  const to = (end || "9999-12-31").slice(0, 10);
  return from <= tripEnd && to >= tripStart;
};

const maintenanceLines = (
  row?: {
    reason?: string | null;
    date_start?: string | null;
    date_end?: string | null;
    range_label?: string | null;
  } | null,
) => {
  if (!row) return [];
  const lines: string[] = [];
  if (row.range_label) lines.push(row.range_label);
  else if (row.date_start || row.date_end) {
    lines.push(`${shortDate(row.date_start)} to ${shortDate(row.date_end)}`);
  }
  if (row.reason) lines.push(row.reason);
  const again = dayAfterLabel(row.date_end);
  if (again) lines.push(`Available again on ${again}.`);
  return lines;
};

const driverStatusLines = (driver: VehicleBookingDriver) => {
  const status = driver.driver_status || "Available";
  if (status.toLowerCase() === "available") return ["Available for assignment."];

  const lines = [status];
  if (driver.status_remarks) lines.push(driver.status_remarks);
  if (driver.status_start_date || driver.status_end_date) {
    lines.push(
      `${shortDate(driver.status_start_date) || "No start date"} to ${shortDate(driver.status_end_date) || "no return date"}`,
    );
  }
  const again = dayAfterLabel(driver.status_end_date);
  if (again) lines.push(`Available again on ${again}.`);
  else lines.push("No return date is recorded.");
  return lines;
};

const letterProblem = (file: File | null, required: boolean) => {
  if (!file) {
    return required
      ? "Attach the letter of request. Use a PDF, JPG, or PNG no larger than 5 MB."
      : undefined;
  }

  const accepted =
    /^(application\/pdf|image\/jpeg|image\/png)$/.test(file.type) ||
    /\.(pdf|jpe?g|png)$/i.test(file.name);

  if (!accepted) {
    return `"${file.name}" cannot be attached. Upload a PDF, JPG, or PNG.`;
  }

  if (file.size > 5 * 1024 * 1024) {
    return `"${file.name}" is larger than 5 MB. Choose a smaller PDF, JPG, or PNG.`;
  }

  return undefined;
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const TimeOfDay: FC<{
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}> = ({ value, disabled, onChange }) => {
  const [hourPart, minutePart] = value ? value.split(":") : ["", ""];
  const hour24 = hourPart === "" ? null : Number(hourPart);
  const period = hour24 === null ? "AM" : hour24 >= 12 ? "PM" : "AM";
  const hour12 =
    hour24 === null ? "" : String(hour24 % 12 === 0 ? 12 : hour24 % 12);

  const commit = (nextHour: string, nextMinute: string, nextPeriod: string) => {
    if (!nextHour || nextMinute === "") {
      onChange("");
      return;
    }
    let hour = Number(nextHour) % 12;
    if (nextPeriod === "PM") hour += 12;
    onChange(`${String(hour).padStart(2, "0")}:${nextMinute}`);
  };

  return (
    <div className="grid grid-cols-[1fr_1fr_5.5rem] gap-2">
      <select
        className={INPUT}
        value={hour12}
        disabled={disabled}
        onChange={(event) =>
          commit(event.target.value, minutePart || "00", period)
        }
      >
        <option value="">Hour</option>
        {Array.from({ length: 12 }, (_, index) => String(index + 1)).map(
          (hour) => (
            <option key={hour} value={hour}>
              {hour}
            </option>
          ),
        )}
      </select>
      <select
        className={INPUT}
        value={minutePart}
        disabled={disabled}
        onChange={(event) => commit(hour12 || "12", event.target.value, period)}
      >
        <option value="">Minute</option>
        {Array.from({ length: 60 }, (_, index) =>
          String(index).padStart(2, "0"),
        ).map((minute) => (
          <option key={minute} value={minute}>
            {minute}
          </option>
        ))}
      </select>
      <select
        className={INPUT}
        value={period}
        disabled={disabled || !value}
        onChange={(event) =>
          commit(hour12 || "12", minutePart || "00", event.target.value)
        }
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
};

// ============================================================
// VEHICLE / DRIVER PICKER
// ============================================================

interface PickerItem {
  id: number;
  title: string;
  lines: string[];
  badge: { label: string; className: string };
  searchText: string;
  renderThumb: (size: "sm" | "lg") => React.ReactNode;
}

interface ResourcePickerProps {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  noneLabel: string;
  icon: React.ReactNode;
  items: PickerItem[];
  value?: number | null;
  onChange: (id: number | null) => void;
  disabled?: boolean;
  error?: string;
}

const ResourcePicker: FC<ResourcePickerProps> = ({
  label,
  placeholder,
  searchPlaceholder,
  noneLabel,
  icon,
  items,
  value,
  onChange,
  disabled = false,
  error,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selected = items.find((item) => item.id === value) ?? null;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return query
      ? items.filter((item) => item.searchText.includes(query))
      : items;
  }, [items, search]);

  const close = () => {
    setOpen(false);
    setSearch("");
  };

  const choose = (id: number | null) => {
    onChange(id);
    close();
  };

  return (
    <div className="relative">
      <label className={LABEL}>{label}</label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((previous) => !previous)}
        className={`${INPUT} flex items-center justify-between gap-3 text-left ${
          error ? "border-[#B91C1C]" : ""
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          {selected ? (
            selected.renderThumb("sm")
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#E3EBFF] text-[#2E5A99]">
              {icon}
            </span>
          )}

          <span className="min-w-0">
            <span className="block truncate font-medium">
              {selected ? selected.title : placeholder}
            </span>
            <span className="block truncate text-xs text-[#8A97B8]">
              {selected ? selected.lines[0] : `${items.length} in the list`}
            </span>
          </span>
        </span>

        <ChevronDown size={18} className="shrink-0 text-[#8A97B8]" />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close dropdown"
            className="fixed inset-0 z-20 cursor-default"
            onClick={close}
          />

          <div className={DROPDOWN}>
            <div className="sticky top-0 mb-2 bg-white pb-2">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A97B8]"
                />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className={`${INPUT} py-2 pl-9`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => choose(null)}
              className="mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-[#5B6678] hover:bg-[#F5F8FF]"
            >
              <X size={16} />
              {noneLabel}
            </button>

            {filtered.map((item) => {
              const isSelected = item.id === value;

              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => choose(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-[#F5F8FF] ${
                    isSelected ? "bg-[#E3EBFF]" : ""
                  }`}
                >
                  {item.renderThumb("lg")}

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#112138]">
                      {item.title}
                    </span>

                    {item.lines.map((line, index) => (
                      <span
                        key={index}
                        className="block truncate text-xs text-[#5B6678]"
                      >
                        {line}
                      </span>
                    ))}

                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.badge.className}`}
                    >
                      {item.badge.label}
                    </span>
                  </span>

                  {isSelected && (
                    <Check size={18} className="shrink-0 text-[#2E5A99]" />
                  )}
                </button>
              );
            })}

            {filtered.length === 0 && (
              <p className="px-3 py-5 text-center text-sm text-[#5B6678]">
                No matches found.
              </p>
            )}
          </div>
        </>
      )}

      <ErrorMessage message={error} />
    </div>
  );
};

// ============================================================
// FORM
// ============================================================

interface VehicleBookingFormProps {
  title?: string;
  subtitle?: string;
  notice?: { title: string; text: string };
  initialData?: VehicleBookingFormData;
  offices?: VehicleBookingOffice[];
  vehicles?: VehicleBookingVehicle[];
  drivers?: VehicleBookingDriver[];
  // Errors returned by the server, shown under their fields
  serverErrors?: VehicleBookingFieldErrors;
  loading?: boolean;
  submitLabel?: string;
  submittingLabel?: string;
  requireLetter?: boolean;
  emergency?: boolean;
  bookingId?: number;
  existingLetter?: {
    attachment_id: number;
    original_filename: string;
    mime_type?: string;
    file_size?: number;
  } | null;
  onSubmit: (
    data: VehicleBookingFormData,
    letter: File | null,
    letterChange?: { removeExisting: boolean },
  ) => Promise<void> | void;
  onCancel: () => void;
}

const VehicleBookingForm: FC<VehicleBookingFormProps> = ({
  title = "Add Vehicle Booking",
  subtitle = "Complete the form below to submit a vehicle booking request.",
  notice = {
    title: "Booking Request Notice",
    text: "Submitting this form does not automatically confirm your reservation. Your request will undergo the university's approval process.",
  },
  initialData,
  offices: _offices = [],
  vehicles = [],
  drivers = [],
  serverErrors,
  loading = false,
  submitLabel = "Submit Request",
  submittingLabel = "Saving...",
  requireLetter = false,
  emergency: _emergency = false,
  bookingId,
  existingLetter = null,
  onSubmit,
  onCancel,
}) => {
  const { user } = useAuth();
  const picksRequester = !initialData && user?.role?.slug === RoleSlug.SUPER_ADMIN;
  const historyBypass = user?.role?.slug === RoleSlug.SUPER_ADMIN;
  const bookingLimits = useBookingLimits();
  const today = getToday();
  const earliestTravel = HISTORY_START;
  const latestTravel = furthestSelectableDate(today, historyBypass, bookingLimits);
  const [form, setForm] = useState<VehicleBookingFormData>({
    ...initialVehicleBookingForm,
    ...initialData,
  });

  const [errors, setErrors] = useState<VehicleBookingFieldErrors>({});
  const [letter, setLetter] = useState<File | null>(null);
  const [letterPreviewUrl, setLetterPreviewUrl] = useState("");
  const [removeExistingLetter, setRemoveExistingLetter] = useState(false);
  const [savedPreviewUrl, setSavedPreviewUrl] = useState("");
  const [letterViewError, setLetterViewError] = useState("");
  const [calendar, setCalendar] = useState<"vehicles" | "drivers" | null>(null);
  const [conflict, setConflict] = useState<string[] | null>(null);
  const [requesterDirectory, setRequesterDirectory] = useState<UserColumns[]>([]);
  const [selectedRequesterId, setSelectedRequesterId] = useState("");

  useEffect(() => {
    if (!picksRequester) return;
    let cancelled = false;

    UserService.loadUsers({ account_status: "Active" })
      .then((response) => {
        const rows = response.data?.users ?? response.data?.data ?? [];
        if (!cancelled) {
          setRequesterDirectory(Array.isArray(rows) ? rows : []);
        }
      })
      .catch(() => {
        if (!cancelled) setRequesterDirectory([]);
      });

    return () => {
      cancelled = true;
    };
  }, [picksRequester]);

  const applyRequester = (person: UserColumns) => {
    const requestedBy =
      person.full_name?.trim() ||
      [person.first_name, person.middle_name, person.last_name, person.suffix_name]
        .filter((part) => part && part.trim())
        .join(" ");

    setSelectedRequesterId(String(person.user_id));
    setForm((previous) => ({
      ...previous,
      requested_by: requestedBy,
      email: person.email ?? "",
      tel_number: person.contact_number ?? "",
      office_id: person.office_id ?? undefined,
    }));
  };

  useEffect(() => {
    const officeId = user?.office_id;
    if (initialData?.office_id || picksRequester || officeId == null) return;

    setForm((previous) =>
      previous.office_id ? previous : { ...previous, office_id: officeId },
    );
  }, [initialData?.office_id, user?.office_id]);

  const chargeEstimate = useMemo(
    () =>
      form.specific_destination
        ? null
        : vehicleChargeEstimate(
        form.destination,
        form.travel_date,
        form.expected_return_date,
        Number(form.passenger_count || 1),
        form.departure_time,
        form.expected_return_time,
        vehicles.find((item) => item.vehicle_id === form.vehicle_id)?.vehicle_name,
      ),
    [
      form.destination,
      form.specific_destination,
      form.travel_date,
      form.expected_return_date,
      form.departure_time,
      form.expected_return_time,
      form.passenger_count,
      form.vehicle_id,
      vehicles,
    ],
  );

  useEffect(() => {
    setForm({ ...initialVehicleBookingForm, ...initialData });
    setErrors({});
    setLetter(null);
    setLetterPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return "";
    });
    setRemoveExistingLetter(false);
    setSavedPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return "";
    });
    setLetterViewError("");
  }, [initialData]);

  useEffect(() => {
    if (serverErrors) setErrors(serverErrors);
  }, [serverErrors]);

  const updateField = <K extends keyof VehicleBookingFormData>(
    field: K,
    value: VehicleBookingFormData[K],
  ) => {
    setForm((previous) => ({ ...previous, [field]: value }));

    setErrors((previous) => {
      if (!previous[field as string]) return previous;

      const next = { ...previous };
      delete next[field as string];
      return next;
    });
  };

  const chooseDestination = (value: string) => {
    setForm((previous) => {
      if (value === SPECIFIC_DESTINATION) {
        const listed = vehicleDestinations.some((row) => row.name === previous.destination);
        return {
          ...previous,
          specific_destination: true,
          destination: listed ? "" : previous.destination,
        };
      }

      return {
        ...previous,
        specific_destination: false,
        destination: value,
      };
    });
    setErrors((previous) => {
      if (!previous.destination) return previous;
      const next = { ...previous };
      delete next.destination;
      return next;
    });
  };

  // --------------------------------------
  // PICKER ITEMS
  // --------------------------------------

  const outsideRoxas =
    !form.specific_destination && outsideRoxasDestination(form.destination);
  const bookableVehicles = outsideRoxas
    ? vehicles.filter((vehicle) => vehicleAllowedOutsideRoxas(vehicle.vehicle_name))
    : vehicles;

  const vehicleItems = useMemo<PickerItem[]>(() => {
    const pesos = (amount: number) =>
      `₱${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const chargeDetail = (vehicleName?: string | null): string => {
      if (form.specific_destination) {
        return "Charge: no printed rate. Vehicle Admin enters it during review.";
      }

      const estimate = vehicleChargeEstimate(
        form.destination,
        form.travel_date,
        form.expected_return_date,
        Number(form.passenger_count || 1),
        form.departure_time,
        form.expected_return_time,
        vehicleName,
      );

      if (!estimate) {
        return form.destination
          ? "Charge: no printed per-person rate for this destination."
          : "Charge: choose a destination to see the fare.";
      }

      return estimate
        .map((line) => {
          if (line.id === "vehicle_charge" && line.basis === "per_person") {
            return `Charge: ${pesos(line.unit_amount)} per person · ${pesos(line.quantity * line.unit_amount)} total`;
          }
          if (line.id === "vehicle_charge") {
            return "Charge: ₱7,000.00 for every seat";
          }
          if (line.id === "overnight") {
            const nights = line.quantity === 1 ? "night" : "nights";
            return `Overnight: ₱1,000.00 × ${line.quantity} ${nights}`;
          }
          return `${line.label}: ${pesos(line.quantity * line.unit_amount)}`;
        })
        .join(" · ");
    };

    return bookableVehicles.map((vehicle) => {
        const name = vehicle.vehicle_name || `Vehicle #${vehicle.vehicle_id}`;

        return {
          id: vehicle.vehicle_id,
          title: name,
          lines: [
            vehicle.plate_number || "No plate number",
            [
              vehicle.vehicle_type,
              vehicle.capacity ? `${vehicle.capacity} passengers` : null,
              vehicleSeatingNote(vehicle.vehicle_name),
            ]
              .filter(Boolean)
              .join(" · "),
            chargeDetail(vehicle.vehicle_name),
            vehicle.availability_message,
            ...maintenanceLines(
              vehicle.current_maintenance || vehicle.next_maintenance,
            ),
          ].filter((line): line is string => Boolean(line)),
          badge: getStatus(vehicle.availability_status || vehicle.status),
          searchText: [name, vehicle.plate_number, vehicle.vehicle_type]
            .filter(Boolean)
            .join(" ")
            .toLowerCase(),
          renderThumb: (size) => (
            <OptionImage
              protectedPath={
                vehicle.image_path
                  ? `/vehicles/getVehicleImage/${vehicle.vehicle_id}`
                  : null
              }
              alt={name}
              className={`shrink-0 rounded-lg bg-[#EDF0F5] object-cover ${
                size === "lg" ? "h-14 w-16" : "h-11 w-14"
              }`}
              fallback={
                <span
                  className={`flex shrink-0 items-center justify-center rounded-lg bg-[#E3EBFF] text-[#2E5A99] ${
                    size === "lg" ? "h-14 w-16" : "h-11 w-14"
                  }`}
                >
                  <Car size={22} />
                </span>
              }
            />
          ),
        };
      });
  }, [
    bookableVehicles,
    form.destination,
    form.specific_destination,
    form.travel_date,
    form.expected_return_date,
    form.passenger_count,
    form.departure_time,
    form.expected_return_time,
  ]);

  const driverItems = useMemo<PickerItem[]>(
    () =>
      drivers.map((driver) => {
        const name = driver.driver_name || `Driver #${driver.driver_id}`;

        return {
          id: driver.driver_id,
          title: name,
          lines: [
            driver.contact_number || "No contact number",
            driver.email || "No email address",
            ...driverStatusLines(driver),
          ],
          badge: getStatus(driver.driver_status),
          searchText: [name, driver.contact_number, driver.email]
            .filter(Boolean)
            .join(" ")
            .toLowerCase(),
          renderThumb: (size) => (
            <OptionImage
              url={driver.image_url}
              alt={name}
              className={`shrink-0 rounded-full bg-[#EDF0F5] object-cover ${
                size === "lg" ? "h-12 w-12" : "h-11 w-11"
              }`}
              fallback={
                <span
                  className={`flex shrink-0 items-center justify-center rounded-full bg-[#E3EBFF] text-[#2E5A99] ${
                    size === "lg" ? "h-12 w-12" : "h-11 w-11"
                  }`}
                >
                  <UserRound size={22} />
                </span>
              }
            />
          ),
        };
      }),
    [drivers],
  );

  const selectedVehicle =
    vehicles.find((item) => item.vehicle_id === form.vehicle_id) ?? null;
  const selectedDriver =
    drivers.find((item) => item.driver_id === form.driver_id) ?? null;

  useEffect(() => {
    if (!outsideRoxas || !selectedVehicle) return;
    if (vehicleAllowedOutsideRoxas(selectedVehicle.vehicle_name)) return;

    setForm((previous) => ({ ...previous, vehicle_id: null }));
    setErrors((previous) => ({
      ...previous,
      vehicle_id: OUTSIDE_ROXAS_VEHICLE_ERROR,
    }));
    toast.error(OUTSIDE_ROXAS_VEHICLE_ERROR);
  }, [outsideRoxas, selectedVehicle]);

  const localConflictMessages = () => {
    const messages: string[] = [];
    const tripStart = form.travel_date;
    const tripEnd = form.expected_return_date;

    if (selectedVehicle) {
      const status = (
        selectedVehicle.availability_status ||
        selectedVehicle.status ||
        ""
      ).toLowerCase();
      const maintenance =
        selectedVehicle.current_maintenance || selectedVehicle.next_maintenance;
      const coversTrip = maintenance
        ? rangesOverlap(
            maintenance.date_start,
            maintenance.date_end,
            tripStart,
            tripEnd,
          )
        : false;

      if (status === "maintenance" || status === "unavailable" || coversTrip) {
        messages.push(
          [
            `${selectedVehicle.vehicle_name || "This vehicle"} cannot be used for this trip.`,
            selectedVehicle.availability_message,
            ...maintenanceLines(maintenance),
          ]
            .filter(Boolean)
            .join(" "),
        );
      }
    }

    if (selectedDriver) {
      const status = selectedDriver.driver_status || "Available";
      const blocks =
        status.toLowerCase() !== "available" &&
        (!tripStart ||
          !tripEnd ||
          rangesOverlap(
            selectedDriver.status_start_date,
            selectedDriver.status_end_date,
            tripStart,
            tripEnd,
          ));

      if (blocks) {
        messages.push(
          [
            `${selectedDriver.driver_name || "This driver"} cannot be assigned.`,
            ...driverStatusLines(selectedDriver),
          ].join(" "),
        );
      }
    }

    return messages;
  };

  const scheduleConflictMessages = async () => {
    if (
      !form.travel_date ||
      !form.expected_return_date ||
      !form.departure_time ||
      !form.expected_return_time ||
      form.expected_return_date < form.travel_date
    ) {
      return [];
    }

    const messages: string[] = [];
    const window = {
      travel_date: form.travel_date,
      expected_return_date: form.expected_return_date,
      departure_time: form.departure_time,
      expected_return_time: form.expected_return_time,
      exclude_vehicle_booking_id: bookingId,
    };

    if (form.vehicle_id) {
      const response = await AvailabilityService.checkVehicle({
        ...window,
        vehicle_id: form.vehicle_id,
        passenger_count: Number(form.passenger_count) || undefined,
      });
      if (!response.data.available) {
        messages.push(response.data.message);
        response.data.conflicts?.forEach((row) => {
          messages.push(describeTripConflict(row));
        });
      }
    }

    if (form.driver_id) {
      const response = await AvailabilityService.checkDriver({
        ...window,
        driver_id: form.driver_id,
      });
      if (
        !response.data.available &&
        !messages.includes(response.data.message)
      ) {
        messages.push(response.data.message);
        response.data.conflicts?.forEach((row) => {
          const line = describeTripConflict(row);
          if (!messages.includes(line)) messages.push(line);
        });
      }
    }

    return messages;
  };

  const revealMistakes = (validationErrors: VehicleBookingFieldErrors) => {
    setErrors(validationErrors);
    guideFormMistakes(validationErrors);
  };

  useEffect(() => {
    const local = localConflictMessages();
    if (!form.vehicle_id && !form.driver_id) return;

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const schedule = await scheduleConflictMessages();
          const messages = [
            ...local,
            ...schedule.filter((item) => !local.includes(item)),
          ];
          setConflict(messages.length ? messages : null);
        } catch {
          setConflict(
            local.length
              ? local
              : [
                  "The calendar could not be checked. This request cannot be sent until the schedule is confirmed.",
                ],
          );
        }
      })();
    }, 400);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    form.vehicle_id,
    form.driver_id,
    form.travel_date,
    form.expected_return_date,
    form.departure_time,
    form.expected_return_time,
    form.passenger_count,
    vehicles,
    drivers,
  ]);

  // --------------------------------------
  // SUBMIT
  // --------------------------------------

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading) return;

    const accountName =
      user?.full_name?.trim() ||
      [user?.first_name, user?.middle_name, user?.last_name, user?.suffix_name]
        .filter((part) => part && part.trim())
        .join(" ");
    const bookingForm =
      initialData || picksRequester
        ? form
        : {
            ...form,
            requested_by: accountName,
            email: user?.email?.trim() ?? "",
            tel_number: (user?.contact_number ?? "").trim(),
            office_id: user?.office_id ?? undefined,
          };
    const validationErrors = validateVehicleBookingForm(
      bookingForm,
      historyBypass,
      bookingLimits,
    );
    if (picksRequester && !selectedRequesterId) {
      validationErrors.requested_by = "Select the user this booking is for.";
      delete validationErrors.email;
      delete validationErrors.tel_number;
      delete validationErrors.office_id;
    } else if (!initialData && !bookingForm.requested_by.trim()) {
      validationErrors.requested_by = picksRequester
        ? "The selected user has no name on their account."
        : "Your account has no name. Update My Profile before booking.";
    }
    if (picksRequester && selectedRequesterId && !bookingForm.tel_number.trim()) {
      validationErrors.tel_number =
        "The selected user has no contact number. Add one on their account before booking.";
    } else if (!initialData && !picksRequester && !bookingForm.tel_number.trim()) {
      validationErrors.tel_number =
        "Add a contact number in My Profile. It is placed on this booking automatically.";
    }
    if (picksRequester && selectedRequesterId && !bookingForm.email.trim()) {
      validationErrors.email = "The selected user has no email address.";
    } else if (!initialData && !picksRequester && !bookingForm.email.trim()) {
      validationErrors.email = "Your account has no email address.";
    }
    if (picksRequester && selectedRequesterId && !bookingForm.office_id) {
      validationErrors.office_id = "The selected user has no office on their account.";
    }
    const seated = vehicles.find((item) => item.vehicle_id === form.vehicle_id);
    if (seated?.capacity && Number(form.passenger_count) > seated.capacity) {
      validationErrors.passenger_count = `This vehicle seats ${seated.capacity} passengers. Enter ${seated.capacity} or fewer.`;
    }
    if (
      seated &&
      !form.specific_destination &&
      outsideRoxasDestination(form.destination) &&
      !vehicleAllowedOutsideRoxas(seated.vehicle_name)
    ) {
      validationErrors.vehicle_id = OUTSIDE_ROXAS_VEHICLE_ERROR;
    }
    const letterError = letterProblem(letter, requireLetter);
    if (letterError) validationErrors.letter = letterError;

    if (Object.values(validationErrors).some(Boolean)) {
      revealMistakes(validationErrors);
      return;
    }

    try {
      const messages = [
        ...localConflictMessages(),
        ...(await scheduleConflictMessages()),
      ];
      const unique = [...new Set(messages)];
      if (unique.length) {
        setConflict(unique);
        return;
      }
    } catch {
      toast.error(
        "The schedule could not be checked. Try again before sending the request.",
      );
      return;
    }

    setErrors({});

    await onSubmit(
      {
        ...bookingForm,
        requested_by: bookingForm.requested_by.trim(),
        email: bookingForm.email.trim(),
        tel_number: bookingForm.tel_number.trim(),
        office_id: bookingForm.office_id,
        destination: bookingForm.destination.trim(),
        specific_destination: Boolean(form.specific_destination),
        destination_address: form.destination_address?.trim() || null,
        purpose: form.purpose.trim(),
        remarks: form.remarks?.trim() || null,
        passenger_count: Number(form.passenger_count),
        passenger_details: form.passenger_details?.trim() || null,
        // null (not undefined) so removing a selection also clears it on the server
        vehicle_id: form.vehicle_id ?? null,
        driver_id: form.driver_id ?? null,
      },
      letter,
      { removeExisting: removeExistingLetter && !letter },
    );
  };

  const viewSavedLetter = async () => {
    if (!bookingId || !existingLetter) return;
    setLetterViewError("");
    try {
      const response = await VehicleBookingService.previewLetter(
        bookingId,
        existingLetter.attachment_id,
      );
      const mime = existingLetter.mime_type || "application/pdf";
      const url = URL.createObjectURL(new Blob([response.data], { type: mime }));
      setSavedPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return url;
      });
    } catch {
      setLetterViewError("Unable to open the letter of request.");
    }
  };

  const keptLetter =
    existingLetter && !removeExistingLetter && !letter ? existingLetter : null;

  const errorMessages = Object.values(errors).filter(
    (message): message is string => Boolean(message),
  );
  const hasErrors = errorMessages.length > 0;
  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vehicle-booking-modal-title"
        className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
            {/* HERO HEADER */}
            <div
              className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
              style={{ backgroundImage: GRADIENT }}
            >
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="rounded-2xl bg-white/15 p-3">
                    <Car className="h-6 w-6 text-[#FFB800]" />
                  </div>

                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                      FilSched
                    </p>

                    <h1
                      id="vehicle-booking-modal-title"
                      className="text-2xl font-bold"
                    >
                      {title}
                    </h1>

                    <p className="mt-1 text-sm text-white/80">{subtitle}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCancel}
                  disabled={loading}
                  className="rounded-lg p-2 text-white transition hover:bg-white/20 disabled:opacity-50"
                  aria-label="Close form"
                >
                  <X size={22} />
                </button>
              </div>
            </div>

            {/* VALIDATION SUMMARY */}
            {hasErrors && (
              <div role="alert" className={ALERT_BOX}>
                <p className="font-semibold">The request cannot be sent yet.</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {errorMessages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* TRIP INFORMATION */}
            <Section
              icon={<MapPin size={18} className="text-[#2E5A99]" />}
              title="Trip Information"
              description="Enter the destination and purpose of your vehicle request."
            >
              <div className="space-y-4">
                <Field
                  label="Destination *"
                  field="destination"
                  error={form.specific_destination ? undefined : errors.destination}
                >
                  <select
                    className={INPUT}
                    value={
                      form.specific_destination
                        ? SPECIFIC_DESTINATION
                        : form.destination
                    }
                    onChange={(e) => chooseDestination(e.target.value)}
                    disabled={loading}
                  >
                    <option value="">Select a destination</option>
                    <optgroup label="Within Roxas">
                      {vehicleDestinations
                        .filter((row) => row.withinCapiz)
                        .map((row) => (
                          <option key={row.name} value={row.name}>
                            {row.name} — {destinationChargeLabel(row)}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Outside Roxas">
                      {vehicleDestinations
                        .filter((row) => !row.withinCapiz)
                        .map((row) => (
                          <option key={row.name} value={row.name}>
                            {row.name} — {destinationChargeLabel(row)}
                          </option>
                        ))}
                    </optgroup>
                    <option value={SPECIFIC_DESTINATION}>
                      Specific destination — no printed rate
                    </option>
                  </select>
                </Field>

                {form.specific_destination && (
                  <Field
                    label="Specific destination *"
                    field="destination"
                    error={errors.destination}
                  >
                    <input
                      className={INPUT}
                      value={form.destination}
                      onChange={(e) => updateField("destination", e.target.value)}
                      placeholder="Name the place you are going"
                      maxLength={255}
                      disabled={loading}
                    />
                    <p className="mt-2 text-xs text-[#8A97B8]">
                      This place is not on the fare sheet, so no rate is
                      applied. Vehicle Admin enters the charge during review.
                    </p>
                  </Field>
                )}

                <Field
                  label="Address"
                  field="destination_address"
                  error={errors.destination_address}
                >
                  <input
                    className={INPUT}
                    value={form.destination_address ?? ""}
                    onChange={(e) =>
                      updateField("destination_address", e.target.value)
                    }
                    placeholder="Street, barangay, or landmark"
                    maxLength={255}
                    disabled={loading}
                  />
                </Field>

                {chargeEstimate && (
                  <div className="rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4 text-sm text-[#5B6678]">
                    <p className="font-semibold text-[#112138]">Charge</p>
                    <p className="mt-1 text-xs text-[#8A97B8]">
                      Within Roxas the vehicle is charged per person. Outside
                      Roxas the charge is ₱7,000.00 for every seat, whether or
                      not they are all used. An overnight trip adds ₱1,000.00
                      for each night. Vehicle Admin and Admin Approvals confirm
                      it before they approve.
                    </p>
                    <div className="mt-3 space-y-3">
                      {chargeEstimate.map((line) => (
                        <div key={line.id}>
                          <p className="font-medium text-[#112138]">
                            {line.label}
                          </p>
                          {describeChargeLine(line).map((row) => (
                            <p key={row}>{row}</p>
                          ))}
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 font-semibold text-[#112138]">
                      Estimated total ₱
                      {chargeEstimate
                        .reduce(
                          (sum, line) => sum + line.quantity * line.unit_amount,
                          0,
                        )
                        .toFixed(2)}
                    </p>
                  </div>
                )}

                {form.destination &&
                  !form.specific_destination &&
                  !chargeEstimate &&
                  vehicleDestinations.some((row) => row.name === form.destination) && (
                    <div className="rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4 text-sm text-[#5B6678]">
                      <p className="font-semibold text-[#112138]">Charge</p>
                      <p className="mt-1">
                        Within Roxas the vehicle is charged per person. This
                        destination has no printed per-person rate.
                      </p>
                    </div>
                  )}

                <Field
                  label="Purpose of Travel *"
                  field="purpose"
                  error={errors.purpose}
                >
                  <textarea
                    className={INPUT}
                    rows={3}
                    value={form.purpose}
                    onChange={(e) => updateField("purpose", e.target.value)}
                    placeholder="Explain the purpose of the trip"
                    maxLength={200}
                    disabled={loading}
                  />
                </Field>

                <Field label="Additional Remarks" error={errors.remarks}>
                  <textarea
                    className={INPUT}
                    rows={3}
                    value={form.remarks ?? ""}
                    onChange={(e) => updateField("remarks", e.target.value)}
                    placeholder="Additional information (optional)"
                    disabled={loading}
                  />
                </Field>
              </div>
            </Section>

            {/* VEHICLE AND DRIVER */}
            <Section
              icon={<Car size={18} className="text-[#2E5A99]" />}
              title="Vehicle and Driver Selection"
              description="Choose a vehicle and a driver. Maintenance, leave, and overlapping trips are shown before the request is sent."
            >
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div data-field="vehicle_id">
                  <ResourcePicker
                    label="Select Vehicle"
                    placeholder="Choose a vehicle"
                    searchPlaceholder="Search vehicle..."
                    noneLabel="No vehicle selected"
                    icon={<Car size={22} />}
                    items={vehicleItems}
                    value={form.vehicle_id}
                    onChange={(id) => updateField("vehicle_id", id)}
                    disabled={loading}
                    error={errors.vehicle_id}
                  />
                  {outsideRoxas && (
                    <p className="mt-2 text-sm text-[#8A4B08]">
                      Outside Roxas, only a Hi-Ace (14 seats) or a Commuter (12
                      seats) can be booked. The charge is ₱7,000.00 for every
                      seat.
                    </p>
                  )}
                  {selectedVehicle && (
                    <div className="mt-3 space-y-1 text-sm text-[#5B6678]">
                      {vehicleItems
                        .find((item) => item.id === selectedVehicle.vehicle_id)
                        ?.lines.map((line) => (
                          <p key={line}>{line}</p>
                        ))}
                    </div>
                  )}
                </div>

                <div data-field="driver_id">
                  <ResourcePicker
                    label="Select Driver"
                    placeholder="Choose a driver"
                    searchPlaceholder="Search driver..."
                    noneLabel="No driver selected"
                    icon={<UserRound size={22} />}
                    items={driverItems}
                    value={form.driver_id}
                    onChange={(id) => updateField("driver_id", id)}
                    disabled={loading}
                    error={errors.driver_id}
                  />
                  {selectedDriver && (
                    <div className="mt-3 space-y-1 text-sm text-[#5B6678]">
                      {driverItems
                        .find((item) => item.id === selectedDriver.driver_id)
                        ?.lines.map((line) => (
                          <p key={line}>{line}</p>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!form.vehicle_id}
                  onClick={() => setCalendar("vehicles")}
                  className={BTN_SECONDARY}
                >
                  <CalendarDays size={16} />
                  View vehicle calendar
                </button>
                <button
                  type="button"
                  disabled={!form.driver_id}
                  onClick={() => setCalendar("drivers")}
                  className={BTN_SECONDARY}
                >
                  <CalendarDays size={16} />
                  View driver calendar
                </button>
              </div>

              {calendar === "vehicles" && form.vehicle_id && (
                <ResourceCalendarModal
                  kind="vehicles"
                  resourceId={form.vehicle_id}
                  resourceName={selectedVehicle?.vehicle_name || "Vehicle"}
                  onClose={() => setCalendar(null)}
                />
              )}
              {calendar === "drivers" && form.driver_id && (
                <ResourceCalendarModal
                  kind="drivers"
                  resourceId={form.driver_id}
                  resourceName={selectedDriver?.driver_name || "Driver"}
                  onClose={() => setCalendar(null)}
                />
              )}
            </Section>

            {/* TRAVEL SCHEDULE */}
            <Section
              icon={<CalendarDays size={18} className="text-[#2E5A99]" />}
              title="Travel Schedule"
              description="Departure and return dates must form a valid trip schedule."
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field
                  label="Travel Date *"
                  field="travel_date"
                  error={errors.travel_date}
                >
                  <input
                    type="date"
                    className={INPUT}
                    value={form.travel_date}
                    min={earliestTravel}
                    max={latestTravel}
                    onChange={(e) => updateField("travel_date", e.target.value)}
                    disabled={loading}
                  />
                  <p className="mt-1.5 text-xs text-gray-500">
                    {bookingWindowHint(bookingLimits, historyBypass)}
                  </p>
                </Field>

                <Field
                  label="Departure Time *"
                  field="departure_time"
                  error={errors.departure_time}
                >
                  <TimeOfDay
                    value={form.departure_time}
                    disabled={loading}
                    onChange={(value) => updateField("departure_time", value)}
                  />
                </Field>

                <Field
                  label="Expected Return Date *"
                  field="expected_return_date"
                  error={errors.expected_return_date}
                >
                  <input
                    type="date"
                    className={INPUT}
                    value={form.expected_return_date}
                    min={form.travel_date || today}
                    max={latestTravel}
                    onChange={(e) =>
                      updateField("expected_return_date", e.target.value)
                    }
                    disabled={loading}
                  />
                </Field>

                <Field
                  label="Expected Return Time *"
                  field="expected_return_time"
                  error={errors.expected_return_time}
                >
                  <TimeOfDay
                    value={form.expected_return_time}
                    disabled={loading}
                    onChange={(value) =>
                      updateField("expected_return_time", value)
                    }
                  />
                </Field>
              </div>
            </Section>

            {/* PASSENGER INFORMATION */}
            <Section
              icon={<Users size={18} className="text-[#2E5A99]" />}
              title="Passenger Information"
              description={
                selectedVehicle?.capacity
                  ? `This vehicle seats ${selectedVehicle.capacity} passengers.`
                  : "Select a vehicle first. The passenger count cannot be higher than that vehicle's seating."
              }
            >
              <div className="space-y-4">
                <Field
                  label="Number of Passengers *"
                  field="passenger_count"
                  error={errors.passenger_count}
                >
                  <input
                    type="number"
                    min={1}
                    max={selectedVehicle?.capacity || 200}
                    className={INPUT}
                    value={form.passenger_count || ""}
                    onChange={(e) =>
                      updateField("passenger_count", Number(e.target.value))
                    }
                    disabled={loading || !selectedVehicle}
                  />
                </Field>

                <Field label="Passenger Details" error={errors.passenger_details}>
                  <textarea
                    className={INPUT}
                    rows={4}
                    value={form.passenger_details ?? ""}
                    onChange={(e) =>
                      updateField("passenger_details", e.target.value)
                    }
                    placeholder="Enter passenger names or other details (optional)"
                    disabled={loading}
                  />
                </Field>
              </div>
            </Section>

            {picksRequester && (
              <Section
                icon={<Building2 size={18} className="text-[#2E5A99]" />}
                title="Requester"
                description="The selected account supplies the name, email, contact number, and office on this request."
              >
                <Field
                  label="User *"
                  field="requested_by"
                  error={
                    errors.requested_by ||
                    errors.email ||
                    errors.tel_number ||
                    errors.office_id
                  }
                >
                  <select
                    className={INPUT}
                    value={selectedRequesterId}
                    onChange={(event) => {
                      const person = requesterDirectory.find(
                        (item) => String(item.user_id) === event.target.value,
                      );
                      if (person) applyRequester(person);
                      else setSelectedRequesterId("");
                    }}
                    disabled={loading}
                  >
                    <option value="">Select a user</option>
                    {requesterDirectory
                      .filter((person) => !person.is_deleted)
                      .map((person) => {
                        const name =
                          person.full_name?.trim() ||
                          [person.first_name, person.last_name].filter(Boolean).join(" ");
                        const office = person.office?.office_name;
                        return (
                          <option key={person.user_id} value={person.user_id}>
                            {office ? `${name} · ${office}` : name}
                          </option>
                        );
                      })}
                  </select>
                </Field>
                {selectedRequesterId && form.requested_by ? (
                  <dl className="grid grid-cols-1 gap-2 rounded-2xl bg-[#F5F8FF] p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-[#5B6678]">Name</dt>
                      <dd className="font-semibold text-[#112138]">{form.requested_by}</dd>
                    </div>
                    <div>
                      <dt className="text-[#5B6678]">Email</dt>
                      <dd className="font-semibold text-[#112138]">{form.email || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[#5B6678]">Contact number</dt>
                      <dd className="font-semibold text-[#112138]">{form.tel_number || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[#5B6678]">Office</dt>
                      <dd className="font-semibold text-[#112138]">
                        {requesterDirectory.find(
                          (person) => String(person.user_id) === selectedRequesterId,
                        )?.office?.office_name || "—"}
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </Section>
            )}

            {/* LETTER OF REQUEST */}
            <section className={CARD} data-field="letter">
              <SectionTitle
                icon={<FileText size={18} className="text-[#2E5A99]" />}
                title="Letter of Request"
              />

              <p className="mb-3 text-sm text-[#5B6678]">
                {existingLetter
                  ? "Optional. View the current letter, replace it, or remove it. A replacement must be a PDF, JPG, or PNG up to 5 MB."
                  : "Optional. Attach a PDF, JPG, or PNG up to 5 MB."}
              </p>

              {keptLetter ? (
                <div className="mb-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-3 text-sm">
                  <p className="font-semibold text-[#112138]">
                    {keptLetter.original_filename}
                  </p>
                  {keptLetter.file_size ? (
                    <p className="text-[#5B6678]">
                      {formatFileSize(keptLetter.file_size)}
                    </p>
                  ) : null}
                  {savedPreviewUrl ? (
                    keptLetter.mime_type?.startsWith("image/") ? (
                      <img
                        src={savedPreviewUrl}
                        alt="Letter of request"
                        className="mt-3 max-h-64 rounded-xl border border-[#C9D6EE]"
                      />
                    ) : (
                      <iframe
                        title="Letter of request"
                        src={savedPreviewUrl}
                        className="mt-3 h-64 w-full rounded-xl border border-[#C9D6EE]"
                      />
                    )
                  ) : null}
                </div>
              ) : null}

              {letter ? (
                <div className="mb-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-3 text-sm">
                  <p className="font-semibold text-[#112138]">{letter.name}</p>
                  <p className="text-[#5B6678]">{formatFileSize(letter.size)}</p>
                  {letterPreviewUrl && letter.type.startsWith("image/") ? (
                    <img
                      src={letterPreviewUrl}
                      alt="Replacement letter"
                      className="mt-3 max-h-64 rounded-xl border border-[#C9D6EE]"
                    />
                  ) : null}
                  {letterPreviewUrl && letter.type === "application/pdf" ? (
                    <iframe
                      title="Replacement letter"
                      src={letterPreviewUrl}
                      className="mt-3 h-64 w-full rounded-xl border border-[#C9D6EE]"
                    />
                  ) : null}
                </div>
              ) : null}

              {removeExistingLetter && !letter ? (
                <p className="mb-3 text-sm text-[#B91C1C]">
                  The current letter will be removed when you save.
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                {keptLetter ? (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void viewSavedLetter()}
                    className={BTN_SECONDARY}
                  >
                    <Eye size={16} />
                    View letter
                  </button>
                ) : null}

                <label className={`${BTN_SECONDARY} cursor-pointer`}>
                  <Upload size={16} />
                  {letter || keptLetter ? "Replace letter" : "Upload letter"}
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    disabled={loading}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      event.target.value = "";
                      if (!file) return;
                      const problem = letterProblem(file, requireLetter);
                      if (problem) {
                        setErrors((previous) => ({
                          ...previous,
                          letter: problem,
                        }));
                        return;
                      }
                      if (letterPreviewUrl) URL.revokeObjectURL(letterPreviewUrl);
                      setLetter(file);
                      setLetterPreviewUrl(URL.createObjectURL(file));
                      setRemoveExistingLetter(false);
                      setErrors((previous) => ({
                        ...previous,
                        letter: undefined,
                      }));
                    }}
                  />
                </label>

                {letter || keptLetter ? (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      if (letter) {
                        if (letterPreviewUrl) URL.revokeObjectURL(letterPreviewUrl);
                        setLetter(null);
                        setLetterPreviewUrl("");
                        setErrors((previous) => ({
                          ...previous,
                          letter: letterProblem(null, requireLetter),
                        }));
                        return;
                      }
                      setSavedPreviewUrl((current) => {
                        if (current) URL.revokeObjectURL(current);
                        return "";
                      });
                      setRemoveExistingLetter(true);
                    }}
                    className={BTN_DANGER}
                  >
                    <Trash2 size={14} />
                    Remove
                  </button>
                ) : null}
              </div>

              <ErrorMessage message={errors.letter || letterViewError} />
            </section>

            {/* SCHEDULE CONFLICT */}
            {conflict && conflict.length > 0 && (
              <div role="alert" className={ALERT_BOX}>
                <p className="font-semibold">
                  This request cannot be submitted.
                </p>
                <p className="mt-1">
                  The calendar already has a pending or approved booking for
                  this vehicle or driver. Change the schedule, vehicle, or
                  driver.
                </p>
                <ul className="mt-3 list-disc space-y-1 pl-5">
                  {conflict.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* NOTICE */}
            <div className={NOTICE_BOX}>
              <p className="font-semibold">{notice.title}</p>
              <p className="mt-1">{notice.text}</p>
            </div>
          </div>

          {/* FOOTER */}
          <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] bg-white px-5 py-4 sm:flex-row sm:px-6">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className={BTN_SECONDARY}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || Boolean(conflict?.length)}
              className={BTN_PRIMARY}
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  {submittingLabel}
                </>
              ) : (
                <>
                  <Save size={17} />
                  {submitLabel}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default VehicleBookingForm;