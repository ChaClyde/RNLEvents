import { useEffect, useState, type FC, type FormEvent, type ReactNode } from "react";
import { CalendarClock, Loader2, Wrench } from "lucide-react";

import Modal from "../../../components/Modal";
import VehicleMaintenanceService from "../../../services/VehicleMaintenanceService";
import type { VehicleColumns } from "../../../interfaces/VehicleColumns";
import type {
  MaintenanceFieldErrors,
  VehicleMaintenanceColumns,
} from "../../../interfaces/VehicleMaintenanceColumns";
import {
  emptyMaintenanceForm,
  getToday,
  maintenanceToForm,
  parseMaintenanceError,
  type MaintenanceFormValues,
} from "../../../interfaces/VehicleHelpers";
import { VehicleFormError } from "../../Vehicle/components/VehicleFormFields";

interface VehicleMaintenanceFormModalProps {
  // null = scheduling new maintenance
  record: VehicleMaintenanceColumns | null;
  vehicles: VehicleColumns[];
  isOpen: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  refreshKey: () => void;
}

// Palette shared with the Add Vehicle and Add Venue modals
const GRADIENT = "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:bg-[#F5F8FF] disabled:opacity-70";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const FieldError: FC<{ messages?: string[] }> = ({ messages }) =>
  messages?.[0] ? (
    <p className="mt-1 text-xs text-[#B91C1C]">{messages[0]}</p>
  ) : null;

const VehicleMaintenanceFormModal: FC<VehicleMaintenanceFormModalProps> = ({
  record,
  vehicles,
  isOpen,
  onClose,
  onSaved,
  refreshKey,
}) => {
  const isEdit = record !== null;

  const [form, setForm] = useState<MaintenanceFormValues>(emptyMaintenanceForm);
  const [errors, setErrors] = useState<MaintenanceFieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const today = getToday();

  // Start from the record (or a clean form) every time the modal opens
  useEffect(() => {
    if (isOpen) {
      setForm(record ? maintenanceToForm(record) : emptyMaintenanceForm);
      setErrors({});
      setServerError("");
    }
  }, [isOpen, record]);

  const closeModal = () => {
    if (saving) return;
    onClose();
  };

  const handleChange = <K extends keyof MaintenanceFormValues>(
    field: K,
    value: MaintenanceFormValues[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!isEdit && !form.vehicle_id) {
      setErrors({ vehicle_id: ["Please select a vehicle."] });
      return;
    }

    const payload = {
      reason: form.reason.trim(),
      notes: form.notes.trim() || null,
      date_start: form.date_start,
      date_end: form.date_end,
    };

    try {
      setSaving(true);
      setErrors({});
      setServerError("");

      const res = record
        ? await VehicleMaintenanceService.updateMaintenance(
            record.maintenance_id,
            payload,
          )
        : await VehicleMaintenanceService.storeMaintenance({
            vehicle_id: Number(form.vehicle_id),
            ...payload,
          });

      onSaved(res.data.message);
      refreshKey();
      onClose();
    } catch (error) {
      const { status, message, fieldErrors } = parseMaintenanceError(
        error,
        "Failed to save the maintenance record.",
      );

      if (status === 422) {
        setErrors(fieldErrors);
        // A record that is no longer scheduled cannot be edited
        setServerError(fieldErrors.status?.[0] ?? "");
      } else {
        setServerError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <Modal isOpen={isOpen} onClose={closeModal} showCloseButton>
      <form
        onSubmit={handleSubmit}
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <Wrench className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>

              <h1 className="text-2xl font-bold">
                {isEdit ? "Edit Maintenance" : "Schedule Maintenance"}
              </h1>

              <p className="mt-1 text-sm text-white/80">
                The vehicle can't be booked on these days. Requesters will be
                told it isn't available.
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

        <VehicleFormError message={serverError} />

        {/* Maintenance Details */}
        <div className={CARD}>
          <SectionTitle
            icon={<CalendarClock size={18} className="text-[#2E5A99]" />}
            title="Maintenance Details"
          />

          <div className="space-y-4">
            {/* Vehicle */}
            <div>
              <label className={LABEL} htmlFor="maintenance_vehicle">
                Vehicle {!isEdit && <span className="text-[#B91C1C]">*</span>}
              </label>

              <select
                id="maintenance_vehicle"
                value={form.vehicle_id}
                onChange={(e) => handleChange("vehicle_id", e.target.value)}
                disabled={isEdit}
                className={INPUT}
              >
                <option value="">Choose a vehicle</option>

                {vehicles.map((vehicle) => (
                  <option key={vehicle.vehicle_id} value={vehicle.vehicle_id}>
                    {vehicle.vehicle_name} ({vehicle.plate_number})
                  </option>
                ))}
              </select>

              {isEdit && (
                <p className="mt-1.5 text-xs text-[#8A97B8]">
                  The vehicle can't be changed. Delete this record and schedule
                  a new one instead.
                </p>
              )}

              <FieldError messages={errors.vehicle_id} />
            </div>

            {/* Reason */}
            <div>
              <label className={LABEL} htmlFor="maintenance_reason">
                Reason <span className="text-[#B91C1C]">*</span>
              </label>

              <input
                id="maintenance_reason"
                type="text"
                value={form.reason}
                onChange={(e) => handleChange("reason", e.target.value)}
                placeholder="e.g. Oil change"
                required
                autoFocus
                className={INPUT}
              />

              <FieldError messages={errors.reason} />
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL} htmlFor="maintenance_start">
                  First day out of service
                </label>

                <input
                  id="maintenance_start"
                  type="date"
                  min={isEdit ? undefined : today}
                  value={form.date_start}
                  onChange={(e) => handleChange("date_start", e.target.value)}
                  className={INPUT}
                />

                <FieldError messages={errors.date_start} />
              </div>

              <div>
                <label className={LABEL} htmlFor="maintenance_end">
                  Last day out of service
                </label>

                <input
                  id="maintenance_end"
                  type="date"
                  min={form.date_start || (isEdit ? undefined : today)}
                  value={form.date_end}
                  onChange={(e) => handleChange("date_end", e.target.value)}
                  className={INPUT}
                />

                <FieldError messages={errors.date_end} />
              </div>
            </div>

            <p className="text-xs text-[#8A97B8]">
              Whole days, including both the first and the last day.
            </p>

            {/* Notes */}
            <div>
              <label className={LABEL} htmlFor="maintenance_notes">
                Notes
              </label>

              <textarea
                id="maintenance_notes"
                rows={3}
                value={form.notes}
                onChange={(e) => handleChange("notes", e.target.value)}
                placeholder="Optional details, e.g. the shop or technician"
                className={INPUT}
              />

              <FieldError messages={errors.notes} />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button
            type="button"
            onClick={closeModal}
            disabled={saving}
            className={BTN_SECONDARY}
          >
            Cancel
          </button>

          <button type="submit" disabled={saving} className={BTN_PRIMARY}>
            {saving ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Wrench size={17} />
                {isEdit ? "Save Changes" : "Schedule Maintenance"}
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// Card heading with an icon, same pattern as the Add Vehicle modal.
const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

export default VehicleMaintenanceFormModal;