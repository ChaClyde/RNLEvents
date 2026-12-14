import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiRefreshCw,
} from "react-icons/fi";
import CalendarService, {
  type CalendarDriverOption,
  type CalendarItem,
  type CalendarVehicleOption,
  type CalendarVenueOption,
} from "../../services/CalendarService";
import { formatDate, formatTime, parseApiError } from "../../interfaces/EventBookingHelpers";

type CalendarView = "month" | "week" | "day";
type FilterTab = "venue" | "vehicle" | "driver";

const toDateKey = (value: Date) => value.toLocaleDateString("en-CA");

const startOfWeek = (value: Date) => {
  const date = new Date(value);
  const day = date.getDay();
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (value: Date, amount: number) => {
  const date = new Date(value);
  date.setDate(date.getDate() + amount);
  return date;
};

// Same status colors as the dashboard: pending = mustard, approved = green,
// everything else (rejected, cancelled) = red
const clockTime = (value: string) => {
  const match = value.match(/T(\d{2}:\d{2})/);
  return match ? formatTime(match[1]) : "";
};

const scheduleTime = (item: CalendarItem) => {
  if (item.unavailability_reason) return "";
  if (
    item.type !== "event" &&
    item.type !== "event_booking" &&
    item.type !== "vehicle_booking"
  ) {
    return "";
  }

  const startTime = clockTime(item.start);
  const endTime = clockTime(item.end);
  if (!startTime || !endTime) return "";

  const startDate = item.start.slice(0, 10);
  const endDate = item.end.slice(0, 10);
  if (startDate === endDate) return `${startTime} – ${endTime}`;

  return `${formatDate(startDate)}, ${startTime} – ${formatDate(endDate)}, ${endTime}`;
};

const itemColor = (item: CalendarItem) => {
  if (item.status === "pending") {
    return "bg-[#FFF1C2] text-[#7A5600] border-[#FFB800]/50";
  }
  if (item.status === "approved" || item.status === "scheduled") {
    return "bg-success-soft text-success border-success/20";
  }
  return "bg-danger-soft text-danger border-danger/20";
};

// Figma "LIGHT MODE" palette
// White card with the stronger bottom shadow used in the Figma frames
const cardClass =
  "rounded-2xl bg-white shadow-[0_4px_8px_rgba(17,33,56,0.28)] ring-1 ring-[#E5E8EF]";

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: "venue", label: "Venue" },
  { id: "vehicle", label: "Vehicle" },
  { id: "driver", label: "Drivers" },
];

const ScheduleCalendarPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [cursor, setCursor] = useState(() => new Date());
  const [view, setView] = useState<CalendarView>("month");
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [venues, setVenues] = useState<CalendarVenueOption[]>([]);
  const [vehicles, setVehicles] = useState<CalendarVehicleOption[]>([]);
  const [drivers, setDrivers] = useState<CalendarDriverOption[]>([]);
  const [filterTab, setFilterTab] = useState<FilterTab>("venue");
  const [venueId, setVenueId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [selectedDate, setSelectedDate] = useState(toDateKey(new Date()));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [googleConfigured, setGoogleConfigured] = useState(true);
  const [googleMessage, setGoogleMessage] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const [detailsMaxHeight, setDetailsMaxHeight] = useState<number | null>(null);

  const todayKey = toDateKey(new Date());

  useEffect(() => {
    const node = calendarRef.current;
    if (!node) return;

    const update = () => {
      setDetailsMaxHeight(node.getBoundingClientRect().height);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const range = useMemo(() => {
    if (view === "day") {
      return { from: toDateKey(cursor), to: toDateKey(cursor) };
    }
    if (view === "week") {
      const start = startOfWeek(cursor);
      return { from: toDateKey(start), to: toDateKey(addDays(start, 6)) };
    }
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    return { from: toDateKey(start), to: toDateKey(end) };
  }, [cursor, view]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await CalendarService.load(range);
      setItems(Array.isArray(response.data.data) ? response.data.data : []);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [range]);

  const loadGoogle = useCallback(async () => {
    try {
      const response = await CalendarService.googleStatus();
      setGoogleConfigured(response.data.configured);
      setGoogleEmail(response.data.connected ? response.data.email : null);
    } catch {
      setGoogleEmail(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadGoogle();
  }, [loadGoogle]);

  useEffect(() => {
    const status = searchParams.get("google");
    if (!status) return;
    setGoogleMessage(
      searchParams.get("message") ??
        (status === "connected"
          ? "Gmail connected."
          : "Google sign-in did not finish."),
    );
    loadGoogle();
    setSearchParams({}, { replace: true });
  }, [loadGoogle, searchParams, setSearchParams]);

  const connectGoogle = async () => {
    try {
      setGoogleBusy(true);
      setGoogleMessage("");
      const response = await CalendarService.googleConnect();
      window.location.assign(response.data.url);
    } catch (err) {
      setGoogleMessage(parseApiError(err).message);
      setGoogleBusy(false);
    }
  };

  const syncGoogle = async () => {
    try {
      setGoogleBusy(true);
      setGoogleMessage("");
      const response = await CalendarService.googleSync();
      setGoogleMessage(response.data.message);
      await loadGoogle();
    } catch (err) {
      setGoogleMessage(parseApiError(err).message);
    } finally {
      setGoogleBusy(false);
    }
  };

  const disconnectGoogle = async () => {
    try {
      setGoogleBusy(true);
      setGoogleMessage("");
      const response = await CalendarService.googleDisconnect();
      setGoogleEmail(null);
      setGoogleMessage(response.data.message);
    } catch (err) {
      setGoogleMessage(parseApiError(err).message);
    } finally {
      setGoogleBusy(false);
    }
  };

  useEffect(() => {
    let active = true;

    CalendarService.options()
      .then((response) => {
        if (!active) return;
        setVenues(
          Array.isArray(response.data.venues) ? response.data.venues : [],
        );
        setVehicles(
          Array.isArray(response.data.vehicles) ? response.data.vehicles : [],
        );
        setDrivers(
          Array.isArray(response.data.drivers) ? response.data.drivers : [],
        );
      })
      .catch(() => {
        if (!active) return;
        setVenues([]);
        setVehicles([]);
        setDrivers([]);
      });

    return () => {
      active = false;
    };
  }, []);

  const days = useMemo(() => {
    if (view === "day") return [new Date(cursor)];
    if (view === "week") {
      const start = startOfWeek(cursor);
      return Array.from({ length: 7 }, (_, index) => addDays(start, index));
    }
    const start = startOfWeek(
      new Date(cursor.getFullYear(), cursor.getMonth(), 1),
    );
    return Array.from({ length: 42 }, (_, index) => addDays(start, index));
  }, [cursor, view]);

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (filterTab === "venue") {
        if (item.type !== "event" && item.type !== "event_booking") return false;
        return !venueId || String(item.venue_id ?? "") === venueId;
      }
      if (filterTab === "vehicle") {
        if (item.type !== "vehicle_booking" && item.vehicle_id == null) {
          return false;
        }
        return !vehicleId || String(item.vehicle_id ?? "") === vehicleId;
      }
      if (item.type !== "driver" && item.driver_id == null) return false;
      return !driverId || String(item.driver_id ?? "") === driverId;
    });
  }, [driverId, filterTab, items, vehicleId, venueId]);

  const itemsByDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    visibleItems.forEach((item) => {
      const start = item.start.slice(0, 10);
      const end = item.end.slice(0, 10);
      let cursorDate = new Date(`${start}T00:00:00`);
      const last = new Date(`${end}T00:00:00`);
      while (cursorDate <= last) {
        const key = toDateKey(cursorDate);
        map.set(key, [...(map.get(key) ?? []), item]);
        cursorDate = addDays(cursorDate, 1);
      }
    });
    return map;
  }, [visibleItems]);

  const selectedItems = itemsByDay.get(selectedDate) ?? [];
  const hasConflictDay = (key: string) =>
    (itemsByDay.get(key) ?? []).length > 1;

  const shift = (amount: number) => {
    const next = new Date(cursor);
    if (view === "day") next.setDate(next.getDate() + amount);
    else if (view === "week") next.setDate(next.getDate() + amount * 7);
    else next.setMonth(next.getMonth() + amount);
    setCursor(next);
  };

  const goToday = () => {
    const now = new Date();
    setCursor(now);
    setSelectedDate(toDateKey(now));
  };

  const selectedLabel = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
    "en-PH",
    { weekday: "long", month: "long", day: "numeric", year: "numeric" },
  );

  // Which filter tabs currently have a value picked (shows a small yellow dot)
  const tabHasValue: Record<FilterTab, boolean> = {
    venue: venueId !== "",
    vehicle: vehicleId !== "",
    driver: driverId !== "",
  };
  const anyFilter = venueId || vehicleId || driverId;

  return (
    <div className="space-y-6">
      {/* HEADER BANNER */}
      <header
        className="flex flex-col gap-4 rounded-3xl px-6 py-5 text-white shadow-[0_4px_8px_rgba(17,33,56,0.35)] lg:flex-row lg:items-start lg:justify-between"
        style={{
          backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-sm font-extrabold uppercase tracking-wide text-[#FBDB1B]">
            FilSched
          </p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight">
            Schedule Calendar
          </h1>
          <p className="mt-1 text-sm text-white/90">
            Event, venue, vehicle, and driver schedules you are authorized to
            see.
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 lg:items-end">
          <button
            type="button"
            onClick={load}
            className="flex items-center gap-2 rounded-md px-1 text-sm font-semibold text-white transition hover:text-[#FBDB1B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
          >
            <FiRefreshCw size={18} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          {/* Month / Week / Day */}
          <div className="flex rounded-xl bg-white/20 p-1">
            {(["month", "week", "day"] as CalendarView[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setView(option)}
                className={`rounded-lg px-5 py-1.5 text-sm font-bold transition-colors ${
                  view === option
                    ? "bg-white text-[#112138] shadow-sm"
                    : "text-white hover:bg-white/15"
                }`}
              >
                {option[0].toUpperCase() + option.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* MONTH NAVIGATION */}
      <div
        className={`${cardClass} flex items-center justify-between gap-3 px-4 py-3`}
      >
        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label="Previous"
          className="flex h-9 w-9 items-center justify-center rounded-md bg-[#D9D9D9] text-[#6B7280] transition-colors hover:bg-[#C8C8C8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
        >
          <FiChevronLeft size={18} />
        </button>

        <div className="flex items-center gap-3">
          <p className="text-xl font-bold text-[#2E5A99]">
            {cursor.toLocaleDateString("en-PH", {
              month: "long",
              year: "numeric",
              ...(view !== "month" ? { day: "numeric" } : {}),
            })}
          </p>

          <button
            type="button"
            onClick={goToday}
            className="rounded-md border border-[#F2DF6B] bg-[#FBF5B0] px-4 py-1 text-xs font-bold text-[#5B4B00] transition-colors hover:bg-[#F7EC8C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
          >
            Today
          </button>
        </div>

        <button
          type="button"
          onClick={() => shift(1)}
          aria-label="Next"
          className="flex h-9 w-9 items-center justify-center rounded-md bg-[#D9D9D9] text-[#6B7280] transition-colors hover:bg-[#C8C8C8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
        >
          <FiChevronRight size={18} />
        </button>
      </div>

      {/* FILTERS: tab switcher + one dropdown at a time */}
      <div className={`${cardClass} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Filter by"
            className="inline-flex rounded-md bg-[#D9D9D9] p-0.5"
          >
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filterTab === tab.id}
                onClick={() => {
                  setFilterTab(tab.id);
                  setVenueId("");
                  setVehicleId("");
                  setDriverId("");
                }}
                className={`relative rounded px-4 py-1 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] ${
                  filterTab === tab.id
                    ? "bg-[#2E5A99] text-white shadow-sm"
                    : "text-[#7A8595] hover:text-[#2E5A99]"
                }`}
              >
                {tab.label}
                {tabHasValue[tab.id] && (
                  <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[#FBDB1B]" />
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {anyFilter && (
              <button
                type="button"
                onClick={() => {
                  setVenueId("");
                  setVehicleId("");
                  setDriverId("");
                }}
                className="text-xs font-semibold text-[#2E5A99] transition-colors hover:text-[#112138]"
              >
                Clear filters
              </button>
            )}
            <div className="flex flex-col items-end gap-1">
              {googleEmail ? (
                <>
                  <button
                    type="button"
                    onClick={syncGoogle}
                    disabled={googleBusy}
                    className="rounded-md bg-[#FFB800] px-3 py-1.5 text-xs font-bold text-[#112138] transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Sync to {googleEmail}
                  </button>
                  <button
                    type="button"
                    onClick={disconnectGoogle}
                    disabled={googleBusy}
                    className="text-xs font-semibold text-[#2E5A99] hover:text-[#112138] disabled:opacity-50"
                  >
                    Disconnect Gmail
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={connectGoogle}
                  disabled={googleBusy}
                  title={
                    googleConfigured
                      ? "Sign in with Gmail and send this schedule to that Google Calendar."
                      : "Google sign-in is not set up on this server yet."
                  }
                  className="rounded-md bg-[#FFB800] px-3 py-1.5 text-xs font-bold text-[#112138] transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Connect Gmail
                </button>
              )}
              {googleMessage && (
                <p className="max-w-xs text-right text-xs text-[#5B6678]">
                  {googleMessage}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="relative">
          {filterTab === "venue" && (
            <select
              value={venueId}
              onChange={(event) => setVenueId(event.target.value)}
              aria-label="Venue"
              className="w-full appearance-none rounded-md border border-[#D9D9D9] bg-white px-3 py-2.5 pr-10 text-sm font-bold text-[#2E5A99] outline-none transition focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25"
            >
              <option value="">All venues</option>
              {venues.map((venue) => (
                <option key={venue.venue_id} value={venue.venue_id}>
                  {venue.venue}
                </option>
              ))}
            </select>
          )}

          {filterTab === "vehicle" && (
            <select
              value={vehicleId}
              onChange={(event) => setVehicleId(event.target.value)}
              aria-label="Vehicle"
              className="w-full appearance-none rounded-md border border-[#D9D9D9] bg-white px-3 py-2.5 pr-10 text-sm font-bold text-[#2E5A99] outline-none transition focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25"
            >
              <option value="">All vehicles</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.vehicle_id} value={vehicle.vehicle_id}>
                  {vehicle.plate_number
                    ? `${vehicle.vehicle_name} (${vehicle.plate_number})`
                    : vehicle.vehicle_name}
                </option>
              ))}
            </select>
          )}

          {filterTab === "driver" && (
            <select
              value={driverId}
              onChange={(event) => setDriverId(event.target.value)}
              aria-label="Driver"
              className="w-full appearance-none rounded-md border border-[#D9D9D9] bg-white px-3 py-2.5 pr-10 text-sm font-bold text-[#2E5A99] outline-none transition focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25"
            >
              <option value="">All drivers</option>
              {drivers.map((driver) => (
                <option key={driver.driver_id} value={driver.driver_id}>
                  {driver.driver_name}
                </option>
              ))}
            </select>
          )}

          <FiChevronDown
            size={16}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#2E5A99]"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-danger/20 bg-danger-soft p-4 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[2fr_1fr]">
        {/* CALENDAR GRID */}
        <div ref={calendarRef} className={`${cardClass} overflow-hidden`}>
          <div className="border-b border-[#E5E8EF] px-5 py-3.5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#2E5A99]">
              {view === "month"
                ? "Monthly"
                : view === "week"
                  ? "Weekly"
                  : "Daily"}{" "}
              {filterTab === "venue"
                ? "venue"
                : filterTab === "vehicle"
                  ? "vehicle"
                  : "driver"}{" "}
              schedule
            </h2>
          </div>

          <div className="grid grid-cols-7 gap-1.5 p-4">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
              <div
                key={label}
                className="pb-2 text-center text-xs font-bold uppercase tracking-wide text-[#2E5A99]"
              >
                {label}
              </div>
            ))}

            {days.map((day) => {
              const key = toDateKey(day);
              const dayItems = itemsByDay.get(key) ?? [];
              const outsideMonth =
                view === "month" && day.getMonth() !== cursor.getMonth();
              const isToday = key === todayKey;

              return (
                <button
                  key={key + day.toISOString()}
                  type="button"
                  onClick={() => setSelectedDate(key)}
                  className={`min-h-24 rounded-xl border p-2 text-left text-xs transition-colors ${
                    selectedDate === key
                      ? "border-[#3781fc] bg-[var(--info-bg)]"
                      : "border-[var(--border)] hover:border-[#3781fc] hover:bg-[var(--surface-hover)]"
                  } ${outsideMonth ? "opacity-40" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full font-semibold ${
                        isToday ? "bg-[#2E5A99] text-white" : "text-[#112138]"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    {hasConflictDay(key) && (
                      <span
                        className="h-2 w-2 rounded-full bg-danger"
                        title="More than one item on this day"
                      />
                    )}
                  </div>

                  <div className="mt-1 space-y-1">
                    {dayItems.slice(0, 3).map((item) => (
                      <p
                        key={item.id}
                        className={`truncate rounded-md border px-1.5 py-0.5 font-medium ${itemColor(item)}`}
                      >
                        {item.title}
                      </p>
                    ))}
                    {dayItems.length > 3 && (
                      <p className="text-[10px] font-medium text-[#5B6678]">
                        +{dayItems.length - 3} more
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-4 border-t border-[#E5E8EF] px-5 py-3 text-xs text-[#5B6678]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FFB800]" /> Pending
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-success" /> Approved /
              scheduled
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-danger" /> Rejected /
              cancelled
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-danger" /> Busy day
            </span>
          </div>
        </div>

        {/* DETAILS */}
        <aside
          className={`${cardClass} flex w-full flex-col overflow-hidden`}
          style={detailsMaxHeight ? { height: detailsMaxHeight } : undefined}
        >
          <div className="shrink-0 border-b border-[#E5E8EF] px-5 py-3.5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#2E5A99]">
              Details
            </h2>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <p className="text-base font-bold text-[#112138]">
              {selectedLabel}
            </p>

            {selectedItems.length === 0 ? (
              <p className="mt-6 text-sm text-[#5B6678]">No scheduled items.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {selectedItems.map((item) => {
                  const time = scheduleTime(item);
                  return (
                  <li
                    key={item.id}
                    className={`rounded-xl border p-3 text-sm ${itemColor(item)}`}
                  >
                    <p className="font-semibold">{item.title}</p>
                    {time && (
                      <p className="mt-1 text-xs font-medium">
                        {time}
                      </p>
                    )}
                    <p className="mt-1 text-xs uppercase">
                      {item.type.replace("_", " ")} · {item.status}
                    </p>
                    {(item.type === "event" || item.type === "event_booking") &&
                      (item.venue || item.resource_label) && (
                        <p className="mt-1 text-xs">
                          Venue: {item.venue || item.resource_label}
                          {item.venue_location
                            ? ` · ${item.venue_location}`
                            : ""}
                        </p>
                      )}
                    {item.resource_label &&
                      item.type !== "event" &&
                      item.type !== "event_booking" && (
                        <p className="mt-1 text-xs">{item.resource_label}</p>
                      )}
                    {item.destination && (
                      <p className="mt-1 text-xs">{item.destination}</p>
                    )}
                    {item.requested_by && (
                      <p className="mt-1 text-xs">{item.requested_by}</p>
                    )}
                    {item.unavailability_reason && (
                      <p className="mt-1 text-xs">
                        {item.unavailability_reason}
                      </p>
                    )}
                  </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default ScheduleCalendarPage;
