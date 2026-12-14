import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  FiX,
  FiMapPin,
  FiFile,
  FiDownload,
  FiPrinter,
  FiCheckCircle,
  FiCalendar,
  FiClipboard,
  FiRefreshCw,
} from "react-icons/fi";
import type { EventBooking } from "../../interfaces/EventBookingFlow";
import { Permission } from "../../permissions";
import { usePermissions } from "../../hooks/usePermissions";
import ApprovalProgress, { EVENT_STAGES } from "./components/ApprovalProgress";
import {
  apiErrorMessage,
  eventApprovalService,
} from "../../services/EventApprovalService";
import EventBookingService from "../../services/EventBookingService";
import SignatureService from "../../services/SignatureService";
import { useAuth } from "../../contexts/AuthContext";
import { RoleSlug } from "../../permissions";
import { isFinancialTurn } from "../../interfaces/EventBookingHelpers";
import FeeCalculationPanel, {
  type FeeCalculationPanelHandle,
} from "./components/FeeCalculationPanel";
import LetterPreview from "../../components/LetterPreview";

const stageLabel = (key: string) =>
  EVENT_STAGES.find((s) => s.key === key)?.label ?? key;

const formatDates = (b: EventBooking) =>
  b.date_start === b.date_end
    ? b.date_start
    : `${b.date_start} to ${b.date_end} (${b.number_of_days} days)`;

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

