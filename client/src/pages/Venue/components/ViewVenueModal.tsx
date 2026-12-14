import { useEffect, useState, type FC, type ReactNode } from "react";
import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  MapPin,
  Users,
  Package,
  Download,
  CircleCheck,
  CircleX,
  Clock,
  Calendar,
  CalendarClock,
  Check,
  Mail,
  Phone,
  User as UserIcon,
  Building2,
} from "lucide-react";

import VenueService from "../../../services/VenueService";
import type { VenueColumns } from "../../../interfaces/VenueColumns";

interface ViewVenueModalProps {
  isOpen: boolean;
  onClose: () => void;
  venue: VenueColumns | null;
}

// Palette shared with the User modals
const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD_BASE =
  "rounded-2xl border border-[#C9D6EE] bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const MUTED = "text-[#5B6678]";
const VALUE = "text-[#112138]";
const HEADING = "text-[#112138]";

// ============================================================
// TYPES + HELPERS
// ============================================================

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

const DEFAULT_OVERTIME_NOTE =
  "Monday to Friday, 8:00 AM to 5:00 PM is regular time. Saturday, Sunday, time before 8:00 AM, and time from 5:00 PM onward are overtime.";

// Display format (uses the peso sign)
const formatRate = (rate: number | string | null | undefined) =>
  Number(rate || 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  });

