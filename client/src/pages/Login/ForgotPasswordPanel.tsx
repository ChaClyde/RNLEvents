import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { FiClock, FiKey, FiLock, FiMail, FiSmartphone } from "react-icons/fi";
import AuthService from "../../services/AuthService";
import FloatingLabelInput from "../../components/Input/FloatingLabelInput";
import {
  AuthAlert,
  AuthHeading,
  AuthLink,
  AuthPrimaryButton,
  AuthSecondaryButton,
  EyeToggle,
  Requirement,
  StepIndicator,
} from "./AuthUi";

type Channel = "email" | "phone";
type Step = "ask" | "code" | "password";

type RecoveryState = {
  resetId: string;
  expiresIn: number;
  resendsRemaining: number;
  grant?: string;
};

const STEP_LABELS = ["Find account", "Verify", "New password"] as const;
const STEP_INDEX: Record<Step, number> = { ask: 0, code: 1, password: 2 };

const clock = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
};

const messageFrom = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data;
  return (
    data?.errors?.credential?.[0] ??
    data?.errors?.code?.[0] ??
    data?.errors?.password?.[0] ??
    data?.message ??
    fallback
  );
};

export default function ForgotPasswordPanel({
  onDone,
  onCancel,
}: {
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const [channel, setChannel] = useState<Channel>("email");
  const [credential, setCredential] = useState("");
  const [step, setStep] = useState<Step>("ask");
  const [recovery, setRecovery] = useState<RecoveryState | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const cooldownStarted = useRef("");

  const countingDown = secondsLeft > 0 || cooldown > 0;

  useEffect(() => {
    if (!countingDown) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countingDown]);

  const applyRecovery = useCallback((data: {
    reset_id?: string | null;
    expires_in?: number;
    resends_remaining?: number;
    cooldown_seconds?: number;
    grant?: string;
    message?: string;
  }) => {
    if (data.cooldown_seconds && data.cooldown_seconds > 0) {
      setCooldown(data.cooldown_seconds);
      setSecondsLeft(0);
      setRecovery(null);
      setStep("ask");
      setNotice("");
      setError(data.message ?? "Too many codes were requested. Wait before trying again.");
      return;
    }

    if (data.reset_id) {
      const resetId = data.reset_id;
      setRecovery((current) => ({
        resetId,
        expiresIn: data.expires_in ?? 0,
        resendsRemaining: data.resends_remaining ?? 0,
        grant: data.grant ?? current?.grant,
      }));
      setSecondsLeft(data.expires_in ?? 0);
    }
    setNotice(data.message ?? "");
    setError("");
  }, []);

  const requestCode = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await AuthService.csrf();
      const response = await AuthService.forgotPassword(channel, credential.trim());
      applyRecovery(response.data);
      if (!response.data.cooldown_seconds) setStep("code");
    } catch (caught) {
      if (isAxiosError(caught) && caught.response?.status === 429) {
        applyRecovery(caught.response.data ?? {});
      } else {
        setError(messageFrom(caught, "The code could not be sent."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resend = useCallback(async () => {
    if (!recovery || secondsLeft > 0 || cooldown > 0) return;
    setSubmitting(true);
    setError("");
    try {
      await AuthService.csrf();
      const response = await AuthService.resendPasswordCode(recovery.resetId);
      applyRecovery(response.data);
      setCode("");
      if (!response.data.cooldown_seconds) setStep("code");
    } catch (caught) {
      if (isAxiosError(caught) && caught.response?.status === 429) {
        applyRecovery(caught.response.data ?? {});
      } else {
        setError(messageFrom(caught, "A new code could not be sent."));
      }
    } finally {
      setSubmitting(false);
    }
  }, [applyRecovery, cooldown, recovery, secondsLeft]);

  useEffect(() => {
    if (
      step !== "code" ||
      !recovery ||
      secondsLeft > 0 ||
      recovery.resendsRemaining > 0 ||
      cooldown > 0 ||
      cooldownStarted.current === recovery.resetId
    ) {
      return;
    }

    cooldownStarted.current = recovery.resetId;
    void resend();
  }, [cooldown, recovery, resend, secondsLeft, step]);

  const verify = async (event: FormEvent) => {
    event.preventDefault();
    if (!recovery || secondsLeft <= 0) return;
    setSubmitting(true);
    setError("");
    try {
      await AuthService.csrf();
      const response = await AuthService.verifyPasswordCode(recovery.resetId, code);
      applyRecovery(response.data);
      setStep("password");
    } catch (caught) {
      if (isAxiosError(caught) && caught.response?.status === 429) {
        applyRecovery(caught.response.data ?? {});
      } else {
        setError(messageFrom(caught, "That code could not be checked."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!recovery?.grant) return;
    setSubmitting(true);
    setError("");
    try {
      await AuthService.csrf();
      const response = await AuthService.resetPassword(
        recovery.resetId,
        recovery.grant,
        password,
        confirmation,
      );
      onDone(response.data.message ?? "Password updated. Sign in with the new password.");
    } catch (caught) {
      setError(messageFrom(caught, "The password could not be updated."));
    } finally {
      setSubmitting(false);
    }
  };

  const total = recovery?.expiresIn || 60;
  const timerWidth = Math.min(100, Math.max(0, (secondsLeft / total) * 100));

  const headings: Record<Step, { title: string; text: string }> = {
    ask: {
      title: "Forgot password?",
      text: "Use the email or mobile number saved on your FilSched account. The code expires 60 seconds after it is sent.",
    },
    code: {
      title: "Enter the code",
      text: `We sent a 6-digit code to your ${channel === "email" ? "email" : "mobile number"}.`,
    },
    password: {
      title: "Set a new password",
      text: "Choose a password you have not used on this account before.",
    },
  };

  return (
    <div className="space-y-5">
      <StepIndicator labels={STEP_LABELS} current={STEP_INDEX[step]} />

      <AuthHeading
        icon={step === "password" ? <FiLock size={22} /> : <FiKey size={22} />}
        title={headings[step].title}
      >
        {headings[step].text}
      </AuthHeading>

      {error && (
        <AuthAlert tone="error">
          {error}
          {cooldown > 0 ? ` Try again in ${clock(cooldown)}.` : ""}
        </AuthAlert>
      )}
      {notice && !error && <AuthAlert tone="info">{notice}</AuthAlert>}

      {step === "ask" && (
        <form onSubmit={(event) => void requestCode(event)} className="space-y-4">
          <div role="group" aria-label="Recovery method" className="grid grid-cols-2 gap-1 rounded-full bg-[#F3F6FB] p-1">
            {([
              ["email", "Email", <FiMail key="m" size={14} />],
              ["phone", "Mobile number", <FiSmartphone key="p" size={14} />],
            ] as const).map(([value, label, icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={channel === value}
                onClick={() => {
                  setChannel(value);
                  setCredential("");
                  setError("");
                }}
                className={`flex items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] ${
                  channel === value
                    ? "bg-[#16356F] text-white shadow-sm"
                    : "text-[#123A8C] hover:bg-white"
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
          <FloatingLabelInput
            name="credential"
            label={channel === "email" ? "Email" : "Mobile number"}
            type={channel === "email" ? "email" : "text"}
            value={credential}
            onChange={(event) => setCredential(event.target.value)}
            required
            autoFocus
          />
          <AuthPrimaryButton type="submit" disabled={submitting || cooldown > 0}>
            {submitting ? "Sending..." : cooldown > 0 ? `Wait ${clock(cooldown)}` : "Send code"}
          </AuthPrimaryButton>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={(event) => void verify(event)} className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-[#123A8C]">
                <FiClock size={14} />
                {secondsLeft > 0 ? "Code expires in" : "That code expired."}
              </span>
              {secondsLeft > 0 && <span className="tabular-nums text-[#16356F]">{clock(secondsLeft)}</span>}
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E5E8EF]">
              <div
                className={`h-full rounded-full transition-all duration-1000 ease-linear ${
                  secondsLeft <= 10 ? "bg-red-400" : "bg-[#1C8AD4]"
                }`}
                style={{ width: `${timerWidth}%` }}
              />
            </div>
          </div>

          <FloatingLabelInput
            name="code"
            label="6-digit code"
            type="text"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            required
            autoFocus
            disabled={secondsLeft <= 0}
          />
          <AuthPrimaryButton
            type="submit"
            disabled={submitting || secondsLeft <= 0 || code.length !== 6}
          >
            {submitting ? "Checking..." : "Confirm code"}
          </AuthPrimaryButton>
          {secondsLeft <= 0 && recovery && recovery.resendsRemaining > 0 && (
            <AuthSecondaryButton type="button" disabled={submitting} onClick={() => void resend()}>
              Resend code ({recovery.resendsRemaining} left)
            </AuthSecondaryButton>
          )}
          {secondsLeft <= 0 && recovery && recovery.resendsRemaining === 0 && (
            <p className="text-center text-xs text-[#7B8798]">
              The resend limit is 3. Requesting another code starts a 5-minute wait.
            </p>
          )}
        </form>
      )}

      {step === "password" && (
        <form onSubmit={(event) => void savePassword(event)} className="space-y-4">
          <div className="relative">
            <FloatingLabelInput
              name="password"
              label="New password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              inputClassName="pr-11"
              required
              autoFocus
            />
            <EyeToggle shown={showPassword} onToggle={() => setShowPassword((current) => !current)} label="new password" />
          </div>
          <div className="relative">
            <FloatingLabelInput
              name="password_confirmation"
              label="Confirm new password"
              type={showConfirmation ? "text" : "password"}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              inputClassName="pr-11"
              required
            />
            <EyeToggle shown={showConfirmation} onToggle={() => setShowConfirmation((current) => !current)} label="confirmed password" />
          </div>

          <ul className="space-y-1.5 rounded-xl bg-[#F3F6FB] px-4 py-3">
            <Requirement ok={password.length >= 8}>At least 8 characters</Requirement>
            <Requirement ok={password.length > 0 && password === confirmation}>Both passwords match</Requirement>
          </ul>

          <AuthPrimaryButton
            type="submit"
            disabled={submitting || password.length < 8 || password !== confirmation}
          >
            {submitting ? "Saving..." : "Save password"}
          </AuthPrimaryButton>
        </form>
      )}

      <div className="text-center">
        <AuthLink type="button" onClick={onCancel}>
          Back to sign in
        </AuthLink>
      </div>
    </div>
  );
}