import { useCallback, useEffect, useState } from "react";
import {
  SESSION_STORAGE_KEY,
  type ChatMessage,
  type ChatConversationResponse,
  type ChatSession
} from "../types/chat";

export function createClientId(prefix = "id"): string {
  const randomId =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${randomId}`;
}

export function createConversationId(): string {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (char) =>
    (
      Number(char) ^
      (Math.random() * 16) >> (Number(char) / 4)
    ).toString(16)
  );
}

export function createUserMessage(content: string): ChatMessage {
  return {
    id: createClientId("user"),
    role: "user",
    content,
    status: "complete",
    createdAt: new Date().toISOString(),
    progress: [],
    streamedText: ""
  };
}

export function createAssistantMessage(): ChatMessage {
  return {
    id: createClientId("assistant"),
    role: "assistant",
    content: "",
    status: "streaming",
    createdAt: new Date().toISOString(),
    progress: [],
    streamedText: ""
  };
}

export function createEmptySession(): ChatSession {
  return {
    conversationId: createConversationId(),
    messages: [],
    webSearchEnabled: false
  };
}

export function useChatSession() {
  const [session, setSession] = useState<ChatSession>(() => loadSession());

  useEffect(() => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }, [session]);

  const setWebSearchEnabled = useCallback((enabled: boolean) => {
    setSession((current) => ({ ...current, webSearchEnabled: enabled }));
  }, []);

  const appendMessages = useCallback((messages: ChatMessage[]) => {
    setSession((current) => ({
      ...current,
      messages: [...current.messages, ...messages]
    }));
  }, []);

  const updateMessage = useCallback(
    (messageId: string, updater: (message: ChatMessage) => ChatMessage) => {
      setSession((current) => ({
        ...current,
        messages: current.messages.map((message) =>
          message.id === messageId ? updater(message) : message
        )
      }));
    },
    []
  );

  const newChat = useCallback(() => {
    setSession(createEmptySession());
  }, []);

  const loadConversation = useCallback((conversation: ChatConversationResponse) => {
    setSession((current) => ({
      conversationId: conversation.conversation_id,
      messages: conversation.history.map((message, index) => ({
        id: `server-${conversation.conversation_id}-${index}`,
        role: message.role === "user" ? "user" : "assistant",
        content: message.content,
        status: "complete",
        createdAt: new Date().toISOString(),
        progress: [],
        streamedText: message.role === "assistant" ? message.content : "",
        finalResponse: message.role === "assistant" ? message.content : undefined
      })),
      webSearchEnabled: current.webSearchEnabled
    }));
  }, []);

  return {
    session,
    setWebSearchEnabled,
    appendMessages,
    updateMessage,
    newChat,
    loadConversation
  };
}

function loadSession(): ChatSession {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return createEmptySession();
    }

    const parsed = JSON.parse(raw) as Partial<ChatSession>;
    if (
      typeof parsed.conversationId !== "string" ||
      !isConversationId(parsed.conversationId) ||
      !Array.isArray(parsed.messages)
    ) {
      return createEmptySession();
    }

    return {
      conversationId: parsed.conversationId,
      messages: parsed.messages,
      webSearchEnabled: Boolean(parsed.webSearchEnabled)
    };
  } catch {
    return createEmptySession();
  }
}

function isConversationId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}
