import { forwardRef, useImperativeHandle, useState } from "react";
import { FiDollarSign, FiList } from "react-icons/fi";
import type { VehicleBooking } from "../../../interfaces/VehicleBookingColumns";
import {
  computedExpenseRows,
  describeChargeLine,
  getVehicleBookingErrorMessage,
  vehicleChargeEstimate,
  vehicleRateSheet,
} from "../../../interfaces/VehicleBookingHelpers";
import VehicleBookingService from "../../../services/VehicleBookingService";

type ChargeLine = NonNullable<VehicleBooking["charge_lines"]>[number];

export type VehicleChargePanelHandle = {
  confirm: () => Promise<boolean>;
};

function startingLines(booking: VehicleBooking): ChargeLine[] {
  const stored = booking.charge_lines ?? [];
  const estimate =
    booking.charge_area === "custom"
      ? []
      : (vehicleChargeEstimate(
          booking.destination,
          booking.travel_date.slice(0, 10),
          booking.expected_return_date.slice(0, 10),
          booking.passenger_count,
          booking.departure_time?.slice(0, 5),
          booking.expected_return_time?.slice(0, 5),
          booking.vehicle?.vehicle_name,
        ) ?? []);
  const ids = new Set(stored.map((line) => line.id));

  return [
    ...stored,
    ...estimate.filter(
      (line) =>
        (line.id === "vehicle_charge" || line.id === "overnight") && !ids.has(line.id),
    ),
  ];
}

const sectionClass =
  "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900";

const sectionTitleClass =
  "mb-4 flex items-center gap-2 font-bold text-[#003B5C] dark:text-white";

const inputClass =
  "rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-sm text-gray-800 outline-none focus:border-[#0095D9] disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-white";

const VehicleChargePanel = forwardRef<
  VehicleChargePanelHandle,
  {
    booking: VehicleBooking;
    onSaved: (booking: VehicleBooking) => void;
    onDirtyChange?: (dirty: boolean) => void;
  }
