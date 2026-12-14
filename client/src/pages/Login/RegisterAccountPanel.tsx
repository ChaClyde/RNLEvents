import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { isAxiosError } from "axios";
import {
  FiAtSign,
  FiBriefcase,
  FiChevronDown,
  FiCopy,
  FiHome,
  FiLock,
  FiMail,
  FiPhone,
  FiRefreshCw,
  FiRotateCcw,
  FiShield,
  FiUser,
  FiUserPlus,
} from "react-icons/fi";

import AxiosInstance from "../../services/AxiosInstance";
import { AuthAlert, AuthLink, EyeToggle } from "./AuthUi";

type OfficeOption = {
  office_id: number;
  office_name: string;
};

type RegisterAccountPanelProps = {
  onCancel: () => void;
  onDone: (message: string) => void;
};

const fieldError = (error: unknown, field: string): string => {
  if (!isAxiosError(error)) return "";
  const errors = error.response?.data?.errors;
  return errors?.[field]?.[0] ?? "";
};

const formError = (error: unknown): string => {
  if (!isAxiosError(error)) return "Unable to create the account. Please try again.";
  const errors = error.response?.data?.errors as Record<string, string[]> | undefined;
  if (errors) {
    const first = Object.values(errors).flat()[0];
    if (first) return first;
  }
  return error.response?.data?.message ?? "Unable to create the account. Please try again.";
};

const strengthOf = (value: string) => {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
};

const STRENGTH_LABELS = ["Too short", "Weak", "Fair", "Good", "Strong"];
const STRENGTH_COLORS = ["bg-red-400", "bg-red-400", "bg-amber-400", "bg-[#1C8AD4]", "bg-green-500"];

const generateTemporaryPassword = (): string => {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
  const randomValues = new Uint32Array(14);
  window.crypto.getRandomValues(randomValues);
  return Array.from(randomValues, (value) => characters[value % characters.length]).join("");
};

/* ---------- glass building blocks ---------- */

const pill =
  "w-full rounded-full border border-white/80 bg-gradient-to-b from-white/95 to-[#E3EBFF]/60 px-5 py-3 text-sm text-[#112138] placeholder:text-[#7B8798]/80 shadow-[inset_0_2px_6px_rgba(18,58,140,0.07),0_4px_10px_rgba(18,58,140,0.06)] outline-none transition focus:border-[#1C8AD4] focus:ring-2 focus:ring-[#1C8AD4]/30";

function GlassInput({
  label,
  name,
  type = "text",
  value,
  onChange,
  required,
  className = "",
}: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  className?: string;
}) {
  return (
    <input
      name={name}
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required={required}
      aria-label={label}
      placeholder={required ? `${label} *` : label}
      className={`${pill} ${className}`}
    />
  );
}

