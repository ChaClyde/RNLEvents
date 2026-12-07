// import { useEffect, useState, type FC, type FormEvent } from "react";
// import { isAxiosError } from "axios";
// import {
//   Trash2,
//   Shield,
//   FileText,
//   Users,
//   AlertTriangle,
//   Lock,
// } from "lucide-react";
// import Modal from "../../../components/Modal";
// import CloseButton from "../../../components/Button/CloseButton";
// import SubmitButton from "../../../components/Button/SubmitButton";
// import RoleService from "../../../services/RoleService";
// import RoleStatusBadge from "./RoleStatusBadge";
// import type { RoleColumns } from "../../../interfaces/RoleColumns";

// interface DeleteRoleModalProps {
//   role: RoleColumns | null; // the modal is open while a role is selected
//   onClose: () => void;
//   onRoleDeleted: (message: string) => void;
//   refreshKey?: () => void;
// }

// const DeleteRoleModal: FC<DeleteRoleModalProps> = ({
//   role,
//   onClose,
//   onRoleDeleted,
//   refreshKey,
// }) => {
//   const [loadingDestroy, setLoadingDestroy] = useState(false);
//   const [deleteError, setDeleteError] = useState("");

//   const blockedReason = !role
//     ? ""
//     : role.is_system_role
//       ? "System roles cannot be deleted."
//       : role.users_count > 0
//         ? `This role is assigned to ${role.users_count} user${role.users_count === 1 ? "" : "s"}. Reassign them before deleting it.`
//         : "";

//   useEffect(() => {
//     if (role) setDeleteError("");
//   }, [role]);

//   const handleDestroyRole = async (e: FormEvent) => {
//     e.preventDefault();
//     if (!role || blockedReason) return;

//     try {
//       setLoadingDestroy(true);
//       setDeleteError("");

//       const res = await RoleService.destroyRole(role.role_id);

//       onRoleDeleted(res.data.message);
//       refreshKey?.();
//       onClose();
//     } catch (error) {
//       setDeleteError(
//         isAxiosError(error) && error.response?.data?.message
//           ? error.response.data.message
//           : "Unable to delete the role. Please try again.",
//       );
//       console.error("Unexpected error occurred during deleting role: ", error);
//     } finally {
//       setLoadingDestroy(false);
//     }
//   };

//   if (!role) return null;

//   return (
//     <Modal
//       isOpen={role !== null}
//       // don't allow closing while the delete request is in flight
//       onClose={loadingDestroy ? () => {} : onClose}
//       showCloseButton
//     >
//       <form onSubmit={handleDestroyRole} className="space-y-6">
//         {/* Header */}
//         <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
//           <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
//             <Trash2 className="h-6 w-6" />
//           </div>
//           <div>
//             <h1 className="text-xl font-bold">Delete Role</h1>
//             <p className="mt-1 text-sm text-white/85">
//               This role will be moved to Trash and can be restored later.
//             </p>
//           </div>
//         </div>

//         {/* Role Summary */}
//         <div className="rounded-2xl border-l-[6px] border-[#C62828] bg-white p-6 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
//           <div className="flex flex-col items-center">
//             <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
//               <Shield size={32} />
//             </div>

//             <h2 className="mt-4 text-xl font-bold text-[#112138]">
//               {role.name}
//             </h2>
//             <p className="text-[#5B6678]">
//               {role.description || "No description"}
//             </p>

//             <div className="mt-3">
//               <RoleStatusBadge status={role.status} />
//             </div>
//           </div>
//         </div>

//         {/* Role Information + Usage */}
//         <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
//           <div className="rounded-2xl border-l-[6px] border-[#2E5A99] bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
//             <div className="mb-4 flex items-center gap-2">
//               <FileText className="text-[#2E5A99]" size={18} />
//               <h3 className="font-semibold text-[#112138]">Role Information</h3>
//             </div>
//             <div className="space-y-4 text-sm">
//               <div>
//                 <p className="text-[#5B6678]">Role Name</p>
//                 <p className="font-semibold text-[#112138]">{role.name}</p>
//               </div>
//               <div>
//                 <p className="text-[#5B6678]">Description</p>
//                 <p className="font-semibold text-[#112138]">
//                   {role.description || "—"}
//                 </p>
//               </div>
//             </div>
//           </div>

//           <div className="rounded-2xl border-l-[6px] border-[#1E88C7] bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
//             <div className="mb-4 flex items-center gap-2">
//               <Users className="text-[#1E88C7]" size={18} />
//               <h3 className="font-semibold text-[#112138]">Usage</h3>
//             </div>
//             <div className="space-y-4 text-sm">
//               <div>
//                 <p className="text-[#5B6678]">Assigned Users</p>
//                 <p className="font-semibold tabular-nums text-[#112138]">
//                   {role.users_count}
//                 </p>
//               </div>
//               <div>
//                 <p className="text-[#5B6678]">Role Type</p>
//                 <p className="inline-flex items-center gap-1.5 font-semibold text-[#112138]">
//                   {role.is_system_role ? (
//                     <>
//                       <Lock size={14} className="text-[#5B6678]" />
//                       System role
//                     </>
//                   ) : (
//                     "Custom role"
//                   )}
//                 </p>
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Blocked / Error (red) or Trash notice (yellow) */}
//         {blockedReason || deleteError ? (
//           <div
//             role="alert"
//             className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4"
//           >
//             <AlertTriangle
//               size={18}
//               className="mt-0.5 shrink-0 text-[#B91C1C]"
//             />
//             <p className="text-sm text-[#B91C1C]">
//               {blockedReason || deleteError}
//             </p>
//           </div>
//         ) : (
//           <div className="flex items-start gap-3 rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4">
//             <AlertTriangle
//               size={18}
//               className="mt-0.5 shrink-0 text-[#7A5600]"
//             />
//             <p className="text-sm text-[#7A5600]">
//               This moves the role to Trash Bin — you can restore or permanently
//               delete it from there.
//             </p>
//           </div>
//         )}

