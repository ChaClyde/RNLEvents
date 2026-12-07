import { useEffect, useState, type FC, type FormEvent } from "react";
import { Loader2, UserRound } from "lucide-react";

import Modal from "../../../components/Modal";
import DriverService from "../../../services/DriverService";
import type { DriverFieldErrors } from "../../../interfaces/DriverColumns";
import {
  buildDriverPayload,
  emptyDriverForm,
  validateDriverForm,
  type DriverFormValues,
} from "../../../interfaces/DriverHelpers";
import { parseApiErrors } from "../../../interfaces/ApiErrorHelpers";
import DriverFormFields, { DriverFormError } from "./DriverFormFields";

interface AddDriverFormModalProps {
  onDriverAdded: (message: string) => void;
  isOpen: boolean;
  onClose: () => void;
  refreshKey: () => void;
}

// Palette shared with the Add Vehicle and Add Venue modals
const GRADIENT = "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const AddDriverFormModal: FC<AddDriverFormModalProps> = ({
  onDriverAdded,
  isOpen,
  onClose,
  refreshKey,
}) => {
  const [loadingStore, setLoadingStore] = useState(false);
  const [form, setForm] = useState<DriverFormValues>(emptyDriverForm);
  const [errors, setErrors] = useState<DriverFieldErrors>({});
  const [serverError, setServerError] = useState("");

  // Start from a clean form every time the modal opens
  useEffect(() => {
    if (isOpen) {
      setForm(emptyDriverForm);
      setErrors({});
      setServerError("");
    }
  }, [isOpen]);

  const closeModal = () => {
    if (loadingStore) return;
    onClose();
  };

  const handleChange = <K extends keyof DriverFormValues>(
    field: K,
    value: DriverFormValues[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleStoreDriver = async (e: FormEvent) => {
    e.preventDefault();
    setServerError("");

    const validation = validateDriverForm(form);

    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    try {
      setLoadingStore(true);
      setErrors({});

      const res = await DriverService.storeDriver(buildDriverPayload(form));

      if (res.status === 201) {
        onDriverAdded(res.data.message);
        refreshKey();
        onClose();
      }
    } catch (error) {
      const { status, message, fieldErrors } =
        parseApiErrors<DriverFieldErrors>(error, "Failed to save the driver.");

      if (status === 422) {
        setErrors(fieldErrors);
      } else {
        setServerError(message);
      }
    } finally {
      setLoadingStore(false);
    }
  };

  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <Modal isOpen={isOpen} onClose={closeModal} showCloseButton>
      <form
        onSubmit={handleStoreDriver}
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <UserRound className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>

              <h1 className="text-2xl font-bold">Add Driver</h1>

              <p className="mt-1 text-sm text-white/80">
                Register a driver with their contact details and current
                availability.
              </p>
            </div>
          </div>
        </div>

        {/* Validation summary */}
        {hasErrors && (
          <div
            role="alert"
            className="rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
          >
            Please fix the highlighted fields below and try again.
          </div>
        )}

        <DriverFormError message={serverError} />

        <DriverFormFields
          values={form}
          errors={errors}
          onChange={handleChange}
          autoFocus
        />

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button
            type="button"
            onClick={closeModal}
            disabled={loadingStore}
            className={BTN_SECONDARY}
          >
            Cancel
          </button>

          <button type="submit" disabled={loadingStore} className={BTN_PRIMARY}>
            {loadingStore ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Saving Driver...
              </>
            ) : (
              <>
                <UserRound size={17} />
                Save Driver
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AddDriverFormModal;