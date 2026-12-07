import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";

import type { DashboardChart as DashboardChartData } from "../../../services/DashboardService";

interface DashboardChartProps {
  chart: DashboardChartData;
  stacked?: boolean;
  variant?: "line" | "bar" | "distribution";
  // Shows a "View details" link in the card header when provided
  viewMoreTo?: string;
}

// Navy first, mustard as the single accent, then neutral blues/grays
// (hex values are required here because SVG strokes can't use Tailwind classes)
const COLORS = [
  "var(--chart-line)",
  "var(--brand-yellow)",
  "var(--primary)",
  "var(--text-muted)",
  "var(--border)",
];
const NAVY = "var(--chart-line)";
const MUSTARD = "var(--brand-yellow)";
const MUTED = "var(--chart-tick)";
const GRID = "var(--chart-grid)";

// Booking statuses always get the same color, so "approved" never changes hue
const STATUS_COLORS: Record<string, string> = {
  approved: "var(--success)",
  pending: MUSTARD,
  rejected: "var(--danger)",
  cancelled: "var(--text-muted)",
  completed: NAVY,
};

const colorFor = (label: string, index: number) =>
  STATUS_COLORS[label.toLowerCase()] ?? COLORS[index % COLORS.length];

// Round the y-axis to friendly numbers
const scale = (maxValue: number) => {
  const peak = Math.max(1, Math.ceil(maxValue));
  const step = peak <= 5 ? 1 : Math.ceil(peak / 4);
  const top = peak <= 5 ? peak : step * 4;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  return { top, ticks };
};

// ------------------------------------------------------------
// Card shell
// ------------------------------------------------------------

const ChartCard = ({
  title,
  viewMoreTo,
  children,
}: {
  title: string;
  viewMoreTo?: string;
  children: ReactNode;
}) => (
  <section className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
    <div className="flex items-center justify-between gap-3 border-b border-[#E5E8EF] px-5 py-4">
      <h2 className="text-base font-semibold text-[#002583]">{title}</h2>

      {viewMoreTo && (
        <Link
          to={viewMoreTo}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#F1F4FA] px-3 py-1 text-xs font-semibold text-[#002583] transition-colors hover:bg-[#E3EBFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002583]"
        >
          View details
          <FiArrowRight size={13} aria-hidden="true" />
        </Link>
      )}
    </div>

    <div className="p-5">{children}</div>
  </section>
);

// ------------------------------------------------------------
// Line chart
// ------------------------------------------------------------

