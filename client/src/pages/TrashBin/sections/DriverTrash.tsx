import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { FiMail, FiPhone, FiUser } from "react-icons/fi";

import type { DriverColumns } from "../../../interfaces/DriverColumns";
import DriverService from "../../../services/DriverService";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import TrashCard, { TrashCardGrid, type TrashMeta } from "../components/TrashCard";
import TrashSectionHeader from "../components/TrashSectionHeader";
import { TrashEmpty, TrashError, TrashLoading, TrashNotice } from "../components/TrashStates";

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
  const [driverToDelete, setDriverToDelete] = useState<DriverColumns | null>(null);
  const [deleting, setDeleting] = useState(false);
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
      setError("");
      await DriverService.restoreDriver(driver.driver_id);
      setDrivers((current) => current.filter((item) => item.driver_id !== driver.driver_id));
      setNotice(`"${driver.driver_name}" restored.`);
    } catch (err) {
      setError(problem(err, "The driver could not be restored."));
    } finally {
      setRestoringId(null);
    }
  };

  const forceDelete = async () => {
    if (!driverToDelete) return;
    const driver = driverToDelete;

    try {
      setDeleting(true);
      setNotice("");
      setError("");
      await DriverService.forceDeleteDriver(driver.driver_id);
      setDrivers((current) => current.filter((item) => item.driver_id !== driver.driver_id));
      setNotice(`"${driver.driver_name}" permanently deleted.`);
    } catch (err) {
      setError(problem(err, "The driver could not be permanently deleted."));
    } finally {
      setDeleting(false);
      setDriverToDelete(null);
    }
  };

  const metaFor = (driver: DriverColumns): TrashMeta[] => {
    const items: TrashMeta[] = [];
    if (driver.contact_number) items.push({ icon: <FiPhone />, text: driver.contact_number });
    if (driver.email) items.push({ icon: <FiMail />, text: driver.email });
    return items.length ? items : [{ icon: <FiUser />, text: "No contact details" }];
  };

  return (
    <div className="space-y-5">
      <TrashSectionHeader
        icon={<FiUser />}
        title="Trashed Drivers"
        description="Restore a driver or permanently delete the record."
        count={filtered.length}
        noun="driver"
        loading={loading}
        onRefresh={() => void loadTrash()}
        search={search}
        onSearch={setSearch}
        placeholder="Search trashed drivers..."
      />

      {notice && <TrashNotice message={notice} onDismiss={() => setNotice("")} />}
      {error && <TrashError message={error} />}

      {loading ? (
        <TrashLoading label="Loading trashed drivers..." />
      ) : filtered.length === 0 ? (
        <TrashEmpty
          icon={<FiUser />}
          title="No trashed drivers"
          description={search ? "No drivers match your search." : "Deleted drivers will appear here."}
        />
      ) : (
        <TrashCardGrid>
          {filtered.map((driver) => (
            <TrashCard
              key={driver.driver_id}
              title={driver.driver_name}
              badge={
                driver.driver_status ? (
                  <span className="rounded-full bg-[#E3EBFF] px-3 py-1 text-xs font-semibold capitalize text-[#1B3A80] dark:bg-[#E3EBFF]/10 dark:text-[#38BDF8]">
                    {driver.driver_status}
                  </span>
                ) : null
              }
              meta={metaFor(driver)}
              restoring={restoringId === driver.driver_id}
              disabled={restoringId !== null || deleting}
              onRestore={() => void restore(driver)}
              onDelete={() => setDriverToDelete(driver)}
            />
          ))}
        </TrashCardGrid>
      )}

      <PermanentDeleteModal
        open={driverToDelete !== null}
        itemName={driverToDelete?.driver_name ?? ""}
        busy={deleting}
        onCancel={() => setDriverToDelete(null)}
        onConfirm={() => void forceDelete()}
      />
    </div>
  );
};

export default DriverTrash;