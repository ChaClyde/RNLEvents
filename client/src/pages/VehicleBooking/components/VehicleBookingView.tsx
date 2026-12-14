import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Car,
  UserRound,
  CalendarDays,
  MapPin,
  Users,
  ClipboardList,
  FileText,
  Download,
  Printer,
  Mail,
  Phone,
  Wallet,
  X,
  Search,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";

import type {
  VehicleBooking,
  VehicleBookingDriver,
  VehicleBookingVehicle,
} from "../../../interfaces/VehicleBookingColumns";

import { describeChargeLine } from "../../../interfaces/VehicleBookingHelpers";
import VehicleBookingService from "../../../services/VehicleBookingService";
import LetterPreview from "../../../components/LetterPreview";

import {
  formatVehicleBookingDate,
  formatVehicleBookingTime,
  getVehicleStageLabel,
  getVehicleStatusLabel,
  getVehicleStatusStyle,
  hasVehicleAssignment,
  isAssignmentStage,
} from "../../../interfaces/VehicleBookingHelpers";

/**
 * Ordered approval stages for vehicle bookings, used by the "Approval Progress"
 * stepper. Replace with your real stage keys (same values as
 * booking.approval_stage). If you already export a pipeline constant from
 * VehicleBookingHelpers, import that instead and delete this one.
 */
const VEHICLE_APPROVAL_PIPELINE: string[] = [];

interface VehicleBookingViewProps {
  booking: VehicleBooking;
  isOpen: boolean;
  vehicles?: VehicleBookingVehicle[];
  drivers?: VehicleBookingDriver[];
  canApprove?: boolean;
  canCancel?: boolean;
  canResend?: boolean;
  canAssign?: boolean;
  isActing?: boolean;
  onClose: () => void;
  onApprove: () => void;
  onReject: (remarks: string) => void;
  onReturn?: (reason: string) => void;
  onResend?: () => void;
  onCancelBooking: (reason: string) => void;
  onAssign: (vehicleId: number, driverId: number) => void;
}

interface DropdownOption {
  id: number;
  name: string;
  subtitle?: string;
  details?: string;
  status?: string;
  image?: string;
}

interface SearchableDropdownProps {
  label: string;
  placeholder: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  emptyMessage?: string;
}

const sectionClass =
  "rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900";

const sectionTitleClass =
  "mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white";

const labelClass = "text-xs text-gray-400";

const valueClass =
  "mt-1 break-words text-sm font-semibold text-gray-800 dark:text-gray-200";

const iconClass = "text-[#0095D9]";

const primaryBtn =
  "rounded-xl bg-[#00679E] px-3 py-2 text-sm font-semibold text-white disabled:opacity-40";

const outlineBtn =
  "inline-flex items-center gap-1 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold dark:border-gray-700 dark:text-gray-200";

