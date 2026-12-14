import { useEffect, useState, type FC, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Building2, FileText, Phone, ToggleRight } from "lucide-react";

import Modal from "../../../components/Modal";
import { guideFormMistakes } from "../../../components/FormGuide/formGuide";
import SubmitButton from "../../../components/Button/SubmitButton";
import CloseButton from "../../../components/Button/CloseButton";
import FloatingLabelInput from "../../../components/Input/FloatingLabelInput";

import OfficeService from "../../../services/OfficeService";

import type {
  OfficeFieldErrors,
  OfficeStatus,
} from "../../../interfaces/OfficeColumns";

interface AddOfficeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOfficeAdded: (message: string) => void;
  refreshKey?: () => void;
}

const AddOfficeModal: FC<AddOfficeModalProps> = ({
  isOpen,
  onClose,
  onOfficeAdded,
  refreshKey,
}) => {
  const [loadingStore, setLoadingStore] = useState(false);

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

  // Start with a clean form every time the modal opens
  useEffect(() => {
    if (isOpen) {
      setOfficeCode("");
      setOfficeName("");
      setOfficeType("");
      setDescription("");
      setContactEmail("");
      setContactNumber("");
      setLocation("");
      setStatus("active");
      setErrors({});
      setFormError("");
    }
  }, [isOpen]);

  const handleStoreOffice = async (e: FormEvent) => {
    e.preventDefault();

    try {
      setLoadingStore(true);
      setErrors({});
      setFormError("");

      const res = await OfficeService.storeOffice({
        office_code: officeCode,
        office_name: officeName,
        office_type: officeType || null,
        description: description || null,
        contact_email: contactEmail || null,
        contact_number: contactNumber || null,
        location: location || null,
        status,
      });

      onOfficeAdded(res.data.message);
      refreshKey?.();
      onClose();
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 422) {
        const fieldErrors: OfficeFieldErrors = error.response.data.errors ?? {};
        setErrors(fieldErrors);
        guideFormMistakes(fieldErrors);

        if (Object.keys(fieldErrors).length === 0) {
          setFormError(
            error.response.data.message ??
              "Please check the form and try again.",
          );
        }
      } else if (isAxiosError(error) && error.response?.data?.message) {
        setFormError(error.response.data.message);
      } else {
        setFormError("Unable to save the office. Please try again.");
      }
      console.error("Unexpected error occurred during store office: ", error);
    } finally {
      setLoadingStore(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={loadingStore ? () => {} : onClose}
      showCloseButton
    >
      <form onSubmit={handleStoreOffice} className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#2E5A99_0%,#101F35_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
            <Building2 className="h-6 w-6" />
          </div>

          <div>
            <h1 className="text-xl font-bold">Add Office</h1>
            <p className="mt-1 text-sm text-white/85">
              Register a new university office and its contact information.
              Fields marked with an asterisk are required.
            </p>
          </div>
        </div>

        {/* Office Summary (live preview of the new office) */}
        <div className="rounded-2xl bg-white p-6 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="flex flex-col items-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#E3EBFF] text-[#2E5A99]">
              <Building2 size={32} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#112138]">
              {officeName.trim() || "New office"}
            </h2>
            <p className="text-[#5B6678]">
              {officeCode.trim() || "No office code"}
              {officeType.trim() && ` • ${officeType.trim()}`}
            </p>

            <div className="mt-3">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                  status === "active"
                    ? "bg-[#E7F6E3] text-[#3A9D23]"
                    : "bg-[#F1F3F7] text-[#5B6678]"
                }`}
              >
                {status === "active" ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </div>

        {/* Office Identification */}
        <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="mb-5 flex items-center gap-2">
            <Building2 size={18} className="text-[#2E5A99]" />
            <h2 className="font-semibold text-[#112138]">
              Office Identification
            </h2>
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
          <div className="mb-5 flex items-center gap-2">
            <FileText size={18} className="text-[#2E5A99]" />
            <h2 className="font-semibold text-[#112138]">Office Information</h2>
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
          <div className="mb-5 flex items-center gap-2">
            <Phone size={18} className="text-[#2E5A99]" />
            <h2 className="font-semibold text-[#112138]">
              Contact Information
            </h2>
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
          <div className="mb-5 flex items-center gap-2">
            <ToggleRight size={18} className="text-[#3A9D23]" />
            <h2 className="font-semibold text-[#112138]">Office Status</h2>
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

        {formError && (
          <p role="alert" className="text-sm font-medium text-[#B91C1C]">
            {formError}
          </p>
        )}

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t border-[#E5E8EF] pt-5">
          {!loadingStore && <CloseButton label="Cancel" onClose={onClose} />}

          <SubmitButton
            label="Save Office"
            loading={loadingStore}
            loadingLabel="Saving Office..."
          />
        </div>
      </form>
    </Modal>
  );
};

export default AddOfficeModal;