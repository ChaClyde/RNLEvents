import { useState, useEffect, useCallback } from "react";

import { useModal } from "../../hooks/useModal";
import { useToastMessage } from "../../hooks/useToastMessage";

import UserService from "../../services/UserService";

import ToastMessage from "../../components/ToastMessage/ToastMessage";
import AddUserFormModal from "./components/AddUserFormModal";
import EditUserFormModal from "./components/EditUserFormModal";
import DeleteUserFormModal from "./components/DeleteUserFormModal";
import ViewUserFormModal from "./components/ViewUserFormModal";
import UserList from "./components/UserList";
import type { UserColumns } from "../../interfaces/UserColumns";

const UserMainPage = () => {
  const { message, isVisible, showToastMessage, closeToastMessage } =
    useToastMessage("", false);

  // Modal controls
  const {
    isOpen: isAddOpen,
    openModal: openAddModal,
    closeModal: closeAddModal,
  } = useModal(false);

  const {
    isOpen: isEditOpen,
    openModal: openEditModal,
    closeModal: closeEditModal,
  } = useModal(false);

  const {
    isOpen: isDeleteOpen,
    openModal: openDeleteModal,
    closeModal: closeDeleteModal,
  } = useModal(false);

  const {
    isOpen: isViewOpen,
    openModal: openViewModal,
    closeModal: closeViewModal,
  } = useModal(false);

  // User data
  const [users, setUsers] = useState<UserColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedUser, setSelectedUser] = useState<UserColumns | null>(null);

  useEffect(() => {
    document.title = "User Main Page";
  }, []);

  // Load users
  const loadUsers = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      const response = await UserService.loadUsers();

      const userData = response.data?.users;

      if (!Array.isArray(userData)) {
        throw new Error("Invalid user data received from the server.");
      }

      setUsers(userData);
    } catch (error) {
      console.error("Error loading users:", error);

      const axiosError = error as {
        response?: {
          data?: {
            message?: string;
          };
        };
        message?: string;
      };

      setLoadError(
        axiosError.response?.data?.message ||
          axiosError.message ||
          "Unable to load users. Please try again.",
      );

      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  // Add user success
  const handleUserAdded = () => {
    showToastMessage("User account created successfully.");
    void loadUsers();
  };

  // Edit user success
  const handleUserUpdated = (message: string) => {
    showToastMessage(message);
    closeEditModal();
    setSelectedUser(null);
    void loadUsers();
  };

  // Delete user success
  const handleUserDeleted = (message: string) => {
    showToastMessage(message);
    closeDeleteModal();
    setSelectedUser(null);
    void loadUsers();
  };

  // View / edit / delete selection
  const handleViewUser = (user: UserColumns) => {
    setSelectedUser(user);
    openViewModal();
  };

  const handleEditUser = (user: UserColumns) => {
    setSelectedUser(user);
    openEditModal();
  };

  const handleDeleteUser = (user: UserColumns) => {
    setSelectedUser(user);
    openDeleteModal();
  };

  // Close handlers
  const handleCloseView = () => {
    closeViewModal();
    setSelectedUser(null);
  };

  const handleCloseEdit = () => {
    closeEditModal();
    setSelectedUser(null);
  };

  const handleCloseDelete = () => {
    closeDeleteModal();
    setSelectedUser(null);
  };

  return (
    <>
      <ToastMessage
        message={message}
        isVisible={isVisible}
        onClose={closeToastMessage}
      />

      <AddUserFormModal
        isOpen={isAddOpen}
        onClose={closeAddModal}
        onSuccess={handleUserAdded}
      />

      <ViewUserFormModal
        user={selectedUser}
        isOpen={isViewOpen}
        onClose={handleCloseView}
      />

      <EditUserFormModal
        user={selectedUser}
        isOpen={isEditOpen}
        onClose={handleCloseEdit}
        onUserUpdated={handleUserUpdated}
      />

      <DeleteUserFormModal
        user={selectedUser}
        isOpen={isDeleteOpen}
        onClose={handleCloseDelete}
        onDeleteUser={handleUserDeleted}
      />

      {/* The page header, stats, filters, table and load error all live in UserList */}
      <div className="flex flex-col gap-4">
        <UserList
          users={users}
          loading={loading}
          error={loadError}
          onAddUser={openAddModal}
          onViewUser={handleViewUser}
          onEditUser={handleEditUser}
          onDeleteUser={handleDeleteUser}
          onRefresh={loadUsers}
        />
      </div>
    </>
  );
};

export default UserMainPage;