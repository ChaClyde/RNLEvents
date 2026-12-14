import { useEffect, useState, type FC, type ReactNode } from "react";
import { Clock, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";

import Modal from "../../../components/Modal";
import Spinner from "../../../components/Spinner/Spinner";
import VenueService from "../../../services/VenueService";
import type { VenueColumns } from "../../../interfaces/VenueColumns";
import { Permission } from "../../../permissions";
import { usePermissions } from "../../../hooks/usePermissions";

type ChargeType = "facility" | "equipment" | "service";
type ChargeUnit = "per_hour" | "per_day" | "per_booking" | "per_overtime_hour";

interface RateCharge {
  charge_name: string;
  charge_type: ChargeType;
  amount: string;
  unit: ChargeUnit;
  is_active: boolean;
  venue_resource_id: number | null;
}

interface DatedRate {
  venue_rate_id: number;
  venue_id: number;
  venueName: string;
  pricing_basis: "hourly" | "daily";
  hourly_rate: string | null;
  daily_rate: string | null;
  overtime_rate: string | null;
  overtime_policy: string | null;
  included_hours: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  charges: RateCharge[];
}

interface DraftCharge {
  charge_name: string;
  charge_type: ChargeType;
  amount: string;
  unit: ChargeUnit;
  venue_resource_id: string;
}

interface OvertimeRatesPanelProps {
  venues: VenueColumns[];
  onSaved: () => void;
}

const GRADIENT = "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";
const HERO = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-2 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF] disabled:opacity-50";

const ROW_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";

const emptyCharge = (type: ChargeType): DraftCharge => ({
  charge_name: "",
  charge_type: type,
  amount: "",
  unit: "per_hour",
  venue_resource_id: "",
});

const chargeLabel: Record<ChargeType, string> = {
  facility: "Additional facility charges",
  equipment: "Equipment charges",
  service: "Additional service charges",
};

