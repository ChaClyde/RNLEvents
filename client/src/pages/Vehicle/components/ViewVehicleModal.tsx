import type { FC, ReactNode } from "react";
import { Link } from "react-router-dom";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Download,
  Gauge,
  Hash,
  StickyNote,
  Truck,
  User as UserIcon,
  Users,
  Wrench,
} from "lucide-react";

import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import type { VehicleColumns } from "../../../interfaces/VehicleColumns";
import {
  getVehicleAvailability,
  getVehicleStatusLabel,
  getVehicleStatusStyle,
} from "../../../interfaces/VehicleHelpers";

interface ViewVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicle: VehicleColumns | null;
}

// Palette shared with the User and Venue modals
const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD_BASE =
  "rounded-2xl border border-[#C9D6EE] bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const MUTED = "text-[#5B6678]";
const VALUE = "text-[#112138]";
const HEADING = "text-[#112138]";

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

const ViewVehicleModal: FC<ViewVehicleModalProps> = ({
  isOpen,
  onClose,
  vehicle,
}) => {
  if (!isOpen || !vehicle) return null;

  const availability = getVehicleAvailability(vehicle);
  const statusLabel = getVehicleStatusLabel(availability);

  // Export vehicle details to PDF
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
    doc.text("VEHICLE DETAILS REPORT", 105, 15, { align: "center" });

    // Subtitle in accent yellow (#FFB800)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(255, 184, 0);
    doc.text("FilSched - Vehicle Management System", 105, 23, {
      align: "center",
    });

    // Vehicle name
    doc.setTextColor(50, 50, 50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(vehicle.vehicle_name, 14, 47, { maxWidth: 120 });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(91, 102, 120);
    doc.text(`Plate No.: ${vehicle.plate_number}`, 14, 54);

    // Status
    doc.setTextColor(50, 50, 50);
    doc.setFont("helvetica", "bold");
    doc.text("VEHICLE STATUS", 145, 47);

    doc.setFont("helvetica", "normal");
    if (availability === "available") {
      doc.setTextColor(21, 128, 61);
    } else if (availability === "maintenance") {
      doc.setTextColor(180, 110, 0);
    } else {
      doc.setTextColor(185, 28, 28);
    }
    doc.text(statusLabel.toUpperCase(), 145, 54);

    doc.setTextColor(50, 50, 50);

    autoTable(doc, {
      ...tableBase,
      startY: 63,
      head: [["VEHICLE INFORMATION", "DETAILS"]],
      body: [
        ["Vehicle Name", vehicle.vehicle_name],
        ["Plate Number", vehicle.plate_number],
        ["Vehicle Type", vehicle.vehicle_type || "—"],
        ["Capacity", `${vehicle.capacity} seats`],
        ["Seating Notes", vehicle.seating_notes || "—"],
        ["Status", statusLabel],
      ],
      headStyles: {
        fillColor: [46, 90, 153],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

    autoTable(doc, {
      ...tableBase,
      startY: getFinalY(63) + 8,
      head: [["PERSON IN CHARGE", "DETAILS"]],
      body: [["Full Name", vehicle.person_in_charge || "Not assigned"]],
      headStyles: {
        fillColor: [16, 31, 53],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

    autoTable(doc, {
      ...tableBase,
      startY: getFinalY(63) + 8,
      head: [["AVAILABILITY AND MAINTENANCE", "DETAILS"]],
      body: [
        ["Status", statusLabel],
        ["Notice", vehicle.availability_message || "No notices"],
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

    const safeName = vehicle.vehicle_name.replace(/[^a-zA-Z0-9_-]/g, "_");

    doc.save(`${safeName}_vehicle_details.pdf`);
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
              <Truck className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white">
                Vehicle Details
              </h1>

              <p className="mt-1 text-sm text-white/80">
                Complete information and availability.
              </p>
            </div>
          </div>
        </div>

        {/* Image + Name Section */}
        <div className={`${CARD_BASE} p-6`}>
          <div className="flex flex-col items-center">
            {vehicle.image_url ? (
              <img
                src={vehicle.image_url}
                alt={vehicle.vehicle_name}
                className="h-48 w-full rounded-2xl border-4 border-[#2E5A99] object-cover shadow-lg shadow-[#2E5A99]/20 sm:h-64"
              />
            ) : (
              <div
                className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border-4 border-white text-white/80 shadow-lg sm:h-64"
                style={{ backgroundImage: GRADIENT }}
              >
                <Truck size={40} />
                <span className="mt-2 text-sm">No vehicle image</span>
              </div>
            )}

            <h2 className={`mt-4 text-center text-xl font-bold ${HEADING}`}>
              {vehicle.vehicle_name}
            </h2>

            <p className={`text-center tracking-wide ${MUTED}`}>
              Plate No. {vehicle.plate_number}
            </p>

            {/* Status */}
            <div className="mt-3">
              <span
                className={`inline-flex items-center rounded-full px-4 py-1 text-xs font-semibold ${getVehicleStatusStyle(
                  availability,
                )}`}
              >
                {statusLabel.toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* Vehicle Info + Person in Charge */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<Truck size={18} className="text-[#2E5A99]" />}
              title="Vehicle Information"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Plate Number">
                <span className="inline-flex items-center gap-1.5">
                  <Hash size={14} className="text-[#2E5A99]" />
                  {vehicle.plate_number}
                </span>
              </InfoRow>

              {vehicle.vehicle_type && (
                <InfoRow label="Vehicle Type">
                  <span className="inline-flex items-center gap-1.5">
                    <Gauge size={14} className="text-[#2E5A99]" />
                    {vehicle.vehicle_type}
                  </span>
                </InfoRow>
              )}

              <InfoRow label="Capacity">
                <span className="inline-flex items-center gap-1.5">
                  <Users size={14} className="text-[#2E5A99]" />
                  {vehicle.capacity} seats
                </span>
              </InfoRow>

              <InfoRow label="Seating Notes">
                <span className="inline-flex items-start gap-1.5">
                  <StickyNote
                    size={14}
                    className="mt-0.5 shrink-0 text-[#2E5A99]"
                  />
                  {vehicle.seating_notes || "—"}
                </span>
              </InfoRow>
            </div>
          </div>

          <div className={`${CARD_BASE} p-5`}>
            <SectionTitle
              icon={<UserIcon size={18} className="text-[#2E5A99]" />}
              title="Person in Charge"
            />

            {vehicle.person_in_charge ? (
              <div className="space-y-4 text-sm">
                <InfoRow label="Full Name">{vehicle.person_in_charge}</InfoRow>
              </div>
            ) : (
              <p className={`text-sm ${MUTED}`}>
                No person in charge assigned.
              </p>
            )}
          </div>
        </div>

        {/* Availability and Maintenance */}
        <div className={`${CARD_BASE} p-5`}>
          <SectionTitle
            icon={<Wrench size={18} className="text-[#2E5A99]" />}
            title="Availability and Maintenance"
          />

          <div className="space-y-4 text-sm">
            <InfoRow label="Current Status">{statusLabel}</InfoRow>

            <InfoRow label="Notice">
              {vehicle.availability_message || "No maintenance or notices."}
            </InfoRow>
          </div>

          <Link
            to="/vehicle-maintenance"
            onClick={onClose}
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#2E5A99] underline transition hover:text-[#1B3A80]"
          >
            <Wrench size={14} />
            Open Maintenance Sheet
          </Link>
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

export default ViewVehicleModal;