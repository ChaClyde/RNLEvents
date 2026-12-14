import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FiClipboard,
  FiX,
  FiMapPin,
  FiCheck,
  FiCheckCircle,
  FiTruck,
  FiFile,
  FiDownload,
  FiPrinter,
  FiDollarSign,
  FiRefreshCw,
} from "react-icons/fi";
import type {
  VehicleBooking,
  VehicleBookingDriver,
  VehicleBookingVehicle,
} from "../../interfaces/VehicleBookingColumns";
import {
  canAssignVehicle,
  getVehicleBookingErrorMessage,
  getVehicleStageLabel,
  hasVehicleAssignment,
  isAssignmentStage,
  outsideRoxasDestination,
  vehicleAllowedOutsideRoxas,
} from "../../interfaces/VehicleBookingHelpers";
import { computedExpenseRows, describeChargeLine } from "../../interfaces/VehicleBookingHelpers";
import { Permission, RoleSlug, ruleFor } from "../../permissions";
import { useAuth } from "../../contexts/AuthContext";
import VehicleBookingService from "../../services/VehicleBookingService";
import VehicleChargePanel, {
  type VehicleChargePanelHandle,
} from "./components/VehicleChargePanel";
import LetterPreview from "../../components/LetterPreview";

const VEHICLE_STAGES = [
  "office_head",
  "vehicle_admin",
  "vehicle_approval",
  "oic_budget",
  "super_admin",
] as const;

const statusStyle: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  approved: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  returned: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};

const sectionClass =
  "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900";

const sectionTitleClass =
  "mb-4 flex items-center gap-2 font-bold text-[#003B5C] dark:text-white";

const labelClass = "text-xs font-medium uppercase tracking-wide text-gray-400";

const valueClass =
  "mt-1 break-words text-sm font-semibold text-gray-800 dark:text-gray-100";

const iconClass = "text-[#0095D9]";

const primaryBtn =
  "rounded-xl bg-[#00679E] px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40";

const outlineBtn =
  "inline-flex items-center gap-1 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800";

const selectClass =
  "mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0095D9] dark:border-gray-700 dark:bg-gray-900 dark:text-white";

const stepCircle = {
  approved: "border-[#00679E] bg-[#00679E] text-white",
  rejected: "border-red-600 bg-red-600 text-white",
  current: "border-amber-400 bg-amber-400 text-[#003B5C]",
  upcoming:
    "border-gray-300 bg-white text-gray-400 dark:border-gray-600 dark:bg-gray-900",
} as const;

function formatTrip(booking: VehicleBooking) {
  return booking.travel_date === booking.expected_return_date
    ? booking.travel_date
    : `${booking.travel_date} to ${booking.expected_return_date}`;
}

