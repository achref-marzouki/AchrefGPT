import { 
  getChatsFromStorage, 
  deleteChatFromStorage,
  clearAllChats 
} from '../utils/storage';
import './ChatSidebar.css';

function ChatSidebar({ 
  currentChatId, 
  onSelectChat, 
  onNewChat,
  onClearAll,
  isOpen,
  onToggle
}) {
  const chats = getChatsFromStorage();
  const chatEntries = Object.entries(chats).sort((a, b) => 
    new Date(b[1].updatedAt) - new Date(a[1].updatedAt)
  );

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const handleDeleteChat = (e, chatId) => {
    e.stopPropagation();
    if (window.confirm('Delete this chat?')) {
      deleteChatFromStorage(chatId);
      if (currentChatId === chatId) {
        onSelectChat('default');
      }
      onSelectChat('default'); // Refresh
    }
  };

  return (
    <div className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-header">
        <button className="new-chat-btn" onClick={onNewChat}>
          <span>+</span> New Chat
        </button>
        <button className="toggle-sidebar" onClick={onToggle}>
          {isOpen ? '◀' : '▶'}
        </button>
      </div>

      {isOpen && (
        <>
          <div className="chat-history">
            <h3>Chat History</h3>
            {chatEntries.length === 0 ? (
              <p className="empty-history">No chat history</p>
            ) : (
              <div className="chat-list">
                {chatEntries.map(([id, chat]) => (
                  <div
                    key={id}
                    className={`chat-item ${currentChatId === id ? 'active' : ''}`}
                    onClick={() => onSelectChat(id)}
                  >
                    <div className="chat-preview">
                      <div className="chat-title">
                        {chat.title || `Chat ${id.slice(0, 8)}`}
                      </div>
                      <div className="chat-date">
                        {formatDate(chat.updatedAt)}
                      </div>
                    </div>
                    <button
                      className="delete-chat-btn"
                      onClick={(e) => handleDeleteChat(e, id)}
                      title="Delete chat"
                    >
                      🗑
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="sidebar-footer">
            <button 
              className="clear-all-btn"
              onClick={() => {
                if (window.confirm('Delete all chats?')) {
                  clearAllChats();
                  onClearAll();
                }
              }}
            >
              Clear All Chats
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default ChatSidebar;