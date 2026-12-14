import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { ROLE_LABELS, useAuth } from "../../contexts/AuthContext";
import { RoleSlug } from "../../permissions";
import SignatureService from "../../services/SignatureService";
import UserService from "../../services/UserService";
import { profilePhotoSrc } from "../../services/AxiosInstance";

type Draft = {
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix_name: string;
  email: string;
  contact_number: string;
  position: string;
  username: string;
};

type FieldErrors = Partial<Record<keyof Draft, string>>;
type RoleLike = { slug?: string | null; name?: string | null };

const blank = "—";

const show = (value?: string | null) => {
  const text = value?.trim();
  return text ? text : blank;
};

const roleLabel = (slug?: string | null, fallback?: string | null) => {
  if (slug === RoleSlug.FACULTY_STAFF) return "Faculty / Staff";
  if (slug && slug in ROLE_LABELS) return ROLE_LABELS[slug as RoleSlug];
  return fallback || blank;
};

const registeredOn = (value?: string | null, short = false) => {
  if (!value) return blank;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return blank;
  return date.toLocaleDateString(
    "en-US",
    short ? { month: "short", year: "numeric" } : { month: "long", day: "numeric", year: "numeric" },
  );
};

const problem = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as { message?: string; errors?: Record<string, string[]> };
  const first = data?.errors ? Object.values(data.errors).flat()[0] : undefined;
  return first || data?.message || fallback;
};

const statusTone = (status: string) => {
  const value = status.toLowerCase();
  if (value === "active") return "bg-[#1F9D55]/10 text-[#1F9D55] ring-[#1F9D55]/25";
  if (value === "pending") return "bg-[#FFB800]/15 text-[#112138] ring-[#FFB800]/50";
  return "bg-red-50 text-red-600 ring-red-200";
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/;

const validate = (draft: Draft): FieldErrors => {
  const errors: FieldErrors = {};
  if (!draft.first_name.trim()) errors.first_name = "Enter your first name.";
  if (!draft.last_name.trim()) errors.last_name = "Enter your last name.";
  if (!draft.email.trim()) errors.email = "Enter your email address.";
  else if (!EMAIL_PATTERN.test(draft.email.trim())) errors.email = "Enter a valid email address.";
  if (draft.contact_number.trim() && !PHONE_PATTERN.test(draft.contact_number.trim())) {
    errors.contact_number = "Use digits, spaces, +, - or parentheses (7 to 20 characters).";
  }
  if (!draft.username.trim()) errors.username = "Enter a username.";
  return errors;
};

/* ---------- small building blocks ---------- */

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] focus-visible:ring-offset-2";

// Soft "glass" surface: translucent white, light blur, hairline ring, navy-tinted shadow.
const glass = "bg-white ring-1 ring-[#E5E8EF] shadow-[0_4px_14px_rgba(0,37,131,0.06)]";
const cardClass = `rounded-3xl ${glass}`;
const rowClass = "rounded-2xl bg-white ring-1 ring-[#E5E8EF]";
const fieldClass =
  "w-full rounded-xl border border-[#E5E8EF] bg-white px-3 py-2.5 text-sm text-[#1B3A80] outline-none transition focus:border-[#FFB800] focus:ring-2 focus:ring-[#FFB800]";

