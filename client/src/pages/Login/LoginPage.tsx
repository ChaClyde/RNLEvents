import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  FiArrowRight,
  FiArrowUpRight,
  FiCalendar,
  FiCheckSquare,
  FiLogIn,
  FiMapPin,
  FiMoon,
  FiShield,
  FiSun,
  FiUser,
  FiUserPlus,
} from "react-icons/fi";

import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../Settings/preferences";
import FloatingLabelInput from "../../components/Input/FloatingLabelInput";
import AxiosInstance from "../../services/AxiosInstance";
import ForgotPasswordPanel from "./ForgotPasswordPanel";
import RegisterAccountPanel from "./RegisterAccountPanel";
import {
  AuthAlert,
  AuthLink,
  AuthPrimaryButton,
  AuthSecondaryButton,
  EyeToggle,
} from "./AuthUi";

// Same logo file as the header: client/src/assets/fs.png
import logo from "../../assets/fs.png.png";

const BACKGROUND_IMAGE = "/campus.jpg";

type FeaturedBooking = {
  id: number;
  venue: string;
  pic: string;
};

const STEPS = [
  { label: "Sign In", hint: "Use your university account", icon: FiLogIn },
  { label: "Book", hint: "Pick a venue or vehicle", icon: FiCalendar },
  { label: "Get Approved", hint: "Track your request", icon: FiCheckSquare },
];

const PRIVACY_ACK_KEY = "filsched-privacy-ack";

