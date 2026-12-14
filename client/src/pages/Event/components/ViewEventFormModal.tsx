import { useEffect, useState, type FC, type ReactNode } from "react";
import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  EventColumns,
  EventLetter,
} from "../../../interfaces/EventColumns";
import EventBookingService from "../../../services/EventBookingService";
import {
  CalendarDays,
  CheckCircle2,
  CircleCheck,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileText,
  Mail,
  MapPin,
  Phone,
  Printer,
  User as UserIcon,
  Building2,
  XCircle,
} from "lucide-react";

interface ViewEventFormModalProps {
  event: EventColumns | null;
  isOpen: boolean;
  onClose: () => void;
}

// Palette shared with the User and Venue modals
const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD_BASE =
  "rounded-2xl border border-[#C9D6EE] bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const MUTED = "text-[#5B6678]";
const VALUE = "text-[#112138]";
const HEADING = "text-[#112138]";

// ============================================================
// HELPERS
// ============================================================

const dateKey = (value?: string | null): string => (value ?? "").slice(0, 10);

const formatDate = (value?: string | null): string => {
  const key = dateKey(value);
  if (!key) return "—";
  const [year, month, day] = key.split("-").map(Number);
  if (!year || !month || !day) return key;
  return new Date(year, month - 1, day).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const formatClock = (value?: string | null): string => {
  if (!value) return "—";
  const match = value.match(/(\d{2}):(\d{2})/);
  if (!match) return value;
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date.toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatApproved = (value?: string | null): string => {
  if (!value) return "Approval time not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

// Approval history entry. The shape mirrors the vehicle booking approvals;
// adjust the field names if your event API returns them differently.
interface EventApproval {
  event_booking_approval_id?: number;
  approval_id?: number;
  approver_user_id?: number;
  approver?: {
    name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
  } | null;
  action: string;
  approval_stage?: string | null;
  remarks?: string | null;
  created_at?: string | null;
}

const getApproverName = (approval: EventApproval): string =>
  approval.approver?.name ||
  [approval.approver?.first_name, approval.approver?.last_name]
    .filter(Boolean)
    .join(" ") ||
  (approval.approver_user_id ? `User #${approval.approver_user_id}` : "Approver");

const formatStage = (stage?: string | null): string => {
  switch (stage) {
    case "office_head":
      return "Office Head / Dean / Advisers";
    case "event_admin":
      return "Event Admin";
    case "event_approval":
      return "Budget Approvals";
    case "vp_finance":
      return "Financial Approval";
    case "super_admin":
      return "Super Admin";
    default:
      return stage
        ? stage.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
        : "—";
  }
};

const formatTimestamp = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
};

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
    <p className={`break-words font-medium ${VALUE}`}>{children}</p>
  </div>
);

// ============================================================
// DOCUMENT ACTIONS (preview / print / download)
// ============================================================

interface DocumentActionsProps {
  title: string;
  filename: string;
  mimeType?: string | null;
  disabled?: boolean;
  emptyText?: string;
  autoPreview?: boolean;
  onOpen: (mode: "preview" | "download" | "print") => Promise<Blob>;
}

const DocumentActions: FC<DocumentActionsProps> = ({
  title,
  filename,
  mimeType,
  disabled,
  emptyText,
  autoPreview = false,
  onOpen,
}) => {
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewType, setPreviewType] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const open = async (mode: "preview" | "download" | "print") => {
    setError(null);
    setBusy(true);
    try {
      const blob = await onOpen(mode);
      const type = blob.type || mimeType || "application/octet-stream";
      const url = URL.createObjectURL(blob);

      if (mode === "download") {
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
        return;
      }

      if (mode === "print") {
        const popup = window.open(url);
        popup?.addEventListener("load", () => popup.print());
        return;
      }

      setPreviewType(type);
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return url;
      });
    } catch {
      setError(`Unable to open the ${title.toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!autoPreview || disabled) return;
    void open("preview");
    // The letter should be on screen as soon as the approved event opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPreview, disabled, filename]);

  const secondaryButton =
    "inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-4 py-2 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className={`${CARD_BASE} p-5`}>
      <SectionTitle
        icon={<FileText size={18} className="text-[#2E5A99]" />}
        title={title}
      />

      {disabled ? (
        <p className={`text-sm ${MUTED}`}>{emptyText}</p>
      ) : (
        <>
          <p className={`break-all text-sm ${MUTED}`}>{filename}</p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void open("preview")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Eye size={16} />
              Preview
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void open("print")}
              className={secondaryButton}
            >
              <Printer size={16} />
              Print
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void open("download")}
              className={secondaryButton}
            >
              <Download size={16} />
              Download
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-3 py-2 text-sm text-[#B91C1C]"
            >
              {error}
            </p>
          )}

          {previewUrl && (
            <div className="mt-3 h-96 overflow-hidden rounded-xl border border-[#C9D6EE] bg-[#F5F8FF]">
              {previewType.startsWith("image/") ? (
                <img
                  src={previewUrl}
                  alt={filename}
                  className="h-full w-full object-contain"
                />
              ) : (
                <iframe
                  title={filename}
                  src={previewUrl}
                  className="h-full w-full"
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ============================================================
// MODAL
// ============================================================

const ViewEventFormModal: FC<ViewEventFormModalProps> = ({
  event,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !event) return null;

  const schedule =
    dateKey(event.date_start) === dateKey(event.date_end)
      ? formatDate(event.date_start)
      : `${formatDate(event.date_start)} – ${formatDate(event.date_end)}`;

  const timeRange = `${formatClock(event.time_start)} – ${formatClock(event.time_end)}`;
  const letters = event.letters ?? [];

  const approvals =
    (event as EventColumns & { approvals?: EventApproval[] }).approvals ?? [];

  // Export event details to PDF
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
    doc.text("EVENT DETAILS REPORT", 105, 15, { align: "center" });

    // Subtitle in accent yellow (#FFB800)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(255, 184, 0);
    doc.text("FilSched - Event Management System", 105, 23, {
      align: "center",
    });

    // Event purpose
    doc.setTextColor(50, 50, 50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(event.purpose, 14, 47, { maxWidth: 120 });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(91, 102, 120);
    doc.text(`Venue: ${event.venue?.venue ?? "—"}`, 14, 54, {
      maxWidth: 120,
    });

    // Event status
    doc.setTextColor(50, 50, 50);
    doc.setFont("helvetica", "bold");
    doc.text("EVENT STATUS", 145, 47);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(21, 128, 61);
    doc.text("APPROVED", 145, 54);

    doc.setTextColor(50, 50, 50);

    // Booking information
    autoTable(doc, {
      ...tableBase,
      startY: 63,
      head: [["BOOKING INFORMATION", "DETAILS"]],
      body: [
        ["Purpose", event.purpose],
        ["Venue", event.venue?.venue ?? "—"],
        ["Office", event.office?.office_name ?? "—"],
        ["Schedule", schedule],
        ["Time", timeRange],
        ["Number of Days", String(event.number_of_days ?? "—")],
        ["Approved", formatApproved(event.approved_at)],
      ],
      headStyles: {
        fillColor: [46, 90, 153],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

    // Requestor
    autoTable(doc, {
      ...tableBase,
      startY: getFinalY(63) + 8,
      head: [["REQUESTED BY", "DETAILS"]],
      body: [
        ["Full Name", event.requested_by || "—"],
        ["Email Address", event.email || "—"],
        ["Telephone", event.tel_number || "—"],
      ],
      headStyles: {
        fillColor: [16, 31, 53],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

    // Attachments
    autoTable(doc, {
      ...tableBase,
      startY: getFinalY(63) + 8,
      head: [["ATTACHMENTS", "DETAILS"]],
      body: [
        [
          "Event Booking Slip",
          event.event_booking_id
            ? `FCU-Event-Booking-Slip-${event.event_booking_id}.pdf`
            : "Not attached",
        ],
        ...(letters.length === 0
          ? [["Letter of Request", "Not attached"]]
          : letters.map((letter: EventLetter) => [
              "Letter of Request",
              letter.original_filename,
            ])),
      ],
      headStyles: {
        fillColor: [46, 90, 153],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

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

    const safeName = event.purpose.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);

    doc.save(`${safeName}_event_details.pdf`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      showCloseButton
      className="!max-w-4xl"
    >
      <div className="max-h-[85vh] space-y-6 overflow-y-auto pr-1">
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <CalendarDays className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white">Event Details</h1>

              <p className="mt-1 text-sm text-white/80">
                Complete information, schedule, and documents.
              </p>
            </div>
          </div>
        </div>

        {/* Banner + Name Section */}
        <div className={`${CARD_BASE} p-6`}>
          <div className="flex flex-col items-center">
            <div
              className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border-4 border-white text-white/80 shadow-lg sm:h-64"
              style={{ backgroundImage: GRADIENT }}
            >
              <CalendarDays size={40} />
              <span className="mt-2 text-sm">{schedule}</span>
              <span className="mt-0.5 text-xs">{timeRange}</span>
            </div>

            <h2 className={`mt-4 text-center text-xl font-bold ${HEADING}`}>
              {event.purpose}
            </h2>

            <p className={`flex items-center gap-1 text-center ${MUTED}`}>
              <MapPin size={14} className="shrink-0 text-[#2E5A99]" />
              {event.venue?.venue ?? "No venue"}
            </p>

            <p className={`mt-2 max-w-xl text-center text-sm ${MUTED}`}>
              {event.office?.office_name ?? "No office"}
            </p>

            {/* Event Status */}
            <div className="mt-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#B7E8C6] bg-[#DCFCE7] px-4 py-1 text-xs font-medium text-[#15803D]">
                <CircleCheck size={14} />
                APPROVED
              </span>
            </div>
          </div>
        </div>

        {/* Booking Info + Requested By */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<CalendarDays size={18} className="text-[#2E5A99]" />}
              title="Booking Information"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Venue">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={14} className="shrink-0 text-[#2E5A99]" />
                  {event.venue?.venue ?? "—"}
                </span>
              </InfoRow>

              <InfoRow label="Office">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 size={14} className="shrink-0 text-[#2E5A99]" />
                  {event.office?.office_name ?? "—"}
                </span>
              </InfoRow>

              <InfoRow label="Schedule">{schedule}</InfoRow>

              <InfoRow label="Time">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={14} className="shrink-0 text-[#2E5A99]" />
                  {timeRange}
                </span>
              </InfoRow>

              <InfoRow label="Number of Days">
                {String(event.number_of_days ?? "—")}
              </InfoRow>
            </div>
          </div>

          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<UserIcon size={18} className="text-[#2E5A99]" />}
              title="Requested By"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Full Name">{event.requested_by || "—"}</InfoRow>

              <InfoRow label="Contact Number">
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={14} className="text-[#2E5A99]" />
                  {event.tel_number || "—"}
                </span>
              </InfoRow>

              <InfoRow label="Email Address">
                <span className="inline-flex items-center gap-1.5 break-all">
                  <Mail size={14} className="shrink-0 text-[#2E5A99]" />
                  {event.email || "—"}
                </span>
              </InfoRow>
            </div>
          </div>
        </div>

        {/* Booking slip */}
        <DocumentActions
          title="Event Booking Slip"
          filename={`FCU-Event-Booking-Slip-${event.event_booking_id ?? "record"}.pdf`}
          mimeType="application/pdf"
          disabled={!event.event_booking_id}
          emptyText="This event has no booking slip attached."
          onOpen={async (mode) => {
            const response =
              mode === "download"
                ? await EventBookingService.downloadBookingSlip(
                    event.event_booking_id!,
                  )
                : await EventBookingService.previewBookingSlip(
                    event.event_booking_id!,
                  );
            return new Blob([response.data], { type: "application/pdf" });
          }}
        />

        {/* Letters of request */}
        {letters.length === 0 ? (
          <DocumentActions
            title="Letter of Request"
            filename=""
            disabled
            emptyText="No letter of request is attached."
            onOpen={async () => new Blob()}
          />
        ) : (
          letters.map((letter: EventLetter) => (
            <DocumentActions
              key={letter.attachment_id}
              title="Letter of Request"
              filename={letter.original_filename}
              mimeType={letter.mime_type}
              autoPreview
              onOpen={async (mode) => {
                const response =
                  mode === "download"
                    ? await EventBookingService.downloadAttachment(
                        event.event_booking_id!,
                        letter.attachment_id,
                      )
                    : await EventBookingService.previewAttachment(
                        event.event_booking_id!,
                        letter.attachment_id,
                      );
                return new Blob([response.data], {
                  type:
                    letter.mime_type ||
                    response.data.type ||
                    "application/octet-stream",
                });
              }}
            />
          ))
        )}

        {/* Approved */}
        <div className={`${CARD_BASE} p-5`}>
          <SectionTitle
            icon={<CircleCheck size={18} className="text-[#2E5A99]" />}
            title="Approved"
          />

          <p className={`text-sm ${VALUE}`}>
            {formatApproved(event.approved_at)}
          </p>
        </div>

        {/* Approval History */}
        <div className={`${CARD_BASE} p-5`}>
          <SectionTitle
            icon={<ClipboardList size={18} className="text-[#2E5A99]" />}
            title="Approval History"
          />

          {approvals.length === 0 ? (
            <p className={`text-sm ${MUTED}`}>
              No approval actions have been recorded.
            </p>
          ) : (
            <div className="space-y-4">
              {approvals.map((approval, index) => {
                const approved = approval.action === "approved";

                return (
                  <div
                    key={
                      approval.event_booking_approval_id ??
                      approval.approval_id ??
                      index
                    }
                    className="flex gap-3 rounded-xl border border-[#E5E8EF] p-4"
                  >
                    <div
                      className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        approved
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#FEE2E2] text-[#B91C1C]"
                      }`}
                    >
                      {approved ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <XCircle size={18} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className={`font-semibold ${VALUE}`}>
                        {approved ? "Approved" : "Rejected"}
                      </p>

                      <p className={`mt-1 text-xs ${MUTED}`}>
                        {getApproverName(approval)} ·{" "}
                        {formatStage(approval.approval_stage)}
                      </p>

                      {approval.remarks && (
                        <p className={`mt-2 text-sm ${MUTED}`}>
                          {approval.remarks}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-[#8A97B8]">
                        {formatTimestamp(approval.created_at)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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

export default ViewEventFormModal;