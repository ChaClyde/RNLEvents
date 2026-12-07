import { useEffect, useState, type FC, type FormEvent } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Loader2,
  Trash2,
  Truck,
  Wrench,
} from "lucide-react";

import Modal from "../../../components/Modal";
import VehicleMaintenanceService from "../../../services/VehicleMaintenanceService";
import type { VehicleMaintenanceColumns } from "../../../interfaces/VehicleMaintenanceColumns";
import {
  formatDateRange,
  getMaintenancePhaseLabel,
  getMaintenancePhaseStyle,
  parseMaintenanceError,
} from "../../../interfaces/VehicleHelpers";
import { VehicleFormError } from "../../Vehicle/components/VehicleFormFields";

interface VehicleMaintenanceDeleteModalProps {
  record: VehicleMaintenanceColumns | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleted: (message: string) => void;
  refreshKey: () => void;
}

// Palette shared with the Add Vehicle and Add Venue modals
const DELETE_GRADIENT = "linear-gradient(90deg, #B91C1C 0%, #3F0D0D 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DELETE =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-60";

const VehicleMaintenanceDeleteModal: FC<VehicleMaintenanceDeleteModalProps> = ({
  record,
  isOpen,
  onClose,
  onDeleted,
  refreshKey,
}) => {
  const [deleting, setDeleting] = useState(false);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    if (isOpen) setServerError("");
  }, [isOpen]);

  const closeModal = () => {
    if (deleting) return;
    onClose();
  };

  const handleDelete = async (e: FormEvent) => {
    e.preventDefault();
    if (!record) return;

    try {
      setDeleting(true);
      setServerError("");

      const res = await VehicleMaintenanceService.destroyMaintenance(
        record.maintenance_id,
      );

      onDeleted(res.data.message);
      refreshKey();
      onClose();
    } catch (error) {
      setServerError(
        parseMaintenanceError(error, "Failed to delete the maintenance record.")
          .message,
      );
    } finally {
      setDeleting(false);
    }
  };

  if (!isOpen || !record) return null;

  // Only scheduled records block the vehicle
  const blocksVehicle = record.status === "scheduled";

  return (
    <Modal isOpen={isOpen} onClose={closeModal} showCloseButton>
      <form
        onSubmit={handleDelete}
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: DELETE_GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <Trash2 className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>

              <h1 className="text-2xl font-bold">Delete Maintenance</h1>

              <p className="mt-1 text-sm text-white/80">
                This removes the record from the sheet for good.
              </p>
            </div>
          </div>
        </div>

        <VehicleFormError message={serverError} />

        {/* Record */}
        <div className={`${CARD} space-y-3`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#112138]">
                <Wrench size={18} className="text-[#2E5A99]" />
                {record.reason}
              </h2>
              {record.notes && (
                <p className="mt-1 text-sm text-[#5B6678]">{record.notes}</p>
              )}
            </div>

            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getMaintenancePhaseStyle(
                record.phase,
              )}`}
            >
              {getMaintenancePhaseLabel(record.phase)}
            </span>
          </div>

          <div className="space-y-2 border-t border-[#E5E8EF] pt-3 text-sm text-[#5B6678]">
            <p className="flex items-center gap-2">
              <Truck size={15} className="shrink-0 text-[#2E5A99]" />
              {record.vehicle?.vehicle_name ?? "Vehicle unavailable"}
              {record.vehicle ? ` (${record.vehicle.plate_number})` : ""}
            </p>

            <p className="flex items-center gap-2">
              <CalendarDays size={15} className="shrink-0 text-[#2E5A99]" />
              {formatDateRange(record.date_start, record.date_end)}
            </p>
          </div>
        </div>

        {blocksVehicle ? (
          <div className="flex items-start gap-3 rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-[#7A5600]"
            />
            <p className="text-sm text-[#7A5600]">
              This maintenance is still scheduled. Deleting it makes the vehicle
              bookable again on these dates. If the work was finished early, use
              "Mark done" instead so the record is kept.
            </p>
          </div>
        ) : null}

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button
            type="button"
            onClick={closeModal}
            disabled={deleting}
            className={BTN_SECONDARY}
          >
            Cancel
          </button>

          <button type="submit" disabled={deleting} className={BTN_DELETE}>
            {deleting ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 size={17} />
                Delete Record
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default VehicleMaintenanceDeleteModal;