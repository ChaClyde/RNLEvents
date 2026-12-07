import { FiClock } from "react-icons/fi";

import type { DashboardSection as DashboardSectionData } from "../../../services/DashboardService";

interface DashboardSectionProps {
  section: DashboardSectionData;
}

interface StatusStyle {
  bar: string; // left edge of the row
  row: string; // row tint
  pill: string; // status pill
}

const getStatusStyle = (status?: string | null): StatusStyle => {
  switch (status) {
    case "approved":
      return {
        bar: "#15803D",
        row: "bg-[#F3FAF5]",
        pill: "bg-[#DCFCE7] text-[#15803D]",
      };
    case "rejected":
      return {
        bar: "#B91C1C",
        row: "bg-[#FEF6F6]",
        pill: "bg-[#FEE2E2] text-[#B91C1C]",
      };
    case "cancelled":
      return {
        bar: "#8A97B8",
        row: "bg-[#F6F7FA]",
        pill: "bg-[#E5E8EF] text-[#5B6678]",
      };
    case "pending":
      return {
        bar: "#FFB800",
        row: "bg-[#FFFBEB]",
        pill: "bg-[#FFF1C2] text-[#7A5600]",
      };
    default:
      return {
        bar: "#002583",
        row: "bg-[#F5F8FF]",
        pill: "bg-[#E3EBFF] text-[#1F4FC0]",
      };
  }
};

const sentenceCase = (value: string) => {
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const DashboardSection = ({ section }: DashboardSectionProps) => {
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
      <div className="flex items-center justify-between gap-3 border-b border-[#E5E8EF] px-5 py-4">
        <h2 className="text-base font-semibold text-[#002583]">
          {section.title}
        </h2>
        {section.items.length > 0 && (
          <span className="rounded-full bg-[#F1F4FA] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#5B6678]">
            {section.items.length}
          </span>
        )}
      </div>

      {section.items.length === 0 ? (
        <div className="flex flex-col items-center gap-1 px-5 py-12 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F4FA] text-[#8A97B8]">
            <FiClock size={18} aria-hidden="true" />
          </span>
          <p className="mt-2 text-sm font-semibold text-[#002583]">All clear</p>
          <p className="text-sm text-[#5B6678]">Nothing to show right now.</p>
        </div>
      ) : (
        <ul className="space-y-2 p-3">
          {section.items.map((item) => {
            const style = getStatusStyle(item.status);
            const when = [item.start, item.end].filter(Boolean).join(" – ");

            return (
              <li
                key={`${item.type}-${item.id}-${item.title}`}
                className={`relative overflow-hidden rounded-xl py-3 pl-5 pr-4 ${style.row}`}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: style.bar }}
                />

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#002583]">
                      {item.title ?? "Untitled"}
                    </p>
                    {item.detail && (
                      <p className="mt-0.5 text-sm text-[#5B6678]">
                        {item.detail}
                      </p>
                    )}
                    {when && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#5B6678]">
                        <FiClock size={12} aria-hidden="true" />
                        {when}
                      </p>
                    )}
                  </div>

                  {item.status && (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.pill}`}
                    >
                      {sentenceCase(item.status)}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default DashboardSection;
