import * as SecureStore from 'expo-secure-store';
import { setDoc, getDoc } from 'firebase/firestore';
import { auth } from '@/services/firebase';
import { SecureKeyStorage } from '../SecureKeyStorage';

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(),
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  AFTER_FIRST_UNLOCK: 'after_first_unlock',
}));

const store = jest.mocked(SecureStore);
const FAKE_KEY = 'test-key-0123456789';
const setUser = (uid: string | null) => {
  (auth as { currentUser: unknown }).currentUser = uid ? { uid } : null;
};

beforeEach(() => {
  jest.clearAllMocks();
  SecureKeyStorage.invalidateCache();
  setUser('test_user_123');
  store.setItemAsync.mockReset();
  store.deleteItemAsync.mockReset();
  store.isAvailableAsync.mockResolvedValue(true);
  store.getItemAsync.mockResolvedValue(null);
});

describe('SecureKeyStorage', () => {
  it('stores a cleaned key under a SecureStore-legal, per-user name', async () => {
    await SecureKeyStorage.saveApiKey(`  "${FAKE_KEY}" `);
    const [name, value] = store.setItemAsync.mock.calls[0];
    expect(name).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(name).toContain('test_user_123');
    expect(value).toBe(FAKE_KEY);
    expect(await SecureKeyStorage.getApiKey()).toBe(FAKE_KEY);
  });

  it('never writes the key to Firestore', async () => {
    await SecureKeyStorage.saveApiKey(FAKE_KEY);
    expect(setDoc).not.toHaveBeenCalled();
  });

  it('reads from secure storage once, then serves the cache', async () => {
    store.getItemAsync.mockResolvedValue(FAKE_KEY);
    expect(await SecureKeyStorage.getApiKey()).toBe(FAKE_KEY);
    expect(await SecureKeyStorage.getApiKey()).toBe(FAKE_KEY);
    expect(store.getItemAsync).toHaveBeenCalledTimes(1);
  });

  it('does not leak one account key to another signed in without a sign-out', async () => {
    store.getItemAsync.mockImplementation(async name =>
      name.includes('user_a') ? 'key-for-a-0123456' : null
    );
    setUser('user_a');
    expect(await SecureKeyStorage.getApiKey()).toBe('key-for-a-0123456');
    setUser('user_b');
    expect(await SecureKeyStorage.getApiKey()).toBeNull();
  });

  it('returns null when secure storage is unavailable or throws', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    store.isAvailableAsync.mockResolvedValue(false);
    expect(await SecureKeyStorage.getApiKey()).toBeNull();
    SecureKeyStorage.invalidateCache();
    store.isAvailableAsync.mockRejectedValue(new Error('boom'));
    expect(await SecureKeyStorage.getApiKey()).toBeNull();
  });

  it('throws a generic error when persisting fails, without echoing the key', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    store.setItemAsync.mockRejectedValue(new Error('keystore down'));
    await expect(SecureKeyStorage.saveApiKey(FAKE_KEY)).rejects.toThrow(
      'Could not save API key to secure storage.'
    );
  });

  it('removeApiKey deletes the secret and clears the legacy cloud field', async () => {
    await SecureKeyStorage.saveApiKey(FAKE_KEY);
    await SecureKeyStorage.removeApiKey();
    expect(store.deleteItemAsync).toHaveBeenCalled();
    expect(setDoc).toHaveBeenCalledWith(expect.anything(), expect.anything(), { merge: true });
    store.getItemAsync.mockResolvedValue(null);
    expect(await SecureKeyStorage.getApiKey()).toBeNull();
  });

  it('hasApiKey needs a plausible key', async () => {
    expect(await SecureKeyStorage.hasApiKey()).toBe(false);
    store.getItemAsync.mockResolvedValue(FAKE_KEY);
    SecureKeyStorage.invalidateCache();
    expect(await SecureKeyStorage.hasApiKey()).toBe(true);
  });

  it('masks all but the ends of a key', () => {
    const masked = SecureKeyStorage.getMaskedKey(FAKE_KEY);
    expect(masked.startsWith('test')).toBe(true);
    expect(masked.endsWith('6789')).toBe(true);
    expect(masked).not.toContain(FAKE_KEY);
    expect(SecureKeyStorage.getMaskedKey('short')).toBe('');
    expect(SecureKeyStorage.getMaskedKey(null)).toBe('');
  });

  describe('restoreFromFirestore (legacy migration)', () => {
    it('moves a legacy key into secure storage and deletes the cloud copy', async () => {
      (getDoc as jest.Mock).mockResolvedValueOnce({
        exists: () => true,
        data: () => ({ geminiKeyObfuscated: Buffer.from(FAKE_KEY).toString('base64') }),
      });
      expect(await SecureKeyStorage.restoreFromFirestore('test_user_123')).toBe(true);
      expect(store.setItemAsync.mock.calls[0][1]).toBe(FAKE_KEY);
      expect(setDoc).toHaveBeenCalled();
    });

    it('does nothing when there is no legacy field', async () => {
      (getDoc as jest.Mock).mockResolvedValueOnce({ exists: () => true, data: () => ({}) });
      expect(await SecureKeyStorage.restoreFromFirestore('test_user_123')).toBe(false);
      expect(store.setItemAsync).not.toHaveBeenCalled();
    });
  });
});