export default function VehicleApprovalMainPage() {
  const { user } = useAuth();
  const laterStages =
    ruleFor(user?.role?.slug, Permission.VEHICLE_APPROVALS_APPROVE)?.approvalStages ??
    [];
  const isApprover = laterStages.length > 0;

  const [items, setItems] = useState<VehicleBooking[]>([]);
  const [vehicles, setVehicles] = useState<VehicleBookingVehicle[]>([]);
  const [drivers, setDrivers] = useState<VehicleBookingDriver[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selected, setSelected] = useState<VehicleBooking | null>(null);
  const [searchParams] = useSearchParams();
  const chargeRef = useRef<VehicleChargePanelHandle>(null);
  const [chargeDirty, setChargeDirty] = useState(false);
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      if (isApprover) {
        setItems(await VehicleBookingService.awaitingMyApproval());
      } else {
        const response = await VehicleBookingService.getAll();
        const rows = Array.isArray(response.data) ? response.data : [];
        setItems(
          rows.filter(
            (row) => row.approval_stage !== "office_head" && row.status !== "approved",
          ),
        );
      }
    } catch (error) {
      setLoadError(getVehicleBookingErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [isApprover]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!isApprover) return;
    void Promise.allSettled([
      VehicleBookingService.getVehicles(),
      VehicleBookingService.getDrivers(),
    ]).then(([vehicleResult, driverResult]) => {
      if (vehicleResult.status === "fulfilled") {
        const data = vehicleResult.value.data;
        setVehicles(Array.isArray(data) ? data : []);
      }
      if (driverResult.status === "fulfilled") {
        const data = driverResult.value.data;
        setDrivers(Array.isArray(data) ? data : []);
      }
    });
  }, [isApprover]);

  useEffect(() => {
    const id = Number(searchParams.get("booking"));
    if (!id) return;
    const match = items.find((booking) => booking.vehicle_booking_id === id);
    if (match) openRequest(match);
  }, [items, searchParams]);

  const openRequest = (booking: VehicleBooking) => {
    setSelected(booking);
    setVehicleId(booking.vehicle_id ? String(booking.vehicle_id) : "");
    setDriverId(booking.driver_id ? String(booking.driver_id) : "");
    setRemarks("");
    setFormError(null);
    setChargeDirty(false);
  };

  const closeRequest = () => {
    if (submitting) return;
    setSelected(null);
  };

  const assignIfNeeded = async (booking: VehicleBooking) => {
    if (!canAssignVehicle(booking)) return booking;
    if (!vehicleId || !driverId) {
      throw new Error("Assign a vehicle and a driver before approving.");
    }
    if (
      String(booking.vehicle_id ?? "") === vehicleId &&
      String(booking.driver_id ?? "") === driverId
    ) {
      return booking;
    }

    const response = await VehicleBookingService.assign(booking.vehicle_booking_id, {
      vehicle_id: Number(vehicleId),
      driver_id: Number(driverId),
    });
    return response.data;
  };

  const resend = async () => {
    if (!selected) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const response = await VehicleBookingService.updateStatus(
        selected.vehicle_booking_id,
        { status: "resubmitted" },
      );
      setNotice(response.message);
      setSelected(null);
      await load();
    } catch (error) {
      setFormError(getVehicleBookingErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const decide = async (action: "approved" | "rejected" | "returned") => {
    if (!selected) return;
    if ((action === "rejected" || action === "returned") && remarks.trim() === "") {
      setFormError(
        action === "returned"
          ? "Please enter a reason for returning this booking."
          : "Please enter a remark explaining the rejection.",
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const current =
        action === "approved" ? await assignIfNeeded(selected) : selected;
      if (
        action === "approved" &&
        isAssignmentStage(
          current.approval_stage,
          Boolean(current.emergency_bypass),
        ) &&
        !hasVehicleAssignment(current)
      ) {
        setFormError("Assign a vehicle and a driver before approving.");
        return;
      }

      const response = await VehicleBookingService.updateStatus(
        current.vehicle_booking_id,
        {
          status: action,
          approval_remarks: remarks.trim() || null,
        },
      );
      setNotice(response.message);
      setSelected(null);
      await load();
    } catch (error) {
      setFormError(
        error instanceof Error && !("response" in error)
          ? error.message
          : getVehicleBookingErrorMessage(error),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canEditBooking = (booking: VehicleBooking | null) =>
    booking !== null &&
    booking.status === "pending" &&
    ((user?.role?.slug === RoleSlug.VEHICLE_ADMIN &&
      booking.approval_stage === "vehicle_admin") ||
      (user?.role?.slug === RoleSlug.ADMIN_APPROVALS &&
        booking.approval_stage === "vehicle_approval") ||
      (user?.role?.slug === RoleSlug.OIC_BUDGET &&
        booking.approval_stage === "oic_budget"));

  const needsExpenseConfirm = (booking: VehicleBooking) =>
    canEditBooking(booking) &&
    booking.calculation_confirmed_stage !== booking.approval_stage;

  const confirmCalculation = async () => {
    setSubmitting(true);
    setFormError(null);
    await chargeRef.current?.confirm();
    setSubmitting(false);
  };

  const rememberBooking = (booking: VehicleBooking) => {
    setItems((rows) =>
      rows.map((row) =>
        row.vehicle_booking_id === booking.vehicle_booking_id ? booking : row,
      ),
    );
    setSelected((current) =>
      current?.vehicle_booking_id === booking.vehicle_booking_id ? booking : current,
    );
  };

  const openSlip = async (mode: "preview" | "download" | "print") => {
    if (!selected) return;

    try {
      const response =
        mode === "download"
          ? await VehicleBookingService.downloadSlip(selected.vehicle_booking_id)
          : await VehicleBookingService.previewSlip(selected.vehicle_booking_id);
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const filename = `FCU-Vehicle-Booking-Slip-${selected.vehicle_booking_id}.pdf`;

      if (mode === "download") {
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
        return;
      }

      const popup = window.open(url);
      if (mode === "print") popup?.addEventListener("load", () => popup.print());
    } catch {
      setFormError("Unable to open the booking slip.");
    }
  };

  const stages = selected
    ? selected.emergency_bypass
      ? VEHICLE_STAGES.filter(
          (stage) => stage !== "office_head" && stage !== "vehicle_admin",
        )
      : VEHICLE_STAGES
    : VEHICLE_STAGES;

  return (
    <div className="space-y-6">
      <header
        className="flex flex-col gap-4 rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] lg:flex-row lg:items-center lg:justify-between"
        style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            {isApprover ? "Vehicle Approvals" : "My Vehicle Requests"}
          </h1>
          <p className="text-lg leading-tight text-white">
            {isApprover
              ? "Trip requests stay here until you approve, return, or reject them."
              : "Trips move here after the Unit Head approves them. Track the rest of the approval process here."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-3 rounded-full bg-white py-3 pl-3 pr-6 text-sm font-bold text-[#1B3A80] shadow-sm transition hover:bg-[#F1F4FA] disabled:opacity-70"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2F63D4] text-white">
            <FiRefreshCw className={loading ? "animate-spin" : ""} size={14} />
          </span>
          Refresh
        </button>
      </header>

      {notice && (
        <div className="flex items-center justify-between rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-300">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {loadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {loadError}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-100 bg-gray-50 text-xs uppercase tracking-wide text-[#003B5C] dark:border-gray-800 dark:bg-gray-800/50 dark:text-gray-300">
            <tr>
              <th className="px-4 py-3 font-semibold">Trip</th>
              <th className="px-4 py-3 font-semibold">Destination</th>
              <th className="px-4 py-3 font-semibold">Office</th>
              {isApprover && (
                <th className="px-4 py-3 font-semibold">Requested by</th>
              )}
              <th className="px-4 py-3 font-semibold">Travel date</th>
              <th className="px-4 py-3 font-semibold">
                {isApprover ? "Stage" : "Status"}
              </th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                  Loading requests...
                </td>
              </tr>
            )}
            {!loading && items.length === 0 && !loadError && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                  {isApprover
                    ? "Nothing is waiting for your approval."
                    : "No vehicle request has passed the Unit Head yet."}
                </td>
              </tr>
            )}
            {items.map((booking) => (
              <tr
                key={booking.vehicle_booking_id}
                className="border-b border-gray-100 transition last:border-0 hover:bg-sky-50/60 dark:border-gray-800 dark:hover:bg-sky-900/10"
              >
                <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-100">
                  {booking.purpose}
                </td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {booking.destination}
                </td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {booking.office?.office_code ?? "-"}
                </td>
                {isApprover && (
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {booking.requested_by}
                  </td>
                )}
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {formatTrip(booking)}
                </td>
                <td className="px-4 py-3">
                  {isApprover ? (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle.pending}`}
                    >
                      {getVehicleStageLabel(booking.approval_stage)}
                    </span>
                  ) : (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
                        statusStyle[booking.status] ?? statusStyle.cancelled
                      }`}
                    >
                      {booking.status === "pending"
                        ? `Waiting: ${getVehicleStageLabel(booking.approval_stage)}`
                        : booking.status}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <button
                    onClick={() => openRequest(booking)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00679E] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                  >
                    <FiClipboard size={13} />
                    {isApprover ? "Review" : "Track"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Review / track modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5"
          onClick={closeRequest}
        >
          <div
            className="flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-gray-50 shadow-2xl dark:bg-gray-950"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] px-6 py-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white/70">
                    Request #{selected.vehicle_booking_id}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    {selected.purpose}
                  </h2>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-white/90">
                    <FiMapPin className="shrink-0" />
                    <span className="truncate">{selected.destination}</span>
                  </p>
                </div>

                <div className="flex shrink-0 items-start gap-2">
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize shadow-sm ${
                      statusStyle[selected.status] ?? statusStyle.cancelled
                    }`}
                  >
                    {selected.status}
                  </span>
                  <button
                    type="button"
                    onClick={closeRequest}
                    disabled={submitting}
                    aria-label="Close"
                    className="rounded-lg p-1.5 text-white transition hover:bg-white/20 disabled:opacity-50"
                  >
                    <FiX size={21} />
                  </button>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              {/* Progress */}
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiCheckCircle className={iconClass} size={20} />
                  Approval Progress
                </h3>

                <ol className="flex w-full items-start">
                  {stages.map((stage, index) => {
                    const approved = selected.approvals?.some(
                      (row) => row.approval_stage === stage && row.action === "approved",
                    );
                    const rejected = selected.approvals?.some(
                      (row) => row.approval_stage === stage && row.action === "rejected",
                    );
                    const current =
                      selected.status === "pending" &&
                      selected.approval_stage === stage;
                    const state = rejected
                      ? "rejected"
                      : approved
                        ? "approved"
                        : current
                          ? "current"
                          : "upcoming";

                    return (
                      <li key={stage} className="relative flex-1 px-1 text-center">
                        {index > 0 && (
                          <span
                            className={`absolute left-0 top-3.5 h-0.5 w-1/2 ${
                              state === "upcoming"
                                ? "bg-gray-200 dark:bg-gray-700"
                                : "bg-[#00679E]"
                            }`}
                          />
                        )}
                        {index < stages.length - 1 && (
                          <span
                            className={`absolute right-0 top-3.5 h-0.5 w-1/2 ${
                              state === "approved"
                                ? "bg-[#00679E]"
                                : "bg-gray-200 dark:bg-gray-700"
                            }`}
                          />
                        )}
                        <span
                          className={`relative z-10 mx-auto flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-bold ${stepCircle[state]}`}
                        >
                          {state === "approved" ? (
                            <FiCheck />
                          ) : state === "rejected" ? (
                            <FiX />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <p className="mt-2 text-[11px] font-semibold text-[#003B5C] dark:text-white">
                          {getVehicleStageLabel(stage)}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {!isApprover && selected.status === "returned" && (
                <div className="space-y-2 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800">
                  <p className="font-semibold">
                    Returned for correction
                    {selected.return_reason || selected.approval_remarks
                      ? `: ${selected.return_reason || selected.approval_remarks}`
                      : "."}
                  </p>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void resend()}
                    className={primaryBtn}
                  >
                    {submitting ? "Sending..." : "Resend"}
                  </button>
                </div>
              )}

              {/* Trip details */}
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiTruck className={iconClass} size={20} />
                  Trip Details
                </h3>

                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <dt className={labelClass}>Destination</dt>
                    <dd className={valueClass}>
                      {selected.destination}
                      {selected.destination_address
                        ? ` · ${selected.destination_address}`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Office</dt>
                    <dd className={valueClass}>
                      {selected.office?.office_name ?? "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Travel</dt>
                    <dd className={valueClass}>{formatTrip(selected)}</dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Passengers</dt>
                    <dd className={valueClass}>{selected.passenger_count}</dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Vehicle</dt>
                    <dd className={valueClass}>
                      {selected.vehicle?.vehicle_name ?? "Not assigned"}
                    </dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Driver</dt>
                    <dd className={valueClass}>
                      {selected.driver?.driver_name ?? "Not assigned"}
                    </dd>
                  </div>
                  {selected.driver_meal_amount != null && (
                    <div className="sm:col-span-2">
                      <dt className={labelClass}>Driver's meal allowance</dt>
                      <dd className={valueClass}>
                        ₱{Number(selected.driver_meal_amount).toFixed(2)}
                      </dd>
                    </div>
                  )}
                </dl>

                {isApprover && canAssignVehicle(selected) && (
                  <div className="mt-5 rounded-xl border border-sky-100 bg-sky-50 p-4 dark:border-sky-900/50 dark:bg-sky-900/10">
                    <h4 className="font-semibold text-[#003B5C] dark:text-sky-300">
                      Assign Vehicle and Driver
                    </h4>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Vehicle
                        <select
                          value={vehicleId}
                          onChange={(event) => setVehicleId(event.target.value)}
                          className={selectClass}
                        >
                          <option value="">Select a vehicle</option>
                          {(outsideRoxasDestination(selected.destination)
                            ? vehicles.filter((vehicle) =>
                                vehicleAllowedOutsideRoxas(vehicle.vehicle_name),
                              )
                            : vehicles
                          ).map((vehicle) => (
                            <option key={vehicle.vehicle_id} value={vehicle.vehicle_id}>
                              {vehicle.vehicle_name}
                              {vehicle.plate_number ? ` · ${vehicle.plate_number}` : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Driver
                        <select
                          value={driverId}
                          onChange={(event) => setDriverId(event.target.value)}
                          className={selectClass}
                        >
                          <option value="">Select a driver</option>
                          {drivers.map((driver) => (
                            <option key={driver.driver_id} value={driver.driver_id}>
                              {driver.driver_name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                )}
              </section>

              {canEditBooking(selected) ? (
                <VehicleChargePanel
                  ref={chargeRef}
                  key={selected.vehicle_booking_id}
                  booking={selected}
                  onSaved={rememberBooking}
                  onDirtyChange={setChargeDirty}
                />
              ) : selected.charge_lines ? (
                <section className={sectionClass}>
                  <h3 className={sectionTitleClass}>
                    <FiDollarSign className={iconClass} size={20} />
                    Charge
                  </h3>

                  <div className="space-y-3">
                    {computedExpenseRows(selected.destination, selected.charge_lines).map(
                      (part) => (
                        <div key={part.title}>
                          <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                            {part.title}
                          </p>
                          {part.rows.map((row) => (
                            <p
                              key={row}
                              className="text-xs text-gray-500 dark:text-gray-400"
                            >
                              {row}
                            </p>
                          ))}
                        </div>
                      ),
                    )}
                  </div>

                  <div className="mt-3 space-y-3 border-t border-gray-100 pt-3 dark:border-gray-800">
                    {selected.charge_lines.map((line) => (
                      <div key={line.id}>
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                          {line.label}
                        </p>
                        {describeChargeLine(line).map((row) => (
                          <p
                            key={row}
                            className="text-xs text-gray-500 dark:text-gray-400"
                          >
                            {row}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between rounded-xl bg-sky-50 px-4 py-3 dark:bg-sky-900/10">
                    <span className="text-sm font-semibold text-[#003B5C] dark:text-sky-300">
                      Overall total
                      {selected.calculation_confirmed_stage ===
                        selected.approval_stage && (
                        <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                          Calculation confirmed
                        </span>
                      )}
                    </span>
                    <span className="text-lg font-bold text-[#003B5C] dark:text-white">
                      ₱{Number(selected.charge_total ?? 0).toFixed(2)}
                    </span>
                  </div>
                </section>
              ) : null}

              {/* Slip */}
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiFile className={iconClass} size={20} />
                  Vehicle Booking Slip
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={primaryBtn}
                    onClick={() => void openSlip("preview")}
                  >
                    View slip
                  </button>
                  <button
                    type="button"
                    className={outlineBtn}
                    onClick={() => void openSlip("download")}
                  >
                    <FiDownload size={14} /> Download slip
                  </button>
                  <button
                    type="button"
                    className={outlineBtn}
                    onClick={() => void openSlip("print")}
                  >
                    <FiPrinter size={14} /> Print slip
                  </button>
                </div>
              </section>

              {/* Letter */}
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiFile className={iconClass} size={20} />
                  Letter of Request
                </h3>
                {selected.attachments?.[0] ? (
                  <LetterPreview
                    sourceKey={`${selected.vehicle_booking_id}-${selected.attachments[0].attachment_id}`}
                    filename={selected.attachments[0].original_filename}
                    mimeType={selected.attachments[0].mime_type}
                    fileSize={selected.attachments[0].file_size}
                    load={async () => {
                      const letter = selected.attachments![0];
                      const response = await VehicleBookingService.previewLetter(
                        selected.vehicle_booking_id,
                        letter.attachment_id,
                      );
                      return new Blob([response.data], {
                        type:
                          letter.mime_type || response.data.type || "application/pdf",
                      });
                    }}
                  />
                ) : (
                  <p className="text-sm text-gray-500">
                    No letter or file is attached to this request.
                  </p>
                )}
              </section>
            </div>

            {/* Footer */}
            <div className="space-y-3 border-t border-gray-200 bg-white px-5 py-4 dark:border-gray-700 dark:bg-gray-900 sm:px-6">
              {isApprover && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-500">
                    Remarks (required to reject or return)
                  </label>
                  <textarea
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    rows={2}
                    placeholder="Add remarks for this decision"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-sm outline-none focus:border-[#0095D9] dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
              )}

              {formError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={closeRequest}
                  disabled={submitting}
                  className="rounded-xl bg-gray-100 px-6 py-2.5 text-sm font-semibold text-gray-700 disabled:opacity-50 dark:bg-gray-800 dark:text-gray-200"
                >
                  Close
                </button>
                {isApprover && (
                  <>
                    {canEditBooking(selected) && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void confirmCalculation()}
                        className="rounded-xl border border-[#00679E] bg-sky-50 px-4 py-2 text-sm font-semibold text-[#00679E] transition hover:bg-sky-100 disabled:opacity-40"
                      >
                        {submitting ? "Saving..." : "Confirm calculation"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={submitting || remarks.trim() === ""}
                      onClick={() => void decide("returned")}
                      className="rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-800 transition hover:bg-orange-100 disabled:opacity-40"
                    >
                      Return
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void decide("rejected")}
                      className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-40 dark:border-red-900 dark:hover:bg-red-900/20"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={
                        submitting || needsExpenseConfirm(selected) || chargeDirty
                      }
                      onClick={() => void decide("approved")}
                      className="rounded-xl bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] px-5 py-2 text-sm font-semibold text-white shadow-md transition hover:opacity-90 disabled:opacity-40"
                    >
                      {submitting ? "Saving..." : "Approve"}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}