const SearchableDropdown: React.FC<SearchableDropdownProps> = ({
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  emptyMessage = "No results found.",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedOption = options.find(
    (option) => option.id.toString() === value,
  );

  const filteredOptions = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return options;

    return options.filter((option) =>
      [option.name, option.subtitle, option.details, option.status]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [options, search]);

  useEffect(() => {
    if (!isOpen) setSearch("");
  }, [isOpen]);

  return (
    <div className="relative">
      <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
        {label}
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((previous) => !previous)}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-left text-sm outline-none transition hover:border-[#00679E] focus:border-[#00679E] disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900"
      >
        <span className="flex min-w-0 items-center gap-3">
          {selectedOption?.image ? (
            <img
              src={selectedOption.image}
              alt={selectedOption.name}
              className="h-10 w-10 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#00679E] dark:bg-sky-900/40 dark:text-sky-300">
              {selectedOption ? (
                <span className="font-bold">
                  {selectedOption.name.charAt(0).toUpperCase()}
                </span>
              ) : (
                <Search size={18} />
              )}
            </span>
          )}

          <span className="min-w-0">
            <span
              className={`block truncate font-medium ${
                selectedOption
                  ? "text-gray-800 dark:text-white"
                  : "text-gray-400"
              }`}
            >
              {selectedOption?.name || placeholder}
            </span>

            {selectedOption?.subtitle && (
              <span className="block truncate text-xs text-gray-500">
                {selectedOption.subtitle}
              </span>
            )}
          </span>
        </span>

        <ChevronDown
          size={18}
          className={`shrink-0 text-gray-400 transition ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Close dropdown"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setIsOpen(false)}
          />

          <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900">
            <div className="border-b border-gray-100 p-3 dark:border-gray-800">
              <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 dark:border-gray-700">
                <Search size={16} className="shrink-0 text-gray-400" />

                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search..."
                  className="w-full bg-transparent py-2.5 text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white"
                />
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto p-2">
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-gray-400">
                  {emptyMessage}
                </p>
              ) : (
                filteredOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      onChange(option.id.toString());
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg p-3 text-left transition hover:bg-sky-50 dark:hover:bg-sky-900/20 ${
                      value === option.id.toString()
                        ? "bg-sky-50 dark:bg-sky-900/20"
                        : ""
                    }`}
                  >
                    {option.image ? (
                      <img
                        src={option.image}
                        alt={option.name}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-lg font-bold text-[#00679E] dark:bg-sky-900/40 dark:text-sky-300">
                        {option.name.charAt(0).toUpperCase()}
                      </span>
                    )}

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-gray-800 dark:text-white">
                        {option.name}
                      </span>

                      {option.subtitle && (
                        <span className="mt-0.5 block truncate text-xs text-gray-500">
                          {option.subtitle}
                        </span>
                      )}

                      {option.details && (
                        <span className="mt-0.5 block truncate text-xs text-gray-400">
                          {option.details}
                        </span>
                      )}
                    </span>

                    {option.status && (
                      <span className="shrink-0 rounded-full bg-gray-100 px-2 py-1 text-[10px] font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {option.status}
                      </span>
                    )}

                    {value === option.id.toString() && (
                      <CheckCircle2
                        size={17}
                        className="shrink-0 text-[#0095D9]"
                      />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

type ApprovalRow = NonNullable<VehicleBooking["approvals"]>[number];

function stageDecision(approvals: ApprovalRow[], stage: string) {
  const rows = approvals.filter((row) => row.approval_stage === stage);
  return rows[rows.length - 1];
}

function approverLabel(approval: ApprovalRow) {
  return (
    approval.approver?.name ||
    [approval.approver?.first_name, approval.approver?.last_name]
      .filter(Boolean)
      .join(" ") ||
    `User #${approval.approver_user_id}`
  );
}

const VehicleBookingView: React.FC<VehicleBookingViewProps> = ({
  booking,
  isOpen,
  vehicles = [],
  drivers = [],
  canApprove = false,
  canCancel = false,
  canResend = false,
  canAssign = false,
  isActing = false,
  onClose,
  onApprove,
  onReject,
  onReturn,
  onResend,
  onCancelBooking,
  onAssign,
}) => {
  const approvals = booking.approvals ?? [];
  const letter = booking.attachments?.[0] ?? null;
  const currentIndex = VEHICLE_APPROVAL_PIPELINE.findIndex(
    (stage) => stage === booking.approval_stage,
  );

  const [vehicleId, setVehicleId] = useState(
    booking.vehicle_id?.toString() ?? "",
  );
  const [driverId, setDriverId] = useState(booking.driver_id?.toString() ?? "");
  const [remarks, setRemarks] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [vehicleImages, setVehicleImages] = useState<Record<number, string>>(
    {},
  );
  const [slipError, setSlipError] = useState("");

  const openBlob = (
    data: BlobPart,
    filename: string,
    mode: "download" | "print",
    mime: string,
  ) => {
    const url = URL.createObjectURL(new Blob([data], { type: mime }));

    if (mode === "download") {
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    const popup = window.open(url);
    popup?.addEventListener("load", () => popup.print());
  };

  const openSlip = async (mode: "preview" | "download" | "print") => {
    setSlipError("");

    try {
      const response =
        mode === "download"
          ? await VehicleBookingService.downloadSlip(booking.vehicle_booking_id)
          : await VehicleBookingService.previewSlip(booking.vehicle_booking_id);

      if (mode === "preview") {
        const url = URL.createObjectURL(
          new Blob([response.data], { type: "application/pdf" }),
        );
        window.open(url);
        return;
      }

      openBlob(
        response.data,
        `FCU-Vehicle-Booking-Slip-${booking.vehicle_booking_id}.pdf`,
        mode,
        "application/pdf",
      );
    } catch {
      setSlipError("Unable to open the booking slip.");
    }
  };

  // Reset form state when a different booking is shown.
  useEffect(() => {
    setVehicleId(booking.vehicle_id?.toString() ?? "");
    setDriverId(booking.driver_id?.toString() ?? "");
    setRemarks("");
    setCancelReason("");
    setSlipError("");
  }, [booking]);

  // Load protected vehicle images.
  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];

    const loadImages = async () => {
      const vehiclesWithImages = vehicles.filter(
        (vehicle) => vehicle.image_path,
      );

      if (vehiclesWithImages.length === 0) {
        if (active) setVehicleImages({});
        return;
      }

      const results = await Promise.allSettled(
        vehiclesWithImages.map(async (vehicle) => ({
          id: vehicle.vehicle_id,
          url: await VehicleBookingService.getVehicleImage(vehicle.vehicle_id),
        })),
      );

      if (!active) {
        results.forEach((result) => {
          if (result.status === "fulfilled") {
            URL.revokeObjectURL(result.value.url);
          }
        });
        return;
      }

      const images: Record<number, string> = {};

      results.forEach((result) => {
        if (result.status === "fulfilled") {
          images[result.value.id] = result.value.url;
          createdUrls.push(result.value.url);
        }
      });

      setVehicleImages(images);
    };

    void loadImages();

    return () => {
      active = false;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [vehicles]);

  // Close modal using Escape key.
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isActing) onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, isActing, onClose]);

  const vehicleOptions: DropdownOption[] = vehicles.map((vehicle) => ({
    id: vehicle.vehicle_id,
    name: vehicle.vehicle_name || `Vehicle ${vehicle.vehicle_id}`,
    subtitle: vehicle.plate_number || "No plate number",
    details: [
      vehicle.vehicle_type,
      vehicle.capacity ? `${vehicle.capacity} seats` : null,
      vehicle.availability_message,
    ]
      .filter(Boolean)
      .join(" · "),
    status:
      vehicle.availability_status || vehicle.status || "Status unavailable",
    image: vehicleImages[vehicle.vehicle_id],
  }));

  const driverOptions: DropdownOption[] = drivers.map((driver) => ({
    id: driver.driver_id,
    name: driver.driver_name || `Driver ${driver.driver_id}`,
  }));

  const assignmentRequired = isAssignmentStage(
    booking.approval_stage,
    Boolean(booking.emergency_bypass),
  );
  const assignmentComplete = hasVehicleAssignment(booking);

  const isPending = booking.status === "pending";
  const canShowApprovalActions = canApprove && isPending;

  const approvalDisabled =
    isActing || !isPending || (assignmentRequired && !assignmentComplete);

  const canShowCancellation =
    canCancel && (booking.status === "pending" || booking.status === "approved");

  const handleAssign = () => {
    const selectedVehicle = Number(vehicleId);
    const selectedDriver = Number(driverId);

    if (!selectedVehicle || !selectedDriver) {
      toast.error("Select both a vehicle and a driver.");
      return;
    }

    onAssign(selectedVehicle, selectedDriver);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={() => {
        if (!isActing) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vehicle-booking-view-title"
        className="flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-gray-50 shadow-2xl dark:bg-gray-950"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] px-6 py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white/70">
                Vehicle Booking #{booking.vehicle_booking_id}
              </p>

              <h2
                id="vehicle-booking-view-title"
                className="mt-1 text-xl font-bold text-white"
              >
                {booking.purpose}
              </h2>

              <p className="mt-2 flex items-center gap-1.5 text-sm text-white/90">
                <MapPin size={15} className="shrink-0" />
                <span className="truncate">{booking.destination}</span>
              </p>
            </div>

            <div className="flex shrink-0 items-start gap-2">
              <span
                className={`rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm ${getVehicleStatusStyle(
                  booking.status,
                )}`}
              >
                {getVehicleStatusLabel(booking.status)}
              </span>

              <button
                type="button"
                onClick={onClose}
                disabled={isActing}
                className="rounded-lg p-1.5 text-white transition hover:bg-white/20 disabled:opacity-50"
                aria-label="Close"
              >
                <X size={21} />
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* Booking slip */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <FileText className={iconClass} size={20} />
              Vehicle Booking Slip
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Printable record of this booking and its approval history.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void openSlip("preview")}
                className={primaryBtn}
              >
                Preview slip
              </button>
              <button
                type="button"
                onClick={() => void openSlip("download")}
                className={outlineBtn}
              >
                <Download size={14} /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => void openSlip("print")}
                className={outlineBtn}
              >
                <Printer size={14} /> Print slip
              </button>
            </div>
            {slipError ? (
              <p className="mt-2 text-sm text-red-600">{slipError}</p>
            ) : null}
          </section>

          {/* Approval progress */}
          {VEHICLE_APPROVAL_PIPELINE.length > 0 && (
            <section className={sectionClass}>
              <h3 className={sectionTitleClass}>
                <CheckCircle2 className={iconClass} size={20} />
                Approval Progress
              </h3>

              <ol className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                {VEHICLE_APPROVAL_PIPELINE.map((stage, index) => {
                  const decided = stageDecision(approvals, stage);
                  const isCurrent = isPending && booking.approval_stage === stage;
                  const rejected =
                    decided?.action === "rejected" ||
                    (booking.status === "rejected" &&
                      booking.approval_stage === stage);
                  const approved =
                    booking.status === "approved" &&
                    currentIndex >= 0 &&
                    index <= currentIndex;
                  const completed =
                    !rejected &&
                    (decided?.action === "approved" ||
                      approved ||
                      (isPending && currentIndex >= 0 && index < currentIndex));
                  const state = rejected
                    ? "rejected"
                    : approved && index === currentIndex
                      ? "approved"
                      : completed
                        ? "completed"
                        : isCurrent
                          ? "current"
                          : "pending";

                  return (
                    <li
                      key={stage}
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        state === "rejected"
                          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
                          : state === "completed" || state === "approved"
                            ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-300"
                            : state === "current"
                              ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300"
                              : "border-gray-200 text-gray-500 dark:border-gray-700"
                      }`}
                    >
                      <p className="font-semibold">Step {index + 1}</p>
                      <p className="mt-1 leading-snug">
                        {getVehicleStageLabel(stage)}
                      </p>
                      <p className="mt-1 capitalize">{state}</p>
                      {decided?.created_at && (
                        <p className="mt-1">
                          {new Date(decided.created_at).toLocaleString()}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {/* Trip details */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <MapPin className={iconClass} size={20} />
              Trip Details
            </h3>

            <div className="space-y-4">
              <div>
                <p className={labelClass}>Destination</p>
                <p className={valueClass}>{booking.destination}</p>
                {booking.destination_address && (
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {booking.destination_address}
                  </p>
                )}
              </div>

              <div>
                <p className={labelClass}>Purpose</p>
                <p className={valueClass}>{booking.purpose}</p>
              </div>

              <div>
                <p className={labelClass}>Remarks</p>
                <p className={valueClass}>{booking.remarks || "—"}</p>
              </div>
            </div>
          </section>

          {/* Schedule */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <CalendarDays className={iconClass} size={20} />
              Travel Schedule
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className={labelClass}>Departure Date</p>
                <p className={valueClass}>
                  {formatVehicleBookingDate(booking.travel_date)}
                </p>
              </div>

              <div>
                <p className={labelClass}>Departure Time</p>
                <p className={valueClass}>
                  {formatVehicleBookingTime(booking.departure_time)}
                </p>
              </div>

              <div>
                <p className={labelClass}>Return Date</p>
                <p className={valueClass}>
                  {formatVehicleBookingDate(booking.expected_return_date)}
                </p>
              </div>

              <div>
                <p className={labelClass}>Return Time</p>
                <p className={valueClass}>
                  {formatVehicleBookingTime(booking.expected_return_time)}
                </p>
              </div>
            </div>
          </section>

          {/* Passengers */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <Users className={iconClass} size={20} />
              Passengers
            </h3>

            <p className={labelClass}>Passenger Count</p>
            <p className={valueClass}>{booking.passenger_count} passenger(s)</p>

            <p className={`${labelClass} mt-4`}>Passenger Details</p>
            <p className={`${valueClass} whitespace-pre-line`}>
              {booking.passenger_details || "—"}
            </p>
          </section>

          {/* Vehicle and driver */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <Car className={iconClass} size={20} />
              Vehicle and Driver Assignment
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className={labelClass}>Assigned Vehicle</p>
                <p className={valueClass}>
                  {booking.vehicle?.vehicle_name || "Not assigned"}
                  {booking.vehicle?.plate_number
                    ? ` (${booking.vehicle.plate_number})`
                    : ""}
                </p>
              </div>

              <div>
                <p className={labelClass}>Assigned Driver</p>
                <p className={valueClass}>
                  {booking.driver?.driver_name || "Not assigned"}
                </p>
              </div>
            </div>

            {assignmentRequired && canAssign && isPending && (
              <div className="mt-5 rounded-xl border border-sky-100 bg-sky-50 p-4 dark:border-sky-900/50 dark:bg-sky-900/10">
                <h4 className="font-semibold text-[#003B5C] dark:text-sky-300">
                  Assign Vehicle and Driver
                </h4>

                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                  Select a vehicle and a driver for this booking.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <SearchableDropdown
                    label="Select Vehicle"
                    placeholder="Choose a vehicle"
                    value={vehicleId}
                    options={vehicleOptions}
                    onChange={setVehicleId}
                    disabled={isActing}
                    emptyMessage="No vehicles found."
                  />

                  <SearchableDropdown
                    label="Select Driver"
                    placeholder="Choose a driver"
                    value={driverId}
                    options={driverOptions}
                    onChange={setDriverId}
                    disabled={isActing}
                    emptyMessage="No drivers found."
                  />
                </div>

                <button
                  type="button"
                  disabled={isActing}
                  onClick={handleAssign}
                  className={`${primaryBtn} mt-4`}
                >
                  {isActing ? "Assigning..." : "Save assignment"}
                </button>
              </div>
            )}

            {assignmentRequired && !assignmentComplete && (
              <p className="mt-4 text-sm text-amber-600 dark:text-amber-400">
                Vehicle and driver assignment is required before approval.
              </p>
            )}
          </section>

          {/* Charges */}
          {booking.charge_lines && booking.charge_lines.length > 0 && (
            <section className={sectionClass}>
              <h3 className={sectionTitleClass}>
                <Wallet className={iconClass} size={20} />
                Charge
              </h3>

              <div className="space-y-3">
                {booking.charge_lines.map((line) => (
                  <div key={line.id}>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                      {line.label}
                    </p>
                    {describeChargeLine(line).map((row) => (
                      <p key={row} className={labelClass}>
                        {row}
                      </p>
                    ))}
                  </div>
                ))}

                <p className="font-semibold text-gray-900 dark:text-white">
                  Total ₱{Number(booking.charge_total ?? 0).toFixed(2)}
                </p>
              </div>
            </section>
          )}

          {/* Letter of request */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <FileText className={iconClass} size={20} />
              Letter of Request
            </h3>

            {letter ? (
              <LetterPreview
                sourceKey={`${booking.vehicle_booking_id}-${letter.attachment_id}`}
                filename={letter.original_filename}
                mimeType={letter.mime_type}
                fileSize={letter.file_size}
                load={async () => {
                  const response = await VehicleBookingService.previewLetter(
                    booking.vehicle_booking_id,
                    letter.attachment_id,
                  );
                  return new Blob([response.data], {
                    type: letter.mime_type || response.data.type || "application/pdf",
                  });
                }}
              />
            ) : (
              <p className="text-sm text-gray-500">No letter was attached.</p>
            )}
          </section>

          {/* Requestor */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <UserRound className={iconClass} size={20} />
              Requestor Information
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className={labelClass}>Requested By</p>
                <p className={valueClass}>{booking.requested_by}</p>
              </div>

              <div>
                <p className={labelClass}>Requesting Office</p>
                <p className={valueClass}>
                  {booking.office?.office_name ?? "Not available"}
                </p>
              </div>

              <div className="min-w-0">
                <p className={labelClass}>Email</p>
                <p className={`${valueClass} flex items-center gap-2 break-all`}>
                  <Mail size={14} className="shrink-0 text-[#0095D9]" />
                  {booking.email}
                </p>
              </div>

              <div>
                <p className={labelClass}>Contact Number</p>
                <p className={`${valueClass} flex items-center gap-2`}>
                  <Phone size={14} className="shrink-0 text-[#0095D9]" />
                  {booking.tel_number || "—"}
                </p>
              </div>
            </div>
          </section>

          {/* Approval history */}
          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <ClipboardList className={iconClass} size={20} />
              Approval History
            </h3>

            <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className={labelClass}>Status</p>
                <span
                  className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${getVehicleStatusStyle(
                    booking.status,
                  )}`}
                >
                  {getVehicleStatusLabel(booking.status)}
                </span>
              </div>

              <div>
                <p className={labelClass}>Current Approval Stage</p>
                <p className={valueClass}>
                  {isPending
                    ? getVehicleStageLabel(booking.approval_stage)
                    : getVehicleStatusLabel(booking.status)}
                </p>
              </div>
            </div>

            {approvals.length > 0 ? (
              <ol className="space-y-3">
                {approvals.map((approval) => (
                  <li
                    key={approval.vehicle_booking_approval_id}
                    className="rounded-xl border border-gray-100 p-3 text-sm dark:border-gray-800"
                  >
                    <p className="flex items-center gap-2 font-semibold text-gray-800 dark:text-gray-200">
                      {approval.action === "approved" ? (
                        <CheckCircle2 size={16} className="text-green-600" />
                      ) : (
                        <XCircle size={16} className="text-red-600" />
                      )}
                      {approval.action === "approved" ? "Approved" : "Rejected"}{" "}
                      · {getVehicleStageLabel(approval.approval_stage)}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {approverLabel(approval)} ·{" "}
                      {new Date(approval.created_at).toLocaleString()}
                    </p>

                    {approval.remarks && (
                      <p className="mt-2 text-gray-600 dark:text-gray-300">
                        {approval.remarks}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-gray-400">
                No approval decisions have been recorded yet.
              </p>
            )}

            {booking.status === "rejected" && booking.approval_remarks && (
              <div className="mt-4 rounded-xl bg-red-50 p-3 dark:bg-red-900/10">
                <p className={labelClass}>Rejection Remarks</p>
                <p className="mt-1 text-sm text-red-700 dark:text-red-300">
                  {booking.approval_remarks}
                </p>
              </div>
            )}

            {booking.status === "cancelled" && booking.cancellation_reason && (
              <div className="mt-4 rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
                <p className={labelClass}>Cancellation Reason</p>
                <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
                  {booking.cancellation_reason}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Footer actions */}
        <div className="space-y-3 border-t border-gray-200 bg-white px-5 py-4 dark:border-gray-700 dark:bg-gray-900 sm:px-6">
          {canShowApprovalActions && (
            <div className="space-y-2">
              {assignmentRequired && !assignmentComplete && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Assign both a vehicle and a driver before approving.
                </p>
              )}

              <label className="text-xs font-semibold text-gray-500">
                Remarks (required to reject or return)
              </label>
              <textarea
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
                rows={2}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-sm outline-none focus:border-[#0095D9] dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                placeholder="Add remarks for this decision"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={isActing || !remarks.trim()}
                  onClick={() => onReturn?.(remarks.trim())}
                  className="rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-800 disabled:opacity-40"
                >
                  Return
                </button>
                <button
                  type="button"
                  disabled={isActing || !remarks.trim()}
                  onClick={() => onReject(remarks.trim())}
                  className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 disabled:opacity-40"
                >
                  Reject
                </button>
                <button
                  type="button"
                  disabled={approvalDisabled}
                  onClick={onApprove}
                  className="rounded-xl bg-[#00679E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  {isActing ? "Processing..." : "Approve current stage"}
                </button>
              </div>
            </div>
          )}

          {canResend && (
            <div className="space-y-2 rounded-xl border border-orange-200 bg-orange-50 p-4">
              <p className="text-sm font-semibold text-orange-800">
                Returned for correction
              </p>
              <p className="text-sm text-orange-800">
                {booking.return_reason ||
                  booking.approval_remarks ||
                  "Update the booking, then send it back for approval."}
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => onResend?.()}
                  className="rounded-xl bg-[#00679E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Resend
                </button>
              </div>
            </div>
          )}

          {canShowCancellation && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-500">
                Cancellation reason
              </label>
              <textarea
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                rows={2}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-sm outline-none focus:border-[#0095D9] dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                placeholder="Explain why this booking is being cancelled"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isActing || !cancelReason.trim()}
                  onClick={() => onCancelBooking(cancelReason.trim())}
                  className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 disabled:opacity-40 dark:text-gray-200"
                >
                  Cancel booking
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isActing}
              className="rounded-xl bg-gray-100 px-6 py-2.5 text-sm font-semibold text-gray-700 disabled:opacity-50 dark:bg-gray-800 dark:text-gray-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleBookingView;