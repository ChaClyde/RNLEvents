import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MessageSquare, Minus, Send, Sparkles, Users, X } from "lucide-react";
import { Permission } from "../permissions";
import { usePermissions } from "../hooks/usePermissions";
import { profilePhotoSrc } from "../services/AxiosInstance";
import MessengerService, {
  GUIDE_QUESTIONS,
  type MessengerConversation,
  type MessengerMessage,
} from "../services/MessengerService";

type OpenChat = {
  key: string;
  kind: "direct" | "group" | "assistant";
  title: string;
  photoUrl: string | null;
  conversationId: number | null;
  minimized: boolean;
};

const titleOf = (item: MessengerConversation) => {
  if (item.kind === "assistant") return "FilSched Guide";
  if (item.kind === "group") return item.title || "Group";
  return item.person?.full_name ?? "Chat";
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";

const Face = ({
  chat,
  size = "md",
}: {
  chat: Pick<OpenChat, "kind" | "title" | "photoUrl">;
  size?: "sm" | "md" | "lg";
}) => {
  const [failed, setFailed] = useState(false);
  const dimension = size === "lg" ? "h-14 w-14" : size === "sm" ? "h-8 w-8 text-[11px]" : "h-9 w-9 text-xs";
  const photo = !failed && chat.kind === "direct" ? profilePhotoSrc(chat.photoUrl) : null;

  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setFailed(true)}
        className={`${dimension} shrink-0 rounded-full object-cover`}
      />
    );
  }

  return (
    <span
      className={`${dimension} flex shrink-0 items-center justify-center rounded-full font-bold ${
        chat.kind === "assistant" ? "bg-[#FFB800] text-[#112138]" : "bg-[#E3EBFF] text-[#123A8C]"
      }`}
    >
      {chat.kind === "assistant" ? (
        <Sparkles className="h-4 w-4" />
      ) : chat.kind === "group" ? (
        <Users className="h-4 w-4" />
      ) : (
        initialsOf(chat.title)
      )}
    </span>
  );
};

