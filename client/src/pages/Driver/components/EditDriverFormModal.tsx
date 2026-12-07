import { useEffect, useState, type FC, type FormEvent } from "react";
import { Loader2, Pencil } from "lucide-react";

import Modal from "../../../components/Modal";
import DriverService from "../../../services/DriverService";
import type {
  DriverColumns,
  DriverFieldErrors,
} from "../../../interfaces/DriverColumns";
import { parseApiErrors } from "../../../interfaces/ApiErrorHelpers";
import {
  buildDriverPayload,
  driverToForm,
  emptyDriverForm,
  validateDriverForm,
  type DriverFormValues,
} from "../../../interfaces/DriverHelpers";
import DriverFormFields, {
  BTN_PRIMARY,
  BTN_SECONDARY,
  DriverFormError,
  GRADIENT,
} from "./DriverFormFields";

interface EditDriverFormModalProps {
  driver: DriverColumns | null;
  onDriverUpdated: (message: string) => void;
  refreshKey: () => void;
  isOpen: boolean;
  onClose: () => void;
}

const EditDriverFormModal: FC<EditDriverFormModalProps> = ({
  driver,
  onDriverUpdated,
  refreshKey,
  isOpen,
  onClose,
}) => {
  const [loadingUpdate, setLoadingUpdate] = useState(false);
  const [form, setForm] = useState<DriverFormValues>(emptyDriverForm);
  const [errors, setErrors] = useState<DriverFieldErrors>({});
  const [serverError, setServerError] = useState("");

  // Load the selected driver into the form each time the modal opens
  useEffect(() => {
    if (isOpen && driver) {
      setForm(driverToForm(driver));
      setErrors({});
      setServerError("");
    }
  }, [isOpen, driver]);

  const closeModal = () => {
    if (loadingUpdate) return;
    onClose();
  };

  const handleChange = <K extends keyof DriverFormValues>(
    field: K,
    value: DriverFormValues[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleUpdateDriver = async (e: FormEvent) => {
    e.preventDefault();
    if (!driver) return;

    setServerError("");

    const validation = validateDriverForm(form);

    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    try {
      setLoadingUpdate(true);
      setErrors({});

      const res = await DriverService.updateDriver(
        driver.driver_id,
        buildDriverPayload(form),
      );

      if (res.status === 200) {
        onDriverUpdated(res.data.message);
        refreshKey();
        onClose();
      }
    } catch (error) {
      const { status, message, fieldErrors } =
        parseApiErrors<DriverFieldErrors>(
          error,
          "Failed to update the driver.",
        );

      if (status === 422) {
        setErrors(fieldErrors);
      } else {
        setServerError(message);
      }
    } finally {
      setLoadingUpdate(false);
    }
  };

  if (!driver) return null;

  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <Modal isOpen={isOpen} onClose={closeModal} showCloseButton>
      <form
        onSubmit={handleUpdateDriver}
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <Pencil className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>

              <h1 className="text-2xl font-bold">Edit Driver</h1>

              <p className="mt-1 text-sm text-white/80">
                Update this driver's information and availability.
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
        />

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button
            type="button"
            onClick={closeModal}
            disabled={loadingUpdate}
            className={BTN_SECONDARY}
          >
            Close
          </button>

          <button type="submit" disabled={loadingUpdate} className={BTN_PRIMARY}>
            {loadingUpdate ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Updating Driver...
              </>
            ) : (
              <>
                <Pencil size={17} />
                Update Driver
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default EditDriverFormModal;