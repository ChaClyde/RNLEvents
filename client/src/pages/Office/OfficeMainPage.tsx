import { useState } from "react";

import OfficeList from "./components/OfficeList";
import EditOfficeModal from "./components/EditOfficeModal";
import DeleteOfficeModal from "./components/DeleteOfficeModal";
import AddOfficeModal from "./components/AddOfficeForm";
import ToastMessage from "../../components/ToastMessage/ToastMessage";
import { useToastMessage } from "../../hooks/useToastMessage";

import type { OfficeColumns } from "../../interfaces/OfficeColumns";

const OfficeMainPage = () => {
  const { message, isVisible, showToastMessage, closeToastMessage } =
    useToastMessage("", false);

  const [refreshKey, setRefreshKey] = useState(0);

  const [isAddOpen, setIsAddOpen] = useState(false);

  // Edit and delete open while an office is selected
  const [editingOffice, setEditingOffice] = useState<OfficeColumns | null>(
    null,
  );
  const [deletingOffice, setDeletingOffice] = useState<OfficeColumns | null>(
    null,
  );

  const refreshOffices = () => {
    setRefreshKey((previous) => previous + 1);
  };

  // Each handler works whether or not the modal passes a message back
  const handleOfficeAdded = (message?: string) => {
    setIsAddOpen(false);
    refreshOffices();
    showToastMessage(message ?? "Office added successfully.");
  };

  const handleOfficeUpdated = (message?: string) => {
    setEditingOffice(null);
    refreshOffices();
    showToastMessage(message ?? "Office updated successfully.");
  };

  const handleOfficeDeleted = (message?: string) => {
    setDeletingOffice(null);
    refreshOffices();
    showToastMessage(message ?? "Office deleted successfully.");
  };

  return (
    <>
      <ToastMessage
        message={message}
        isVisible={isVisible}
        onClose={closeToastMessage}
      />

      {/* Add Office Modal */}
      <AddOfficeModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onOfficeAdded={handleOfficeAdded}
      />

      {/* Edit Office Modal */}
      <EditOfficeModal
        office={editingOffice}
        onClose={() => setEditingOffice(null)}
        onOfficeUpdated={handleOfficeUpdated}
      />

      {/* Delete Office Modal */}
      <DeleteOfficeModal
        office={deletingOffice}
        onClose={() => setDeletingOffice(null)}
        onOfficeDeleted={handleOfficeDeleted}
      />

      {/* The banner, stats, filters and table all live inside OfficeList */}
      <OfficeList
        refreshKey={refreshKey}
        onAdd={() => setIsAddOpen(true)}
        onEdit={setEditingOffice}
        onDelete={setDeletingOffice}
      />
    </>
  );
};

export default OfficeMainPage;