const ChatWindow = ({
  chat,
  onMinimize,
  onClose,
  onBound,
}: {
  chat: OpenChat;
  onMinimize: () => void;
  onClose: () => void;
  onBound: (conversationId: number) => void;
}) => {
  const [messages, setMessages] = useState<MessengerMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!chat.conversationId) return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await MessengerService.messages(chat.conversationId as number);
        if (active) setMessages(response.data.data.messages);
      } catch {
        if (active) setMessages([]);
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [chat.conversationId, chat.kind]);

  const send = async (text?: string) => {
    const body = (text ?? draft).trim();
    if (!body || sending) return;
    setSending(true);
    try {
      if (chat.kind === "assistant") {
        const response = await MessengerService.ask(body);
        onBound(response.data.data.conversation_id);
        setMessages((current) => [...current, ...response.data.data.messages]);
        setDraft("");
        return;
      }
      if (!chat.conversationId) return;
      const response = await MessengerService.send(chat.conversationId, body);
      setMessages((current) => [...current, response.data.data]);
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      className="flex h-[min(26rem,calc(100dvh-8rem))] w-72 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-t-2xl shadow-[0_8px_30px_rgba(11,47,134,0.28)]"
      style={{ backgroundColor: "var(--surface)", color: "var(--text)" }}
    >
      <header className="flex items-center gap-2 bg-[#0B2F86] px-3 py-2 text-white">
        <Face chat={chat} />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{chat.title}</p>
        <button type="button" onClick={onMinimize} aria-label={`Minimize ${chat.title}`} className="rounded-full p-1 hover:bg-white/15">
          <Minus className="h-4 w-4" />
        </button>
        <button type="button" onClick={onClose} aria-label={`Close ${chat.title}`} className="rounded-full p-1 hover:bg-white/15">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3" style={{ backgroundColor: "var(--bg)" }}>
        {messages.length === 0 ? (
          <p className="text-sm text-[#5B6678]">
            {chat.kind === "assistant" ? "Choose a question below, or type your own." : "No messages yet."}
          </p>
        ) : (
          messages.map((message) => (
            <div key={message.message_id} className={`flex ${message.mine ? "justify-end" : "justify-start"}`}>
              <p
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  message.mine ? "bg-[#0B2F86] text-white" : "shadow-sm"
                }`}
                style={message.mine ? undefined : { backgroundColor: "var(--surface-2)", color: "var(--text)" }}
              >
                {message.body}
              </p>
            </div>
          ))
        )}
      </div>
      {chat.kind === "assistant" ? (
        <div className="flex gap-2 overflow-x-auto border-t px-2 py-2" style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}>
          {GUIDE_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              disabled={sending}
              onClick={() => void send(question)}
              className="shrink-0 rounded-full px-3 py-1 text-left text-[11px] font-semibold disabled:opacity-50"
              style={{ backgroundColor: "var(--surface-2)", color: "var(--primary)" }}
            >
              {question}
            </button>
          ))}
        </div>
      ) : null}
      <form
        className="flex items-center gap-2 border-t p-2"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={chat.kind === "assistant" ? "Ask the guide" : "Write a message"}
          className="min-w-0 flex-1 rounded-full border border-[#E5E8EF] px-3 py-2 text-sm outline-none focus:border-[#0B2F86]"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFB800] text-[#112138] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
};

const MessengerDock = () => {
  const { can } = usePermissions();
  const location = useLocation();
  const dockRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<"active" | "archived">("active");
  const [conversations, setConversations] = useState<MessengerConversation[]>([]);
  const [chats, setChats] = useState<OpenChat[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    const [active, archived] = await Promise.all([
      MessengerService.conversations(false),
      MessengerService.conversations(true),
    ]);
    setUnread(active.data.data.reduce((sum, item) => sum + item.unread_count, 0));
    setConversations(box === "archived" ? archived.data.data : active.data.data);
  }, [box]);

  useEffect(() => {
    if (!open && !chats.some((chat) => !chat.minimized)) return;

    const closeOnOutside = (event: MouseEvent) => {
      if (dockRef.current?.contains(event.target as Node)) return;
      setOpen(false);
      setChats((current) => current.filter((chat) => chat.minimized));
    };

    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, [open, chats]);

  useEffect(() => {
    if (!can(Permission.MESSENGER_VIEW) || location.pathname === "/messenger") return;
    let active = true;
    const refresh = async () => {
      try {
        if (active) await load();
      } catch {
        if (active) setConversations([]);
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [can, load, location.pathname]);

  if (!can(Permission.MESSENGER_VIEW) || location.pathname === "/messenger") {
    return null;
  }

  const focusChat = (next: OpenChat) => {
    setChats((current) => {
      const rest = current.filter((item) => item.key !== next.key);
      const expanded = rest.filter((item) => !item.minimized);
      const trimmed =
        expanded.length >= 2
          ? rest.map((item) =>
              item.key === expanded[0].key ? { ...item, minimized: true } : item,
            )
          : rest;
      return [...trimmed, { ...next, minimized: false }];
    });
    setOpen(false);
  };

  const openConversation = (item: MessengerConversation) => {
    const kind = item.kind === "group" || item.kind === "assistant" ? item.kind : "direct";
    focusChat({
      key: item.kind === "assistant" ? "guide" : String(item.conversation_id),
      kind,
      title: titleOf(item),
      photoUrl: item.person?.profile_photo_url ?? null,
      conversationId: item.conversation_id,
      minimized: false,
    });
  };

  const openGuide = () => {
    const existing = conversations.find((item) => item.kind === "assistant");
    focusChat({
      key: "guide",
      kind: "assistant",
      title: "FilSched Guide",
      photoUrl: null,
      conversationId: existing?.conversation_id ?? null,
      minimized: false,
    });
  };

  return (
    <div ref={dockRef} className="fixed bottom-0 right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-end justify-end gap-2 sm:right-4 sm:gap-3">
      {chats.map((chat) =>
        chat.minimized ? (
          <div key={chat.key} className="relative mb-4">
            <button
              type="button"
              onClick={() => focusChat(chat)}
              aria-label={`Open ${chat.title}`}
              className="rounded-full shadow-lg ring-2 ring-white"
            >
              <Face chat={chat} size="lg" />
            </button>
            <button
              type="button"
              onClick={() => setChats((current) => current.filter((item) => item.key !== chat.key))}
              aria-label={`Close ${chat.title}`}
              className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#5B6678] shadow"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <ChatWindow
            key={chat.key}
            chat={chat}
            onMinimize={() =>
              setChats((current) =>
                current.map((item) => (item.key === chat.key ? { ...item, minimized: true } : item)),
              )
            }
            onClose={() => setChats((current) => current.filter((item) => item.key !== chat.key))}
            onBound={(conversationId) =>
              setChats((current) =>
                current.map((item) =>
                  item.key === chat.key ? { ...item, conversationId } : item,
                ),
              )
            }
          />
        ),
      )}

      <div className="relative mb-4">
        {open ? (
          <section
            className="absolute bottom-16 right-0 flex h-[min(24rem,calc(100dvh-8.5rem))] w-72 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl shadow-[0_8px_30px_rgba(11,47,134,0.28)]"
            style={{ backgroundColor: "var(--surface)", color: "var(--text)" }}
          >
            <div className="flex items-center justify-between bg-[#0B2F86] px-4 py-3 text-white">
              <p className="font-semibold">Chats</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close chats">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-2 border-b px-3 py-2" style={{ borderColor: "var(--border)" }}>
              {(["active", "archived"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBox(tab)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    box === tab ? "bg-[#0B2F86] text-white" : ""
                  }`}
                  style={box === tab ? undefined : { backgroundColor: "var(--surface-2)", color: "var(--text)" }}
                >
                  {tab === "active" ? "Active" : "Archived"}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {box === "active" ? (
                <button
                  type="button"
                  onClick={openGuide}
                  className="flex w-full items-center gap-3 border-b px-3 py-3 text-left hover:bg-[var(--surface-hover)]"
                  style={{ borderColor: "var(--border)" }}
                >
                  <Face chat={{ kind: "assistant", title: "FilSched Guide", photoUrl: null }} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[#112138]">FilSched Guide</span>
                    <span className="block truncate text-xs text-[#5B6678]">Booking questions</span>
                  </span>
                </button>
              ) : null}
              {conversations
                .filter((item) => item.kind !== "assistant")
                .map((item) => (
                  <button
                    key={item.conversation_id}
                    type="button"
                    onClick={() => openConversation(item)}
                    className="flex w-full items-center gap-3 border-b px-3 py-3 text-left hover:bg-[var(--surface-hover)]"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <Face
                      chat={{
                        kind: item.kind === "group" ? "group" : "direct",
                        title: titleOf(item),
                        photoUrl: item.person?.profile_photo_url ?? null,
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#112138]">{titleOf(item)}</span>
                        {item.unread_count > 0 ? (
                          <span className="rounded-full bg-[#FFB800] px-1.5 text-[11px] font-bold text-[#112138]">
                            {item.unread_count}
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-[#5B6678]">
                        {item.last_message ?? "No messages yet"}
                      </span>
                    </span>
                  </button>
                ))}
              {conversations.filter((item) => item.kind !== "assistant").length === 0 ? (
                <p className="px-4 py-6 text-sm text-[#5B6678]">
                  {box === "active" ? "No active chats." : "No archived chats."}
                </p>
              ) : null}
              <Link to="/messenger" className="block px-4 py-3 text-sm font-semibold text-[#123A8C]">
                Open Messenger
              </Link>
            </div>
          </section>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#0B2F86] text-white shadow-lg"
          aria-label="Open messages"
        >
          <MessageSquare className="h-6 w-6" />
          {unread > 0 ? (
            <span className="absolute -right-1 -top-1 rounded-full bg-[#FFB800] px-1.5 text-xs font-bold text-[#112138]">
              {unread}
            </span>
          ) : null}
        </button>
      </div>
    </div>
  );
};

export default MessengerDock;