function GlassRow({
  icon,
  title,
  hint,
  className = "",
  children,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex items-start gap-3 sm:gap-4 ${className}`}>
      <span className="mt-5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-white to-[#E3EBFF] text-lg text-[#16356F] shadow-[0_6px_14px_rgba(18,58,140,0.18)] ring-1 ring-white sm:h-12 sm:w-12 sm:text-xl">
        {icon}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-baseline justify-between gap-2 pl-1">
          <p className="text-sm font-bold text-[#0C2F86]">{title}</p>
          {hint && <p className="text-[11px] text-[#7B8798]">{hint}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

const RegisterAccountPanel = ({ onCancel, onDone }: RegisterAccountPanelProps) => {
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [officesError, setOfficesError] = useState("");
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [suffixName, setSuffixName] = useState("");
  const [position, setPosition] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [officeId, setOfficeId] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState("");

  useEffect(() => {
    let active = true;
    AxiosInstance.get<{ offices: OfficeOption[] }>("/auth/register/offices")
      .then((response) => {
        if (active) setOffices(response.data.offices ?? []);
      })
      .catch(() => {
        if (active) setOfficesError("Offices could not be loaded. Refresh the page and try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  const sendCode = async () => {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Enter the email address you want to use.");
      return;
    }
    setSendingCode(true);
    try {
      const response = await AxiosInstance.post("/auth/register/code", {
        email: email.trim(),
      });
      setCodeSent(true);
      setNotice(response.data?.message ?? "A verification code was sent to that email.");
    } catch (err) {
      setError(fieldError(err, "email") || formError(err));
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!codeSent) {
      setError("Send the verification code to your email, then enter it here.");
      return;
    }
    if (password !== passwordConfirmation) {
      setError("The password confirmation does not match.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await AxiosInstance.post("/auth/register", {
        first_name: firstName.trim(),
        middle_name: middleName.trim(),
        last_name: lastName.trim(),
        suffix_name: suffixName.trim(),
        position: position.trim(),
        contact_number: contactNumber.trim(),
        email: email.trim(),
        username: username.trim(),
        office_id: Number(officeId),
        password,
        password_confirmation: passwordConfirmation,
        code: code.trim(),
      });
      onDone(
        response.data?.message ??
          "Your email is confirmed. A Super Admin must approve this account and assign a role before you can sign in.",
      );
    } catch (err) {
      setError(formError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGeneratePassword = () => {
    const temporaryPassword = generateTemporaryPassword();
    setPassword(temporaryPassword);
    setPasswordConfirmation(temporaryPassword);
    setGenerated(temporaryPassword);
    setShowPassword(true);
    setError("");
  };

  const handleCopyPassword = async () => {
    try {
      await navigator.clipboard.writeText(generated);
      setError("");
      setNotice("Password copied. Keep it somewhere safe.");
    } catch {
      setNotice("");
      setError("Unable to copy automatically. Please select and copy the password manually.");
    }
  };

  const resetForm = () => {
    setFirstName("");
    setMiddleName("");
    setLastName("");
    setSuffixName("");
    setPosition("");
    setContactNumber("");
    setEmail("");
    setUsername("");
    setOfficeId("");
    setPassword("");
    setPasswordConfirmation("");
    setCode("");
    setCodeSent(false);
    setShowPassword(false);
    setGenerated("");
    setError("");
    setNotice("");
  };

  const score = strengthOf(password);
  const mismatch = passwordConfirmation.length > 0 && password !== passwordConfirmation;

  return (
    <form
      onSubmit={handleSubmit}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#E3EBFF]/70 via-white to-[#E8F3FB] p-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.9)] sm:p-8"
    >
      <span aria-hidden className="pointer-events-none absolute right-8 top-6 h-3 w-3 rounded-full bg-[#1C8AD4]/50" />
      <span aria-hidden className="pointer-events-none absolute left-6 top-10 h-2 w-2 rounded-full bg-[#123A8C]/30" />

      <div className="relative space-y-6">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-[#16356F] shadow-sm ring-1 ring-white">
            <FiLock size={12} />
            Secure registration
          </span>
          <h2 className="mt-3 bg-gradient-to-r from-[#123A8C] to-[#1C8AD4] bg-clip-text text-2xl font-extrabold tracking-tight text-transparent sm:text-3xl">
            Create an account
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#7B8798]">
            Use the same details as your university account. A Super Admin assigns your role and
            approves access after your email is confirmed.
          </p>
        </div>

        {error && <AuthAlert tone="error">{error}</AuthAlert>}
        {notice && !error && <AuthAlert tone="info">{notice}</AuthAlert>}

        <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
          <GlassRow className="lg:col-span-2" icon={<FiUser />} title="Full name" hint="Middle name and suffix are optional">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <GlassInput name="first_name" label="First name" value={firstName} onChange={setFirstName} required />
              <GlassInput name="middle_name" label="Middle name" value={middleName} onChange={setMiddleName} />
              <GlassInput name="last_name" label="Last name" value={lastName} onChange={setLastName} required />
              <GlassInput name="suffix_name" label="Suffix" value={suffixName} onChange={setSuffixName} />
            </div>
          </GlassRow>

          <GlassRow icon={<FiBriefcase />} title="Position">
            <GlassInput name="position" label="Position" value={position} onChange={setPosition} />
          </GlassRow>

          <GlassRow icon={<FiPhone />} title="Contact number">
            <GlassInput name="contact_number" label="Contact number" value={contactNumber} onChange={setContactNumber} />
          </GlassRow>

          <GlassRow icon={<FiHome />} title="Office">
            <div className="relative">
              <select
                name="office_id"
                aria-label="Office"
                value={officeId}
                onChange={(event) => setOfficeId(event.target.value)}
                required
                className={`${pill} appearance-none pr-11 ${officeId ? "" : "text-[#7B8798]"}`}
              >
                <option value="">{officesError || "Select office"}</option>
                {offices.map((office) => (
                  <option key={office.office_id} value={office.office_id}>
                    {office.office_name}
                  </option>
                ))}
              </select>
              <FiChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#5B6678]"
              />
            </div>
          </GlassRow>

          <GlassRow icon={<FiAtSign />} title="Username">
            <GlassInput name="username" label="Username" value={username} onChange={setUsername} required />
          </GlassRow>

          <GlassRow icon={<FiMail />} title="Email">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <GlassInput name="email" label="Email address" type="email" value={email} onChange={setEmail} required />
              </div>
              <button
                type="button"
                onClick={sendCode}
                disabled={sendingCode}
                className="shrink-0 rounded-full bg-white px-4 py-3 text-xs font-bold text-[#16356F] shadow-[0_4px_10px_rgba(18,58,140,0.12)] ring-1 ring-[#C9D6EE] transition hover:bg-[#E3EBFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] disabled:opacity-60"
              >
                {sendingCode ? "Sending..." : codeSent ? "Resend" : "Send code"}
              </button>
            </div>
          </GlassRow>

          <GlassRow icon={<FiShield />} title="Verification code" hint={codeSent ? "Code sent to your email" : undefined}>
            <GlassInput
              name="code"
              label="6-digit email code"
              value={code}
              onChange={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
              required
            />
          </GlassRow>

          <GlassRow className="lg:col-span-2" icon={<FiLock />} title="Password" hint="At least 8 characters">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="relative">
                <GlassInput
                  name="password"
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={setPassword}
                  required
                  className="pr-11"
                />
                <EyeToggle shown={showPassword} onToggle={() => setShowPassword((current) => !current)} label="password" />
              </div>
              <GlassInput
                name="password_confirmation"
                label="Confirm password"
                type={showPassword ? "text" : "password"}
                value={passwordConfirmation}
                onChange={setPasswordConfirmation}
                required
              />
            </div>

            <button
              type="button"
              onClick={handleGeneratePassword}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#16356F] shadow-[0_4px_10px_rgba(18,58,140,0.12)] ring-1 ring-[#C9D6EE] transition hover:bg-[#E3EBFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4]"
            >
              <FiRefreshCw size={14} />
              Generate Temporary Password
            </button>

            {generated && password === generated && (
              <div className="rounded-2xl bg-white/80 p-3 ring-1 ring-[#C9D6EE]">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="break-all rounded-full bg-[#F1F4FA] px-3 py-1.5 text-sm font-semibold text-[#112138]">
                    {generated}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyPassword()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EBFF] px-3 py-1.5 text-xs font-bold text-[#16356F] transition hover:bg-[#d4e0ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4]"
                  >
                    <FiCopy size={13} />
                    Copy
                  </button>
                </div>
                <p className="mt-2 text-[11px] leading-snug text-[#5B6678]">
                  Save this password before you register. You will need it to sign in once your
                  account is approved, and you can change it after signing in.
                </p>
              </div>
            )}

            {password.length > 0 && (
              <div aria-live="polite" className="pl-1">
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4].map((segment) => (
                    <span
                      key={segment}
                      className={`h-1.5 flex-1 rounded-full transition ${
                        segment <= score ? STRENGTH_COLORS[score] : "bg-white/80"
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-[#5B6678]">
                  Password strength: <span className="font-semibold">{STRENGTH_LABELS[score]}</span>
                  {password.length < 8 ? " (use at least 8 characters)" : ""}
                </p>
              </div>
            )}
            {mismatch && (
              <p className="pl-1 text-[11px] font-medium text-red-600">The passwords do not match yet.</p>
            )}
          </GlassRow>
        </div>

        <p className="text-center text-[11px] leading-snug text-[#5B6678]">
          The email code confirms the email only. Signing in stays closed until a Super Admin
          assigns your role and approves the account.
        </p>

        <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#123A8C] to-[#1C8AD4] px-4 py-3.5 text-sm font-bold text-white shadow-[0_10px_22px_rgba(28,138,212,0.4)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FiUserPlus size={16} />
            {submitting ? "Creating..." : "Register"}
          </button>
          <button
            type="button"
            onClick={resetForm}
            disabled={submitting}
            className="flex items-center justify-center gap-2 rounded-full bg-white px-4 py-3.5 text-sm font-bold text-[#16356F] shadow-[0_6px_16px_rgba(18,58,140,0.12)] ring-1 ring-[#C9D6EE] transition hover:bg-[#E3EBFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C8AD4] disabled:opacity-60"
          >
            <FiRotateCcw size={16} />
            Reset
          </button>
        </div>

        <div className="text-center">
          <AuthLink type="button" onClick={onCancel}>
            Already have an account? Back to sign in
          </AuthLink>
        </div>
      </div>
    </form>
  );
};

export default RegisterAccountPanel;