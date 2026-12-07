import { useCallback, useEffect, useState, type FC } from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";

import VehicleMaintenanceService from "../../../services/VehicleMaintenanceService";
import type {
  MaintenanceStatus,
  VehicleMaintenanceColumns,
} from "../../../interfaces/VehicleMaintenanceColumns";
import {
  formatDateRange,
  getMaintenancePhaseLabel,
  getMaintenancePhaseStyle,
  getToday,
  parseMaintenanceError,
} from "../../../interfaces/VehicleHelpers";

export interface MaintenanceDraft {
  reason: string;
  notes: string;
  date_start: string;
  date_end: string;
}

interface Props {
  vehicleId: number | null; // null = vehicle not saved yet (Add form)
  drafts?: MaintenanceDraft[];
  onDraftsChange?: (drafts: MaintenanceDraft[]) => void;
  onChanged?: () => void; // called after a saved record changes (Edit form)
}

// Palette shared with the Add Vehicle and Add Venue modals
const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const ITEM = "rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-2 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF] disabled:opacity-50";

const ACTION =
  "inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40";

const emptyDraft: MaintenanceDraft = {
  reason: "",
  notes: "",
  date_start: "",
  date_end: "",
};

const VehicleMaintenanceSection: FC<Props> = ({
  vehicleId,
  drafts = [],
  onDraftsChange,
  onChanged,
}) => {
  const [records, setRecords] = useState<VehicleMaintenanceColumns[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<MaintenanceDraft>(emptyDraft);
  const [error, setError] = useState("");

  const today = getToday();

  const load = useCallback(async () => {
    if (vehicleId === null) return;
    try {
      setLoading(true);
      const res = await VehicleMaintenanceService.loadMaintenance({
        vehicle_id: vehicleId,
      });
      setRecords(res.data.data);
    } catch (e) {
      setError(parseMaintenanceError(e, "Failed to load maintenance.").message);
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    setShowForm(false);
    setForm(emptyDraft);
    setError("");
    setRecords([]);
    load();
  }, [load]);

  const set = (field: keyof MaintenanceDraft, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleAdd = async () => {
    setError("");

    if (!form.reason.trim()) return setError("Reason is required.");
    if (!form.date_start || !form.date_end)
      return setError("Please choose the first and last day.");
    if (form.date_start < today)
      return setError("The first day cannot be in the past.");
    if (form.date_end < form.date_start)
      return setError("The last day cannot be before the first day.");

    const draft = {
      reason: form.reason.trim(),
      notes: form.notes.trim(),
      date_start: form.date_start,
      date_end: form.date_end,
    };

    // Add form: just keep it until the vehicle is saved
    if (vehicleId === null) {
      onDraftsChange?.([...drafts, draft]);
      setForm(emptyDraft);
      setShowForm(false);
      return;
    }

    try {
      setSaving(true);
      await VehicleMaintenanceService.storeMaintenance({
        vehicle_id: vehicleId,
        reason: draft.reason,
        notes: draft.notes || null,
        date_start: draft.date_start,
        date_end: draft.date_end,
      });
      setForm(emptyDraft);
      setShowForm(false);
      await load();
      onChanged?.();
    } catch (e) {
      const { message, fieldErrors } = parseMaintenanceError(
        e,
        "Failed to schedule maintenance.",
      );
      setError(
        fieldErrors.date_start?.[0] ??
          fieldErrors.date_end?.[0] ??
          fieldErrors.reason?.[0] ??
          message,
      );
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (
    record: VehicleMaintenanceColumns,
    status: MaintenanceStatus,
  ) => {
    try {
      setBusyId(record.maintenance_id);
      setError("");
      await VehicleMaintenanceService.updateMaintenanceStatus(
        record.maintenance_id,
        status,
      );
      await load();
      onChanged?.();
    } catch (e) {
      const { message, fieldErrors } = parseMaintenanceError(
        e,
        "Failed to update the status.",
      );
      setError(fieldErrors.date_start?.[0] ?? message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (record: VehicleMaintenanceColumns) => {
    if (!window.confirm("Delete this maintenance record?")) return;
    try {
      setBusyId(record.maintenance_id);
      setError("");
      await VehicleMaintenanceService.destroyMaintenance(record.maintenance_id);
      await load();
      onChanged?.();
    } catch (e) {
      setError(parseMaintenanceError(e, "Failed to delete.").message);
    } finally {
      setBusyId(null);
    }
  };

  const isDraftMode = vehicleId === null;
  const isEmpty = isDraftMode ? drafts.length === 0 : records.length === 0;

  return (
    <div className={CARD}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarClock size={18} className="text-[#2E5A99]" />
          <h3 className="font-semibold text-[#112138]">
            Scheduled Maintenance
          </h3>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className={BTN_SECONDARY}
          >
            <Plus size={16} />
            Schedule Maintenance
          </button>
        )}
      </div>

      <p className="mb-4 text-sm text-[#5B6678]">
        Days the vehicle is out of service. It can't be booked on these dates.
        {isDraftMode && " These are saved together with the vehicle."}
      </p>

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]"
        >
          {error}
        </p>
      )}

      {/* Inline form */}
      {showForm && (
        <div className={`mb-4 space-y-3 ${ITEM}`}>
          <div>
            <label className={LABEL}>
              Reason <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              type="text"
              value={form.reason}
              onChange={(e) => set("reason", e.target.value)}
              placeholder="e.g. Oil change"
              className={INPUT}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL}>
                First day out of service{" "}
                <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="date"
                min={today}
                value={form.date_start}
                onChange={(e) => set("date_start", e.target.value)}
                className={INPUT}
              />
            </div>
            <div>
              <label className={LABEL}>
                Last day out of service{" "}
                <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="date"
                min={form.date_start || today}
                value={form.date_end}
                onChange={(e) => set("date_end", e.target.value)}
                className={INPUT}
              />
            </div>
          </div>

          <div>
            <label className={LABEL}>Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Optional details"
              className={INPUT}
            />
          </div>

          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                setForm(emptyDraft);
                setError("");
              }}
              className={BTN_SECONDARY}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleAdd}
              className={BTN_PRIMARY}
            >
              {saving ? "Saving..." : isDraftMode ? "Add to list" : "Schedule"}
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <p className="py-4 text-center text-sm text-[#5B6678]">Loading...</p>
      ) : isEmpty ? (
        <div className="rounded-2xl border border-dashed border-[#C9D6EE] bg-[#F5F8FF] p-6 text-center text-sm text-[#5B6678]">
          No maintenance scheduled.
        </div>
      ) : isDraftMode ? (
        <ul className="space-y-3">
          {drafts.map((d, i) => (
            <li
              key={`${d.date_start}-${i}`}
              className={`flex items-center justify-between gap-3 ${ITEM}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#112138]">
                  {d.reason}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5B6678]">
                  <CalendarClock size={12} />
                  {formatDateRange(d.date_start, d.date_end)}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onDraftsChange?.(drafts.filter((_, idx) => idx !== i))
                }
                className={BTN_DANGER}
                aria-label={`Remove ${d.reason}`}
              >
                <Trash2 size={14} />
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-3">
          {records.map((r) => {
            const busy = busyId === r.maintenance_id;
            return (
              <li key={r.maintenance_id} className={ITEM}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#112138]">
                      {r.reason}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5B6678]">
                      <CalendarClock size={12} />
                      {formatDateRange(r.date_start, r.date_end)}
                    </p>
                    {r.notes && (
                      <p className="mt-0.5 text-xs text-[#8A97B8]">{r.notes}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getMaintenancePhaseStyle(
                      r.phase,
                    )}`}
                  >
                    {getMaintenancePhaseLabel(r.phase)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  {r.status === "scheduled" ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => changeStatus(r, "completed")}
                        className={`${ACTION} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                      >
                        Mark done
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => changeStatus(r, "cancelled")}
                        className={`${ACTION} border-[#D3D9E6] bg-[#EDF0F5] text-[#5B6678] hover:bg-[#E3EBFF]`}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => changeStatus(r, "scheduled")}
                      className={`${ACTION} border-[#F0DC8C] bg-[#FFF1C2] text-[#7A5600] hover:bg-[#FFE89A]`}
                    >
                      Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(r)}
                    className={`${ACTION} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default VehicleMaintenanceSection;