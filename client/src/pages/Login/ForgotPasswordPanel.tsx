import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { FiLock, FiMail } from "react-icons/fi";
import AuthService from "../../services/AuthService";
import FloatingLabelInput from "../../components/Input/FloatingLabelInput";
import {
  AuthAlert,
  AuthHeading,
  AuthLink,
  AuthPrimaryButton,
  EyeToggle,
  Requirement,
} from "./AuthUi";

type Step = "ask" | "sent" | "password";

const messageFrom = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data;
  return (
    data?.errors?.email?.[0] ??
    data?.errors?.password?.[0] ??
    data?.message ??
    fallback
  );
};

export default function ForgotPasswordPanel({
  onDone,
  onCancel,
  resetToken = "",
}: {
  onDone: (message: string) => void;
  onCancel: () => void;
  resetToken?: string;
}) {
  const [step, setStep] = useState<Step>(resetToken ? "password" : "ask");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void AuthService.emailVerificationCsrf().catch(() => {
      setError("The verification cookie could not be saved. Refresh the page and try again.");
    });
  }, []);

  const sendLink = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await AuthService.emailVerificationCsrf();
      await AuthService.sendPasswordResetLink(email.trim());
      setStep("sent");
    } catch (caught) {
      setError(messageFrom(caught, "The reset link could not be sent."));
    } finally {
      setSubmitting(false);
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!resetToken) return;
    setSubmitting(true);
    setError("");
    try {
      await AuthService.emailVerificationCsrf();
      const response = await AuthService.completePasswordResetLink(
        resetToken,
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
    <div className="space-y-5">
      <AuthHeading
        icon={step === "password" ? <FiLock size={22} /> : <FiMail size={22} />}
        title={
          step === "password"
            ? "Set a new password"
            : step === "sent"
              ? "Check your email"
              : "Forgot password?"
        }
      >
        {step === "password"
          ? "Choose a password you have not used on this account before. This link works once."
          : step === "sent"
            ? `A reset link was sent to ${email}. It expires in 15 minutes. Open it on this site to choose a new password.`
            : "Enter the email saved on your FilSched account. We will send a link to choose a new password."}
      </AuthHeading>

      {error && <AuthAlert tone="error">{error}</AuthAlert>}

      {step === "ask" && (
        <form onSubmit={(event) => void sendLink(event)} className="space-y-4">
          <FloatingLabelInput
            name="email"
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            autoFocus
          />
          <AuthPrimaryButton type="submit" disabled={submitting}>
            {submitting ? "Sending..." : "Send reset link"}
          </AuthPrimaryButton>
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
            <EyeToggle
              shown={showConfirmation}
              onToggle={() => setShowConfirmation((current) => !current)}
              label="confirmed password"
            />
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