const OvertimeRatesPanel = ({ venues, onSaved }: OvertimeRatesPanelProps) => {
  const { can } = usePermissions();
  const canEdit =
    can(Permission.VENUE_RATES_EDIT) || can(Permission.VENUE_RATES_CREATE);
  const canDelete = can(Permission.VENUE_RATES_DELETE);
  const canAct = canEdit || canDelete;

  const [rates, setRates] = useState<DatedRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<DatedRate | null>(null);
  const [removing, setRemoving] = useState<DatedRate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [listError, setListError] = useState("");
  const [basis, setBasis] = useState<"hourly" | "daily">("hourly");
  const [baseAmount, setBaseAmount] = useState("");
  const [overtimeRate, setOvertimeRate] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [charges, setCharges] = useState<DraftCharge[]>([]);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const rows = await Promise.all(
      venues.map(async (venue) => {
        const response = await VenueService.loadRates(venue.venue_id);
        return (response.data.data ?? []).map((rate: DatedRate) => ({
          ...rate,
          venueName: venue.venue,
          charges: rate.charges ?? [],
        }));
      }),
    );
    setRates(rows.flat());
    setLoading(false);
  };

  useEffect(() => {
    load().catch(() => setLoading(false));
  }, [venues]);

  const open = (rate: DatedRate) => {
    setEditing(rate);
    setBasis(rate.pricing_basis);
    setBaseAmount(
      rate.pricing_basis === "hourly"
        ? (rate.hourly_rate ?? "")
        : (rate.daily_rate ?? ""),
    );
    setOvertimeRate(rate.overtime_rate ?? "");
    setEffectiveFrom(rate.effective_from);
    setCharges(
      rate.charges.map((charge) => ({
        charge_name: charge.charge_name,
        charge_type: charge.charge_type,
        amount: String(charge.amount ?? ""),
        unit: charge.unit,
        venue_resource_id: charge.venue_resource_id
          ? String(charge.venue_resource_id)
          : "",
      })),
    );
    setError("");
  };

  const openNew = (venue: VenueColumns) => {
    open({
      venue_rate_id: 0,
      venue_id: venue.venue_id,
      venueName: venue.venue,
      pricing_basis: "hourly",
      hourly_rate: null,
      daily_rate: null,
      overtime_rate: null,
      overtime_policy: null,
      included_hours: null,
      effective_from: new Date().toISOString().slice(0, 10),
      effective_to: null,
      is_active: true,
      charges: [],
    });
  };

  const updateCharge = (index: number, patch: Partial<DraftCharge>) => {
    setCharges((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  };

  const save = async () => {
    if (!editing || baseAmount === "") return;
    setError("");

    const payload = {
      pricing_basis: basis,
      hourly_rate: basis === "hourly" ? baseAmount : null,
      daily_rate: basis === "daily" ? baseAmount : null,
      overtime_rate: overtimeRate === "" ? 0 : overtimeRate,
      overtime_policy: editing.overtime_policy,
      included_hours: editing.included_hours,
      effective_from: effectiveFrom,
      effective_to: editing.effective_to,
      is_active: editing.is_active,
      charges: charges
        .filter((charge) => charge.charge_name.trim() && charge.amount !== "")
        .map((charge) => ({
          charge_name: charge.charge_name.trim(),
          charge_type: charge.charge_type,
          amount: charge.amount,
          unit: charge.unit,
          is_active: true,
          venue_resource_id: charge.venue_resource_id
            ? Number(charge.venue_resource_id)
            : null,
        })),
    };

    try {
      setSaving(true);

      if (
        editing.venue_rate_id === 0 ||
        effectiveFrom !== editing.effective_from
      ) {
        await VenueService.storeRate(editing.venue_id, payload);
      } else {
        await VenueService.updateRate(
          editing.venue_id,
          editing.venue_rate_id,
          payload,
        );
      }
      setEditing(null);
      await load();
      onSaved();
    } catch {
      setError(
        "This rate could not be changed. A rate already used by a booking needs a new effective date.",
      );
    } finally {
      setSaving(false);
    }
  };

  const venueFor = (venueId: number) =>
    venues.find((venue) => venue.venue_id === venueId);

  const baseLabel = (rate: DatedRate) =>
    rate.pricing_basis === "hourly"
      ? `${Number(rate.hourly_rate ?? 0).toFixed(2)} per hour`
      : `${Number(rate.daily_rate ?? 0).toFixed(2)} per day`;

  const closeEditor = () => {
    if (saving) return;
    setEditing(null);
  };

  const remove = async () => {
    if (!removing || deleting) return;
    setListError("");

    try {
      setDeleting(true);
      await VenueService.deleteRate(removing.venue_id, removing.venue_rate_id);
      setRemoving(null);
      await load();
      onSaved();
    } catch (error: unknown) {
      const response = (
        error as {
          response?: {
            data?: { message?: string; errors?: { venue_rate_id?: string[] } };
          };
        }
      ).response?.data;
      setListError(
        response?.errors?.venue_rate_id?.[0] ??
          response?.message ??
          "This rate could not be deleted.",
      );
      setRemoving(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        <div className="border-b border-[#E5E8EF] px-5 py-4">
          <h2 className="font-semibold text-[#112138]">Overtime rates</h2>
          <p className="mt-1 text-sm text-[#5B6678]">
            Monday to Friday, 8:00 AM to 5:00 PM is regular time. Saturday,
            Sunday, time before 8:00 AM, and time from 5:00 PM onward are
            overtime. No official price is preloaded.
          </p>
          {listError && (
            <p role="alert" className="mt-3 text-sm font-medium text-[#B91C1C]">
              {listError}
            </p>
          )}
        </div>

        {loading ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <Spinner />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead style={{ backgroundImage: GRADIENT }}>
                <tr className="text-xs font-bold uppercase tracking-wide text-white">
                  <th className="px-5 py-4">Venue</th>
                  <th className="px-5 py-4">Effective date</th>
                  <th className="px-5 py-4">Base rental</th>
                  <th className="px-5 py-4">Regular hours</th>
                  <th className="px-5 py-4">Overtime rate</th>
                  <th className="px-5 py-4">Other charges</th>
                  <th className="px-5 py-4">Status</th>
                  {canAct && <th className="px-5 py-4 text-center">Action</th>}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E5E8EF]">
                {venues
                  .filter(
                    (venue) =>
                      !rates.some((rate) => rate.venue_id === venue.venue_id),
                  )
                  .map((venue) => (
                    <tr
                      key={`missing-${venue.venue_id}`}
                      className="transition hover:bg-[#F5F8FF]"
                    >
                      <td className="px-5 py-4 font-semibold text-[#112138]">
                        {venue.venue}
                      </td>
                      <td className="px-5 py-4 text-[#8A97B8]" colSpan={6}>
                        Not yet configured
                      </td>
                      {canAct && (
                        <td className="px-5 py-4 text-center">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openNew(venue)}
                              className={`${ROW_BUTTON} border-[#F0DC8C] bg-[#FFF1C2] text-[#7A5600] hover:bg-[#FFE9A3]`}
                            >
                              <Plus size={13} />
                              Add rate
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}

                {rates.map((rate) => (
                  <tr
                    key={rate.venue_rate_id}
                    className="transition hover:bg-[#F5F8FF]"
                  >
                    <td className="px-5 py-4 font-semibold text-[#112138]">
                      {rate.venueName}
                    </td>
                    <td className="px-5 py-4 text-[#5B6678]">
                      {rate.effective_from}
                    </td>
                    <td className="px-5 py-4 text-[#5B6678]">
                      {baseLabel(rate)}
                    </td>
                    <td className="px-5 py-4 text-[#5B6678]">
                      Weekdays, 8:00 AM – 5:00 PM
                    </td>
                    <td className="px-5 py-4 text-[#5B6678]">
                      {`${Number(rate.overtime_rate ?? 0).toFixed(2)} per hour`}
                    </td>
                    <td className="px-5 py-4 text-[#5B6678]">
                      {rate.charges.length === 0
                        ? "None"
                        : (["facility", "equipment", "service"] as ChargeType[])
                            .map((type) => {
                              const count = rate.charges.filter(
                                (charge) => charge.charge_type === type,
                              ).length;
                              return count > 0
                                ? `${chargeLabel[type]}: ${count}`
                                : null;
                            })
                            .filter(Boolean)
                            .join("; ")}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                          rate.is_active
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEE2E2] text-[#B91C1C]"
                        }`}
                      >
                        {rate.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {canAct && (
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => open(rate)}
                              className={`${ROW_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={13} />
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setListError("");
                                setRemoving(rate);
                              }}
                              className={`${ROW_BUTTON} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                            >
                              <Trash2 size={13} />
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {removing && (
        <Modal
          isOpen
          onClose={() => {
            if (!deleting) setRemoving(null);
          }}
          showCloseButton
        >
          <div className="space-y-5">
            <div className="rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] p-6 text-white">
              <h2 className="text-xl font-bold">Delete overtime rate</h2>
              <p className="mt-1 text-sm text-white/80">
                {removing.venueName} · effective {removing.effective_from}
              </p>
            </div>
            <p className="text-sm text-[#5B6678]">
              This rate will be removed. A rate already used by a booking stays
              on that booking and cannot be deleted.
            </p>
            <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setRemoving(null)}
                disabled={deleting}
                className={BTN_SECONDARY}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void remove()}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete rate
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* EDIT RATE MODAL */}
      {editing && (
        <Modal isOpen onClose={closeEditor} showCloseButton>
          <div className="max-h-[85vh] space-y-6 overflow-y-auto pr-1">
            {/* Hero Header */}
            <div
              className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
              style={{ backgroundImage: HERO }}
            >
              <div className="relative flex items-center gap-4">
                <div className="rounded-2xl bg-white/15 p-3">
                  <Clock className="h-6 w-6 text-[#FFB800]" />
                </div>

                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                    FilSched
                  </p>
                  <h1 className="text-2xl font-bold">
                    Rates for {editing.venueName}
                  </h1>
                  <p className="mt-1 text-sm text-white/80">
                    Enter a confirmed amount only. A later effective date
                    creates a new rate when this one is already used by a
                    booking.
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            {/* Base rate */}
            <div className={CARD}>
              <SectionTitle
                icon={<Clock size={18} className="text-[#2E5A99]" />}
                title="Base and Overtime Rate"
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="basis" className={LABEL}>
                    Billing basis
                  </label>
                  <select
                    id="basis"
                    value={basis}
                    onChange={(event) =>
                      setBasis(event.target.value as "hourly" | "daily")
                    }
                    className={INPUT}
                  >
                    <option value="hourly">Hourly rental</option>
                    <option value="daily">Daily rental</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="base_amount" className={LABEL}>
                    Base facility rental
                  </label>
                  <input
                    id="base_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={baseAmount}
                    onChange={(event) => setBaseAmount(event.target.value)}
                    className={INPUT}
                  />
                </div>

                <div>
                  <label className={LABEL}>Regular hours</label>
                  <input
                    value="Weekdays, 8:00 AM – 5:00 PM"
                    readOnly
                    className={`${INPUT} bg-[#F5F8FF]`}
                  />
                </div>

                <div>
                  <label htmlFor="overtime_rate" className={LABEL}>
                    Overtime rate per hour
                  </label>
                  <input
                    id="overtime_rate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={overtimeRate}
                    onChange={(event) => setOvertimeRate(event.target.value)}
                    className={INPUT}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="effective_from" className={LABEL}>
                    Effective date
                  </label>
                  <input
                    id="effective_from"
                    type="date"
                    value={effectiveFrom}
                    onChange={(event) => setEffectiveFrom(event.target.value)}
                    className={INPUT}
                  />
                </div>
              </div>
            </div>

            {/* Charges */}
            {(["facility", "equipment", "service"] as ChargeType[]).map(
              (type) => (
                <div key={type} className={CARD}>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-[#112138]">
                      {chargeLabel[type]}
                    </h3>

                    <button
                      type="button"
                      onClick={() =>
                        setCharges((current) => [...current, emptyCharge(type)])
                      }
                      className={BTN_SECONDARY}
                    >
                      <Plus size={16} />
                      Add
                    </button>
                  </div>

                  {!charges.some((charge) => charge.charge_type === type) && (
                    <p className="text-sm text-[#5B6678]">
                      Nothing added yet.
                    </p>
                  )}

                  <div className="space-y-3">
                    {charges.map(
                      (charge, index) =>
                        charge.charge_type === type && (
                          <div
                            key={`${type}-${index}`}
                            className="space-y-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4"
                          >
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              <div>
                                <label className={LABEL}>Description</label>
                                <input
                                  value={charge.charge_name}
                                  onChange={(event) =>
                                    updateCharge(index, {
                                      charge_name: event.target.value,
                                    })
                                  }
                                  className={INPUT}
                                />
                              </div>

                              <div>
                                <label className={LABEL}>Amount</label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={charge.amount}
                                  onChange={(event) =>
                                    updateCharge(index, {
                                      amount: event.target.value,
                                    })
                                  }
                                  className={INPUT}
                                />
                              </div>

                              <div>
                                <label className={LABEL}>Unit</label>
                                <select
                                  value={charge.unit}
                                  onChange={(event) =>
                                    updateCharge(index, {
                                      unit: event.target.value as ChargeUnit,
                                    })
                                  }
                                  className={INPUT}
                                >
                                  <option value="per_hour">Per hour</option>
                                  <option value="per_overtime_hour">
                                    Per overtime hour
                                  </option>
                                  <option value="per_day">Per day</option>
                                  <option value="per_booking">Per booking</option>
                                </select>
                              </div>

                              <div>
                                <label className={LABEL}>Applies to</label>
                                <select
                                  value={charge.venue_resource_id}
                                  onChange={(event) =>
                                    updateCharge(index, {
                                      venue_resource_id: event.target.value,
                                    })
                                  }
                                  className={INPUT}
                                >
                                  <option value="">Every booking</option>
                                  {(
                                    venueFor(editing.venue_id)?.resources ?? []
                                  ).map((resource) => (
                                    <option
                                      key={resource.resource_id}
                                      value={resource.resource_id}
                                    >
                                      {resource.resource_name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() =>
                                  setCharges((current) =>
                                    current.filter((_, i) => i !== index),
                                  )
                                }
                                className={BTN_DANGER}
                              >
                                <Trash2 size={14} />
                                Remove
                              </button>
                            </div>
                          </div>
                        ),
                    )}
                  </div>
                </div>
              ),
            )}

            {/* Footer */}
            <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
              <button
                type="button"
                onClick={closeEditor}
                disabled={saving}
                className={BTN_SECONDARY}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void save()}
                disabled={baseAmount === "" || saving}
                className={BTN_PRIMARY}
              >
                {saving ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={17} />
                    Save
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

export default OvertimeRatesPanel;