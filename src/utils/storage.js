// Local storage utilities for saving chats
export const saveChatToStorage = (chatId, chatData) => {
  try {
    const chats = getChatsFromStorage();
    chats[chatId] = {
      ...chatData,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem('achrefgpt_chats', JSON.stringify(chats));
    return true;
  } catch (error) {
    console.error('Error saving chat:', error);
    return false;
  }
};

export const getChatsFromStorage = () => {
  try {
    const chats = localStorage.getItem('achrefgpt_chats');
    return chats ? JSON.parse(chats) : {};
  } catch {
    return {};
  }
};

export const deleteChatFromStorage = (chatId) => {
  try {
    const chats = getChatsFromStorage();
    delete chats[chatId];
    localStorage.setItem('achrefgpt_chats', JSON.stringify(chats));
    return true;
  } catch {
    return false;
  }
};

export const clearAllChats = () => {
  try {
    localStorage.removeItem('achrefgpt_chats');
    return true;
  } catch {
    return false;
  }
};

export const getCurrentChatId = () => {
  try {
    return localStorage.getItem('achrefgpt_current_chat_id') || 'default';
  } catch {
    return 'default';
  }
};

export const setCurrentChatId = (chatId) => {
  try {
    localStorage.setItem('achrefgpt_current_chat_id', chatId);
    return true;
  } catch {
    return false;
  }
};