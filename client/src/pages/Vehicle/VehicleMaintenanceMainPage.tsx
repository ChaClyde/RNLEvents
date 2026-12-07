import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

import { useModal } from "../../hooks/useModal";
import { useToast } from "../../contexts/ToastContext";
import VehicleService from "../../services/VehicleService";
import VehicleMaintenanceService from "../../services/VehicleMaintenanceService";
import {
  parseMaintenanceError,
  parseVehicleError,
} from "../../interfaces/VehicleHelpers";
import type { VehicleColumns } from "../../interfaces/VehicleColumns";
import type {
  MaintenanceStatus,
  VehicleMaintenanceColumns,
} from "../../interfaces/VehicleMaintenanceColumns";

import VehicleMaintenanceList from "./components/VehicleMaintenanceList";
import VehicleMaintenanceFormModal from "./components/VehicleMaintenanceFormModal";
import VehicleMaintenanceDeleteModal from "./components/VehicleMaintenanceDeleteModal";

const VehicleMaintenanceMainPage = () => {
  const form = useModal(false);
  const del = useModal(false);
  const { showToast } = useToast();

  const [records, setRecords] = useState<VehicleMaintenanceColumns[]>([]);
  const [vehicles, setVehicles] = useState<VehicleColumns[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selected, setSelected] = useState<VehicleMaintenanceColumns | null>(
    null,
  );

  const loadSheet = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const [sheet, fleet] = await Promise.all([
        VehicleMaintenanceService.loadMaintenance(),
        VehicleService.loadVehicles(),
      ]);
      setRecords(sheet.data.data);
      setVehicles(fleet.data.data);
    } catch (error) {
      setPageError(
        parseMaintenanceError(
          error,
          parseVehicleError(error, "Failed to load the maintenance sheet.")
            .message,
        ).message,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSheet();
  }, [loadSheet]);

  const changeStatus = async (
    record: VehicleMaintenanceColumns,
    status: MaintenanceStatus,
  ) => {
    try {
      setBusyId(record.maintenance_id);
      const res = await VehicleMaintenanceService.updateMaintenanceStatus(
        record.maintenance_id,
        status,
      );
      showToast(res.data.message);
      await loadSheet();
    } catch (error) {
      showToast(
        parseMaintenanceError(error, "Failed to update the status.").message,
        true,
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <VehicleMaintenanceFormModal
        record={selected}
        vehicles={vehicles}
        isOpen={form.isOpen}
        onClose={form.closeModal}
        onSaved={(message) => showToast(message)}
        refreshKey={loadSheet}
      />

      <VehicleMaintenanceDeleteModal
        record={selected}
        isOpen={del.isOpen}
        onClose={del.closeModal}
        onDeleted={(message) => showToast(message)}
        refreshKey={loadSheet}
      />

      {pageError && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{pageError}</p>
          <button
            type="button"
            onClick={() => void loadSheet()}
            className="flex shrink-0 items-center gap-1.5 font-semibold underline"
          >
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      )}

      <VehicleMaintenanceList
        records={records}
        vehicles={vehicles}
        loading={loading}
        busyId={busyId}
        onAdd={() => {
          setSelected(null);
          form.openModal();
        }}
        onEdit={(record) => {
          setSelected(record);
          form.openModal();
        }}
        onDelete={(record) => {
          setSelected(record);
          del.openModal();
        }}
        onStatusChange={(record, status) => void changeStatus(record, status)}
        onRefresh={() => void loadSheet()}
      />
    </div>
  );
};

export default VehicleMaintenanceMainPage;
