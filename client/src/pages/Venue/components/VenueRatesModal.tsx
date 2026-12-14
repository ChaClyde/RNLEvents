import { useEffect, useState, type FC, type ReactNode } from "react";
import { Clock, Plus, Save, Trash2 } from "lucide-react";

import Modal from "../../../components/Modal";
import VenueService from "../../../services/VenueService";
import type { VenueColumns } from "../../../interfaces/VenueColumns";
import { Permission } from "../../../permissions";
import { usePermissions } from "../../../hooks/usePermissions";

interface VenueRateCharge {
  charge_name: string;
  charge_type: "facility" | "equipment" | "service";
  amount: string;
  unit: "per_booking" | "per_day" | "per_hour";
  is_active: boolean;
  venue_resource_id: string;
}

interface VenueRateRecord {
  venue_rate_id: number;
  pricing_basis: "hourly" | "daily";
  hourly_rate: string | null;
  daily_rate: string | null;
  overtime_rate: string | null;
  overtime_policy: string | null;
  included_hours: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  notes: string | null;
  charges?: Array<
    Omit<VenueRateCharge, "amount" | "venue_resource_id"> & {
      amount: string;
      venue_resource_id: number | null;
    }
  >;
}

interface VenueRatesModalProps {
  venue: VenueColumns;
  onClose: () => void;
}

const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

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

const emptyCharge = (): VenueRateCharge => ({
  charge_name: "",
  charge_type: "facility",
  amount: "",
  unit: "per_booking",
  is_active: true,
  venue_resource_id: "",
});

