import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Megaphone,
  PenSquare,
  Send,
  Trash2,
} from "lucide-react";
import AnnouncementService, {
  type Announcement,
} from "../../services/AnnouncementService";

const TITLE_MAX = 150;
const BODY_MAX = 2000;
const LONG_BODY = 220;
const NEW_WINDOW_MS = 48 * 60 * 60 * 1000;

/* ---------- helpers ---------- */

const parseDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const date = new Date(value.includes(" ") ? value.replace(" ", "T") : value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatRelative = (value?: string | null): string => {
  if (!value) return "";
  const date = parseDate(value);
  if (!date) return value;

  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
};

const formatFull = (value?: string | null): string => {
  const date = parseDate(value);
  return date ? date.toLocaleString() : value ?? "";
};

const isRecent = (value?: string | null): boolean => {
  const date = parseDate(value);
  return !!date && Date.now() - date.getTime() < NEW_WINDOW_MS;
};

const initials = (name?: string | null): string => {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
};

const roleStyle = (role?: string | null): string => {
  const r = (role ?? "").toLowerCase();
  if (r.includes("super")) return "bg-[#FFF4D1] text-[#8A6100] ring-[#FFE08A]";
  if (r.includes("event")) return "bg-[#E3EBFF] text-[#002583] ring-[#C9D8FF]";
  if (r.includes("vehicle")) return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  return "bg-slate-100 text-slate-700 ring-slate-200";
};

/* ---------- component ---------- */

const AnnouncementBoard = ({
  limit,
  showComposer = false,
}: {
  limit?: number;
  showComposer?: boolean;
}) => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [canPublish, setCanPublish] = useState(false);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const load = useCallback(async () => {
    const response = await AnnouncementService.list();
    setCanPublish(response.data.can_publish);
    setItems(response.data.data);
  }, []);

  useEffect(() => {
    let active = true;
    load()
      .catch(() => {
        if (active) setError("Unable to load announcements.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  // Auto-dismiss the success message
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(""), 3500);
    return () => window.clearTimeout(timer);
  }, [success]);

  const canSubmit = !!title.trim() && !!body.trim() && !saving;

  const post = async () => {
    if (!canSubmit) return;

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await AnnouncementService.create({ title: title.trim(), body: body.trim() });
      setTitle("");
      setBody("");
      await load();
      setSuccess("Announcement posted.");
    } catch {
      setError("The announcement was not posted.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    setError("");
    setSuccess("");
    setRemovingId(id);
    try {
      await AnnouncementService.remove(id);
      setConfirmingId(null);
      await load();
      setSuccess("Announcement removed.");
    } catch {
      setError("The announcement was not removed.");
    } finally {
      setRemovingId(null);
    }
  };

  const toggleExpanded = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visible = useMemo(() => (limit ? items.slice(0, limit) : items), [items, limit]);
  const compact = !!limit;
  const composerShown = showComposer && canPublish;

  /* ----- pieces ----- */

  const statusMessages = (
    <div aria-live="polite" className="space-y-2">
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
      {success ? (
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      ) : null}
    </div>
  );

  const composer = composerShown ? (
    <form
      className="space-y-4 rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF] lg:sticky lg:top-4"
      onSubmit={(event) => {
        event.preventDefault();
        void post();
      }}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4D1] text-[#8A6100]">
          <PenSquare className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-[#002583]">New announcement</h2>
          <p className="text-xs text-slate-500">Visible on every dashboard.</p>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="announcement-title" className="text-xs font-semibold text-[#1B3A80]">
            Title
          </label>
          <span className="text-[11px] tabular-nums text-slate-400">
            {title.length}/{TITLE_MAX}
          </span>
        </div>
        <input
          id="announcement-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={TITLE_MAX}
          placeholder="e.g. Shuttle schedule update"
          className="mt-1 w-full rounded-xl border border-[#E5E8EF] bg-[#FAFBFF] px-3 py-2 text-sm text-[#1B3A80] outline-none transition placeholder:text-slate-400 focus:border-transparent focus:bg-white focus:ring-2 focus:ring-[#FFB800]"
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="announcement-body" className="text-xs font-semibold text-[#1B3A80]">
            Message
          </label>
          <span
            className={`text-[11px] tabular-nums ${
              body.length > BODY_MAX * 0.9 ? "text-amber-600" : "text-slate-400"
            }`}
          >
            {body.length}/{BODY_MAX}
          </span>
        </div>
        <textarea
          id="announcement-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              void post();
            }
          }}
          maxLength={BODY_MAX}
          rows={6}
          placeholder="Write the announcement…"
          className="mt-1 w-full resize-y rounded-xl border border-[#E5E8EF] bg-[#FAFBFF] px-3 py-2 text-sm text-[#1B3A80] outline-none transition placeholder:text-slate-400 focus:border-transparent focus:bg-white focus:ring-2 focus:ring-[#FFB800]"
        />
        <p className="mt-1 text-[11px] text-slate-400">Tip: press Ctrl/Cmd + Enter to post.</p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-4 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#002583] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Posting…
            </>
          ) : (
            <>
              <Send className="h-4 w-4" /> Post announcement
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setTitle("");
            setBody("");
          }}
          disabled={saving || (!title && !body)}
          className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 disabled:opacity-40"
        >
          Clear
        </button>
      </div>
    </form>
  ) : null;

  const skeleton = (
    <ul className="space-y-3" aria-busy="true" aria-label="Loading announcements">
      {[0, 1, 2].map((i) => (
        <li key={i} className="animate-pulse rounded-2xl bg-white p-4 ring-1 ring-[#E5E8EF]">
          <div className="flex gap-3">
            <div className="h-10 w-10 rounded-full bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-1/3 rounded bg-slate-200" />
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-2/3 rounded bg-slate-100" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );

  const empty = (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#D6DDEB] bg-[#F5F8FF] px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#1B3A80] shadow-sm">
        <Megaphone className="h-5 w-5" />
      </span>
      <p className="mt-3 text-sm font-semibold text-[#002583]">No announcements yet</p>
      <p className="mt-1 max-w-xs text-xs text-slate-500">
        {composerShown
          ? "Post the first notice using the form."
          : "New notices from the admins will show up here."}
      </p>
    </div>
  );

  const list = (
    <ul className="space-y-3">
      {visible.map((item) => {
        const long = item.body.length > LONG_BODY;
        const isOpen = expanded.has(item.announcement_id);
        const confirming = confirmingId === item.announcement_id;
        const removing = removingId === item.announcement_id;
        const fresh = isRecent(item.created_at);

        return (
          <li
            key={item.announcement_id}
            className="group relative overflow-hidden rounded-2xl bg-white p-4 shadow-[0_2px_8px_rgba(0,37,131,0.05)] ring-1 ring-[#E5E8EF] transition hover:shadow-[0_6px_18px_rgba(0,37,131,0.10)]"
          >
            <span
              aria-hidden
              className={`absolute inset-y-0 left-0 w-1 ${fresh ? "bg-[#FFB800]" : "bg-[#E3EBFF]"}`}
            />

            <div className="flex items-start gap-3 pl-2">
              <span
                aria-hidden
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#002583] to-[#1B3A80] text-xs font-bold text-white"
              >
                {initials(item.author_name)}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="break-words text-[15px] font-semibold leading-snug text-[#002583]">
                    {item.title}
                  </h3>
                  {fresh ? (
                    <span className="rounded-full bg-[#FFB800] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#112138]">
                      New
                    </span>
                  ) : null}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  {item.author_name ? (
                    <span className="font-medium text-[#1B3A80]">{item.author_name}</span>
                  ) : null}
                  {item.author_role ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${roleStyle(
                        item.author_role,
                      )}`}
                    >
                      {item.author_role}
                    </span>
                  ) : null}
                  {item.created_at ? (
                    <time dateTime={item.created_at} title={formatFull(item.created_at)}>
                      {formatRelative(item.created_at)}
                    </time>
                  ) : null}
                </div>

                <p
                  className={`mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#1B3A80] ${
                    long && !isOpen ? "line-clamp-3" : ""
                  }`}
                >
                  {item.body}
                </p>

                {long ? (
                  <button
                    type="button"
                    onClick={() => toggleExpanded(item.announcement_id)}
                    aria-expanded={isOpen}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#002583] hover:underline"
                  >
                    {isOpen ? "Show less" : "Read more"}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                ) : null}
              </div>

              {canPublish ? (
                <div className="shrink-0">
                  {confirming ? (
                    <div className="flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-xs">
                      <span className="font-semibold text-rose-700">Remove?</span>
                      <button
                        type="button"
                        onClick={() => void remove(item.announcement_id)}
                        disabled={removing}
                        className="rounded px-1.5 py-0.5 font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        {removing ? "…" : "Yes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        disabled={removing}
                        className="rounded px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-white"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingId(item.announcement_id)}
                      aria-label={`Remove announcement: ${item.title}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );

  const feedContent = loading ? skeleton : visible.length === 0 ? empty : list;

  /* ----- compact (dashboard widget) ----- */
  if (compact) {
    return (
      <section className="rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E3EBFF] text-[#002583]">
              <Megaphone className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold text-[#002583]">Announcements</h2>
            {items.length > 0 ? (
              <span className="rounded-full bg-[#F1F4FA] px-2 py-0.5 text-xs font-semibold text-[#1B3A80]">
                {items.length}
              </span>
            ) : null}
          </div>
          {limit && items.length > limit ? (
            <Link
              to="/announcements"
              className="rounded-full bg-[#F1F4FA] px-3 py-1 text-xs font-semibold text-[#002583] transition hover:bg-[#E3EBFF]"
            >
              View all
            </Link>
          ) : null}
        </div>

        <div className="mt-4 space-y-3">
          {statusMessages}
          {feedContent}
        </div>
      </section>
    );
  }

  /* ----- full page ----- */
  return (
    <section
      className={
        composerShown ? "grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start" : "space-y-4"
      }
    >
      {composer}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#1B3A80]">
            Latest notices
          </h2>
          {items.length > 0 ? (
            <span className="text-xs text-slate-500">
              {items.length} {items.length === 1 ? "announcement" : "announcements"}
            </span>
          ) : null}
        </div>
        {statusMessages}
        {feedContent}
      </div>
    </section>
  );
};

export default AnnouncementBoard;