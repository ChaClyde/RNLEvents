import { useEffect, useState, type FC, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  Pencil,
  Shield,
  FileText,
  ToggleRight,
  Lock,
  Info,
} from "lucide-react";
import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import SubmitButton from "../../../components/Button/SubmitButton";
import FloatingLabelInput from "../../../components/Input/FloatingLabelInput";
import RoleService from "../../../services/RoleService";
import RoleStatusBadge from "./RoleStatusBadge";
import RoleStatusSelect from "./RoleStatusSelect";
import { slugify } from "../../../interfaces/Slugify";
import type {
  RoleColumns,
  RoleFieldErrors,
  RoleStatus,
} from "../../../interfaces/RoleColumns";

interface EditRoleModalProps {
  role: RoleColumns | null; // the modal is open while a role is selected
  onClose: () => void;
  onRoleUpdated: (message: string) => void;
  refreshKey?: () => void;
}

const EditRoleModal: FC<EditRoleModalProps> = ({
  role,
  onClose,
  onRoleUpdated,
  refreshKey,
}) => {
  const [loadingUpdate, setLoadingUpdate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<RoleStatus>("active");
  const [errors, setErrors] = useState<RoleFieldErrors>({});
  const [formError, setFormError] = useState("");

  const isSystemRole = role?.is_system_role ?? false;

  // System role slugs never change; other slugs follow the name
  const slugPreview = isSystemRole ? (role?.slug ?? "") : slugify(name);

  // Load the selected role into the form each time a different role is opened
  useEffect(() => {
    if (role) {
      setName(role.name);
      setDescription(role.description ?? "");
      setStatus(role.status);
      setErrors({});
      setFormError("");
    }
  }, [role]);

  const handleUpdateRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!role) return;

    try {
      setLoadingUpdate(true);
      setErrors({});
      setFormError("");

      const res = await RoleService.updateRole(role.role_id, {
        name,
        description,
        status,
      });

      onRoleUpdated(res.data.message);
      refreshKey?.();
      onClose();
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 422) {
        const fieldErrors: RoleFieldErrors = error.response.data.errors ?? {};
        setErrors(fieldErrors);

        const shown =
          fieldErrors.name ||
          fieldErrors.slug ||
          fieldErrors.description ||
          fieldErrors.status;
        if (!shown) {
          setFormError(
            error.response.data.message ??
              "Please check the form and try again.",
          );
        }
      } else if (isAxiosError(error) && error.response?.data?.message) {
        setFormError(error.response.data.message);
      } else {
        setFormError("Unable to update the role. Please try again.");
      }
      console.error("Unexpected error occurred during updating role: ", error);
    } finally {
      setLoadingUpdate(false);
    }
  };

  if (!role) return null;

  return (
    <Modal
      isOpen={role !== null}
      // don't allow closing while the update request is in flight
      onClose={loadingUpdate ? () => {} : onClose}
      showCloseButton
    >
      <form onSubmit={handleUpdateRole} className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#2E5A99_0%,#101F35_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
            <Pencil className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Edit Role</h1>
            <p className="mt-1 text-sm text-white/85">
              Update the role's name, description, and status.
            </p>
          </div>
        </div>

        {/* System role notice */}
        {isSystemRole && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#C9D6EE] bg-[#E3EBFF] p-4">
            <Lock size={18} className="mt-0.5 shrink-0 text-[#2E5A99]" />
            <p className="text-sm text-[#112138]">
              This is a system role. Only its description can be changed.
            </p>
          </div>
        )}

        {/* Role Summary */}
        <div className="rounded-2xl bg-white p-6 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="flex flex-col items-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#E3EBFF] text-[#2E5A99]">
              <Shield size={32} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#112138]">
              {role.name}
            </h2>
            <p className="text-[#5B6678]">
              {role.description || "No description"}
            </p>

            <div className="mt-3">
              <RoleStatusBadge status={role.status} />
            </div>
          </div>
        </div>

        {/* Role Information + Status */}
        <div className="grid grid-cols-1 gap-4">
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">Role Information</h3>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <FloatingLabelInput
                  label="Role Name"
                  type="text"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus={!isSystemRole}
                  readOnly={isSystemRole}
                  errors={errors.name ?? errors.slug}
                />
                <p className="mt-1.5 text-xs text-[#5B6678]">
                  Slug: <span className="font-mono">{slugPreview}</span>
                </p>
              </div>

              <FloatingLabelInput
                label="Role Description"
                type="text"
                name="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                autoFocus={isSystemRole}
                errors={errors.description}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <ToggleRight className="text-[#3A9D23]" size={18} />
              <h3 className="font-semibold text-[#112138]">Role Status</h3>
            </div>

            <RoleStatusSelect
              value={status}
              onChange={setStatus}
              disabled={isSystemRole}
              errors={errors.status}
            />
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
                  {role.users_count}
                </p>
              </div>
              <div>
                <p className="text-[#5B6678]">Role Type</p>
                <p className="inline-flex items-center gap-1.5 font-semibold text-[#112138]">
                  {isSystemRole ? (
                    <>
                      <Lock size={14} className="text-[#5B6678]" />
                      System role
                    </>
                  ) : (
                    "Custom role"
                  )}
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
            label="Update Role"
            loading={loadingUpdate}
            loadingLabel="Updating Role..."
          />
        </div>
      </form>
    </Modal>
  );
};

export default EditRoleModal;