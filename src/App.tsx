import { useCallback, useEffect, useState } from "react";
import { fetchRuntimeStatus } from "./api/healthClient";
import { fetchChatConversation, fetchChatHistory } from "./api/historyClient";
import { AppShell } from "./components/AppShell";
import { ChatHeader, type ReadinessState } from "./components/ChatHeader";
import { ChatHistorySidebar } from "./components/ChatHistorySidebar";
import { MessageComposer } from "./components/MessageComposer";
import { MessageList } from "./components/MessageList";
import { useChatSession } from "./hooks/useChatSession";
import { useChatStream } from "./hooks/useChatStream";
import type { ChatHistoryItem } from "./types/chat";

export default function App() {
  const {
    session,
    appendMessages,
    updateMessage,
    setWebSearchEnabled,
    newChat,
    loadConversation
  } = useChatSession();
  const stream = useChatStream({
    conversationId: session.conversationId,
    webSearchEnabled: session.webSearchEnabled,
    appendMessages,
    updateMessage
  });
  const [readiness, setReadiness] = useState<ReadinessState>({
    status: "checking"
  });
  const [historyItems, setHistoryItems] = useState<ChatHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const refreshReadiness = useCallback(async () => {
    setReadiness({ status: "checking" });
    try {
      const status = await fetchRuntimeStatus();
      if (status.status === "not_ready") {
        setReadiness({
          status: "not_ready",
          reason: status.reason
        });
      } else {
        setReadiness({ status: "ready" });
      }
    } catch (error) {
      setReadiness({
        status: "unreachable",
        reason:
          error instanceof Error
            ? error.message
            : "The backend readiness endpoint could not be reached."
      });
    }
  }, []);

  useEffect(() => {
    void refreshReadiness();
  }, [refreshReadiness]);

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const history = await fetchChatHistory();
      setHistoryItems(history.items);
    } catch (error) {
      setHistoryError(
        error instanceof Error ? error.message : "Could not load chat history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  const handleNewChat = () => {
    if (stream.isStreaming) {
      stream.stop();
    }
    newChat();
  };

  const handleSelectConversation = async (conversationId: string) => {
    if (stream.isStreaming) {
      stream.stop();
    }
    setHistoryError("");
    try {
      const conversation = await fetchChatConversation(conversationId);
      loadConversation(conversation);
    } catch (error) {
      setHistoryError(
        error instanceof Error ? error.message : "Could not load that chat."
      );
    }
  };

  const handleSubmit = async (query: string) => {
    const result = await stream.submit(query);
    if (result.ok) {
      void refreshHistory();
    }
    return result;
  };

  return (
    <AppShell
      sidebar={
        <ChatHistorySidebar
          conversations={historyItems}
          activeConversationId={session.conversationId}
          loading={historyLoading}
          error={historyError}
          onRefresh={refreshHistory}
          onNewChat={handleNewChat}
          onSelectConversation={handleSelectConversation}
        />
      }
      header={
        <ChatHeader
          readiness={readiness}
          onRefreshReadiness={refreshReadiness}
          onNewChat={handleNewChat}
        />
      }
      messages={
        <MessageList
          messages={session.messages}
          isStreaming={stream.isStreaming}
        />
      }
      composer={
        <MessageComposer
          isStreaming={stream.isStreaming}
          webSearchEnabled={session.webSearchEnabled}
          onWebSearchChange={setWebSearchEnabled}
          onSubmit={handleSubmit}
          onStop={stream.stop}
        />
      }
    />
  );
}
