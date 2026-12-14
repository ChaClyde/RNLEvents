import { useCallback, useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  MessageCircle,
  MoreVertical,
  Plus,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Permission } from "../../permissions";
import { usePermissions } from "../../hooks/usePermissions";
import { profilePhotoSrc } from "../../services/AxiosInstance";
import MessengerService, {
  GUIDE_QUESTIONS,
  type MessengerConversation,
  type MessengerMessage,
  type MessengerPerson,
} from "../../services/MessengerService";

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const conversationTitle = (item: MessengerConversation) => {
  if (item.kind === "assistant") return "FilSched Guide";
  if (item.kind === "group") return item.title || "Group";
  return item.person?.full_name ?? "Unknown user";
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";

const heroGradient = {
  backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
};

const cardClass =
  "rounded-[28px] bg-[var(--surface)] text-[var(--text)] shadow-[0_8px_24px_rgba(3,25,91,0.06)] ring-1 ring-[var(--border)]";

const inputClass =
  "w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--focus-ring)]";

const sectionLabelClass =
  "px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]";

const dayKey = (stamp: string | null) => (stamp && stamp.length >= 10 ? stamp.slice(0, 10) : "");

const pad = (value: number) => String(value).padStart(2, "0");
const toKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const dayLabel = (stamp: string | null) => {
  const key = dayKey(stamp);
  if (!key) return "";
  const today = new Date();
  if (key === toKey(today)) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (key === toKey(yesterday)) return "Yesterday";
  return key;
};

const clockLabel = (stamp: string | null) =>
  stamp && stamp.length >= 16 ? stamp.slice(11, 16) : "";

/** Chat list shows the time for today's messages and the date for older ones. */
const listStamp = (stamp: string | null) => {
  if (!stamp) return "";
  const label = dayLabel(stamp);
  if (label === "Today") return clockLabel(stamp);
  if (label === "Yesterday") return "Yesterday";
  return label.length >= 10 ? label.slice(5) : label;
};

type ListFilter = "all" | "unread" | "groups";

const FILTERS: { value: ListFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "groups", label: "Groups" },
];

/* ------------------------------------------------------------------ */
/* Avatar                                                             */
/* ------------------------------------------------------------------ */

