import { type FC, type FormEvent, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Trash2, UserRound } from "lucide-react";

import Modal from "../../../components/Modal";
import DriverService from "../../../services/DriverService";
import type { DriverColumns } from "../../../interfaces/DriverColumns";
import { parseApiErrors } from "../../../interfaces/ApiErrorHelpers";
import {
  getAvailabilityPeriod,
  getDriverStatusStyle,
} from "../../../interfaces/DriverHelpers";
import { BTN_SECONDARY, CARD, DriverFormError } from "./DriverFormFields";

interface DeleteDriverFormModalProps {
  driver: DriverColumns | null;
  onDeleteDriver: (message: string) => void;
  refreshKey: () => void;
  isOpen: boolean;
  onClose: () => void;
}

const DELETE_GRADIENT = "linear-gradient(90deg, #B91C1C 0%, #3F0D0D 100%)";

const BTN_DELETE =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-60";

const DeleteDriverFormModal: FC<DeleteDriverFormModalProps> = ({
  driver,
  onDeleteDriver,
  refreshKey,
  isOpen,
  onClose,
}) => {
  const [loadingDestroy, setLoadingDestroy] = useState(false);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    if (isOpen) setServerError("");
  }, [isOpen]);

  const closeModal = () => {
    if (loadingDestroy) return;
    onClose();
  };

  const handleDestroyDriver = async (e: FormEvent) => {
    e.preventDefault();
    if (!driver) return;

    try {
      setLoadingDestroy(true);
      setServerError("");

      const res = await DriverService.destroyDriver(driver.driver_id);

      if (res.status === 200) {
        onDeleteDriver(res.data.message);
        refreshKey();
        onClose();
      }
    } catch (error) {
      setServerError(
        parseApiErrors(error, "Failed to delete the driver.").message,
      );
    } finally {
      setLoadingDestroy(false);
    }
  };

  if (!isOpen || !driver) return null;

  const period = getAvailabilityPeriod(driver);

  return (
    <Modal isOpen={isOpen} onClose={closeModal} showCloseButton>
      <form
        onSubmit={handleDestroyDriver}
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

              <h1 className="text-2xl font-bold">Delete Driver</h1>

              <p className="mt-1 text-sm text-white/80">
                This driver will be moved to Trash and can be restored later.
              </p>
            </div>
          </div>
        </div>

        <DriverFormError message={serverError} />

        {/* Driver Info */}
        <div className={`${CARD} p-6`}>
          <div className="flex flex-col items-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
              <UserRound size={32} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#112138]">
              {driver.driver_name}
            </h2>

            <span
              className={`mt-2 inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${getDriverStatusStyle(
                driver.driver_status,
              )}`}
            >
              {driver.driver_status}
            </span>

            {period && <p className="mt-1 text-xs text-[#5B6678]">{period}</p>}

            {driver.contact_number && (
              <p className="mt-3 text-sm text-[#5B6678]">
                {driver.contact_number}
              </p>
            )}

            {driver.email && (
              <p className="text-sm text-[#5B6678]">{driver.email}</p>
            )}
          </div>
        </div>

        {/* Warning */}
        <div className="flex items-start gap-3 rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#7A5600]" />
          <p className="text-sm text-[#7A5600]">
            This moves the driver to the Trash Bin. They won't be available for
            new trip assignments, and you can restore or permanently delete them
            from there.
          </p>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button
            type="button"
            onClick={closeModal}
            disabled={loadingDestroy}
            className={BTN_SECONDARY}
          >
            Cancel
          </button>

          <button type="submit" disabled={loadingDestroy} className={BTN_DELETE}>
            {loadingDestroy ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 size={17} />
                Move to Trash
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default DeleteDriverFormModal;