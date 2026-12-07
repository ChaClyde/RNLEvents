import { type FC, type FormEvent, useEffect, useState } from "react";
import { Trash2, Truck, Gauge, AlertTriangle, User } from "lucide-react";

import Modal from "../../../components/Modal";
import VehicleService from "../../../services/VehicleService";
import CloseButton from "../../../components/Button/CloseButton";
import SubmitButton from "../../../components/Button/SubmitButton";
import type { VehicleColumns } from "../../../interfaces/VehicleColumns";
import {
  getVehicleStatusLabel,
  getVehicleStatusStyle,
  parseVehicleError,
} from "../../../interfaces/VehicleHelpers";
import { VehicleFormError } from "./VehicleFormFields";

interface DeleteVehicleFormModalProps {
  vehicle: VehicleColumns | null;
  onDeleteVehicle: (message: string) => void;
  refreshKey: () => void;
  isOpen: boolean;
  onClose: () => void;
}

const DeleteVehicleFormModal: FC<DeleteVehicleFormModalProps> = ({
  vehicle,
  onDeleteVehicle,
  refreshKey,
  isOpen,
  onClose,
}) => {
  const [loadingDestroy, setLoadingDestroy] = useState(false);
  const [serverError, setServerError] = useState("");

  // Start clean every time the modal opens or a different vehicle is shown
  useEffect(() => {
    if (isOpen) setServerError("");
  }, [isOpen, vehicle?.vehicle_id]);

  // Don't let the modal close (backdrop, X, Cancel) while the delete is running
  const handleClose = () => {
    if (loadingDestroy) return;
    onClose();
  };

  const handleDestroyVehicle = async (e: FormEvent) => {
    e.preventDefault();
    if (!vehicle || loadingDestroy) return;

    try {
      setLoadingDestroy(true);
      setServerError("");

      const res = await VehicleService.destroyVehicle(vehicle.vehicle_id);

      // Any 2xx counts as success (not only 200)
      if (res.status >= 200 && res.status < 300) {
        onDeleteVehicle(res.data?.message ?? "Vehicle moved to Trash Bin.");
        refreshKey();
        onClose();
      }
    } catch (error) {
      setServerError(
        parseVehicleError(error, "Failed to delete the vehicle.").message,
      );
    } finally {
      setLoadingDestroy(false);
    }
  };

  if (!isOpen || !vehicle) return null;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} showCloseButton>
      <form onSubmit={handleDestroyVehicle} className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
            <Trash2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Delete Vehicle</h1>
            <p className="mt-1 text-sm text-white/85">
              This vehicle will no longer be available for new bookings.
            </p>
          </div>
        </div>

        <VehicleFormError message={serverError} />

        {/* Big image + name */}
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="h-64 w-full bg-[#EDF0F5]">
            {vehicle.image_url ? (
              <img
                src={vehicle.image_url}
                alt={vehicle.vehicle_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#8A97B8]">
                <Truck size={48} />
              </div>
            )}
          </div>

          <div className="flex items-start justify-between gap-3 p-6">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-[#112138]">
                {vehicle.vehicle_name}
              </h2>
              <p className="mt-1 text-sm tracking-wide text-[#5B6678]">
                Plate No. {vehicle.plate_number}
              </p>
            </div>

            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getVehicleStatusStyle(
                vehicle.status,
              )}`}
            >
              {getVehicleStatusLabel(vehicle.status)}
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-3 flex items-center gap-2">
              <Gauge className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">Type</h3>
            </div>
            <p className="text-lg font-medium text-[#112138]">
              {vehicle.vehicle_type ?? "—"}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-3 flex items-center gap-2">
              <Truck className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">Seating</h3>
            </div>
            <p className="text-lg font-medium text-[#112138]">
              {vehicle.capacity} seats
            </p>
            {vehicle.seating_notes && (
              <p className="mt-1 text-xs text-[#5B6678]">
                {vehicle.seating_notes}
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-3 flex items-center gap-2">
              <User className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">Person in Charge</h3>
            </div>
            <p className="text-lg font-medium text-[#112138]">
              {vehicle.person_in_charge ?? "—"}
            </p>
          </div>
        </div>

        {/* Warning */}
        <div className="flex items-start gap-3 rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#7A5600]" />
          <p className="text-sm text-[#7A5600]">
            This moves the vehicle to the Trash Bin. Existing booking records
            keep their details, but the vehicle won't be selectable for new
            bookings. You can restore it later.
          </p>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 border-t border-[#E5E8EF] pt-5">
          {!loadingDestroy && (
            <CloseButton label="Cancel" onClose={handleClose} />
          )}

          <SubmitButton
            label="Delete Vehicle"
            loading={loadingDestroy}
            loadingLabel="Deleting..."
          />
        </div>
      </form>
    </Modal>
  );
};

export default DeleteVehicleFormModal;