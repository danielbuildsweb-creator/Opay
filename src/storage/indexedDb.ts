import {PersistedUserState} from '../types/opay';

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
      return {activePhone: null, onboarded: false, isAuthenticated: false};
    }
    return JSON.parse(raw) as LocalPrefs;
  } catch {
    return {activePhone: null, onboarded: false, isAuthenticated: false};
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
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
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

export async function renameUserPhoneInDB(
  oldPhone: string,
  nextState: PersistedUserState
): Promise<void> {
  if (oldPhone === nextState.profile.phone) {
    await saveUserToDB(nextState);
    return;
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_USERS, 'readwrite');
      const store = tx.objectStore(STORE_USERS);
      store.put(nextState);
      store.delete(oldPhone);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    });
  } catch {
    const users = await getAllUsersFromDB();
    const filtered = users.filter(
      (u) =>
        u?.profile?.phone !== oldPhone &&
        u?.profile?.phone !== nextState.profile.phone
    );
    safeSetStorageItem(
      'opay_idb_fallback_users',
      JSON.stringify([nextState, ...filtered])
    );
  }

  const prefs = readLocalPrefs();
  if (prefs.activePhone === oldPhone) {
    saveLocalPrefs({activePhone: nextState.profile.phone});
  }
}

export async function ensureSeededDatabase(): Promise<{
  activeUser: PersistedUserState | null;
  allUsers: PersistedUserState[];
}> {
  try {
    const users = (await getAllUsersFromDB()).filter(
      (u) => u && u.profile && typeof u.profile.phone === 'string'
    );
    if (users.length === 0) {
      return {activeUser: null, allUsers: []};
    }
    const prefs = readLocalPrefs();
    const active =
      (prefs.activePhone
        ? users.find((u) => u.profile.phone === prefs.activePhone)
        : undefined) ?? users[0];
    return {activeUser: active, allUsers: users};
  } catch {
    return {activeUser: null, allUsers: []};
  }
}
