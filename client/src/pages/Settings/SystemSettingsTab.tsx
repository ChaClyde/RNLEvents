import { useEffect, useMemo, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import type { SystemSettings } from "../../services/SystemSettingsService";
import SystemSettingsService from "../../services/SystemSettingsService";

type Errors = Record<string, string>;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] focus-visible:ring-offset-2";
const cardClass =
  "rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF] sm:p-6";
const fieldClass =
  "mt-1 w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2.5 text-sm text-[#1B3A80] outline-none transition focus:border-[#FFB800] focus:ring-2 focus:ring-[#FFB800]";
const primaryButton = `inline-flex items-center justify-center rounded-xl bg-[#FFB800] px-4 py-2.5 text-sm font-bold text-[#112138] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const quietButton = `inline-flex items-center justify-center rounded-xl border border-[#D5DBE6] bg-white px-4 py-2.5 text-sm font-semibold text-[#5B6678] transition hover:bg-[#F3F5F9] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

// Hourly choices shown as AM/PM; stored as 24-hour "HH:00".
const HOURS = Array.from({ length: 19 }, (_, index) => index + 5).map((hour) => {
  const suffix = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return { value: `${String(hour).padStart(2, "0")}:00`, label: `${display}:00 ${suffix}` };
});

const prettyDate = (value: string) => {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const problem = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as { message?: string; errors?: Record<string, string[]> };
  return data?.errors ? Object.values(data.errors).flat()[0] : data?.message || fallback;
};

const validate = (value: SystemSettings): Errors => {
  const errors: Errors = {};
  const { booking, security } = value;
  const whole = (n: number) => Number.isInteger(n);
  if (!whole(booking.min_lead_days) || booking.min_lead_days < 0 || booking.min_lead_days > 60)
    errors.min_lead_days = "Enter 0 to 60 days.";
  if (!whole(booking.max_advance_days) || booking.max_advance_days < 1 || booking.max_advance_days > 365)
    errors.max_advance_days = "Enter 1 to 365 days.";
  else if (booking.max_advance_days <= booking.min_lead_days)
    errors.max_advance_days = "Must be longer than the minimum notice.";
  if (booking.opening_time >= booking.closing_time) errors.closing_time = "Closing time must be after opening time.";
  if (!whole(security.min_password_length) || security.min_password_length < 8 || security.min_password_length > 64)
    errors.min_password_length = "Enter 8 to 64 characters.";
  if (!whole(security.idle_timeout_minutes) || security.idle_timeout_minutes < 5 || security.idle_timeout_minutes > 480)
    errors.idle_timeout_minutes = "Enter 5 to 480 minutes.";
  if (!whole(security.max_failed_logins) || security.max_failed_logins < 3 || security.max_failed_logins > 10)
    errors.max_failed_logins = "Enter 3 to 10 attempts.";
  return errors;
};

function Card({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className={cardClass}>
      <h2 className="text-base font-semibold text-[#002583]">{title}</h2>
      <p className="mt-0.5 text-sm text-[#5B6678]">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function NumberField({
  id,
  label,
  unit,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  unit: string;
  value: number;
  error?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#5B6678]">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          className={`${fieldClass} pr-16 ${error ? "!border-red-300" : ""}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          value={Number.isNaN(value) ? "" : value}
          onChange={(event) => onChange(event.target.value === "" ? NaN : Number(event.target.value))}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2 text-xs text-[#8A97B8]">
          {unit}
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function TimeField({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#5B6678]">
        {label}
      </label>
      <select
        id={id}
        className={`${fieldClass} ${error ? "!border-red-300" : ""}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {HOURS.map((hour) => (
          <option key={hour.value} value={hour.value}>
            {hour.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function Toggle({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-[#E5E8EF] pt-4">
      <div className="max-w-md">
        <p className="text-sm font-semibold text-[#002583]">{title}</p>
        <p className="mt-0.5 text-sm text-[#5B6678]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${focusRing} ${
          checked ? "bg-[#002583]" : "bg-[#D5DBE6]"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}

const APPROVAL_ORDER = [
  { title: "Office Head or Dean", note: "Reviews every request from their office." },
  { title: "Administrator Approvals", note: "Checks the request against booking rules." },
  { title: "Event or Vehicle Administrator", note: "Confirms venue or vehicle availability." },
];

export default function SystemSettingsTab() {
  const [saved, setSaved] = useState<SystemSettings | null>(null);
  const [draft, setDraft] = useState<SystemSettings | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [newDate, setNewDate] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    SystemSettingsService.load()
      .then((response) => {
        setSaved(response.data.data);
        setDraft(response.data.data);
      })
      .catch((caught) => setError(problem(caught, "Unable to load system settings.")))
      .finally(() => setLoading(false));
  }, []);

  const dirty = useMemo(() => JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft]);

  if (loading) return <p className="text-sm text-[#5B6678]">Loading system settings…</p>;
  if (!draft) {
    return error ? (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
        {error}
      </p>
    ) : null;
  }

  const update = (patch: (current: SystemSettings) => SystemSettings) =>
    setDraft((current) => (current ? patch(current) : current));

  const setBooking = <K extends keyof SystemSettings["booking"]>(key: K, value: SystemSettings["booking"][K]) =>
    update((current) => ({ ...current, booking: { ...current.booking, [key]: value } }));

  const setSecurity = <K extends keyof SystemSettings["security"]>(key: K, value: SystemSettings["security"][K]) =>
    update((current) => ({ ...current, security: { ...current.security, [key]: value } }));

  const addBlackout = () => {
    if (!newDate || !newLabel.trim()) {
      setErrors((current) => ({ ...current, blackout: "Pick a date and enter a reason." }));
      return;
    }
    if (draft.blackout_dates.some((item) => item.date === newDate)) {
      setErrors((current) => ({ ...current, blackout: "That date is already on the list." }));
      return;
    }
    setErrors((current) => {
      const { blackout: _removed, ...rest } = current;
      return rest;
    });
    update((current) => ({
      ...current,
      blackout_dates: [...current.blackout_dates, { date: newDate, label: newLabel.trim() }].sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
    }));
    setNewDate("");
    setNewLabel("");
  };

  const removeBlackout = (date: string) =>
    update((current) => ({ ...current, blackout_dates: current.blackout_dates.filter((item) => item.date !== date) }));

  const discard = () => {
    setDraft(saved);
    setErrors({});
    setError("");
    setMessage("");
  };

  const save = async () => {
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setError("Check the highlighted fields and try again.");
      setMessage("");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await SystemSettingsService.update(draft);
      setSaved(response.data.data);
      setDraft(response.data.data);
      setMessage("System settings saved. New rules apply to requests made from now on.");
    } catch (caught) {
      setError(problem(caught, "The system settings could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  const { booking, security } = draft;

  return (
    <div className="space-y-4">
      {(message || error) && (
        <div
          role={error ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            error ? "border-red-200 bg-red-50 text-red-600" : "border-[#1F9D55]/30 bg-[#F3FBF6] text-[#1F9D55]"
          }`}
        >
          {error || message}
        </div>
      )}

      <Card title="Booking rules" description="Minimum notice and furthest booking ahead apply to event bookings and trip bookings. Super Admin special bookings keep their own bypass through December 31, 2026.">
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField id="sys-lead" label="Minimum notice before an event" unit="days" value={booking.min_lead_days} error={errors.min_lead_days} onChange={(v) => setBooking("min_lead_days", v)} />
          <NumberField id="sys-advance" label="Furthest booking ahead" unit="days" value={booking.max_advance_days} error={errors.max_advance_days} onChange={(v) => setBooking("max_advance_days", v)} />
          <TimeField id="sys-open" label="Bookings can start from" value={booking.opening_time} onChange={(v) => setBooking("opening_time", v)} />
          <TimeField id="sys-close" label="Bookings must end by" value={booking.closing_time} error={errors.closing_time} onChange={(v) => setBooking("closing_time", v)} />
        </div>

        <div className="mt-5">
          <Toggle
            title="Student Republic can book vehicles"
            description="Off by default. Student Republic can still request venues."
            checked={booking.student_republic_can_book_vehicles}
            onChange={(v) => setBooking("student_republic_can_book_vehicles", v)}
          />
        </div>

        <div className="mt-5 border-t border-[#E5E8EF] pt-4">
          <p className="text-sm font-semibold text-[#002583]">Blackout dates</p>
          <p className="mt-0.5 text-sm text-[#5B6678]">Dates when no booking can be made, such as holidays and exam weeks.</p>
          {draft.blackout_dates.length > 0 ? (
            <ul className="mt-3 divide-y divide-[#E5E8EF] rounded-xl border border-[#E5E8EF]">
              {draft.blackout_dates.map((item) => (
                <li key={item.date} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span>
                    <span className="font-medium text-[#002583]">{prettyDate(item.date)}</span>
                    <span className="ml-2 text-[#5B6678]">{item.label}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBlackout(item.date)}
                    aria-label={`Remove ${prettyDate(item.date)}`}
                    className={`rounded-lg px-2 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50 ${focusRing}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-[#D5DBE6] px-4 py-3 text-sm text-[#5B6678]">
              No blackout dates yet. Add the first one below.
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-[170px_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="sys-blackout-date" className="block text-xs font-medium text-[#5B6678]">
                Date
              </label>
              <input id="sys-blackout-date" type="date" className={fieldClass} value={newDate} onChange={(event) => setNewDate(event.target.value)} />
            </div>
            <div>
              <label htmlFor="sys-blackout-label" className="block text-xs font-medium text-[#5B6678]">
                Reason
              </label>
              <input id="sys-blackout-label" className={fieldClass} maxLength={60} placeholder="Christmas Day" value={newLabel} onChange={(event) => setNewLabel(event.target.value)} />
            </div>
            <button type="button" onClick={addBlackout} className={quietButton}>
              Add date
            </button>
          </div>
          {errors.blackout && <p className="mt-1 text-xs text-red-600">{errors.blackout}</p>}
        </div>
      </Card>

      <Card title="Approval workflow" description="Every request moves through these offices in this order.">
        <ol className="space-y-2">
          {APPROVAL_ORDER.map((stage, index) => (
            <li key={stage.title} className="flex items-center gap-3 rounded-xl border border-[#E5E8EF] px-4 py-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#002583] text-xs font-bold text-white">
                {index + 1}
              </span>
              <span>
                <span className="block text-sm font-semibold text-[#002583]">{stage.title}</span>
                <span className="block text-xs text-[#5B6678]">{stage.note}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-[#8A97B8]">The order is fixed by the system and can't be changed here.</p>
        <div className="mt-5">
          <Toggle
            title="Secretary can act for the office head"
            description="Uses the permissions set on the Secretary role."
            checked={draft.approval.secretary_can_act_for_office_head}
            onChange={(v) => update((current) => ({ ...current, approval: { ...current.approval, secretary_can_act_for_office_head: v } }))}
          />
        </div>
      </Card>

      <Card title="Security policy" description="Applies to every account at its next sign-in.">
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField id="sys-password" label="Minimum password length" unit="chars" value={security.min_password_length} error={errors.min_password_length} onChange={(v) => setSecurity("min_password_length", v)} />
          <NumberField id="sys-idle" label="Sign out after inactivity" unit="min" value={security.idle_timeout_minutes} error={errors.idle_timeout_minutes} onChange={(v) => setSecurity("idle_timeout_minutes", v)} />
          <NumberField id="sys-lock" label="Lock after failed sign-ins" unit="tries" value={security.max_failed_logins} error={errors.max_failed_logins} onChange={(v) => setSecurity("max_failed_logins", v)} />
        </div>
        <div className="mt-5">
          <Toggle
            title="Require 2FA for Super Admin and Administrator roles"
            description="Other roles can still turn on 2FA from their own settings."
            checked={security.require_2fa_for_admins}
            onChange={(v) => setSecurity("require_2fa_for_admins", v)}
          />
        </div>
      </Card>

      {dirty && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3 shadow-[0_6px_18px_rgba(0,37,131,0.18)] ring-1 ring-[#E5E8EF]">
          <p className="text-sm font-medium text-[#002583]">You have unsaved changes.</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={discard} className={quietButton}>
              Discard
            </button>
            <button type="button" disabled={busy} onClick={() => void save()} className={primaryButton}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}