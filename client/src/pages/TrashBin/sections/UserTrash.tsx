import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { FiTrash2, FiUsers } from "react-icons/fi";

import UserService from "../../../services/UserService";
import { profilePhotoSrc } from "../../../services/AxiosInstance";
import type { UserColumns } from "../../../interfaces/UserColumns";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import RestoreConfirmationModal from "../components/RestoreConfirmationModal";
import TrashSectionHeader from "../components/TrashSectionHeader";
import TrashTable, { TrashRowActions, type TrashColumn } from "../components/TrashTable";
import { TrashEmpty, TrashError, TrashLoading, TrashNotice } from "../components/TrashStates";

const problem = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return error instanceof Error ? error.message : fallback;
  const data = error.response?.data as { message?: string } | undefined;
  return data?.message || fallback;
};

const formatDate = (date: string | null | undefined) => {
  if (!date) return "—";
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime()) ? "—" : parsedDate.toLocaleDateString();
};

const statusTone = (status: string | null | undefined) => {
  const value = (status ?? "").toLowerCase();
  if (value === "active") return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
  if (value === "pending") return "bg-[#FFB800]/15 text-[#112138] dark:text-[#FFB800]";
  return "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300";
};

const UserTrash = () => {
  const [users, setUsers] = useState<UserColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [processing, setProcessing] = useState(false);
  const [userToRestore, setUserToRestore] = useState<UserColumns | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserColumns | null>(null);

  const loadTrashUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await UserService.loadTrashUsers();
      const userData = response.data?.users ?? response.data?.data ?? [];

      if (!Array.isArray(userData)) {
        throw new Error("Invalid trash data received from the server.");
      }

      setUsers(userData);
    } catch (err) {
      console.error("Failed to load deleted users:", err);
      setError(problem(err, "Unable to load deleted users."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrashUsers();
  }, [loadTrashUsers]);

  const filteredUsers = useMemo(() => {
    const keyword = search.toLowerCase().trim();
    if (!keyword) return users;
    return users.filter((user) =>
      [
        user.full_name ?? "",
        user.username ?? "",
        user.email ?? "",
        user.office?.office_name ?? "",
        user.role?.name ?? "",
      ].some((value) => value.toLowerCase().includes(keyword)),
    );
  }, [users, search]);

  const displayName = (user: UserColumns) => user.full_name || user.username;

  const handleRestore = async () => {
    if (!userToRestore) return;
    const user = userToRestore;

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      const response = await UserService.restoreUser(user.user_id);
      setUsers((prev) => prev.filter((item) => item.user_id !== user.user_id));
      setMessage(response.data?.message || "User restored successfully.");
    } catch (err) {
      console.error("Failed to restore user:", err);
      setError(problem(err, "Unable to restore this user."));
    } finally {
      setProcessing(false);
      setUserToRestore(null);
    }
  };

  const handleForceDelete = async () => {
    if (!userToDelete) return;
    const user = userToDelete;

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      const response = await UserService.forceDeleteUser(user.user_id);
      setUsers((prev) => prev.filter((item) => item.user_id !== user.user_id));
      setMessage(response.data?.message || "User permanently deleted.");
    } catch (err) {
      console.error("Failed to permanently delete user:", err);
      setError(problem(err, "Unable to permanently delete this user."));
    } finally {
      setProcessing(false);
      setUserToDelete(null);
    }
  };

  const columns: TrashColumn<UserColumns>[] = [
    {
      key: "user",
      header: "User",
      cell: (user) => {
        const photo = profilePhotoSrc(user.profile_photo_url, user.updated_at);

        return (
          <div className="flex items-center gap-3">
            {photo ? (
              <img src={photo} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E3EBFF] font-semibold uppercase text-[#1B3A80]">
                {user.first_name?.charAt(0)}
                {user.last_name?.charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold text-[#002583] dark:text-white">{user.full_name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{user.username}</p>
            </div>
          </div>
        );
      },
    },
    { key: "email", header: "Email", cell: (user) => user.email },
    { key: "office", header: "Office", cell: (user) => user.office?.office_name ?? "—" },
    { key: "role", header: "Role", cell: (user) => user.role?.name ?? "—" },
    {
      key: "status",
      header: "Account Status",
      cell: (user) => (
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusTone(
            user.account_status,
          )}`}
        >
          {user.account_status}
        </span>
      ),
    },
    { key: "deleted", header: "Deleted", cell: (user) => formatDate(user.updated_at) },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (user) => (
        <TrashRowActions
          itemLabel="user"
          disabled={processing}
          onRestore={() => setUserToRestore(user)}
          onDelete={() => setUserToDelete(user)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <TrashSectionHeader
        icon={<FiUsers />}
        title="Deleted Users"
        description="Restore deleted user accounts or permanently remove them."
        count={users.length}
        noun="user"
        loading={loading}
        onRefresh={loadTrashUsers}
        search={search}
        onSearch={setSearch}
        placeholder="Search by name, username, email, office, or role..."
      />

      {message && <TrashNotice message={message} onDismiss={() => setMessage("")} />}
      {error && <TrashError message={error} onRetry={loadTrashUsers} />}

      {loading ? (
        <TrashLoading label="Loading deleted users..." />
      ) : filteredUsers.length === 0 ? (
        <TrashEmpty
          icon={<FiTrash2 />}
          title={search ? "No matching users found" : "No deleted users"}
          description={search ? "Try another search keyword." : "Deleted user accounts will appear here."}
        />
      ) : (
        <TrashTable
          columns={columns}
          rows={filteredUsers}
          rowKey={(user) => user.user_id}
          minWidth="min-w-[950px]"
        />
      )}

      <RestoreConfirmationModal
        open={userToRestore !== null}
        itemName={userToRestore ? displayName(userToRestore) : ""}
        description="This account will be active again."
        busy={processing}
        onCancel={() => setUserToRestore(null)}
        onConfirm={() => void handleRestore()}
      />

      <PermanentDeleteModal
        open={userToDelete !== null}
        itemName={userToDelete ? displayName(userToDelete) : ""}
        busy={processing}
        onCancel={() => setUserToDelete(null)}
        onConfirm={() => void handleForceDelete()}
      />
    </div>
  );
};

export default UserTrash;