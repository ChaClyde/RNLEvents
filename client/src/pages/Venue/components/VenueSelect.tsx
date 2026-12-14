import { useEffect, useRef, useState, type FC, type ReactNode } from "react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  Image as ImageIcon,
  Mail,
  MapPin,
  Package,
  Phone,
  User as UserIcon,
  Users,
} from "lucide-react";

import VenueService from "../../../services/VenueService";
import type { VenueColumns } from "../../../interfaces/VenueColumns";

const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const MUTED = "text-[#5B6678]";
const VALUE = "text-[#112138]";

// ============================================================
// VENUE THUMBNAIL (photo, or an icon when there is none / it fails to load)
// ============================================================

const isFcuGymVenue = (name?: string | null) => {
  const normalized = (name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

  return normalized === "fcu gym" || normalized === "gym";
};

const VenueThumb = ({
  venue,
  className = "h-14 w-14",
}: {
  venue: VenueColumns;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);

  // A new photo (or a different venue) gets a fresh attempt
  useEffect(() => {
    setFailed(false);
  }, [venue.venue_id, venue.updated_at]);

  if (!venue.venue_image || failed) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl bg-[#E3EBFF] text-[#2E5A99] ${className}`}
      >
        <ImageIcon size={18} />
      </span>
    );
  }

  return (
    <img
      src={`${VenueService.getVenueImage(venue.venue_id)}?v=${venue.updated_at}`}
      alt={venue.venue}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-xl border border-[#C9D6EE] object-cover ${className}`}
    />
  );
};

type RatePreview = {
  pricing_basis: "hourly" | "daily";
  hourly_rate: string | null;
  daily_rate: string | null;
  overtime_rate: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
};

const peso = (value: number | string | null) =>
  Number(value || 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  });

const chargePreview = (rates: RatePreview[]): string => {
  const today = new Date().toISOString().slice(0, 10);
  const rate = rates
    .filter((item) => {
      if (!item.is_active || item.effective_from > today) return false;
      return !item.effective_to || item.effective_to >= today;
    })
    .sort((left, right) => right.effective_from.localeCompare(left.effective_from))[0];

  if (!rate) return "Charge: not yet configured";

  const booking =
    rate.pricing_basis === "hourly"
      ? `${peso(rate.hourly_rate)} per hour`
      : `${peso(rate.daily_rate)} per day`;

  return `Charge: ${booking} · Overtime ${peso(rate.overtime_rate)} per hour`;
};

// ============================================================
// VENUE DROPDOWN
// ============================================================

interface VenueSelectProps {
  venues: VenueColumns[];
  value: string; // venue_id as string
  onChange: (venueId: string) => void;
  // The venue already saved on the booking stays selectable even if it
  // became unavailable (used by the Edit form)
  allowedUnavailableId?: number;
  disabled?: boolean;
  error?: string;
}

