import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Upload,
  User as UserIcon,
  UserCog,
} from "lucide-react";

import Modal from "../../../components/Modal";

import type { RoleColumns } from "../../../interfaces/RoleColumns";
import type { OfficeColumns } from "../../../interfaces/OfficeColumns";
import type { UserColumns } from "../../../interfaces/UserColumns";

import RoleService from "../../../services/RoleService";
import OfficeService from "../../../services/OfficeService";
import UserService from "../../../services/UserService";

interface EditUserFormModalProps {
  user: UserColumns | null;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: (message: string) => void;
}

interface UserFormData {
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix_name: string;
  position: string;
  contact_number: string;
  email: string;
  username: string;
  role_id: string;
  office_id: string;
  account_status: "Active" | "Inactive";
}

interface ApiErrorResponse {
  response?: {
    data?: {
      message?: string;
      errors?: Record<string, string[] | string>;
    };
  };
}

const initialFormData: UserFormData = {
  first_name: "",
  middle_name: "",
  last_name: "",
  suffix_name: "",
  position: "",
  contact_number: "",
  email: "",
  username: "",
  role_id: "",
  office_id: "",
  account_status: "Active",
};

const MAX_PHOTO_SIZE = 2 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/jpg",
  "image/webp",
];

// Palette taken from the role pages (same as Add User)
const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const INPUT_ERROR =
  "border-[#F5A3A3] focus:border-[#B91C1C] focus:ring-[#B91C1C]/20";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const EditUserFormModal = ({
  user,
  isOpen,
  onClose,
  onUserUpdated,
}: EditUserFormModalProps) => {
  const [formData, setFormData] = useState<UserFormData>(initialFormData);

  const [roles, setRoles] = useState<RoleColumns[]>([]);
  const [offices, setOffices] = useState<OfficeColumns[]>([]);

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState("");

  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removeCurrentPhoto, setRemoveCurrentPhoto] = useState(false);

  // Full name preview
  const fullName = useMemo(
    () =>
      [
        formData.first_name,
        formData.middle_name,
        formData.last_name,
        formData.suffix_name,
      ]
        .filter(Boolean)
        .join(" "),
    [formData],
  );

  // Initialize form whenever the modal opens or selected user changes
  useEffect(() => {
    if (!isOpen || !user) return;

    setFormData({
      first_name: user.first_name ?? "",
      middle_name: user.middle_name ?? "",
      last_name: user.last_name ?? "",
      suffix_name: user.suffix_name ?? "",
      position: user.position ?? "",
      contact_number: user.contact_number ?? "",
      email: user.email ?? "",
      username: user.username ?? "",
      role_id: String(user.role_id ?? ""),
      office_id: String(user.office_id ?? ""),
      account_status: user.account_status ?? "Active",
    });

    setPhotoPreview(user.profile_photo_url ?? null);
    setProfilePhoto(null);
    setRemoveCurrentPhoto(false);

    setErrors({});
    setGeneralError("");
  }, [isOpen, user]);

  // Load roles and offices
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const loadOptions = async () => {
      setLoadingOptions(true);
      setGeneralError("");

      try {
        const [roleResponse, officeResponse] = await Promise.all([
          RoleService.loadRoles(),
          OfficeService.loadOffices(),
        ]);

        if (cancelled) return;

        const roleData = roleResponse.data?.roles;
        const officeData = officeResponse.data?.offices;

        const activeRoles: RoleColumns[] = Array.isArray(roleData)
          ? roleData.filter(
              (role: RoleColumns) =>
                role.status === "active" && !role.is_deleted,
            )
          : [];

        const activeOffices: OfficeColumns[] = Array.isArray(officeData)
          ? officeData.filter(
              (office: OfficeColumns) =>
                office.status === "active" && !office.is_deleted,
            )
          : [];

        // Keep the currently assigned role visible,
        // even if it has already become inactive.
        if (
          user?.role &&
          !activeRoles.some((role) => role.role_id === user.role_id)
        ) {
          activeRoles.push(user.role);
        }

        // Keep the currently assigned office visible,
        // even if it has already become inactive.
        if (
          user?.office &&
          !activeOffices.some((office) => office.office_id === user.office_id)
        ) {
          activeOffices.push(user.office);
        }

        setRoles(activeRoles);
        setOffices(activeOffices);
      } catch (error) {
        console.error("Error loading roles and offices:", error);

        if (!cancelled) {
          setGeneralError(
            "Unable to load roles and offices. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingOptions(false);
        }
      }
    };

    void loadOptions();

    return () => {
      cancelled = true;
    };
  }, [isOpen, user]);

  // Generate and clean up preview URL for selected photo
  useEffect(() => {
    if (!profilePhoto) return;

    const objectUrl = URL.createObjectURL(profilePhoto);

    setPhotoPreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [profilePhoto]);

  if (!isOpen || !user) return null;

  // Handle text and select inputs
  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));
  };

  // Handle profile photo selection
  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setGeneralError("");

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setGeneralError("Please upload a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      setGeneralError("Profile photo must not exceed 2MB.");
      event.target.value = "";
      return;
    }

    setProfilePhoto(file);
    setRemoveCurrentPhoto(false);

    // Allow selecting the same file again later.
    event.target.value = "";
  };

  // Remove current or newly selected profile photo
  const handleRemovePhoto = () => {
    setProfilePhoto(null);
    setPhotoPreview(null);
    setRemoveCurrentPhoto(true);
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.first_name.trim()) {
      newErrors.first_name = "First name is required.";
    }

    if (!formData.last_name.trim()) {
      newErrors.last_name = "Last name is required.";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!formData.username.trim()) {
      newErrors.username = "Username is required.";
    }

    if (!formData.role_id) {
      newErrors.role_id = "Please select a role.";
    }

    if (!formData.office_id) {
      newErrors.office_id = "Please select an office.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // Submit updated user information
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!validateForm()) return;

    setSubmitting(true);
    setGeneralError("");

    try {
      const payload = {
        first_name: formData.first_name.trim(),
        middle_name: formData.middle_name.trim() || null,
        last_name: formData.last_name.trim(),
        suffix_name: formData.suffix_name.trim() || null,
        position: formData.position.trim() || null,
        contact_number: formData.contact_number.trim() || null,
        email: formData.email.trim(),
        username: formData.username.trim(),
        role_id: Number(formData.role_id),
        office_id: Number(formData.office_id),
        account_status: formData.account_status,
      };

      // Update user information
      await UserService.updateUser(user.user_id, payload);

      // Upload new profile photo, if selected
      if (profilePhoto) {
        const photoData = new FormData();

        photoData.append("profile_photo", profilePhoto);

        await UserService.uploadProfilePhoto(user.user_id, photoData);
      }

      // Remove existing profile photo, if requested
      else if (removeCurrentPhoto) {
        await UserService.removeProfilePhoto(user.user_id);
      }

      // Notify parent component
      onUserUpdated("User account updated successfully.");
    } catch (error: unknown) {
      console.error("Error updating user:", error);

      const apiError = error as ApiErrorResponse;
      const responseErrors = apiError.response?.data?.errors;

      if (responseErrors && typeof responseErrors === "object") {
        const mappedErrors: Record<string, string> = {};

        Object.entries(responseErrors).forEach(([key, value]) => {
          mappedErrors[key] = Array.isArray(value)
            ? String(value[0])
            : String(value);
        });

        setErrors(mappedErrors);
      }

      setGeneralError(
        apiError.response?.data?.message ||
          "Unable to update the user account. Please check the details and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} showCloseButton>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <UserCog className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>

              <h1 className="text-2xl font-bold">Edit User</h1>

              <p className="mt-1 text-sm text-white/80">
                Update the user's information and account settings.
              </p>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {generalError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
          >
            <AlertCircle size={20} className="mt-0.5 shrink-0" />
            <div>{generalError}</div>
          </div>
        )}

        {/* Profile Photo */}
        <div className={CARD}>
          <div className="flex flex-col items-center">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-[#2E5A99] bg-[#F1F4FA] shadow-lg shadow-[#2E5A99]/20">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Profile preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon size={36} className="text-[#8A97B8]" />
              )}
            </div>

            <h2 className="mt-4 text-lg font-bold text-[#112138]">
              {fullName || "Profile Photo"}
            </h2>

            <p className="mt-1 text-xs text-[#5B6678]">
              JPG, PNG, or WEBP. Maximum file size: 2MB.
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <label
                className={`${BTN_SECONDARY} cursor-pointer ${
                  submitting ? "pointer-events-none opacity-50" : ""
                }`}
              >
                <Upload size={16} />
                Change Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/jpg,image/webp"
                  onChange={handlePhotoChange}
                  disabled={submitting}
                  className="hidden"
                />
              </label>

              {photoPreview && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  disabled={submitting}
                  className="rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-5 py-2.5 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF] disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Personal Information */}
        <div className={CARD}>
          <SectionTitle
            icon={<UserIcon size={18} className="text-[#2E5A99]" />}
            title="Personal Information"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="First Name"
              name="first_name"
              value={formData.first_name}
              onChange={handleChange}
              error={errors.first_name}
              disabled={submitting}
              required
              placeholder="Enter first name"
            />

            <InputField
              label="Middle Name"
              name="middle_name"
              value={formData.middle_name}
              onChange={handleChange}
              error={errors.middle_name}
              disabled={submitting}
              placeholder="Enter middle name"
            />

            <InputField
              label="Last Name"
              name="last_name"
              value={formData.last_name}
              onChange={handleChange}
              error={errors.last_name}
              disabled={submitting}
              required
              placeholder="Enter last name"
            />

            <InputField
              label="Suffix"
              name="suffix_name"
              value={formData.suffix_name}
              onChange={handleChange}
              error={errors.suffix_name}
              disabled={submitting}
              placeholder="e.g. Jr., Sr., III"
            />

            <InputField
              label="Position"
              name="position"
              value={formData.position}
              onChange={handleChange}
              error={errors.position}
              disabled={submitting}
              placeholder="e.g. Office Secretary"
            />

            <InputField
              label="Contact Number"
              name="contact_number"
              value={formData.contact_number}
              onChange={handleChange}
              error={errors.contact_number}
              disabled={submitting}
              placeholder="Enter contact number"
            />
          </div>
        </div>

        {/* Account Information */}
        <div className={CARD}>
          <SectionTitle
            icon={<AtSign size={18} className="text-[#2E5A99]" />}
            title="Account Information"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Email Address"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              disabled={submitting}
              required
              placeholder="Enter email address"
            />

            <InputField
              label="Username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              error={errors.username}
              disabled={submitting}
              required
              placeholder="Enter username"
            />

            {/* Role */}
            <div>
              <label htmlFor="role_id" className={LABEL}>
                Role <span className="text-[#B91C1C]">*</span>
              </label>

              <select
                id="role_id"
                name="role_id"
                value={formData.role_id}
                onChange={handleChange}
                disabled={loadingOptions || submitting}
                className={`${INPUT} ${errors.role_id ? INPUT_ERROR : ""}`}
              >
                <option value="">
                  {loadingOptions ? "Loading roles..." : "Select role"}
                </option>

                {roles.map((role) => (
                  <option key={role.role_id} value={role.role_id}>
                    {role.name}
                    {role.status !== "active" ? " (Inactive)" : ""}
                  </option>
                ))}
              </select>

              <FieldError message={errors.role_id} />
              {!user?.role_id && (
                <p className="mt-1.5 text-xs text-[#5B6678]">
                  This person confirmed their email and is waiting for a role. Choose a role and set the account to Active before they can sign in.
                </p>
              )}
            </div>

            {/* Office */}
            <div>
              <label htmlFor="office_id" className={LABEL}>
                Office <span className="text-[#B91C1C]">*</span>
              </label>

              <select
                id="office_id"
                name="office_id"
                value={formData.office_id}
                onChange={handleChange}
                disabled={loadingOptions || submitting}
                className={`${INPUT} ${errors.office_id ? INPUT_ERROR : ""}`}
              >
                <option value="">
                  {loadingOptions ? "Loading offices..." : "Select office"}
                </option>

                {offices.map((office) => (
                  <option key={office.office_id} value={office.office_id}>
                    {office.office_name}
                    {office.status !== "active" ? " (Inactive)" : ""}
                  </option>
                ))}
              </select>

              <FieldError message={errors.office_id} />
            </div>

            {/* Account Status */}
            <div>
              <label htmlFor="account_status" className={LABEL}>
                Account Status
              </label>

              <select
                id="account_status"
                name="account_status"
                value={formData.account_status}
                onChange={handleChange}
                disabled={submitting}
                className={`${INPUT} ${
                  errors.account_status ? INPUT_ERROR : ""
                }`}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <FieldError message={errors.account_status} />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className={BTN_SECONDARY}
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={submitting || loadingOptions}
            className={BTN_PRIMARY}
          >
            {submitting ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <CheckCircle2 size={17} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// Card heading with an icon, same pattern as the Add User modal.
const SectionTitle = ({ icon, title }: { icon: ReactNode; title: string }) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

// Inline field error message.
const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="mt-1 text-xs text-[#B91C1C]">{message}</p> : null;

// Reusable text input.
interface InputFieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  error?: string;
}

const InputField = ({
  label,
  name,
  value,
  onChange,
  type = "text",
  required = false,
  disabled = false,
  placeholder = "",
  error,
}: InputFieldProps) => (
  <div>
    <label htmlFor={name} className={LABEL}>
      {label} {required && <span className="text-[#B91C1C]">*</span>}
    </label>

    <input
      id={name}
      name={name}
      type={type}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder={placeholder}
      aria-invalid={!!error}
      className={`${INPUT} ${error ? INPUT_ERROR : ""}`}
    />

    <FieldError message={error} />
  </div>
);

export default EditUserFormModal;