const primaryButton = `inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-4 py-2.5 text-sm font-bold text-[#112138] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const outlineButton = `inline-flex items-center justify-center gap-2 rounded-xl border border-[#002583] px-4 py-2.5 text-sm font-semibold text-[#002583] transition hover:bg-[#F3F5F9] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const quietButton = `inline-flex items-center justify-center gap-2 rounded-xl border border-[#D5DBE6] px-4 py-2.5 text-sm font-semibold text-[#5B6678] transition hover:bg-[#F3F5F9] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
const dangerButton = `inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
const small = "!px-3 !py-1.5 !text-xs";

const ICONS = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  alert: "M12 4l9 16H3L12 4zm0 6v4m0 3v.01",
  close: "M6 6l12 12M18 6L6 18",
  mail: "M4 6h16v12H4V6zm0 1l8 6 8-6",
  phone: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zm4 15v.01",
  building: "M5 21V4h9v17M14 9h5v12M8 8h3m-3 4h3m-3 4h3",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9c0-4 3-6 7-6s7 2 7 6",
  calendar: "M4 6h16v14H4V6zm0 4h16M8 3v4m8-4v4",
  camera: "M4 8h3l2-3h6l2 3h3v11H4V8zm8 9a3.5 3.5 0 100-7 3.5 3.5 0 000 7z",
  lock: "M7 11V8a5 5 0 0110 0v3M6 11h12v9H6v-9z",
  pencil: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2.5 2.5L15.5 10",
  pen: "M3 17c3-6 5-9 7-9s0 8 3 8 3-5 6-5M3 21h18",
  id: "M4 5h16v14H4V5zm4 5a2 2 0 100 .01M5.5 16c.5-1.5 1.5-2 2.5-2s2 .5 2.5 2M13 9h4m-4 3h4m-4 3h3",
} as const;

function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function Field({
  id,
  label,
  value,
  editing,
  error,
  children,
}: {
  id: string;
  label: string;
  value: string;
  editing: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={editing ? id : undefined} className="block text-xs font-semibold text-[#5B6678]">
        {label}
      </label>
      {editing ? (
        <div className="mt-1">
          {children}
          {error && (
            <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
              {error}
            </p>
          )}
        </div>
      ) : (
        <p className={`profile-value mt-1.5 break-words rounded-xl bg-[#F3F5F9] px-3.5 py-2.5 text-sm font-semibold ${value === blank ? "text-[#8A97B8]" : "text-[#112138]"}`}>
          {value}
        </p>
      )}
    </div>
  );
}

function ConfirmBar({ text, busy, onCancel, onConfirm }: { text: string; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div role="alertdialog" aria-label={text} className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-left text-sm text-red-600">
      <p className="font-medium">{text}</p>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className={`${quietButton} !bg-white ${small}`}>
          Cancel
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={`${dangerButton} !bg-white ${small}`}>
          {busy ? "Removing…" : "Yes, remove"}
        </button>
      </div>
    </div>
  );
}

// Icon tile uses the same gradient vars the old banner used, so the theme colors carry over.
function IconTile({ icon }: { icon: keyof typeof ICONS }) {
  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_4px_10px_rgba(0,37,131,0.25)]"
      style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
    >
      <Icon name={icon} className="h-5 w-5" />
    </span>
  );
}

function InfoRow({ icon, label, text }: { icon: keyof typeof ICONS; label: string; text: string }) {
  return (
    <li className={`${rowClass} flex items-center gap-3 p-3`}>
      <IconTile icon={icon} />
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#5B6678]">{label}</p>
        <p className="break-words text-sm font-semibold text-[#112138]">{text}</p>
      </div>
    </li>
  );
}

