import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { FiShield, FiTrash2, FiUsers } from "react-icons/fi";

import { LazyListFooter, useLazyList } from "../../../components/LazyList/useLazyList";
import type { RoleColumns } from "../../../interfaces/RoleColumns";
import RoleService from "../../../services/RoleService";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import RestoreConfirmationModal from "../components/RestoreConfirmationModal";
import TrashSectionHeader from "../components/TrashSectionHeader";
import TrashTable, { TrashRowActions, type TrashColumn } from "../components/TrashTable";
import { TrashEmpty, TrashError, TrashLoading, TrashWarning } from "../components/TrashStates";

const RoleTrash = () => {
  const [roles, setRoles] = useState<RoleColumns[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [roleToRestore, setRoleToRestore] = useState<RoleColumns | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<RoleColumns | null>(null);

  const handleLoadTrash = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await RoleService.loadTrashRoles();
      setRoles(response.data.roles ?? []);
    } catch (err) {
      console.error("Failed to load deleted roles:", err);
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Unable to load deleted roles."
          : "An unexpected error occurred.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    handleLoadTrash();
  }, [handleLoadTrash]);

  const filteredRoles = useMemo(() => {
    const keyword = search.toLowerCase().trim();
    return roles.filter((role) =>
      [role.name, role.slug, role.description ?? ""].some((value) =>
        value.toLowerCase().includes(keyword),
      ),
    );
  }, [roles, search]);

  const list = useLazyList(filteredRoles);

  const handleRestore = async () => {
    if (!roleToRestore) return;
    const role = roleToRestore;

    try {
      setProcessingId(role.role_id);
      setError("");
      await RoleService.restoreRole(role.role_id);
      setRoles((prev) => prev.filter((item) => item.role_id !== role.role_id));
    } catch (err) {
      console.error("Failed to restore role:", err);
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Unable to restore role."
          : "An unexpected error occurred.",
      );
    } finally {
      setProcessingId(null);
      setRoleToRestore(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!roleToDelete) return;
    const role = roleToDelete;

    try {
      setProcessingId(role.role_id);
      setError("");
      await RoleService.forceDeleteRole(role.role_id);
      setRoles((prev) => prev.filter((item) => item.role_id !== role.role_id));
    } catch (err) {
      console.error("Failed to permanently delete role:", err);
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Unable to permanently delete role."
          : "An unexpected error occurred.",
      );
    } finally {
      setProcessingId(null);
      setRoleToDelete(null);
    }
  };

  const columns: TrashColumn<RoleColumns>[] = [
    {
      key: "role",
      header: "Role",
      cell: (role) => (
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[#E3EBFF] p-2 text-[#1B3A80] dark:bg-[#E3EBFF]/10 dark:text-[#58C5F5]">
            <FiShield size={18} />
          </div>
          <div>
            <p className="font-semibold text-gray-800 dark:text-white">{role.name}</p>
            {role.is_system_role && (
              <span className="text-xs text-[#1B3A80] dark:text-[#58C5F5]">System Role</span>
            )}
          </div>
        </div>
      ),
    },
    { key: "slug", header: "Slug", cell: (role) => role.slug },
    {
      key: "status",
      header: "Status",
      cell: (role) => (
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
            role.status === "active"
              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
              : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
          }`}
        >
          {role.status}
        </span>
      ),
    },
    {
      key: "users",
      header: "Assigned Users",
      cell: (role) => (
        <span className="inline-flex items-center gap-2">
          <FiUsers />
          {role.users_count}
        </span>
      ),
    },
    {
      key: "deleted",
      header: "Deleted Date",
      cell: (role) => new Date(role.updated_at).toLocaleDateString(),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (role) => (
        <TrashRowActions
          itemLabel="role"
          disabled={processingId !== null}
          onRestore={() => setRoleToRestore(role)}
          onDelete={() => setRoleToDelete(role)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <TrashSectionHeader
        icon={<FiShield />}
        title="Deleted Roles"
        description="Restore roles or permanently remove them from the system."
        count={roles.length}
        noun="role"
        loading={loading}
        onRefresh={handleLoadTrash}
        search={search}
        onSearch={setSearch}
        placeholder="Search deleted roles..."
      />

      <TrashWarning>
        Permanently deleting a role cannot be undone. Make sure the role is no longer needed
        before proceeding.
      </TrashWarning>

      {error && <TrashError message={error} onRetry={handleLoadTrash} />}

      {loading ? (
        <TrashLoading label="Loading deleted roles..." />
      ) : list.visible.length === 0 ? (
        <TrashEmpty
          icon={<FiTrash2 />}
          title={search ? "No matching roles found" : "Trash Bin is empty"}
          description={search ? "Try another search keyword." : "Deleted roles will appear here."}
        />
      ) : (
        <TrashTable
          columns={columns}
          rows={list.visible}
          rowKey={(role) => role.role_id}
          minWidth="min-w-[850px]"
          footer={
            <LazyListFooter
              shown={list.shown}
              total={list.total}
              hasMore={list.hasMore}
              noun="roles"
              sentinelRef={list.sentinelRef}
              className="border-t border-gray-100 px-5 py-4 dark:border-gray-800"
            />
          }
        />
      )}

      <RestoreConfirmationModal
        open={roleToRestore !== null}
        itemName={roleToRestore?.name ?? ""}
        description="This role will return to Role Management."
        busy={processingId !== null}
        onCancel={() => setRoleToRestore(null)}
        onConfirm={() => void handleRestore()}
      />

      <PermanentDeleteModal
        open={roleToDelete !== null}
        itemName={roleToDelete?.name ?? ""}
        busy={processingId !== null}
        onCancel={() => setRoleToDelete(null)}
        onConfirm={() => void handlePermanentDelete()}
      />
    </div>
  );
};

export default RoleTrash;