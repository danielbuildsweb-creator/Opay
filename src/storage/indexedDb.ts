import {PersistedUserState} from '../types/opay';
import {createDefaultUserState} from '../services/mockDatabase';

const DB_NAME = 'opay_secure_db';
const DB_VERSION = 1;
const STORE_USERS = 'users';
const STORE_META = 'meta';
const LOCAL_PREF_KEY = 'opay_prefs_v1';

interface LocalPrefs {
  activePhone: string | null;
  onboarded: boolean;
  isAuthenticated: boolean;
  darkMode?: boolean;
}

function safeGetStorageItem(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetStorageItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or third-party iframe SecurityError
  }
}

function readLocalPrefs(): LocalPrefs {
  try {
    const raw = safeGetStorageItem(LOCAL_PREF_KEY);
    if (!raw) {
      return {activePhone: '7017112627', onboarded: true, isAuthenticated: false};
    }
    return JSON.parse(raw) as LocalPrefs;
  } catch {
    return {activePhone: '7017112627', onboarded: true, isAuthenticated: false};
  }
}

export function saveLocalPrefs(prefs: Partial<LocalPrefs>) {
  const current = readLocalPrefs();
  safeSetStorageItem(LOCAL_PREF_KEY, JSON.stringify({...current, ...prefs}));
}

export function getLocalPrefs(): LocalPrefs {
  return readLocalPrefs();
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_USERS)) {
          db.createObjectStore(STORE_USERS, {keyPath: 'profile.phone'});
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, {keyPath: 'key'});
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

export async function getAllUsersFromDB(): Promise<PersistedUserState[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USERS, 'readonly');
      const store = tx.objectStore(STORE_USERS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as PersistedUserState[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const fallback = safeGetStorageItem('opay_idb_fallback_users');
      if (fallback) {
        const parsed = JSON.parse(fallback);
        return Array.isArray(parsed) ? (parsed as PersistedUserState[]) : [];
      }
    } catch {
      // Ignore malformed fallback
    }
    return [];
  }
}

export async function getUserFromDB(phone: string): Promise<PersistedUserState | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USERS, 'readonly');
      const store = tx.objectStore(STORE_USERS);
      const req = store.get(phone);
      req.onsuccess = () => resolve((req.result as PersistedUserState) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const users = await getAllUsersFromDB();
    return users.find((u) => u?.profile?.phone === phone) ?? null;
  }
}

export async function saveUserToDB(state: PersistedUserState): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_USERS, 'readwrite');
      const store = tx.objectStore(STORE_USERS);
      const req = store.put(state);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const users = await getAllUsersFromDB();
    const filtered = users.filter((u) => u?.profile?.phone !== state.profile.phone);
    safeSetStorageItem(
      'opay_idb_fallback_users',
      JSON.stringify([state, ...filtered])
    );
  }
}

export async function ensureSeededDatabase(): Promise<{
  activeUser: PersistedUserState;
  allUsers: PersistedUserState[];
}> {
  try {
    let users = (await getAllUsersFromDB()).filter(
      (u) => u && u.profile && typeof u.profile.phone === 'string'
    );
    if (users.length === 0) {
      const defaultUser = createDefaultUserState();
      await saveUserToDB(defaultUser);
      users = [defaultUser];
    } else {
      const seededDestiny = {
        id: 'ben-opay-destiny',
        type: 'opay' as const,
        accountNumber: '7049824929',
        accountName: 'DESTINY NANA ADIBE',
        bankName: 'OPay',
        bankCode: '999992',
        isFrequent: false,
        isFavourite: false,
        lastUsedAt: '2026-12-08T04:30:00.000Z',
      };
      users = await Promise.all(
        users.map(async (u) => {
          const beneficiaries = Array.isArray(u.beneficiaries) ? u.beneficiaries : [];
          const transactions = Array.isArray(u.transactions) ? u.transactions : [];
          const nickname = typeof u.profile.nickname === 'string' ? u.profile.nickname : '';
          const fullName = typeof u.profile.fullName === 'string' ? u.profile.fullName : '';

          const hasDestiny = beneficiaries.some(
            (b) => b?.accountNumber === '7049824929' && b?.type === 'opay'
          );
          const isSaxyNick = nickname.trim().toLowerCase() === 'saxy';
          const isOldFullName =
            fullName.trim().toLowerCase() === 'saxy' ||
            fullName.trim().toUpperCase() === 'DANIEL UZOCHUKWU EBERECHUKWU';

          const shouldReplaceName = (val: unknown) => {
            if (typeof val !== 'string') return false;
            const clean = val.trim().toUpperCase();
            return clean === 'SAXY' || clean === 'DANIEL UZOCHUKWU EBERECHUKWU';
          };

          const hasOldTxNames = transactions.some(
            (t) =>
              shouldReplaceName(t?.senderName) || shouldReplaceName(t?.recipientName)
          );

          if (hasDestiny && !isSaxyNick && !isOldFullName && !hasOldTxNames) {
            return u;
          }

          const updated: PersistedUserState = {
            ...u,
            profile: {
              ...u.profile,
              fullName:
                isOldFullName || isSaxyNick
                  ? 'DANIEL EBERECHUKWU UZOCHUKWU'
                  : fullName,
              nickname: isSaxyNick
                ? 'DANIEL EBERECHUKWU UZOCHUKWU'
                : nickname,
            },
            beneficiaries: hasDestiny
              ? beneficiaries
              : [seededDestiny, ...beneficiaries],
            transactions: hasOldTxNames
              ? transactions.map((t) => ({
                  ...t,
                  senderName: shouldReplaceName(t?.senderName)
                    ? 'DANIEL EBERECHUKWU UZOCHUKWU'
                    : t.senderName,
                  recipientName: shouldReplaceName(t?.recipientName)
                    ? 'DANIEL EBERECHUKWU UZOCHUKWU'
                    : t.recipientName,
                }))
              : transactions,
          };
          await saveUserToDB(updated);
          return updated;
        })
      );
    }
    const prefs = readLocalPrefs();
    const active =
      users.find((u) => u.profile.phone === prefs.activePhone) ?? users[0];
    return {activeUser: active, allUsers: users};
  } catch {
    const fallbackUser = createDefaultUserState();
    return {activeUser: fallbackUser, allUsers: [fallbackUser]};
  }
}
