import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { ConversationMemoryManager as Memory } from '../ConversationMemoryManager';
import { auth } from '@/services/firebase';
import { AI_CONFIG } from '../../config/AIConfig';
import { ChatMessage, ConversationRecord } from '../../types/ai.types';

const UID = 'test_user_123';

const msg = (i: number): ChatMessage => ({
  id: `m${i}`,
  sender: i % 2 ? 'ria' : 'user',
  text: `text ${i}`,
  timestamp: '2026-11-10T10:00:00.000Z',
});

const conversation = (id: string): ConversationRecord => ({
  id,
  title: id,
  createdAt: '2026-11-10T10:00:00.000Z',
  updatedAt: '2026-11-10T10:00:00.000Z',
  messages: [],
});

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

// A guest has no Firebase session, so nothing may sync
const signOut = () => {
  (auth as { currentUser: unknown }).currentUser = null;
};

afterEach(() => {
  (auth as { currentUser: unknown }).currentUser = { uid: UID };
});

describe('history', () => {
  it('keeps only the most recent persisted messages', async () => {
    const cap = AI_CONFIG.MEMORY.MAX_PERSISTED_MESSAGES;
    const messages = Array.from({ length: cap + 5 }, (_, i) => msg(i));
    await Memory.saveHistory(messages, UID);
    const loaded = await Memory.loadHistory(UID);
    expect(loaded).toHaveLength(cap);
    expect(loaded[loaded.length - 1].id).toBe(`m${cap + 4}`);
  });

  it('never writes guest or demo chats to Firestore', async () => {
    await Memory.saveHistory([msg(1)], 'demo_abc');
    signOut();
    await Memory.saveHistory([msg(1)]);
    expect(setDoc).not.toHaveBeenCalled();
  });

  it('restores from the cloud backup when the device cache is empty, and caches it', async () => {
    (getDoc as jest.Mock).mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ messages: [msg(1), msg(2)] }),
    });
    const loaded = await Memory.loadHistory(UID);
    expect(loaded.map(m => m.id)).toEqual(['m1', 'm2']);
    const again = await Memory.loadHistory(UID);
    expect(again.map(m => m.id)).toEqual(['m1', 'm2']);
    expect(getDoc).toHaveBeenCalledTimes(1);
  });

  it('returns an empty list when the cloud restore fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    (getDoc as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    expect(await Memory.loadHistory(UID)).toEqual([]);
  });

  it('survives corrupt device data', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await AsyncStorage.setItem(`@calori_ria_chat_${UID}`, '{not json');
    expect(await Memory.loadHistory(UID)).toEqual([]);
  });
});

describe('summary', () => {
  const summary = { text: 'likes oats', lastSummarizedIndex: 6, updatedAt: '2026-11-10' };

  it('round-trips through device storage', async () => {
    await Memory.saveSummary(summary, UID);
    expect(await Memory.loadSummary(UID)).toEqual(summary);
  });

  it('is null when nothing is stored locally or in the cloud', async () => {
    expect(await Memory.loadSummary(UID)).toBeNull();
  });

  it('restores a cloud summary that has text', async () => {
    (getDoc as jest.Mock).mockResolvedValueOnce({ exists: () => true, data: () => summary });
    expect(await Memory.loadSummary(UID)).toEqual(summary);
  });

  it('ignores a cloud summary without text', async () => {
    (getDoc as jest.Mock).mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ text: '' }),
    });
    expect(await Memory.loadSummary(UID)).toBeNull();
  });

  it('does not touch Firestore for guests', async () => {
    signOut();
    await Memory.saveSummary(summary);
    expect(await Memory.loadSummary()).toEqual(summary);
    expect(setDoc).not.toHaveBeenCalled();
    expect(getDoc).not.toHaveBeenCalled();
  });
});

describe('clearAll', () => {
  it('removes local chat and summary and deletes both cloud docs for a signed-in user', async () => {
    await Memory.saveHistory([msg(1)], UID);
    await Memory.saveSummary({ text: 's', lastSummarizedIndex: 1, updatedAt: '' }, UID);
    await Memory.clearAll(UID);
    expect(await Memory.loadHistory(UID)).toEqual([]);
    expect(await Memory.loadSummary(UID)).toBeNull();
    expect(deleteDoc).toHaveBeenCalledTimes(2);
  });

  it('does not delete cloud docs for a guest', async () => {
    signOut();
    await Memory.clearAll();
    expect(deleteDoc).not.toHaveBeenCalled();
  });
});

describe('conversations', () => {
  it('keeps 10 active chats and archives the overflow instead of deleting it', async () => {
    for (let i = 0; i < 12; i++) {
      await Memory.saveConversation(conversation(`c${i}`), UID);
    }
    const all = await Memory.loadAllConversations(UID);
    expect(all).toHaveLength(12);
    const active = await Memory.loadConversations(UID);
    expect(active).toHaveLength(10);
    expect(active[0].id).toBe('c11');
    expect(
      all
        .filter(c => c.archived)
        .map(c => c.id)
        .sort()
    ).toEqual(['c0', 'c1']);
  });

  it('archives, restores and deletes by id', async () => {
    await Memory.saveConversation(conversation('a'), UID);
    await Memory.saveConversation(conversation('b'), UID);
    await Memory.archiveConversation('a', UID);
    expect((await Memory.loadConversations(UID)).map(c => c.id)).toEqual(['b']);
    await Memory.restoreConversation('a', UID);
    expect(await Memory.loadConversations(UID)).toHaveLength(2);
    await Memory.deleteConversation('a', UID);
    expect((await Memory.loadAllConversations(UID)).map(c => c.id)).toEqual(['b']);
  });

  it('treats a non-array payload as no conversations', async () => {
    await AsyncStorage.setItem(`@calori_ria_conversations_${UID}`, '{"a":1}');
    expect(await Memory.loadAllConversations(UID)).toEqual([]);
  });
});