>(function VehicleChargePanel({ booking, onSaved, onDirtyChange }, ref) {
  const [lines, setLines] = useState<ChargeLine[]>(() => startingLines(booking));
  const [error, setError] = useState<string | null>(null);
  const rates = vehicleRateSheet();
  const summary = computedExpenseRows(booking.destination, lines);
  const total = lines.reduce(
    (sum, line) => sum + Number(line.quantity) * Number(line.unit_amount),
    0,
  );
  const confirmed =
    booking.calculation_confirmed_at != null &&
    booking.calculation_confirmed_stage === booking.approval_stage;

  const updateLines = (next: ChargeLine[]) => {
    setLines(next);
    onDirtyChange?.(true);
  };

  const addLine = () => {
    updateLines([
      ...lines,
      {
        id: `extra-${Date.now()}`,
        label: "Additional charge",
        quantity: 1,
        unit_amount: 0,
        removable: true,
      },
    ]);
  };

  useImperativeHandle(ref, () => ({
    confirm: async () => {
      if (lines.length === 0) {
        setError("Add the vehicle charge before confirming.");
        return false;
      }
      setError(null);
      try {
        const response = await VehicleBookingService.updateCharges(
          booking.vehicle_booking_id,
          { confirm: true, lines },
        );
        onDirtyChange?.(false);
        onSaved(response.data);
        return true;
      } catch (caught) {
        setError(getVehicleBookingErrorMessage(caught));
        return false;
      }
    },
  }));

  return (
    <>
      <section className={sectionClass}>
        <h3 className={sectionTitleClass}>
          <FiList className="text-[#0095D9]" size={20} />
          Computed from this booking
        </h3>
        <div className="space-y-3">
          {summary.map((part) => (
            <div key={part.title}>
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                {part.title}
              </p>
              {part.rows.map((row) => (
                <p key={row} className="text-xs text-gray-500 dark:text-gray-400">
                  {row}
                </p>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className={sectionClass}>
        <h3 className={sectionTitleClass}>
          <FiDollarSign className="text-[#0095D9]" size={20} />
          Charge
        </h3>

        {lines.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {booking.charge_area === "custom"
              ? "This destination has no preset fare. Add the charge before confirming."
              : "No charge is recorded on this booking."}
          </p>
        ) : (
          <div className="space-y-3">
            {lines.map((line, index) => (
              <div
                key={`${line.id}-${index}`}
                className="rounded-xl border border-gray-100 p-3 text-sm dark:border-gray-800"
              >
                {line.removable ? (
                  <input
                    value={line.label}
                    aria-label="Charge name"
                    onChange={(event) =>
                      updateLines(
                        lines.map((row, rowIndex) =>
                          rowIndex === index ? { ...row, label: event.target.value } : row,
                        ),
                      )
                    }
                    className={`${inputClass} w-full`}
                  />
                ) : (
                  <p className="font-semibold text-gray-800 dark:text-gray-100">
                    {line.label}
                  </p>
                )}

                <div className="mt-1 space-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {describeChargeLine(line).map((row) => (
                    <p key={row}>{row}</p>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={line.quantity}
                    aria-label={`Quantity for ${line.label}`}
                    onChange={(event) =>
                      updateLines(
                        lines.map((row, rowIndex) =>
                          rowIndex === index
                            ? { ...row, quantity: Number(event.target.value) }
                            : row,
                        ),
                      )
                    }
                    className={`${inputClass} w-20`}
                  />
                  <span className="text-gray-400">×</span>
                  <input
                    type="number"
                    min={0}
                    value={line.unit_amount}
                    aria-label={`Price for ${line.label}`}
                    onChange={(event) =>
                      updateLines(
                        lines.map((row, rowIndex) =>
                          rowIndex === index
                            ? { ...row, unit_amount: Number(event.target.value) }
                            : row,
                        ),
                      )
                    }
                    className={`${inputClass} w-28`}
                  />
                  <span className="font-semibold text-gray-800 dark:text-gray-100">
                    = ₱{(Number(line.quantity) * Number(line.unit_amount)).toFixed(2)}
                  </span>
                  {line.removable && (
                    <button
                      type="button"
                      className="ml-auto text-xs font-semibold text-red-600 hover:underline"
                      onClick={() =>
                        updateLines(lines.filter((_, rowIndex) => rowIndex !== index))
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="mt-3 rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          onClick={addLine}
        >
          Add additional fee
        </button>

        <div className="mt-4 flex items-center justify-between rounded-xl bg-sky-50 px-4 py-3 dark:bg-sky-900/10">
          <span className="text-sm font-semibold text-[#003B5C] dark:text-sky-300">
            Overall total
            {confirmed && (
              <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                Calculation confirmed
              </span>
            )}
          </span>
          <span className="text-lg font-bold text-[#003B5C] dark:text-white">
            ₱{total.toFixed(2)}
          </span>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>

      <section className={sectionClass}>
        <h3 className="mb-1 font-bold text-[#003B5C] dark:text-white">Rate sheet</h3>
        <p className="text-xs text-gray-400">Effective October 1, 2025</p>
        <p className="mb-3 mt-2 text-xs text-gray-500 dark:text-gray-400">
          Within Roxas the vehicle is charged per person. Outside Roxas the charge is
          ₱7,000.00 for every seat on a Hi-Ace or a Commuter. Overnight adds ₱1,000.00
          for each night.
        </p>
        <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-[#003B5C] dark:bg-gray-800/50 dark:text-gray-300">
              <tr>
                <th className="px-3 py-2 font-semibold">Destination</th>
                <th className="px-3 py-2 font-semibold">Vehicle charge</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((rate) => (
                <tr
                  key={rate.name}
                  className={`border-t border-gray-100 dark:border-gray-800 ${
                    rate.name === booking.destination
                      ? "bg-sky-50 font-semibold text-[#003B5C] dark:bg-sky-900/20 dark:text-sky-200"
                      : "text-gray-700 dark:text-gray-200"
                  }`}
                >
                  <td className="px-3 py-1.5">
                    <span className="block text-[10px] font-normal uppercase text-gray-400">
                      {rate.group}
                    </span>
                    {rate.name}
                  </td>
                  <td className="px-3 py-1.5">{rate.charge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
});

export default VehicleChargePanel;
