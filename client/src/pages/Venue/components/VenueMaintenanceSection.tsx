import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  CircleCheck,
  CircleX,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";

import VenueMaintenanceService from "../../../services/VenueMaintenanceService";
import type { VenueMaintenanceRecord } from "../../../interfaces/VenueColumns";
import { getToday } from "../../../interfaces/EventBookingHelpers";

interface VenueMaintenanceSectionProps {
  venueId: number;
  onChanged?: () => void;
}

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_SMALL =
  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition";

const phaseClass = (value: string) => {
  const phase = value.toLowerCase();

  if (phase === "completed") return "bg-[#DCFCE7] text-[#15803D]";
  if (phase === "cancelled") return "bg-[#EDF0F5] text-[#5B6678]";

  return "bg-[#E3EBFF] text-[#1F4FC0]";
};

const VenueMaintenanceSection = ({
  venueId,
  onChanged,
}: VenueMaintenanceSectionProps) => {
  const [records, setRecords] = useState<VenueMaintenanceRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const response = await VenueMaintenanceService.loadMaintenance(venueId);
    setRecords(response.data.data ?? []);
  }, [venueId]);

  useEffect(() => {
    void load().catch(() => setError("Unable to load scheduled maintenance."));
  }, [load]);

  const reset = () => {
    setReason("");
    setNotes("");
    setDateStart("");
    setDateEnd("");
    setOpen(false);
  };

  const save = async () => {
    setError("");
    setSaving(true);

    try {
      await VenueMaintenanceService.storeMaintenance({
        venue_id: venueId,
        reason: reason.trim(),
        notes: notes.trim() || null,
        date_start: dateStart,
        date_end: dateEnd,
      });
      reset();
      await load();
      onChanged?.();
    } catch {
      setError("Could not schedule maintenance. Check the dates and reason.");
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (
    record: VenueMaintenanceRecord,
    status: VenueMaintenanceRecord["status"],
  ) => {
    setError("");

    try {
      await VenueMaintenanceService.updateStatus(record.maintenance_id, status);
      await load();
      onChanged?.();
    } catch {
      setError("Could not update this maintenance record.");
    }
  };

  const remove = async (record: VenueMaintenanceRecord) => {
    setError("");

    try {
      await VenueMaintenanceService.destroyMaintenance(record.maintenance_id);
      await load();
      onChanged?.();
    } catch {
      setError("Could not remove this maintenance record.");
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock size={18} className="text-[#2E5A99]" />
            <h3 className="font-semibold text-[#112138]">
              Scheduled Maintenance
            </h3>
          </div>

          <p className="mt-1 text-sm text-[#5B6678]">
            The venue cannot be booked on these dates. The schedule appears on
            the venue details and the event booking venue card.
          </p>
        </div>

        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={BTN_SECONDARY}
          >
            <Plus size={16} />
            Schedule
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      )}

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#C9D6EE] bg-[#F5F8FF] p-6 text-center text-sm text-[#5B6678]">
          No maintenance is scheduled.
        </div>
      ) : (
        <ul className="space-y-3">
          {records.map((record) => (
            <li
              key={record.maintenance_id}
              className="rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-[#112138]">
                    {record.reason}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${phaseClass(
                        record.phase ?? record.status,
                      )}`}
                    >
                      {record.phase ?? record.status}
                    </span>
                  </p>

                  <p className="mt-1 text-xs text-[#5B6678]">
                    {record.range_label ??
                      `${record.date_start.slice(0, 10)} to ${record.date_end.slice(0, 10)}`}
                    {record.notes ? ` · ${record.notes}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {record.status === "scheduled" && (
                    <>
                      <button
                        type="button"
                        onClick={() => void setStatus(record, "completed")}
                        className={`${BTN_SMALL} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                      >
                        <CircleCheck size={13} />
                        Complete
                      </button>

                      <button
                        type="button"
                        onClick={() => void setStatus(record, "cancelled")}
                        className={`${BTN_SMALL} border-[#C9D6EE] bg-[#EDF0F5] text-[#5B6678] hover:bg-[#E3EBFF]`}
                      >
                        <CircleX size={13} />
                        Cancel
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => void remove(record)}
                    aria-label="Remove maintenance"
                    className={`${BTN_SMALL} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="space-y-4 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={LABEL}>
                Reason <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={INPUT}
                maxLength={150}
              />
            </div>

            <div>
              <label className={LABEL}>
                Start date <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="date"
                min={getToday()}
                value={dateStart}
                onChange={(event) => setDateStart(event.target.value)}
                className={INPUT}
              />
            </div>

            <div>
              <label className={LABEL}>
                End date <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="date"
                min={dateStart || getToday()}
                value={dateEnd}
                onChange={(event) => setDateEnd(event.target.value)}
                className={INPUT}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={LABEL}>Notes</label>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
                className={INPUT}
              />
            </div>
          </div>

          <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
            <button type="button" onClick={reset} className={BTN_SECONDARY}>
              Close
            </button>

            <button
              type="button"
              disabled={saving || !reason.trim() || !dateStart || !dateEnd}
              onClick={() => void save()}
              className={BTN_PRIMARY}
            >
              {saving ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Saving...
                </>
              ) : (
                "Save schedule"
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default VenueMaintenanceSection;