function Group({ icon, title, hint, className = "", children }: { icon: keyof typeof ICONS; title: string; hint: string; className?: string; children: ReactNode }) {
  return (
    <section className={`${rowClass} p-4 sm:p-5`}>
      <div className="flex items-center gap-3 border-b border-[#E5E8EF] pb-3">
        <IconTile icon={icon} />
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[#112138]">{title}</h3>
          <p className="text-xs text-[#5B6678]">{hint}</p>
        </div>
      </div>
      <div className={`mt-4 grid gap-x-5 gap-y-4 ${className}`}>{children}</div>
    </section>
  );
}

function Stat({ icon, value, label }: { icon: keyof typeof ICONS; value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 px-1 text-center first:pl-0 last:pr-0">
      <Icon name={icon} className="h-5 w-5 text-[#8A97B8]" />
      <p className="max-w-full break-words text-sm font-bold capitalize leading-tight text-[#112138] sm:text-base">{value}</p>
      <p className="text-xs text-[#5B6678]">{label}</p>
    </div>
  );
}

/* ---------- page ---------- */

const ProfilePage = () => {
  const { user, refresh } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const photoRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef("");
  const pendingRef = useRef("");
  const [tab, setTab] = useState<"details" | "signature">("details");
  const [photoMenu, setPhotoMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [hasSignature, setHasSignature] = useState(false);
  const [mime, setMime] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [signatureMode, setSignatureMode] = useState<"draw" | "upload">("draw");
  const [hasInk, setHasInk] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState("");
  const [confirm, setConfirm] = useState<"signature" | "photo" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadSignature = async () => {
    const status = await SignatureService.show();
    setHasSignature(status.data.data.has_signature);
    setMime(status.data.data.mime_type);
    if (!status.data.data.has_signature) {
      setPreviewUrl("");
      return;
    }
    const image = await SignatureService.image();
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(image.data);
    });
  };

  useEffect(() => {
    void loadSignature().catch(() => setError("Unable to load your e-signature."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    previewRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    pendingRef.current = pendingPreview;
  }, [pendingPreview]);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      if (pendingRef.current) URL.revokeObjectURL(pendingRef.current);
    },
    [],
  );

  // Close the photo menu on outside click or Escape.
  useEffect(() => {
    if (!photoMenu) return;
    const onPointer = (event: globalThis.PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setPhotoMenu(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhotoMenu(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [photoMenu]);

  const clearFeedback = () => {
    setError("");
    setMessage("");
  };

  const beginEdit = () => {
    if (!user) return;
    setDraft({
      first_name: user.first_name ?? "",
      middle_name: user.middle_name ?? "",
      last_name: user.last_name ?? "",
      suffix_name: user.suffix_name ?? "",
      email: user.email ?? "",
      contact_number: user.contact_number ?? "",
      position: user.position ?? "",
      username: user.username ?? "",
    });
    setFieldErrors({});
    setEditing(true);
    setTab("details");
    clearFeedback();
    // On phones the form sits below the identity card, so bring it into view.
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 1023px)").matches) {
        document.getElementById("panel-details")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  };

  const cancelEdit = () => {
    setEditing(false);
    setFieldErrors({});
  };

  const saveProfile = async () => {
    if (!draft) return;
    const errors = validate(draft);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError("Check the highlighted fields and try again.");
      setMessage("");
      return;
    }
    setBusy(true);
    clearFeedback();
    try {
      await UserService.updateProfile({
        first_name: draft.first_name.trim(),
        middle_name: draft.middle_name.trim() || null,
        last_name: draft.last_name.trim(),
        suffix_name: draft.suffix_name.trim() || null,
        email: draft.email.trim(),
        contact_number: draft.contact_number.trim() || null,
        position: draft.position.trim() || null,
        username: draft.username.trim(),
      });
      await refresh();
      setEditing(false);
      setMessage("Your profile was updated.");
    } catch (caught) {
      setError(problem(caught, "The profile could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  /* --- drawing --- */

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    drawing.current = true;
    canvas.setPointerCapture(event.pointerId);
    const cursor = point(event);
    context.strokeStyle = "#002583";
    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(cursor.x, cursor.y);
    context.lineTo(cursor.x + 0.01, cursor.y);
    context.stroke();
    setHasInk(true);
  };

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const cursor = point(event);
    context.lineTo(cursor.x, cursor.y);
    context.stroke();
  };

  const stopDraw = () => {
    drawing.current = false;
  };

  const clearCanvas = () => {
    canvasRef.current?.getContext("2d")?.clearRect(0, 0, 640, 180);
    setHasInk(false);
  };

  const saveCanvas = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) return;
    setBusy(true);
    clearFeedback();
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The drawing could not be saved.");
      await SignatureService.save(new File([blob], "signature.png", { type: "image/png" }));
      setMessage("Your e-signature was saved.");
      clearCanvas();
      await loadSignature();
    } catch {
      setError("The drawing could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  };

  /* --- upload --- */

  const chooseSignature = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 1024 * 1024) {
      setError("Choose a PNG or JPEG signature no larger than 1 MB.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setError("");
    setPendingFile(file);
    setPendingPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
  };

  const clearPending = () => {
    setPendingFile(null);
    setPendingPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return "";
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  const saveUpload = async () => {
    if (!pendingFile) return;
    setBusy(true);
    clearFeedback();
    try {
      await SignatureService.save(pendingFile);
      setMessage("Your e-signature was saved.");
      clearPending();
      await loadSignature();
    } catch {
      setError("Upload a PNG or JPEG signature no larger than 1 MB.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removeSignature = async () => {
    setBusy(true);
    clearFeedback();
    try {
      await SignatureService.remove();
      setHasSignature(false);
      setMime(null);
      setPreviewUrl("");
      setMessage("Your e-signature was removed. Approval records keep their own copies.");
    } catch {
      setError("The signature could not be removed.");
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  /* --- photo --- */

  const uploadPhoto = async (file: File | undefined) => {
    if (!file || !user) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError("Upload a JPG, PNG, or WEBP photo no larger than 2 MB.");
      if (photoRef.current) photoRef.current.value = "";
      return;
    }
    setBusy(true);
    clearFeedback();
    try {
      const body = new FormData();
      body.append("profile_photo", file);
      await UserService.uploadProfilePhoto(user.user_id, body);
      await refresh();
      setMessage("Your profile picture was updated.");
    } catch (caught) {
      setError(problem(caught, "The profile picture could not be uploaded."));
    } finally {
      setBusy(false);
      if (photoRef.current) photoRef.current.value = "";
    }
  };

  const removePhoto = async () => {
    if (!user) return;
    setBusy(true);
    clearFeedback();
    try {
      await UserService.removeProfilePhoto(user.user_id);
      await refresh();
      setMessage("Your profile picture was removed.");
    } catch (caught) {
      setError(problem(caught, "The profile picture could not be removed."));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  /* --- derived --- */

  const extraRoles = (user as unknown as { roles?: RoleLike[] } | null)?.roles;
  const roleNames =
    extraRoles && extraRoles.length > 0
      ? extraRoles.map((item) => roleLabel(item.slug, item.name))
      : [roleLabel(user?.role?.slug, user?.role?.name)];
  const photoUrl = profilePhotoSrc(user?.profile_photo_url, user?.updated_at) ?? "";
  const officeName = user?.office?.office_name;
  const officeCode = user?.office?.office_code;
  const office = officeName ? (officeCode ? `${officeName} (${officeCode})` : officeName) : show(officeCode);
  const status = user?.account_status?.trim() || "";
  const signatureKind = mime === "image/png" ? "PNG" : mime === "image/jpeg" ? "JPG" : "";
  // Roles that never approve requests don't need an e-signature. Adjust this rule to your role slugs.
  const roleSlugs = (extraRoles?.length ? extraRoles : [user?.role ?? {}]).map((item) => item.slug ?? "");
  const needsSignature = hasSignature || roleSlugs.some((slug) => !/driver|student/i.test(slug));
  const activeTab = needsSignature ? tab : "details";

  const set = (key: keyof Draft, value: string) => {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setFieldErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const field = (key: keyof Draft, label: string, value: string, type = "text") => (
    <Field id={`profile-${key}`} label={label} value={value} editing={editing} error={fieldErrors[key]}>
      <input
        id={`profile-${key}`}
        type={type}
        maxLength={120}
        className={`${fieldClass} ${fieldErrors[key] ? "!border-red-300" : ""}`}
        aria-invalid={fieldErrors[key] ? true : undefined}
        aria-describedby={fieldErrors[key] ? `profile-${key}-error` : undefined}
        value={draft?.[key] ?? ""}
        onChange={(event) => set(key, event.target.value)}
      />
    </Field>
  );

  const tabClass = (name: "details" | "signature") =>
    `flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition sm:flex-none sm:px-6 ${focusRing} ${
      activeTab === name
        ? "bg-white text-[#002583] shadow-[0_2px_8px_rgba(0,37,131,0.15)] ring-1 ring-[#E5E8EF]"
        : "text-[#5B6678] hover:text-[#002583]"
    }`;

  const signatureStat = !needsSignature ? "Not needed" : hasSignature ? "Saved" : "Not saved";

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <h1 className="text-center text-2xl font-extrabold tracking-tight text-[#112138] sm:text-3xl lg:text-left">Profile</h1>

        {(message || error) && (
          <div
            role={error ? "alert" : "status"}
            className={`sticky top-2 z-20 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm ${
              error ? "border-red-200 bg-red-50 text-red-600" : "border-[#1F9D55]/30 bg-[#F3FBF6] text-[#1F9D55]"
            }`}
          >
            <Icon name={error ? "alert" : "check"} className="mt-0.5 h-[18px] w-[18px] shrink-0" />
            <p className="flex-1 font-medium">{error || message}</p>
            <button type="button" onClick={clearFeedback} aria-label="Dismiss message" className={`rounded-md p-0.5 opacity-70 transition hover:opacity-100 ${focusRing}`}>
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-5">
          {/* One continuous page: identity, stats, contact, then details */}
            <section className={`${cardClass} flex flex-col items-center gap-5 px-5 py-7 text-center md:flex-row md:gap-8 md:px-8 md:text-left`}>
              <div ref={menuRef} className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#F3F5F9] text-4xl font-bold text-[#002583] ring-4 ring-white shadow-[0_8px_24px_rgba(0,37,131,0.18)]">
                  {photoUrl ? <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : (user?.first_name?.[0] ?? "?").toUpperCase()}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Change profile photo"
                  aria-haspopup="menu"
                  aria-expanded={photoMenu}
                  onClick={() => setPhotoMenu((open) => !open)}
                  className={`absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-[#FFB800] text-[#112138] ring-2 ring-white transition hover:brightness-95 disabled:opacity-50 ${focusRing}`}
                >
                  <Icon name="camera" className="h-4 w-4" />
                </button>
                {photoMenu && (
                  <div role="menu" className="absolute left-1/2 top-full z-30 mt-2 w-44 -translate-x-1/2 overflow-hidden rounded-xl bg-white py-1 text-left text-sm shadow-[0_8px_22px_rgba(0,37,131,0.18)] ring-1 ring-[#E5E8EF]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setPhotoMenu(false);
                        photoRef.current?.click();
                      }}
                      className="block w-full px-4 py-2 text-left font-medium text-[#002583] hover:bg-[#F3F5F9]"
                    >
                      Upload photo
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!photoUrl}
                      onClick={() => {
                        setPhotoMenu(false);
                        setConfirm("photo");
                      }}
                      className="block w-full px-4 py-2 text-left font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      Remove photo
                    </button>
                    <p className="border-t border-[#E5E8EF] px-4 py-2 text-xs text-[#8A97B8]">JPG, PNG, or WEBP, up to 2 MB.</p>
                  </div>
                )}
                <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void uploadPhoto(event.target.files?.[0])} />
              </div>

              <div className="min-w-0 flex-1">
              <h2 className="break-words text-2xl font-extrabold tracking-tight text-[#112138] sm:text-3xl">{user?.full_name || "My profile"}</h2>
              <p className="mt-0.5 text-sm text-[#5B6678]">{show(user?.position)}</p>

              <div className="mt-3 flex flex-wrap justify-center gap-1.5 md:justify-start">
                {roleNames.map((name) => (
                  <span key={name} className="rounded-full bg-[#002583] px-3 py-1 text-xs font-semibold text-white">
                    {name}
                  </span>
                ))}
                {status && (
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${statusTone(status)}`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {status}
                  </span>
                )}
              </div>

            </div>

              {/* Edit profile pill */}
              <div className="flex shrink-0 flex-col items-center md:items-end">
              <button
                type="button"
                onClick={beginEdit}
                disabled={editing || !user}
                className={`inline-flex items-center gap-3 rounded-full bg-white/80 px-6 py-2.5 text-sm font-semibold text-[#002583] shadow-[0_4px_14px_rgba(0,37,131,0.12)] ring-1 ring-[#E5E8EF] transition hover:bg-white disabled:opacity-60 ${focusRing}`}
              >
                <Icon name="pencil" className="h-4 w-4" />
                <span aria-hidden="true" className="h-4 w-px bg-[#D5DBE6]" />
                {editing ? "Editing…" : "Edit profile"}
              </button>

              {confirm === "photo" && (
                <ConfirmBar text="Remove your profile picture?" busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => void removePhoto()} />
              )}
              </div>
            </section>

            {/* Stats */}
            <section aria-label="Account summary" className={`${cardClass} grid grid-cols-3 divide-x divide-[#E5E8EF] px-4 py-5`}>
              <Stat icon="shield" value={status || blank} label="Status" />
              <Stat icon="pen" value={signatureStat} label="E-signature" />
              <Stat icon="calendar" value={registeredOn(user?.created_at, true)} label="Registered" />
            </section>

            {/* Contact list */}
            <section aria-labelledby="contact-heading">
              <h2 id="contact-heading" className="mb-2 px-1 text-base font-bold text-[#112138]">
                Contact and office
              </h2>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                <InfoRow icon="mail" label="Email" text={show(user?.email)} />
                <InfoRow icon="phone" label="Contact number" text={show(user?.contact_number)} />
                <InfoRow icon="building" label="Office" text={office} />
                <InfoRow icon="user" label="Username" text={show(user?.username)} />
              </ul>
            </section>

          {/* Tabs */}
          <main className={`${cardClass} min-w-0`}>
            <div className="px-4 pt-4 sm:px-6 sm:pt-5">
              <div role="tablist" aria-label="Profile sections" className="flex w-full gap-1 rounded-full bg-[#F3F5F9] p-1 ring-1 ring-[#E5E8EF] sm:inline-flex sm:w-auto">
                <button type="button" role="tab" id="tab-details" aria-selected={activeTab === "details"} aria-controls="panel-details" onClick={() => setTab("details")} className={tabClass("details")}>
                  <Icon name="id" className="h-4 w-4" />
                  Details
                </button>
                {needsSignature && (
                  <button type="button" role="tab" id="tab-signature" aria-selected={activeTab === "signature"} aria-controls="panel-signature" onClick={() => setTab("signature")} className={tabClass("signature")}>
                    <Icon name="pen" className="h-4 w-4" />
                    E-signature
                    <span
                      className={`h-2 w-2 rounded-full ${hasSignature ? "bg-[#1F9D55]" : "bg-[#FFB800]"}`}
                      title={hasSignature ? "Signature saved" : "No signature saved"}
                    />
                    <span className="sr-only">{hasSignature ? "(saved)" : "(not saved)"}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Details */}
            <section id="panel-details" role="tabpanel" aria-labelledby="tab-details" hidden={activeTab !== "details"} className="scroll-mt-4 p-4 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#112138]">Personal information</h2>
                  <p className="mt-0.5 text-sm text-[#5B6678]">
                    {editing ? "Update your details, then save." : "The details other offices see on your requests."}
                  </p>
                </div>
                {editing && (
                  <div className="flex shrink-0 gap-2">
                    <button type="button" disabled={busy} onClick={cancelEdit} className={`${quietButton} ${small}`}>
                      Cancel
                    </button>
                    <button type="button" disabled={busy} onClick={() => void saveProfile()} className={`${primaryButton} ${small}`}>
                      {busy ? "Saving…" : "Save changes"}
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-5 space-y-4">
                <Group icon="user" title="Full name" hint="As it appears on requests and approvals." className="sm:grid-cols-2 xl:grid-cols-4">
                  {field("first_name", "First name", show(user?.first_name))}
                  {field("middle_name", "Middle name", show(user?.middle_name))}
                  {field("last_name", "Last name", show(user?.last_name))}
                  {field("suffix_name", "Suffix", show(user?.suffix_name))}
                </Group>

                <div className="grid gap-4 xl:grid-cols-2">
                  <Group icon="mail" title="Contact" hint="How people can reach you.">
                    {field("email", "Email address", show(user?.email), "email")}
                    {field("contact_number", "Contact number", show(user?.contact_number), "tel")}
                  </Group>
                  <Group icon="id" title="Account" hint="Your role title and sign-in name.">
                    {field("position", "Position", show(user?.position))}
                    {field("username", "Username", show(user?.username))}
                  </Group>
                </div>
              </div>

              <p className="mt-5 flex items-start gap-2 rounded-2xl bg-[#F3F5F9] px-4 py-3 text-xs text-[#5B6678]">
                <Icon name="lock" className="mt-0.5 h-4 w-4 shrink-0 text-[#8A97B8]" />
                <span>Role, office, and account status are set by an administrator. Contact the Super Admin to change them.</span>
              </p>
            </section>

            {/* E-signature */}
            {needsSignature && (
              <section id="panel-signature" role="tabpanel" aria-labelledby="tab-signature" hidden={activeTab !== "signature"} className="p-4 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#112138]">My e-signature</h2>
                    <p className="mt-0.5 text-sm text-[#5B6678]">Used when you approve a request. Approval records keep their own copies.</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                      hasSignature ? "bg-[#1F9D55]/10 text-[#1F9D55] ring-[#1F9D55]/25" : "bg-[#F3F5F9] text-[#5B6678] ring-[#E5E8EF]"
                    }`}
                  >
                    {hasSignature ? `Saved${signatureKind ? ` · ${signatureKind}` : ""}` : "Not saved"}
                  </span>
                </div>

                {previewUrl ? (
                  <img src={previewUrl} alt="Saved e-signature" className="mt-5 h-32 w-full rounded-2xl border border-[#E5E8EF] bg-white object-contain" />
                ) : (
                  <p className="mt-5 flex h-32 items-center justify-center rounded-2xl border border-dashed border-[#D5DBE6] bg-white/60 px-4 text-center text-sm text-[#5B6678]">
                    No signature is saved yet. Draw or upload one below.
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[#002583]">{hasSignature ? "Replace signature" : "Add signature"}</h3>
                  <div role="group" aria-label="Signature method" className="inline-flex rounded-full border border-[#E5E8EF] bg-[#F3F5F9] p-0.5">
                    {(["draw", "upload"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={signatureMode === mode}
                        onClick={() => setSignatureMode(mode)}
                        className={`rounded-full px-4 py-1 text-xs font-semibold transition ${focusRing} ${
                          signatureMode === mode ? "bg-[#002583] text-white" : "text-[#1B3A80] hover:bg-white"
                        }`}
                      >
                        {mode === "draw" ? "Draw" : "Upload"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Draw (kept mounted so the drawing survives switching modes) */}
                <div className={signatureMode === "draw" ? "mt-3" : "hidden"}>
                  <canvas
                    ref={canvasRef}
                    width={640}
                    height={180}
                    aria-label="Signature drawing area"
                    className="w-full touch-none rounded-2xl border border-dashed border-[#002583]/40 bg-white"
                    onPointerDown={startDraw}
                    onPointerMove={draw}
                    onPointerUp={stopDraw}
                    onPointerLeave={stopDraw}
                    onPointerCancel={stopDraw}
                  />
                  <p className="mt-1 text-xs text-[#8A97B8]">Sign inside the box with your mouse, finger, or stylus.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={busy || !hasInk} onClick={clearCanvas} className={`${quietButton} ${small}`}>
                      Clear
                    </button>
                    <button type="button" disabled={busy || !hasInk} onClick={() => void saveCanvas()} className={`${primaryButton} ${small}`}>
                      Save drawing
                    </button>
                  </div>
                </div>

                {/* Upload */}
                <div className={signatureMode === "upload" ? "mt-3" : "hidden"}>
                  {pendingPreview ? (
                    <img src={pendingPreview} alt="Signature to upload" className="h-[180px] w-full rounded-2xl border border-[#E5E8EF] bg-white object-contain" />
                  ) : (
                    <p className="flex h-[180px] items-center justify-center rounded-2xl border border-dashed border-[#D5DBE6] bg-white/60 px-4 text-center text-sm text-[#5B6678]">
                      The chosen image appears here. PNG or JPEG, up to 1 MB.
                    </p>
                  )}
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(event) => chooseSignature(event.target.files?.[0])} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={`${outlineButton} ${small}`}>
                      Choose image
                    </button>
                    <button type="button" disabled={busy || !pendingFile} onClick={() => void saveUpload()} className={`${primaryButton} ${small}`}>
                      Save upload
                    </button>
                    <button type="button" disabled={busy || !pendingFile} onClick={clearPending} className={`${quietButton} ${small}`}>
                      Clear selection
                    </button>
                  </div>
                </div>

                <div className="mt-6 border-t border-[#E5E8EF] pt-4">
                  <button type="button" disabled={busy || !hasSignature} onClick={() => setConfirm(confirm === "signature" ? null : "signature")} className={`${dangerButton} ${small}`}>
                    Remove saved signature
                  </button>
                  {confirm === "signature" && (
                    <ConfirmBar
                      text="Remove your saved e-signature? You can't approve requests until you add a new one."
                      busy={busy}
                      onCancel={() => setConfirm(null)}
                      onConfirm={() => void removeSignature()}
                    />
                  )}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;