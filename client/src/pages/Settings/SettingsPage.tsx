import { useEffect, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import logo from "../../assets/fs.png.png";
import { useAuth } from "../../contexts/AuthContext";
import { useSidebar } from "../../contexts/SidebarContext";
import SettingsService, {
  type AccountSecurity,
  type LoginSession,
} from "../../services/SettingsService";
import SystemSettingsTab from "./SystemSettingsTab";
import {
  DASHBOARD_PERIOD_KEY,
  readDashboardPeriod,
  useTheme,
  type DashboardPeriodPreference,
} from "./preferences";

const PERIODS: { value: DashboardPeriodPreference; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "6m", label: "Last 6 months" },
  { value: "12m", label: "Last 12 months" },
];

const sections = ["Account & Security", "Appearance", "System", "About FilSched"] as const;
type Section = (typeof sections)[number];

const fieldClass =
  "mt-1 w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2.5 text-sm text-[#1B3A80] outline-none transition focus:border-[#FFB800] focus:ring-2 focus:ring-[#FFB800]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] focus-visible:ring-offset-2";

const cardClass =
  "rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF] sm:p-6";

const primaryButton = `inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-4 py-2.5 text-sm font-bold text-[#112138] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const outlineButton = `inline-flex items-center justify-center gap-2 rounded-xl border border-[#002583] px-4 py-2.5 text-sm font-semibold text-[#002583] transition hover:bg-[#F3F5F9] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const dangerButton = `inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

const problem = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as {
    message?: string;
    errors?: Record<string, string[]>;
  };
  return data?.errors ? Object.values(data.errors).flat()[0] : data?.message || fallback;
};

/* ---------- small building blocks ---------- */

const ICONS = {
  shield: "M12 3l8 3v6c0 4.5-3.2 8.3-8 9-4.8-.7-8-4.5-8-9V6l8-3z",
  palette:
    "M12 3a9 9 0 100 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.7 1.8-1.7H17a4 4 0 004-4c0-4.4-4-8-9-8zM7.5 11a1 1 0 110-2 1 1 0 010 2zm3-3.5a1 1 0 110-2 1 1 0 010 2zm4 0a1 1 0 110-2 1 1 0 010 2z",
  sliders: "M4 7h10m4 0h2M4 17h2m4 0h10M14 5v4m-4 6v4",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18zm0-10v5m0-8.5v.01",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z",
  eyeOff:
    "M3 3l18 18M10.6 6.2A9.8 9.8 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3.2 3.9M6.6 7.6C3.9 9.4 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 004.2 4.2",
  copy: "M9 9h10v11H9V9zm-4 6V4h10",
  check: "M5 12.5l4.5 4.5L19 7.5",
  alert: "M12 4l9 16H3L12 4zm0 6v4m0 3v.01",
  close: "M6 6l12 12M18 6L6 18",
  laptop: "M4 6h16v10H4V6zm-2 12h20",
  phone: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zm4 15v.01",
  sun: "M12 16a4 4 0 100-8 4 4 0 000 8zm0-13v2m0 14v2M3 12h2m14 0h2M5.6 5.6L7 7m10 10l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4",
  moon: "M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z",
  help: "M9.5 9a2.5 2.5 0 114 2c-.8.6-1.5 1.1-1.5 2.2M12 17v.01M12 21a9 9 0 100-18 9 9 0 000 18z",
  lock: "M7 11V8a5 5 0 0110 0v3M6 11h12v9H6v-9z",
  doc: "M7 3h7l5 5v13H7V3zm7 0v5h5M10 13h6M10 17h6",
} as const;

