import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { streamChat } from "./api/chatClient";
import { fetchRuntimeStatus } from "./api/healthClient";
import { fetchChatConversation, fetchChatHistory } from "./api/historyClient";
import type { StreamChatCallbacks } from "./api/chatClient";
import type { ChatRequest } from "./types/chat";

vi.mock("./api/chatClient", () => ({
  ChatClientError: class ChatClientError extends Error {},
  buildApiUrl: (path: string) => path,
  streamChat: vi.fn()
}));

vi.mock("./api/healthClient", () => ({
  fetchRuntimeStatus: vi.fn()
}));

vi.mock("./api/historyClient", () => ({
  fetchChatConversation: vi.fn(),
  fetchChatHistory: vi.fn()
}));

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(fetchRuntimeStatus).mockResolvedValue({ status: "ready" });
    vi.mocked(fetchChatHistory).mockResolvedValue({ items: [] });
  });

  it("sends web_search=false by default and replaces draft text with final response", async () => {
    const user = userEvent.setup();
    let capturedRequest: ChatRequest | undefined;
    let releaseFinalResponse: () => void = () => {};
    const finalResponseGate = new Promise<void>((resolve) => {
      releaseFinalResponse = resolve;
    });

    vi.mocked(streamChat).mockImplementation(
      async (request: ChatRequest, callbacks: StreamChatCallbacks) => {
        capturedRequest = request;
        callbacks.onEvent({ type: "text", text: "Draft answer" });
        await finalResponseGate;
        await Promise.resolve();
        callbacks.onEvent({
          type: "final_response",
          content: "## Summary\n\nFinal answer"
        });
        return { sawFinalResponse: true, streamedText: "Draft answer" };
      }
    );

    render(<App />);

    await screen.findByText("Ready");
    await user.type(screen.getByRole("textbox", { name: /message/i }), "Explain AI");
    await user.click(screen.getByRole("button", { name: /send/i }));

    expect(await screen.findByText("Draft answer")).toBeInTheDocument();
    releaseFinalResponse();
    await waitFor(() => expect(screen.getByText("Final answer")).toBeInTheDocument());
    expect(screen.queryByText("Draft answer")).not.toBeInTheDocument();
    expect(capturedRequest?.web_search).toBe(false);
    expect(capturedRequest?.conversation_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });

  it("sends web_search=true when the toggle is enabled", async () => {
    const user = userEvent.setup();
    let capturedRequest: ChatRequest | undefined;

    vi.mocked(streamChat).mockImplementation(
      async (request: ChatRequest, callbacks: StreamChatCallbacks) => {
        capturedRequest = request;
        callbacks.onEvent({
          type: "final_response",
          content: "## Summary\n\nDone"
        });
        return { sawFinalResponse: true, streamedText: "" };
      }
    );

    render(<App />);

    await screen.findByText("Ready");
    await user.click(screen.getByRole("switch", { name: /web search/i }));
    await user.type(screen.getByRole("textbox", { name: /message/i }), "Latest AI news");
    await user.click(screen.getByRole("button", { name: /send/i }));

    await waitFor(() => expect(streamChat).toHaveBeenCalled());
    expect(capturedRequest?.web_search).toBe(true);
  });

  it("loads saved conversations and hydrates the selected chat", async () => {
    const user = userEvent.setup();
    const conversationId = "11111111-1111-4111-8111-111111111111";
    vi.mocked(fetchChatHistory).mockResolvedValue({
      items: [
        {
          conversation_id: conversationId,
          title: "Saved chat",
          updated_at: "2026-06-14T10:00:00+00:00",
          message_count: 2
        }
      ]
    });
    vi.mocked(fetchChatConversation).mockResolvedValue({
      conversation_id: conversationId,
      history: [
        { role: "user", content: "Saved question" },
        { role: "assistant", content: "Saved answer" }
      ],
      summary: ""
    });

    render(<App />);

    await screen.findByText("Saved chat");
    await user.click(screen.getByRole("button", { name: /saved chat/i }));

    expect(await screen.findByText("Saved question")).toBeInTheDocument();
    expect(screen.getByText("Saved answer")).toBeInTheDocument();
    expect(fetchChatConversation).toHaveBeenCalledWith(conversationId);
  });

  it("starts a new chat without clearing saved history", async () => {
    const user = userEvent.setup();
    vi.mocked(fetchChatHistory).mockResolvedValue({
      items: [
        {
          conversation_id: "22222222-2222-4222-8222-222222222222",
          title: "Existing saved chat",
          updated_at: "2026-06-14T10:00:00+00:00",
          message_count: 2
        }
      ]
    });

    render(<App />);

    await screen.findByText("Existing saved chat");
    await user.click(screen.getAllByRole("button", { name: /new chat/i })[0]);

    expect(screen.getByText("Existing saved chat")).toBeInTheDocument();
    expect(screen.getByText("Ready for your next question.")).toBeInTheDocument();
  });

  it("shows not ready and offline readiness states", async () => {
    vi.mocked(fetchRuntimeStatus).mockResolvedValueOnce({
      status: "not_ready",
      reason: "Runtime is warming up."
    });

    const { unmount } = render(<App />);

    expect(await screen.findByText("Not ready")).toBeInTheDocument();
    unmount();

    vi.mocked(fetchRuntimeStatus).mockRejectedValueOnce(new Error("No response"));
    render(<App />);

    expect(await screen.findByText("Offline")).toBeInTheDocument();
  });
});
