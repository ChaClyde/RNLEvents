import { useEffect, useRef, useState, type PointerEvent } from "react";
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

const registeredOn = (value?: string | null) => {
  if (!value) return blank;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return blank;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const problem = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as {
    message?: string;
    errors?: Record<string, string[]>;
  };
  const first = data?.errors ? Object.values(data.errors).flat()[0] : undefined;
  return first || data?.message || fallback;
};

const InfoRow = ({
  label,
  value,
  editing,
  children,
}: {
  label: string;
  value: string;
  editing?: boolean;
  children?: React.ReactNode;
}) => (
  <div className="grid grid-cols-1 gap-1 border-t border-[#E5E8EF] px-4 py-3 sm:grid-cols-[220px_1fr] sm:items-center">
    <p className="text-sm text-[#5B6678]">{label}</p>
    {editing ? children : <p className="text-sm font-medium text-[#0A1A45]">{value}</p>}
  </div>
);

const fieldClass =
  "w-full rounded-lg border border-[#D5DBE6] px-3 py-2 text-sm text-[#0A1A45] outline-none focus:border-[#002583]";

const ProfilePage = () => {
  const { user, refresh } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const photoRef = useRef<HTMLInputElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [hasSignature, setHasSignature] = useState(false);
  const [mime, setMime] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [changingSignature, setChangingSignature] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState("");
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
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setEditing(true);
    setMessage("");
    setError("");
  };

  const saveProfile = async () => {
    if (!draft) return;
    setBusy(true);
    setError("");
    setMessage("");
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
    context.strokeStyle = "#1E3A5F";
    context.lineWidth = 3;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(cursor.x, cursor.y);
  };

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const cursor = point(event);
    context.lineTo(cursor.x, cursor.y);
    context.stroke();
  };

  const saveCanvas = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The drawing could not be saved.");
      await SignatureService.save(new File([blob], "signature.png", { type: "image/png" }));
      setMessage("Your e-signature was saved.");
      setChangingSignature(false);
      await loadSignature();
    } catch {
      setError("The signature could not be saved. Use a PNG or JPEG under 1 MB.");
    } finally {
      setBusy(false);
    }
  };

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
    setError("");
    setMessage("");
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

  const remove = async () => {
    setBusy(true);
    setError("");
    setMessage("");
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
    }
  };

  const uploadPhoto = async (file: File | undefined) => {
    if (!file || !user) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError("Upload a JPG, PNG, or WEBP photo no larger than 2 MB.");
      if (photoRef.current) photoRef.current.value = "";
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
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
    setError("");
    setMessage("");
    try {
      await UserService.removeProfilePhoto(user.user_id);
      await refresh();
      setMessage("Your profile picture was removed.");
    } catch (caught) {
      setError(problem(caught, "The profile picture could not be removed."));
    } finally {
      setBusy(false);
    }
  };

  const role = roleLabel(user?.role?.slug, user?.role?.name);
  const photoUrl = profilePhotoSrc(user?.profile_photo_url, user?.updated_at) ?? "";
  const office = user?.office?.office_name || blank;
  const status = user?.account_status || "Active";
  const signatureKind = mime === "image/png" ? "PNG" : mime === "image/jpeg" ? "JPG" : "PNG / JPG";
  const set = (key: keyof Draft, value: string) =>
    setDraft((current) => (current ? { ...current, [key]: value } : current));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-col gap-4 rounded-2xl bg-white px-6 py-5 shadow-[0_8px_22px_rgba(15,35,80,0.06)] sm:flex-row sm:items-center">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E8F0FF] text-2xl font-bold text-[#163A7A]">
          {photoUrl ? (
            <img src={photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            (user?.first_name?.[0] ?? "?").toUpperCase()
          )}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#163A7A]">{user?.full_name || "My profile"}</h1>
          <p className="mt-1 text-sm text-[#5B6678]">
            {role} · {office}
          </p>
          <span className="mt-3 inline-flex rounded-full bg-[#E7F7EE] px-3 py-1 text-xs font-semibold text-[#1F9D55]">
            {status} Account
          </span>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => photoRef.current?.click()}
              className="rounded-lg bg-[#002583] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Upload photo
            </button>
            <button
              type="button"
              disabled={busy || !photoUrl}
              onClick={() => void removePhoto()}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 disabled:opacity-40"
            >
              Remove photo
            </button>
            <input
              ref={photoRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => void uploadPhoto(event.target.files?.[0])}
            />
          </div>
          <p className="mt-2 text-xs text-[#5B6678]">JPG, PNG, or WEBP, up to 2 MB.</p>
        </div>
      </header>

      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_8px_22px_rgba(15,35,80,0.06)]">
        <div className="flex items-center justify-between px-4 py-4">
          <h2 className="text-base font-semibold text-[#0A1A45]">Personal Information</h2>
          {editing ? (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(false)}
                className="rounded-lg border border-[#D5DBE6] px-3 py-1.5 text-xs font-semibold text-[#5B6678]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveProfile()}
                className="rounded-lg bg-[#002583] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={beginEdit}
              className="rounded-lg border border-[#002583] px-3 py-1.5 text-xs font-semibold text-[#002583]"
            >
              Edit profile
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 bg-[#F7F8FB] px-4 py-2 text-xs font-semibold uppercase text-[#5B6678]">
          <span>Field</span>
          <span>Information</span>
        </div>
        <InfoRow label="First Name" value={show(user?.first_name)} editing={editing}>
          <input className={fieldClass} value={draft?.first_name ?? ""} onChange={(event) => set("first_name", event.target.value)} />
        </InfoRow>
        <InfoRow label="Middle Name" value={show(user?.middle_name)} editing={editing}>
          <input className={fieldClass} value={draft?.middle_name ?? ""} onChange={(event) => set("middle_name", event.target.value)} />
        </InfoRow>
        <InfoRow label="Last Name" value={show(user?.last_name)} editing={editing}>
          <input className={fieldClass} value={draft?.last_name ?? ""} onChange={(event) => set("last_name", event.target.value)} />
        </InfoRow>
        <InfoRow label="Suffix" value={show(user?.suffix_name)} editing={editing}>
          <input className={fieldClass} value={draft?.suffix_name ?? ""} onChange={(event) => set("suffix_name", event.target.value)} />
        </InfoRow>
        <InfoRow label="Email Address" value={show(user?.email)} editing={editing}>
          <input type="email" className={fieldClass} value={draft?.email ?? ""} onChange={(event) => set("email", event.target.value)} />
        </InfoRow>
        <InfoRow label="Contact Number" value={show(user?.contact_number)} editing={editing}>
          <input className={fieldClass} value={draft?.contact_number ?? ""} onChange={(event) => set("contact_number", event.target.value)} />
        </InfoRow>
        <InfoRow label="Office / Department" value={show(user?.office?.office_code)} />
        <InfoRow label="Position" value={show(user?.position)} editing={editing}>
          <input className={fieldClass} value={draft?.position ?? ""} onChange={(event) => set("position", event.target.value)} />
        </InfoRow>
      </section>

      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_8px_22px_rgba(15,35,80,0.06)]">
        <h2 className="px-4 py-4 text-base font-semibold text-[#0A1A45]">Account Information</h2>
        <div className="grid grid-cols-2 bg-[#F7F8FB] px-4 py-2 text-xs font-semibold uppercase text-[#5B6678]">
          <span>Field</span>
          <span>Information</span>
        </div>
        <InfoRow label="Username" value={show(user?.username)} editing={editing}>
          <input className={fieldClass} value={draft?.username ?? ""} onChange={(event) => set("username", event.target.value)} />
        </InfoRow>
        <InfoRow label="Role" value={role} />
        <InfoRow label="Account Status" value={status} />
        <InfoRow label="Date Registered" value={registeredOn(user?.created_at)} />
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-[0_8px_22px_rgba(15,35,80,0.06)]">
        <h2 className="text-base font-semibold text-[#0A1A45]">My E-Signature</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6678]">Current e-signature</p>
            <p className="mt-2 text-sm font-semibold text-[#163A7A]">{user?.full_name || blank}</p>
            {previewUrl ? (
              <img src={previewUrl} alt="Saved e-signature" className="mt-3 h-28 w-full rounded-lg border border-[#E5E8EF] bg-white object-contain" />
            ) : (
              <p className="mt-3 flex h-28 items-center justify-center rounded-lg border border-dashed border-[#D5DBE6] text-sm text-[#5B6678]">
                No signature is saved yet.
              </p>
            )}
            <p className="mt-3 text-sm font-medium text-[#0A1A45]">
              {hasSignature ? "Signature Uploaded" : "No signature uploaded"}
            </p>
            <p className="text-xs text-[#5B6678]">{signatureKind}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setChangingSignature((open) => !open)}
                className="rounded-lg bg-[#002583] px-3 py-2 text-sm font-semibold text-white"
              >
                Change Signature
              </button>
              <button
                type="button"
                disabled={busy || !hasSignature}
                onClick={() => void remove()}
                className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 disabled:opacity-40"
              >
                Remove
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E8EF] p-4">
            <p className="text-sm font-semibold text-[#0A1A45]">Upload signature</p>
            <p className="mt-1 text-xs text-[#5B6678]">PNG or JPEG, up to 1 MB.</p>
            {pendingPreview ? (
              <img src={pendingPreview} alt="Signature to upload" className="mt-3 h-28 w-full rounded-lg border border-[#E5E8EF] bg-white object-contain" />
            ) : (
              <p className="mt-3 flex h-28 items-center justify-center rounded-lg border border-dashed border-[#D5DBE6] text-sm text-[#5B6678]">
                The chosen image appears here.
              </p>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={(event) => chooseSignature(event.target.files?.[0])}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="rounded-lg border border-[#002583] px-3 py-2 text-sm font-semibold text-[#002583]"
              >
                Choose image
              </button>
              <button
                type="button"
                disabled={busy || !pendingFile}
                onClick={() => void saveUpload()}
                className="rounded-lg bg-[#002583] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Upload image
              </button>
              <button
                type="button"
                disabled={busy || !pendingFile}
                onClick={clearPending}
                className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 disabled:opacity-40"
              >
                Remove
              </button>
            </div>
          </div>
        </div>

        {changingSignature && (
          <div className="mt-4 space-y-4 border-t border-[#E5E8EF] pt-4">
            <div>
              <p className="text-sm font-semibold text-[#0A1A45]">Draw signature</p>
              <canvas
                ref={canvasRef}
                width={640}
                height={180}
                className="mt-2 w-full touch-none rounded-xl border border-dashed border-[#0095D9] bg-white"
                onPointerDown={startDraw}
                onPointerMove={draw}
                onPointerUp={() => {
                  drawing.current = false;
                }}
                onPointerLeave={() => {
                  drawing.current = false;
                }}
              />
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => canvasRef.current?.getContext("2d")?.clearRect(0, 0, 640, 180)}
                  className="rounded-lg border border-[#D5DBE6] px-3 py-2 text-sm"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveCanvas()}
                  className="rounded-lg bg-[#002583] px-3 py-2 text-sm font-semibold text-white"
                >
                  Save drawing
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {message ? <p className="text-sm text-[#1F9D55]">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
};

export default ProfilePage;
