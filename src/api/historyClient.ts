import { buildApiUrl, ChatClientError } from "./chatClient";
import type {
  ChatConversationResponse,
  ChatHistoryResponse,
  ChatSearchResponse
} from "../types/chat";

export async function fetchChatHistory(limit = 50): Promise<ChatHistoryResponse> {
  return fetchJson<ChatHistoryResponse>(`/api/chat/history?limit=${limit}`);
}

export async function fetchChatConversation(
  conversationId: string
): Promise<ChatConversationResponse> {
  return fetchJson<ChatConversationResponse>(
    `/api/chat/${encodeURIComponent(conversationId)}`
  );
}

export async function searchChatHistory(
  query: string,
  limit = 25
): Promise<ChatSearchResponse> {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit)
  });
  return fetchJson<ChatSearchResponse>(`/api/chat/search?${params.toString()}`);
}

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    headers: {
      Accept: "application/json"
    }
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    throw new ChatClientError(
      extractErrorMessage(payload) || `Request failed with status ${response.status}.`,
      response.status,
      payload
    );
  }

  return payload as T;
}

function extractErrorMessage(value: unknown): string {
  if (!value || typeof value !== "object") {
    return "";
  }

  const payload = value as { detail?: unknown; reason?: unknown; message?: unknown };
  if (typeof payload.message === "string") {
    return payload.message;
  }
  if (typeof payload.reason === "string") {
    return payload.reason;
  }
  if (typeof payload.detail === "string") {
    return payload.detail;
  }
  return "";
}
