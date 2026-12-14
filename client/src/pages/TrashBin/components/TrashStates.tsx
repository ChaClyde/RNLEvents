import type { ReactNode } from "react";
import {
  FiAlertCircle,
  FiAlertTriangle,
  FiCheckCircle,
  FiX,
} from "react-icons/fi";

const surface =
  "rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900";

export const TrashLoading = ({ label }: { label: string }) => (
  <div
    className={`${surface} flex flex-col items-center justify-center gap-3 py-16`}
  >
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#E3EBFF] border-t-[#1B3A80] dark:border-gray-700 dark:border-t-[#38BDF8]" />
    <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
  </div>
);

export const TrashEmpty = ({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-16 text-center dark:border-gray-700 dark:bg-gray-900">
    <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-3xl text-gray-400 dark:bg-gray-800">
      {icon}
    </div>
    <h3 className="font-semibold text-gray-800 dark:text-gray-100">{title}</h3>
    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
      {description}
    </p>
  </div>
);

export const TrashError = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) => (
  <div
    role="alert"
    className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center dark:border-red-900 dark:bg-red-900/20"
  >
    <p className="flex items-start gap-2 text-sm text-red-700 dark:text-red-400">
      <FiAlertCircle className="mt-0.5 shrink-0" />
      {message}
    </p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="text-sm font-semibold text-red-700 underline dark:text-red-400"
      >
        Try again
      </button>
    )}
  </div>
);

export const TrashNotice = ({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) => (
  <div
    role="status"
    className="flex items-start gap-2 rounded-xl border border-[#B7E8C6] bg-[#DCFCE7] px-4 py-3 text-sm text-[#15803D] dark:border-green-900 dark:bg-green-950/30 dark:text-green-400"
  >
    <FiCheckCircle className="mt-0.5 shrink-0" />
    <p className="flex-1">{message}</p>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="rounded p-0.5 opacity-70 transition hover:opacity-100"
      >
        <FiX />
      </button>
    )}
  </div>
);

export const TrashWarning = ({ children }: { children: ReactNode }) => (
  <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
    <FiAlertTriangle className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
    <p className="text-sm text-amber-800 dark:text-amber-300">{children}</p>
  </div>
);