const LoginPage = () => {
  const { login, confirmTwoFactor } = useAuth();
  const [theme, setTheme] = useTheme();
  const [loginValue, setLoginValue] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [privacyOpen, setPrivacyOpen] = useState(
    () => sessionStorage.getItem(PRIVACY_ACK_KEY) !== "1",
  );
  const [forgotPassword, setForgotPassword] = useState(false);
  const [createAccount, setCreateAccount] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const [featuredBookings, setFeaturedBookings] = useState<FeaturedBooking[]>([]);

  useEffect(() => {
    let active = true;

    AxiosInstance.get<{ data: FeaturedBooking[] }>("/login/booked-events")
      .then((response) => {
        if (active) setFeaturedBookings(response.data.data ?? []);
      })
      .catch(() => {
        if (active) setFeaturedBookings([]);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (challenge) {
        await confirmTwoFactor(challenge, code.trim());
        return;
      }
      const result = await login({ login: loginValue.trim(), password });
      if (result.two_factor_required) {
        setChallenge(result.challenge);
        setError("");
      }
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 422) {
        setError(
          err.response.data?.errors?.code?.[0] ??
            err.response.data?.errors?.login?.[0] ??
            err.response.data?.message ??
            "Invalid credentials.",
        );
      } else if (isAxiosError(err) && err.response?.status === 403) {
        setError(
          err.response.data?.message ??
            "This account is inactive. Contact an administrator.",
        );
      } else if (isAxiosError(err) && err.response?.status === 429) {
        setError("Too many sign-in attempts. Wait a minute, then try again.");
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onPanel = createAccount || forgotPassword;

  return (
    <div className="login-page relative flex min-h-screen flex-col overflow-hidden bg-[#EAF4FB]">
      <div aria-hidden className="login-base pointer-events-none absolute inset-0 bg-[#E7F2FA]" />
      <div
        aria-hidden
        className="login-photo pointer-events-none absolute inset-0 bg-cover opacity-40"
        style={{
          backgroundImage: `url(${BACKGROUND_IMAGE})`,
          backgroundPosition: "center 68%",
        }}
      />
      <div
        aria-hidden
        className="login-veil pointer-events-none absolute inset-0 bg-linear-to-br from-[#E8F3FB]/90 via-[#E8F3FB]/70 to-white/60"
      />

      {/* HEADER */}
      <header className="relative z-20 flex items-center justify-between px-4 pt-6 sm:px-14">
        <div className="flex flex-1 items-center gap-5">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="FilSched logo"
              className="h-11 w-11 select-none rounded-xl bg-[#05070C] object-cover brightness-75 contrast-125 shadow-md"
              draggable={false}
            />
            <span className="text-[1.35rem] font-extrabold uppercase tracking-[0.08em] text-[#123A8C]">
              FilSched
            </span>
          </div>

          <span
            aria-hidden
            className="hidden h-px flex-1 bg-linear-to-r from-[#7EA6D6] to-transparent sm:block"
          />
        </div>

        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8EB4DE] text-white shadow-sm ring-4 ring-white/70 transition hover:bg-[#2F63D4] focus-visible:outline-none focus-visible:ring-[#1C8AD4]"
          >
            {theme === "dark" ? <FiSun size={16} /> : <FiMoon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setShowHelp((value) => !value)}
            aria-label="Help"
            aria-expanded={showHelp}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8EB4DE] text-lg font-bold text-white shadow-sm ring-4 ring-white/70 transition hover:bg-[#2F63D4] focus-visible:outline-none focus-visible:ring-[#1C8AD4]"
          >
            ?
          </button>

          {showHelp && (
            <div className="absolute right-0 top-12 z-20 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E5E8EF] bg-white p-4 text-sm text-[#5B6678] shadow-lg">
              <p className="font-semibold text-[#002583]">Need help?</p>
              <p className="mt-1">
                Use the email or username given to you by the university. If you
                can't sign in, contact your system administrator.
              </p>
            </div>
          )}
        </div>
      </header>

      {/* MAIN */}
      <main
        className={`relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-8 sm:px-14 ${
          createAccount ? "lg:grid-cols-1" : "lg:grid-cols-[1.1fr_0.9fr]"
        }`}
      >
        {/* Left: headline, steps, booked events (hidden while registering so the form has room) */}
        <section className={createAccount ? "hidden" : undefined}>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#16356F] shadow-sm ring-1 ring-white">
            <span className="h-2 w-2 rounded-full bg-[#1C8AD4]" />
            Vehicle &amp; Venue Scheduling
          </span>

          <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            <span className="block text-[#0C2F86]">WELCOME TO THE</span>
            <span className="block bg-linear-to-r from-[#1C8AD4] to-[#123A8C] bg-clip-text text-transparent">
              FILSCHED PORTAL
            </span>
          </h1>

          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#5C6B80]">
            Reserve campus venues and vehicles in one place. Submit a request,
            follow its approval, and see what is already scheduled.
          </p>

          <ol className="mt-7 hidden max-w-xl grid-cols-3 gap-3 lg:grid">
            {STEPS.map((step, index) => (
              <li
                key={step.label}
                className="rounded-2xl bg-white/80 p-4 shadow-[0_8px_24px_rgba(18,58,140,0.08)] ring-1 ring-white backdrop-blur"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3EBFF] text-[#16356F]">
                  <step.icon size={16} />
                </span>
                <p className="mt-3 text-xs font-bold text-[#123A8C]">
                  {index + 1}. {step.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#7B8798]">{step.hint}</p>
              </li>
            ))}
          </ol>

          {featuredBookings.length > 0 && (
            <div className="mt-8 hidden max-w-xl sm:block">
              <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#7B8798]">
                <FiCalendar size={13} />
                Booked events
              </p>

              <ul className="space-y-3">
                {featuredBookings.map((booking) => (
                  <li
                    key={booking.id}
                    className="flex items-center gap-4 rounded-2xl bg-white/90 px-4 py-3.5 shadow-[0_8px_24px_rgba(18,58,140,0.08)] ring-1 ring-white transition hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(18,58,140,0.14)]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3EBFF] text-[#1B4F9C]">
                      <FiMapPin size={18} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold uppercase tracking-wide text-[#123A8C]">
                        {booking.venue}
                      </p>
                      <p className="flex items-center gap-1.5 truncate text-xs text-[#7B8798]">
                        <FiUser size={12} className="shrink-0" />
                        PIC: {booking.pic || "Not assigned"}
                      </p>
                    </div>

                    <span className="hidden shrink-0 rounded-full bg-green-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-green-700 sm:inline">
                      Booked
                    </span>
                    <FiArrowUpRight className="shrink-0 text-[#1C8AD4]" size={18} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Right: auth card */}
        <section
          className={`w-full justify-self-center overflow-hidden rounded-[28px] bg-white/95 shadow-[0_20px_50px_rgba(18,58,140,0.16)] ring-1 ring-white backdrop-blur ${
            createAccount ? "max-w-3xl" : "max-w-[400px] lg:justify-self-end"
          }`}
        >
          <div aria-hidden className="h-1.5 bg-linear-to-r from-[#123A8C] via-[#1C8AD4] to-[#7EA6D6]" />

          <div className={createAccount ? "p-3 sm:p-4" : "px-6 py-7 sm:px-8"}>
            {createAccount ? (
              <RegisterAccountPanel
                onCancel={() => {
                  setCreateAccount(false);
                  setError("");
                }}
                onDone={(message) => {
                  setCreateAccount(false);
                  setResetNotice(message);
                  setError("");
                  setPassword("");
                }}
              />
            ) : forgotPassword ? (
              <ForgotPasswordPanel
                onCancel={() => {
                  setForgotPassword(false);
                  setError("");
                }}
                onDone={(message) => {
                  setForgotPassword(false);
                  setResetNotice(message);
                  setError("");
                  setPassword("");
                }}
              />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-[#123A8C] to-[#1C8AD4] text-white shadow-[0_8px_18px_rgba(18,58,140,0.28)]">
                    <FiLogIn size={22} />
                  </span>
                  <h2 className="mt-3 text-xl font-extrabold tracking-tight text-[#123A8C]">
                    Welcome back
                  </h2>
                  <p className="mt-1 text-xs text-[#7B8798]">
                    Sign in to the Vehicle &amp; Venue Scheduling System
                  </p>
                </div>

                {resetNotice && <AuthAlert tone="success">{resetNotice}</AuthAlert>}
                {error && <AuthAlert tone="error">{error}</AuthAlert>}

                <FloatingLabelInput
                  name="login"
                  label="Email or username"
                  type="text"
                  value={loginValue}
                  onChange={(event) => setLoginValue(event.target.value)}
                  required
                />

                <div className="relative">
                  <FloatingLabelInput
                    name="password"
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    inputClassName="pr-11"
                    required
                  />
                  <EyeToggle
                    shown={showPassword}
                    onToggle={() => setShowPassword((current) => !current)}
                    label="password"
                  />
                </div>

                {challenge && (
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 rounded-xl bg-[#E3EBFF] px-3.5 py-3 text-sm leading-relaxed text-[#002583]">
                      <FiShield className="mt-0.5 shrink-0" size={18} />
                      <p>
                        Password accepted. Open the authenticator app, find FilSched, and type the 6-digit code it shows right now. The code changes about every 30 seconds. This step stays open for 5 minutes, so a wrong code can be tried again with the newest one.
                      </p>
                    </div>
                    <FloatingLabelInput
                      name="code"
                      label="6-digit authenticator code"
                      type="text"
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      required
                    />
                    <AuthLink
                      type="button"
                      onClick={() => {
                        setChallenge("");
                        setCode("");
                        setError("");
                      }}
                    >
                      Start sign-in again
                    </AuthLink>
                  </div>
                )}

                {!challenge && (
                  <div className="-mt-1 text-right">
                    <AuthLink
                      type="button"
                      onClick={() => {
                        setForgotPassword(true);
                        setError("");
                        setResetNotice("");
                      }}
                    >
                      Forgot password?
                    </AuthLink>
                  </div>
                )}

                <AuthPrimaryButton type="submit" disabled={submitting} icon={<FiLogIn size={18} />}>
                  {submitting ? "Signing in..." : challenge ? "Confirm code" : "Sign in to FilSched"}
                </AuthPrimaryButton>

                <p className="px-2 text-center text-[11px] leading-snug text-[#5B6678]">
                  Access FilSched using the account credentials provided by the
                  university.
                </p>

                <div className="flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-[#E5E8EF]" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9AA9C2]">
                    New here?
                  </span>
                  <span className="h-px flex-1 bg-[#E5E8EF]" />
                </div>

                <AuthSecondaryButton
                  type="button"
                  icon={<FiUserPlus size={16} />}
                  onClick={() => {
                    setCreateAccount(true);
                    setError("");
                    setResetNotice("");
                  }}
                >
                  Create an account
                </AuthSecondaryButton>
              </form>
            )}

            {/* Compact steps for small screens (desktop shows them beside the card) */}
            {!onPanel && (
              <div className="mt-6 border-t border-[#E5E8EF] pt-5 lg:hidden">
                <p className="text-xs font-bold text-[#123A8C]">How it works?</p>

                <ol className="mt-3 flex items-center justify-between">
                  {STEPS.map((step, index) => (
                    <li key={step.label} className="flex items-center gap-3">
                      <div className="flex flex-col items-center gap-1.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F4F7FB] text-[#16356F]">
                          <step.icon size={16} />
                        </span>
                        <span className="text-[11px] font-semibold text-[#16356F]">
                          {step.label}
                        </span>
                      </div>

                      {index < STEPS.length - 1 && (
                        <FiArrowRight className="mb-4 shrink-0 text-[#9AA9C2]" size={16} />
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </section>
      </main>

      {privacyOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0B2A5B]/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-title"
            className="my-auto w-full max-w-lg overflow-hidden rounded-[28px] bg-white text-center shadow-2xl ring-1 ring-[#2F6FE4]/30"
          >
            <div aria-hidden className="h-1.5 bg-linear-to-r from-[#123A8C] via-[#1C8AD4] to-[#7EA6D6]" />

            <div className="px-6 pb-7 pt-6 sm:px-8">
              <svg viewBox="0 0 48 48" className="mx-auto h-12 w-12" aria-hidden="true">
                <path
                  fill="#1D4ED8"
                  d="M24 3.5 8 10.2v12.4c0 9.4 6.4 17.8 16 20.4 9.6-2.6 16-11 16-20.4V10.2L24 3.5z"
                />
                <rect x="18" y="22" width="12" height="10" rx="2" fill="#fff" />
                <path
                  d="M21 22v-2.2a3 3 0 0 1 6 0V22"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
              <h2 id="privacy-title" className="mt-3 text-xl font-bold text-[#123A9A]">
                Data Privacy Notice
              </h2>
              <p className="mt-1 text-xs font-medium text-[#6B7280]">
                Republic Act No.10173 (Data Privacy Act of 2012)
              </p>

              <div className="mt-4 max-h-[45vh] space-y-3 overflow-y-auto rounded-2xl bg-[#F3F6FB] p-4 text-left text-[13px] leading-snug text-[#3F4A5A]">
                <p>
                  <span className="font-bold text-[#123A9A]">
                    Filamer Christian University, Inc.
                  </span>{" "}
                  is committed to protecting your personal information in
                  accordance with the{" "}
                  <span className="font-bold text-[#123A9A]">
                    Data Privacy Act of 2012 (RA 10173)
                  </span>
                  .
                </p>
                <p>
                  FilSched collects and processes necessary information, such as
                  your name, school-provided account details, contact information,
                  event details, and reservation records, for account
                  verification, event scheduling, and venue management.
                </p>
                <p>
                  Your information will only be accessed by authorized university
                  personnel and used for legitimate university-related purposes,
                  with appropriate security measures in place.
                </p>
                <p>
                  Under the Data Privacy Act, you have the right to be informed,
                  access and correct your personal information, and exercise other
                  rights provided by law.
                </p>
                <p>
                  For privacy concerns, please contact the University&apos;s
                  designated Data Protection Officer through official university
                  channels.
                </p>
                <p>
                  By proceeding, you acknowledge that you have read and understood
                  this Privacy Notice.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  sessionStorage.setItem(PRIVACY_ACK_KEY, "1");
                  setPrivacyOpen(false);
                }}
                className="mx-auto mt-5 block w-full rounded-full bg-linear-to-b from-[#2A62C8] to-[#1A4CA8] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] focus-visible:ring-offset-2 sm:w-4/5"
              >
                I Understand &amp; Agree
              </button>
            </div>
          </section>
        </div>
      )}

      {/* FOOTER */}
      <footer className="relative z-10 px-6 pb-6 pt-2 text-center text-[11px] leading-relaxed text-[#5C6B80]">
        <p>
          <span className="font-semibold text-[#123A8C]">
            Filamer Christian University, Inc.
          </span>{" "}
          Roxas City, Roxas Avenue, Capiz, 5800 Philippines
        </p>
        <p>© {new Date().getFullYear()} Filamer Christian University, Inc. All rights reserved</p>
      </footer>
    </div>
  );
};

export default LoginPage;