import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { RECITERS, getSurahAudioUrl } from '../data/recitersData';
import type { DownloadedAudioMeta, QuranSurah, ReciterInfo } from '../types';
import {
  computeSha256Hex,
  deleteDownloadedSurahAudio,
  deleteReciterDownloads,
  getDownloadedSurahAudioBlob,
  listDownloadedAudioMeta,
  saveDownloadedSurahAudio,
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
  // Player
  currentTrack: { reciterId: string; surahNumber: number; surahName: string; offline: boolean } | null;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  playerError: string | null;
  currentTime: number;
  duration: number;
  playbackRate: number;
  repeatSurah: boolean;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  playSurah: (reciterId: string, surahNumber: number, surahName: string) => Promise<void>;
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

export const QuranAudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [downloadedMap, setDownloadedMap] = useState<Record<string, DownloadedAudioMeta>>({});
  const [downloadTasks, setDownloadTasks] = useState<Record<string, DownloadTask>>({});

  const [currentTrack, setCurrentTrack] = useState<{
    reciterId: string;
    surahNumber: number;
    surahName: string;
    offline: boolean;
  } | null>(null);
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
  const objectUrlRef = useRef<string | null>(null);
  const controllersRef = useRef<Record<string, AbortController>>({});
  const activeCountRef = useRef(0);
  const tasksRef = useRef<Record<string, DownloadTask>>({});
  const repeatRef = useRef(repeatSurah);
  const sleepModeRef = useRef(sleepTimerMode);

  useEffect(() => {
    tasksRef.current = downloadTasks;
  }, [downloadTasks]);

  useEffect(() => {
    repeatRef.current = repeatSurah;
  }, [repeatSurah]);

  useEffect(() => {
    sleepModeRef.current = sleepTimerMode;
  }, [sleepTimerMode]);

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

  // Initialize HTMLAudioElement
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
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
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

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

  // Download Runner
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
        const url = getSurahAudioUrl(reciter, queued.surahNumber);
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
          if (isAbort && cur.status === 'cancelled' as never) return prev;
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

  const deleteSurahDownload = useCallback(
    async (reciterId: string, surahNumber: number) => {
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
    },
    []
  );

  const clearReciterDownloads = useCallback(
    async (reciterId: string) => {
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
    },
    []
  );

  const playSurah = useCallback(async (reciterId: string, surahNumber: number, surahName: string) => {
    const audio = audioRef.current;
    const reciter = RECITERS.find((r) => r.id === reciterId);
    if (!audio || !reciter) return;

    setPlayerError(null);
    setIsLoadingAudio(true);

    try {
      audio.pause();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      const offlineBlob = await getDownloadedSurahAudioBlob(reciterId, surahNumber);
      let srcUrl: string;
      let isOfflineSource = false;

      if (offlineBlob) {
        srcUrl = URL.createObjectURL(offlineBlob);
        objectUrlRef.current = srcUrl;
        isOfflineSource = true;
      } else {
        if (!navigator.onLine) {
          setIsLoadingAudio(false);
          setPlayerError('Offline mode: Please download this Surah first when online.');
          return;
        }
        srcUrl = getSurahAudioUrl(reciter, surahNumber);
      }

      setCurrentTrack({ reciterId, surahNumber, surahName, offline: isOfflineSource });
      audio.src = srcUrl;
      audio.playbackRate = playbackRate;
      await audio.play();
      setIsLoadingAudio(false);

      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Surah ${surahName}`,
          artist: reciter.name,
          album: "Al-Qur'an Al-Kareem (Hafs 'an Asim)",
          artwork: [{ src: `${import.meta.env.BASE_URL}pwa-512x512.png`, sizes: '512x512', type: 'image/png' }],
        });
        navigator.mediaSession.setActionHandler('play', () => void audio.play());
        navigator.mediaSession.setActionHandler('pause', () => audio.pause());
      }
    } catch {
      setIsLoadingAudio(false);
      setPlayerError('Unable to start playback. Check download or network status.');
    }
  }, [playbackRate]);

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
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setCurrentTrack(null);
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
        currentTrack,
        isPlaying,
        isLoadingAudio,
        playerError,
        currentTime,
        duration,
        playbackRate,
        repeatSurah,
        sleepTimerMode,
        sleepRemainingSec,
        playSurah,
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
