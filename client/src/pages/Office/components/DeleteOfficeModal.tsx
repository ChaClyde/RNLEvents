import { useEffect, useState, type FC, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  Trash2,
  Building2,
  FileText,
  ToggleRight,
  Info,
  AlertTriangle,
  Phone,
} from "lucide-react";
import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import SubmitButton from "../../../components/Button/SubmitButton";
import OfficeService from "../../../services/OfficeService";
import type { OfficeColumns } from "../../../interfaces/OfficeColumns";

interface DeleteOfficeModalProps {
  office: OfficeColumns | null; // the modal is open while an office is selected
  onClose: () => void;
  onOfficeDeleted: (message: string) => void;
  refreshKey?: () => void;
}

const DeleteOfficeModal: FC<DeleteOfficeModalProps> = ({
  office,
  onClose,
  onOfficeDeleted,
  refreshKey,
}) => {
  const [loadingDestroy, setLoadingDestroy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const blockedReason = !office
    ? ""
    : office.users_count > 0
      ? `This office is assigned to ${office.users_count} user${office.users_count === 1 ? "" : "s"}. Reassign them before deleting it.`
      : "";

  useEffect(() => {
    if (office) setDeleteError("");
  }, [office]);

  const handleDestroyOffice = async (e: FormEvent) => {
    e.preventDefault();
    if (!office || blockedReason) return;

    try {
      setLoadingDestroy(true);
      setDeleteError("");

      const res = await OfficeService.destroyOffice(office.office_id);

      onOfficeDeleted(res.data.message);
      refreshKey?.();
      onClose();
    } catch (error) {
      setDeleteError(
        isAxiosError(error) && error.response?.data?.message
          ? error.response.data.message
          : "Unable to delete the office. Please try again.",
      );
      console.error("Unexpected error occurred during deleting office: ", error);
    } finally {
      setLoadingDestroy(false);
    }
  };

  if (!office) return null;

  const isActive = office.status === "active";

  const statusBadge = (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
        isActive
          ? "bg-[#E7F6E3] text-[#3A9D23]"
          : "bg-[#F1F3F7] text-[#5B6678]"
      }`}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );

  return (
    <Modal
      isOpen={office !== null}
      // don't allow closing while the delete request is in flight
      onClose={loadingDestroy ? () => {} : onClose}
      showCloseButton
    >
      <form onSubmit={handleDestroyOffice} className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
            <Trash2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Delete Office</h1>
            <p className="mt-1 text-sm text-white/85">
              This office will be moved to Trash and can be restored later.
            </p>
          </div>
        </div>

        {/* Office Summary */}
        <div className="rounded-2xl bg-white p-6 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="flex flex-col items-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
              <Building2 size={32} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#112138]">
              {office.office_name}
            </h2>
            <p className="text-[#5B6678]">
              {office.office_code}
              {office.office_type && ` • ${office.office_type}`}
            </p>

            <div className="mt-3">{statusBadge}</div>
          </div>
        </div>

        {/* Office Information + Contact + Status + Details */}
        <div className="grid grid-cols-1 gap-4">
          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">
                Office Information
              </h3>
            </div>
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-[#5B6678]">Office Name</p>
                <p className="font-semibold text-[#112138]">
                  {office.office_name}
                </p>
              </div>
              <div>
                <p className="text-[#5B6678]">Office Type</p>
                <p className="font-semibold text-[#112138]">
                  {office.office_type || "—"}
                </p>
              </div>
              <div>
                <p className="text-[#5B6678]">Description</p>
                <p className="font-semibold text-[#112138]">
                  {office.description || "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <Phone className="text-[#2E5A99]" size={18} />
              <h3 className="font-semibold text-[#112138]">
                Contact Information
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <div>
                <p className="text-[#5B6678]">Contact Email</p>
                <p className="break-words font-semibold text-[#112138]">
                  {office.contact_email || "—"}
                </p>
              </div>
              <div>
                <p className="text-[#5B6678]">Contact Number</p>
                <p className="font-semibold text-[#112138]">
                  {office.contact_number || "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
            <div className="mb-4 flex items-center gap-2">
              <ToggleRight className="text-[#3A9D23]" size={18} />
              <h3 className="font-semibold text-[#112138]">Office Status</h3>
            </div>
            {statusBadge}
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
                  {office.users_count}
                </p>
              </div>
              <div>
                <p className="text-[#5B6678]">Office Location</p>
                <p className="font-semibold text-[#112138]">
                  {office.location || "—"}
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
              This moves the office to Trash Bin — you can restore or
              permanently delete it from there.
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

export default DeleteOfficeModal;