function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function Card({
  icon,
  title,
  description,
  aside,
  children,
}: {
  icon?: keyof typeof ICONS;
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cardClass}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {icon && (
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F5F9] text-[#002583]">
              <Icon name={icon} className="h-[18px] w-[18px]" />
            </span>
          )}
          <div>
            <h2 className="text-base font-semibold text-[#002583]">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-[#5B6678]">{description}</p>}
          </div>
        </div>
        {aside}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Badge({ tone, children }: { tone: "on" | "off" | "pending" | "current"; children: ReactNode }) {
  const styles = {
    on: "bg-[#1F9D55]/10 text-[#1F9D55] ring-[#1F9D55]/25",
    off: "bg-[#F3F5F9] text-[#5B6678] ring-[#E5E8EF]",
    pending: "bg-[#FFB800]/15 text-[#112138] ring-[#FFB800]/50",
    current: "bg-[#002583]/10 text-[#002583] ring-[#002583]/20",
  }[tone];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${styles}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block text-sm font-medium text-[#5B6678]">
      {label}
      <span className="relative mt-1 block">
        <input
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          className={`${fieldClass} mt-0 pr-11`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className={`absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#8A97B8] transition hover:text-[#002583] ${focusRing}`}
        >
          <Icon name={visible ? "eyeOff" : "eye"} className="h-[18px] w-[18px]" />
        </button>
      </span>
      {hint && <span className="mt-1 block text-xs font-normal text-[#8A97B8]">{hint}</span>}
    </label>
  );
}

function Segmented<T extends string | boolean>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: keyof typeof ICONS }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-[#E5E8EF] bg-[#F3F5F9] p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${focusRing} ${
              active ? "bg-[#002583] text-white shadow-sm" : "text-[#1B3A80] hover:bg-white"
            }`}
          >
            {option.icon && <Icon name={option.icon} className="h-4 w-4" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="max-w-md">
        <h3 className="text-sm font-semibold text-[#002583]">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-[#5B6678]">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

const sectionIcons: Record<Section, keyof typeof ICONS> = {
  "Account & Security": "shield",
  Appearance: "palette",
  System: "sliders",
  "About FilSched": "info",
};

/* ---------- page ---------- */

export default function SettingsPage() {
  const { isDesktopOpen, setSidebarOpen } = useSidebar();
  const { user } = useAuth();
  // The System tab is for Super Admin only. Adjust this check to your role slug if it differs.
  const isSuperAdmin = /super/i.test(user?.role?.slug ?? "");
  const visibleSections = sections.filter((item) => item !== "System" || isSuperAdmin);
  const [section, setSection] = useState<Section>("Account & Security");
  const [account, setAccount] = useState<AccountSecurity | null>(null);
  const [sessions, setSessions] = useState<LoginSession[]>([]);
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [password, setPassword] = useState({
    current_password: "",
    new_password: "",
    new_password_confirmation: "",
  });
  const [disablePassword, setDisablePassword] = useState("");
  const [period, setPeriod] = useState<DashboardPeriodPreference>(readDashboardPeriod);
  const [theme, setTheme] = useTheme();
  const [about, setAbout] = useState<"help" | "privacy" | "terms" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState<string | number | null>(null);

  const load = async () => {
    const [accountResponse, sessionResponse] = await Promise.all([
      SettingsService.account(),
      SettingsService.sessions(),
    ]);
    setAccount(accountResponse.data.data);
    setSessions(sessionResponse.data.data);
  };

  useEffect(() => {
    void load().catch(() => setError("Unable to load account security."));
  }, []);

  const clearFeedback = () => {
    setError("");
    setMessage("");
  };

  const changeSection = (next: Section) => {
    setSection(next);
    clearFeedback();
  };

  const savePassword = async () => {
    setBusy(true);
    clearFeedback();
    try {
      await SettingsService.changePassword(password);
      setPassword({ current_password: "", new_password: "", new_password_confirmation: "" });
      setMessage("Password changed.");
    } catch (caught) {
      setError(problem(caught, "The password could not be changed."));
    } finally {
      setBusy(false);
    }
  };

  const startTwoFactor = async () => {
    setBusy(true);
    clearFeedback();
    try {
      const response = await SettingsService.beginTwoFactor();
      setSecret(response.data.data.secret);
      setCopied(false);
      setMessage("Add this key to an authenticator app, then enter its 6-digit code.");
    } catch (caught) {
      setError(problem(caught, "Two-factor authentication could not be started."));
    } finally {
      setBusy(false);
    }
  };

  const confirmTwoFactor = async () => {
    setBusy(true);
    clearFeedback();
    try {
      await SettingsService.confirmTwoFactor(code);
      setSecret("");
      setCode("");
      await load();
      setMessage("Two-factor authentication is on. The next sign-in asks for the authenticator code.");
    } catch (caught) {
      setError(problem(caught, "That code was not accepted."));
    } finally {
      setBusy(false);
    }
  };

  const disableTwoFactor = async () => {
    setBusy(true);
    clearFeedback();
    try {
      await SettingsService.disableTwoFactor(disablePassword);
      setDisablePassword("");
      await load();
      setMessage("Two-factor authentication is off.");
    } catch (caught) {
      setError(problem(caught, "Two-factor authentication could not be turned off."));
    } finally {
      setBusy(false);
    }
  };

  const revokeSession = async (id: string | number) => {
    setRevoking(id);
    clearFeedback();
    try {
      await SettingsService.revokeSession(id as never);
      await load();
    } catch (caught) {
      setError(problem(caught, "That session could not be signed out."));
    } finally {
      setRevoking(null);
    }
  };

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const passwordReady =
    password.current_password !== "" &&
    password.new_password !== "" &&
    password.new_password === password.new_password_confirmation;
  const passwordMismatch =
    password.new_password_confirmation !== "" && password.new_password !== password.new_password_confirmation;

  const twoFactorStatus = account?.two_factor_enabled
    ? { tone: "on" as const, label: "On" }
    : account?.two_factor_pending
      ? { tone: "pending" as const, label: "Setup not finished" }
      : { tone: "off" as const, label: "Off" };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Hero */}
      <header
        className="relative overflow-hidden rounded-[28px] px-6 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] sm:px-8"
        style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
      >
        <div className="relative">
          <p className="text-sm font-extrabold tracking-wide text-[#FFB800]">FilSched</p>
          <h1 className="mt-1 text-[28px] font-bold leading-[1.15] sm:text-[32px]">System Settings</h1>
          <p className="mt-1 max-w-xl text-base leading-snug text-white/90 sm:text-lg">
            Your account security and appearance, plus system rules for administrators.
          </p>
        </div>
      </header>

      <div className="space-y-5">
        {/* Section tabs */}
        <div className="overflow-x-auto rounded-2xl bg-white px-2 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
          <div role="tablist" aria-label="Settings sections" className="flex min-w-max gap-1">
            {visibleSections.map((item) => {
              const active = section === item;
              return (
                <button
                  key={item}
                  id={`tab-${item}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => changeSection(item)}
                  className={`relative flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-3.5 text-sm font-semibold transition ${focusRing} ${
                    active ? "text-[#002583]" : "text-[#5B6678] hover:text-[#002583]"
                  }`}
                >
                  <Icon name={sectionIcons[item]} className="h-[18px] w-[18px]" />
                  {item}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-3 bottom-0 h-[3px] rounded-t-full transition ${
                      active ? "bg-[#FFB800]" : "bg-transparent"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div role="tabpanel" aria-labelledby={`tab-${section}`} className="min-w-0 space-y-4">
          {/* Feedback */}
          {(message || error) && (
            <div
              role={error ? "alert" : "status"}
              className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
                error
                  ? "border-red-200 bg-red-50 text-red-600"
                  : "border-[#1F9D55]/30 bg-[#1F9D55]/10 text-[#1F9D55]"
              }`}
            >
              <Icon name={error ? "alert" : "check"} className="mt-0.5 h-[18px] w-[18px] shrink-0" />
              <p className="flex-1 font-medium">{error || message}</p>
              <button
                type="button"
                onClick={clearFeedback}
                aria-label="Dismiss message"
                className={`rounded-md p-0.5 opacity-70 transition hover:opacity-100 ${focusRing}`}
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          )}

          {section === "Account & Security" && (
            <>
              {/* Password */}
              <Card
                icon="lock"
                title="Change password"
                description="Use a password you don't use anywhere else."
              >
                <div className="grid gap-4 md:grid-cols-3">
                  <PasswordField
                    label="Current password"
                    autoComplete="current-password"
                    value={password.current_password}
                    onChange={(value) => setPassword({ ...password, current_password: value })}
                  />
                  <PasswordField
                    label="New password"
                    autoComplete="new-password"
                    value={password.new_password}
                    onChange={(value) => setPassword({ ...password, new_password: value })}
                  />
                  <PasswordField
                    label="Confirm new password"
                    autoComplete="new-password"
                    value={password.new_password_confirmation}
                    onChange={(value) => setPassword({ ...password, new_password_confirmation: value })}
                    hint={passwordMismatch ? "The two new passwords don't match." : undefined}
                  />
                </div>
                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !passwordReady}
                    onClick={() => void savePassword()}
                    className={primaryButton}
                  >
                    Save password
                  </button>
                </div>
              </Card>

              {/* Two-factor */}
              <Card
                icon="shield"
                title="Two-factor authentication"
                description={
                  account?.two_factor_enabled
                    ? "After your password, sign-in asks for the 6-digit code from your authenticator app."
                    : account?.two_factor_pending
                      ? "A setup key was created, but sign-in still uses only your password until you confirm a code."
                      : "Sign-in currently uses only your email or username and password."
                }
                aside={<Badge tone={twoFactorStatus.tone}>{twoFactorStatus.label}</Badge>}
              >
                <details className="group rounded-xl bg-[#F3F5F9] px-4 py-3 text-sm text-[#5B6678]">
                  <summary className={`flex cursor-pointer list-none items-center justify-between font-semibold text-[#002583] ${focusRing} rounded-md`}>
                    How to set it up
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4 transition group-open:rotate-180"
                      aria-hidden="true"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </summary>
                  <ol className="mt-3 space-y-3">
                    {[
                      "Install an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.",
                      "Press Enable 2FA. FilSched shows a setup key. This does not turn protection on yet.",
                      "In the app, add an account by entering a key. Account name: your FilSched email. Issuer: FilSched. Type: time based.",
                      "The app shows a 6-digit code that changes about every 30 seconds. Type the code on the screen into the box below and press Confirm and turn on.",
                      "The next time you sign in, enter your password first. The page then asks for a new code from the same app. Keep your phone clock set automatically.",
                    ].map((step, index) => (
                      <li key={step} className="flex gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#002583] text-xs font-bold text-white">
                          {index + 1}
                        </span>
                        <span className="pt-0.5">{step}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-4 rounded-lg border-l-4 border-[#FFB800] bg-white px-3 py-2">
                    Pressing Enable 2FA again replaces the key. The old entry in the app will stop matching, so add the
                    new key before you confirm. Leave the FilSched entry in the app until you turn this off here with
                    your password.
                  </p>
                </details>

                {!account?.two_factor_enabled && (
                  <div className="mt-5 space-y-4">
                    <button type="button" disabled={busy} onClick={() => void startTwoFactor()} className={outlineButton}>
                      {secret || account?.two_factor_pending ? "Create a new key" : "Enable 2FA"}
                    </button>

                    {secret && (
                      <div className="rounded-xl border border-[#E5E8EF] p-4 sm:p-5">
                        <p className="text-sm font-semibold text-[#002583]">Setup key</p>
                        <p className="mt-0.5 text-xs text-[#5B6678]">
                          Type this into the authenticator app. Do not share it.
                        </p>
                        <div className="mt-2 flex items-stretch gap-2">
                          <p className="min-w-0 flex-1 break-all rounded-lg bg-[#F3F5F9] px-3 py-2.5 font-mono text-sm tracking-wider text-[#112138]">
                            {secret}
                          </p>
                          <button
                            type="button"
                            onClick={() => void copySecret()}
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D5DBE6] px-3 text-sm font-semibold text-[#002583] transition hover:bg-[#F3F5F9] ${focusRing}`}
                          >
                            <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </div>

                        <label className="mt-5 block text-sm font-medium text-[#5B6678]">
                          Current 6-digit code from the app
                          <input
                            className={`${fieldClass} max-w-[14rem] text-center font-mono text-xl tracking-[0.5em]`}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="000000"
                            value={code}
                            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                            maxLength={6}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={busy || code.length !== 6}
                          onClick={() => void confirmTwoFactor()}
                          className={`${primaryButton} mt-4`}
                        >
                          Confirm and turn on
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {account?.two_factor_enabled && (
                  <div className="mt-5 rounded-xl border border-red-200/70 p-4 sm:p-5">
                    <p className="text-sm font-semibold text-[#002583]">Turn off two-factor authentication</p>
                    <p className="mt-0.5 text-sm text-[#5B6678]">
                      Enter your FilSched password. After it is off, you can delete the FilSched entry from the
                      authenticator app.
                    </p>
                    <div className="mt-3 max-w-sm">
                      <PasswordField
                        label="Current password"
                        autoComplete="current-password"
                        value={disablePassword}
                        onChange={setDisablePassword}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy || disablePassword === ""}
                      onClick={() => void disableTwoFactor()}
                      className={`${dangerButton} mt-4`}
                    >
                      Disable 2FA
                    </button>
                  </div>
                )}
              </Card>

              {/* Last login */}
              <Card icon="info" title="Last login">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#8A97B8]">Signed in</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#002583]">
                      {account?.last_login_at || "No sign-in has been recorded."}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#8A97B8]">Last activity</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#002583]">{account?.last_activity_at || "—"}</dd>
                  </div>
                </dl>
              </Card>

              {/* Sessions */}
              <Card
                icon="laptop"
                title="Active sessions"
                description="Devices and browsers currently signed in to your account."
              >
                <ul className="divide-y divide-[#E5E8EF]">
                  {sessions.map((session) => {
                    const mobile = /mobile|android|iphone|ipad/i.test(session.user_agent || "");
                    return (
                      <li
                        key={session.user_session_id}
                        className="flex flex-wrap items-center gap-3 py-3.5 text-sm first:pt-0 last:pb-0"
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            session.current ? "bg-[#002583] text-white" : "bg-[#F3F5F9] text-[#002583]"
                          }`}
                        >
                          <Icon name={mobile ? "phone" : "laptop"} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 font-medium text-[#002583]">
                            {session.current ? "This browser" : "Other session"}
                            {session.current && <Badge tone="current">Current</Badge>}
                          </p>
                          <p className="text-xs text-[#5B6678]">{session.ip_address || "Unknown address"}</p>
                          <p className="truncate text-xs text-[#5B6678]" title={session.user_agent || undefined}>
                            {session.user_agent || "Unknown device"}
                          </p>
                          <p className="text-xs text-[#8A97B8]">Last seen {session.last_seen_at}</p>
                        </div>
                        {!session.current && (
                          <button
                            type="button"
                            disabled={revoking === session.user_session_id}
                            className={`rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50 ${focusRing}`}
                            onClick={() => void revokeSession(session.user_session_id)}
                          >
                            {revoking === session.user_session_id ? "Signing out…" : "Sign out"}
                          </button>
                        )}
                      </li>
                    );
                  })}
                  {sessions.length === 0 && (
                    <li className="py-1 text-sm text-[#5B6678]">No sessions are recorded yet.</li>
                  )}
                </ul>
              </Card>
            </>
          )}

          {section === "Appearance" && (
            <>
              <Card icon="palette" title="Color mode" description="The same blue and gold colors stay in both modes.">
                <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Color mode">
                  {(
                    [
                      {
                        value: "light",
                        label: "Light",
                        hint: "Pale blue page",
                        page: "#F3F5F9",
                        panel: "#FFFFFF",
                        line: "#E5E8EF",
                      },
                      {
                        value: "dark",
                        label: "Dark",
                        hint: "Deep navy page",
                        page: "#112138",
                        panel: "#1B3A80",
                        line: "#002583",
                      },
                    ] as const
                  ).map((option) => {
                    const active = theme === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setTheme(option.value)}
                        className={`rounded-2xl border-2 p-3 text-left transition ${focusRing} ${
                          active ? "border-[#FFB800]" : "border-[#E5E8EF] hover:border-[#D5DBE6]"
                        }`}
                      >
                        <div
                          className="flex h-24 gap-2 rounded-xl p-2.5"
                          style={{ backgroundColor: option.page, border: `1px solid ${option.line}` }}
                          aria-hidden="true"
                        >
                          <div className="w-7 rounded-md" style={{ backgroundColor: "#002583" }} />
                          <div className="flex flex-1 flex-col gap-2">
                            <div className="h-5 rounded-md" style={{ backgroundColor: "#002583" }} />
                            <div className="flex-1 rounded-md" style={{ backgroundColor: option.panel }} />
                            <div className="h-2 w-1/3 rounded-full" style={{ backgroundColor: "#FFB800" }} />
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 px-1">
                          <div>
                            <p className="flex items-center gap-2 text-sm font-semibold text-[#002583]">
                              <Icon name={option.value === "light" ? "sun" : "moon"} className="h-4 w-4" />
                              {option.label}
                            </p>
                            <p className="text-xs text-[#5B6678]">{option.hint}</p>
                          </div>
                          {active && (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFB800] text-[#112138]">
                              <Icon name="check" className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>

              <section className={`${cardClass} divide-y divide-[#E5E8EF]`}>
                <SettingRow
                  title="Sidebar"
                  description="On a phone, open the menu with the button at the top left. This choice applies on a wider screen."
                >
                  <Segmented<boolean>
                    label="Sidebar"
                    value={isDesktopOpen}
                    onChange={setSidebarOpen}
                    options={[
                      { value: true, label: "Expanded" },
                      { value: false, label: "Collapsed" },
                    ]}
                  />
                </SettingRow>
                <SettingRow
                  title="Dashboard period"
                  description="The chart period selected when the dashboard opens."
                >
                  <select
                    aria-label="Dashboard period"
                    className={`${fieldClass} mt-0 min-w-[12rem]`}
                    value={period}
                    onChange={(event) => {
                      const next = event.target.value as DashboardPeriodPreference;
                      setPeriod(next);
                      localStorage.setItem(DASHBOARD_PERIOD_KEY, next);
                    }}
                  >
                    {PERIODS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </SettingRow>
              </section>
            </>
          )}

          {section === "System" && isSuperAdmin && <SystemSettingsTab />}

          {section === "About FilSched" && (
            <>
              <section className={cardClass}>
                <div className="flex items-center gap-4">
                  <img src={logo} alt="FilSched" className="h-16 w-16 rounded-2xl object-contain ring-1 ring-[#E5E8EF]" />
                  <div>
                    <h2 className="text-xl font-bold text-[#002583]">FilSched</h2>
                    <p className="text-sm text-[#5B6678]">
                      Vehicle and venue scheduling for Filamer Christian University
                    </p>
                  </div>
                </div>
                <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
                  {[
                    ["Application", "FilSched"],
                    ["System version", import.meta.env.VITE_APP_VERSION ?? "1.0.0"],
                    ["Used by", "Filamer Christian University"],
                  ].map(([term, detail]) => (
                    <div key={term} className="rounded-xl bg-[#F3F5F9] px-4 py-3">
                      <dt className="text-xs text-[#5B6678]">{term}</dt>
                      <dd className="mt-0.5 font-medium text-[#002583]">{detail}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className={`${cardClass} !p-2 sm:!p-3`}>
                {(
                  [
                    {
                      key: "help",
                      icon: "help",
                      title: "Help and support",
                      body: "For a locked account, a forgotten password, or a booking that will not move, contact the Super Admin or the university office that issued the account.",
                    },
                    {
                      key: "privacy",
                      icon: "lock",
                      title: "Privacy policy",
                      body: "FilSched keeps account details, booking requests, approval decisions, and signatures so the university can schedule venues and vehicles. Those records are available to the offices in the approval path. They are not published outside the system.",
                    },
                    {
                      key: "terms",
                      icon: "doc",
                      title: "Terms and conditions",
                      body: "Use FilSched for official university venue and vehicle requests. Enter accurate trip and event details. Approval follows the office sequence shown in the system. A saved e-signature is the signer’s confirmation of that decision.",
                    },
                  ] as const
                ).map((item) => {
                  const open = about === item.key;
                  return (
                    <div key={item.key} className="rounded-xl first:mt-0 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-[#E5E8EF]">
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setAbout(open ? null : item.key)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left transition hover:bg-[#F3F5F9] ${focusRing}`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F5F9] text-[#002583]">
                          <Icon name={item.icon} className="h-[18px] w-[18px]" />
                        </span>
                        <span className="flex-1 text-sm font-semibold text-[#002583]">{item.title}</span>
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={`h-4 w-4 text-[#8A97B8] transition ${open ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        >
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>
                      {open && (
                        <p className="px-3 pb-4 pl-[3.75rem] text-sm leading-relaxed text-[#5B6678]">{item.body}</p>
                      )}
                    </div>
                  );
                })}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}