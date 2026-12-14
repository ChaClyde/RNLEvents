import { useEffect } from "react";
import { FiRotateCcw, FiX } from "react-icons/fi";

type Props = {
  open: boolean;
  itemName: string;
  description?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

const RestoreConfirmationModal = ({
  open,
  itemName,
  description = "It will return to its original list.",
  busy = false,
  onCancel,
  onConfirm,
}: Props) => {
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="restore-title"
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-900"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-700">
          <h2
            id="restore-title"
            className="text-lg font-bold text-[#002583] dark:text-white"
          >
            Restore
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close"
            className="rounded-xl p-2 text-gray-500 transition hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <FiX size={20} />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <div className="flex items-start gap-3 rounded-xl border border-[#C9D6EE] bg-[#E3EBFF]/60 p-4 dark:border-gray-700 dark:bg-[#E3EBFF]/5">
            <FiRotateCcw className="mt-0.5 shrink-0 text-xl text-[#1B3A80] dark:text-[#58C5F5]" />
            <div className="min-w-0">
              <p className="wrap-break-word font-semibold text-[#002583] dark:text-white">
                Restore "{itemName}"?
              </p>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                {description}
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiRotateCcw size={15} />
              {busy ? "Restoring..." : "Restore"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RestoreConfirmationModal;
