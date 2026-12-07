import { useEffect, useState, type FC, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  Pencil,
  Building2,
  FileText,
  Phone,
  ToggleRight,
  Info,
} from "lucide-react";
import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import SubmitButton from "../../../components/Button/SubmitButton";
import FloatingLabelInput from "../../../components/Input/FloatingLabelInput";
import OfficeService from "../../../services/OfficeService";
import type {
  OfficeColumns,
  OfficeFieldErrors,
  OfficePayload,
  OfficeStatus,
} from "../../../interfaces/OfficeColumns";

interface EditOfficeModalProps {
  office: OfficeColumns | null; // the modal is open while an office is selected
  onClose: () => void;
  onOfficeUpdated: (message: string) => void;
  refreshKey?: () => void;
}

const EditOfficeModal: FC<EditOfficeModalProps> = ({
  office,
  onClose,
  onOfficeUpdated,
  refreshKey,
}) => {
  const [loadingUpdate, setLoadingUpdate] = useState(false);

  const [officeCode, setOfficeCode] = useState("");
  const [officeName, setOfficeName] = useState("");
  const [officeType, setOfficeType] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState<OfficeStatus>("active");

  const [errors, setErrors] = useState<OfficeFieldErrors>({});
  const [formError, setFormError] = useState("");

  // Load the selected office into the form each time a different office is opened
  useEffect(() => {
    if (office) {
      setOfficeCode(office.office_code ?? "");
      setOfficeName(office.office_name ?? "");
      setOfficeType(office.office_type ?? "");
      setDescription(office.description ?? "");
      setContactEmail(office.contact_email ?? "");
      setContactNumber(office.contact_number ?? "");
      setLocation(office.location ?? "");
      setStatus(office.status ?? "active");
      setErrors({});
      setFormError("");
    }
  }, [office]);

  const handleUpdateOffice = async (e: FormEvent) => {
    e.preventDefault();
    if (!office) return;

    const payload: OfficePayload = {
      office_code: officeCode.trim(),
      office_name: officeName.trim(),
      office_type: officeType.trim() || null,
      description: description.trim() || null,
      contact_email: contactEmail.trim() || null,
      contact_number: contactNumber.trim() || null,
      location: location.trim() || null,
      status,
    };

    try {
      setLoadingUpdate(true);
      setErrors({});
      setFormError("");

      const res = await OfficeService.updateOffice(office.office_id, payload);

      onOfficeUpdated(res.data.message);
      refreshKey?.();
      onClose();
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 422) {
        const fieldErrors: OfficeFieldErrors = error.response.data.errors ?? {};
        setErrors(fieldErrors);

        if (Object.keys(fieldErrors).length === 0) {
          setFormError(
            error.response.data.message ??
              "Please check the form and try again.",
          );
        }
      } else if (isAxiosError(error) && error.response?.data?.message) {
        setFormError(error.response.data.message);
      } else {
        setFormError("Unable to update the office. Please try again.");
      }
      console.error("Unexpected error occurred during updating office: ", error);
    } finally {
      setLoadingUpdate(false);
    }
  };

  if (!office) return null;

  const isActive = office.status === "active";

  return (
    <Modal
      isOpen={office !== null}
      // don't allow closing while the update request is in flight
      onClose={loadingUpdate ? () => {} : onClose}
      showCloseButton
    >
      <form onSubmit={handleUpdateOffice} className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#2E5A99_0%,#101F35_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
            <Pencil className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Edit Office</h1>
            <p className="mt-1 text-sm text-white/85">
              Update the office information and contact details.
            </p>
          </div>
        </div>

        {/* Office Summary */}
        <div className="rounded-2xl bg-white p-6 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="flex flex-col items-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#E3EBFF] text-[#2E5A99]">
              <Building2 size={32} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#112138]">
              {office.office_name}
            </h2>
            <p className="text-[#5B6678]">
              {office.office_code}
              {office.office_type && ` • ${office.office_type}`}
            </p>

            <div className="mt-3">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                  isActive
                    ? "bg-[#E7F6E3] text-[#3A9D23]"
                    : "bg-[#F1F3F7] text-[#5B6678]"
                }`}
              >
                {isActive ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {/* Office Identification */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <Building2 className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">
                Office Identification
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FloatingLabelInput
                label="Office Code"
                type="text"
                name="office_code"
                value={officeCode}
                onChange={(e) => setOfficeCode(e.target.value)}
                required
                autoFocus
                errors={errors.office_code}
              />

              <FloatingLabelInput
                label="Office Name"
                type="text"
                name="office_name"
                value={officeName}
                onChange={(e) => setOfficeName(e.target.value)}
                required
                errors={errors.office_name}
              />

              <FloatingLabelInput
                label="Office Type"
                type="text"
                name="office_type"
                value={officeType}
                onChange={(e) => setOfficeType(e.target.value)}
                errors={errors.office_type}
              />
            </div>
          </div>

          {/* Office Information */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">
                Office Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <FloatingLabelInput
                label="Description"
                type="text"
                name="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                errors={errors.description}
              />

              <FloatingLabelInput
                label="Office Location"
                type="text"
                name="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                errors={errors.location}
              />
            </div>
          </div>

          {/* Contact Information */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <Phone className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">
                Contact Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FloatingLabelInput
                label="Contact Email"
                type="email"
                name="contact_email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                errors={errors.contact_email}
              />

              <FloatingLabelInput
                label="Contact Number"
                type="text"
                name="contact_number"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                errors={errors.contact_number}
              />
            </div>
          </div>

          {/* Status */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <ToggleRight className="text-[#3A9D23]" size={18} />
              <h3 className="font-semibold text-[#112138]">Office Status</h3>
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OfficeStatus)}
              className="w-full rounded-lg border border-[#E5E8EF] bg-white px-4 py-3 text-sm text-[#112138] outline-none transition focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/20"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            {errors.status && (
              <p className="mt-1 text-sm text-[#B91C1C]">{errors.status[0]}</p>
            )}
          </div>

          {/* Details */}
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <Info className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">Details</h3>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-[#5B6678]">Assigned Users</p>
                <p className="font-semibold tabular-nums text-[#112138]">
                  {office.users_count}
                </p>
              </div>
              <div>
                <p className="text-[#5B6678]">Office Code</p>
                <p className="font-semibold text-[#112138]">
                  {office.office_code}
                </p>
              </div>
            </div>
          </div>
        </div>

        {formError && (
          <p role="alert" className="text-sm font-medium text-[#B91C1C]">
            {formError}
          </p>
        )}

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t border-[#E5E8EF] pt-5">
          {!loadingUpdate && <CloseButton label="Close" onClose={onClose} />}
          <SubmitButton
            label="Update Office"
            loading={loadingUpdate}
            loadingLabel="Updating Office..."
          />
        </div>
      </form>
    </Modal>
  );
};

export default EditOfficeModal;