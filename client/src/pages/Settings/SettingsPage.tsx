import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import logo from "../../assets/fs.png.png";
import { useSidebar } from "../../contexts/SidebarContext";
import SettingsService, {
  type AccountSecurity,
  type LoginSession,
} from "../../services/SettingsService";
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

const sections = ["Account & Security", "Appearance", "About FilSched"] as const;

const fieldClass =
  "mt-1 w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2 text-sm text-[#1B3A80] outline-none focus:ring-2 focus:ring-[#FFB800]";

const problem = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as {
    message?: string;
    errors?: Record<string, string[]>;
  };
  return data?.errors ? Object.values(data.errors).flat()[0] : data?.message || fallback;
};

export default function SettingsPage() {
  const { isDesktopOpen, setSidebarOpen } = useSidebar();
  const [section, setSection] = useState<(typeof sections)[number]>("Account & Security");
  const [account, setAccount] = useState<AccountSecurity | null>(null);
  const [sessions, setSessions] = useState<LoginSession[]>([]);
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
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

  const savePassword = async () => {
    setBusy(true);
    setError("");
    setMessage("");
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
    setError("");
    setMessage("");
    try {
      const response = await SettingsService.beginTwoFactor();
      setSecret(response.data.data.secret);
      setMessage("Add this key to an authenticator app, then enter its 6-digit code.");
    } catch (caught) {
      setError(problem(caught, "Two-factor authentication could not be started."));
    } finally {
      setBusy(false);
    }
  };

  const confirmTwoFactor = async () => {
    setBusy(true);
    setError("");
    setMessage("");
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
    setError("");
    setMessage("");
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

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header
        className="rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
        style={{ backgroundImage: "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)" }}
      >
        <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
          FilSched
        </p>
        <h1 className="mt-1 text-[32px] font-bold leading-[1.15]">System Settings</h1>
        <p className="mt-1 text-lg leading-tight text-white">
          Account security, appearance, and FilSched information.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {sections.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setSection(item)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              section === item ? "bg-[#002583] text-white" : "border border-[#E5E8EF] bg-white text-[#1B3A80]"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {message ? <p className="text-sm text-[#1F9D55]">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {section === "Account & Security" && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
            <h2 className="font-semibold text-[#002583]">Change password</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <label className="text-sm text-[#5B6678]">
                Current password
                <input type="password" className={fieldClass} value={password.current_password} onChange={(event) => setPassword({ ...password, current_password: event.target.value })} />
              </label>
              <label className="text-sm text-[#5B6678]">
                New password
                <input type="password" className={fieldClass} value={password.new_password} onChange={(event) => setPassword({ ...password, new_password: event.target.value })} />
              </label>
              <label className="text-sm text-[#5B6678]">
                Confirm new password
                <input type="password" className={fieldClass} value={password.new_password_confirmation} onChange={(event) => setPassword({ ...password, new_password_confirmation: event.target.value })} />
              </label>
            </div>
            <button type="button" disabled={busy} onClick={() => void savePassword()} className="mt-3 rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-bold text-[#112138] disabled:opacity-50">
              Save password
            </button>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
            <h2 className="font-semibold text-[#002583]">Two-factor authentication</h2>
            <p className="mt-1 text-sm text-[#5B6678]">
              {account?.two_factor_enabled
                ? "On. After your password, sign-in asks for the 6-digit code from your authenticator app."
                : account?.two_factor_pending
                  ? "Not finished. A setup key was created, but sign-in still uses only your password until you confirm a code."
                  : "Off. Sign-in uses only your email or username and password."}
            </p>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[#5B6678]">
              <li>Install an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.</li>
              <li>Press Enable 2FA. FilSched shows a setup key. This does not turn protection on yet.</li>
              <li>In the app, add an account by entering a key. Account name: your FilSched email. Issuer: FilSched. Type: time based.</li>
              <li>The app shows a 6-digit code that changes about every 30 seconds. Type the code on the screen into the box below and press Confirm and turn on.</li>
              <li>The next time you sign in, enter your password first. The page then asks for a new code from the same app. Keep your phone clock set automatically.</li>
            </ol>
            <p className="mt-3 text-sm text-[#5B6678]">
              Pressing Enable 2FA again replaces the key. The old entry in the app will stop matching, so add the new key before you confirm. Leave the FilSched entry in the app until you turn this off here with your password.
            </p>
            {!account?.two_factor_enabled && (
              <div className="mt-3 space-y-3">
                <button type="button" disabled={busy} onClick={() => void startTwoFactor()} className="rounded-lg border border-[#002583] px-4 py-2 text-sm font-semibold text-[#002583]">
                  Enable 2FA
                </button>
                {secret && (
                  <div>
                    <p className="text-sm text-[#002583]">Setup key</p>
                    <p className="mt-1 text-xs text-[#5B6678]">Type this into the authenticator app. Do not share it.</p>
                    <p className="mt-1 break-all rounded-lg bg-[#F3F5F9] px-3 py-2 font-mono text-sm">{secret}</p>
                    <label className="mt-3 block text-sm text-[#5B6678]">
                      Current 6-digit code from the app
                      <input className={fieldClass} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} />
                    </label>
                    <button type="button" disabled={busy || code.length !== 6} onClick={() => void confirmTwoFactor()} className="mt-3 rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-bold text-[#112138] disabled:opacity-50">
                      Confirm and turn on
                    </button>
                  </div>
                )}
              </div>
            )}
            {account?.two_factor_enabled && (
              <div className="mt-3">
                <p className="text-sm text-[#5B6678]">
                  To turn this off, enter your FilSched password. After it is off, you can delete the FilSched entry from the authenticator app.
                </p>
                <label className="mt-3 block text-sm text-[#5B6678]">
                  Current password
                  <input type="password" className={fieldClass} value={disablePassword} onChange={(event) => setDisablePassword(event.target.value)} />
                </label>
                <button type="button" disabled={busy} onClick={() => void disableTwoFactor()} className="mt-3 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600">
                  Disable 2FA
                </button>
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
            <h2 className="font-semibold text-[#002583]">Last login</h2>
            <p className="mt-1 text-sm text-[#5B6678]">{account?.last_login_at || "No sign-in has been recorded."}</p>
            <p className="mt-1 text-xs text-[#8A97B8]">Last activity {account?.last_activity_at || "—"}</p>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
            <h2 className="font-semibold text-[#002583]">Active sessions</h2>
            <ul className="mt-3 divide-y divide-[#E5E8EF]">
              {sessions.map((session) => (
                <li key={session.user_session_id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#002583]">
                      {session.current ? "This browser" : "Other session"} · {session.ip_address || "Unknown address"}
                    </p>
                    <p className="text-xs text-[#5B6678]">{session.user_agent || "Unknown device"}</p>
                    <p className="text-xs text-[#8A97B8]">{session.last_seen_at}</p>
                  </div>
                  {!session.current && (
                    <button
                      type="button"
                      className="text-xs font-semibold text-red-600"
                      onClick={() => void SettingsService.revokeSession(session.user_session_id).then(load)}
                    >
                      Sign out
                    </button>
                  )}
                </li>
              ))}
              {sessions.length === 0 && <li className="py-3 text-sm text-[#5B6678]">No sessions are recorded yet.</li>}
            </ul>
          </section>
        </div>
      )}

      {section === "Appearance" && (
        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
          <div>
            <h2 className="font-semibold text-[#002583]">Color mode</h2>
            <p className="mt-1 text-sm text-[#5B6678]">Light uses the pale blue page. Dark uses the deep navy page. The same blue and gold colors stay in both.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => setTheme("light")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${theme === "light" ? "bg-[#002583] text-white" : "border border-[#D5DBE6]"}`}>
                Light
              </button>
              <button type="button" onClick={() => setTheme("dark")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${theme === "dark" ? "bg-[#002583] text-white" : "border border-[#D5DBE6]"}`}>
                Dark
              </button>
            </div>
          </div>
          <div>
            <h2 className="font-semibold text-[#002583]">Sidebar</h2>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => setSidebarOpen(true)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${isDesktopOpen ? "bg-[#002583] text-white" : "border border-[#D5DBE6]"}`}>
                Expanded
              </button>
              <button type="button" onClick={() => setSidebarOpen(false)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${!isDesktopOpen ? "bg-[#002583] text-white" : "border border-[#D5DBE6]"}`}>
                Collapsed
              </button>
              <p className="mt-2 text-sm text-[#5B6678] sm:hidden">On a phone, open the menu with the button at the top left. This choice applies on a wider screen.</p>
            </div>
          </div>
          <div>
            <h2 className="font-semibold text-[#002583]">Dashboard preference</h2>
            <p className="mt-1 text-sm text-[#5B6678]">The chart period selected when the dashboard opens.</p>
            <select
              className={`${fieldClass} max-w-xs`}
              value={period}
              onChange={(event) => {
                const next = event.target.value as DashboardPeriodPreference;
                setPeriod(next);
                localStorage.setItem(DASHBOARD_PERIOD_KEY, next);
              }}
            >
              {PERIODS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </section>
      )}

      {section === "About FilSched" && (
        <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
          <div className="flex items-center gap-4">
            <img src={logo} alt="FilSched" className="h-14 w-14 rounded-xl object-contain" />
            <div>
              <h2 className="text-xl font-bold text-[#002583]">FilSched</h2>
              <p className="text-sm text-[#5B6678]">Vehicle and venue scheduling for Filamer Christian University</p>
            </div>
          </div>
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-[#5B6678]">Application</dt><dd className="font-medium text-[#002583]">FilSched</dd></div>
            <div><dt className="text-[#5B6678]">System version</dt><dd className="font-medium text-[#002583]">1.0.0</dd></div>
            <div><dt className="text-[#5B6678]">Development team</dt><dd className="font-medium text-[#002583]">FilSched, Filamer Christian University</dd></div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => setAbout("help")} className="rounded-lg border border-[#D5DBE6] px-3 py-2 text-sm font-semibold">Help and support</button>
            <button type="button" onClick={() => setAbout("privacy")} className="rounded-lg border border-[#D5DBE6] px-3 py-2 text-sm font-semibold">Privacy policy</button>
            <button type="button" onClick={() => setAbout("terms")} className="rounded-lg border border-[#D5DBE6] px-3 py-2 text-sm font-semibold">Terms and conditions</button>
          </div>
          {about === "help" && (
            <p className="mt-4 text-sm text-[#5B6678]">For a locked account, a forgotten password, or a booking that will not move, contact the Super Admin or the university office that issued the account.</p>
          )}
          {about === "privacy" && (
            <p className="mt-4 text-sm text-[#5B6678]">FilSched keeps account details, booking requests, approval decisions, and signatures so the university can schedule venues and vehicles. Those records are available to the offices in the approval path. They are not published outside the system.</p>
          )}
          {about === "terms" && (
            <p className="mt-4 text-sm text-[#5B6678]">Use FilSched for official university venue and vehicle requests. Enter accurate trip and event details. Approval follows the office sequence shown in the system. A saved e-signature is the signer’s confirmation of that decision.</p>
          )}
        </section>
      )}
    </div>
  );
}
