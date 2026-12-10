export const toNumber = (value: unknown): number => {
    const parsed =
      typeof value === "number" ? value : parseFloat(String(value ?? "").replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  };
  
  export const formatPeso = (value: unknown): string =>
    `₱${toNumber(value).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  
  export const formatDate = (value?: string | null): string => {
    if (!value) return "—";
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) return value;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
  };
  
  export const formatTime = (value?: string | null): string | null => {
    if (!value) return null;
    const match = /^(\d{1,2}):(\d{2})/.exec(value);
    if (!match) return value;
    const hours = Number(match[1]);
    return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? "PM" : "AM"}`;
  };
  
  /** Handles "2026-12-08", "2026-12-08 14:30:00" and "2026-12-08T14:30:00". Anything else is returned as-is. */
  export const formatDateTime = (value?: string | null): string => {
    if (!value) return "—";
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(value);
    if (!match) return value;
    const date = formatDate(`${match[1]}-${match[2]}-${match[3]}`);
    if (match[4] === undefined) return date;
    return `${date}, ${formatTime(`${match[4]}:${match[5]}`) ?? ""}`;
  };
  
  export const formatRange = (start?: string | null, end?: string | null): string => {
    if (!start && !end) return "All dates";
    if (start && end && start === end) return formatDate(start);
    return `${formatDate(start)} – ${formatDate(end)}`;
  };
  
  export const humanize = (value?: string | null): string =>
    value ? value.replaceAll("_", " ") : "—";