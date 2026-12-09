import { useEffect, useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { FiEye, FiEyeOff } from "react-icons/fi";
import AuthService from "../../services/AuthService";
import FloatingLabelInput from "../../components/Input/FloatingLabelInput";

type Channel = "email" | "phone";
type Step = "ask" | "code" | "password";

type RecoveryState = {
  resetId: string;
  expiresIn: number;
  resendsRemaining: number;
  grant?: string;
};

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

  useEffect(() => {
    if (secondsLeft <= 0 && cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft > 0, cooldown > 0]);

  const applyRecovery = (data: {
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
      setRecovery({
        resetId: data.reset_id,
        expiresIn: data.expires_in ?? 0,
        resendsRemaining: data.resends_remaining ?? 0,
        grant: data.grant ?? recovery?.grant,
      });
      setSecondsLeft(data.expires_in ?? 0);
    }
    setNotice(data.message ?? "");
    setError("");
  };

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

  const resend = async () => {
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
  };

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

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h2 className="text-sm font-bold text-[#123A8C]">Forgot password</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-[#7B8798]">
          Use the email or mobile number saved on the FilSched account. The sending mailbox is not the account. The code expires 60 seconds after it is sent.
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
          {cooldown > 0 ? ` Try again in ${clock(cooldown)}.` : ""}
        </p>
      )}
      {notice && !error && (
        <p className="rounded-xl bg-[#E3EBFF] px-3 py-2 text-sm leading-relaxed text-[#002583]">
          {notice}
        </p>
      )}

      {step === "ask" && (
        <form onSubmit={(event) => void requestCode(event)} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {([
              ["email", "Email"],
              ["phone", "Mobile number"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setChannel(value);
                  setCredential("");
                  setError("");
                }}
                className={`rounded-full px-3 py-2 text-xs font-bold ${
                  channel === value
                    ? "bg-[#16356F] text-white"
                    : "border border-[#D5DBE6] text-[#123A8C]"
                }`}
              >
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
          <button
            type="submit"
            disabled={submitting || cooldown > 0}
            className="w-full rounded-full bg-[#16356F] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Sending..." : cooldown > 0 ? `Wait ${clock(cooldown)}` : "Send code"}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={(event) => void verify(event)} className="space-y-4">
          <p className="text-center text-sm font-semibold text-[#123A8C]">
            {secondsLeft > 0 ? `Code expires in ${clock(secondsLeft)}` : "That code expired."}
          </p>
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
          <button
            type="submit"
            disabled={submitting || secondsLeft <= 0 || code.length !== 6}
            className="w-full rounded-full bg-[#16356F] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Checking..." : "Confirm code"}
          </button>
          {secondsLeft <= 0 && recovery && recovery.resendsRemaining > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void resend()}
              className="w-full rounded-full border border-[#16356F] px-5 py-3 text-sm font-bold text-[#16356F] disabled:opacity-60"
            >
              Resend code ({recovery.resendsRemaining} left)
            </button>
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
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide new password" : "Show new password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-3 z-20 -translate-y-1/2 text-[#5B6678] transition hover:text-[#16356F]"
            >
              {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
            </button>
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
            <button
              type="button"
              onClick={() => setShowConfirmation((current) => !current)}
              aria-label={showConfirmation ? "Hide confirmed password" : "Show confirmed password"}
              aria-pressed={showConfirmation}
              className="absolute top-1/2 right-3 z-20 -translate-y-1/2 text-[#5B6678] transition hover:text-[#16356F]"
            >
              {showConfirmation ? <FiEyeOff size={18} /> : <FiEye size={18} />}
            </button>
          </div>
          <button
            type="submit"
            disabled={submitting || password.length < 8 || password !== confirmation}
            className="w-full rounded-full bg-[#16356F] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Saving..." : "Save password"}
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={onCancel}
        className="w-full text-center text-xs font-semibold text-[#0B5FA5]"
      >
        Back to sign in
      </button>
    </div>
  );
}
