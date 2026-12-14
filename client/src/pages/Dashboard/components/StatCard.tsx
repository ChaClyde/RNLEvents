import type { IconType } from "react-icons";
import { FiClock } from "react-icons/fi";
import {
  FaBuilding,
  FaCalendarAlt,
  FaCar,
  FaCheckCircle,
  FaChartBar,
  FaTimesCircle,
  FaUser,
  FaUserCheck,
} from "react-icons/fa";

interface StatCardProps {
  label: string;
  value: number;
  // The card's key from the API (e.g. "total_users"); picks the icon + edge color
  cardKey?: string;
}

// Left-edge colors, matching the Figma design
const EDGE = {
  users: "var(--stat-1)",
  active: "var(--stat-2)",
  offices: "var(--stat-3)",
  events: "var(--stat-4)",
  vehicles: "var(--stat-5)",
  pending: "var(--stat-6)",
  approved: "var(--stat-7)",
  rejected: "var(--stat-8)",
  fallback: "var(--stat-1)",
};

const getMeta = (key = "", label = ""): { icon: IconType; edge: string } => {
  const k = `${key} ${label}`.toLowerCase();

  if (k.includes("pending")) return { icon: FiClock, edge: EDGE.pending };
  if (k.includes("approved"))
    return { icon: FaCheckCircle, edge: EDGE.approved };
  if (k.includes("rejected"))
    return { icon: FaTimesCircle, edge: EDGE.rejected };
  if (k.includes("active")) return { icon: FaUserCheck, edge: EDGE.active };
  if (k.includes("vehicle")) return { icon: FaCar, edge: EDGE.vehicles };
  if (k.includes("event")) return { icon: FaCalendarAlt, edge: EDGE.events };
  if (k.includes("office")) return { icon: FaBuilding, edge: EDGE.offices };
  if (k.includes("user")) return { icon: FaUser, edge: EDGE.users };

  return { icon: FaChartBar, edge: EDGE.fallback };
};

const StatCard = ({ label, value, cardKey }: StatCardProps) => {
  const { icon: Icon, edge } = getMeta(cardKey, label);
  const amount = Number(value);
  const shown = Number.isFinite(amount) ? amount.toLocaleString() : "0";

  return (
    <article
      className="stat-card flex min-h-28 items-center justify-between gap-4 rounded-[20px] border-l-[7px] py-4 pl-5 pr-5 shadow-[0_6px_10px_rgba(0,0,0,0.22)] ring-1 ring-[var(--border)]"
      style={{ borderLeftColor: edge, backgroundColor: "var(--surface)", "--stat-edge": edge } as React.CSSProperties}
    >
      <div className="min-w-0">
        <p
          className="text-[11px] font-bold uppercase leading-snug tracking-wide"
          style={{ color: "var(--text-2)" }}
        >
          {label}
        </p>
        <p
          className="mt-1 text-4xl font-extrabold leading-none tabular-nums"
          style={{ color: "var(--heading)" }}
        >
          {shown}
        </p>
      </div>

      <span className="stat-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--info-bg)] text-[var(--primary)]">
        <Icon size={18} aria-hidden="true" />
      </span>
    </article>
  );
};

export default StatCard;
