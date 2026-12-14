import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { FiBriefcase, FiMail, FiMapPin, FiPhone, FiTrash2, FiUsers } from "react-icons/fi";

import { LazyListFooter, useLazyList } from "../../../components/LazyList/useLazyList";
import type { OfficeColumns } from "../../../interfaces/OfficeColumns";
import OfficeService from "../../../services/OfficeService";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import RestoreConfirmationModal from "../components/RestoreConfirmationModal";
import TrashSectionHeader from "../components/TrashSectionHeader";
import TrashTable, { TrashRowActions, type TrashColumn } from "../components/TrashTable";
import { TrashEmpty, TrashError, TrashLoading, TrashWarning } from "../components/TrashStates";

const formatDate = (date: string) => {
  if (!date) return "—";
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? "—"
    : parsedDate.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
};

const OfficeTrash = () => {
  const [offices, setOffices] = useState<OfficeColumns[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [officeToRestore, setOfficeToRestore] = useState<OfficeColumns | null>(null);
  const [officeToDelete, setOfficeToDelete] = useState<OfficeColumns | null>(null);

  const handleLoadTrash = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await OfficeService.loadTrashOffices();
      setOffices(response.data.offices ?? []);
    } catch (err) {
      console.error("Failed to load deleted offices:", err);
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Unable to load deleted offices."
          : "An unexpected error occurred.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    handleLoadTrash();
  }, [handleLoadTrash]);

  const filteredOffices = useMemo(() => {
    const keyword = search.toLowerCase().trim();
    return offices.filter((office) =>
      [
        office.office_name,
        office.office_code,
        office.office_type ?? "",
        office.description ?? "",
        office.contact_email ?? "",
      ].some((value) => value.toLowerCase().includes(keyword)),
    );
  }, [offices, search]);

  const list = useLazyList(filteredOffices);

  const handleRestore = async () => {
    if (!officeToRestore) return;
    const office = officeToRestore;

    try {
      setProcessingId(office.office_id);
      setError("");
      await OfficeService.restoreOffice(office.office_id);
      setOffices((prev) => prev.filter((item) => item.office_id !== office.office_id));
    } catch (err) {
      console.error("Failed to restore office:", err);
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Unable to restore office."
          : "An unexpected error occurred.",
      );
    } finally {
      setProcessingId(null);
      setOfficeToRestore(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!officeToDelete) return;
    const office = officeToDelete;

    try {
      setProcessingId(office.office_id);
      setError("");
      await OfficeService.forceDeleteOffice(office.office_id);
      setOffices((prev) => prev.filter((item) => item.office_id !== office.office_id));
    } catch (err) {
      console.error("Failed to permanently delete office:", err);
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Unable to permanently delete office."
          : "An unexpected error occurred.",
      );
    } finally {
      setProcessingId(null);
      setOfficeToDelete(null);
    }
  };

  const columns: TrashColumn<OfficeColumns>[] = [
    {
      key: "office",
      header: "Office",
      cell: (office) => (
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[#E3EBFF] p-2 text-[#1B3A80] dark:bg-[#E3EBFF]/10 dark:text-[#58C5F5]">
            <FiBriefcase size={18} />
          </div>
          <div>
            <p className="font-semibold text-gray-800 dark:text-white">{office.office_name}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{office.office_code}</p>
          </div>
        </div>
      ),
    },
    { key: "type", header: "Office Type", cell: (office) => office.office_type || "—" },
    {
      key: "contact",
      header: "Contact Information",
      cell: (office) => (
        <div className="space-y-1">
          {office.contact_email && (
            <div className="flex items-center gap-2 text-xs">
              <FiMail className="shrink-0" />
              {office.contact_email}
            </div>
          )}
          {office.contact_number && (
            <div className="flex items-center gap-2 text-xs">
              <FiPhone className="shrink-0" />
              {office.contact_number}
            </div>
          )}
          {!office.contact_email && !office.contact_number && (
            <span className="text-gray-400">—</span>
          )}
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      cell: (office) => (
        <div className="flex items-center gap-2">
          {office.location && <FiMapPin className="shrink-0" />}
          {office.location || "—"}
        </div>
      ),
    },
    {
      key: "users",
      header: "Assigned Users",
      cell: (office) => (
        <span className="inline-flex items-center gap-2">
          <FiUsers />
          {office.users_count}
        </span>
      ),
    },
    { key: "updated", header: "Last Updated", cell: (office) => formatDate(office.updated_at) },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (office) => (
        <TrashRowActions
          itemLabel="office"
          disabled={processingId !== null}
          onRestore={() => setOfficeToRestore(office)}
          onDelete={() => setOfficeToDelete(office)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <TrashSectionHeader
        icon={<FiBriefcase />}
        title="Deleted Offices"
        description="Manage, restore, or permanently remove deleted offices."
        count={offices.length}
        noun="office"
        loading={loading}
        onRefresh={handleLoadTrash}
        search={search}
        onSearch={setSearch}
        placeholder="Search office name, code, or type..."
      />

      <TrashWarning>
        Permanently deleting an office cannot be undone. Offices assigned to existing user
        records cannot be permanently deleted.
      </TrashWarning>

      {error && <TrashError message={error} onRetry={handleLoadTrash} />}

      {loading ? (
        <TrashLoading label="Loading deleted offices..." />
      ) : list.visible.length === 0 ? (
        <TrashEmpty
          icon={<FiTrash2 />}
          title={search ? "No matching offices found" : "Trash Bin is empty"}
          description={search ? "Try another search keyword." : "Deleted offices will appear here."}
        />
      ) : (
        <TrashTable
          columns={columns}
          rows={list.visible}
          rowKey={(office) => office.office_id}
          minWidth="min-w-[1100px]"
          footer={
            <LazyListFooter
              shown={list.shown}
              total={list.total}
              hasMore={list.hasMore}
              noun="offices"
              sentinelRef={list.sentinelRef}
              className="border-t border-gray-100 px-5 py-4 dark:border-gray-800"
            />
          }
        />
      )}

      <RestoreConfirmationModal
        open={officeToRestore !== null}
        itemName={officeToRestore?.office_name ?? ""}
        description="This office will return to Office Management."
        busy={processingId !== null}
        onCancel={() => setOfficeToRestore(null)}
        onConfirm={() => void handleRestore()}
      />

      <PermanentDeleteModal
        open={officeToDelete !== null}
        itemName={officeToDelete?.office_name ?? ""}
        busy={processingId !== null}
        onCancel={() => setOfficeToDelete(null)}
        onConfirm={() => void handlePermanentDelete()}
      />
    </div>
  );
};

export default OfficeTrash;