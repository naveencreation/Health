import type { ChatMessage } from '@/services/ai/types/ai.types';

const TITLE_MAX_CHARS = 34;

/** Identifies a chat across saves; older chats all start with the same 'welcome_msg' id. */
export const firstUserMessageId = (messages: ChatMessage[]): string | undefined =>
  messages.find(message => message.sender === 'user')?.id;

export const conversationTitle = (messages: ChatMessage[]): string => {
  const firstUserMessage = messages.find(message => message.sender === 'user');
  if (!firstUserMessage) return 'Nutrition chat';
  const normalized = firstUserMessage.text.replace(/\s+/g, ' ').trim();
  return normalized.length > TITLE_MAX_CHARS
    ? `${normalized.slice(0, TITLE_MAX_CHARS).trim()}…`
    : normalized;
};

export const hasUserMessages = (messages: ChatMessage[]): boolean =>
  messages.some(message => message.sender === 'user');
