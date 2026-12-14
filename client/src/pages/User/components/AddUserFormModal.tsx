import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  AtSign,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  RefreshCw,
  Upload,
  User as UserIcon,
  UserPlus,
} from "lucide-react";
import Modal from "../../../components/Modal";
import { FormMistakeSummary, guideFormMistakes } from "../../../components/FormGuide/formGuide";
import { useAuth } from "../../../contexts/AuthContext";
import { RoleSlug } from "../../../permissions";
import RoleService from "../../../services/RoleService";
import OfficeService from "../../../services/OfficeService";
import UserService from "../../../services/UserService";
import type { UserPayload } from "../../../interfaces/UserColumns";

interface AddUserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface RoleOption {
  role_id: number;
  name: string;
  slug: string;
  status: "active" | "inactive";
  is_deleted: boolean;
}

interface OfficeOption {
  office_id: number;
  office_name: string;
  status: "active" | "inactive";
  is_deleted: boolean;
}

type AccountStatus = "Active" | "Inactive";

interface FormDataState {
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix_name: string;
  email: string;
  username: string;
  position: string;
  contact_number: string;
  role_id: string;
  office_id: string;
  account_status: AccountStatus;
  password: string;
  password_confirmation: string;
}

const initialFormData: FormDataState = {
  first_name: "",
  middle_name: "",
  last_name: "",
  suffix_name: "",
  email: "",
  username: "",
  position: "",
  contact_number: "",
  role_id: "",
  office_id: "",
  account_status: "Active",
  password: "",
  password_confirmation: "",
};

// Palette taken from the role pages
const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const generateTemporaryPassword = (): string => {
  const characters =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";

  const randomValues = new Uint32Array(14);
  window.crypto.getRandomValues(randomValues);

  return Array.from(
    randomValues,
    (value) => characters[value % characters.length],
  ).join("");
};

const getErrorMessage = (error: unknown): string => {
  const axiosError = error as {
    response?: {
      data?: {
        message?: string;
        errors?: Record<string, string[]>;
      };
    };
    message?: string;
  };

  const validationErrors = axiosError.response?.data?.errors;

  if (validationErrors) {
    const firstError = Object.values(validationErrors)[0]?.[0];
    if (firstError) return firstError;
  }

  return (
    axiosError.response?.data?.message ||
    axiosError.message ||
    "Something went wrong. Please try again."
  );
};