const VenueSelect = ({
  venues,
  value,
  onChange,
  allowedUnavailableId,
  disabled = false,
  error,
}: VenueSelectProps) => {
  const [open, setOpen] = useState(false);
  const [charges, setCharges] = useState<Record<number, string>>({});
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const ids = venues.map((venue) => venue.venue_id);

    Promise.all(
      ids.map(async (id) => {
        try {
          const response = await VenueService.loadRates(id);
          return [id, chargePreview(response.data.data ?? [])] as const;
        } catch {
          return [id, "Charge: not available"] as const;
        }
      }),
    ).then((rows) => {
      if (!cancelled) setCharges(Object.fromEntries(rows));
    });

    return () => {
      cancelled = true;
    };
  }, [venues]);

  const selectedVenue =
    venues.find((venue) => String(venue.venue_id) === value) ?? null;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const isSelectable = (venue: VenueColumns) =>
    venue.status === "available" || venue.venue_id === allowedUnavailableId;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2 text-left text-sm outline-none transition focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60 ${
          error ? "border-[#B91C1C]" : "border-[#C9D6EE]"
        }`}
      >
        {selectedVenue ? (
          <span className="flex min-w-0 items-center gap-3">
            <VenueThumb venue={selectedVenue} className="h-10 w-10" />

            <span className="min-w-0">
              <span className={`block truncate font-semibold ${VALUE}`}>
                {selectedVenue.venue}
              </span>
              <span className={`block truncate text-xs ${MUTED}`}>
                {selectedVenue.location} • Capacity{" "}
                {selectedVenue.capacity.toLocaleString()}
              </span>
              <span className="block truncate text-xs font-medium text-[#1B3A80]">
                {charges[selectedVenue.venue_id] ?? "Charge: loading"}
              </span>
            </span>
          </span>
        ) : (
          <span className="px-1 py-1.5 text-[#8A97B8]">Choose a venue</span>
        )}

        <ChevronDown
          size={18}
          className={`shrink-0 text-[#8A97B8] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-20 mt-2 max-h-96 w-full overflow-y-auto rounded-2xl border border-[#C9D6EE] bg-white p-1.5 shadow-xl"
        >
          {venues.length === 0 && (
            <p className="px-3 py-4 text-center text-sm text-[#8A97B8]">
              No venues found.
            </p>
          )}

          {venues.map((venue) => {
            const selectable = isSelectable(venue);
            const isSelected = String(venue.venue_id) === value;
            const resourceCount = venue.resources?.length ?? 0;

            return (
              <button
                key={venue.venue_id}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={!selectable}
                onClick={() => {
                  onChange(String(venue.venue_id));
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                  isSelected ? "bg-[#E3EBFF]" : "hover:bg-[#F5F8FF]"
                } ${!selectable ? "cursor-not-allowed opacity-50" : ""}`}
              >
                <VenueThumb venue={venue} className="h-16 w-16" />

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`truncate text-sm font-semibold ${VALUE}`}>
                      {venue.venue}
                    </span>

                    {!selectable && (
                      <span className="shrink-0 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                        Unavailable
                      </span>
                    )}
                  </span>

                  <span
                    className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${MUTED}`}
                  >
                    <span className="flex items-center gap-1">
                      <MapPin size={12} className="text-[#2E5A99]" />
                      {venue.location}
                    </span>

                    <span className="flex items-center gap-1">
                      <Users size={12} className="text-[#2E5A99]" />
                      {venue.capacity.toLocaleString()} persons
                    </span>

                    <span className="flex items-center gap-1">
                      <Package size={12} className="text-[#2E5A99]" />
                      {resourceCount}{" "}
                      {resourceCount === 1 ? "resource" : "resources"}
                    </span>

                    <span className="font-medium text-[#1B3A80]">
                      {charges[venue.venue_id] ?? "Charge: loading"}
                    </span>
                  </span>
                </span>

                {isSelected && (
                  <Check size={18} className="shrink-0 text-[#2E5A99]" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <p className="mt-1 flex items-center gap-1 text-xs text-[#B91C1C]">
          <AlertCircle size={13} />
          {error}
        </p>
      )}
    </div>
  );
};

export default VenueSelect;

// ============================================================
// VENUE DETAILS CARD
// ============================================================

const formatRate = (rate: number | string) =>
  Number(rate || 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  });

interface BookingRate {
  pricing_basis: "hourly" | "daily";
  hourly_rate: string | null;
  daily_rate: string | null;
  overtime_rate: string | null;
  overtime_policy: string | null;
  included_hours: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  charges?: Array<{
    charge_name: string;
    charge_type?: string;
    amount: string;
    unit: string;
    is_active: boolean;
  }>;
}

const activeRate = (rates: BookingRate[]) => {
  const today = new Date().toISOString().slice(0, 10);
  return rates
    .filter((rate) => {
      if (!rate.is_active || rate.effective_from > today) return false;
      return !rate.effective_to || rate.effective_to >= today;
    })
    .sort((left, right) =>
      right.effective_from.localeCompare(left.effective_from),
    )[0];
};

const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

const InfoRow: FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div>
    <p className={`text-sm ${MUTED}`}>{label}</p>
    <p className={`text-sm font-medium ${VALUE}`}>{children}</p>
  </div>
);

export const VenueDetailsCard = ({ venue }: { venue: VenueColumns }) => {
  const facilities = venue.facilities ?? [];
  const hasPic =
    venue.person_in_charge || venue.pic_contact_number || venue.pic_email;
  const [rates, setRates] = useState<BookingRate[]>([]);

  useEffect(() => {
    let cancelled = false;
    VenueService.loadRates(venue.venue_id)
      .then((response) => {
        if (!cancelled) setRates(response.data.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setRates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [venue.venue_id]);

  const rate = activeRate(rates);
  const available = venue.status === "available";

  const overtimeCharges = (rate?.charges ?? []).filter(
    (charge) => charge.is_active && charge.unit === "per_overtime_hour",
  );

  const additionalCharges = (rate?.charges ?? []).filter(
    (charge) => charge.is_active && charge.unit !== "per_overtime_hour",
  );

  const scheduledMaintenance = (venue.maintenance ?? []).filter(
    (row) => row.status === "scheduled",
  );

  return (
    <div className="space-y-4">
      {/* Large image */}
      <div className="relative h-64 w-full overflow-hidden rounded-2xl border-4 border-[#2E5A99] shadow-lg shadow-[#2E5A99]/20 sm:h-80">
        {venue.venue_image ? (
          <img
            src={`${VenueService.getVenueImage(venue.venue_id)}?v=${venue.updated_at}`}
            alt={venue.venue}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center text-white/80"
            style={{ backgroundImage: GRADIENT }}
          >
            <MapPin size={40} />
            <span className="mt-2 text-sm">No venue image</span>
          </div>
        )}

        <span
          className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm ${
            available
              ? "bg-[#DCFCE7] text-[#15803D]"
              : "bg-[#FEE2E2] text-[#B91C1C]"
          }`}
        >
          {available ? "Available" : "Unavailable"}
        </span>
      </div>

      {/* Name */}
      <div className={CARD}>
        <h2 className={`text-xl font-bold ${VALUE}`}>{venue.venue}</h2>

        {venue.description && (
          <p className={`mt-1 text-sm ${MUTED}`}>{venue.description}</p>
        )}
      </div>

      {/* Venue info + PIC */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className={CARD}>
          <SectionTitle
            icon={<MapPin size={18} className="text-[#2E5A99]" />}
            title="Venue Information"
          />

          <div className="space-y-4">
            <InfoRow label="Location">{venue.location}</InfoRow>
            <InfoRow label="Capacity">
              {venue.capacity.toLocaleString()} persons
            </InfoRow>
            <InfoRow label="Resources on record">
              {venue.resources?.length ?? 0} resources
            </InfoRow>
          </div>
        </div>

        {hasPic && (
          <div className={CARD}>
            <SectionTitle
              icon={<UserIcon size={18} className="text-[#2E5A99]" />}
              title="Person in Charge"
            />

            <div className="space-y-4">
              <InfoRow label="Full Name">
                {venue.person_in_charge || "Not assigned"}
              </InfoRow>

              <InfoRow label="Contact Number">
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={14} className="text-[#2E5A99]" />
                  {venue.pic_contact_number || "—"}
                </span>
              </InfoRow>

              <InfoRow label="Email Address">
                <span className="inline-flex items-center gap-1.5 break-all">
                  <Mail size={14} className="shrink-0 text-[#2E5A99]" />
                  {venue.pic_email || "—"}
                </span>
              </InfoRow>
            </div>
          </div>
        )}
      </div>

      {/* FCU Gym policy */}
      {isFcuGymVenue(venue.venue) && (
        <div className={CARD}>
          <SectionTitle
            icon={<Clock size={18} className="text-[#2E5A99]" />}
            title="FCU Gym Policy"
          />

          <div className={`space-y-1.5 text-sm ${MUTED}`}>
            <p>
              Monday, Tuesday, Thursday, and Friday: 6:00 AM–8:00 AM and 4:00
              PM–6:00 PM.
            </p>
            <p>Wednesday and Saturday: 6:00 AM–6:00 PM.</p>
            <p>
              Sunday is not part of this schedule. University-wide activities
              are the exception.
            </p>
            <p>
              Use is first come, first served. Whole-semester and whole-summer
              reservations are strongly discouraged.
            </p>
            <p>
              The group must keep the Gym clean and protect its facilities and
              equipment. Negligent damage is charged to the organization,
              department, or group.
            </p>
          </div>
        </div>
      )}

      {/* Booking rates */}
      <div className={CARD}>
        <SectionTitle
          icon={<Clock size={18} className="text-[#2E5A99]" />}
          title="Booking Rate and Overtime"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InfoRow label="Booking rate">
            {rate
              ? rate.pricing_basis === "hourly"
                ? `${formatRate(rate.hourly_rate ?? 0)} per hour`
                : `${formatRate(rate.daily_rate ?? 0)} per day`
              : "Not yet configured"}
          </InfoRow>

          <InfoRow label="Regular time">
            Monday to Friday, 8:00 AM to 5:00 PM
          </InfoRow>

          <InfoRow label="Overtime">
            {rate
              ? `${formatRate(rate.overtime_rate ?? 0)} per hour on Saturday, Sunday, before 8:00 AM, and from 5:00 PM onward`
              : "Not yet configured"}
          </InfoRow>

          <InfoRow label="Effective date">
            {rate?.effective_from ?? "Not yet configured"}
          </InfoRow>

          <div className="sm:col-span-2">
            <InfoRow label="Overtime note">
              {rate?.overtime_policy ||
                "Monday to Friday, 8:00 AM to 5:00 PM is regular time. Saturday, Sunday, time before 8:00 AM, and time from 5:00 PM onward are overtime."}
            </InfoRow>
          </div>
        </div>

        {overtimeCharges.length > 0 && (
          <div className="mt-4 border-t border-[#E5E8EF] pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#8A97B8]">
              Resource overtime rates
            </p>

            <ul className="space-y-2">
              {overtimeCharges.map((charge) => (
                <li
                  key={`${charge.charge_name}-overtime`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F8FF] px-3 py-2 text-sm"
                >
                  <span className={`font-medium ${VALUE}`}>
                    {charge.charge_name}
                  </span>
                  <span className={`text-xs ${MUTED}`}>
                    {formatRate(charge.amount)} per overtime hour
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Maintenance */}
      {scheduledMaintenance.length > 0 && (
        <div className={CARD}>
          <SectionTitle
            icon={<CalendarClock size={18} className="text-[#2E5A99]" />}
            title="Scheduled Maintenance"
          />

          <ul className="space-y-2">
            {scheduledMaintenance.map((row) => (
              <li
                key={row.maintenance_id}
                className="rounded-xl bg-[#F5F8FF] px-3 py-2 text-sm"
              >
                <p className={`font-medium ${VALUE}`}>{row.reason}</p>
                <p className={`text-xs ${MUTED}`}>
                  {row.range_label
                    ? row.range_label
                    : `${row.date_start.slice(0, 10)} to ${row.date_end.slice(0, 10)}`}
                  {row.notes ? ` · ${row.notes}` : ""}
                </p>
              </li>
            ))}
          </ul>

          <p className="mt-3 text-xs text-[#8A97B8]">
            This venue cannot be booked on these dates.
          </p>
        </div>
      )}

      {/* Resources */}
      {(venue.resources ?? []).length > 0 && (
        <div className={CARD}>
          <SectionTitle
            icon={<Package size={18} className="text-[#2E5A99]" />}
            title="Available Resources"
          />

          <ul className="space-y-2">
            {venue.resources?.map((resource) => (
              <li
                key={resource.resource_id}
                className="rounded-xl bg-[#F5F8FF] px-3 py-2 text-sm"
              >
                <span className={`font-medium ${VALUE}`}>
                  {resource.resource_name}
                </span>
                <span className={MUTED}>
                  {resource.total_quantity !== null
                    ? ` · ${resource.total_quantity.toLocaleString()} available`
                    : ""}
                  {resource.condition !== "not_applicable"
                    ? ` · ${resource.condition.replaceAll("_", " ")}`
                    : ""}
                  {resource.availability_type !== "available"
                    ? ` · ${resource.availability_type.replaceAll("_", " ")}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Additional charges */}
      {additionalCharges.length > 0 && (
        <div className={CARD}>
          <SectionTitle
            icon={<Package size={18} className="text-[#2E5A99]" />}
            title="Additional Charges"
          />

          <ul className="space-y-2">
            {additionalCharges.map((charge) => (
              <li
                key={`${charge.charge_name}-${charge.unit}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F8FF] px-3 py-2 text-sm"
              >
                <span className={`font-medium ${VALUE}`}>
                  {charge.charge_type === "equipment"
                    ? "Equipment"
                    : charge.charge_type === "service"
                      ? "Additional service"
                      : "Additional facility"}
                  {" · "}
                  {charge.charge_name}
                </span>
                <span className={`text-xs ${MUTED}`}>
                  {formatRate(charge.amount)} {charge.unit.replaceAll("_", " ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Facilities */}
      {facilities.length > 0 && (
        <div className={CARD}>
          <SectionTitle
            icon={<Check size={18} className="text-[#2E5A99]" />}
            title="Facilities"
          />

          <div className="flex flex-wrap gap-2">
            {facilities.map((facility, index) => (
              <span
                key={`${facility}-${index}`}
                className="rounded-lg bg-[#E3EBFF] px-2.5 py-1 text-xs font-medium text-[#1F4FC0]"
              >
                {facility}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};