// PDF-safe format (the built-in helvetica font cannot draw the peso sign)
const formatRatePdf = (rate: number | string | null | undefined) =>
  `PHP ${Number(rate || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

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

const formatDate = (
  dateValue: string | null | undefined,
  includeTime = false,
): string => {
  if (!dateValue) return "—";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...(includeTime && {
      hour: "2-digit",
      minute: "2-digit",
    }),
  });
};

const isFcuGymVenue = (name?: string | null) => {
  const normalized = (name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

  return normalized === "fcu gym" || normalized === "gym";
};

const FCU_GYM_POLICY = [
  "Monday, Tuesday, Thursday, and Friday: 6:00 AM–8:00 AM and 4:00 PM–6:00 PM.",
  "Wednesday and Saturday: 6:00 AM–6:00 PM.",
  "Sunday is not part of this schedule. University-wide activities are the exception.",
  "Use is first come, first served. Whole-semester and whole-summer reservations are strongly discouraged.",
  "The group must keep the Gym clean and protect its facilities and equipment. Negligent damage is charged to the organization, department, or group.",
];

const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className={`font-semibold ${HEADING}`}>{title}</h3>
  </div>
);

const InfoRow: FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div>
    <p className={MUTED}>{label}</p>
    <p className={`font-medium ${VALUE}`}>{children}</p>
  </div>
);

// ============================================================
// MODAL
// ============================================================

const ViewVenueModal: FC<ViewVenueModalProps> = ({
  isOpen,
  onClose,
  venue,
}) => {
  const [rates, setRates] = useState<BookingRate[]>([]);
  const venueId = venue?.venue_id;

  // Load booking rates whenever the modal opens for a venue
  useEffect(() => {
    if (!isOpen || venueId === undefined) return;

    let cancelled = false;

    // Clear the previous venue's rates while the new ones load
    setRates([]);

    VenueService.loadRates(venueId)
      .then((response) => {
        if (!cancelled) setRates(response.data.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setRates([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, venueId]);

  if (!isOpen || !venue) return null;

  const available = (venue.status ?? "").toLowerCase() === "available";
  const facilities = venue.facilities ?? [];
  const resources = venue.resources ?? [];
  const rate = activeRate(rates);

  const hasPic =
    venue.person_in_charge || venue.pic_contact_number || venue.pic_email;

  const overtimeCharges = (rate?.charges ?? []).filter(
    (charge) => charge.is_active && charge.unit === "per_overtime_hour",
  );

  const additionalCharges = (rate?.charges ?? []).filter(
    (charge) => charge.is_active && charge.unit !== "per_overtime_hour",
  );

  const scheduledMaintenance = (venue.maintenance ?? []).filter(
    (row) => row.status === "scheduled",
  );

  const bookingRateLabel = rate
    ? rate.pricing_basis === "hourly"
      ? `${formatRate(rate.hourly_rate)} per hour`
      : `${formatRate(rate.daily_rate)} per day`
    : "Not yet configured";

  const overtimeLabel = rate
    ? `${formatRate(rate.overtime_rate)} per hour on Saturday, Sunday, before 8:00 AM, and from 5:00 PM onward`
    : "Not yet configured";

  const chargeTypeLabel = (type?: string) =>
    type === "equipment"
      ? "Equipment"
      : type === "service"
        ? "Additional service"
        : "Additional facility";

  const maintenanceRange = (row: (typeof scheduledMaintenance)[number]) =>
    row.range_label
      ? row.range_label
      : `${row.date_start.slice(0, 10)} to ${row.date_end.slice(0, 10)}`;

  // Export venue details to PDF
  const handleExportPDF = () => {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const tableBase = {
      theme: "grid" as const,
      styles: {
        fontSize: 9,
        cellPadding: 3,
        overflow: "linebreak" as const,
      },
      columnStyles: {
        0: {
          cellWidth: 65,
          fontStyle: "bold" as const,
          textColor: [70, 70, 70] as [number, number, number],
        },
        1: {
          cellWidth: 115,
          textColor: [40, 40, 40] as [number, number, number],
        },
      },
    };

    const getFinalY = (fallback: number) =>
      (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY ?? fallback;

    // Header (#101F35)
    doc.setFillColor(16, 31, 53);
    doc.rect(0, 0, 210, 35, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text("VENUE DETAILS REPORT", 105, 15, { align: "center" });

    // Subtitle in accent yellow (#FFB800)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(255, 184, 0);
    doc.text("FilSched - Venue Management System", 105, 23, {
      align: "center",
    });

    // Venue name
    doc.setTextColor(50, 50, 50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(venue.venue, 14, 47, { maxWidth: 120 });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(91, 102, 120);
    doc.text(`Location: ${venue.location}`, 14, 54, { maxWidth: 120 });

    // Venue status
    doc.setTextColor(50, 50, 50);
    doc.setFont("helvetica", "bold");
    doc.text("VENUE STATUS", 145, 47);

    doc.setFont("helvetica", "normal");
    if (available) {
      doc.setTextColor(21, 128, 61);
    } else {
      doc.setTextColor(185, 28, 28);
    }
    doc.text(available ? "AVAILABLE" : "UNAVAILABLE", 145, 54);

    doc.setTextColor(50, 50, 50);

    // Venue information
    const venueFields: string[][] = [
      ["Venue Name", venue.venue],
      ["Location", venue.location],
      ["Capacity", `${venue.capacity.toLocaleString()} persons`],
      ["Status", available ? "Available" : "Unavailable"],
      ["Resources on Record", String(resources.length)],
      ["Description", venue.description || "—"],
      ["Last Updated", formatDate(venue.updated_at, true)],
    ];

    autoTable(doc, {
      ...tableBase,
      startY: 63,
      head: [["VENUE INFORMATION", "DETAILS"]],
      body: venueFields,
      headStyles: {
        fillColor: [46, 90, 153],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

    // Person in charge
    if (hasPic) {
      autoTable(doc, {
        ...tableBase,
        startY: getFinalY(63) + 8,
        head: [["PERSON IN CHARGE", "DETAILS"]],
        body: [
          ["Full Name", venue.person_in_charge || "Not assigned"],
          ["Contact Number", venue.pic_contact_number || "—"],
          ["Email Address", venue.pic_email || "—"],
        ],
        headStyles: {
          fillColor: [16, 31, 53],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
      });
    }

    // FCU Gym policy
    if (isFcuGymVenue(venue.venue)) {
      autoTable(doc, {
        ...tableBase,
        startY: getFinalY(63) + 8,
        head: [["FCU GYM POLICY"]],
        body: FCU_GYM_POLICY.map((line) => [line]),
        columnStyles: { 0: { cellWidth: 180 } },
        headStyles: {
          fillColor: [46, 90, 153],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
      });
    }

    // Booking rate and overtime
    autoTable(doc, {
      ...tableBase,
      startY: getFinalY(63) + 8,
      head: [["BOOKING RATE AND OVERTIME", "DETAILS"]],
      body: [
        [
          "Booking Rate",
          rate
            ? rate.pricing_basis === "hourly"
              ? `${formatRatePdf(rate.hourly_rate)} per hour`
              : `${formatRatePdf(rate.daily_rate)} per day`
            : "Not yet configured",
        ],
        ["Regular Time", "Monday to Friday, 8:00 AM to 5:00 PM"],
        [
          "Overtime",
          rate
            ? `${formatRatePdf(rate.overtime_rate)} per hour on Saturday, Sunday, before 8:00 AM, and from 5:00 PM onward`
            : "Not yet configured",
        ],
        ["Effective Date", rate?.effective_from ?? "Not yet configured"],
        ["Overtime Note", rate?.overtime_policy || DEFAULT_OVERTIME_NOTE],
      ],
      headStyles: {
        fillColor: [16, 31, 53],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

    // Resource overtime rates
    if (overtimeCharges.length > 0) {
      autoTable(doc, {
        ...tableBase,
        startY: getFinalY(63) + 8,
        head: [["RESOURCE OVERTIME RATES", "RATE"]],
        body: overtimeCharges.map((charge) => [
          charge.charge_name,
          `${formatRatePdf(charge.amount)} per overtime hour`,
        ]),
        headStyles: {
          fillColor: [46, 90, 153],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
      });
    }

    // Additional charges
    if (additionalCharges.length > 0) {
      autoTable(doc, {
        ...tableBase,
        startY: getFinalY(63) + 8,
        head: [["ADDITIONAL CHARGES", "RATE"]],
        body: additionalCharges.map((charge) => [
          `${chargeTypeLabel(charge.charge_type)} - ${charge.charge_name}`,
          `${formatRatePdf(charge.amount)} ${charge.unit.replaceAll("_", " ")}`,
        ]),
        headStyles: {
          fillColor: [16, 31, 53],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
      });
    }

    // Resources
    if (resources.length > 0) {
      autoTable(doc, {
        ...tableBase,
        startY: getFinalY(63) + 8,
        head: [["AVAILABLE RESOURCES", "DETAILS"]],
        body: resources.map((resource) => {
          const details = [
            resource.total_quantity !== null
              ? `${resource.total_quantity.toLocaleString()} available`
              : "",
            resource.condition !== "not_applicable"
              ? resource.condition.replaceAll("_", " ")
              : "",
            resource.availability_type !== "available"
              ? resource.availability_type.replaceAll("_", " ")
              : "",
          ].filter(Boolean);

          return [resource.resource_name, details.join(" | ") || "—"];
        }),
        headStyles: {
          fillColor: [46, 90, 153],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
      });
    }

    // Scheduled maintenance
    if (scheduledMaintenance.length > 0) {
      autoTable(doc, {
        ...tableBase,
        startY: getFinalY(63) + 8,
        head: [["SCHEDULED MAINTENANCE", "DATES"]],
        body: scheduledMaintenance.map((row) => [
          row.reason,
          `${maintenanceRange(row)}${row.notes ? ` (${row.notes})` : ""}`,
        ]),
        headStyles: {
          fillColor: [16, 31, 53],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
      });
    }

    // Facilities
    if (facilities.length > 0) {
      autoTable(doc, {
        ...tableBase,
        startY: getFinalY(63) + 8,
        head: [["FACILITIES"]],
        body: [[facilities.join(", ")]],
        columnStyles: { 0: { cellWidth: 180 } },
        headStyles: {
          fillColor: [46, 90, 153],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
      });
    }

    // Footer
    const pageCount = doc.getNumberOfPages();

    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);

      doc.text(`Generated on ${new Date().toLocaleString("en-PH")}`, 14, 287);

      doc.text(`Page ${page} of ${pageCount}`, 196, 287, { align: "right" });
    }

    const safeName = venue.venue.replace(/[^a-zA-Z0-9_-]/g, "_");

    doc.save(`${safeName}_venue_details.pdf`);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} showCloseButton>
      <div className="max-h-[85vh] space-y-6 overflow-y-auto pr-1">
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <Building2 className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white">Venue Details</h1>

              <p className="mt-1 text-sm text-white/80">
                Complete information, rates, and availability.
              </p>
            </div>
          </div>
        </div>

        {/* Image + Name Section */}
        <div className={`${CARD_BASE} p-6`}>
          <div className="flex flex-col items-center">
            {venue.venue_image ? (
              <img
                src={`${VenueService.getVenueImage(venue.venue_id)}?v=${venue.updated_at}`}
                alt={venue.venue}
                className="h-48 w-full rounded-2xl border-4 border-[#2E5A99] object-cover shadow-lg shadow-[#2E5A99]/20 sm:h-64"
              />
            ) : (
              <div
                className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border-4 border-white text-white/80 shadow-lg sm:h-64"
                style={{ backgroundImage: GRADIENT }}
              >
                <MapPin size={40} />
                <span className="mt-2 text-sm">No venue image</span>
              </div>
            )}

            <h2 className={`mt-4 text-center text-xl font-bold ${HEADING}`}>
              {venue.venue}
            </h2>

            <p className={`flex items-center gap-1 text-center ${MUTED}`}>
              <MapPin size={14} className="shrink-0 text-[#2E5A99]" />
              {venue.location}
            </p>

            {venue.description && (
              <p className={`mt-2 max-w-xl text-center text-sm ${MUTED}`}>
                {venue.description}
              </p>
            )}

            {/* Venue Status */}
            <div className="mt-3">
              {available ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#B7E8C6] bg-[#DCFCE7] px-4 py-1 text-xs font-medium text-[#15803D]">
                  <CircleCheck size={14} />
                  AVAILABLE
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-1 text-xs font-medium text-[#B91C1C]">
                  <CircleX size={14} />
                  UNAVAILABLE
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Venue Info + Person in Charge */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<MapPin size={18} className="text-[#2E5A99]" />}
              title="Venue Information"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Location">{venue.location}</InfoRow>

              <InfoRow label="Capacity">
                <span className="inline-flex items-center gap-1.5">
                  <Users size={14} className="text-[#2E5A99]" />
                  {venue.capacity.toLocaleString()} persons
                </span>
              </InfoRow>

              <InfoRow label="Resources on Record">
                <span className="inline-flex items-center gap-1.5">
                  <Package size={14} className="text-[#2E5A99]" />
                  {resources.length}{" "}
                  {resources.length === 1 ? "resource" : "resources"}
                </span>
              </InfoRow>
            </div>
          </div>

          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<UserIcon size={18} className="text-[#2E5A99]" />}
              title="Person in Charge"
            />

            {hasPic ? (
              <div className="space-y-4 text-sm">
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
            ) : (
              <p className={`text-sm ${MUTED}`}>
                No person in charge assigned.
              </p>
            )}
          </div>
        </div>

        {/* FCU Gym policy */}
        {isFcuGymVenue(venue.venue) && (
          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<Clock size={18} className="text-[#2E5A99]" />}
              title="FCU Gym Policy"
            />

            <div className={`space-y-1.5 text-sm ${MUTED}`}>
              {FCU_GYM_POLICY.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
        )}

        {/* Booking Rate and Overtime */}
        <div className={`${CARD_BASE} p-5`}>
          <SectionTitle
            icon={<Clock size={18} className="text-[#2E5A99]" />}
            title="Booking Rate and Overtime"
          />

          <div className="grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
            <InfoRow label="Booking Rate">{bookingRateLabel}</InfoRow>

            <InfoRow label="Regular Time">
              Monday to Friday, 8:00 AM to 5:00 PM
            </InfoRow>

            <InfoRow label="Overtime">{overtimeLabel}</InfoRow>

            <InfoRow label="Effective Date">
              {rate?.effective_from ?? "Not yet configured"}
            </InfoRow>

            <div className="sm:col-span-2">
              <InfoRow label="Overtime Note">
                {rate?.overtime_policy || DEFAULT_OVERTIME_NOTE}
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

        {/* Scheduled Maintenance */}
        {scheduledMaintenance.length > 0 && (
          <div className={`${CARD_BASE} p-5`}>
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
                    {maintenanceRange(row)}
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

        {/* Available Resources */}
        {resources.length > 0 && (
          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<Package size={18} className="text-[#2E5A99]" />}
              title="Available Resources"
            />

            <ul className="space-y-2">
              {resources.map((resource) => (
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

        {/* Additional Charges */}
        {additionalCharges.length > 0 && (
          <div className={`${CARD_BASE} p-5`}>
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
                    {chargeTypeLabel(charge.charge_type)}
                    {" · "}
                    {charge.charge_name}
                  </span>
                  <span className={`text-xs ${MUTED}`}>
                    {formatRate(charge.amount)}{" "}
                    {charge.unit.replaceAll("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Facilities */}
        {facilities.length > 0 && (
          <div className={`${CARD_BASE} p-5`}>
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

        {/* Last Updated */}
        <div className={`${CARD_BASE} p-5`}>
          <SectionTitle
            icon={<Calendar size={18} className="text-[#2E5A99]" />}
            title="Last Updated"
          />

          <p className={`text-sm ${VALUE}`}>{formatDate(venue.updated_at)}</p>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <CloseButton label="Close" onClose={onClose} />

          <button
            type="button"
            onClick={handleExportPDF}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[#FFB800] px-5 py-3 text-sm font-bold text-[#112138] transition-all hover:bg-[#E5A500] hover:shadow-lg hover:shadow-[#FFB800]/30"
          >
            <Download size={16} />
            Export PDF
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ViewVenueModal;