import type { AppDataState, AyahTimestamp, DownloadedAudioMeta } from '../types';
import { DEFAULT_ALARMS, DEFAULT_TIMETABLE } from '../data/timetableData';

const APP_STORAGE_KEY = 'quran_companion_state_v1';
const AUDIO_DB_NAME = 'quran_companion_audio_db';
const AUDIO_DB_VERSION = 2;
const AUDIO_STORE_NAME = 'surah_audio';
const TIMESTAMPS_STORE_NAME = 'ayah_timestamps';

export const DEFAULT_APP_STATE: AppDataState = {
  timetable: DEFAULT_TIMETABLE,
  completedActivityKeys: {},
  weeklyChecklist: {},
  alarms: DEFAULT_ALARMS,
  bookmarks: [],
  lastRead: {
    surahNumber: 1,
    ayahNumber: 1,
    page: 1,
    updatedAt: new Date().toISOString(),
  },
  tahajjud: {
    configuredDays: ['tuesday', 'friday', 'saturday'],
    targetTime: '03:00',
    reminderEnabled: true,
    completedDates: [],
    extraSessions: [],
  },
  prayerLogs: {},
  prayerSettings: {
    manualTimes: {
      Fajr: '05:00',
      Dhuhr: '12:30',
      Asr: '15:45',
      Maghrib: '18:15',
      Isha: '19:30',
    },
    remindersEnabled: true,
    locationNote: 'Enter or adjust your local Azan times manually',
  },
  studySessions: [],
  studyNotes: {
    programming: '',
    course1: 'COM 225 (Mon 8–10 AM) & COM 223 (Mon 10 AM–12 PM)',
    course2: 'COM 221 (Tue 8–10 AM) & COM 226 (Tue 10–11 AM)',
    mobile_apps: '',
  },
  videos: [],
  socialAccounts: ['YouTube', 'TikTok', 'Instagram', 'X (Twitter)', 'Facebook', 'WhatsApp Status'],
  settings: {
    appearance: 'light',
    timeFormat: '12h',
    quranFontSize: 28,
    defaultReciterId: 'mishary_alafasy',
    selectedRiwayah: "Hafs 'an Asim",
    alarmSound: 'fajr_chime',
    notifications: {
      leadMinutes: 10,
      notifyAtStart: true,
      quietHoursEnabled: false,
      quietStart: '23:00',
      quietEnd: '04:30',
      soundEnabled: true,
      categories: {
        tahajjud: true,
        prayers: true,
        quran: true,
        study: true,
        islamicBooks: true,
        videoPosting: true,
      },
    },
  },
};

export function sanitizeAppState(parsed: Partial<AppDataState>): AppDataState {
  return {
    ...DEFAULT_APP_STATE,
    ...parsed,
    tahajjud: { ...DEFAULT_APP_STATE.tahajjud, ...(parsed.tahajjud || {}) },
    prayerSettings: {
      ...DEFAULT_APP_STATE.prayerSettings,
      ...(parsed.prayerSettings || {}),
      manualTimes: {
        ...DEFAULT_APP_STATE.prayerSettings.manualTimes,
        ...(parsed.prayerSettings?.manualTimes || {}),
      },
    },
    studyNotes: { ...DEFAULT_APP_STATE.studyNotes, ...(parsed.studyNotes || {}) },
    settings: {
      ...DEFAULT_APP_STATE.settings,
      ...(parsed.settings || {}),
      notifications: {
        ...DEFAULT_APP_STATE.settings.notifications,
        ...(parsed.settings?.notifications || {}),
        categories: {
          ...DEFAULT_APP_STATE.settings.notifications.categories,
          ...(parsed.settings?.notifications?.categories || {}),
        },
      },
    },
  };
}

export function loadAppState(): AppDataState {
  try {
    const raw = localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_STATE;
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    return sanitizeAppState(parsed);
  } catch {
    return DEFAULT_APP_STATE;
  }
}

export function saveAppState(state: AppDataState): void {
  try {
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed saving state to localStorage', err);
  }
}

// IndexedDB for Offline Recitation Audio Blobs, SHA-256 Metadata, and Cached Ayah Timestamps
interface StoredAudioRecord extends DownloadedAudioMeta {
  blob: Blob;
}

interface StoredTimestampsRecord {
  key: string; // `${reciterId}:${surahNumber}`
  timestamps: AyahTimestamp[];
  savedAt: string;
}

function openAudioDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(AUDIO_DB_NAME, AUDIO_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(TIMESTAMPS_STORE_NAME)) {
        db.createObjectStore(TIMESTAMPS_STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function saveSurahTimestamps(
  reciterId: string,
  surahNumber: number,
  timestamps: AyahTimestamp[]
): Promise<void> {
  if (timestamps.length === 0) return;
  try {
    const db = await openAudioDB();
    const record: StoredTimestampsRecord = {
      key: `${reciterId}:${surahNumber}`,
      timestamps,
      savedAt: new Date().toISOString(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TIMESTAMPS_STORE_NAME, 'readwrite');
      tx.objectStore(TIMESTAMPS_STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB quota/unavailable errors for cached timestamps
  }
}

export async function getSurahTimestamps(
  reciterId: string,
  surahNumber: number
): Promise<AyahTimestamp[] | null> {
  try {
    const db = await openAudioDB();
    const key = `${reciterId}:${surahNumber}`;
    const result = await new Promise<StoredTimestampsRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(TIMESTAMPS_STORE_NAME, 'readonly');
      const req = tx.objectStore(TIMESTAMPS_STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as StoredTimestampsRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result?.timestamps ?? null;
  } catch {
    return null;
  }
}

export async function saveDownloadedSurahAudio(
  reciterId: string,
  surahNumber: number,
  blob: Blob,
  sha256: string
): Promise<DownloadedAudioMeta> {
  const db = await openAudioDB();
  const key = `${reciterId}:${surahNumber}`;
  const record: StoredAudioRecord = {
    key,
    reciterId,
    surahNumber,
    bytes: blob.size,
    sha256,
    verified: true,
    downloadedAt: new Date().toISOString(),
    blob,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    tx.objectStore(AUDIO_STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  const { blob: _b, ...meta } = record;
  return meta;
}

export async function getDownloadedSurahAudioBlob(
  reciterId: string,
  surahNumber: number
): Promise<Blob | null> {
  try {
    const db = await openAudioDB();
    const key = `${reciterId}:${surahNumber}`;
    const result = await new Promise<StoredAudioRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as StoredAudioRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result?.blob ?? null;
  } catch {
    return null;
  }
}

export async function listDownloadedAudioMeta(): Promise<DownloadedAudioMeta[]> {
  try {
    const db = await openAudioDB();
    const records = await new Promise<StoredAudioRecord[]>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredAudioRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return records.map(({ blob: _b, ...meta }) => meta);
  } catch {
    return [];
  }
}

export async function deleteDownloadedSurahAudio(
  reciterId: string,
  surahNumber: number
): Promise<void> {
  const db = await openAudioDB();
  const key = `${reciterId}:${surahNumber}`;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    tx.objectStore(AUDIO_STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteReciterDownloads(reciterId: string): Promise<void> {
  const all = await listDownloadedAudioMeta();
  const targets = all.filter((m) => m.reciterId === reciterId);
  if (targets.length === 0) return;
  const db = await openAudioDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    const store = tx.objectStore(AUDIO_STORE_NAME);
    for (const item of targets) {
      store.delete(item.key);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function exportAudioForBackup(): Promise<
  { key: string; reciterId: string; surahNumber: number; sha256: string; downloadedAt: string; base64: string }[]
> {
  const db = await openAudioDB();
  const records = await new Promise<StoredAudioRecord[]>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
    const req = tx.objectStore(AUDIO_STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredAudioRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
  db.close();

  const out: {
    key: string;
    reciterId: string;
    surahNumber: number;
    sha256: string;
    downloadedAt: string;
    base64: string;
  }[] = [];

  for (const r of records) {
    const buf = await r.blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunkSize = 0x2000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    out.push({
      key: r.key,
      reciterId: r.reciterId,
      surahNumber: r.surahNumber,
      sha256: r.sha256,
      downloadedAt: r.downloadedAt,
      base64: btoa(binary),
    });
  }
  return out;
}

export async function restoreAudioFromBackup(
  items: { reciterId: string; surahNumber: number; sha256: string; base64: string }[]
): Promise<number> {
  let restored = 0;
  for (const item of items) {
    const binary = atob(item.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'audio/mpeg' });
    const computed = await computeSha256Hex(bytes.buffer);
    if (!item.sha256 || computed === item.sha256) {
      await saveDownloadedSurahAudio(item.reciterId, item.surahNumber, blob, computed);
      restored++;
    }
  }
  return restored;
}