const VenueRatesModal = ({ venue, onClose }: VenueRatesModalProps) => {
  const { can } = usePermissions();
  const canEdit =
    can(Permission.VENUE_RATES_CREATE) || can(Permission.VENUE_RATES_EDIT);

  const [rates, setRates] = useState<VenueRateRecord[]>([]);
  const [error, setError] = useState("");
  const [basis, setBasis] = useState<"hourly" | "daily">("hourly");
  const [amount, setAmount] = useState("");
  const [overtimeRate, setOvertimeRate] = useState("");
  const [includedHours, setIncludedHours] = useState("");
  const [policy, setPolicy] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveTo, setEffectiveTo] = useState("");
  const [charges, setCharges] = useState<VenueRateCharge[]>([]);

  const loadRates = async () => {
    const response = await VenueService.loadRates(venue.venue_id);
    setRates(response.data.data ?? []);
  };

  useEffect(() => {
    loadRates().catch(() => setError("Unable to load rate history."));
  }, [venue.venue_id]);

  const updateCharge = (index: number, patch: Partial<VenueRateCharge>) => {
    setCharges((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  };

  const save = async () => {
    setError("");
    try {
      await VenueService.storeRate(venue.venue_id, {
        pricing_basis: basis,
        hourly_rate: basis === "hourly" ? amount : null,
        daily_rate: basis === "daily" ? amount : null,
        overtime_rate: overtimeRate || 0,
        overtime_policy: policy || null,
        included_hours: includedHours || null,
        effective_from: effectiveFrom,
        effective_to: effectiveTo || null,
        is_active: true,
        charges: charges
          .filter((charge) => charge.charge_name && charge.amount !== "")
          .map((charge) => ({
            ...charge,
            venue_resource_id: charge.venue_resource_id
              ? Number(charge.venue_resource_id)
              : null,
          })),
      });
      setAmount("");
      setCharges([]);
      await loadRates();
    } catch {
      setError("The rate could not be saved. Check the dates and amounts.");
    }
  };

  return (
    <Modal isOpen onClose={onClose} showCloseButton>
      <div className="max-h-[85vh] space-y-6 overflow-y-auto pr-1">
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <Clock className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>
              <h1 className="text-2xl font-bold">Rates for {venue.venue}</h1>
              <p className="mt-1 text-sm text-white/80">
                Add a dated rate when an official price is confirmed. Existing
                venue overtime fields are not used as the booking fee, and no
                official rate is preloaded.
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

        {/* Rate history */}
        <div className={CARD}>
          <SectionTitle
            icon={<Clock size={18} className="text-[#2E5A99]" />}
            title="Rate History"
          />

          {rates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C9D6EE] bg-[#F5F8FF] p-6 text-center text-sm text-[#5B6678]">
              No rate records yet.
            </div>
          ) : (
            <div className="space-y-3">
              {rates.map((rate) => (
                <div
                  key={rate.venue_rate_id}
                  className="rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#112138]">
                      {rate.pricing_basis === "hourly"
                        ? `Hourly ${rate.hourly_rate ?? "—"}`
                        : `Daily ${rate.daily_rate ?? "—"}`}
                      {" · "}
                      {rate.effective_from}
                      {rate.effective_to
                        ? ` to ${rate.effective_to}`
                        : " onward"}
                    </p>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        rate.is_active
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#EDF0F5] text-[#5B6678]"
                      }`}
                    >
                      {rate.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <p className="mt-1 text-[#5B6678]">
                    Overtime {rate.overtime_rate ?? "0.00"}
                    {rate.included_hours
                      ? ` after ${rate.included_hours} hours`
                      : ""}
                    {rate.overtime_policy ? ` · ${rate.overtime_policy}` : ""}
                  </p>

                  {(rate.charges ?? []).length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {rate.charges?.map((charge, index) => (
                        <li
                          key={`${rate.venue_rate_id}-${index}`}
                          className="rounded-lg bg-white px-3 py-1.5 text-[#112138]"
                        >
                          {charge.charge_name}: {charge.amount}{" "}
                          {charge.unit.replaceAll("_", " ")}
                        </li>
                      ))}
                    </ul>
                  )}

                  {canEdit && rate.is_active && (
                    <button
                      type="button"
                      className={`${BTN_DANGER} mt-3`}
                      onClick={() =>
                        VenueService.updateRate(
                          venue.venue_id,
                          rate.venue_rate_id,
                          {
                            ...rate,
                            is_active: false,
                            charges: rate.charges ?? [],
                          },
                        )
                          .then(loadRates)
                          .catch(() =>
                            setError("The rate could not be deactivated."),
                          )
                      }
                    >
                      Deactivate
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* New rate */}
        {canEdit && (
          <div className={CARD}>
            <SectionTitle
              icon={<Plus size={18} className="text-[#2E5A99]" />}
              title="Add a New Rate"
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL}>Billing basis</label>
                <select
                  value={basis}
                  onChange={(event) =>
                    setBasis(event.target.value as "hourly" | "daily")
                  }
                  className={INPUT}
                >
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                </select>
              </div>

              <div>
                <label className={LABEL}>Rate amount</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>Overtime rate per hour</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={overtimeRate}
                  onChange={(event) => setOvertimeRate(event.target.value)}
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>Included hours before overtime</label>
                <input
                  value={includedHours}
                  onChange={(event) => setIncludedHours(event.target.value)}
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>Effective from</label>
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(event) => setEffectiveFrom(event.target.value)}
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>Effective to</label>
                <input
                  type="date"
                  value={effectiveTo}
                  onChange={(event) => setEffectiveTo(event.target.value)}
                  className={INPUT}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={LABEL}>Overtime policy</label>
                <textarea
                  value={policy}
                  onChange={(event) => setPolicy(event.target.value)}
                  rows={3}
                  className={INPUT}
                />
              </div>
            </div>

            {/* Charges */}
            <div className="mt-5 border-t border-[#E5E8EF] pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#112138]">
                  Additional charges
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setCharges((current) => [...current, emptyCharge()])
                  }
                  className={BTN_SECONDARY}
                >
                  <Plus size={16} />
                  Add charge
                </button>
              </div>

              <div className="space-y-3">
                {charges.map((charge, index) => (
                  <div
                    key={index}
                    className="space-y-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className={LABEL}>Charge name</label>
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
                            updateCharge(index, { amount: event.target.value })
                          }
                          className={INPUT}
                        />
                      </div>

                      <div>
                        <label className={LABEL}>Type</label>
                        <select
                          value={charge.charge_type}
                          onChange={(event) =>
                            updateCharge(index, {
                              charge_type: event.target
                                .value as VenueRateCharge["charge_type"],
                            })
                          }
                          className={INPUT}
                        >
                          <option value="facility">Additional facility</option>
                          <option value="equipment">Equipment</option>
                          <option value="service">Additional service</option>
                        </select>
                      </div>

                      <div>
                        <label className={LABEL}>Unit</label>
                        <select
                          value={charge.unit}
                          onChange={(event) =>
                            updateCharge(index, {
                              unit: event.target
                                .value as VenueRateCharge["unit"],
                            })
                          }
                          className={INPUT}
                        >
                          <option value="per_booking">Per booking</option>
                          <option value="per_day">Per day</option>
                          <option value="per_hour">Per hour</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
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
                          <option value="">All bookings</option>
                          {(venue.resources ?? []).map((resource) => (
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
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>
            Close
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={save}
              disabled={!effectiveFrom || !amount}
              className={BTN_PRIMARY}
            >
              <Save size={17} />
              Save rate
            </button>
          )}
        </div>
      </div>
    </Modal>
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

export default VenueRatesModal;