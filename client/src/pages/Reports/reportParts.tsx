import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Inbox, Info } from "lucide-react";
import {
  cardClass,
  cardTitleClass,
  tableHeadClass,
  tdClass,
  tdStrongClass,
  thClass,
  toggleClass,
  trClass,
} from "./reportStyles";

/** Goes back to the hub page with the four report cards. */
export function BackToReports() {
  return (
    <Link
      to="/reports"
      className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
    >
      <ArrowLeft className="h-4 w-4" />
      Back to Reports
    </Link>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-[#D6DDEB] bg-[#F5F8FF] px-6 py-8 text-center">
      <Inbox className="h-6 w-6 text-[#8A97B2]" />
      <p className="mt-2 text-sm text-[#5B6678]">{message}</p>
    </div>
  );
}

/** Collapsible explanation so long notes don't push the data down the page. */
export function InfoNote({
  title = "How to read this report",
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-2xl border border-[#E5E8EF] bg-white px-4 py-3 text-sm text-[#5B6678]">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-[#1B3A80]">
        <Info className="h-4 w-4" />
        {title}
        <span className="ml-auto text-xs font-medium text-[#5B6678] group-open:hidden">Show</span>
        <span className="ml-auto hidden text-xs font-medium text-[#5B6678] group-open:inline">
          Hide
        </span>
      </summary>
      <div className="mt-3 space-y-2 leading-relaxed">{children}</div>
    </details>
  );
}

export function SectionCard({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={cardTitleClass}>{title}</h2>
          {description ? <p className="mt-1 text-sm text-[#5B6678]">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function SortToggle<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex gap-1 rounded-xl border border-[#E5E8EF] p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={toggleClass(value === option.value)}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const TONES = {
  good: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  warn: "bg-amber-50 text-amber-800 ring-amber-200",
  bad: "bg-rose-50 text-rose-700 ring-rose-200",
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
} as const;

export type Tone = keyof typeof TONES;

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function InlineBar({ value, max }: { value: number; max: number }) {
  const width = max > 0 && value > 0 ? Math.max(4, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="mt-1 h-1.5 w-24 rounded-full bg-[#E8EEF8]">
      <div className="h-1.5 rounded-full bg-[#00679E]" style={{ width: `${width}%` }} />
    </div>
  );
}

export function HorizontalBars({
  title,
  points,
}: {
  title: string;
  points: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...points.map((point) => point.value));

  return (
    <section className={cardClass}>
      <h2 className={cardTitleClass}>{title}</h2>
      {points.length === 0 ? (
        <EmptyState message="No data for this period." />
      ) : (
        <ul className="mt-4 space-y-3">
          {points.map((point, index) => (
            <li key={`${point.label}-${index}`}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="font-semibold text-[#112138]">{point.label}</span>
                <span className="tabular-nums text-[#5B6678]">{point.value}</span>
              </div>
              <div className="h-2 rounded-full bg-[#E8EEF8]">
                <div
                  className="h-2 rounded-full bg-[#00679E]"
                  style={{
                    width: point.value > 0 ? `${Math.max(4, (point.value / max) * 100)}%` : "0%",
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T, index: number) => ReactNode;
  strong?: boolean;
  nowrap?: boolean;
  /** Set to make the header a sort button. */
  sortKey?: string;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  sort,
  direction,
  onSort,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string | number;
  sort?: string;
  direction?: string;
  onSort?: (sortKey: string) => void;
}) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5E8EF]">
      <table className="min-w-full text-left text-sm">
        <thead className={tableHeadClass}>
          <tr>
            {columns.map((column) => {
              const sortable = !!column.sortKey && !!onSort;
              const active = sortable && sort === column.sortKey;
              return (
                <th
                  key={column.key}
                  className={thClass}
                  aria-sort={
                    sortable
                      ? active
                        ? direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                      : undefined
                  }
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort?.(column.sortKey as string)}
                      className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide hover:underline"
                    >
                      {column.header}
                      {!active ? (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      ) : direction === "asc" ? (
                        <ArrowUp className="h-3 w-3" />
                      ) : (
                        <ArrowDown className="h-3 w-3" />
                      )}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)} className={trClass}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`${column.strong ? tdStrongClass : tdClass} ${
                    column.nowrap ? "whitespace-nowrap" : ""
                  }`}
                >
                  {column.render(row, index)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TabBar({
  tabs,
  active,
  onSelect,
  idPrefix,
}: {
  tabs: { key: string; label: string; count?: number }[];
  active: string;
  onSelect: (key: string) => void;
  idPrefix: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Report sections"
      className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]"
    >
      {tabs.map((item) => {
        const isActive = active === item.key;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${item.key}`}
            aria-selected={isActive}
            aria-controls={`${idPrefix}-panel`}
            onClick={() => onSelect(item.key)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              isActive ? "bg-[#002583] text-white shadow-sm" : "text-[#1B3A80] hover:bg-[#F1F4FA]"
            }`}
          >
            {item.label}
            {item.count !== undefined ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                  isActive ? "bg-white/20 text-white" : "bg-[#E3EBFF] text-[#002583]"
                }`}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}