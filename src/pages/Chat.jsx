import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { logoutUser, auth } from '../firebase';
import { sendToAchrefGPT } from '../api';
import { 
  saveChatToStorage, 
  getChatsFromStorage, 
  getCurrentChatId, 
  setCurrentChatId
} from '../utils/storage';
import ChatSidebar from '../components/ChatSidebar';
import './Chat.css';

function Chat({ user }) {
  const navigate = useNavigate();
  const [currentChatId, setCurrentChatIdState] = useState(getCurrentChatId());
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedResponse, setStreamedResponse] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const chatContainerRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Helper function to escape HTML
  const escapeHtml = (text) => {
    if (!text) return '';
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  // Improved message formatting with proper code block handling
  const formatMessageText = (text) => {
    if (!text) return '';
    
    // First escape ALL HTML to prevent injection
    let escapedText = escapeHtml(text);
    
    // Now we can safely process markdown formatting
    
    // Handle code blocks with language specification (triple backticks)
    // Match ```language\ncode\n``` or ```\ncode\n```
    escapedText = escapedText.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, language, code) => {
      const lang = language || 'text';
      const escapedCode = code.trim();
      return `<div class="code-block-wrapper"><div class="code-header"><span class="language">${lang}</span><button class="copy-code-btn" data-code="${escapeHtml(escapedCode)}">📋 Copy</button></div><pre class="code-block"><code class="language-${lang}">${escapedCode}</code></pre></div>`;
    });
    
    // Handle inline code with single backticks (but not inside code blocks)
    // We need to be careful not to match backticks inside already processed code blocks
    // Simple approach: process inline code on text that doesn't contain code block markers
    const parts = escapedText.split(/(<div class="code-block-wrapper">[\s\S]*?<\/div>)/);
    let result = '';
    
    parts.forEach(part => {
      if (part.startsWith('<div class="code-block-wrapper">')) {
        result += part;
      } else {
        // Process inline code in non-code-block parts
        let processedPart = part;
        // Handle inline code
        processedPart = processedPart.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
        // Handle bold text
        processedPart = processedPart.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        // Handle italic text
        processedPart = processedPart.replace(/\*([^*]+)\*/g, '<em>$1</em>');
        // Handle links [text](url)
        processedPart = processedPart.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
        result += processedPart;
      }
    });
    
    escapedText = result;
    
    // Handle newlines (but not inside pre/code blocks)
    escapedText = escapedText.split('\n').map(line => {
      if (line.includes('<div class="code-block-wrapper">') || line.includes('</div>')) {
        return line;
      }
      return line + '<br>';
    }).join('');
    
    return escapedText;
  };

  // Add event listener for copy buttons
  useEffect(() => {
    const handleCopyClick = (e) => {
      if (e.target.classList.contains('copy-code-btn')) {
        const code = e.target.getAttribute('data-code');
        if (code) {
          navigator.clipboard.writeText(code).then(() => {
            const originalText = e.target.textContent;
            e.target.textContent = '✅ Copied!';
            e.target.style.background = '#10b981';
            setTimeout(() => {
              e.target.textContent = originalText;
              e.target.style.background = '';
            }, 2000);
          });
        }
      }
    };

    document.addEventListener('click', handleCopyClick);
    return () => {
      document.removeEventListener('click', handleCopyClick);
    };
  }, []);

  // Load chat from storage
  useEffect(() => {
    loadChat(currentChatId);
  }, [currentChatId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Define saveChat with useCallback
  const saveChat = useCallback(() => {
    if (messages.length === 0) return;
    
    const chatTitle = messages.length > 1 
      ? messages[1].text.substring(0, 50) + (messages[1].text.length > 50 ? '...' : '')
      : 'New Chat';
    
    saveChatToStorage(currentChatId, {
      id: currentChatId,
      title: chatTitle,
      messages: messages,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }, [messages, currentChatId]);

  // Auto-scroll and save chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (messages.length > 0) {
      saveChat();
    }
  }, [messages, saveChat]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const loadChat = (chatId) => {
    const chats = getChatsFromStorage();
    if (chats[chatId]) {
      setMessages(chats[chatId].messages || []);
    } else {
      setMessages([
        {
          id: 1,
          text: "👋 Hello! I'm **AchrefGPT**, your expert web development assistant.\n\nI can help you with:\n• Building complete websites/projects\n• HTML/CSS/JavaScript code\n• React, Vue, Angular frameworks\n• Backend with Node.js/Express\n• Database design\n• API integration\n• Deployment & DevOps\n• Code debugging & optimization\n\nWhat web development project can I help you create today?",
          sender: 'ai',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
    setCurrentChatId(chatId);
    setEditingMessageId(null);
    setStreamedResponse('');
  };

  const handleNewChat = () => {
    const newChatId = `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    setCurrentChatIdState(newChatId);
    setCurrentChatId(newChatId);
    setMessages([
      {
        id: 1,
        text: "👋 Hello! I'm **AchrefGPT**, your expert web development assistant.\n\nWhat web development project can I help you create today?",
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  const handleSelectChat = (chatId) => {
    setCurrentChatIdState(chatId);
    setCurrentChatId(chatId);
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    
    if (!input.trim() || loading) return;

    // Abort any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const userMessage = {
      id: Date.now(),
      text: input,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      edited: false
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);
    setError('');
    setIsStreaming(true);
    setStreamedResponse('');
    
    abortControllerRef.current = new AbortController();

    try {
      const aiResponse = await sendToAchrefGPT(input, (streamText) => {
        setStreamedResponse(streamText);
      });

      const aiMessage = {
        id: Date.now() + 1,
        text: aiResponse,
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages([...newMessages, aiMessage]);
    } catch (err) {
      if (err.name === 'AbortError') {
        setError('Request was cancelled');
      } else {
        setError(err.message);
        console.error('Chat error:', err);
        
        // If AI fails, remove the user message and show error
        setMessages(messages);
      }
    } finally {
      setLoading(false);
      setIsStreaming(false);
      setStreamedResponse('');
      abortControllerRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setLoading(false);
      setIsStreaming(false);
      
      // If we have a partial streamed response, save it as a message
      if (streamedResponse) {
        const aiMessage = {
          id: Date.now(),
          text: streamedResponse + "\n\n*Generation stopped by user*",
          sender: 'ai',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        
        setMessages(prev => [...prev, aiMessage]);
        setStreamedResponse('');
      }
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  const handleEditMessage = (messageId) => {
    const message = messages.find(m => m.id === messageId);
    if (message && message.sender === 'user') {
      setEditingMessageId(messageId);
      setEditText(message.text);
    }
  };

  const handleSaveEdit = () => {
    if (!editText.trim()) return;
    
    setMessages(messages.map(msg => 
      msg.id === editingMessageId 
        ? { ...msg, text: editText, edited: true }
        : msg
    ));
    setEditingMessageId(null);
    setEditText('');
  };

  const handleDeleteMessage = (messageId) => {
    if (window.confirm('Delete this message?')) {
      const messageIndex = messages.findIndex(m => m.id === messageId);
      if (messageIndex !== -1) {
        // Don't delete the first AI message
        if (messageIndex === 0 && messages[0].sender === 'ai') {
          setError("Can't delete the welcome message");
          return;
        }
        
        const newMessages = messages.filter((_, idx) => idx !== messageIndex);
        setMessages(newMessages);
      }
    }
  };

  const handleRegenerate = async (messageId) => {
    const messageIndex = messages.findIndex(m => m.id === messageId);
    if (messageIndex === -1 || messages[messageIndex].sender !== 'ai') return;

    // Get the user message before this AI response
    const userMessage = messages[messageIndex - 1];
    if (!userMessage || userMessage.sender !== 'user') return;

    // Abort any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    setLoading(true);
    setError('');
    setIsStreaming(true);
    setStreamedResponse('');
    
    abortControllerRef.current = new AbortController();

    try {
      const aiResponse = await sendToAchrefGPT(userMessage.text, (streamText) => {
        setStreamedResponse(streamText);
      });

      const updatedMessages = [...messages];
      updatedMessages[messageIndex] = {
        ...updatedMessages[messageIndex],
        text: aiResponse,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        regenerated: true
      };

      setMessages(updatedMessages);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setIsStreaming(false);
      setStreamedResponse('');
      abortControllerRef.current = null;
    }
  };

  const exampleQuestions = [
    "Create a complete e-commerce website structure",
    "Build a React todo app with Firebase backend",
    "How to deploy a Node.js app to AWS?",
    "Create a responsive navbar with CSS Grid",
    "Explain React hooks with examples",
    "Build a REST API with Express and MongoDB",
    "Create a portfolio website with animations",
    "How to optimize website performance?"
  ];

  const handleExampleClick = (question) => {
    setInput(question);
    textareaRef.current?.focus();
  };

  const emailVerified = auth.currentUser?.emailVerified;

  return (
    <div className="app-container">
      <ChatSidebar
        currentChatId={currentChatId}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onClearAll={() => {
          setCurrentChatIdState('default');
          setMessages([]);
        }}
        isOpen={sidebarOpen}
        onToggle={toggleSidebar}
      />

      <div className="main-content">
        <header className="chat-header">
          <div className="header-content">
            <div className="logo">
              <button 
                className="sidebar-toggle-btn"
                onClick={toggleSidebar}
                title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
              >
                {sidebarOpen ? '◀' : '▶'}
              </button>
              <div className="logo-icon">💻</div>
              <div>
                <h1>AchrefGPT</h1>
                <p className="tagline">Web Development Expert</p>
              </div>
            </div>
            
            <div className="user-section">
              {!emailVerified && (
                <div className="verify-badge" onClick={() => navigate('/verify-email')}>
                  ⚠️ Verify Email
                </div>
              )}
              
              <div className="user-info">
                <div className="avatar">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName || user.email} />
                  ) : (
                    <span>{user.email?.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="user-details">
                  <span className="user-name">{user.displayName || 'User'}</span>
                  <span className="user-email">{user.email}</span>
                </div>
              </div>
              
              <div className="header-actions">
                <button 
                  className="header-btn" 
                  onClick={handleNewChat}
                  title="New Chat"
                >
                  ✨
                </button>
                <button 
                  className="logout-btn" 
                  onClick={handleLogout}
                  title="Logout"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="chat-main" ref={chatContainerRef}>
          <div className="messages-container">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`message ${message.sender === 'user' ? 'user' : 'ai'}`}
              >
                <div className="message-avatar">
                  {message.sender === 'ai' ? '🤖' : '👤'}
                </div>
                
                <div className="message-content-wrapper">
                  <div className="message-header">
                    <span className="message-sender">
                      {message.sender === 'ai' ? 'AchrefGPT' : 'You'}
                      {message.edited && <span className="edited-badge">(edited)</span>}
                      {message.regenerated && <span className="regenerated-badge">(regenerated)</span>}
                    </span>
                    <span className="message-time">{message.timestamp}</span>
                  </div>
                  
                  {editingMessageId === message.id ? (
                    <div className="edit-container">
                      <textarea
                        className="edit-textarea"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        autoFocus
                        rows="3"
                      />
                      <div className="edit-actions">
                        <button className="edit-save" onClick={handleSaveEdit}>
                          Save
                        </button>
                        <button className="edit-cancel" onClick={() => setEditingMessageId(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="message-content">
                      <div 
                        className="message-text"
                        dangerouslySetInnerHTML={{ 
                          __html: formatMessageText(message.text)
                        }}
                      />
                      
                      {message.sender === 'user' && (
                        <div className="message-actions">
                          <button 
                            className="message-action"
                            onClick={() => handleEditMessage(message.id)}
                            title="Edit"
                          >
                            ✏️
                          </button>
                          <button 
                            className="message-action"
                            onClick={() => handleDeleteMessage(message.id)}
                            title="Delete"
                          >
                            🗑️
                          </button>
                        </div>
                      )}
                      
                      {message.sender === 'ai' && index > 0 && (
                        <div className="message-actions">
                          <button 
                            className="message-action"
                            onClick={() => handleRegenerate(message.id)}
                            title="Regenerate"
                            disabled={loading}
                          >
                            🔄
                          </button>
                          <button 
                            className="message-action copy-all-btn"
                            onClick={() => navigator.clipboard.writeText(message.text)}
                            title="Copy all code"
                          >
                            📋 Copy All
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
            
            {isStreaming && streamedResponse && (
              <div className="message ai">
                <div className="message-avatar">🤖</div>
                <div className="message-content-wrapper">
                  <div className="message-header">
                    <span className="message-sender">AchrefGPT</span>
                    <span className="message-time">typing...</span>
                  </div>
                  <div className="message-content">
                    <div 
                      className="message-text streaming"
                      dangerouslySetInnerHTML={{ 
                        __html: formatMessageText(streamedResponse)
                      }}
                    />
                    <div className="streaming-actions">
                      <button 
                        className="stop-generation-btn"
                        onClick={handleStopGeneration}
                        title="Stop generation"
                      >
                        ⏹️ Stop
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {loading && !isStreaming && (
              <div className="message ai">
                <div className="message-avatar">🤖</div>
                <div className="message-content-wrapper">
                  <div className="message-header">
                    <span className="message-sender">AchrefGPT</span>
                    <span className="message-time">thinking...</span>
                  </div>
                  <div className="message-content">
                    <div className="typing">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {messages.length === 1 && (
            <div className="examples">
              <h3>Try asking:</h3>
              <div className="example-grid">
                {exampleQuestions.map((question, index) => (
                  <button
                    key={index}
                    className="example-btn"
                    onClick={() => handleExampleClick(question)}
                    disabled={loading}
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="error-banner">
              <span>{error}</span>
              <button onClick={() => setError('')} className="close-error">×</button>
            </div>
          )}

          <form className="input-area" onSubmit={handleSend}>
            <div className="input-wrapper">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="Ask me to create a website, explain a concept, or debug code..."
                rows="1"
                disabled={loading}
              />
              <div className="input-actions">
                {isStreaming && (
                  <button 
                    type="button"
                    className="action-btn stop"
                    onClick={handleStopGeneration}
                    title="Stop generation"
                  >
                    ⏹️
                  </button>
                )}
                <button 
                  type="button"
                  className="action-btn"
                  onClick={() => navigator.clipboard.writeText(input)}
                  disabled={!input.trim()}
                  title="Copy"
                >
                  📋
                </button>
                <button 
                  type="submit" 
                  className="send-btn"
                  disabled={!input.trim() || loading}
                  title="Send message"
                >
                  {loading ? '...' : '➤'}
                </button>
              </div>
            </div>
            <div className="input-hint">
              Press <kbd>Enter</kbd> to send • <kbd>Shift + Enter</kbd> for new line • 
              {user.emailVerified ? ' ✅ Verified' : ' ⚠️ Verify email for full access'}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Chat;