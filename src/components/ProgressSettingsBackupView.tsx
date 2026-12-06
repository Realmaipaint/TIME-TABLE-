import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Moon,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import { RECITERS, RIWAYAH_INFO } from '../data/recitersData';
import { WEEKLY_CHECKLIST_ITEMS } from '../data/timetableData';
import { useQuranAudio } from '../context/QuranAudioContext';
import {
  exportAudioForBackup,
  restoreAudioFromBackup,
  sanitizeAppState,
} from '../services/storageService';
import type { AlarmSoundId, AppDataState, AppSettings } from '../types';
import {
  formatBytes,
  getMonthPrefix,
  getStartOfWeekDates,
} from '../utils/timeUtils';

interface ProgressViewProps {
  state: AppDataState;
  referenceDateKey?: string;
  onToggleWeeklyChecklist: (id: string) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  state,
  referenceDateKey,
  onToggleWeeklyChecklist,
}) => {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const activeDate = useMemo(
    () => (referenceDateKey ? new Date(`${referenceDateKey}T12:00:00`) : new Date()),
    [referenceDateKey]
  );
  const weekDates = useMemo(() => getStartOfWeekDates(activeDate), [activeDate]);
  const monthPrefix = useMemo(() => getMonthPrefix(activeDate), [activeDate]);

  const metrics = useMemo(() => {
    const isInPeriod = (dateStr: string) =>
      period === 'weekly' ? weekDates.includes(dateStr) : dateStr.startsWith(monthPrefix);

    // Prayers & Qur'an
    let prayerChecks = 0;
    let quranDays = 0;
    for (const [dateStr, entry] of Object.entries(state.prayerLogs)) {
      if (!isInPeriod(dateStr)) continue;
      prayerChecks += Object.values(entry.prayers).filter(Boolean).length;
      if (entry.quranCompleted) quranDays += 1;
    }

    // Tahajjud
    const tahajjudCount =
      state.tahajjud.completedDates.filter(isInPeriod).length +
      state.tahajjud.extraSessions.filter((s) => isInPeriod(s.date)).length;
    const tahajjudTarget = period === 'weekly' ? state.tahajjud.configuredDays.length : 12;

    // Study & Programming
    const studyDone = state.studySessions.filter((s) => s.completed && isInPeriod(s.date));
    const studyMinutes = studyDone.reduce((a, b) => a + b.durationMinutes, 0);

    // Videos Posted
    const videosPosted = state.videos.filter(
      (v) => v.stage === 'posted' && isInPeriod(v.targetDate)
    ).length;

    // Timetable tasks completed
    const timetableDone = Object.entries(state.completedActivityKeys).filter(([k, val]) => {
      if (!val) return false;
      const datePart = k.split(':')[0];
      return isInPeriod(datePart);
    }).length;

    const checklistDone = WEEKLY_CHECKLIST_ITEMS.filter(
      (i) => state.weeklyChecklist[i.id]
    ).length;

    return {
      prayerChecks,
      prayerTarget: period === 'weekly' ? 35 : 150,
      quranDays,
      quranTarget: period === 'weekly' ? 7 : 30,
      tahajjudCount,
      tahajjudTarget,
      studyCount: studyDone.length,
      studyMinutes,
      videosPosted,
      timetableDone,
      checklistDone,
    };
  }, [state, period, weekDates, monthPrefix]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Progress & Weekly Checklist
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real summaries calculated from your locally stored timetable, worship, and study logs.
          </p>
        </div>

        <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
          <button
            onClick={() => setPeriod('weekly')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold ${
              period === 'weekly'
                ? 'bg-white dark:bg-[#121C16] text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Weekly
          </button>
          <button
            onClick={() => setPeriod('monthly')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold ${
              period === 'monthly'
                ? 'bg-white dark:bg-[#121C16] text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500">Prayers Observed</p>
          <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            {metrics.prayerChecks}/{metrics.prayerTarget}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500">Qur'an Reading Days</p>
          <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            {metrics.quranDays}/{metrics.quranTarget}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500">Tahajjud Sessions</p>
          <p className="text-2xl font-bold font-mono-num text-[#15964F] dark:text-[#22C56A] mt-1">
            {metrics.tahajjudCount}/{metrics.tahajjudTarget}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500">Study & Coding</p>
          <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            {metrics.studyMinutes} min
          </p>
          <p className="text-xs text-slate-400 tabular-nums">{metrics.studyCount} sessions</p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500">Timetable & Videos</p>
          <p className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            {metrics.timetableDone}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">{metrics.videosPosted} videos posted</p>
        </div>
      </div>

      {/* 12-Item Weekly Checklist from PDF */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Weekly Checklist — Ka yi alama idan ka kammala
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Section 6 checklist from your Personal Development Timetable PDF.
            </p>
          </div>
          <span className="text-sm font-bold font-mono-num text-[#15964F] dark:text-[#22C56A]">
            {metrics.checklistDone}/12
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px md:bg-slate-100 dark:md:bg-slate-800">
          {WEEKLY_CHECKLIST_ITEMS.map((item) => {
            const checked = !!state.weeklyChecklist[item.id];
            return (
              <button
                key={item.id}
                onClick={() => onToggleWeeklyChecklist(item.id)}
                className="text-left bg-white dark:bg-[#121C16] p-4 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-900/40 min-h-[64px]"
              >
                {checked ? (
                  <CheckCircle2 className="w-5 h-5 text-[#15964F] dark:text-[#22C56A] shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p
                    className={`text-sm font-medium ${
                      checked ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {item.hausa}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.english}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface SettingsBackupViewProps {
  state: AppDataState;
  onUpdateSettings: (settings: AppSettings) => void;
  onRestoreFullState: (restored: AppDataState) => void;
  onFactoryReset: () => void;
  onOpenReciters: () => void;
}

export const SettingsBackupView: React.FC<SettingsBackupViewProps> = ({
  state,
  onUpdateSettings,
  onRestoreFullState,
  onFactoryReset,
  onOpenReciters,
}) => {
  const { downloadedMap, refreshDownloads } = useQuranAudio();
  const [includeAudioInBackup, setIncludeAudioInBackup] = useState(false);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalAudioBytes = Object.values(downloadedMap).reduce((a, b) => a + b.bytes, 0);
  const downloadedCount = Object.keys(downloadedMap).length;

  const handleExportBackup = async () => {
    try {
      setBackupStatus('Preparing backup...');
      const payload: {
        version: number;
        exportedAt: string;
        appState: AppDataState;
        audioItems?: Awaited<ReturnType<typeof exportAudioForBackup>>;
      } = {
        version: 1,
        exportedAt: new Date().toISOString(),
        appState: state,
      };
      if (includeAudioInBackup) {
        payload.audioItems = await exportAudioForBackup();
      }
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quran-companion-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus(
        includeAudioInBackup
          ? `Backup exported including ${payload.audioItems?.length || 0} audio files.`
          : 'Structured data backup exported successfully.'
      );
    } catch {
      setBackupStatus('Backup export failed.');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        version?: number;
        appState?: AppDataState;
        audioItems?: { reciterId: string; surahNumber: number; sha256: string; base64: string }[];
      };
      if (!parsed.appState || !Array.isArray(parsed.appState.timetable)) {
        setBackupStatus('Invalid backup file format.');
        return;
      }
      onRestoreFullState(sanitizeAppState(parsed.appState));
      let audioRestored = 0;
      if (parsed.audioItems && parsed.audioItems.length > 0) {
        audioRestored = await restoreAudioFromBackup(parsed.audioItems);
        await refreshDownloads();
      }
      setBackupStatus(
        audioRestored > 0
          ? `Restored settings, data, and ${audioRestored} verified audio files.`
          : 'Restored settings, timetable, and trackers successfully.'
      );
    } catch {
      setBackupStatus('Failed to parse backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Settings, Storage & Backup
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configure appearance, Qur'an typography, default Qari, and local offline backups.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Appearance & Reader Preferences */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            App & Reader Preferences
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Appearance</p>
              <p className="text-xs text-slate-500">Light or Dark theme</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
              <button
                onClick={() => onUpdateSettings({ ...state.settings, appearance: 'light' })}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-semibold ${
                  state.settings.appearance === 'light'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
              <button
                onClick={() => onUpdateSettings({ ...state.settings, appearance: 'dark' })}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-semibold ${
                  state.settings.appearance === 'dark'
                    ? 'bg-[#121C16] text-white'
                    : 'text-slate-500'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Time Format</p>
              <p className="text-xs text-slate-500">Used on clocks, alarms & timetable</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
              {(['12h', '24h'] as const).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => onUpdateSettings({ ...state.settings, timeFormat: fmt })}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold ${
                    state.settings.timeFormat === fmt
                      ? 'bg-white dark:bg-[#121C16] text-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                Qur'an Arabic Font Size
              </span>
              <span className="text-xs font-mono-num text-[#15964F]">
                {state.settings.quranFontSize}px
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={44}
              step={2}
              value={state.settings.quranFontSize}
              onChange={(e) =>
                onUpdateSettings({ ...state.settings, quranFontSize: Number(e.target.value) })
              }
              className="w-full accent-[#15964F]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1">
              Default Qari (Reciter)
            </label>
            <select
              value={state.settings.defaultReciterId}
              onChange={(e) =>
                onUpdateSettings({ ...state.settings, defaultReciterId: e.target.value })
              }
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B120E] text-sm"
            >
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.riwayah})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1">
              Default Alarm Sound
            </label>
            <select
              value={state.settings.alarmSound}
              onChange={(e) =>
                onUpdateSettings({
                  ...state.settings,
                  alarmSound: e.target.value as AlarmSoundId,
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B120E] text-sm"
            >
              <option value="fajr_chime">Loud Fajr Dawn Chime (Long)</option>
              <option value="tahajjud_bell">Loud Tahajjud Sanctuary Bell (Long)</option>
              <option value="classic_tone">Loud Classic Alarm Ringtone (Long)</option>
              <option value="soft_pulse">Loud Hijaz Rising Chime (Long)</option>
            </select>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
            Verified Riwayah: <strong className="text-slate-700 dark:text-slate-200">{RIWAYAH_INFO.activeRiwayah}</strong> ({RIWAYAH_INFO.textSource})
          </div>
        </div>

        {/* Backup, Restore & Storage */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Offline Storage & Local Backup
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {downloadedCount} Surahs cached · {formatBytes(totalAudioBytes)} audio stored locally
              </p>
            </div>
            <button
              onClick={onOpenReciters}
              className="text-xs font-semibold text-[#15964F] hover:underline"
            >
              Manage Audio
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 p-4 space-y-3">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAudioInBackup}
                onChange={(e) => setIncludeAudioInBackup(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#15964F]"
              />
              <span>
                Include downloaded recitation audio in backup file (optional — file size will be larger: {formatBytes(totalAudioBytes)}).
              </span>
            </label>

            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => void handleExportBackup()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium"
              >
                <Download className="w-4 h-4" />
                Export Local Backup
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:border-[#15964F]"
              >
                <Upload className="w-4 h-4" />
                Restore from File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={(e) => void handleImportBackup(e)}
                className="hidden"
              />
            </div>

            {backupStatus && (
              <p className="text-xs font-medium text-[#15964F] dark:text-[#22C56A]">{backupStatus}</p>
            )}
          </div>

          {/* Destructive Reset */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Reset App Data</h3>
            <p className="text-xs text-slate-500">
              Restores the default PDF timetable, clears trackers, bookmarks, and settings. Downloaded audio files remain until explicitly deleted in Audio Manager.
            </p>
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Timetable & Trackers
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    onFactoryReset();
                    setConfirmReset(false);
                    setBackupStatus('App data restored to PDF defaults.');
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold"
                >
                  Confirm Full Reset
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
