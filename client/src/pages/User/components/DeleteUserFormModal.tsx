import { type FC, type FormEvent, useState } from "react";
import Modal from "../../../components/Modal";
import UserService from "../../../services/UserService";
import CloseButton from "../../../components/Button/CloseButton";
import SubmitButton from "../../../components/Button/SubmitButton";

import {
  Trash2,
  User as UserIcon,
  Shield,
  AlertTriangle,
  CircleCheck,
  CircleX,
  Calendar,
  AtSign,
  Briefcase,
  Phone,
  Clock,
  KeyRound,
  CheckCircle2,
  XCircle,
} from "lucide-react";

import type { UserColumns } from "../../../interfaces/UserColumns";

interface DeleteUserFormModalProps {
  user: UserColumns | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleteUser: (message: string) => void;
}

// Palette shared with the Add, Edit and View User modals
const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD_BASE =
  "rounded-2xl border border-[#C9D6EE] bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const MUTED = "text-[#5B6678]";
const VALUE = "text-[#112138]";
const HEADING = "text-[#112138]";

const DeleteUserFormModal: FC<DeleteUserFormModalProps> = ({
  user,
  isOpen,
  onClose,
  onDeleteUser,
}) => {
  const [loadingDestroy, setLoadingDestroy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleDestroyUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!user || loadingDestroy) return;

    try {
      setLoadingDestroy(true);
      setErrorMessage("");

      const response = await UserService.destroyUser(user.user_id);

      if (response.status === 200) {
        // The parent handles closing the modal and refreshing the user list.
        onDeleteUser(
          response.data.message || "User moved to Trash Bin successfully.",
        );
      }
    } catch (error: unknown) {
      console.error("Delete user error:", error);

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
      const firstValidationError = validationErrors
        ? Object.values(validationErrors)[0]?.[0]
        : null;

      setErrorMessage(
        firstValidationError ||
          axiosError.response?.data?.message ||
          axiosError.message ||
          "Unable to delete this user. Please try again.",
      );
    } finally {
      setLoadingDestroy(false);
    }
  };

  if (!isOpen || !user) return null;

  // User initials
  const getInitials = (): string => {
    return `${user.first_name?.charAt(0) ?? ""}${user.last_name?.charAt(0) ?? ""}`.toUpperCase();
  };

  // Full name formatting
  const getFullName = (): string => {
    const middleInitial = user.middle_name
      ? ` ${user.middle_name.charAt(0)}.`
      : "";

    const suffix = user.suffix_name ? ` ${user.suffix_name}` : "";

    return `${user.last_name}, ${user.first_name}${middleInitial}${suffix}`;
  };

  // Safe date formatting
  const formatDate = (
    dateValue: string | null | undefined,
    includeTime = false,
  ): string => {
    if (!dateValue) return "—";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-PH", {
      year: "numeric",
      month: "long",
      day: "numeric",
      ...(includeTime && {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} showCloseButton>
      <form
        onSubmit={handleDestroyUser}
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3 ring-1 ring-white/25">
              <Trash2 className="h-6 w-6 text-white" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white">Delete User</h1>

              <p className="mt-1 text-sm text-white/80">
                This user will be moved to Trash and can be restored later.
              </p>
            </div>
          </div>
        </div>

        {/* Backend Error */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4"
          >
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-[#B91C1C]"
            />

            <p className="text-sm text-[#B91C1C]">{errorMessage}</p>
          </div>
        )}

        {/* Profile Section */}
        <div className={`${CARD_BASE} p-6`}>
          <div className="flex flex-col items-center">
            {user.profile_photo_url ? (
              <img
                src={user.profile_photo_url}
                alt={`${getFullName()} profile`}
                className="h-28 w-28 rounded-full border-4 border-[#2E5A99] object-cover shadow-lg shadow-[#2E5A99]/20"
              />
            ) : (
              <div
                className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white text-3xl font-bold text-white shadow-lg"
                style={{ backgroundImage: GRADIENT }}
              >
                {getInitials()}
              </div>
            )}

            <h2 className={`mt-4 text-xl font-bold ${HEADING}`}>
              {getFullName()}
            </h2>

            <p className={MUTED}>@{user.username}</p>

            {/* Account Status */}
            <div className="mt-3">
              {user.account_status === "Active" ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#B7E8C6] bg-[#DCFCE7] px-4 py-1 text-xs font-medium text-[#15803D]">
                  <CircleCheck size={14} />
                  ACTIVE
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-1 text-xs font-medium text-[#B91C1C]">
                  <CircleX size={14} />
                  INACTIVE
                </span>
              )}
            </div>

            {/* Online Status */}
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  user.online_status ? "bg-[#15803D]" : "bg-[#8A97B8]"
                }`}
              />

              <span className={MUTED}>
                {user.online_status ? "Currently Online" : "Offline"}
              </span>
            </div>
          </div>
        </div>

        {/* Information Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Account Information */}
          <div className={`${CARD_BASE} p-5`}>
            <div className="mb-4 flex items-center gap-2">
              <AtSign className="text-[#2E5A99]" size={18} />

              <h3 className={`font-semibold ${HEADING}`}>
                Account Information
              </h3>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className={MUTED}>Username</p>

                <p className={`font-medium ${VALUE}`}>{user.username}</p>
              </div>

              <div>
                <p className={MUTED}>Email Address</p>

                <p className={`break-all font-medium ${VALUE}`}>{user.email}</p>
              </div>

              <div>
                <p className={MUTED}>Email Verification</p>

                <div className="mt-1 flex items-center gap-2">
                  {user.email_verified_at ? (
                    <>
                      <CheckCircle2 size={15} className="text-[#15803D]" />
                      <span className="font-medium text-[#15803D]">
                        Verified
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle size={15} className="text-[#B91C1C]" />
                      <span className="font-medium text-[#B91C1C]">
                        Not Verified
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <p className={MUTED}>Password Change</p>

                <div className="mt-1 flex items-center gap-2">
                  <KeyRound size={15} className="text-[#2E5A99]" />

                  <span className={`font-medium ${VALUE}`}>
                    {user.must_change_password
                      ? "Password change required"
                      : "No change required"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Organization */}
          <div className={`${CARD_BASE} p-5`}>
            <div className="mb-4 flex items-center gap-2">
              <Shield className="text-[#2E5A99]" size={18} />

              <h3 className={`font-semibold ${HEADING}`}>Organization</h3>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className={MUTED}>Role</p>

                <p className={`font-medium ${VALUE}`}>
                  {user.role?.name ?? "Not Assigned"}
                </p>
              </div>

              <div>
                <p className={MUTED}>Office</p>

                <p className={`font-medium ${VALUE}`}>
                  {user.office?.office_name ?? "Not Assigned"}
                </p>
              </div>

              <div>
                <p className={MUTED}>Role ID</p>

                <p className={`font-medium ${VALUE}`}>{user.role_id}</p>
              </div>

              <div>
                <p className={MUTED}>Office ID</p>

                <p className={`font-medium ${VALUE}`}>{user.office_id}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Personal Information */}
        <div className={`${CARD_BASE} p-5`}>
          <div className="mb-5 flex items-center gap-2">
            <UserIcon size={18} className="text-[#2E5A99]" />

            <h3 className={`font-semibold ${HEADING}`}>Personal Information</h3>
          </div>

          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            <div>
              <p className={`text-xs uppercase ${MUTED}`}>First Name</p>

              <p className={`mt-1 font-medium ${VALUE}`}>{user.first_name}</p>
            </div>

            <div>
              <p className={`text-xs uppercase ${MUTED}`}>Middle Name</p>

              <p className={`mt-1 font-medium ${VALUE}`}>
                {user.middle_name || "—"}
              </p>
            </div>

            <div>
              <p className={`text-xs uppercase ${MUTED}`}>Last Name</p>

              <p className={`mt-1 font-medium ${VALUE}`}>{user.last_name}</p>
            </div>

            <div>
              <p className={`text-xs uppercase ${MUTED}`}>Suffix</p>

              <p className={`mt-1 font-medium ${VALUE}`}>
                {user.suffix_name || "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Employment / Contact Information */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Position */}
          <div className={`${CARD_BASE} p-5`}>
            <div className="mb-3 flex items-center gap-2">
              <Briefcase size={18} className="text-[#2E5A99]" />

              <h3 className={`font-semibold ${HEADING}`}>Position</h3>
            </div>

            <p className={`text-sm font-medium ${VALUE}`}>
              {user.position || "Not Specified"}
            </p>
          </div>

          {/* Contact */}
          <div className={`${CARD_BASE} p-5`}>
            <div className="mb-3 flex items-center gap-2">
              <Phone size={18} className="text-[#2E5A99]" />

              <h3 className={`font-semibold ${HEADING}`}>Contact Number</h3>
            </div>

            <p className={`text-sm font-medium ${VALUE}`}>
              {user.contact_number || "Not Provided"}
            </p>
          </div>
        </div>

        {/* Activity Information */}
        <div className={`${CARD_BASE} p-5`}>
          <div className="mb-5 flex items-center gap-2">
            <Clock size={18} className="text-[#2E5A99]" />

            <h3 className={`font-semibold ${HEADING}`}>Account Activity</h3>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <p className={`text-xs uppercase ${MUTED}`}>Last Login</p>

              <p className={`mt-1 text-sm font-medium ${VALUE}`}>
                {formatDate(user.last_login_at, true)}
              </p>
            </div>

            <div>
              <p className={`text-xs uppercase ${MUTED}`}>Last Activity</p>

              <p className={`mt-1 text-sm font-medium ${VALUE}`}>
                {formatDate(user.last_activity_at, true)}
              </p>
            </div>
          </div>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Created */}
          <div className={`${CARD_BASE} p-5`}>
            <div className="mb-3 flex items-center gap-2">
              <Calendar size={18} className="text-[#2E5A99]" />

              <h3 className={`font-semibold ${HEADING}`}>Created</h3>
            </div>

            <p className={`text-sm ${VALUE}`}>{formatDate(user.created_at)}</p>
          </div>

          {/* Updated */}
          <div className={`${CARD_BASE} p-5`}>
            <div className="mb-3 flex items-center gap-2">
              <Calendar size={18} className="text-[#2E5A99]" />

              <h3 className={`font-semibold ${HEADING}`}>Last Updated</h3>
            </div>

            <p className={`text-sm ${VALUE}`}>{formatDate(user.updated_at)}</p>
          </div>
        </div>

        {/* Warning */}
        <div className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4">
          <AlertTriangle
            size={18}
            className="mt-0.5 shrink-0 text-[#B91C1C]"
          />

          <p className="text-sm text-[#B91C1C]">
            This action moves the user to the Trash Bin. They will lose access
            to the system, but the account can still be restored or permanently
            deleted from the Trash Bin.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <CloseButton label="Cancel" onClose={onClose} />

          <SubmitButton
            label="Move to Trash"
            loading={loadingDestroy}
            loadingLabel="Deleting..."
          />
        </div>
      </form>
    </Modal>
  );
};

export default DeleteUserFormModal;