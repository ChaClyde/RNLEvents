export const bannerClass =
  "rounded-[28px] bg-[linear-gradient(135deg,var(--hero-from)_0%,var(--hero-mid)_55%,var(--hero-to)_100%)] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]";

export const bannerPrintBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#1B3A80] shadow-sm transition hover:bg-[#F1F4FA] disabled:opacity-70";

export const bannerPdfBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:opacity-70";

export const bannerExcelBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-70";

export const cardClass =
  "rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]";

export const cardTitleClass = "text-base font-semibold text-[#002583]";

export const emptyClass = "py-8 text-center text-sm text-[#5B6678]";

export const errorBoxClass =
  "rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger";

export const fieldLabelClass =
  "flex flex-col gap-1.5 text-sm font-semibold text-[#1B3A80]";

export const highlightCardClass =
  "rounded-[20px] border-l-[7px] border-l-[var(--stat-1)] bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.22)]";

export const highlightLabelClass =
  "text-[11px] font-bold uppercase leading-snug tracking-wide text-[#4A5568]";

export const highlightValueClass =
  "mt-2 text-2xl font-extrabold leading-none text-[#1B3A80]";

export const inputClass =
  "w-full rounded-xl border border-[#E5E8EF] bg-white px-4 py-2.5 text-sm text-[#1B3A80] outline-none transition focus:ring-2 focus:ring-[#FFB800]";

export const outlineBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5E8EF] bg-white px-5 py-2.5 text-sm font-semibold text-[#1B3A80] transition hover:bg-[#F1F4FA] disabled:opacity-60";

export const pagerBtn =
  "inline-flex items-center justify-center rounded-xl border border-[#E5E8EF] bg-white px-4 py-2 text-sm font-semibold text-[#1B3A80] transition hover:bg-[#F1F4FA] disabled:cursor-not-allowed disabled:opacity-50";

export const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

export const tableHeadClass = "border-b border-[#E5E8EF] bg-[#F5F8FF]";

export const thClass =
  "px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#5B6678]";

export const tdClass = "px-4 py-3 text-sm text-[#1B3A80]";

export const tdStrongClass = "px-4 py-3 text-sm font-semibold text-[#002583]";

export const trClass = "border-b border-[#E5E8EF] last:border-0";

const pillBase =
  "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize";

export const statusPillClass = (status: string) => {
  switch (status) {
    case "approved":
      return `${pillBase} bg-[#DCFCE7] text-[#15803D]`;
    case "pending":
      return `${pillBase} bg-[#FFF1C2] text-[#7A5600]`;
    case "rejected":
      return `${pillBase} bg-[#FEE2E2] text-[#B91C1C]`;
    case "returned":
      return `${pillBase} bg-[#E3EBFF] text-[#1F4FC0]`;
    case "cancelled":
      return `${pillBase} bg-[#EDF0F5] text-[#5B6678]`;
    default:
      return `${pillBase} bg-[#EDF0F5] text-[#5B6678]`;
  }
};

export const tabClass = (active: boolean) =>
  active
    ? "rounded-full bg-[#002583] px-4 py-2 text-sm font-bold text-white"
    : "rounded-full border border-[#E5E8EF] bg-white px-4 py-2 text-sm font-semibold text-[#1B3A80] transition hover:bg-[#F1F4FA]";

export const toggleClass = (active: boolean) =>
  active
    ? "rounded-lg bg-[#002583] px-3 py-1.5 text-xs font-bold text-white"
    : "rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5B6678] transition hover:bg-[#F5F8FF]";
