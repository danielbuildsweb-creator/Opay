import {PersistedUserState} from '../types/opay';
import {createDefaultUserState} from '../services/mockDatabase';

const DB_NAME = 'opay_educational_sim_db';
const DB_VERSION = 1;
const STORE_USERS = 'users';
const STORE_META = 'meta';
const LOCAL_PREF_KEY = 'opay_sim_prefs_v1';

interface LocalPrefs {
  activePhone: string | null;
  onboarded: boolean;
  isAuthenticated: boolean;
}

function readLocalPrefs(): LocalPrefs {
  try {
    const raw = localStorage.getItem(LOCAL_PREF_KEY);
    if (!raw) {
      return {activePhone: '7017112627', onboarded: true, isAuthenticated: false};
    }
    return JSON.parse(raw) as LocalPrefs;
  } catch {
    return {activePhone: '7017112627', onboarded: true, isAuthenticated: false};
  }
}

export function saveLocalPrefs(prefs: Partial<LocalPrefs>) {
  try {
    const current = readLocalPrefs();
    localStorage.setItem(LOCAL_PREF_KEY, JSON.stringify({...current, ...prefs}));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLocalPrefs(): LocalPrefs {
  return readLocalPrefs();
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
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
    const fallback = localStorage.getItem('opay_idb_fallback_users');
    if (fallback) {
      return JSON.parse(fallback) as PersistedUserState[];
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
    return users.find((u) => u.profile.phone === phone) ?? null;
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
    const filtered = users.filter((u) => u.profile.phone !== state.profile.phone);
    localStorage.setItem(
      'opay_idb_fallback_users',
      JSON.stringify([state, ...filtered])
    );
  }
}

export async function ensureSeededDatabase(): Promise<{
  activeUser: PersistedUserState;
  allUsers: PersistedUserState[];
}> {
  let users = await getAllUsersFromDB();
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
        const hasDestiny = u.beneficiaries.some(
          (b) => b.accountNumber === '7049824929' && b.type === 'opay'
        );
        const isSaxyNick = u.profile.nickname.trim().toLowerCase() === 'saxy';
        const isOldFullName =
          u.profile.fullName.trim().toLowerCase() === 'saxy' ||
          u.profile.fullName.trim().toUpperCase() ===
            'DANIEL UZOCHUKWU EBERECHUKWU';

        const shouldReplaceName = (val: string) => {
          const clean = val.trim().toUpperCase();
          return clean === 'SAXY' || clean === 'DANIEL UZOCHUKWU EBERECHUKWU';
        };

        const hasOldTxNames = u.transactions.some(
          (t) =>
            shouldReplaceName(t.senderName) || shouldReplaceName(t.recipientName)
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
                : u.profile.fullName,
            nickname: isSaxyNick
              ? 'DANIEL EBERECHUKWU UZOCHUKWU'
              : u.profile.nickname,
          },
          beneficiaries: hasDestiny
            ? u.beneficiaries
            : [seededDestiny, ...u.beneficiaries],
          transactions: hasOldTxNames
            ? u.transactions.map((t) => ({
                ...t,
                senderName: shouldReplaceName(t.senderName)
                  ? 'DANIEL EBERECHUKWU UZOCHUKWU'
                  : t.senderName,
                recipientName: shouldReplaceName(t.recipientName)
                  ? 'DANIEL EBERECHUKWU UZOCHUKWU'
                  : t.recipientName,
              }))
            : u.transactions,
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
}
