import type { ReactNode } from "react";
import { FiRefreshCw, FiSearch } from "react-icons/fi";

type Props = {
  icon: ReactNode;
  title: string;
  description: string;
  count: number;
  noun: string;
  loading?: boolean;
  onRefresh: () => void;
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
};

const TrashSectionHeader = ({
  icon,
  title,
  description,
  count,
  noun,
  loading = false,
  onRefresh,
  search,
  onSearch,
  placeholder,
}: Props) => (
  <div className="rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF] sm:p-5">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3EBFF] text-[#1B3A80] [&_svg]:h-5 [&_svg]:w-5">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[#002583]">{title}</h2>
            <span className="rounded-full bg-[#E3EBFF] px-2.5 py-0.5 text-xs font-semibold text-[#1B3A80]">
              {count} {count === 1 ? noun : `${noun}s`}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[#5B6678]">{description}</p>
        </div>
      </div>

      <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
        <div className="relative min-w-0 sm:w-72">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A97B8]" />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="w-full rounded-xl border border-[#E5E8EF] bg-white py-2.5 pl-9 pr-3 text-sm text-[#1B3A80] outline-none transition placeholder:text-[#8A97B8] focus:border-[#FFB800] focus:ring-2 focus:ring-[#FFB800]"
          />
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5E8EF] px-4 py-2.5 text-sm font-semibold text-[#1B3A80] transition hover:bg-[#F3F5F9] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiRefreshCw className={loading ? "animate-spin" : ""} size={16} />
          Refresh
        </button>
      </div>
    </div>
  </div>
);

export default TrashSectionHeader;
