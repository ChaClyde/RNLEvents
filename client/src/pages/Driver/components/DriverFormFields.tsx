import type { FC, ReactNode } from "react";
import { AlertCircle, AtSign, Calendar, Phone, UserRound } from "lucide-react";

import {
  DRIVER_STATUSES,
  type DriverFieldErrors,
  type DriverStatus,
} from "../../../interfaces/DriverColumns";
import type { DriverFormValues } from "../../../interfaces/DriverHelpers";

// ============================================================
// SHARED STYLES (same palette as the Add Vehicle / Add Venue modals)
// ============================================================

export const GRADIENT =
  "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

export const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

export const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

export const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

// Card heading with an icon
export const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

// Inline validation message
const FieldError: FC<{ message?: string }> = ({ message }) =>
  message ? <p className="mt-1 text-xs text-[#B91C1C]">{message}</p> : null;

// ============================================================
// ERROR BANNER
// ============================================================

export const DriverFormError: FC<{ message: string }> = ({ message }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C]"
    >
      <AlertCircle size={18} className="mt-0.5 shrink-0" />
      <p>{message}</p>
    </div>
  );
};

// ============================================================
// DATE FIELD
// ============================================================

const DateField: FC<{
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}> = ({ id, label, value, error, onChange }) => (
  <div>
    <label className={LABEL} htmlFor={id}>
      {label}
    </label>

    <input
      id={id}
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={INPUT}
    />

    <FieldError message={error} />
  </div>
);

// ============================================================
// FIELDS
// ============================================================

interface DriverFormFieldsProps {
  values: DriverFormValues;
  errors: DriverFieldErrors;
  onChange: <K extends keyof DriverFormValues>(
    field: K,
    value: DriverFormValues[K],
  ) => void;
  autoFocus?: boolean;
}

const DriverFormFields: FC<DriverFormFieldsProps> = ({
  values,
  errors,
  onChange,
  autoFocus = false,
}) => (
  <>
    {/* Driver Information */}
    <div className={CARD}>
      <SectionTitle
        icon={<UserRound size={18} className="text-[#2E5A99]" />}
        title="Driver Information"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="driver_name" className={LABEL}>
            Driver Name <span className="text-[#B91C1C]">*</span>
          </label>
          <input
            id="driver_name"
            type="text"
            value={values.driver_name}
            onChange={(e) => onChange("driver_name", e.target.value)}
            placeholder="Enter the driver's full name"
            required
            autoFocus={autoFocus}
            className={INPUT}
          />
          <FieldError message={errors.driver_name?.[0]} />
        </div>

        <div>
          <label htmlFor="contact_number" className={LABEL}>
            <span className="inline-flex items-center gap-1.5">
              <Phone size={14} className="text-[#2E5A99]" />
              Contact Number
            </span>
          </label>
          <input
            id="contact_number"
            type="tel"
            value={values.contact_number}
            onChange={(e) => onChange("contact_number", e.target.value)}
            placeholder="e.g. 09123456789"
            maxLength={30}
            className={INPUT}
          />
          <FieldError message={errors.contact_number?.[0]} />
        </div>

        <div>
          <label htmlFor="email" className={LABEL}>
            <span className="inline-flex items-center gap-1.5">
              <AtSign size={14} className="text-[#2E5A99]" />
              Email Address
            </span>
          </label>
          <input
            id="email"
            type="email"
            value={values.email}
            onChange={(e) => onChange("email", e.target.value)}
            placeholder="e.g. driver@filamer.edu.ph"
            maxLength={255}
            className={INPUT}
          />
          <FieldError message={errors.email?.[0]} />
        </div>

        <div className="sm:col-span-2">
          <DateField
            id="driver_license_expiry"
            label="License expiry (optional)"
            value={values.license_expiry}
            error={errors.license_expiry?.[0]}
            onChange={(value) => onChange("license_expiry", value)}
          />
        </div>
      </div>
    </div>

    {/* Availability */}
    <div className={CARD}>
      <SectionTitle
        icon={<Calendar size={18} className="text-[#2E5A99]" />}
        title="Availability"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="driver_status" className={LABEL}>
            Status
          </label>
          <select
            id="driver_status"
            value={values.driver_status}
            onChange={(e) =>
              onChange("driver_status", e.target.value as DriverStatus)
            }
            className={INPUT}
          >
            {DRIVER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <FieldError message={errors.driver_status?.[0]} />
        </div>

        {values.driver_status !== "Available" && (
          <>
            <DateField
              id="driver_status_start"
              label="From (optional)"
              value={values.status_start_date}
              error={errors.status_start_date?.[0]}
              onChange={(value) => onChange("status_start_date", value)}
            />

            <DateField
              id="driver_status_end"
              label="Until (optional)"
              value={values.status_end_date}
              error={errors.status_end_date?.[0]}
              onChange={(value) => onChange("status_end_date", value)}
            />

            <p className="text-xs text-[#8A97B8] sm:col-span-2">
              Leave both dates empty if the driver stays unavailable until you
              set them back to Available.
            </p>
          </>
        )}
      </div>
    </div>
  </>
);

export default DriverFormFields;