const LineChart = ({ series }: { series: DashboardChartData["series"] }) => {
  const gradientId = `area-${useId().replace(/:/g, "")}`;
  const [hover, setHover] = useState<number | null>(null);

  const W = 600;
  const H = 240;
  const L = 40;
  const R = 16;
  const T = 16;
  const B = 34;

  const { top, ticks } = scale(Math.max(...series.map((p) => p.value)));

  const n = series.length;
  const x = (i: number) =>
    n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);

  const line = series
    .map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(p.value)}`)
    .join(" ");
  const area = `${line} L ${x(n - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`;

  const every = Math.ceil(n / 8);
  const slot = n === 1 ? W : (W - L - R) / (n - 1);

  const active = hover !== null ? series[hover] : null;
  const tipText = active ? `${active.label}: ${active.value}` : "";
  const tipW = tipText.length * 7.5 + 20;
  const tipX = active
    ? Math.min(Math.max(x(hover as number) - tipW / 2, L), W - R - tipW)
    : 0;
  const tipY = active ? Math.max(2, y(active.value) - 40) : 0;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label="Trend chart"
      onMouseLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-fill)" />
          <stop offset="100%" stopColor="var(--chart-line)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Grid + y labels */}
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={L}
            x2={W - R}
            y1={y(t)}
            y2={y(t)}
            stroke={GRID}
            strokeWidth="1"
            strokeDasharray={t === 0 ? undefined : "3 4"}
          />
          <text
            x={L - 8}
            y={y(t) + 4}
            textAnchor="end"
            fontSize="13"
            fill={MUTED}
          >
            {t}
          </text>
        </g>
      ))}

      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke={NAVY}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Hover guide */}
      {hover !== null && (
        <line
          x1={x(hover)}
          x2={x(hover)}
          y1={T}
          y2={y(0)}
          stroke={MUSTARD}
          strokeWidth="1.5"
        />
      )}

      {/* Points */}
      {n <= 40 &&
        series.map((p, i) => (
          <circle
            key={`${p.label}-${i}`}
            cx={x(i)}
            cy={y(p.value)}
            r={hover === i ? 5.5 : 3}
            fill={hover === i ? MUSTARD : NAVY}
            stroke="#fff"
            strokeWidth={hover === i ? 2 : 1.5}
          />
        ))}

      {/* x labels */}
      {series.map((p, i) =>
        i % every === 0 ? (
          <text
            key={`x-${p.label}-${i}`}
            x={x(i)}
            y={H - 10}
            textAnchor="middle"
            fontSize="13"
            fill={MUTED}
          >
            {p.label}
          </text>
        ) : null,
      )}

      {/* Tooltip */}
      {active && (
        <g pointerEvents="none">
          <rect x={tipX} y={tipY} width={tipW} height="28" rx="8" fill={NAVY} />
          <text
            x={tipX + tipW / 2}
            y={tipY + 18.5}
            textAnchor="middle"
            fontSize="13"
            fontWeight="600"
            fill="#fff"
          >
            {tipText}
          </text>
        </g>
      )}

      {/* Hit areas (one per point) */}
      {series.map((p, i) => (
        <rect
          key={`hit-${p.label}-${i}`}
          x={x(i) - slot / 2}
          y={T}
          width={slot}
          height={H - T - B}
          fill="transparent"
          onMouseEnter={() => setHover(i)}
        >
          <title>{`${p.label}: ${p.value}`}</title>
        </rect>
      ))}
    </svg>
  );
};

// ------------------------------------------------------------
// Main component
// ------------------------------------------------------------

const DashboardChart = ({
  chart,
  stacked = false,
  variant,
  viewMoreTo,
}: DashboardChartProps) => {
  const isDistribution =
    variant === "distribution" ||
    (variant !== "bar" &&
      variant !== "line" &&
      chart.title.toLowerCase().includes("status"));

  const isLine = !stacked && !isDistribution && variant !== "bar";

  if (chart.series.length === 0) {
    return (
      <ChartCard title={chart.title} viewMoreTo={viewMoreTo}>
        <p className="py-12 text-center text-sm text-[#5B6678]">
          No chart data for this period. Try a longer range.
        </p>
      </ChartCard>
    );
  }

  // ---------- Donut ----------
  if (isDistribution) {
    const total = chart.series.reduce((sum, point) => sum + point.value, 0);
    const safeTotal = total || 1;
    let offset = 0;

    return (
      <ChartCard title={chart.title} viewMoreTo={viewMoreTo}>
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <svg viewBox="0 0 42 42" className="h-40 w-40 shrink-0" role="img">
            <title>{chart.title}</title>
            <circle
              cx="21"
              cy="21"
              r="15.915"
              fill="transparent"
              stroke={GRID}
              strokeWidth="5"
            />
            {chart.series.map((point, index) => {
              const value = (point.value / safeTotal) * 100;
              const dash = `${value} ${100 - value}`;
              const current = offset;
              offset += value;

              return (
                <circle
                  key={point.label}
                  cx="21"
                  cy="21"
                  r="15.915"
                  fill="transparent"
                  stroke={colorFor(point.label, index)}
                  strokeWidth="5"
                  strokeDasharray={dash}
                  strokeDashoffset={25 - current}
                />
              );
            })}
            <text
              x="21"
              y="22.5"
              textAnchor="middle"
              fontSize="7"
              fontWeight="700"
              fill={NAVY}
            >
              {total.toLocaleString()}
            </text>
            <text x="21" y="27" textAnchor="middle" fontSize="2.8" fill={MUTED}>
              total
            </text>
          </svg>

          <ul className="w-full space-y-3 text-sm">
            {chart.series.map((point, index) => {
              const pct = Math.round((point.value / safeTotal) * 100);
              const color = colorFor(point.label, index);

              return (
                <li key={point.label}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 font-medium text-[#5B6678]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      {point.label}
                    </span>
                    <span className="tabular-nums text-[#002583]">
                      <span className="font-semibold">{point.value}</span>
                      <span className="ml-1.5 text-xs text-[#5B6678]">
                        {pct}%
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F1F4FA]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </ChartCard>
    );
  }

  // ---------- Line ----------
  if (isLine) {
    return (
      <ChartCard title={chart.title} viewMoreTo={viewMoreTo}>
        <LineChart series={chart.series} />
      </ChartCard>
    );
  }

  // ---------- Bars (grouped when `stacked`) ----------
  const { top, ticks } = scale(
    Math.max(
      ...chart.series.map((point) =>
        stacked ? Math.max(point.value, point.secondary ?? 0) : point.value,
      ),
    ),
  );
  const n = chart.series.length;
  const every = Math.ceil(n / 10);

  return (
    <ChartCard title={chart.title} viewMoreTo={viewMoreTo}>
      <div className="flex gap-2">
        {/* y axis */}
        <div className="relative mt-6 h-44 w-7 shrink-0" aria-hidden="true">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 translate-y-1/2 text-[11px] tabular-nums text-[#5B6678]"
              style={{ bottom: `${(t / top) * 100}%` }}
            >
              {t}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="relative pt-6" style={{ minWidth: `${n * 28}px` }}>
            {/* grid */}
            <div
              className="pointer-events-none absolute inset-x-0 top-6 h-44"
              aria-hidden="true"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  className={`absolute inset-x-0 border-t ${
                    t === 0
                      ? "border-[#C9D0E0]"
                      : "border-dashed border-[#E5E8EF]"
                  }`}
                  style={{ bottom: `${(t / top) * 100}%` }}
                />
              ))}
            </div>

            {/* bars */}
            <div className="relative flex gap-1">
              {chart.series.map((point, i) => (
                <div
                  key={`${point.label}-${i}`}
                  className="group/col relative flex min-w-0 flex-1 flex-col items-center gap-1.5"
                >
                  <div className="relative flex h-44 w-full items-end justify-center gap-0.5">
                    <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-[#002583] px-2 py-1 text-[11px] font-semibold text-white shadow-md group-hover/col:block">
                      {point.label}: {point.value}
                      {stacked && ` / ${point.secondary ?? 0}`}
                    </span>

                    <div
                      className="w-full max-w-4 rounded-t-md bg-[#002583] transition-colors group-hover/col:bg-[#0B3A9F]"
                      style={{ height: `${(point.value / top) * 100}%` }}
                    />
                    {stacked && (
                      <div
                        className="w-full max-w-4 rounded-t-md bg-[#FFB800] transition-colors group-hover/col:bg-[#E5A500]"
                        style={{
                          height: `${((point.secondary ?? 0) / top) * 100}%`,
                        }}
                      />
                    )}
                  </div>

                  <span className="h-4 max-w-full truncate text-[11px] text-[#5B6678]">
                    {i % every === 0 ? point.label : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {stacked && (
        <div className="mt-4 flex gap-5 text-xs font-medium text-[#5B6678]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#002583]" /> Events
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFB800]" /> Vehicles
          </span>
        </div>
      )}
    </ChartCard>
  );
};

export default DashboardChart;
