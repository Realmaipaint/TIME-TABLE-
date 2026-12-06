import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Info,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { RECITERS, RIWAYAH_INFO } from '../data/recitersData';
import { useQuranAudio } from '../context/QuranAudioContext';
import type { QuranSurah } from '../types';
import { formatBytes } from '../utils/timeUtils';

interface RecitersDownloadViewProps {
  surahs: QuranSurah[];
  defaultReciterId: string;
  onSelectDefaultReciter: (reciterId: string) => void;
}

export const RecitersDownloadView: React.FC<RecitersDownloadViewProps> = ({
  surahs,
  defaultReciterId,
  onSelectDefaultReciter,
}) => {
  const [selectedReciterId, setSelectedReciterId] = useState(defaultReciterId);
  const [showRiwayahInfo, setShowRiwayahInfo] = useState(false);
  const [confirmClearReciter, setConfirmClearReciter] = useState(false);
  const [storageEstimate, setStorageEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [surahQuery, setSurahQuery] = useState('');

  const {
    downloadedMap,
    downloadTasks,
    queueSurahDownload,
    queueFullQuranDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    retryDownload,
    deleteSurahDownload,
    clearReciterDownloads,
    playSurah,
    currentTrack,
    isPlaying,
    togglePlayPause,
  } = useQuranAudio();

  const selectedReciter = RECITERS.find((r) => r.id === selectedReciterId) || RECITERS[0];

  useEffect(() => {
    if (navigator.storage?.estimate) {
      void navigator.storage.estimate().then((est) => {
        setStorageEstimate({ usage: est.usage || 0, quota: est.quota || 0 });
      });
    }
  }, [downloadedMap]);

  const reciterDownloadedCount = useMemo(() => {
    return Object.values(downloadedMap).filter((m) => m.reciterId === selectedReciter.id).length;
  }, [downloadedMap, selectedReciter.id]);

  const reciterDownloadedBytes = useMemo(() => {
    return Object.values(downloadedMap)
      .filter((m) => m.reciterId === selectedReciter.id)
      .reduce((acc, m) => acc + m.bytes, 0);
  }, [downloadedMap, selectedReciter.id]);

  const totalAllRecitersBytes = useMemo(() => {
    return Object.values(downloadedMap).reduce((acc, m) => acc + m.bytes, 0);
  }, [downloadedMap]);

  const activeTasksForReciter = useMemo(() => {
    return Object.values(downloadTasks).filter(
      (t) => t.reciterId === selectedReciter.id && t.status !== 'completed'
    );
  }, [downloadTasks, selectedReciter.id]);

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        String(s.number) === q
    );
  }, [surahs, surahQuery]);

  return (
    <div className="space-y-6">
      {/* Header & Qira'at Distinction Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Qari Library & Offline Audio Manager
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Download individual Surahs or the complete Qur’an for verified offline playback.
          </p>
        </div>
        <button
          onClick={() => setShowRiwayahInfo((v) => !v)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-[#15964F]"
        >
          <Info className="w-4 h-4 text-[#15964F]" />
          Qira'at & Riwayah Info
        </button>
      </div>

      {/* Qira'at / Riwayah Educational Panel */}
      {showRiwayahInfo && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Qari vs. Qira'at / Riwayah ({RIWAYAH_INFO.activeRiwayah} — {RIWAYAH_INFO.arabicTitle})
            </h2>
            <button
              onClick={() => setShowRiwayahInfo(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-white/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {RIWAYAH_INFO.explanation.map((p, i) => (
            <p key={i} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {p}
            </p>
          ))}
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
            Text & Audio Verification: {RIWAYAH_INFO.textSource}
          </p>
        </div>
      )}

      {/* Storage Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Selected Reciter Offline</p>
          <p className="text-xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            {reciterDownloadedCount} / 114 Surahs
          </p>
          <p className="text-xs text-[#15964F] dark:text-[#22C56A] mt-0.5 tabular-nums">
            {formatBytes(reciterDownloadedBytes)} verified locally
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Audio Storage Used</p>
          <p className="text-xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            {formatBytes(totalAllRecitersBytes)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {storageEstimate ? `Browser quota: ${formatBytes(storageEstimate.quota)}` : 'IndexedDB local store'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Riwayah</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {selectedReciter.riwayah}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {selectedReciter.style} · {selectedReciter.availableSurahs} Surahs available
          </p>
        </div>
      </div>

      {/* Main Split: Reciters List + Surah Download Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Reciters Column */}
        <div className="lg:col-span-5 space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Available Reciters (Qurra)
          </h2>
          {RECITERS.map((r) => {
            const count = Object.values(downloadedMap).filter((m) => m.reciterId === r.id).length;
            const bytes = Object.values(downloadedMap)
              .filter((m) => m.reciterId === r.id)
              .reduce((a, b) => a + b.bytes, 0);
            const isSelected = r.id === selectedReciter.id;
            const isDefault = r.id === defaultReciterId;

            return (
              <button
                key={r.id}
                onClick={() => {
                  setSelectedReciterId(r.id);
                  setConfirmClearReciter(false);
                }}
                className={`w-full text-left rounded-xl border p-4 transition-colors flex items-center justify-between gap-3 min-h-[68px] ${
                  isSelected
                    ? 'border-[#15964F] bg-[#15964F]/5 dark:bg-[#22C56A]/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {r.name}
                    </p>
                    {isDefault && (
                      <span className="text-[11px] font-medium text-[#15964F] dark:text-[#22C56A] shrink-0">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {r.riwayah} · {count}/114 downloaded
                    {bytes > 0 ? ` (${formatBytes(bytes)})` : ''}
                    {r.supportsExactTracing ? ' · Exact Tracing' : ''}
                  </p>
                </div>
                <span className="font-arabic text-lg text-slate-700 dark:text-slate-200 shrink-0">
                  {r.arabicName}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Reciter Actions & Surahs */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedReciter.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Riwayah: {selectedReciter.riwayah} · Source: {selectedReciter.sourceAttribution}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Full Qur’an audio typically uses ~500 MB–950 MB depending on bitrate. After download and SHA-256 verification, Surahs play offline.
                </p>
              </div>
              {selectedReciter.id !== defaultReciterId && (
                <button
                  onClick={() => onSelectDefaultReciter(selectedReciter.id)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#15964F] text-[#15964F] dark:text-[#22C56A] text-xs font-semibold hover:bg-[#15964F]/5"
                >
                  Set as Default Qari
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => queueFullQuranDownload(selectedReciter.id, surahs)}
                disabled={reciterDownloadedCount >= 114 || surahs.length === 0}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                {reciterDownloadedCount >= 114
                  ? 'Full Qur’an Downloaded'
                  : `Download Full Qur’an (${114 - reciterDownloadedCount} remaining)`}
              </button>

              {reciterDownloadedCount > 0 && !confirmClearReciter && (
                <button
                  onClick={() => setConfirmClearReciter(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete All ({formatBytes(reciterDownloadedBytes)})
                </button>
              )}

              {confirmClearReciter && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      void clearReciterDownloads(selectedReciter.id);
                      setConfirmClearReciter(false);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold"
                  >
                    Confirm Delete All
                  </button>
                  <button
                    onClick={() => setConfirmClearReciter(false)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Active Queue Summary */}
            {activeTasksForReciter.length > 0 && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  Active Download Queue ({activeTasksForReciter.length} items)
                </p>
                <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                  {activeTasksForReciter.slice(0, 6).map((t) => (
                    <div key={t.key} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium truncate">
                            {t.surahNumber}. {t.surahName}
                          </span>
                          <span className="font-mono-num text-slate-500">
                            {t.status === 'downloading'
                              ? `${t.progress}% (${formatBytes(t.receivedBytes)})`
                              : t.status}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1 overflow-hidden">
                          <div
                            className="h-full bg-[#15964F] transition-all"
                            style={{ width: `${t.progress}%` }}
                          />
                        </div>
                        {t.error && <p className="text-red-500 mt-0.5">{t.error}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {t.status === 'downloading' && (
                          <button
                            onClick={() => pauseDownload(t.key)}
                            aria-label="Pause download"
                            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
                          >
                            <Pause className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {t.status === 'paused' && (
                          <button
                            onClick={() => resumeDownload(t.key)}
                            aria-label="Resume download"
                            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {t.status === 'failed' && (
                          <button
                            onClick={() => retryDownload(t.key)}
                            aria-label="Retry download"
                            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => cancelDownload(t.key)}
                          aria-label="Cancel download"
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Per-Surah List */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] overflow-hidden">
            <div className="p-3 border-b border-slate-100 dark:border-slate-800">
              <input
                type="text"
                value={surahQuery}
                onChange={(e) => setSurahQuery(e.target.value)}
                placeholder="Filter Surahs (e.g., Yasin, Al-Kahf, 36)..."
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
              {filteredSurahs.map((s) => {
                const key = `${selectedReciter.id}:${s.number}`;
                const meta = downloadedMap[key];
                const task = downloadTasks[key];
                const isThisPlaying =
                  currentTrack?.reciterId === selectedReciter.id &&
                  currentTrack?.surahNumber === s.number &&
                  isPlaying;

                return (
                  <div key={s.number} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs text-slate-500 w-7">{s.number}.</span>
                        <span className="font-medium text-sm text-slate-900 dark:text-white truncate">
                          {s.englishName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 pl-9 tabular-nums">
                        {meta ? (
                          <span className="text-[#15964F] dark:text-[#22C56A] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Downloaded · {formatBytes(meta.bytes)} · Verified
                          </span>
                        ) : task && task.status !== 'completed' ? (
                          <span>
                            {task.status === 'downloading'
                              ? `Downloading ${task.progress}%`
                              : task.status === 'failed'
                              ? `Failed: ${task.error}`
                              : task.status}
                          </span>
                        ) : (
                          <span>Not Downloaded</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          if (
                            currentTrack?.reciterId === selectedReciter.id &&
                            currentTrack?.surahNumber === s.number
                          ) {
                            togglePlayPause();
                          } else {
                            void playSurah(selectedReciter.id, s.number, s.englishName);
                          }
                        }}
                        aria-label={`Play ${s.englishName}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#15964F]"
                      >
                        {isThisPlaying ? <Pause className="w-4 h-4 text-[#15964F]" /> : <Play className="w-4 h-4" />}
                      </button>

                      {meta ? (
                        <button
                          onClick={() => void deleteSurahDownload(selectedReciter.id, s.number)}
                          aria-label={`Delete downloaded ${s.englishName}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : task?.status === 'downloading' ? (
                        <button
                          onClick={() => pauseDownload(key)}
                          aria-label="Pause"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800"
                        >
                          <Pause className="w-4 h-4" />
                        </button>
                      ) : task?.status === 'failed' ? (
                        <button
                          onClick={() => retryDownload(key)}
                          aria-label="Retry"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          onClick={() => queueSurahDownload(selectedReciter.id, s.number, s.englishName)}
                          aria-label={`Download ${s.englishName}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A] hover:bg-[#15964F]/20"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <HardDrive className="w-4 h-4 shrink-0" />
            <span>Downloads are stored locally in your device’s IndexedDB and verified via SHA-256 before offline playback.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
