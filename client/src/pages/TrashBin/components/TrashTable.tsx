import type { ReactNode } from "react";
import { FiRotateCcw, FiTrash2 } from "react-icons/fi";

export type TrashColumn<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "center" | "right";
};

type Props<T> = {
  columns: TrashColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  footer?: ReactNode;
  /** Tailwind min-width class so the table scrolls sideways on small screens. */
  minWidth?: string;
};

const alignClass = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

function TrashTable<T>({
  columns,
  rows,
  rowKey,
  footer,
  minWidth = "min-w-[900px]",
}: Props<T>) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
      <div className="overflow-x-auto">
        <table className={`w-full ${minWidth} text-left text-sm`}>
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`px-5 py-4 font-semibold ${alignClass[column.align ?? "left"]}`}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="transition hover:bg-[#F1F4FA] dark:hover:bg-gray-800/50"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-5 py-4 text-gray-600 dark:text-gray-300 ${alignClass[column.align ?? "left"]}`}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {footer}
    </div>
  );
}

export const TrashRowActions = ({
  onRestore,
  onDelete,
  disabled,
  itemLabel,
}: {
  onRestore: () => void;
  onDelete: () => void;
  disabled?: boolean;
  itemLabel: string;
}) => (
  <div className="flex items-center justify-end gap-2">
    <button
      type="button"
      onClick={onRestore}
      disabled={disabled}
      title={`Restore ${itemLabel}`}
      className="inline-flex items-center gap-1.5 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 transition hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/40"
    >
      <FiRotateCcw size={15} />
      Restore
    </button>
    <button
      type="button"
      onClick={onDelete}
      disabled={disabled}
      title={`Permanently delete ${itemLabel}`}
      className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40"
    >
      <FiTrash2 size={15} />
      Delete
    </button>
  </div>
);

export default TrashTable;