export default function EventApprovalMainPage() {
  const { canAny } = usePermissions();
  const { user } = useAuth();

  // Approvers see the queue waiting on them; requesters track their own requests.
  const isApprover = canAny([Permission.EVENT_APPROVALS_APPROVE]);

  const [items, setItems] = useState<EventBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selected, setSelected] = useState<EventBooking | null>(null);
  const [searchParams] = useSearchParams();
  const selectedIsMyTurn =
    selected !== null && isFinancialTurn(user?.role?.slug, selected);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [slipError, setSlipError] = useState<string | null>(null);
  const [needsSignature, setNeedsSignature] = useState(false);
  const [feeDirty, setFeeDirty] = useState(false);
  const feeRef = useRef<FeeCalculationPanelHandle>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setItems(
        isApprover
          ? await eventApprovalService.awaitingMyApproval()
          : await eventApprovalService.myRequests(),
      );
    } catch (error) {
      setLoadError(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [isApprover]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!isApprover) return;
    void SignatureService.show()
      .then((response) => setNeedsSignature(!response.data.data.has_signature))
      .catch(() => setNeedsSignature(false));
  }, [isApprover]);

  useEffect(() => {
    const id = Number(searchParams.get("booking"));
    if (!id) return;
    const match = items.find((booking) => booking.event_booking_id === id);
    if (match) openRequest(match);
  }, [items, searchParams]);

  const openRequest = (booking: EventBooking) => {
    setSelected(booking);
    setRemarks("");
    setFormError(null);
    setSlipError(null);
    setFeeDirty(false);
  };

  const openSlip = async (mode: "preview" | "download" | "print") => {
    if (!selected) return;
    setSlipError(null);

    try {
      const response =
        mode === "download"
          ? await EventBookingService.downloadBookingSlip(selected.event_booking_id)
          : await EventBookingService.previewBookingSlip(selected.event_booking_id);
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);

      if (mode === "download") {
        const link = document.createElement("a");
        link.href = url;
        link.download = `FCU-Event-Booking-Slip-${selected.event_booking_id}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
        return;
      }

      const popup = window.open(url);
      if (mode === "print") {
        popup?.addEventListener("load", () => popup.print());
      }
    } catch {
      setSlipError("Unable to open the booking slip.");
    }
  };

  const resend = async () => {
    if (!selected) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const result = await eventApprovalService.resubmit(selected.event_booking_id);
      setNotice(result.message);
      setSelected(null);
      await load();
    } catch (error) {
      setFormError(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const closeRequest = () => {
    if (submitting) return;
    setSelected(null);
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
      const result =
        action === "approved"
          ? await eventApprovalService.approve(
              selected.event_booking_id,
              remarks,
            )
          : action === "returned"
            ? await eventApprovalService.returnToRequester(
                selected.event_booking_id,
                remarks,
              )
            : await eventApprovalService.reject(
                selected.event_booking_id,
                remarks,
              );

      setNotice(result.message);
      setSelected(null);
      await load();
    } catch (error) {
      setFormError(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const canEditFees = (booking: EventBooking | null) =>
    booking !== null &&
    user?.role?.slug === RoleSlug.ADMIN_APPROVALS &&
    booking.status === "pending" &&
    booking.approval_stage === "event_approval";

  const feeNeedsConfirmation = (booking: EventBooking) =>
    canEditFees(booking) &&
    Boolean(booking.fee_snapshot) &&
    !booking.fee_snapshot?.calculation_confirmed_at;

  const rememberBooking = (updated: EventBooking) => {
    setSelected((current) =>
      current?.event_booking_id === updated.event_booking_id ? updated : current,
    );
    setItems((current) =>
      current.map((item) =>
        item.event_booking_id === updated.event_booking_id ? updated : item,
      ),
    );
  };

  const confirmCalculation = async () => {
    setSubmitting(true);
    setFormError(null);
    await feeRef.current?.confirm();
    setSubmitting(false);
  };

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
            {isApprover ? "Venue Approvals" : "My Venue Requests"}
          </h1>
          <p className="text-lg leading-tight text-white">
            {isApprover
              ? "Venue requests stay here until you approve, return, or reject them."
              : "Track where your venue requests are in the approval process."}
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
          <button
            onClick={() => setNotice(null)}
            className="font-semibold underline"
          >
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
              <th className="px-4 py-3 font-semibold">Event</th>
              <th className="px-4 py-3 font-semibold">Venue</th>
              <th className="px-4 py-3 font-semibold">Office</th>
              {isApprover && (
                <th className="px-4 py-3 font-semibold">Requested by</th>
              )}
              <th className="px-4 py-3 font-semibold">Schedule</th>
              <th className="px-4 py-3 font-semibold">
                {isApprover ? "Stage" : "Status"}
              </th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-10 text-center text-gray-400"
                >
                  Loading requests...
                </td>
              </tr>
            )}

            {!loading && items.length === 0 && !loadError && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-10 text-center text-gray-400"
                >
                  {isApprover
                    ? "Nothing is waiting for your approval."
                    : "You have not submitted any event booking requests."}
                </td>
              </tr>
            )}

            {items.map((b) => (
              <tr
                key={b.event_booking_id}
                className="border-b border-gray-100 transition last:border-0 hover:bg-sky-50/60 dark:border-gray-800 dark:hover:bg-sky-900/10"
              >
                <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-100">
                  {b.purpose}
                </td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {b.venue?.venue ?? "-"}
                </td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {b.office?.office_code ?? "-"}
                </td>
                {isApprover && (
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {b.requested_by}
                  </td>
                )}
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                  {formatDates(b)}
                </td>
                <td className="px-4 py-3">
                  {isApprover ? (
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle.pending}`}>
                      {stageLabel(b.approval_stage)}
                    </span>
                  ) : (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
                        statusStyle[b.status] ?? statusStyle.cancelled
                      }`}
                    >
                      {b.status === "pending"
                        ? `Waiting: ${stageLabel(b.approval_stage)}`
                        : b.status}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <button
                    onClick={() => openRequest(b)}
                    className="rounded-lg bg-[#00679E] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                  >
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
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] px-6 py-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white/70">
                    Request #{selected.event_booking_id}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    {selected.purpose}
                  </h2>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-white/90">
                    <FiMapPin className="shrink-0" />
                    <span className="truncate">
                      {selected.venue?.venue ?? "Venue unavailable"}
                    </span>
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
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiCheckCircle className={iconClass} size={20} />
                  Approval Progress
                </h3>
                <ApprovalProgress booking={selected} />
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

              {!isApprover &&
                selected.status === "rejected" &&
                selected.approval_remarks && (
                  <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
                    Rejected: {selected.approval_remarks}
                  </p>
                )}

              {!isApprover &&
                selected.status === "cancelled" &&
                selected.cancellation_reason && (
                  <p className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                    Cancelled: {selected.cancellation_reason}
                  </p>
                )}

              {/* Event details */}
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiCalendar className={iconClass} size={20} />
                  Event Details
                </h3>

                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <dt className={labelClass}>Venue</dt>
                    <dd className={valueClass}>{selected.venue?.venue ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Office</dt>
                    <dd className={valueClass}>
                      {selected.office?.office_name ?? "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Schedule</dt>
                    <dd className={valueClass}>{formatDates(selected)}</dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Time</dt>
                    <dd className={valueClass}>
                      {selected.time_start_label} - {selected.time_end_label}
                    </dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Requested by</dt>
                    <dd className={valueClass}>{selected.requested_by}</dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Contact</dt>
                    <dd className={valueClass}>
                      {selected.email} / {selected.tel_number}
                    </dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Expected attendees</dt>
                    <dd className={valueClass}>{selected.expected_attendees}</dd>
                  </div>
                  {selected.description && (
                    <div className="sm:col-span-2">
                      <dt className={labelClass}>Description</dt>
                      <dd className={`${valueClass} whitespace-pre-line font-medium`}>
                        {selected.description}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              {/* Slip */}
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiFile className={iconClass} size={20} />
                  Event Booking Slip
                </h3>
                <div className="flex flex-wrap gap-2">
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
                    <FiDownload size={14} /> Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => void openSlip("print")}
                    className={outlineBtn}
                  >
                    <FiPrinter size={14} /> Print slip
                  </button>
                </div>
                {slipError && (
                  <p className="mt-2 text-sm text-red-600">{slipError}</p>
                )}
              </section>

              {/* Letter */}
              <section className={sectionClass}>
                <h3 className={sectionTitleClass}>
                  <FiFile className={iconClass} size={20} />
                  Letter of Request
                </h3>
                {selected.attachments?.[0] ? (
                  <LetterPreview
                    sourceKey={`${selected.event_booking_id}-${selected.attachments[0].attachment_id}`}
                    filename={selected.attachments[0].original_filename}
                    mimeType={selected.attachments[0].mime_type}
                    fileSize={selected.attachments[0].file_size}
                    load={async () => {
                      const response = await EventBookingService.previewAttachment(
                        selected.event_booking_id,
                        selected.attachments![0].attachment_id,
                      );
                      return new Blob([response.data], {
                        type:
                          selected.attachments![0].mime_type ||
                          response.data.type ||
                          "application/octet-stream",
                      });
                    }}
                  />
                ) : (
                  <p className="text-sm text-gray-500">No letter was attached.</p>
                )}
              </section>

              <FeeCalculationPanel
                ref={feeRef}
                key={selected.event_booking_id}
                booking={selected}
                canEdit={canEditFees(selected)}
                onSaved={rememberBooking}
                onDirtyChange={setFeeDirty}
              />

              {/* Decisions */}
              {selected.approvals && selected.approvals.length > 0 && (
                <section className={sectionClass}>
                  <h3 className={sectionTitleClass}>
                    <FiClipboard className={iconClass} size={20} />
                    Decisions So Far
                  </h3>
                  <ul className="space-y-3">
                    {selected.approvals.map((a) => (
                      <li
                        key={a.event_booking_approval_id}
                        className="rounded-xl border border-gray-100 p-3 text-sm dark:border-gray-800"
                      >
                        <p className="font-semibold text-gray-800 dark:text-gray-100">
                          {a.decision_slot === "business_manager"
                            ? "Business Manager"
                            : a.decision_slot === "vp_finance"
                              ? "VP-Finance"
                              : stageLabel(a.approval_stage)}{" "}
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                              statusStyle[a.action] ?? statusStyle.cancelled
                            }`}
                          >
                            {a.action}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {a.approver?.full_name ?? "Unknown"}
                        </p>
                        {a.remarks && (
                          <p className="mt-2 text-gray-600 dark:text-gray-300">
                            {a.remarks}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* Footer */}
            <div className="space-y-3 border-t border-gray-200 bg-white px-5 py-4 dark:border-gray-700 dark:bg-gray-900 sm:px-6">
              {isApprover && selectedIsMyTurn && needsSignature && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Save your e-signature in{" "}
                  <Link to="/profile" className="font-semibold underline">
                    My Profile
                  </Link>{" "}
                  before approving. Rejection does not require a signature.
                </p>
              )}

              {isApprover && selectedIsMyTurn && (feeNeedsConfirmation(selected) || feeDirty) && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Confirm the venue calculation before approving.
                </p>
              )}

              {isApprover && selectedIsMyTurn && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-500">
                    Remarks (required when rejecting or returning)
                  </label>
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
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
                  onClick={closeRequest}
                  disabled={submitting}
                  className="rounded-xl bg-gray-100 px-6 py-2.5 text-sm font-semibold text-gray-700 disabled:opacity-50 dark:bg-gray-800 dark:text-gray-200"
                >
                  Close
                </button>

                {isApprover && selectedIsMyTurn && (
                  <>
                    {canEditFees(selected) && (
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
                      onClick={() => void decide("returned")}
                      disabled={submitting || remarks.trim() === ""}
                      className="rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-800 transition hover:bg-orange-100 disabled:opacity-40"
                    >
                      Return
                    </button>
                    <button
                      onClick={() => void decide("rejected")}
                      disabled={submitting}
                      className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-40 dark:border-red-900 dark:hover:bg-red-900/20"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => void decide("approved")}
                      disabled={
                        submitting ||
                        needsSignature ||
                        feeNeedsConfirmation(selected) ||
                        feeDirty
                      }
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