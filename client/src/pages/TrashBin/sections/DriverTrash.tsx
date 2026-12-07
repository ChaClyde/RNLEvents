import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { FiRefreshCw, FiRotateCcw, FiSearch, FiTrash2, FiUser } from "react-icons/fi";

import type { DriverColumns } from "../../../interfaces/DriverColumns";
import DriverService from "../../../services/DriverService";

const problem = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as { message?: string } | undefined;
  return data?.message || fallback;
};

const DriverTrash = () => {
  const [drivers, setDrivers] = useState<DriverColumns[]>([]);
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
      const response = await DriverService.loadTrashDrivers();
      const data = response.data?.data ?? [];
      setDrivers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(problem(err, "Unable to load trashed drivers."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrash();
  }, [loadTrash]);

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();
    if (!keyword) return drivers;
    return drivers.filter(
      (driver) =>
        driver.driver_name?.toLowerCase().includes(keyword) ||
        (driver.email ?? "").toLowerCase().includes(keyword) ||
        (driver.contact_number ?? "").toLowerCase().includes(keyword),
    );
  }, [drivers, search]);

  const restore = async (driver: DriverColumns) => {
    try {
      setRestoringId(driver.driver_id);
      setNotice("");
      await DriverService.restoreDriver(driver.driver_id);
      setDrivers((current) =>
        current.filter((item) => item.driver_id !== driver.driver_id),
      );
      setNotice(`"${driver.driver_name}" restored.`);
    } catch (err) {
      setError(problem(err, "The driver could not be restored."));
    } finally {
      setRestoringId(null);
    }
  };

  const forceDelete = async (driver: DriverColumns) => {
    const confirmed = window.confirm(
      `Permanently delete "${driver.driver_name}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    try {
      setDeletingId(driver.driver_id);
      setNotice("");
      setError("");
      await DriverService.forceDeleteDriver(driver.driver_id);
      setDrivers((current) =>
        current.filter((item) => item.driver_id !== driver.driver_id),
      );
      setNotice(`"${driver.driver_name}" permanently deleted.`);
    } catch (err) {
      setError(problem(err, "The driver could not be permanently deleted."));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#002583]">Trashed Drivers</h2>
          <p className="text-sm text-gray-500">
            Restore a driver or permanently delete the record.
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
          placeholder="Search trashed drivers..."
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
        <p className="py-12 text-center text-sm text-gray-500">Loading trashed drivers...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 px-5 py-16 text-center">
          <FiUser className="mx-auto mb-3 text-4xl text-gray-400" />
          <h3 className="font-semibold text-gray-700">No trashed drivers</h3>
          <p className="mt-1 text-sm text-gray-500">
            {search ? "No drivers match your search." : "Deleted drivers will appear here."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((driver) => (
            <article
              key={driver.driver_id}
              className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5"
            >
              <div>
                <h3 className="font-bold text-[#002583]">{driver.driver_name}</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {[driver.contact_number, driver.email].filter(Boolean).join(" · ") || "No contact details"}
                </p>
              </div>
              <p className="text-sm text-gray-600">{driver.driver_status}</p>
              <div className="grid grid-cols-2 gap-2 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={() => void restore(driver)}
                  disabled={restoringId === driver.driver_id || deletingId === driver.driver_id}
                  className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium hover:bg-gray-100 disabled:opacity-50"
                >
                  <FiRotateCcw size={15} />
                  {restoringId === driver.driver_id ? "Restoring..." : "Restore"}
                </button>
                <button
                  type="button"
                  onClick={() => void forceDelete(driver)}
                  disabled={deletingId === driver.driver_id || restoringId === driver.driver_id}
                  className="flex items-center justify-center gap-2 rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <FiTrash2 size={15} />
                  {deletingId === driver.driver_id ? "Deleting..." : "Delete Permanently"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default DriverTrash;
