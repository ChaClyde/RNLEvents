import { useState, useEffect, useCallback } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

import { useModal } from "../../hooks/useModal";
import { useToast } from "../../contexts/ToastContext";
import type { DriverColumns } from "../../interfaces/DriverColumns";
import DriverService from "../../services/DriverService";
import EditDriverFormModal from "./components/EditDriverFormModal";
import DeleteDriverFormModal from "./components/DeleteDriverFormModal";
import DriverList from "./components/DriverList";
import { parseApiErrors } from "../../interfaces/ApiErrorHelpers";
import AddDriverFormModal from "./components/AddDriverFormModal";

const DriverMainPage = () => {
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

  const [drivers, setDrivers] = useState<DriverColumns[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selectedDriver, setSelectedDriver] = useState<DriverColumns | null>(
    null,
  );

  const { showToast } = useToast();

  const loadDrivers = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      const response = await DriverService.loadDrivers();
      setDrivers(response.data.data);
    } catch (error) {
      setLoadError(parseApiErrors(error, "Failed to load drivers.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  const handleEditDriver = (driver: DriverColumns) => {
    setSelectedDriver(driver);
    openEditModal();
  };

  const handleDeleteDriver = (driver: DriverColumns) => {
    setSelectedDriver(driver);
    openDeleteModal();
  };

  return (
    <div className="space-y-6">
      <AddDriverFormModal
        isOpen={isAddOpen}
        onClose={closeAddModal}
        onDriverAdded={(message) => showToast(message)}
        refreshKey={loadDrivers}
      />

      <EditDriverFormModal
        driver={selectedDriver}
        isOpen={isEditOpen}
        onClose={closeEditModal}
        onDriverUpdated={(message) => showToast(message)}
        refreshKey={loadDrivers}
      />

      <DeleteDriverFormModal
        driver={selectedDriver}
        isOpen={isDeleteOpen}
        onClose={closeDeleteModal}
        onDeleteDriver={(message) => showToast(message)}
        refreshKey={loadDrivers}
      />

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C]"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{loadError}</p>
          <button
            type="button"
            onClick={loadDrivers}
            className="flex shrink-0 items-center gap-1.5 font-semibold underline"
          >
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      )}

      <DriverList
        drivers={drivers}
        loading={loading}
        onAddDriver={openAddModal}
        onEditDriver={handleEditDriver}
        onDeleteDriver={handleDeleteDriver}
      />
    </div>
  );
};

export default DriverMainPage;