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

const cardClass =
  "rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900";

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#0095D9] focus:bg-white dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:bg-gray-900";

const Avatar = ({
  kind,
  name,
  size = "md",
  active = false,
  photoUrl = null,
}: {
  kind: "direct" | "group" | "assistant";
  name: string;
  size?: "sm" | "md" | "lg";
  active?: boolean;
  photoUrl?: string | null;
}) => {
  const [failed, setFailed] = useState(false);
  const dimension =
    size === "lg" ? "h-11 w-11 text-sm" : size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-sm";
  const tone =
    kind === "assistant"
      ? "bg-amber-400 text-[#003B5C]"
      : active
        ? "bg-white/20 text-white"
        : "bg-sky-100 text-[#00679E] dark:bg-sky-900/40 dark:text-sky-300";
  const photo = !failed ? profilePhotoSrc(photoUrl) : null;

  if (kind === "direct" && photo) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full object-cover ${dimension}`}
      />
    );
  }

  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${dimension} ${tone}`}
    >
      {kind === "assistant" ? (
        <Sparkles className="h-4 w-4" />
      ) : kind === "group" ? (
        <Users className="h-4 w-4" />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
};

const ChatMenu = ({
  archived,
  onArchive,
  onRestore,
  onDelete,
  light = false,
}: {
  archived: boolean;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
  light?: boolean;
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
        className={`rounded-lg p-1.5 transition ${
          light
            ? "text-white/90 hover:bg-white/15"
            : "text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
        }`}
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
          <div className="absolute right-0 top-9 z-20 w-44 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 text-sm shadow-lg dark:border-gray-700 dark:bg-gray-900">
            {confirming ? (
              <div className="px-3 py-2">
                <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                  Delete this chat?
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onDelete();
                    }}
                    className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="rounded-lg px-2.5 py-1 text-xs font-semibold text-gray-600 dark:text-gray-300"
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
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  {archived ? (
                    <ArchiveRestore className="h-4 w-4" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                  {archived ? "Restore" : "Archive"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <X className="h-4 w-4" />
                  Delete
                </button>
              </>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};

const MessengerPage = () => {
  const { can } = usePermissions();
  const [box, setBox] = useState<"active" | "archived">("active");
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

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages]);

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
      const response = await MessengerService.send(selectedId, draft.trim());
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
        <h1 className="text-2xl font-bold text-[#003B5C] dark:text-white">Messenger</h1>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          Messenger is not available for this role.
        </p>
      </div>
    );
  }

  const guideVisible =
    box === "active" && !conversations.some((item) => item.kind === "assistant");
  const threadOpen = guideOnly || (selectedId !== null && selected);
  const isGuideThread = guideOnly || selected?.kind === "assistant";

  const threadTitle = guideOnly
    ? "FilSched Guide"
    : selected
      ? conversationTitle(selected)
      : "";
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

  return (
    <div className="space-y-4">
      {/* Banner */}
      <header className="rounded-3xl bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] px-6 py-5 text-white shadow-lg">
        <p className="text-sm font-bold text-yellow-300">FilSched</p>
        <h1 className="mt-0.5 text-2xl font-bold">Messenger</h1>
        <p className="mt-1 text-sm text-white/80">
          Active chats, archived chats, group chats, and the FilSched Guide.
        </p>
      </header>

      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss"
            className="rounded-lg p-1 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="grid h-[calc(100vh-17rem)] min-h-136 gap-4 lg:grid-cols-[22rem_1fr]">
        {/* Sidebar */}
        <aside
          className={`${cardClass} flex min-h-0 flex-col overflow-hidden ${
            threadOpen ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="space-y-3 border-b border-gray-100 p-4 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <div className="flex flex-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
                {(["active", "archived"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setBox(value)}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                      box === value
                        ? "bg-white text-[#00679E] shadow-sm dark:bg-gray-900 dark:text-sky-300"
                        : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setGroupOpen((open) => !open)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  groupOpen
                    ? "bg-[#00679E] text-white"
                    : "bg-amber-400 text-[#003B5C] hover:bg-amber-300"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                Group
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find a person by name or office"
                aria-label="Find a person"
                className={`${inputClass} pl-9`}
              />
            </div>

            {groupOpen ? (
              <div className="space-y-2 rounded-xl border border-sky-100 bg-sky-50 p-3 dark:border-sky-900/50 dark:bg-sky-900/10">
                <input
                  value={groupTitle}
                  onChange={(event) => setGroupTitle(event.target.value)}
                  placeholder="Group name"
                  className={inputClass}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Search above, then tap people to add them. Choose at least two.
                </p>
                {groupPeople.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {groupPeople.map((person) => (
                      <button
                        key={person.user_id}
                        type="button"
                        onClick={() => toggleGroupPerson(person)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#00679E] px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        {person.full_name}
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void createGroup()}
                    className="rounded-xl bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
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
                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-600 transition hover:bg-white dark:border-gray-700 dark:text-gray-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {/* People search results */}
            {search.trim() ? (
              <div className="mb-3">
                <h2 className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  People
                </h2>
                {searching ? (
                  <p className="px-2 py-2 text-sm text-gray-400">Searching...</p>
                ) : people.length === 0 ? (
                  <p className="px-2 py-2 text-sm text-gray-400">
                    No one matches that name, username, or office.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {people.map((item) => {
                      const picked = groupPeople.some(
                        (person) => person.user_id === item.user_id,
                      );
                      return (
                        <li key={item.user_id}>
                          <button
                            type="button"
                            onClick={() =>
                              groupOpen
                                ? toggleGroupPerson(item)
                                : void openPerson(item.user_id)
                            }
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-sky-50 dark:hover:bg-sky-900/20 ${
                              picked ? "bg-sky-50 dark:bg-sky-900/20" : ""
                            }`}
                          >
                            <Avatar
                              kind="direct"
                              name={item.full_name}
                              photoUrl={item.profile_photo_url}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-gray-800 dark:text-gray-100">
                                {item.full_name}
                              </span>
                              <span className="block truncate text-xs text-gray-500">
                                {[item.role, item.office].filter(Boolean).join(" · ") ||
                                  "FilSched user"}
                              </span>
                            </span>
                            {groupOpen && picked ? (
                              <Check className="h-4 w-4 shrink-0 text-[#0095D9]" />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}

            <h2 className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
              {box === "active" ? "Active chats" : "Archived chats"}
            </h2>

            {guideVisible ? (
              <button
                type="button"
                onClick={() => {
                  setGuideOnly(true);
                  setSelectedId(null);
                  setSelected(null);
                  setMessages([]);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  guideOnly
                    ? "bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] text-white"
                    : "hover:bg-sky-50 dark:hover:bg-sky-900/20"
                }`}
              >
                <Avatar kind="assistant" name="FilSched Guide" active={guideOnly} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">FilSched Guide</span>
                  <span
                    className={`block truncate text-xs ${
                      guideOnly ? "text-white/80" : "text-gray-500"
                    }`}
                  >
                    Booking help and questions about FilSched
                  </span>
                </span>
              </button>
            ) : null}

            {conversations.length === 0 && !guideVisible ? (
              <p className="px-3 py-6 text-center text-sm text-gray-400">
                {box === "active" ? "No active chats yet." : "No archived chats."}
              </p>
            ) : (
              <ul className="space-y-1">
                {conversations.map((item) => {
                  const isActive = selectedId === item.conversation_id && !guideOnly;
                  const title = conversationTitle(item);
                  return (
                    <li key={item.conversation_id}>
                      <div
                        className={`flex items-center gap-1 rounded-xl pr-1 transition ${
                          isActive
                            ? "bg-linear-to-r from-[#003B5C] via-[#00679E] to-[#0095D9] text-white"
                            : "hover:bg-sky-50 dark:hover:bg-sky-900/20"
                        }`}
                      >
                      <button
                        type="button"
                        onClick={() => {
                          setGuideOnly(false);
                          setSelectedId(item.conversation_id);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left"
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
                          <span className="flex items-center justify-between gap-2">
                            <span
                              className={`truncate text-sm ${
                                item.unread_count > 0 ? "font-bold" : "font-semibold"
                              }`}
                            >
                              {title}
                            </span>
                            {item.unread_count > 0 ? (
                              <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-[#003B5C]">
                                {item.unread_count}
                              </span>
                            ) : null}
                          </span>
                          <span
                            className={`block truncate text-xs ${
                              isActive ? "text-white/80" : "text-gray-500"
                            }`}
                          >
                            {item.kind === "group"
                              ? `${item.members?.length ?? 0} members · `
                              : ""}
                            {item.last_message ?? "No messages yet"}
                          </span>
                        </span>
                      </button>
                      <ChatMenu
                        archived={box === "archived"}
                        light={isActive}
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

        {/* Thread */}
        <section
          className={`${cardClass} min-h-0 flex-col overflow-hidden ${
            threadOpen ? "flex" : "hidden lg:flex"
          }`}
        >
          {threadOpen ? (
            <>
              <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-3 dark:border-gray-800 sm:px-5">
                <button
                  type="button"
                  onClick={closeThread}
                  aria-label="Back to chats"
                  className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 lg:hidden dark:hover:bg-gray-800"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <Avatar
                  kind={threadKind}
                  name={threadTitle}
                  size="lg"
                  photoUrl={selected?.person?.profile_photo_url}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-bold text-[#003B5C] dark:text-white">
                    {threadTitle}
                  </h2>
                  <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                    {threadSubtitle}
                  </p>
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
                className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-gray-50 px-4 py-4 dark:bg-gray-950 sm:px-5"
              >
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-[#00679E] dark:bg-sky-900/40 dark:text-sky-300">
                      {isGuideThread ? (
                        <Sparkles className="h-6 w-6" />
                      ) : (
                        <MessageCircle className="h-6 w-6" />
                      )}
                    </span>
                    <p className="mt-3 max-w-xs text-sm text-gray-500 dark:text-gray-400">
                      {isGuideThread
                        ? "Choose a question below, or type your own."
                        : "Start the conversation."}
                    </p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.message_id}
                      className={`flex items-end gap-2 ${message.mine ? "justify-end" : "justify-start"}`}
                    >
                      {!message.mine ? (
                        <Avatar
                          kind={message.from_assistant ? "assistant" : "direct"}
                          name={message.sender_name ?? threadTitle}
                          size="sm"
                          photoUrl={message.sender_photo_url ?? selected?.person?.profile_photo_url}
                        />
                      ) : null}
                      <div
                        className={`max-w-[80%] px-4 py-2.5 text-sm shadow-sm ${
                          message.mine
                            ? "rounded-2xl rounded-br-md bg-linear-to-r from-[#00679E] to-[#0095D9] text-white"
                            : "rounded-2xl rounded-bl-md border border-gray-200 bg-white text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                        }`}
                      >
                        {!message.mine && message.sender_name ? (
                          <p className="mb-1 text-[11px] font-bold text-[#00679E] dark:text-sky-300">
                            {message.sender_name}
                          </p>
                        ) : null}
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        <p
                          className={`mt-1 text-right text-[11px] ${
                            message.mine ? "text-white/70" : "text-gray-400"
                          }`}
                        >
                          {message.created_at}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {isGuideThread ? (
                <div className="flex gap-2 overflow-x-auto border-t border-gray-100 bg-white px-3 py-2 dark:border-gray-800 dark:bg-gray-900">
                  {GUIDE_QUESTIONS.map((question) => (
                    <button
                      key={question}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessage(question)}
                      className="shrink-0 rounded-full border border-[#1B3A80]/20 bg-[#F4F7FB] px-3 py-1.5 text-left text-xs font-semibold text-[#123A8C] transition hover:bg-[#E3EBFF] disabled:opacity-50"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              ) : null}

              <form
                className="flex items-center gap-2 border-t border-gray-100 bg-white p-3 dark:border-gray-800 dark:bg-gray-900 sm:p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendMessage();
                }}
              >
                <label className="sr-only" htmlFor="messenger-draft">
                  Message
                </label>
                <input
                  id="messenger-draft"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={2000}
                  placeholder={isGuideThread ? "Ask the FilSched Guide" : "Write a message"}
                  className={`${inputClass} flex-1 rounded-full px-4`}
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Send"
                  className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-[#003B5C] shadow-sm transition hover:bg-amber-300 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">{sending ? "Sending..." : "Send"}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sky-100 text-[#00679E] dark:bg-sky-900/40 dark:text-sky-300">
                <MessageCircle className="h-7 w-7" />
              </span>
              <h2 className="mt-4 font-bold text-[#003B5C] dark:text-white">
                Your messages
              </h2>
              <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
                Choose an active chat, open Archived, start a group, or ask the
                FilSched Guide.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default MessengerPage;