//         {/* Actions */}
//         <div className="flex justify-end gap-3 border-t border-[#E5E8EF] pt-5">
//           {!loadingDestroy && (
//             <CloseButton
//               label={blockedReason ? "Close" : "Cancel"}
//               onClose={onClose}
//             />
//           )}
//           {!blockedReason && (
//             <SubmitButton
//               label="Move to Trash"
//               loading={loadingDestroy}
//               loadingLabel="Deleting..."
//             />
//           )}
//         </div>
//       </form>
//     </Modal>
//   );
// };

// export default DeleteRoleModal;


import { useEffect, useState, type FC, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  Trash2,
  Shield,
  FileText,
  ToggleRight,
  Info,
  AlertTriangle,
  Lock,
} from "lucide-react";
import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import SubmitButton from "../../../components/Button/SubmitButton";
import RoleService from "../../../services/RoleService";
import RoleStatusBadge from "./RoleStatusBadge";
import type { RoleColumns } from "../../../interfaces/RoleColumns";

interface DeleteRoleModalProps {
  role: RoleColumns | null; // the modal is open while a role is selected
  onClose: () => void;
  onRoleDeleted: (message: string) => void;
  refreshKey?: () => void;
}

const DeleteRoleModal: FC<DeleteRoleModalProps> = ({
  role,
  onClose,
  onRoleDeleted,
  refreshKey,
}) => {
  const [loadingDestroy, setLoadingDestroy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const blockedReason = !role
    ? ""
    : role.is_system_role
      ? "System roles cannot be deleted."
      : role.users_count > 0
        ? `This role is assigned to ${role.users_count} user${role.users_count === 1 ? "" : "s"}. Reassign them before deleting it.`
        : "";

  useEffect(() => {
    if (role) setDeleteError("");
  }, [role]);

  const handleDestroyRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!role || blockedReason) return;

    try {
      setLoadingDestroy(true);
      setDeleteError("");

      const res = await RoleService.destroyRole(role.role_id);

      onRoleDeleted(res.data.message);
      refreshKey?.();
      onClose();
    } catch (error) {
      setDeleteError(
        isAxiosError(error) && error.response?.data?.message
          ? error.response.data.message
          : "Unable to delete the role. Please try again.",
      );
      console.error("Unexpected error occurred during deleting role: ", error);
    } finally {
      setLoadingDestroy(false);
    }
  };

  if (!role) return null;

  return (
    <Modal
      isOpen={role !== null}
      // don't allow closing while the delete request is in flight
      onClose={loadingDestroy ? () => {} : onClose}
      showCloseButton
    >
      <form onSubmit={handleDestroyRole} className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
            <Trash2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Delete Role</h1>
            <p className="mt-1 text-sm text-white/85">
              This role will be moved to Trash and can be restored later.
            </p>
          </div>
        </div>

        {/* Role Summary */}
        <div className="rounded-2xl bg-white p-6 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="flex flex-col items-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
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

        {/* Role Information + Status + Details */}
        <div className="grid grid-cols-1 gap-4">
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">Role Information</h3>
            </div>
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-[#5B6678]">Role Name</p>
                <p className="font-semibold text-[#112138]">{role.name}</p>
              </div>
              <div>
                <p className="text-[#5B6678]">Description</p>
                <p className="font-semibold text-[#112138]">
                  {role.description || "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <ToggleRight className="text-[#3A9D23]" size={18} />
              <h3 className="font-semibold text-[#112138]">Role Status</h3>
            </div>
            <RoleStatusBadge status={role.status} />
          </div>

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
                  {role.is_system_role ? (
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

        {/* Blocked / Error (red) or Trash notice (yellow) */}
        {blockedReason || deleteError ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4"
          >
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-[#B91C1C]"
            />
            <p className="text-sm text-[#B91C1C]">
              {blockedReason || deleteError}
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-[#7A5600]"
            />
            <p className="text-sm text-[#7A5600]">
              This moves the role to Trash Bin — you can restore or permanently
              delete it from there.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 border-t border-[#E5E8EF] pt-5">
          {!loadingDestroy && (
            <CloseButton
              label={blockedReason ? "Close" : "Cancel"}
              onClose={onClose}
            />
          )}
          {!blockedReason && (
            <SubmitButton
              label="Move to Trash"
              loading={loadingDestroy}
              loadingLabel="Deleting..."
            />
          )}
        </div>
      </form>
    </Modal>
  );
};

export default DeleteRoleModal;