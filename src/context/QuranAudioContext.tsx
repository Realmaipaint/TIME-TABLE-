import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  RECITERS,
  fetchSurahAudioMetaAndTimestamps,
  getAyahAudioUrl,
  getSurahAudioUrl,
} from '../data/recitersData';
import type {
  AyahTimestamp,
  DownloadedAudioMeta,
  QuranSurah,
  ReciterInfo,
} from '../types';
import {
  computeSha256Hex,
  deleteDownloadedSurahAudio,
  deleteReciterDownloads,
  getDownloadedSurahAudioBlob,
  getSurahTimestamps,
  listDownloadedAudioMeta,
  saveDownloadedSurahAudio,
  saveSurahTimestamps,
} from '../services/storageService';

export interface DownloadTask {
  key: string; // `${reciterId}:${surahNumber}`
  reciterId: string;
  surahNumber: number;
  surahName: string;
  status: 'queued' | 'downloading' | 'paused' | 'failed' | 'completed';
  progress: number; // 0 - 100
  receivedBytes: number;
  totalBytes: number;
  error?: string;
}

export type SleepTimerMode = 'off' | '15' | '30' | '60' | 'end_of_surah';
export type PlaybackMode = 'per_ayah' | 'surah_file' | null;

interface PerAyahContextState {
  reciter: ReciterInfo;
  surahNumber: number;
  surahName: string;
  ayahNumber: number; // 0 = opening Basmalah for Surahs 2..114 (except 9), 1..N = Ayah
  totalAyahs: number;
}

interface QuranAudioContextValue {
  downloadedMap: Record<string, DownloadedAudioMeta>;
  refreshDownloads: () => Promise<void>;
  downloadTasks: Record<string, DownloadTask>;
  queueSurahDownload: (reciterId: string, surahNumber: number, surahName?: string) => void;
  queueFullQuranDownload: (reciterId: string, surahs: QuranSurah[]) => void;
  pauseDownload: (key: string) => void;
  resumeDownload: (key: string) => void;
  cancelDownload: (key: string) => void;
  retryDownload: (key: string) => void;
  deleteSurahDownload: (reciterId: string, surahNumber: number) => Promise<void>;
  clearReciterDownloads: (reciterId: string) => Promise<void>;
  // Player & Ayah Tracing
  setSurahsCatalog: (surahs: QuranSurah[]) => void;
  currentTrack: { reciterId: string; surahNumber: number; surahName: string; offline: boolean } | null;
  playbackMode: PlaybackMode;
  totalAyahsInTrack: number;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  playerError: string | null;
  currentTime: number;
  duration: number;
  playbackRate: number;
  repeatSurah: boolean;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  tracedAyahNumber: number | null;
  tracingMode: 'exact' | 'estimated' | null;
  playSurah: (
    reciterId: string,
    surahNumber: number,
    surahName: string,
    startAtAyah?: number
  ) => Promise<void>;
  seekToAyah: (surahNumber: number, ayahNumber: number) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  setPlaybackRate: (rate: number) => void;
  setRepeatSurah: (repeat: boolean) => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
  playNextSurah: (surahs: QuranSurah[]) => void;
  playPrevSurah: (surahs: QuranSurah[]) => void;
  closePlayer: () => void;
}

const QuranAudioContext = createContext<QuranAudioContextValue | null>(null);

// Compensate for HTML5 audio output pipeline latency when tracing single-file offline MP3s
const OFFLINE_SYNC_ANTICIPATION_MS = 160;

