import type { ButtonHTMLAttributes, ReactNode } from "react";
import {
  FiAlertCircle,
  FiArrowRight,
  FiCheck,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiInfo,
} from "react-icons/fi";

/* Shared building blocks for the sign-in, register and forgot-password panels. */

type Tone = "error" | "success" | "info";

const toneClass: Record<Tone, string> = {
  error: "border-red-200 bg-red-50 text-red-700",
  success: "border-green-200 bg-green-50 text-green-800",
  info: "border-[#C9D6EE] bg-[#E3EBFF] text-[#002583]",
};

const toneIcon: Record<Tone, ReactNode> = {
  error: <FiAlertCircle size={16} />,
  success: <FiCheckCircle size={16} />,
  info: <FiInfo size={16} />,
};

export const AuthAlert = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <div
    role={tone === "error" ? "alert" : "status"}
    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed ${toneClass[tone]}`}
  >
    <span className="mt-0.5 shrink-0">{toneIcon[tone]}</span>
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);

export const AuthHeading = ({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) => (
  <div className="text-center">
    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#123A8C] to-[#1C8AD4] text-white shadow-[0_8px_18px_rgba(18,58,140,0.28)]">
      {icon}
    </span>
    <h2 className="mt-3 text-lg font-extrabold tracking-tight text-[#123A8C]">{title}</h2>
    {children && (
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#7B8798]">{children}</p>
    )}
  </div>
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
  arrow?: boolean;
};

export const AuthPrimaryButton = ({
  icon,
  arrow = true,
  children,
  className = "",
  ...props
}: ButtonProps) => (
  <button
    {...props}
    className={`group flex w-full items-center gap-3 rounded-full bg-[#16356F] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(22,53,111,0.28)] transition hover:bg-[#10284F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
      arrow ? "justify-between" : "justify-center"
    } ${className}`}
  >
    <span className="flex items-center gap-3">
      {icon}
      {children}
    </span>
    {arrow && <FiArrowRight size={20} className="transition group-hover:translate-x-0.5" />}
  </button>
);

export const AuthSecondaryButton = ({
  icon,
  children,
  className = "",
  ...props
}: ButtonProps) => (
  <button
    {...props}
    className={`flex w-full items-center justify-center gap-2 rounded-full border border-[#16356F]/25 bg-white px-5 py-3 text-sm font-bold text-[#16356F] transition hover:bg-[#F3F6FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
  >
    {icon}
    {children}
  </button>
);

export const AuthLink = ({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...props}
    className={`text-xs font-semibold text-[#0B5FA5] transition hover:text-[#123A8C] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] ${className}`}
  />
);

export const EyeToggle = ({
  shown,
  onToggle,
  label,
}: {
  shown: boolean;
  onToggle: () => void;
  label: string;
}) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={shown ? `Hide ${label}` : `Show ${label}`}
    aria-pressed={shown}
    className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-md p-1 text-[#5B6678] transition hover:text-[#16356F]"
  >
    {shown ? <FiEyeOff size={18} /> : <FiEye size={18} />}
  </button>
);

export const AuthSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="space-y-3">
    <legend className="mb-1 flex w-full items-center gap-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7B8798]">
      {title}
      <span aria-hidden="true" className="h-px flex-1 bg-[#E5E8EF]" />
    </legend>
    {children}
  </fieldset>
);

export const StepIndicator = ({
  labels,
  current,
}: {
  labels: readonly string[];
  current: number;
}) => (
  <ol className="flex items-center justify-center gap-2" aria-label="Progress">
    {labels.map((label, index) => {
      const done = index < current;
      const active = index === current;

      return (
        <li key={label} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
              done
                ? "bg-[#1C8AD4] text-white"
                : active
                  ? "bg-[#16356F] text-white shadow-[0_4px_10px_rgba(22,53,111,0.3)]"
                  : "bg-[#F3F6FB] text-[#9AA9C2]"
            }`}
          >
            {done ? <FiCheck size={14} /> : index + 1}
          </span>
          <span
            className={`text-[11px] font-semibold ${
              active ? "text-[#16356F]" : "text-[#9AA9C2]"
            }`}
          >
            {label}
          </span>
          {index < labels.length - 1 && (
            <span aria-hidden="true" className={`h-px w-5 ${done ? "bg-[#1C8AD4]" : "bg-[#D5DBE6]"}`} />
          )}
        </li>
      );
    })}
  </ol>
);

export const Requirement = ({ ok, children }: { ok: boolean; children: ReactNode }) => (
  <li className={`flex items-center gap-2 text-xs ${ok ? "text-green-700" : "text-[#7B8798]"}`}>
    <span
      className={`flex h-4 w-4 items-center justify-center rounded-full ${
        ok ? "bg-green-100 text-green-700" : "bg-[#F3F6FB] text-transparent"
      }`}
    >
      <FiCheck size={10} />
    </span>
    {children}
  </li>
);