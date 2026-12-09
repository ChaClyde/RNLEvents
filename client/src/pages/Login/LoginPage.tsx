import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  FiArrowRight,
  FiArrowUpRight,
  FiCalendar,
  FiCheckSquare,
  FiEye,
  FiEyeOff,
  FiLogIn,
  FiMapPin,
} from "react-icons/fi";

import { useAuth } from "../../contexts/AuthContext";
import FloatingLabelInput from "../../components/Input/FloatingLabelInput";
import AxiosInstance from "../../services/AxiosInstance";
import ForgotPasswordPanel from "./ForgotPasswordPanel";

// Same logo file as the header: client/src/assets/fs.png
import logo from "../../assets/fs.png.png";

const BACKGROUND_IMAGE = "/campus.jpg";

type FeaturedBooking = {
  id: number;
  venue: string;
  pic: string;
};

const STEPS = [
  { label: "Sign In", icon: FiLogIn },
  { label: "Book", icon: FiCalendar },
  { label: "Get Approved", icon: FiCheckSquare },
];

const PRIVACY_ACK_KEY = "filsched-privacy-ack";

const LoginPage = () => {
  const { login, confirmTwoFactor } = useAuth();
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
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#EAF4FB]">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[#E7F2FA]" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-cover opacity-40"
        style={{
          backgroundImage: `url(${BACKGROUND_IMAGE})`,
          backgroundPosition: "center 68%",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#E8F3FB]/70"
      />

      {/* HEADER */}
      <header className="relative z-20 flex items-center justify-between px-8 pt-7 sm:px-14">
        <div className="flex flex-1 items-center gap-5">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="FilSched logo"
              className="h-11 w-11 select-none rounded-xl bg-[#05070C] object-cover brightness-75 contrast-125"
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

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowHelp((value) => !value)}
            aria-label="Help"
            aria-expanded={showHelp}
            className="ml-4 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8EB4DE] text-lg font-bold text-white shadow-sm ring-4 ring-white/70 transition hover:bg-[#2F63D4]"
          >
            ?
          </button>

          {showHelp && (
            <div className="absolute right-0 top-12 z-20 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E5E8EF] bg-white p-4 text-sm text-[#5B6678] shadow-lg">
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
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-8 py-8 sm:px-14 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Left: headline + booked events */}
        <section>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            <span className="block text-[#0C2F86]">WELCOME TO THE</span>
            <span className="block text-[#1C8AD4]">FILSCHED PORTAL</span>
          </h1>

          <p className="mt-4 max-w-md text-[13px] leading-relaxed text-[#5C6B80]">
            Reserve campus venues and vehicles in one place. Submit a request,
            follow its approval, and see what is already scheduled.
          </p>

          {featuredBookings.length > 0 && (
            <div className="mt-8 hidden max-w-lg sm:block">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#7B8798]">
                Booked events
              </p>

              <ul className="space-y-3">
                {featuredBookings.map((booking) => (
                  <li
                    key={booking.id}
                    className="flex items-center gap-4 rounded-2xl bg-white px-4 py-3.5 shadow-[0_8px_24px_rgba(18,58,140,0.08)]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3F6FB] text-[#1B4F9C]">
                      <FiMapPin size={18} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold uppercase tracking-wide text-[#123A8C]">
                        {booking.venue}
                      </p>
                      <p className="truncate text-xs text-[#7B8798]">
                        PIC: {booking.pic || "Not assigned"}
                      </p>
                    </div>

                    <FiArrowUpRight className="shrink-0 text-[#1C8AD4]" size={18} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Right: sign-in card */}
        <section className="w-full max-w-[380px] justify-self-center rounded-[28px] bg-white px-7 py-7 shadow-[0_16px_40px_rgba(18,58,140,0.12)] lg:justify-self-end">
          <div className="text-center">
            <h2 className="text-sm font-bold text-[#123A8C]">
              Welcome to FilSched
            </h2>
            <p className="mt-1 text-[11px] text-[#7B8798]">
              Vehicle &amp; Venue Scheduling System
            </p>
          </div>

          <hr className="my-5 border-[#E5E8EF]" />

          {forgotPassword ? (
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
            {resetNotice && (
              <p className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                {resetNotice}
              </p>
            )}

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}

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
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute top-1/2 right-3 z-20 -translate-y-1/2 text-[#5B6678] transition hover:text-[#16356F]"
              >
                {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
              </button>
            </div>

            {challenge && (
              <div className="space-y-2">
                <p className="rounded-xl bg-[#E3EBFF] px-3 py-2 text-sm leading-relaxed text-[#002583]">
                  Password accepted. Open the authenticator app, find FilSched, and type the 6-digit code it shows right now. The code changes about every 30 seconds. This step stays open for 5 minutes, so a wrong code can be tried again with the newest one.
                </p>
                <FloatingLabelInput
                  name="code"
                  label="6-digit authenticator code"
                  type="text"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  required
                />
                <button
                  type="button"
                  className="text-xs font-semibold text-[#0B5FA5]"
                  onClick={() => {
                    setChallenge("");
                    setCode("");
                    setError("");
                  }}
                >
                  Start sign-in again
                </button>
              </div>
            )}

            {!challenge && (
              <button
                type="button"
                onClick={() => {
                  setForgotPassword(true);
                  setError("");
                  setResetNotice("");
                }}
                className="w-full text-center text-xs font-semibold text-[#0B5FA5]"
              >
                Forgot password?
              </button>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-between rounded-full bg-[#16356F] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(22,53,111,0.28)] transition hover:bg-[#10284F] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <span className="flex items-center gap-3">
                <FiLogIn size={18} />
                {submitting ? "Signing in..." : challenge ? "Confirm code" : "Sign in to FilSched"}
              </span>
              <FiArrowRight size={20} />
            </button>

            <p className="px-2 text-center text-[11px] leading-snug text-[#5B6678]">
              Access FilSched using the account credentials provided by the
              university.
            </p>
          </form>
          )}

          <hr className="my-5 border-[#E5E8EF]" />

          <div>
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
                    <FiArrowRight
                      className="mb-4 shrink-0 text-[#9AA9C2]"
                      size={16}
                    />
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      {privacyOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-hidden bg-[#0B2A5B]/20 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-title"
            className="w-full max-w-lg rounded-[28px] border-[3px] border-[#2F6FE4] bg-white px-8 py-7 text-center shadow-xl"
          >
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

            <div className="mt-4 space-y-3 text-left text-[13px] leading-snug text-[#3F4A5A]">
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
              className="mx-auto mt-5 block w-4/5 rounded-full bg-linear-to-b from-[#2A62C8] to-[#1A4CA8] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-110"
            >
              I Understand &amp; Agree
            </button>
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