const AddUserFormModal = ({
  isOpen,
  onClose,
  onSuccess,
}: AddUserFormModalProps) => {
  const { user } = useAuth();
  const officeHeadLocked = user?.role?.slug === RoleSlug.DEAN_OFFICE_HEAD;
  const [formData, setFormData] = useState<FormDataState>(initialFormData);

  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [offices, setOffices] = useState<OfficeOption[]>([]);

  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [mistakes, setMistakes] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [createdPassword, setCreatedPassword] = useState("");

  const [accountCreated, setAccountCreated] = useState(false);
  const [photoUploadWarning, setPhotoUploadWarning] = useState("");

  // Load active roles and offices.
  useEffect(() => {
    if (!isOpen || officeHeadLocked) return;

    const loadOptions = async () => {
      setLoadingOptions(true);
      setErrorMessage("");

      try {
        const [roleResponse, officeResponse] = await Promise.all([
          RoleService.loadRoles(),
          OfficeService.loadOffices(),
        ]);

        const roleData: RoleOption[] = roleResponse.data.roles ?? [];
        const officeData: OfficeOption[] = officeResponse.data.offices ?? [];

        setRoles(
          roleData.filter(
            (role) => role.status === "active" && !role.is_deleted,
          ),
        );

        setOffices(
          officeData.filter(
            (office) => office.status === "active" && !office.is_deleted,
          ),
        );
      } catch (error) {
        console.error("Error loading roles and offices:", error);
        setErrorMessage("Unable to load roles and offices. Please try again.");
      } finally {
        setLoadingOptions(false);
      }
    };

    loadOptions();
  }, [isOpen, officeHeadLocked]);

  // Reset form when the modal closes.
  useEffect(() => {
    if (!isOpen) {
      setFormData(initialFormData);
      setProfilePhoto(null);
      setPhotoPreview(null);
      setErrorMessage("");
      setSuccessMessage("");
      setCreatedPassword("");
      setShowPassword(false);
      setShowConfirmation(false);
      setAccountCreated(false);
      setPhotoUploadWarning("");
    }
  }, [isOpen]);

  // Clean up image preview URLs.
  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  if (!isOpen) return null;

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrorMessage("");
  };

  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/jpg", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setErrorMessage("Please upload a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage("Profile photo must not exceed 2MB.");
      event.target.value = "";
      return;
    }

    setProfilePhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    setErrorMessage("");
  };

  const handleRemovePhoto = () => {
    setProfilePhoto(null);
    setPhotoPreview(null);
  };

  const handleGeneratePassword = () => {
    const temporaryPassword = generateTemporaryPassword();

    setFormData((previous) => ({
      ...previous,
      password: temporaryPassword,
      password_confirmation: temporaryPassword,
    }));

    setCreatedPassword("");
    setErrorMessage("");
  };

  const validateForm = (): boolean => {
    const next: Record<string, string> = {};

    if (!formData.first_name.trim()) next.first_name = "First name is required.";
    if (!formData.last_name.trim()) next.last_name = "Last name is required.";
    if (!formData.email.trim()) next.email = "Email address is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      next.email = "Please enter a valid email address.";
    }
    if (!formData.username.trim()) next.username = "Username is required.";
    if (!officeHeadLocked && !formData.role_id) next.role_id = "Please select a role.";
    if (!officeHeadLocked && !formData.office_id) next.office_id = "Please select an office.";
    if (!formData.password) next.password = "Please generate a temporary password.";
    else if (formData.password.length < 8) {
      next.password = "The temporary password must be at least 8 characters.";
    }
    if (formData.password !== formData.password_confirmation) {
      next.password_confirmation = "The passwords do not match.";
    }

    setMistakes(next);
    if (Object.keys(next).length > 0) {
      guideFormMistakes(next);
      return false;
    }

    return true;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (accountCreated) return;

    setErrorMessage("");
    setMistakes({});
    setSuccessMessage("");
    setPhotoUploadWarning("");

    if (!validateForm()) return;

    setSubmitting(true);

    try {
      const payload = {
        first_name: formData.first_name.trim(),
        middle_name: formData.middle_name.trim() || null,
        last_name: formData.last_name.trim(),
        suffix_name: formData.suffix_name.trim() || null,
        email: formData.email.trim(),
        username: formData.username.trim(),
        position: formData.position.trim() || null,
        contact_number: formData.contact_number.trim() || null,
        ...(officeHeadLocked
          ? {}
          : {
              role_id: Number(formData.role_id),
              office_id: Number(formData.office_id),
            }),
        account_status: formData.account_status,
        password: formData.password,
        password_confirmation: formData.password_confirmation,
      };

      // Create user account.
      const response = await UserService.storeUser(payload as UserPayload);

      const createdUserId = response.data.user?.user_id;

      if (!createdUserId) {
        throw new Error(
          "The server did not return the newly created user's ID.",
        );
      }

      // Upload profile photo separately.
      if (profilePhoto) {
        const photoFormData = new FormData();
        photoFormData.append("profile_photo", profilePhoto);

        try {
          await UserService.uploadProfilePhoto(createdUserId, photoFormData);
        } catch (photoError) {
          console.error("Profile photo upload failed:", photoError);

          setPhotoUploadWarning(
            "The account was created, but the profile photo could not be uploaded. You can upload it later through Edit User.",
          );
        }
      }

      setCreatedPassword(formData.password);
      setSuccessMessage("User account created successfully.");
      setAccountCreated(true);

      // Refresh the parent list without closing this modal.
      onSuccess();
    } catch (error) {
      console.error("Error creating user:", error);
      const validationErrors = (error as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data?.errors;
      if (validationErrors) {
        const next = Object.fromEntries(
          Object.entries(validationErrors).flatMap(([field, messages]) =>
            messages[0] ? [[field, messages[0]]] : [],
          ),
        );
        setMistakes(next);
        guideFormMistakes(next);
        setErrorMessage("");
      } else {
        setErrorMessage(getErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPassword = async () => {
    try {
      await navigator.clipboard.writeText(createdPassword);
      setSuccessMessage("Password copied successfully.");
    } catch {
      setErrorMessage(
        "Unable to copy automatically. Please select and copy the password manually.",
      );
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
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <UserPlus className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>

              <h1 className="text-2xl font-bold">
                {accountCreated ? "User Account Created" : "Add New User"}
              </h1>

              <p className="mt-1 text-sm text-white/80">
                {accountCreated
                  ? "The account is ready. Share the temporary password below."
                  : "Create a new FilSched user account."}
              </p>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {successMessage && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-[#B7E8C6] bg-[#DCFCE7] px-4 py-3 text-sm text-[#15803D]"
          >
            <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
            <div>{successMessage}</div>
          </div>
        )}

        <FormMistakeSummary errors={mistakes} />

        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
          >
            {errorMessage}
          </div>
        )}

        {photoUploadWarning && (
          <div
            role="alert"
            className="rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] px-4 py-3 text-sm text-[#7A5600]"
          >
            {photoUploadWarning}
          </div>
        )}

        {/* Generated password */}
        {accountCreated && createdPassword && (
          <div className={CARD}>
            <SectionTitle
              icon={<KeyRound size={18} className="text-[#2E5A99]" />}
              title="Temporary Password"
            />

            <div className="flex flex-wrap items-center gap-2">
              <code className="break-all rounded-lg bg-[#F1F4FA] px-3 py-2 text-sm text-[#112138]">
                {createdPassword}
              </code>

              <button
                type="button"
                onClick={handleCopyPassword}
                className={BTN_SECONDARY}
              >
                <Copy size={15} />
                Copy Password
              </button>
            </div>

            <p className="mt-3 text-xs text-[#5B6678]">
              Save this password and provide it securely to the account holder.
              They should change it after signing in.
            </p>
          </div>
        )}

        {!accountCreated && (
          <>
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
                  Profile Photo
                </h2>

                <p className="mt-1 text-xs text-[#5B6678]">
                  JPG, PNG, or WEBP. Maximum file size: 2MB.
                </p>

                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <label className={`${BTN_SECONDARY} cursor-pointer`}>
                    <Upload size={16} />
                    Choose Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/jpg,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>

                  {photoPreview && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-5 py-2.5 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF]"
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
                  required
                  placeholder="Enter first name"
                />

                <InputField
                  label="Middle Name"
                  name="middle_name"
                  value={formData.middle_name}
                  onChange={handleChange}
                  placeholder="Enter middle name"
                />

                <InputField
                  label="Last Name"
                  name="last_name"
                  value={formData.last_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter last name"
                />

                <InputField
                  label="Suffix"
                  name="suffix_name"
                  value={formData.suffix_name}
                  onChange={handleChange}
                  placeholder="e.g. Jr., Sr., III"
                />

                <InputField
                  label="Position"
                  name="position"
                  value={formData.position}
                  onChange={handleChange}
                  placeholder="e.g. Office Secretary"
                />

                <InputField
                  label="Contact Number"
                  name="contact_number"
                  value={formData.contact_number}
                  onChange={handleChange}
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
                  required
                  placeholder="Enter email address"
                />

                <InputField
                  label="Username"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  required
                  placeholder="Enter username"
                />

                {officeHeadLocked ? (
                  <>
                    <div>
                      <label htmlFor="locked_role" className={LABEL}>
                        Role
                      </label>
                      <input
                        id="locked_role"
                        value="Faculty/Staff"
                        readOnly
                        className={INPUT}
                      />
                    </div>
                    <div>
                      <label htmlFor="locked_office" className={LABEL}>
                        Office
                      </label>
                      <input
                        id="locked_office"
                        value={user?.office?.office_name ?? "Your office"}
                        readOnly
                        className={INPUT}
                      />
                      <p className="mt-1.5 text-xs text-[#5B6678]">
                        New users are Faculty/Staff in your office.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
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
                    required
                    disabled={loadingOptions}
                    className={INPUT}
                  >
                    <option value="">
                      {loadingOptions ? "Loading roles..." : "Select role"}
                    </option>

                    {roles.map((role) => (
                      <option key={role.role_id} value={role.role_id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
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
                    required
                    disabled={loadingOptions}
                    className={INPUT}
                  >
                    <option value="">
                      {loadingOptions ? "Loading offices..." : "Select office"}
                    </option>

                    {offices.map((office) => (
                      <option key={office.office_id} value={office.office_id}>
                        {office.office_name}
                      </option>
                    ))}
                  </select>
                </div>
                  </>
                )}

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
                    className={INPUT}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Temporary Password */}
            <div className={CARD}>
              <SectionTitle
                icon={<KeyRound size={18} className="text-[#2E5A99]" />}
                title="Temporary Password"
              />

              <p className="mb-4 text-sm text-[#5B6678]">
                Generate a temporary password for the new user. The user should
                change this password after their first successful login.
              </p>

              <button
                type="button"
                onClick={handleGeneratePassword}
                className={`${BTN_SECONDARY} mb-4`}
              >
                <RefreshCw size={16} />
                Generate Temporary Password
              </button>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <PasswordField
                  label="Password"
                  name="password"
                  value={formData.password}
                  visible={showPassword}
                  onToggle={() => setShowPassword((value) => !value)}
                  onChange={handleChange}
                />

                <PasswordField
                  label="Confirm Password"
                  name="password_confirmation"
                  value={formData.password_confirmation}
                  visible={showConfirmation}
                  onToggle={() => setShowConfirmation((value) => !value)}
                  onChange={handleChange}
                />
              </div>
            </div>
          </>
        )}

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          {accountCreated ? (
            <button type="button" onClick={handleClose} className={BTN_PRIMARY}>
              Done
            </button>
          ) : (
            <>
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
                    Creating Account...
                  </>
                ) : (
                  <>
                    <UserPlus size={17} />
                    Create User
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
};

// Card heading with an icon, same pattern as the view modal.
const SectionTitle = ({ icon, title }: { icon: ReactNode; title: string }) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

// Reusable text input.
interface InputFieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}

const InputField = ({
  label,
  name,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder = "",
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
      required={required}
      placeholder={placeholder}
      className={INPUT}
    />
  </div>
);

// Reusable password input.
interface PasswordFieldProps {
  label: string;
  name: string;
  value: string;
  visible: boolean;
  onToggle: () => void;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

const PasswordField = ({
  label,
  name,
  value,
  visible,
  onToggle,
  onChange,
}: PasswordFieldProps) => (
  <div>
    <label htmlFor={name} className={LABEL}>
      {label}
    </label>

    <div className="relative">
      <input
        id={name}
        name={name}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        required
        minLength={8}
        placeholder="Generate a password"
        className={`${INPUT} pr-11`}
      />

      <button
        type="button"
        onClick={onToggle}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A97B8] hover:text-[#2E5A99]"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  </div>
);

export default AddUserFormModal;