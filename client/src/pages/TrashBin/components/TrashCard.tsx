import type { ReactNode } from "react";
import { FiRotateCcw, FiTrash2 } from "react-icons/fi";

export type TrashMeta = {
  icon: ReactNode;
  text: string;
};

type Props = {
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  badge?: ReactNode;
  meta?: TrashMeta[];
  footnote?: string;
  restoring?: boolean;
  disabled?: boolean;
  onRestore: () => void;
  onDelete: () => void;
};

const TrashCard = ({
  eyebrow,
  title,
  subtitle,
  badge,
  meta = [],
  footnote,
  restoring = false,
  disabled = false,
  onRestore,
  onDelete,
}: Props) => (
  <article className="flex h-full flex-col rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <p className="text-xs font-semibold uppercase tracking-wide text-[#8A97B8]">{eyebrow}</p> : null}
        <h3 className="truncate text-base font-bold text-[#002583]">{title}</h3>
        {subtitle ? <p className="mt-0.5 truncate text-sm text-[#5B6678]">{subtitle}</p> : null}
      </div>
      {badge ? <div className="shrink-0">{badge}</div> : null}
    </div>

    {meta.length > 0 ? (
      <ul className="mt-3 space-y-1.5">
        {meta.map((item) => (
          <li key={item.text} className="flex min-w-0 items-center gap-2 text-sm text-[#5B6678]">
            <span className="shrink-0 text-[#1B3A80] [&_svg]:h-4 [&_svg]:w-4">{item.icon}</span>
            <span className="truncate">{item.text}</span>
          </li>
        ))}
      </ul>
    ) : null}

    {footnote ? <p className="mt-3 text-xs text-[#8A97B8]">{footnote}</p> : null}

    <div className="mt-4 flex gap-2 border-t border-[#E5E8EF] pt-3">
      <button
        type="button"
        onClick={onRestore}
        disabled={disabled}
        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FFB800] px-3 py-2 text-xs font-bold text-[#112138] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <FiRotateCcw size={14} className={restoring ? "animate-spin" : ""} />
        {restoring ? "Restoring..." : "Restore"}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={disabled}
        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <FiTrash2 size={14} />
        Delete
      </button>
    </div>
  </article>
);

export const TrashCardGrid = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
);

export default TrashCard;
