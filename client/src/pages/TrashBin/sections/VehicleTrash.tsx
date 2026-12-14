import { useCallback, useEffect, useMemo, useState } from "react";
import { FiTruck, FiUser, FiUsers } from "react-icons/fi";

import type { VehicleColumns } from "../../../interfaces/VehicleColumns";
import { parseVehicleError } from "../../../interfaces/VehicleHelpers";
import VehicleService from "../../../services/VehicleService";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import TrashCard, { TrashCardGrid, type TrashMeta } from "../components/TrashCard";
import TrashSectionHeader from "../components/TrashSectionHeader";
import { TrashEmpty, TrashError, TrashLoading, TrashNotice } from "../components/TrashStates";

const VehicleTrash = () => {
  const [vehicles, setVehicles] = useState<VehicleColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [vehicleToDelete, setVehicleToDelete] = useState<VehicleColumns | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  const loadTrash = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await VehicleService.loadTrashVehicles();
      const data = response.data?.data ?? [];
      setVehicles(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(parseVehicleError(err, "Unable to load trashed vehicles.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrash();
  }, [loadTrash]);

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();
    if (!keyword) return vehicles;
    return vehicles.filter(
      (vehicle) =>
        vehicle.vehicle_name?.toLowerCase().includes(keyword) ||
        vehicle.plate_number?.toLowerCase().includes(keyword) ||
        (vehicle.person_in_charge ?? "").toLowerCase().includes(keyword),
    );
  }, [vehicles, search]);

  const restore = async (vehicle: VehicleColumns) => {
    try {
      setRestoringId(vehicle.vehicle_id);
      setNotice("");
      setError("");
      await VehicleService.restoreVehicle(vehicle.vehicle_id);
      setVehicles((current) => current.filter((item) => item.vehicle_id !== vehicle.vehicle_id));
      setNotice(`"${vehicle.vehicle_name}" restored.`);
    } catch (err) {
      setError(parseVehicleError(err, "The vehicle could not be restored.").message);
    } finally {
      setRestoringId(null);
    }
  };

  const forceDelete = async () => {
    if (!vehicleToDelete) return;
    const vehicle = vehicleToDelete;

    try {
      setDeleting(true);
      setNotice("");
      setError("");
      await VehicleService.forceDeleteVehicle(vehicle.vehicle_id);
      setVehicles((current) => current.filter((item) => item.vehicle_id !== vehicle.vehicle_id));
      setNotice(`"${vehicle.vehicle_name}" permanently deleted.`);
    } catch (err) {
      setError(parseVehicleError(err, "The vehicle could not be permanently deleted.").message);
    } finally {
      setDeleting(false);
      setVehicleToDelete(null);
    }
  };

  const metaFor = (vehicle: VehicleColumns): TrashMeta[] => {
    const items: TrashMeta[] = [
      { icon: <FiTruck />, text: vehicle.vehicle_type || "Vehicle" },
      { icon: <FiUsers />, text: `${vehicle.capacity} seats` },
    ];
    if (vehicle.person_in_charge) items.push({ icon: <FiUser />, text: vehicle.person_in_charge });
    return items;
  };

  return (
    <div className="space-y-5">
      <TrashSectionHeader
        icon={<FiTruck />}
        title="Trashed Vehicles"
        description="Restore a vehicle or permanently delete it from the fleet."
        count={filtered.length}
        noun="vehicle"
        loading={loading}
        onRefresh={() => void loadTrash()}
        search={search}
        onSearch={setSearch}
        placeholder="Search trashed vehicles..."
      />

      {notice && <TrashNotice message={notice} onDismiss={() => setNotice("")} />}
      {error && <TrashError message={error} />}

      {loading ? (
        <TrashLoading label="Loading trashed vehicles..." />
      ) : filtered.length === 0 ? (
        <TrashEmpty
          icon={<FiTruck />}
          title="No trashed vehicles"
          description={search ? "No vehicles match your search." : "Deleted vehicles will appear here."}
        />
      ) : (
        <TrashCardGrid>
          {filtered.map((vehicle) => (
            <TrashCard
              key={vehicle.vehicle_id}
              title={vehicle.vehicle_name}
              subtitle={vehicle.plate_number}
              meta={metaFor(vehicle)}
              restoring={restoringId === vehicle.vehicle_id}
              disabled={restoringId !== null || deleting}
              onRestore={() => void restore(vehicle)}
              onDelete={() => setVehicleToDelete(vehicle)}
            />
          ))}
        </TrashCardGrid>
      )}

      <PermanentDeleteModal
        open={vehicleToDelete !== null}
        itemName={vehicleToDelete?.vehicle_name ?? ""}
        busy={deleting}
        onCancel={() => setVehicleToDelete(null)}
        onConfirm={() => void forceDelete()}
      />
    </div>
  );
};

export default VehicleTrash;