function buildEstimatedTimestamps(surah: QuranSurah, durationSec: number): AyahTimestamp[] {
  if (!surah || surah.ayahs.length === 0 || !Number.isFinite(durationSec) || durationSec <= 0) {
    return [];
  }
  const totalMs = durationSec * 1000;
  const hasBasmalahLead = surah.number !== 1 && surah.number !== 9 && durationSec > 12;
  const leadMs = hasBasmalahLead ? Math.min(3500, totalMs * 0.1) : 0;
  const recitableMs = Math.max(1000, totalMs - leadMs);

  const weights = surah.ayahs.map((a) => {
    const lettersOnly = a.text.replace(/[\u064B-\u065F\u0670\uFEFF\s]/g, '').length;
    return Math.max(4, lettersOnly) + 6;
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;

  let cursor = 0;
  return surah.ayahs.map((ayah, idx) => {
    const startMs = idx === 0 ? 0 : cursor;
    const span = (weights[idx] / totalWeight) * recitableMs + (idx === 0 ? leadMs : 0);
    const endMs = idx === surah.ayahs.length - 1 ? totalMs : startMs + span;
    cursor = endMs;
    return {
      ayahNumber: ayah.numberInSurah,
      timestampFromMs: Math.round(startMs),
      timestampToMs: Math.round(endMs),
    };
  });
}

function findAyahAtMs(timestamps: AyahTimestamp[], ms: number): number | null {
  if (timestamps.length === 0) return null;
  if (ms < timestamps[0].timestampFromMs) return timestamps[0].ayahNumber;
  let lo = 0;
  let hi = timestamps.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const entry = timestamps[mid];
    if (ms >= entry.timestampFromMs && ms < entry.timestampToMs) {
      return entry.ayahNumber;
    }
    if (ms < entry.timestampFromMs) {
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return timestamps[timestamps.length - 1].ayahNumber;
}

export const QuranAudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [downloadedMap, setDownloadedMap] = useState<Record<string, DownloadedAudioMeta>>({});
  const [downloadTasks, setDownloadTasks] = useState<Record<string, DownloadTask>>({});
  const [surahsCatalog, setSurahsCatalog] = useState<QuranSurah[]>([]);

  const [currentTrack, setCurrentTrack] = useState<{
    reciterId: string;
    surahNumber: number;
    surahName: string;
    offline: boolean;
  } | null>(null);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>(null);
  const [perAyahNumber, setPerAyahNumber] = useState<number | null>(null);
  const [totalAyahsInTrack, setTotalAyahsInTrack] = useState(0);

  const [activeExactTimestamps, setActiveExactTimestamps] = useState<AyahTimestamp[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [repeatSurah, setRepeatSurah] = useState(false);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const controllersRef = useRef<Record<string, AbortController>>({});
  const activeCountRef = useRef(0);
  const tasksRef = useRef<Record<string, DownloadTask>>({});
  const repeatRef = useRef(repeatSurah);
  const sleepModeRef = useRef(sleepTimerMode);
  const playRequestIdRef = useRef(0);
  const playbackRateRef = useRef(playbackRate);
  const surahsRef = useRef<QuranSurah[]>([]);
  const playbackModeRef = useRef<PlaybackMode>(null);
  const perAyahCtxRef = useRef<PerAyahContextState | null>(null);

  useEffect(() => {
    tasksRef.current = downloadTasks;
  }, [downloadTasks]);

  useEffect(() => {
    repeatRef.current = repeatSurah;
  }, [repeatSurah]);

  useEffect(() => {
    sleepModeRef.current = sleepTimerMode;
  }, [sleepTimerMode]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    surahsRef.current = surahsCatalog;
  }, [surahsCatalog]);

  const refreshDownloads = useCallback(async () => {
    try {
      const list = await listDownloadedAudioMeta();
      const map: Record<string, DownloadedAudioMeta> = {};
      for (const item of list) {
        map[item.key] = item;
      }
      setDownloadedMap(map);
    } catch {
      // Ignore IndexedDB error on unsupported environments
    }
  }, []);

  useEffect(() => {
    void refreshDownloads();
  }, [refreshDownloads]);

  const startSingleAyah = useCallback(
    async (
      reciter: ReciterInfo,
      surahNumber: number,
      surahName: string,
      ayahNumber: number,
      totalAyahs: number,
      reqId: number
    ) => {
      const audio = audioRef.current;
      if (!audio || reqId !== playRequestIdRef.current) return;

      const resolvedUrl =
        ayahNumber === 0
          ? getAyahAudioUrl(reciter, 1, 1)
          : getAyahAudioUrl(reciter, surahNumber, ayahNumber);

      // Update traced ayah SYNCHRONOUSLY before starting playback so highlight never lags behind audio
      playbackModeRef.current = 'per_ayah';
      perAyahCtxRef.current = {
        reciter,
        surahNumber,
        surahName,
        ayahNumber,
        totalAyahs,
      };
      setPlaybackMode('per_ayah');
      setPerAyahNumber(ayahNumber);
      setTotalAyahsInTrack(totalAyahs);
      setPlayerError(null);
      setIsLoadingAudio(true);
      setCurrentTime(0);
      setDuration(0);

      audio.src = resolvedUrl;
      audio.playbackRate = playbackRateRef.current;

      // Preload next ayah audio file immediately into browser cache
      const nextAyah = ayahNumber === 0 ? 1 : ayahNumber + 1;
      if (preloadAudioRef.current) {
        if (totalAyahs === 0 || nextAyah <= totalAyahs) {
          preloadAudioRef.current.src = getAyahAudioUrl(reciter, surahNumber, nextAyah);
          preloadAudioRef.current.load();
        } else {
          preloadAudioRef.current.removeAttribute('src');
        }
      }

      try {
        await audio.play();
        if (reqId !== playRequestIdRef.current) {
          audio.pause();
          return;
        }
        setIsLoadingAudio(false);
      } catch {
        if (reqId !== playRequestIdRef.current) return;
        setIsLoadingAudio(false);
        setIsPlaying(false);
        setPlayerError('Could not load ayah audio stream. Check internet connection.');
      }
    },
    []
  );

  // Initialize HTMLAudioElement + Preloader
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const preload = new Audio();
    preload.preload = 'auto';
    preloadAudioRef.current = preload;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const onCanPlay = () => setIsLoadingAudio(false);
    const onPlay = () => {
      setIsPlaying(true);
      setIsLoadingAudio(false);
    };
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (playbackModeRef.current === 'per_ayah' && perAyahCtxRef.current) {
        const ctx = perAyahCtxRef.current;
        const reqId = playRequestIdRef.current;
        const nextAyah = ctx.ayahNumber === 0 ? 1 : ctx.ayahNumber + 1;
        const hasMore = ctx.totalAyahs === 0 || nextAyah <= ctx.totalAyahs;

        if (hasMore) {
          void startSingleAyah(
            ctx.reciter,
            ctx.surahNumber,
            ctx.surahName,
            nextAyah,
            ctx.totalAyahs,
            reqId
          );
          return;
        }

        if (sleepModeRef.current === 'end_of_surah') {
          setIsPlaying(false);
          setSleepTimerMode('off');
          setSleepRemainingSec(null);
          return;
        }

        if (repeatRef.current) {
          const restartAyah = ctx.surahNumber !== 1 && ctx.surahNumber !== 9 ? 0 : 1;
          void startSingleAyah(
            ctx.reciter,
            ctx.surahNumber,
            ctx.surahName,
            restartAyah,
            ctx.totalAyahs,
            reqId
          );
        } else {
          setIsPlaying(false);
        }
        return;
      }

      if (sleepModeRef.current === 'end_of_surah') {
        setIsPlaying(false);
        setSleepTimerMode('off');
        setSleepRemainingSec(null);
        return;
      }
      if (repeatRef.current) {
        audio.currentTime = 0;
        void audio.play();
      } else {
        setIsPlaying(false);
      }
    };
    const onError = () => {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setPlayerError('Could not load audio stream. Download for offline playback or check connection.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      preload.removeAttribute('src');
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, [startSingleAyah]);

  // 60fps requestAnimationFrame polling while playing offline surah MP3s for tightest possible tracking
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        setCurrentTime(audio.currentTime || 0);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Sleep Timer countdown
  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setSleepTimerMode('off');
      setSleepRemainingSec(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setSleepRemainingSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [sleepRemainingSec]);

  const setSleepTimer = useCallback((mode: SleepTimerMode) => {
    setSleepTimerMode(mode);
    if (mode === 'off' || mode === 'end_of_surah') {
      setSleepRemainingSec(null);
    } else {
      setSleepRemainingSec(Number(mode) * 60);
    }
  }, []);

  // Compute effective Ayah timestamps + currently traced Ayah
  const { effectiveTimestamps, tracingMode } = useMemo<{
    effectiveTimestamps: AyahTimestamp[];
    tracingMode: 'exact' | 'estimated' | null;
  }>(() => {
    if (!currentTrack) {
      return { effectiveTimestamps: [], tracingMode: null };
    }
    if (playbackMode === 'per_ayah') {
      return { effectiveTimestamps: [], tracingMode: 'exact' };
    }
    if (activeExactTimestamps.length > 0) {
      const lastTsEndSec = activeExactTimestamps[activeExactTimestamps.length - 1].timestampToMs / 1000;
      const matchesDuration = duration <= 0 || Math.abs(duration - lastTsEndSec) <= 35;
      if (matchesDuration) {
        return { effectiveTimestamps: activeExactTimestamps, tracingMode: 'exact' };
      }
    }
    const surah = surahsCatalog.find((s) => s.number === currentTrack.surahNumber);
    if (surah && duration > 0) {
      return {
        effectiveTimestamps: buildEstimatedTimestamps(surah, duration),
        tracingMode: 'estimated',
      };
    }
    return { effectiveTimestamps: [], tracingMode: null };
  }, [currentTrack, playbackMode, activeExactTimestamps, duration, surahsCatalog]);

  const tracedAyahNumber = useMemo(() => {
    if (!currentTrack) return null;
    if (playbackMode === 'per_ayah') {
      return perAyahNumber;
    }
    if (effectiveTimestamps.length === 0) return null;
    return findAyahAtMs(
      effectiveTimestamps,
      currentTime * 1000 + OFFLINE_SYNC_ANTICIPATION_MS
    );
  }, [currentTrack, playbackMode, perAyahNumber, effectiveTimestamps, currentTime]);

  // Download Runner (downloads MP3 + caches exact timestamps offline)
  const processNextInQueue = useCallback(() => {
    if (activeCountRef.current >= 2) return;
    const queued = Object.values(tasksRef.current).find((t) => t.status === 'queued');
    if (!queued) return;

    const reciter: ReciterInfo | undefined = RECITERS.find((r) => r.id === queued.reciterId);
    if (!reciter) return;

    activeCountRef.current += 1;
    const controller = new AbortController();
    controllersRef.current[queued.key] = controller;

    setDownloadTasks((prev) => ({
      ...prev,
      [queued.key]: { ...prev[queued.key], status: 'downloading', error: undefined },
    }));

    void (async () => {
      try {
        const metaInfo = await fetchSurahAudioMetaAndTimestamps(
          reciter,
          queued.surahNumber,
          controller.signal
        );
        if (metaInfo.timestamps.length > 0) {
          await saveSurahTimestamps(queued.reciterId, queued.surahNumber, metaInfo.timestamps);
        }

        const url = metaInfo.audioUrl || getSurahAudioUrl(reciter, queued.surahNumber);
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} while downloading audio`);
        }

        const totalBytes = Number(res.headers.get('content-length') || '0');
        const reader = res.body?.getReader();
        if (!reader) {
          const buf = await res.arrayBuffer();
          const sha = await computeSha256Hex(buf);
          const blob = new Blob([buf], { type: 'audio/mpeg' });
          const meta = await saveDownloadedSurahAudio(queued.reciterId, queued.surahNumber, blob, sha);
          setDownloadedMap((prev) => ({ ...prev, [meta.key]: meta }));
          setDownloadTasks((prev) => ({
            ...prev,
            [queued.key]: {
              ...prev[queued.key],
              status: 'completed',
              progress: 100,
              receivedBytes: buf.byteLength,
              totalBytes: buf.byteLength,
            },
          }));
          return;
        }

        const chunks: Uint8Array[] = [];
        let received = 0;
        let lastUiUpdate = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const now = Date.now();
            if (now - lastUiUpdate > 120) {
              lastUiUpdate = now;
              const progress = totalBytes > 0 ? Math.min(99, Math.round((received / totalBytes) * 100)) : 0;
              setDownloadTasks((prev) => {
                const cur = prev[queued.key];
                if (!cur || cur.status !== 'downloading') return prev;
                return {
                  ...prev,
                  [queued.key]: { ...cur, receivedBytes: received, totalBytes, progress },
                };
              });
            }
          }
        }

        const merged = new Uint8Array(received);
        let offset = 0;
        for (const c of chunks) {
          merged.set(c, offset);
          offset += c.byteLength;
        }

        if (merged.byteLength < 1024) {
          throw new Error('Downloaded file failed integrity check (too small)');
        }
        if (totalBytes > 0 && merged.byteLength !== totalBytes) {
          throw new Error('Downloaded byte count mismatch');
        }

        const sha256 = await computeSha256Hex(merged.buffer);
        const blob = new Blob([merged.buffer], { type: 'audio/mpeg' });
        const meta = await saveDownloadedSurahAudio(queued.reciterId, queued.surahNumber, blob, sha256);

        setDownloadedMap((prev) => ({ ...prev, [meta.key]: meta }));
        setDownloadTasks((prev) => ({
          ...prev,
          [queued.key]: {
            ...prev[queued.key],
            status: 'completed',
            progress: 100,
            receivedBytes: merged.byteLength,
            totalBytes: merged.byteLength,
          },
        }));
      } catch (err) {
        const isAbort = (err as Error)?.name === 'AbortError';
        setDownloadTasks((prev) => {
          const cur = prev[queued.key];
          if (!cur) return prev;
          if (isAbort && cur.status === 'paused') return prev;
          return {
            ...prev,
            [queued.key]: {
              ...cur,
              status: isAbort ? 'paused' : 'failed',
              error: isAbort ? undefined : (err as Error).message || 'Download failed',
            },
          };
        });
      } finally {
        delete controllersRef.current[queued.key];
        activeCountRef.current = Math.max(0, activeCountRef.current - 1);
        setTimeout(() => processNextInQueue(), 50);
      }
    })();
  }, []);

  useEffect(() => {
    const hasQueued = Object.values(downloadTasks).some((t) => t.status === 'queued');
    if (hasQueued) {
      processNextInQueue();
    }
  }, [downloadTasks, processNextInQueue]);

  const queueSurahDownload = useCallback(
    (reciterId: string, surahNumber: number, surahName = `Surah ${surahNumber}`) => {
      const key = `${reciterId}:${surahNumber}`;
      if (downloadedMap[key]) return;
      setDownloadTasks((prev) => {
        const existing = prev[key];
        if (existing && (existing.status === 'downloading' || existing.status === 'queued')) {
          return prev;
        }
        return {
          ...prev,
          [key]: {
            key,
            reciterId,
            surahNumber,
            surahName,
            status: 'queued',
            progress: 0,
            receivedBytes: 0,
            totalBytes: 0,
          },
        };
      });
    },
    [downloadedMap]
  );

  const queueFullQuranDownload = useCallback(
    (reciterId: string, surahs: QuranSurah[]) => {
      setDownloadTasks((prev) => {
        const next = { ...prev };
        for (const s of surahs) {
          const key = `${reciterId}:${s.number}`;
          if (downloadedMap[key]) continue;
          const existing = next[key];
          if (existing && (existing.status === 'downloading' || existing.status === 'queued')) continue;
          next[key] = {
            key,
            reciterId,
            surahNumber: s.number,
            surahName: s.englishName,
            status: 'queued',
            progress: 0,
            receivedBytes: 0,
            totalBytes: 0,
          };
        }
        return next;
      });
    },
    [downloadedMap]
  );

  const pauseDownload = useCallback((key: string) => {
    setDownloadTasks((prev) => {
      const cur = prev[key];
      if (!cur) return prev;
      return { ...prev, [key]: { ...cur, status: 'paused' } };
    });
    controllersRef.current[key]?.abort();
  }, []);

  const resumeDownload = useCallback((key: string) => {
    setDownloadTasks((prev) => {
      const cur = prev[key];
      if (!cur) return prev;
      return { ...prev, [key]: { ...cur, status: 'queued', error: undefined } };
    });
  }, []);

  const retryDownload = resumeDownload;

  const cancelDownload = useCallback((key: string) => {
    controllersRef.current[key]?.abort();
    setDownloadTasks((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const deleteSurahDownload = useCallback(async (reciterId: string, surahNumber: number) => {
    await deleteDownloadedSurahAudio(reciterId, surahNumber);
    const key = `${reciterId}:${surahNumber}`;
    setDownloadedMap((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setDownloadTasks((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const clearReciterDownloads = useCallback(async (reciterId: string) => {
    Object.values(tasksRef.current)
      .filter((t) => t.reciterId === reciterId)
      .forEach((t) => controllersRef.current[t.key]?.abort());

    await deleteReciterDownloads(reciterId);
    setDownloadedMap((prev) => {
      const next: Record<string, DownloadedAudioMeta> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v.reciterId !== reciterId) next[k] = v;
      }
      return next;
    });
    setDownloadTasks((prev) => {
      const next: Record<string, DownloadTask> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v.reciterId !== reciterId) next[k] = v;
      }
      return next;
    });
  }, []);

  const updateMediaSession = useCallback((surahName: string, reciter: ReciterInfo, audio: HTMLAudioElement) => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Surah ${surahName}`,
        artist: reciter.name,
        album: "Al-Qur'an Al-Kareem (Hafs 'an Asim)",
        artwork: [
          {
            src: `${import.meta.env.BASE_URL}pwa-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => void audio.play());
      navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    }
  }, []);

  const playSurah = useCallback(
    async (
      reciterId: string,
      surahNumber: number,
      surahName: string,
      startAtAyah?: number
    ) => {
      const audio = audioRef.current;
      const reciter = RECITERS.find((r) => r.id === reciterId);
      if (!audio || !reciter) return;

      const reqId = ++playRequestIdRef.current;
      const surahObj = surahsRef.current.find((s) => s.number === surahNumber);
      const totalAyahs = surahObj?.ayahs.length ?? 0;

      setPlayerError(null);
      setIsLoadingAudio(true);
      setActiveExactTimestamps([]);
      setCurrentTime(0);
      setDuration(0);

      try {
        audio.pause();
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }

        const offlineBlob = await getDownloadedSurahAudioBlob(reciterId, surahNumber);
        if (reqId !== playRequestIdRef.current) return;

        // OFFLINE DOWNLOADED SURAH MP3: single-file mode with 60fps onset-compensated timestamps
        if (offlineBlob) {
          let timestamps = (await getSurahTimestamps(reciterId, surahNumber)) || [];
          if (reqId !== playRequestIdRef.current) return;

          if (timestamps.length === 0 && reciter.quranComId && navigator.onLine) {
            const fetched = await fetchSurahAudioMetaAndTimestamps(reciter, surahNumber);
            if (reqId !== playRequestIdRef.current) return;
            if (fetched.timestamps.length > 0) {
              timestamps = fetched.timestamps;
              void saveSurahTimestamps(reciterId, surahNumber, timestamps);
            }
          }

          playbackModeRef.current = 'surah_file';
          perAyahCtxRef.current = null;
          setPlaybackMode('surah_file');
          setPerAyahNumber(null);
          setTotalAyahsInTrack(totalAyahs);

          const srcUrl = URL.createObjectURL(offlineBlob);
          objectUrlRef.current = srcUrl;
          setActiveExactTimestamps(timestamps);
          setCurrentTrack({ reciterId, surahNumber, surahName, offline: true });
          audio.src = srcUrl;
          audio.playbackRate = playbackRateRef.current;

          const seekTargetIfRequested = () => {
            if (!startAtAyah || startAtAyah <= 1) return;
            const exactEntry = timestamps.find((t) => t.ayahNumber === startAtAyah);
            if (exactEntry) {
              audio.currentTime = exactEntry.timestampFromMs / 1000;
              setCurrentTime(audio.currentTime);
              return;
            }
            if (surahObj && Number.isFinite(audio.duration) && audio.duration > 0) {
              const est = buildEstimatedTimestamps(surahObj, audio.duration);
              const found = est.find((t) => t.ayahNumber === startAtAyah);
              if (found) {
                audio.currentTime = found.timestampFromMs / 1000;
                setCurrentTime(audio.currentTime);
              }
            }
          };

          await audio.play();
          if (reqId !== playRequestIdRef.current) {
            audio.pause();
            return;
          }
          seekTargetIfRequested();
          if (startAtAyah && startAtAyah > 1 && (!Number.isFinite(audio.duration) || audio.duration <= 0)) {
            audio.addEventListener('loadedmetadata', seekTargetIfRequested, { once: true });
          }

          setIsLoadingAudio(false);
          updateMediaSession(surahName, reciter, audio);
          return;
        }

        // ONLINE STREAMING: Zero-lag Preloaded Per-Ayah Precision Mode (all 12 reciters)
        if (!navigator.onLine) {
          setIsLoadingAudio(false);
          setPlayerError('Offline mode: Please download this Surah first when online.');
          return;
        }

        const initialAyah =
          startAtAyah !== undefined
            ? Math.max(0, startAtAyah)
            : surahNumber !== 1 && surahNumber !== 9
            ? 0
            : 1;

        setCurrentTrack({ reciterId, surahNumber, surahName, offline: false });
        updateMediaSession(surahName, reciter, audio);

        await startSingleAyah(reciter, surahNumber, surahName, initialAyah, totalAyahs, reqId);
      } catch {
        if (reqId !== playRequestIdRef.current) return;
        setIsLoadingAudio(false);
        setPlayerError('Unable to start playback. Check download or network status.');
      }
    },
    [startSingleAyah, updateMediaSession]
  );

  const seekToAyah = useCallback(
    (surahNumber: number, ayahNumber: number) => {
      const audio = audioRef.current;
      if (!audio || !currentTrack || currentTrack.surahNumber !== surahNumber) return;

      if (playbackModeRef.current === 'per_ayah' && perAyahCtxRef.current) {
        const ctx = perAyahCtxRef.current;
        const reqId = ++playRequestIdRef.current;
        void startSingleAyah(
          ctx.reciter,
          ctx.surahNumber,
          ctx.surahName,
          ayahNumber,
          ctx.totalAyahs,
          reqId
        );
        return;
      }

      const entry = effectiveTimestamps.find((t) => t.ayahNumber === ayahNumber);
      if (!entry) return;
      const targetSec = entry.timestampFromMs / 1000;
      audio.currentTime = Math.max(0, targetSec);
      setCurrentTime(audio.currentTime);
      if (audio.paused) {
        void audio.play();
      }
    },
    [currentTrack, effectiveTimestamps, startSingleAyah]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || seconds));
    setCurrentTime(audio.currentTime);
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const playNextSurah = useCallback(
    (surahs: QuranSurah[]) => {
      if (!currentTrack) return;
      const nextNum = currentTrack.surahNumber < 114 ? currentTrack.surahNumber + 1 : 1;
      const found = surahs.find((s) => s.number === nextNum);
      if (found) {
        void playSurah(currentTrack.reciterId, found.number, found.englishName);
      }
    },
    [currentTrack, playSurah]
  );

  const playPrevSurah = useCallback(
    (surahs: QuranSurah[]) => {
      if (!currentTrack) return;
      const prevNum = currentTrack.surahNumber > 1 ? currentTrack.surahNumber - 1 : 114;
      const found = surahs.find((s) => s.number === prevNum);
      if (found) {
        void playSurah(currentTrack.reciterId, found.number, found.englishName);
      }
    },
    [currentTrack, playSurah]
  );

  const closePlayer = useCallback(() => {
    playRequestIdRef.current++;
    playbackModeRef.current = null;
    perAyahCtxRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    if (preloadAudioRef.current) {
      preloadAudioRef.current.removeAttribute('src');
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setCurrentTrack(null);
    setPlaybackMode(null);
    setPerAyahNumber(null);
    setTotalAyahsInTrack(0);
    setActiveExactTimestamps([]);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setSleepTimerMode('off');
    setSleepRemainingSec(null);
  }, []);

  return (
    <QuranAudioContext.Provider
      value={{
        downloadedMap,
        refreshDownloads,
        downloadTasks,
        queueSurahDownload,
        queueFullQuranDownload,
        pauseDownload,
        resumeDownload,
        cancelDownload,
        retryDownload,
        deleteSurahDownload,
        clearReciterDownloads,
        setSurahsCatalog,
        currentTrack,
        playbackMode,
        totalAyahsInTrack,
        isPlaying,
        isLoadingAudio,
        playerError,
        currentTime,
        duration,
        playbackRate,
        repeatSurah,
        sleepTimerMode,
        sleepRemainingSec,
        tracedAyahNumber,
        tracingMode,
        playSurah,
        seekToAyah,
        togglePlayPause,
        seekTo,
        setPlaybackRate,
        setRepeatSurah,
        setSleepTimer,
        playNextSurah,
        playPrevSurah,
        closePlayer,
      }}
    >
      {children}
    </QuranAudioContext.Provider>
  );
};

export function useQuranAudio(): QuranAudioContextValue {
  const ctx = useContext(QuranAudioContext);
  if (!ctx) {
    throw new Error('useQuranAudio must be used inside QuranAudioProvider');
  }
  return ctx;
}
