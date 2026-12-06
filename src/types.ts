export type WeekdayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type ActivityCategory =
  | 'worship'
  | 'quran'
  | 'lecture'
  | 'study'
  | 'programming'
  | 'work'
  | 'video'
  | 'social'
  | 'rest';

export interface TimetableActivity {
  id: string;
  day: WeekdayKey;
  startTime: string; // HH:mm 24h
  endTime: string;   // HH:mm 24h
  title: string;
  subtitle?: string;
  category: ActivityCategory;
  isDefault?: boolean;
}

export type AlarmSoundId = 'fajr_chime' | 'tahajjud_bell' | 'classic_tone' | 'soft_pulse';

export interface AlarmItem {
  id: string;
  label: string;
  time: string; // HH:mm
  days: WeekdayKey[];
  enabled: boolean;
  sound: AlarmSoundId;
  linkedActivityId?: string;
  category: 'tahajjud' | 'prayer' | 'study' | 'work' | 'video' | 'general';
}

export interface NotificationSettings {
  leadMinutes: 0 | 5 | 10 | 15 | 30;
  notifyAtStart: boolean;
  quietHoursEnabled: boolean;
  quietStart: string; // HH:mm
  quietEnd: string;   // HH:mm
  soundEnabled: boolean;
  categories: {
    tahajjud: boolean;
    prayers: boolean;
    quran: boolean;
    study: boolean;
    islamicBooks: boolean;
    videoPosting: boolean;
  };
}

export interface QuranAyah {
  number: number;
  numberInSurah: number;
  text: string;
  juz: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean;
}

export interface QuranSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: 'Meccan' | 'Medinan' | string;
  ayahs: QuranAyah[];
}

export interface QuranDataset {
  source: string;
  riwayah: string;
  surahCount: number;
  surahs: QuranSurah[];
}

export interface QuranBookmark {
  id: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  ayahTextSnippet: string;
  createdAt: string;
  note?: string;
}

export interface LastReadPosition {
  surahNumber: number;
  ayahNumber: number;
  page: number;
  updatedAt: string;
}

export interface AyahTimestamp {
  ayahNumber: number;
  timestampFromMs: number;
  timestampToMs: number;
}

export interface ReciterInfo {
  id: string;
  name: string;
  arabicName: string;
  riwayah: string;
  style: string;
  baseUrl: string; // HTTPS CORS-enabled base path ending in /
  sourceAttribution: string;
  availableSurahs: number; // 114
  isDefault?: boolean;
  quranComId?: number;
  mp3QuranReadId?: number;
  urlMode?: 'padded3' | 'unpadded';
  supportsExactTracing?: boolean;
  everyAyahFolder: string;
}

export interface DownloadedAudioMeta {
  key: string; // `${reciterId}:${surahNumber}`
  reciterId: string;
  surahNumber: number;
  bytes: number;
  sha256: string;
  verified: boolean;
  downloadedAt: string;
}

export interface TahajjudState {
  configuredDays: WeekdayKey[]; // 3 configurable days, default ['tuesday', 'friday', 'saturday']
  targetTime: string; // '03:00'
  reminderEnabled: boolean;
  completedDates: string[]; // YYYY-MM-DD
  extraSessions: { id: string; date: string; note: string }[];
}

export type PrayerName = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface PrayerLogEntry {
  date: string; // YYYY-MM-DD
  prayers: Record<PrayerName, boolean>;
  quranMinutes: number;
  quranPages: number;
  quranCompleted: boolean;
}

export interface PrayerSettings {
  manualTimes: Record<PrayerName, string>; // editable manually, empty string until user sets or edits
  remindersEnabled: boolean;
  locationNote: string;
}

export type StudyTrackKey = 'programming' | 'course1' | 'course2' | 'mobile_apps';

export interface StudySession {
  id: string;
  track: StudyTrackKey;
  title: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
  completed: boolean;
  notes: string;
}

export type VideoStage = 'idea' | 'scripting' | 'recording' | 'editing' | 'posted';

export interface VideoProject {
  id: string;
  title: string;
  topic: string;
  stage: VideoStage;
  targetDate: string; // YYYY-MM-DD
  reminderTime?: string; // HH:mm
  accounts: string[];
  postedAccounts: string[];
  notes: string;
}

export interface AppSettings {
  appearance: 'light' | 'dark';
  timeFormat: '12h' | '24h';
  quranFontSize: number; // 20 - 42
  defaultReciterId: string;
  selectedRiwayah: string;
  alarmSound: AlarmSoundId;
  notifications: NotificationSettings;
}

export interface AppDataState {
  timetable: TimetableActivity[];
  completedActivityKeys: Record<string, boolean>; // `${date}:${activityId}` -> true
  weeklyChecklist: Record<string, boolean>;
  alarms: AlarmItem[];
  bookmarks: QuranBookmark[];
  lastRead: LastReadPosition;
  tahajjud: TahajjudState;
  prayerLogs: Record<string, PrayerLogEntry>; // date -> entry
  prayerSettings: PrayerSettings;
  studySessions: StudySession[];
  studyNotes: Record<StudyTrackKey, string>;
  videos: VideoProject[];
  socialAccounts: string[];
  settings: AppSettings;
}

export type AppScreen =
  | 'home'
  | 'timetable'
  | 'quran'
  | 'reciters'
  | 'alarms'
  | 'tahajjud'
  | 'prayers'
  | 'study'
  | 'video'
  | 'progress'
  | 'settings';
