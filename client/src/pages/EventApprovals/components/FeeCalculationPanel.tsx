import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { FiFileText } from "react-icons/fi";
import type { EventBooking } from "../../../interfaces/EventBookingFlow";
import {
  describeFeeLine,
  formatPeso,
  RENTAL_FEE_EXPLAINER,
} from "../../../interfaces/EventBookingHelpers";
import EventBookingService from "../../../services/EventBookingService";
import { apiErrorMessage } from "../../../services/EventApprovalService";

type DraftLine = {
  event_booking_fee_line_id: number;
  label: string;
  line_type: string;
  schedule_date?: string | null;
  unit: string;
  quantity: string;
  unit_amount: string;
};

type RateItem = {
  name: string;
  rate: string;
  unit: string;
  details: string | null;
};

export type FeeCalculationPanelHandle = {
  confirm: () => Promise<boolean>;
};

function clockMinutes(value?: string | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatHours(hours: number): string {
  return (Math.round(hours * 100) / 100).toFixed(2);
}

function isWeekend(date: string): boolean {
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  const day = parsed.getDay();
  return day === 0 || day === 6;
}

type TimeSpan = {
  date: string;
  start: string;
  end: string;
  startLabel?: string | null;
  endLabel?: string | null;
};

function spanFor(line: DraftLine, booking: EventBooking): TimeSpan | null {
  const schedules = booking.schedules ?? [];
  const match = line.schedule_date
    ? schedules.find(
        (row) => row.schedule_date.slice(0, 10) === line.schedule_date?.slice(0, 10),
      )
    : schedules[0];

  if (match?.time_start && match.time_end) {
    return {
      date: match.schedule_date,
      start: match.time_start,
      end: match.time_end,
      startLabel: match.time_start_label,
      endLabel: match.time_end_label,
    };
  }

  if (booking.time_start && booking.time_end) {
    return {
      date: line.schedule_date ?? booking.date_start,
      start: booking.time_start,
      end: booking.time_end,
      startLabel: booking.time_start_label,
      endLabel: booking.time_end_label,
    };
  }

  return null;
}

function splitHours(span: TimeSpan): { regular: number; overtime: number; total: number } | null {
  const from = clockMinutes(span.start);
  const to = clockMinutes(span.end);
  if (from == null || to == null || to <= from) return null;

  const total = (to - from) / 60;
  if (isWeekend(span.date)) {
    return { regular: 0, overtime: total, total };
  }

  const inside = Math.max(0, Math.min(to, 17 * 60) - Math.max(from, 8 * 60)) / 60;
  return { regular: inside, overtime: total - inside, total };
}

function hoursFromSchedule(line: DraftLine, booking: EventBooking): string | null {
  if (line.unit !== "hour") return null;

  const span = spanFor(line, booking);
  if (!span) return null;
  const split = splitHours(span);
  if (!split) return null;

  if (line.line_type === "overtime") return formatHours(split.overtime);
  if (line.line_type === "venue") return formatHours(split.regular);

  const stored = Number(line.quantity);
  if (split.total > 0 && Number.isFinite(stored) && stored > split.total + 0.001) {
    const count = Math.round(stored / split.total);
    if (count > 1 && Math.abs(count * split.total - stored) < 0.05) {
      return formatHours(split.total * count);
    }
  }

  return formatHours(split.total);
}

function draftsFrom(booking: EventBooking): DraftLine[] {
  return (booking.fee_snapshot?.lines ?? []).map((line) => {
    const draft: DraftLine = {
      event_booking_fee_line_id: line.event_booking_fee_line_id ?? 0,
      label: line.label,
      line_type: line.line_type,
      schedule_date: line.schedule_date,
      unit: line.unit,
      quantity: String(line.quantity),
      unit_amount: String(line.unit_amount),
    };
    draft.quantity = hoursFromSchedule(draft, booking) ?? draft.quantity;
    return draft;
  });
}

function timeCaption(line: DraftLine, booking: EventBooking): string | null {
  const span = spanFor(line, booking);
  if (!span) return null;
  const start = span.startLabel || span.start.slice(0, 5);
  const end = span.endLabel || span.end.slice(0, 5);
  return `${start} – ${end}`;
}

const sectionClass =
  "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900";

const inputClass =
  "rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-sm text-gray-800 outline-none focus:border-[#0095D9] dark:border-gray-700 dark:bg-gray-800 dark:text-white";

const FeeCalculationPanel = forwardRef<
  FeeCalculationPanelHandle,
  {
    booking: EventBooking;
    canEdit: boolean;
    onSaved: (booking: EventBooking) => void;
    onDirtyChange?: (dirty: boolean) => void;
  }
>(function FeeCalculationPanel({ booking, canEdit, onSaved, onDirtyChange }, ref) {
  const [lines, setLines] = useState<DraftLine[]>(() => draftsFrom(booking));
  const [rates, setRates] = useState<RateItem[]>([]);
  const [rateNote, setRateNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void EventBookingService.facilityRates()
      .then((response) => {
        setRates(response.data.data.items);
        setRateNote(response.data.data.evening_note);
      })
      .catch(() => setRateNote(""));
  }, []);

  const total = lines.reduce((sum, line) => {
    const amount = Number(line.quantity) * Number(line.unit_amount);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);

  const updateLines = (next: DraftLine[]) => {
    setLines(next);
    onDirtyChange?.(true);
  };

  useImperativeHandle(ref, () => ({
    confirm: async () => {
      if (!booking.fee_snapshot) {
        setError("No fee breakdown is recorded on this booking.");
        return false;
      }
      setError(null);
      try {
        const response = await EventBookingService.updateFeeCalculation(
          booking.event_booking_id,
          {
            confirm: true,
            lines: lines.map((line) => ({
              event_booking_fee_line_id: line.event_booking_fee_line_id,
              quantity: Number(line.quantity),
              unit_amount: Number(line.unit_amount),
            })),
          },
        );
        onDirtyChange?.(false);
        onSaved(response.data.data as EventBooking);
        return true;
      } catch (caught) {
        setError(apiErrorMessage(caught));
        return false;
      }
    },
  }));

  return (
    <>
      <section className={sectionClass}>
        <h3 className="mb-4 flex items-center gap-2 font-bold text-[#003B5C] dark:text-white">
          <FiFileText className="text-[#0095D9]" size={20} />
          Venue calculation
        </h3>

        {!booking.fee_snapshot && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            No fee breakdown is recorded on this booking.
          </p>
        )}

        {booking.fee_snapshot && lines.length === 0 && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {booking.fee_snapshot.calculation_note ??
              "No applicable venue rate was configured when this booking was submitted."}
          </p>
        )}

        {lines.length > 0 && (
          <p className="mb-3 text-sm leading-5 text-gray-600 dark:text-gray-300">
            {RENTAL_FEE_EXPLAINER}
          </p>
        )}

        {lines.length > 0 && !canEdit && (
          <ul className="space-y-1.5 text-sm text-gray-800 dark:text-gray-100">
            {lines.map((line, index) => (
              <li key={`${line.event_booking_fee_line_id}-${index}`}>
                {describeFeeLine({
                  ...line,
                  line_amount: (
                    Number(line.quantity) * Number(line.unit_amount)
                  ).toFixed(2),
                })}
              </li>
            ))}
          </ul>
        )}

        {lines.length > 0 && canEdit && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="py-2 font-medium">Charge</th>
                  <th className="py-2 font-medium">Hours</th>
                  <th className="py-2 font-medium">Rate</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => {
                  const hours = Number(line.quantity);
                  const amount = hours * Number(line.unit_amount);
                  const caption = timeCaption(line, booking);
                  return (
                    <tr
                      key={line.event_booking_fee_line_id}
                      className="border-t border-gray-100 dark:border-gray-800"
                    >
                      <td className="py-3 pr-2 font-medium text-gray-800 dark:text-gray-100">
                        {line.line_type === "venue"
                          ? "Rental"
                          : line.line_type === "overtime"
                            ? "Overtime"
                            : line.label}
                        <div className="text-xs font-normal text-gray-500">
                          {describeFeeLine({
                            ...line,
                            line_amount: Number.isFinite(amount) ? amount.toFixed(2) : "0",
                          })}
                        </div>
                        {line.unit === "hour" && caption && (
                          <div className="text-xs font-normal text-gray-400">{caption}</div>
                        )}
                      </td>
                      <td className="py-3 pr-2">
                        {canEdit && line.unit === "hour" ? (
                          <input
                            type="number"
                            min="0"
                            step="0.25"
                            value={line.quantity}
                            aria-label={`Hours for ${line.label}`}
                            onChange={(event) =>
                              updateLines(
                                lines.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, quantity: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={`${inputClass} w-24`}
                          />
                        ) : (
                          <span className="text-gray-800 dark:text-gray-100">
                            {Number.isFinite(hours) ? formatHours(hours) : line.quantity}
                          </span>
                        )}
                        {line.unit !== "hour" && (
                          <div className="mt-1 text-xs text-gray-400">per {line.unit}</div>
                        )}
                      </td>
                      <td className="py-3 pr-2">
                        {canEdit ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unit_amount}
                            aria-label={`Rate for ${line.label}`}
                            onChange={(event) =>
                              updateLines(
                                lines.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, unit_amount: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={`${inputClass} w-28`}
                          />
                        ) : (
                          <span className="text-gray-800 dark:text-gray-100">
                            {line.unit_amount}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right font-semibold text-gray-800 dark:text-gray-100">
                        {Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between rounded-xl bg-sky-50 px-4 py-3 dark:bg-sky-900/10">
          <span className="text-sm font-semibold text-[#003B5C] dark:text-sky-300">
            Grand total
            {booking.fee_snapshot?.calculation_confirmed_at && (
              <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                Calculation confirmed
              </span>
            )}
          </span>
          <span className="text-lg font-bold text-[#003B5C] dark:text-white">
            {lines.length > 0 ? formatPeso(total) : formatPeso(booking.fee_snapshot?.total_amount)}
          </span>
        </div>

        {booking.fee_snapshot?.calculation_note && (
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            {booking.fee_snapshot.calculation_note}
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>

      {rates.length > 0 && (
        <section className={sectionClass}>
          <h3 className="mb-3 font-bold text-[#003B5C] dark:text-white">
            School facility rates
          </h3>
          <p className="mb-2 text-xs text-gray-400">Effective June 2017</p>
          <ul className="space-y-1.5 text-sm text-gray-700 dark:text-gray-200">
            {rates.map((item) => (
              <li key={item.name}>
                <span className="font-semibold">{item.name}</span> — {item.rate} {item.unit}
                {item.details ? `. ${item.details}` : ""}
              </li>
            ))}
          </ul>
          {rateNote && <p className="mt-3 text-xs text-gray-400">{rateNote}</p>}
        </section>
      )}
    </>
  );
});

export default FeeCalculationPanel;
