import { useCallback, useEffect, useMemo, useState } from "react";
import { FiRefreshCw, FiRotateCcw, FiSearch, FiTrash2, FiTruck } from "react-icons/fi";

import type { VehicleColumns } from "../../../interfaces/VehicleColumns";
import { parseVehicleError } from "../../../interfaces/VehicleHelpers";
import VehicleService from "../../../services/VehicleService";

const VehicleTrash = () => {
  const [vehicles, setVehicles] = useState<VehicleColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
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
      await VehicleService.restoreVehicle(vehicle.vehicle_id);
      setVehicles((current) =>
        current.filter((item) => item.vehicle_id !== vehicle.vehicle_id),
      );
      setNotice(`"${vehicle.vehicle_name}" restored.`);
    } catch (err) {
      setError(parseVehicleError(err, "The vehicle could not be restored.").message);
    } finally {
      setRestoringId(null);
    }
  };

  const forceDelete = async (vehicle: VehicleColumns) => {
    const confirmed = window.confirm(
      `Permanently delete "${vehicle.vehicle_name}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    try {
      setDeletingId(vehicle.vehicle_id);
      setNotice("");
      setError("");
      await VehicleService.forceDeleteVehicle(vehicle.vehicle_id);
      setVehicles((current) =>
        current.filter((item) => item.vehicle_id !== vehicle.vehicle_id),
      );
      setNotice(`"${vehicle.vehicle_name}" permanently deleted.`);
    } catch (err) {
      setError(
        parseVehicleError(err, "The vehicle could not be permanently deleted.").message,
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#002583]">Trashed Vehicles</h2>
          <p className="text-sm text-gray-500">
            Restore a vehicle or permanently delete it from the fleet.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTrash()}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm transition hover:bg-gray-100 disabled:opacity-50"
        >
          <FiRefreshCw className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="relative">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search trashed vehicles..."
          className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#2E5A99]"
        />
      </div>

      {notice ? (
        <p className="rounded-xl border border-[#B7E8C6] bg-[#DCFCE7] px-4 py-3 text-sm text-[#15803D]">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="py-12 text-center text-sm text-gray-500">Loading trashed vehicles...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 px-5 py-16 text-center">
          <FiTruck className="mx-auto mb-3 text-4xl text-gray-400" />
          <h3 className="font-semibold text-gray-700">No trashed vehicles</h3>
          <p className="mt-1 text-sm text-gray-500">
            {search ? "No vehicles match your search." : "Deleted vehicles will appear here."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((vehicle) => (
            <article
              key={vehicle.vehicle_id}
              className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5"
            >
              <div>
                <h3 className="font-bold text-[#002583]">{vehicle.vehicle_name}</h3>
                <p className="mt-1 text-sm text-gray-500">{vehicle.plate_number}</p>
              </div>
              <p className="text-sm text-gray-600">
                {vehicle.vehicle_type || "Vehicle"} · {vehicle.capacity} seats
                {vehicle.person_in_charge ? ` · ${vehicle.person_in_charge}` : ""}
              </p>
              <div className="grid grid-cols-2 gap-2 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={() => void restore(vehicle)}
                  disabled={restoringId === vehicle.vehicle_id || deletingId === vehicle.vehicle_id}
                  className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium hover:bg-gray-100 disabled:opacity-50"
                >
                  <FiRotateCcw size={15} />
                  {restoringId === vehicle.vehicle_id ? "Restoring..." : "Restore"}
                </button>
                <button
                  type="button"
                  onClick={() => void forceDelete(vehicle)}
                  disabled={deletingId === vehicle.vehicle_id || restoringId === vehicle.vehicle_id}
                  className="flex items-center justify-center gap-2 rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <FiTrash2 size={15} />
                  {deletingId === vehicle.vehicle_id ? "Deleting..." : "Delete Permanently"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default VehicleTrash;
