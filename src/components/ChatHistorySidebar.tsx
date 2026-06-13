import { AlertTriangle, MessageSquareText, Plus, RefreshCw } from "lucide-react";
import type { ChatHistoryItem } from "../types/chat";

type ChatHistorySidebarProps = {
  conversations: ChatHistoryItem[];
  activeConversationId: string;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onNewChat: () => void;
  onSelectConversation: (conversationId: string) => void;
};

export function ChatHistorySidebar({
  conversations,
  activeConversationId,
  loading,
  error,
  onRefresh,
  onNewChat,
  onSelectConversation
}: ChatHistorySidebarProps) {
  return (
    <aside className="history-sidebar" aria-label="Chat history">
      <div className="history-header">
        <div>
          <h2>Chats</h2>
          <span>{loading ? "Loading history" : `${conversations.length} saved`}</span>
        </div>
        <div className="history-actions">
          <button
            className="icon-button"
            type="button"
            title="Refresh chat history"
            aria-label="Refresh chat history"
            onClick={onRefresh}
          >
            <RefreshCw size={17} />
          </button>
          <button
            className="icon-button"
            type="button"
            title="New chat"
            aria-label="New chat"
            onClick={onNewChat}
          >
            <Plus size={17} />
          </button>
        </div>
      </div>

      {error && (
        <div className="history-error" role="status">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}

      <div className="history-list">
        {!loading && conversations.length === 0 ? (
          <div className="history-empty">
            <MessageSquareText size={24} aria-hidden="true" />
            <span>No saved chats yet.</span>
          </div>
        ) : (
          conversations.map((conversation) => (
            <button
              key={conversation.conversation_id}
              className={`history-item ${
                conversation.conversation_id === activeConversationId
                  ? "history-item-active"
                  : ""
              }`}
              type="button"
              onClick={() => onSelectConversation(conversation.conversation_id)}
            >
              <span className="history-title">{conversation.title}</span>
              <span className="history-meta">
                {conversation.message_count} messages,{" "}
                {formatUpdatedAt(conversation.updated_at)}
              </span>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}

function formatUpdatedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}