const Avatar = ({
  kind,
  name,
  size = "md",
  active = false,
  photoUrl = null,
}: {
  kind: "direct" | "group" | "assistant";
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  active?: boolean;
  photoUrl?: string | null;
}) => {
  const [failed, setFailed] = useState(false);
  const dimension =
    size === "xl"
      ? "h-20 w-20 text-xl"
      : size === "lg"
        ? "h-12 w-12 text-sm"
        : size === "sm"
          ? "h-8 w-8 text-[11px]"
          : "h-11 w-11 text-sm";
  const iconSize = size === "xl" ? "h-8 w-8" : "h-4 w-4";
  const tone =
    kind === "assistant"
      ? "bg-[var(--brand-yellow)] text-[var(--on-yellow)]"
      : active
        ? "bg-[var(--primary)] text-white"
        : "bg-[var(--info-bg)] text-[var(--primary)]";
  const photo = !failed ? profilePhotoSrc(photoUrl) : null;

  if (kind === "direct" && photo) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full object-cover ring-2 ring-[var(--surface)] ${dimension}`}
      />
    );
  }

  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-[var(--surface)] ${dimension} ${tone}`}
    >
      {kind === "assistant" ? (
        <Sparkles className={iconSize} />
      ) : kind === "group" ? (
        <Users className={iconSize} />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Chat menu                                                          */
/* ------------------------------------------------------------------ */

const ChatMenu = ({
  archived,
  onArchive,
  onRestore,
  onDelete,
}: {
  archived: boolean;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label="Chat options"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setConfirming(false);
          setOpen((value) => !value);
        }}
        className="rounded-xl p-2 text-[var(--text-muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--heading)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open ? (
        <>
          <button
            type="button"
            aria-label="Close chat options"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-10 z-20 w-48 overflow-hidden rounded-2xl bg-[var(--surface)] py-1 text-sm shadow-[0_10px_30px_rgba(3,25,91,0.18)] ring-1 ring-[var(--border)]">
            {confirming ? (
              <div className="px-3 py-2.5">
                <p className="text-xs font-semibold text-[var(--heading)]">Delete this chat?</p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">This cannot be undone.</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onDelete();
                    }}
                    className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text-2)] hover:bg-[var(--surface-hover)]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (archived) onRestore();
                    else onArchive();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[var(--heading)] hover:bg-[var(--surface-2)]"
                >
                  {archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                  {archived ? "Restore chat" : "Archive chat"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <X className="h-4 w-4" />
                  Delete chat
                </button>
              </>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

const MessengerPage = () => {
  const { can } = usePermissions();
  const [box, setBox] = useState<"active" | "archived">("active");
  const [listFilter, setListFilter] = useState<ListFilter>("all");
  const [conversations, setConversations] = useState<MessengerConversation[]>([]);
  const [people, setPeople] = useState<MessengerPerson[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selected, setSelected] = useState<MessengerConversation | null>(null);
  const [messages, setMessages] = useState<MessengerMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [searching, setSearching] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [groupPeople, setGroupPeople] = useState<MessengerPerson[]>([]);
  const [guideOnly, setGuideOnly] = useState(false);

  const threadRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const nearBottomRef = useRef(true);
  const lastThreadRef = useRef<string>("");

  const loadConversations = useCallback(async () => {
    const response = await MessengerService.conversations(box === "archived");
    setConversations(response.data.data);
  }, [box]);

  const loadMessages = useCallback(async (conversationId: number) => {
    const response = await MessengerService.messages(conversationId);
    const data = response.data.data;
    setSelected({
      conversation_id: data.conversation_id,
      kind: data.kind,
      title: data.title,
      person: data.person,
      members: data.members,
      last_message: data.last_message,
      last_message_at: data.last_message_at,
      unread_count: data.unread_count,
      archived: data.archived,
    });
    setMessages(data.messages);
  }, []);

  useEffect(() => {
    if (!can(Permission.MESSENGER_VIEW)) return;
    let active = true;
    const refresh = async () => {
      try {
        await loadConversations();
      } catch (err) {
        if (active) {
          setError(
            isAxiosError(err) && err.response?.status === 403
              ? "You do not have permission to use Messenger."
              : "Unable to load conversations.",
          );
        }
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 8000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [can, loadConversations]);

  useEffect(() => {
    if (!can(Permission.MESSENGER_VIEW)) return;
    const term = search.trim();
    if (!term) {
      setPeople([]);
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void MessengerService.users(term)
        .then((response) => {
          if (active) {
            setPeople(response.data.data);
            setError("");
          }
        })
        .catch(() => {
          if (active) setError("Unable to search people. Please try again.");
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [can, search]);

  useEffect(() => {
    if (!selectedId || !can(Permission.MESSENGER_VIEW) || guideOnly) return;
    let active = true;
    const refresh = async () => {
      try {
        await loadMessages(selectedId);
        await loadConversations();
      } catch {
        if (active) setError("Unable to load this conversation.");
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [can, guideOnly, loadConversations, loadMessages, selectedId]);

  // Keep the view pinned to the newest message, but never yank the reader
  // away from older messages they scrolled up to read.
  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    const threadKey = guideOnly ? "guide" : String(selectedId ?? "");
    const switched = lastThreadRef.current !== threadKey;
    lastThreadRef.current = threadKey;
    if (switched || nearBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight });
      nearBottomRef.current = true;
    }
  }, [messages, selectedId, guideOnly]);

  const handleThreadScroll = () => {
    const el = threadRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const resizeDraft = () => {
    const el = draftRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  useEffect(() => {
    resizeDraft();
  }, [draft]);

  const openPerson = async (userId: number) => {
    setError("");
    setGuideOnly(false);
    try {
      const response = await MessengerService.open(userId);
      setSelectedId(response.data.data.conversation_id);
      setSelected({
        conversation_id: response.data.data.conversation_id,
        kind: "direct",
        person: response.data.data.person,
        last_message: null,
        last_message_at: null,
        unread_count: 0,
      });
      setSearch("");
      setPeople([]);
      setBox("active");
      await loadConversations();
    } catch {
      setError("That person cannot be messaged right now.");
    }
  };

  const sendMessage = async (text?: string) => {
    const body = (text ?? draft).trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    nearBottomRef.current = true;
    try {
      if (guideOnly || selected?.kind === "assistant") {
        const response = await MessengerService.ask(body);
        setGuideOnly(false);
        setSelectedId(response.data.data.conversation_id);
        setMessages((current) => [...current, ...response.data.data.messages]);
        setDraft("");
        setBox("active");
        await loadConversations();
        return;
      }
      if (!selectedId) return;
      const response = await MessengerService.send(selectedId, body);
      setMessages((current) => [...current, response.data.data]);
      setDraft("");
      await loadConversations();
    } catch {
      setError("The message was not sent. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const moveConversation = async (conversationId: number, mode: "archive" | "restore") => {
    setError("");
    try {
      if (mode === "archive") await MessengerService.archive(conversationId);
      else await MessengerService.restore(conversationId);
      if (selectedId === conversationId) {
        setSelectedId(null);
        setSelected(null);
        setMessages([]);
      }
      await loadConversations();
    } catch {
      setError("That conversation could not be updated.");
    }
  };

  const deleteConversation = async (conversationId: number) => {
    setError("");
    try {
      await MessengerService.remove(conversationId);
      if (selectedId === conversationId) {
        setSelectedId(null);
        setSelected(null);
        setMessages([]);
      }
      await loadConversations();
    } catch {
      setError("That conversation could not be deleted.");
    }
  };

  const createGroup = async () => {
    if (groupTitle.trim() === "" || groupPeople.length < 2) {
      setError("Name the group and choose at least two other people.");
      return;
    }
    setError("");
    try {
      const response = await MessengerService.group(
        groupTitle.trim(),
        groupPeople.map((person) => person.user_id),
      );
      setGroupOpen(false);
      setGroupTitle("");
      setGroupPeople([]);
      setSearch("");
      setGuideOnly(false);
      setBox("active");
      setSelectedId(response.data.data.conversation_id);
      setSelected(response.data.data);
      setMessages([]);
      await loadConversations();
    } catch {
      setError("The group could not be created. Choose active users and try again.");
    }
  };

  const toggleGroupPerson = (person: MessengerPerson) => {
    setGroupPeople((current) =>
      current.some((item) => item.user_id === person.user_id)
        ? current.filter((item) => item.user_id !== person.user_id)
        : [...current, person],
    );
  };

  const closeThread = () => {
    setGuideOnly(false);
    setSelectedId(null);
    setSelected(null);
    setMessages([]);
  };

  if (!can(Permission.MESSENGER_VIEW)) {
    return (
      <div className={`${cardClass} p-8`}>
        <h1 className="text-2xl font-bold text-[var(--heading)]">Messenger</h1>
        <p className="mt-2 text-sm text-[var(--text-2)]">Messenger is not available for this role.</p>
      </div>
    );
  }

  /* ----- derived ----- */

  const guideVisible = box === "active" && !conversations.some((item) => item.kind === "assistant");
  const threadOpen = guideOnly || (selectedId !== null && selected);
  const isGuideThread = guideOnly || selected?.kind === "assistant";

  const visibleConversations = conversations.filter((item) => {
    if (listFilter === "unread") return item.unread_count > 0;
    if (listFilter === "groups") return item.kind === "group";
    return true;
  });
  const totalUnread = conversations.reduce((sum, item) => sum + item.unread_count, 0);

  const threadTitle = guideOnly ? "FilSched Guide" : selected ? conversationTitle(selected) : "";
  const threadSubtitle = isGuideThread
    ? "Ask about booking, approvals, charges, or how FilSched works."
    : selected?.kind === "group"
      ? selected.members?.map((member) => member.full_name).join(", ")
      : [selected?.person?.role, selected?.person?.office].filter(Boolean).join(" · ");
  const threadKind: "direct" | "group" | "assistant" = isGuideThread
    ? "assistant"
    : (selected?.kind as "direct" | "group") === "group"
      ? "group"
      : "direct";

  /* ----- render ----- */

  return (
    <div className="space-y-4">
      {/* Banner */}
      <header
        className="flex items-center justify-between gap-4 rounded-[28px] px-8 py-5 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
        style={heroGradient}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="mt-1 text-[28px] font-bold leading-[1.15]">Messenger</h1>
          <p className="mt-1 text-sm leading-tight text-white/90">
            Chats, groups, and the FilSched Guide in one place.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {totalUnread > 0 ? (
            <span className="hidden rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold ring-1 ring-white/25 sm:inline-flex">
              {totalUnread} unread
            </span>
          ) : null}
          <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FFB800] text-[#112138] sm:flex">
            <MessageCircle className="h-7 w-7" />
          </span>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss"
            className="rounded-lg p-1 hover:bg-red-100 dark:hover:bg-red-900/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div
        className={`grid h-[calc(100vh-17rem)] min-h-[34rem] gap-4 ${
          threadOpen
            ? "lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[21rem_minmax(0,1fr)_17rem]"
            : "lg:grid-cols-[22rem_minmax(0,1fr)]"
        }`}
      >
        {/* ---------------- Sidebar ---------------- */}
        <aside
          className={`${cardClass} min-h-0 flex-col overflow-hidden ${
            threadOpen ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="space-y-3 p-4 pb-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-base font-bold text-[var(--heading)]">
                {box === "active" ? "Recent chats" : "Archived chats"}
              </h2>
              <button
                type="button"
                onClick={() => setGroupOpen((open) => !open)}
                aria-expanded={groupOpen}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                  groupOpen ? "text-white" : "bg-[#FFB800] text-[#112138] hover:brightness-95"
                }`}
                style={groupOpen ? heroGradient : undefined}
              >
                <Plus className={`h-3.5 w-3.5 transition-transform ${groupOpen ? "rotate-45" : ""}`} />
                New group
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find a person by name or office"
                aria-label="Find a person"
                className={`${inputClass} pl-10`}
              />
            </div>

            {groupOpen ? (
              <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--info-bg)] p-3">
                <input
                  value={groupTitle}
                  onChange={(event) => setGroupTitle(event.target.value)}
                  placeholder="Group name"
                  aria-label="Group name"
                  className={inputClass}
                />
                <p className="text-xs text-[var(--text-2)]">
                  Search above, then tap people to add them. Choose at least two.
                </p>
                {groupPeople.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {groupPeople.map((person) => (
                      <button
                        key={person.user_id}
                        type="button"
                        onClick={() => toggleGroupPerson(person)}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                        style={heroGradient}
                      >
                        {person.full_name}
                        <X className="h-3 w-3" />
                        <span className="sr-only">Remove</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void createGroup()}
                    className="rounded-full px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
                    style={heroGradient}
                  >
                    Create group
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGroupOpen(false);
                      setGroupTitle("");
                      setGroupPeople([]);
                    }}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--heading)] transition hover:bg-[var(--surface-hover)]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            <div className="flex rounded-full bg-[var(--surface-2)] p-1" role="tablist" aria-label="Chat box">
              {(["active", "archived"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={box === value}
                  onClick={() => setBox(value)}
                  className={`flex-1 rounded-full px-3 py-1.5 text-xs font-bold capitalize transition ${
                    box === value
                      ? "bg-[var(--primary)] text-white shadow-sm"
                      : "text-[var(--text-2)] hover:bg-[var(--surface)]"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5">
              {FILTERS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setListFilter(item.value)}
                  aria-pressed={listFilter === item.value}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    listFilter === item.value
                      ? "bg-[var(--info-bg)] text-[var(--primary)] ring-1 ring-[var(--primary)]"
                      : "text-[var(--text-2)] ring-1 ring-[var(--border)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto border-t border-[var(--border)] p-2">
            {/* People search results */}
            {search.trim() ? (
              <div className="mb-3">
                <h2 className={sectionLabelClass}>People</h2>
                {searching ? (
                  <p className="px-2 py-2 text-sm text-[var(--text-muted)]">Searching...</p>
                ) : people.length === 0 ? (
                  <p className="px-2 py-2 text-sm text-[var(--text-muted)]">
                    No one matches that name, username, or office.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {people.map((item) => {
                      const picked = groupPeople.some((person) => person.user_id === item.user_id);
                      return (
                        <li key={item.user_id}>
                          <button
                            type="button"
                            onClick={() =>
                              groupOpen ? toggleGroupPerson(item) : void openPerson(item.user_id)
                            }
                            className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-[var(--surface-hover)] ${
                              picked ? "bg-[var(--info-bg)]" : ""
                            }`}
                          >
                            <Avatar kind="direct" name={item.full_name} photoUrl={item.profile_photo_url} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold text-[var(--heading)]">
                                {item.full_name}
                              </span>
                              <span className="block truncate text-xs text-[var(--text-2)]">
                                {[item.role, item.office].filter(Boolean).join(" · ") || "FilSched user"}
                              </span>
                            </span>
                            {groupOpen && picked ? (
                              <Check className="h-4 w-4 shrink-0 text-green-600" />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}

            <h2 className={sectionLabelClass}>{box === "active" ? "Active chats" : "Archived chats"}</h2>

            {guideVisible && listFilter === "all" ? (
              <button
                type="button"
                onClick={() => {
                  setGuideOnly(true);
                  setSelectedId(null);
                  setSelected(null);
                  setMessages([]);
                }}
                className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition ${
                  guideOnly ? "bg-[var(--info-bg)]" : "hover:bg-[var(--surface-hover)]"
                }`}
              >
                <Avatar kind="assistant" name="FilSched Guide" active={guideOnly} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[var(--heading)]">FilSched Guide</span>
                  <span className="block truncate text-xs text-[var(--text-2)]">
                    Booking help and questions about FilSched
                  </span>
                </span>
              </button>
            ) : null}

            {visibleConversations.length === 0 && !(guideVisible && listFilter === "all") ? (
              <div className="flex flex-col items-center px-3 py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-2)] text-[var(--text-muted)]">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-[var(--heading)]">
                  {listFilter === "unread"
                    ? "You're all caught up"
                    : listFilter === "groups"
                      ? "No group chats"
                      : box === "active"
                        ? "No active chats yet"
                        : "No archived chats"}
                </p>
                <p className="mt-1 max-w-[14rem] text-xs text-[var(--text-muted)]">
                  {box === "active" && listFilter === "all"
                    ? "Search for a person above to start a conversation."
                    : "Try a different filter."}
                </p>
              </div>
            ) : (
              <ul className="space-y-1">
                {visibleConversations.map((item) => {
                  const isActive = selectedId === item.conversation_id && !guideOnly;
                  const title = conversationTitle(item);
                  const unread = item.unread_count > 0;
                  return (
                    <li key={item.conversation_id}>
                      <div
                        className={`flex items-center gap-1 rounded-2xl pr-1 transition ${
                          isActive ? "bg-[var(--info-bg)]" : "hover:bg-[var(--surface-hover)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setGuideOnly(false);
                            setSelectedId(item.conversation_id);
                          }}
                          aria-current={isActive ? "true" : undefined}
                          className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left"
                        >
                          <Avatar
                            kind={
                              item.kind === "group"
                                ? "group"
                                : item.kind === "assistant"
                                  ? "assistant"
                                  : "direct"
                            }
                            name={title}
                            active={isActive}
                            photoUrl={item.person?.profile_photo_url}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-2">
                              <span
                                className={`truncate text-sm text-[var(--heading)] ${
                                  unread ? "font-extrabold" : "font-bold"
                                }`}
                              >
                                {title}
                              </span>
                              <span
                                className={`shrink-0 text-[11px] ${
                                  unread ? "font-bold text-[var(--primary)]" : "text-[var(--text-muted)]"
                                }`}
                              >
                                {listStamp(item.last_message_at)}
                              </span>
                            </span>
                            <span className="mt-0.5 flex items-center gap-2">
                              <span
                                className={`block min-w-0 flex-1 truncate text-xs ${
                                  unread ? "font-semibold text-[var(--text)]" : "text-[var(--text-2)]"
                                }`}
                              >
                                {item.kind === "group" ? `${item.members?.length ?? 0} members · ` : ""}
                                {item.last_message ?? "No messages yet"}
                              </span>
                              {unread ? (
                                <span className="shrink-0 rounded-full bg-[var(--primary)] px-2 py-0.5 text-[11px] font-bold text-white">
                                  {item.unread_count}
                                </span>
                              ) : null}
                            </span>
                          </span>
                        </button>
                        <ChatMenu
                          archived={box === "archived"}
                          onArchive={() => void moveConversation(item.conversation_id, "archive")}
                          onRestore={() => void moveConversation(item.conversation_id, "restore")}
                          onDelete={() => void deleteConversation(item.conversation_id)}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* ---------------- Thread ---------------- */}
        <section
          className={`${cardClass} min-h-0 flex-col overflow-hidden ${threadOpen ? "flex" : "hidden lg:flex"}`}
        >
          {threadOpen ? (
            <>
              <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={closeThread}
                  aria-label="Back to chats"
                  className="rounded-full p-1.5 text-[var(--heading)] transition hover:bg-[var(--surface-hover)] lg:hidden"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <Avatar
                  kind={threadKind}
                  name={threadTitle}
                  size="lg"
                  active
                  photoUrl={selected?.person?.profile_photo_url}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-bold text-[var(--heading)]">{threadTitle}</h2>
                  <p className="truncate text-xs text-[var(--text-2)]">{threadSubtitle}</p>
                </div>
                {selectedId && !guideOnly ? (
                  <ChatMenu
                    archived={box === "archived"}
                    onArchive={() => void moveConversation(selectedId, "archive")}
                    onRestore={() => void moveConversation(selectedId, "restore")}
                    onDelete={() => void deleteConversation(selectedId)}
                  />
                ) : null}
              </div>

              <div
                ref={threadRef}
                onScroll={handleThreadScroll}
                className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg)] px-4 py-4 sm:px-6"
              >
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[var(--info-bg)] text-[var(--primary)]">
                      {isGuideThread ? <Sparkles className="h-7 w-7" /> : <MessageCircle className="h-7 w-7" />}
                    </span>
                    <p className="mt-3 text-sm font-semibold text-[var(--heading)]">
                      {isGuideThread ? "Ask the FilSched Guide" : "Say hello"}
                    </p>
                    <p className="mt-1 max-w-xs text-sm text-[var(--text-2)]">
                      {isGuideThread
                        ? "Pick a question, or type your own below."
                        : "No messages yet. Send the first one."}
                    </p>
                    {isGuideThread ? (
                      <div className="mt-5 flex max-w-lg flex-wrap justify-center gap-2">
                        {GUIDE_QUESTIONS.map((question) => (
                          <button
                            key={question}
                            type="button"
                            disabled={sending}
                            onClick={() => void sendMessage(question)}
                            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-left text-xs font-semibold text-[var(--primary)] shadow-sm transition hover:bg-[var(--surface-hover)] disabled:opacity-50"
                          >
                            {question}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div>
                    {messages.map((message, index) => {
                      const previous = messages[index - 1];
                      const next = messages[index + 1];
                      const newDay =
                        dayLabel(message.created_at) !== "" &&
                        dayKey(message.created_at) !== dayKey(previous?.created_at ?? null);

                      const sameAsPrevious =
                        !!previous &&
                        !newDay &&
                        previous.mine === message.mine &&
                        (previous.sender_name ?? "") === (message.sender_name ?? "");
                      const sameAsNext =
                        !!next &&
                        dayKey(next.created_at) === dayKey(message.created_at) &&
                        next.mine === message.mine &&
                        (next.sender_name ?? "") === (message.sender_name ?? "");

                      const first = !sameAsPrevious;
                      const last = !sameAsNext;

                      const radius = message.mine
                        ? `rounded-[20px] ${first ? "" : "rounded-tr-md"} ${last ? "rounded-br-md" : "rounded-br-md"}`
                        : `rounded-[20px] ${first ? "" : "rounded-tl-md"} ${last ? "rounded-bl-md" : "rounded-bl-md"}`;

                      return (
                        <div key={message.message_id}>
                          {newDay ? (
                            <div className="my-4 flex justify-center">
                              <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-2)] shadow-sm ring-1 ring-[var(--border)]">
                                {dayLabel(message.created_at)}
                              </span>
                            </div>
                          ) : null}

                          <div
                            className={`flex items-end gap-2 ${first ? "mt-3" : "mt-0.5"} ${
                              message.mine ? "justify-end" : "justify-start"
                            }`}
                          >
                            {!message.mine ? (
                              last ? (
                                <Avatar
                                  kind={message.from_assistant ? "assistant" : "direct"}
                                  name={message.sender_name ?? threadTitle}
                                  size="sm"
                                  photoUrl={message.sender_photo_url ?? selected?.person?.profile_photo_url}
                                />
                              ) : (
                                <span className="h-8 w-8 shrink-0" aria-hidden />
                              )
                            ) : null}

                            <div
                              className={`max-w-[78%] px-4 py-2 text-sm shadow-sm ${radius} ${
                                message.mine
                                  ? "bg-[var(--primary)] text-white"
                                  : "bg-[var(--surface)] text-[var(--text)] ring-1 ring-[var(--border)]"
                              }`}
                            >
                              {!message.mine && message.sender_name && first ? (
                                <p className="mb-0.5 text-[11px] font-bold text-[var(--primary)]">
                                  {message.sender_name}
                                </p>
                              ) : null}
                              <p className="whitespace-pre-wrap break-words leading-relaxed">{message.body}</p>
                              {last ? (
                                <p
                                  className={`mt-1 text-right text-[10px] ${
                                    message.mine ? "text-white/75" : "text-[var(--text-muted)]"
                                  }`}
                                >
                                  {clockLabel(message.created_at) || message.created_at}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {isGuideThread && messages.length > 0 ? (
                <div className="flex gap-2 overflow-x-auto border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                  {GUIDE_QUESTIONS.map((question) => (
                    <button
                      key={question}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessage(question)}
                      className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--info-bg)] px-3.5 py-1.5 text-left text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--surface-hover)] disabled:opacity-50"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              ) : null}

              <form
                className="flex items-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendMessage();
                }}
              >
                <label className="sr-only" htmlFor="messenger-draft">
                  Message
                </label>
                <div className="relative flex-1">
                  <textarea
                    id="messenger-draft"
                    ref={draftRef}
                    rows={1}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        void sendMessage();
                      }
                    }}
                    maxLength={2000}
                    placeholder={isGuideThread ? "Ask the FilSched Guide" : "Write a message"}
                    className="block max-h-[140px] w-full resize-none rounded-[22px] border border-[var(--border)] bg-[var(--surface-2)] px-5 py-3 text-sm leading-snug text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--focus-ring)]"
                  />
                  {draft.length > 1800 ? (
                    <span className="pointer-events-none absolute -top-5 right-3 text-[11px] tabular-nums text-[var(--text-muted)]">
                      {draft.length}/2000
                    </span>
                  ) : null}
                </div>
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Send"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-md transition hover:bg-[var(--primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="sr-only">{sending ? "Sending" : "Send"}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center bg-[var(--bg)] p-8 text-center">
              <span
                className="flex h-20 w-20 items-center justify-center rounded-3xl text-white shadow-lg"
                style={heroGradient}
              >
                <MessageCircle className="h-9 w-9" />
              </span>
              <h2 className="mt-5 text-lg font-bold text-[var(--heading)]">Your messages</h2>
              <p className="mt-1 max-w-sm text-sm text-[var(--text-2)]">
                Choose a chat, start a group, or ask the FilSched Guide.
              </p>
              <button
                type="button"
                onClick={() => {
                  setGuideOnly(true);
                  setSelectedId(null);
                  setSelected(null);
                  setMessages([]);
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:brightness-95"
              >
                <Sparkles className="h-4 w-4" />
                Ask the FilSched Guide
              </button>
            </div>
          )}
        </section>

        {/* ---------------- Details ---------------- */}
        {threadOpen ? (
          <aside className={`${cardClass} hidden min-h-0 flex-col overflow-y-auto xl:flex`}>
            <div
              className="flex flex-col items-center rounded-t-[28px] px-5 pb-5 pt-6 text-center text-white"
              style={heroGradient}
            >
              <Avatar
                kind={threadKind}
                name={threadTitle}
                size="xl"
                active
                photoUrl={selected?.person?.profile_photo_url}
              />
              <h2 className="mt-3 text-base font-bold">{threadTitle}</h2>
              <p className="mt-1 text-xs leading-relaxed text-white/80">
                {isGuideThread
                  ? "Virtual assistant"
                  : selected?.kind === "group"
                    ? `${selected.members?.length ?? 0} members`
                    : selected?.person?.role || "FilSched user"}
              </p>
            </div>

            <div className="space-y-4 p-5">
              {isGuideThread ? (
                <div className="rounded-2xl bg-[var(--surface-2)] px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">About</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-2)]">
                    Ask about venues, vehicles, approvals, and how FilSched works. Suggested questions
                    appear above the message box.
                  </p>
                </div>
              ) : selected?.kind === "group" ? (
                <div className="rounded-2xl bg-[var(--surface-2)] px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Members
                  </p>
                  <ul className="mt-2.5 space-y-2.5">
                    {(selected.members ?? []).map((member) => (
                      <li key={member.user_id} className="flex items-center gap-2.5">
                        <Avatar
                          kind="direct"
                          name={member.full_name}
                          size="sm"
                          photoUrl={member.profile_photo_url}
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-[var(--heading)]">
                            {member.full_name}
                          </span>
                          <span className="block truncate text-xs text-[var(--text-2)]">
                            {[member.role, member.office].filter(Boolean).join(" · ") || "FilSched user"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <dl className="space-y-3 rounded-2xl bg-[var(--surface-2)] px-4 py-3 text-sm">
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Role
                    </dt>
                    <dd className="mt-0.5 text-[var(--text)]">{selected?.person?.role || "Not recorded"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Office
                    </dt>
                    <dd className="mt-0.5 text-[var(--text)]">{selected?.person?.office || "Not recorded"}</dd>
                  </div>
                </dl>
              )}

              {selectedId && !guideOnly ? (
                <button
                  type="button"
                  onClick={() =>
                    void moveConversation(selectedId, box === "archived" ? "restore" : "archive")
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--heading)] transition hover:bg-[var(--surface-hover)]"
                >
                  {box === "archived" ? (
                    <ArchiveRestore className="h-4 w-4" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                  {box === "archived" ? "Restore chat" : "Archive chat"}
                </button>
              ) : null}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
};

export default MessengerPage;