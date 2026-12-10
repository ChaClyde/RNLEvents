import { FiClock } from "react-icons/fi";

import type { DashboardSection as DashboardSectionData } from "../../../services/DashboardService";

interface DashboardSectionProps {
  section: DashboardSectionData;
}

interface StatusStyle {
  bar: string;
  row: string;
  pill: string;
  ink: string;
}

const getStatusStyle = (status?: string | null): StatusStyle => {
  switch (status) {
    case "approved":
      return {
        bar: "var(--status-approved-ink)",
        row: "var(--status-approved-bg)",
        pill: "var(--status-approved-pill)",
        ink: "var(--status-approved-ink)",
      };
    case "rejected":
      return {
        bar: "var(--status-rejected-ink)",
        row: "var(--status-rejected-bg)",
        pill: "var(--status-rejected-pill)",
        ink: "var(--status-rejected-ink)",
      };
    case "cancelled":
      return {
        bar: "var(--status-cancelled-ink)",
        row: "var(--status-cancelled-bg)",
        pill: "var(--status-cancelled-pill)",
        ink: "var(--status-cancelled-ink)",
      };
    case "pending":
      return {
        bar: "var(--status-pending-ink)",
        row: "var(--status-pending-bg)",
        pill: "var(--status-pending-pill)",
        ink: "var(--status-pending-ink)",
      };
    default:
      return {
        bar: "var(--status-default-ink)",
        row: "var(--status-default-bg)",
        pill: "var(--status-default-pill)",
        ink: "var(--status-default-ink)",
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
                className="relative overflow-hidden rounded-xl py-3 pl-5 pr-4"
                style={{ backgroundColor: style.row }}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: style.bar }}
                />

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold" style={{ color: style.ink }}>
                      {item.title ?? "Untitled"}
                    </p>
                    {item.detail && (
                      <p className="mt-0.5 text-sm" style={{ color: style.ink }}>
                        {item.detail}
                      </p>
                    )}
                    {when && (
                      <p
                        className="mt-1.5 flex items-center gap-1.5 text-xs font-medium"
                        style={{ color: style.ink }}
                      >
                        <FiClock size={12} aria-hidden="true" />
                        {when}
                      </p>
                    )}
                  </div>

                  {item.status && (
                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{ backgroundColor: style.pill, color: style.ink }}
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
