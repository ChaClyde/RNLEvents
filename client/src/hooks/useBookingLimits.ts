import { useEffect, useState } from "react";
import AxiosInstance from "../services/AxiosInstance";
import {
  DEFAULT_BOOKING_LIMITS,
  type BookingLimits,
} from "../interfaces/EventBookingSchedule";

export function useBookingLimits(): BookingLimits {
  const [limits, setLimits] = useState<BookingLimits>(DEFAULT_BOOKING_LIMITS);

  useEffect(() => {
    let cancelled = false;

    AxiosInstance.get<{
      data: {
        min_lead_days: number;
        max_advance_days: number;
        blackout_dates?: { date: string; label: string }[];
      };
    }>("/booking-rules")
      .then((response) => {
        if (cancelled) return;
        const lead = Number(response.data.data.min_lead_days);
        const ahead = Number(response.data.data.max_advance_days);
        if (!Number.isInteger(lead) || !Number.isInteger(ahead)) return;
        const blackoutDates = (response.data.data.blackout_dates ?? [])
          .filter((item) => item.date && item.label)
          .map((item) => ({ date: item.date.slice(0, 10), label: item.label }));
        setLimits({ minLeadDays: lead, maxAdvanceDays: ahead, blackoutDates });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  return limits;
}
