import type { ReactNode } from "react";

export type TrashTab<T extends string> = {
  id: T;
  label: string;
  icon: ReactNode;
};

type Props<T extends string> = {
  tabs: readonly TrashTab<T>[];
  active: T;
  onChange: (id: T) => void;
};

function TrashBinTabs<T extends string>({ tabs, active, onChange }: Props<T>) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
      <div role="tablist" aria-label="Trash categories" className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              id={`trash-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="trash-panel"
              onClick={() => onChange(tab.id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "bg-[#002583] text-white shadow-md"
                  : "bg-[#F1F4FA] text-[#1B3A80] hover:bg-[#E3EBFF]"
              }`}
            >
              <span className="text-base [&_svg]:h-4 [&_svg]:w-4">{tab.icon}</span>
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default TrashBinTabs;
