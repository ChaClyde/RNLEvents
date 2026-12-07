import AxiosInstance from "./AxiosInstance";

export interface MessengerPerson {
  user_id: number;
  full_name: string;
  position: string | null;
  office: string | null;
  role: string | null;
  profile_photo_url?: string | null;
}

export interface MessengerConversation {
  conversation_id: number;
  kind?: "direct" | "group" | "assistant" | string;
  title?: string | null;
  person: MessengerPerson | null;
  members?: MessengerPerson[];
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
  archived?: boolean;
}

export interface MessengerMessage {
  message_id: number;
  sender_user_id: number | null;
  sender_name?: string | null;
  sender_photo_url?: string | null;
  from_assistant?: boolean;
  body: string;
  mine: boolean;
  read_at: string | null;
  created_at: string | null;
}

export const GUIDE_QUESTIONS = [
  "How do I book a venue?",
  "How do I book a vehicle?",
  "Who approves an event booking?",
  "Who approves a vehicle booking?",
  "When can I cancel my event?",
  "When can I change my event booking?",
  "How are fuel and wear and tear computed?",
];

const MessengerService = {
  users: (search: string) =>
    AxiosInstance.get<{ data: MessengerPerson[] }>("/messenger/users", {
      params: search ? { search } : {},
    }),
  conversations: (archived = false) =>
    AxiosInstance.get<{ data: MessengerConversation[] }>("/messenger/conversations", {
      params: archived ? { archived: 1 } : {},
    }),
  open: (userId: number) =>
    AxiosInstance.post<{ data: { conversation_id: number; person: MessengerPerson } }>(
      "/messenger/conversations",
      { user_id: userId },
    ),
  messages: (conversationId: number) =>
    AxiosInstance.get<{
      data: MessengerConversation & { messages: MessengerMessage[] };
    }>(`/messenger/conversations/${conversationId}/messages`),
  send: (conversationId: number, body: string) =>
    AxiosInstance.post<{ data: MessengerMessage }>(
      `/messenger/conversations/${conversationId}/messages`,
      { body },
    ),
  group: (title: string, userIds: number[]) =>
    AxiosInstance.post<{ data: MessengerConversation }>("/messenger/conversations/group", {
      title,
      user_ids: userIds,
    }),
  archive: (conversationId: number) =>
    AxiosInstance.post(`/messenger/conversations/${conversationId}/archive`),
  restore: (conversationId: number) =>
    AxiosInstance.post(`/messenger/conversations/${conversationId}/restore`),
  remove: (conversationId: number) =>
    AxiosInstance.delete(`/messenger/conversations/${conversationId}`),
  ask: (body: string) =>
    AxiosInstance.post<{
      data: { conversation_id: number; messages: MessengerMessage[] };
    }>("/messenger/assistant", { body }),
};

export default MessengerService;
