import { useEffect, useState, type FC, type FormEvent, type ReactNode } from "react";
import {
  AtSign,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Phone,
  Trash2,
  Truck,
  Upload,
  User as UserIcon,
  Wrench,
} from "lucide-react";

import Modal from "../../../components/Modal";
import VehicleService from "../../../services/VehicleService";
import type {
  VehicleColumns,
  VehicleFieldErrors,
  VehicleStatus,
} from "../../../interfaces/VehicleColumns";
import {
  buildVehicleFormData,
  emptyVehicleForm,
  parseVehicleError,
  validateVehicleImage,
  vehicleToForm,
  VEHICLE_STATUS_OPTIONS,
  type VehicleFormValues,
} from "../../../interfaces/VehicleHelpers";

import { VehicleFormError } from "./VehicleFormFields";

import VehicleMaintenanceSection from "./VehicleMaintenanceSection";

interface EditVehicleFormModalProps {
  vehicle: VehicleColumns | null;
  onVehicleUpdated: (message: string) => void;
  refreshKey: () => void;
  isOpen: boolean;
  onClose: () => void;
}

// Palette shared with the Add Vehicle and Add Venue modals
const GRADIENT = "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-2 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF] disabled:opacity-50";

const EditVehicleFormModal: FC<EditVehicleFormModalProps> = ({
  vehicle,
  onVehicleUpdated,
  refreshKey,
  isOpen,
  onClose,
}) => {
  const [loadingUpdate, setLoadingUpdate] = useState(false);
  const [form, setForm] = useState<VehicleFormValues>(emptyVehicleForm);
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [errors, setErrors] = useState<VehicleFieldErrors>({});
  const [serverError, setServerError] = useState("");

  // Create a preview for a newly chosen photo and release it when it changes
  useEffect(() => {
    const url = image ? URL.createObjectURL(image) : null;
    setImagePreview(url);

    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [image]);

  // Load the selected vehicle into the form each time the modal opens
  useEffect(() => {
    if (isOpen && vehicle) {
      setForm(vehicleToForm(vehicle));
      setImage(null);
      setImageError("");
      setRemoveImage(false);
      setErrors({});
      setServerError("");
    }
  }, [isOpen, vehicle]);

  const closeModal = () => {
    if (loadingUpdate) return;
    onClose();
  };

  const handleChange = <K extends keyof VehicleFormValues>(
    field: K,
    value: VehicleFormValues[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleImageInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = ""; // allow choosing the same file again

    if (!file) return;

    const problem = validateVehicleImage(file);
    setImageError(problem ?? "");

    if (problem) return;

    setImage(file);
    setRemoveImage(false);
  };

  const handleRemoveImage = () => {
    setImageError("");

    // A newly chosen file is discarded first; the saved photo comes back
    if (image) {
      setImage(null);
      return;
    }

    setRemoveImage(true);
  };

  const handleUpdateVehicle = async (e: FormEvent) => {
    e.preventDefault();
    if (!vehicle) return;

    try {
      setLoadingUpdate(true);
      setErrors({});
      setServerError("");

      const res = await VehicleService.updateVehicle(
        vehicle.vehicle_id,
        buildVehicleFormData(form, image, removeImage),
      );

      if (res.status === 200) {
        onVehicleUpdated(res.data.message);
        refreshKey();
        onClose();
      }
    } catch (error) {
      const { status, message, fieldErrors } = parseVehicleError(
        error,
        "Failed to update the vehicle.",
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

  if (!vehicle) return null;

  const preview = imagePreview ?? (removeImage ? null : vehicle.image_url);
  const canRemove =
    Boolean(image) || (Boolean(vehicle.image_url) && !removeImage);

  const hasErrors = Object.values(errors).some(Boolean) || Boolean(imageError);

  return (
    <Modal isOpen={isOpen} onClose={closeModal} showCloseButton>
      <form
        onSubmit={handleUpdateVehicle}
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

              <h1 className="text-2xl font-bold">Edit Vehicle</h1>

              <p className="mt-1 text-sm text-white/80">
                Update the vehicle's photo and details.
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

        {vehicle.availability_message && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4 text-sm text-[#7A5600]">
            <Wrench size={18} className="mt-0.5 shrink-0" />
            <p>
              {vehicle.availability_message} Maintenance is managed from the
              Maintenance Sheet, not this form.
            </p>
          </div>
        )}

        {/* Vehicle Photo (large) */}
        <div className={CARD}>
          <SectionTitle
            icon={<ImageIcon size={18} className="text-[#2E5A99]" />}
            title="Vehicle Photo"
          />

          {preview ? (
            <div className="relative h-72 w-full overflow-hidden rounded-2xl border-4 border-[#2E5A99] shadow-lg shadow-[#2E5A99]/20 sm:h-96">
              <img
                src={preview}
                alt="Vehicle preview"
                className="h-full w-full object-cover"
              />

              <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-end gap-2 bg-gradient-to-t from-black/60 to-transparent p-4">
                <label className={`${BTN_SECONDARY} cursor-pointer`}>
                  <Upload size={16} />
                  Change Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageInput}
                    className="hidden"
                  />
                </label>

                {canRemove && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className={BTN_DANGER}
                  >
                    <Trash2 size={15} />
                    Remove
                  </button>
                )}
              </div>
            </div>
          ) : (
            <label className="flex h-72 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C9D6EE] bg-[#F5F8FF] p-6 text-center transition hover:border-[#2E5A99] hover:bg-[#E3EBFF] sm:h-96">
              <div className="mb-4 rounded-full bg-white p-5 shadow-md shadow-[#2E5A99]/15">
                <Upload size={40} className="text-[#2E5A99]" />
              </div>

              <span className="text-lg font-bold text-[#112138]">
                Click to upload vehicle photo
              </span>

              <span className="mt-1 text-sm text-[#5B6678]">
                JPG, PNG, or WEBP. Maximum file size: 2MB.
              </span>

              <span className="mt-1 text-xs text-[#8A97B8]">
                A wide, landscape photo works best.
              </span>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageInput}
                className="hidden"
              />
            </label>
          )}

          <FieldError message={imageError || errors.image_path?.[0]} />
        </div>

        {/* Vehicle Information */}
        <div className={CARD}>
          <SectionTitle
            icon={<Truck size={18} className="text-[#2E5A99]" />}
            title="Vehicle Information"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vehicle_name" className={LABEL}>
                Vehicle Name <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="vehicle_name"
                type="text"
                value={form.vehicle_name}
                onChange={(e) => handleChange("vehicle_name", e.target.value)}
                placeholder="e.g. School Van"
                required
                className={INPUT}
              />
              <FieldError message={errors.vehicle_name?.[0]} />
            </div>

            <div>
              <label htmlFor="plate_number" className={LABEL}>
                Plate Number <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="plate_number"
                type="text"
                value={form.plate_number}
                onChange={(e) => handleChange("plate_number", e.target.value)}
                placeholder="e.g. ABC 1234"
                required
                className={INPUT}
              />
              <FieldError message={errors.plate_number?.[0]} />
            </div>

            <div>
              <label htmlFor="vehicle_type" className={LABEL}>
                Vehicle Type
              </label>
              <input
                id="vehicle_type"
                type="text"
                value={form.vehicle_type}
                onChange={(e) => handleChange("vehicle_type", e.target.value)}
                placeholder="e.g. Van, Bus, Sedan"
                className={INPUT}
              />
              <FieldError message={errors.vehicle_type?.[0]} />
            </div>

            <div>
              <label htmlFor="capacity" className={LABEL}>
                Seating Capacity <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="capacity"
                type="number"
                min="1"
                value={form.capacity}
                onChange={(e) => handleChange("capacity", e.target.value)}
                placeholder="Number of seats"
                required
                className={INPUT}
              />
              <FieldError message={errors.capacity?.[0]} />
            </div>

            <div>
              <label htmlFor="seating_notes" className={LABEL}>
                Seating Notes
              </label>
              <input
                id="seating_notes"
                type="text"
                value={form.seating_notes}
                onChange={(e) => handleChange("seating_notes", e.target.value)}
                placeholder="e.g. front seats only"
                className={INPUT}
              />
              <FieldError message={errors.seating_notes?.[0]} />
            </div>

            <div>
              <label htmlFor="vehicle_status" className={LABEL}>
                Vehicle Status
              </label>
              <select
                id="vehicle_status"
                value={form.status}
                onChange={(e) =>
                  handleChange("status", e.target.value as VehicleStatus)
                }
                className={INPUT}
              >
                {VEHICLE_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[#8A97B8]">
                Available, Unavailable, and Under Maintenance update the
                booking list and the schedule calendar.
              </p>
              <FieldError message={errors.status?.[0]} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="vehicle_description" className={LABEL}>
                Description
              </label>
              <textarea
                id="vehicle_description"
                rows={3}
                value={form.description}
                onChange={(e) => handleChange("description", e.target.value)}
                placeholder="Shown to requesters when they pick this vehicle"
                className={INPUT}
              />
              <FieldError message={errors.description?.[0]} />
            </div>
          </div>
        </div>

        {/* Person in Charge */}
        <div className={CARD}>
          <SectionTitle
            icon={<UserIcon size={18} className="text-[#2E5A99]" />}
            title="Person in Charge"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="person_in_charge" className={LABEL}>
                Full Name
              </label>
              <input
                id="person_in_charge"
                type="text"
                value={form.person_in_charge}
                onChange={(e) =>
                  handleChange("person_in_charge", e.target.value)
                }
                placeholder="Enter the name of the person in charge"
                className={INPUT}
              />
              <FieldError message={errors.person_in_charge?.[0]} />
            </div>

            <div>
              <label htmlFor="pic_contact_number" className={LABEL}>
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={14} className="text-[#2E5A99]" />
                  Contact Number
                </span>
              </label>
              <input
                id="pic_contact_number"
                type="tel"
                value={form.pic_contact_number}
                onChange={(e) =>
                  handleChange("pic_contact_number", e.target.value)
                }
                placeholder="e.g. 09123456789"
                maxLength={30}
                className={INPUT}
              />
              <FieldError message={errors.pic_contact_number?.[0]} />
            </div>

            <div>
              <label htmlFor="pic_email" className={LABEL}>
                <span className="inline-flex items-center gap-1.5">
                  <AtSign size={14} className="text-[#2E5A99]" />
                  Email Address
                </span>
              </label>
              <input
                id="pic_email"
                type="email"
                value={form.pic_email}
                onChange={(e) => handleChange("pic_email", e.target.value)}
                placeholder="e.g. person@filamer.edu.ph"
                maxLength={255}
                className={INPUT}
              />
              <FieldError message={errors.pic_email?.[0]} />
            </div>
          </div>
        </div>

        <VehicleMaintenanceSection
          vehicleId={vehicle.vehicle_id}
          onChanged={refreshKey}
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
                Updating Vehicle...
              </>
            ) : (
              <>
                <Pencil size={17} />
                Update Vehicle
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

// Inline validation message
const FieldError: FC<{ message?: string }> = ({ message }) =>
  message ? <p className="mt-1 text-xs text-[#B91C1C]">{message}</p> : null;

export default EditVehicleFormModal;