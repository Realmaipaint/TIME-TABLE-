import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { RECITERS } from '../data/recitersData';
import { type SleepTimerMode, useQuranAudio } from '../context/QuranAudioContext';
import type { QuranSurah } from '../types';
import { formatAudioSeconds } from '../utils/timeUtils';

interface QuranAudioPlayerBarProps {
  surahs: QuranSurah[];
}

export const QuranAudioPlayerBar: React.FC<QuranAudioPlayerBarProps> = ({ surahs }) => {
  const [expanded, setExpanded] = useState(false);

  const {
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
    seekToAyah,
    togglePlayPause,
    seekTo,
    setPlaybackRate,
    setRepeatSurah,
    setSleepTimer,
    playNextSurah,
    playPrevSurah,
    closePlayer,
  } = useQuranAudio();

  if (!currentTrack) return null;

  const reciter = RECITERS.find((r) => r.id === currentTrack.reciterId);
  const resolvedTotalAyahs =
    totalAyahsInTrack > 0
      ? totalAyahsInTrack
      : surahs.find((s) => s.number === currentTrack.surahNumber)?.ayahs.length ?? 0;

  const activeAyahLabel =
    tracedAyahNumber === 0
      ? 'Basmalah'
      : tracedAyahNumber !== null
      ? `Ayah ${tracedAyahNumber}`
      : '';

  return (
    <div className="fixed bottom-16 md:bottom-0 left-0 right-0 md:left-64 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#121C16]/95 backdrop-blur-md overflow-x-hidden">
      {expanded && (
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-3 max-h-[55vh] overflow-y-auto">
          {playerError && (
            <p className="text-xs text-red-600 dark:text-red-400">{playerError}</p>
          )}

          {playbackMode === 'per_ayah' && resolvedTotalAyahs > 0 ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 font-mono-num">
                <span>
                  {tracedAyahNumber === 0
                    ? 'Opening Basmalah'
                    : `Ayah ${tracedAyahNumber ?? 1} of ${resolvedTotalAyahs}`}
                </span>
                <span>
                  {formatAudioSeconds(currentTime)} / {formatAudioSeconds(duration)}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono-num text-slate-500 w-7">1</span>
                <input
                  type="range"
                  min={1}
                  max={resolvedTotalAyahs}
                  value={Math.max(1, tracedAyahNumber ?? 1)}
                  onChange={(e) => seekToAyah(currentTrack.surahNumber, Number(e.target.value))}
                  aria-label="Jump to Ayah"
                  className="flex-1 accent-[#15964F] cursor-pointer"
                />
                <span className="text-xs font-mono-num text-slate-500 w-9 text-right">
                  {resolvedTotalAyahs}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono-num text-slate-500 w-12">
                {formatAudioSeconds(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Audio seek bar"
                className="flex-1 accent-[#15964F] cursor-pointer"
              />
              <span className="text-xs font-mono-num text-slate-500 w-12 text-right">
                {formatAudioSeconds(duration)}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setRepeatSurah(!repeatSurah)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border ${
                  repeatSurah
                    ? 'border-[#15964F] bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                Repeat Surah
              </button>

              <div className="flex items-center gap-1">
                {[0.75, 1, 1.25, 1.5].map((rate) => (
                  <button
                    key={rate}
                    onClick={() => setPlaybackRate(rate)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-mono-num ${
                      playbackRate === rate
                        ? 'bg-[#15964F] text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sleepTimerMode}
                onChange={(e) => setSleepTimer(e.target.value as SleepTimerMode)}
                aria-label="Sleep timer"
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C16] text-xs"
              >
                <option value="off">Sleep Timer: Off</option>
                <option value="15">15 minutes</option>
                <option value="30">30 minutes</option>
                <option value="60">60 minutes</option>
                <option value="end_of_surah">End of Surah</option>
              </select>
              {sleepRemainingSec !== null && (
                <span className="text-xs font-mono-num text-[#15964F]">
                  {formatAudioSeconds(sleepRemainingSec)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact Player Row */}
      <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <button
          onClick={() => setExpanded((e) => !e)}
          className="min-w-0 flex-1 text-left flex items-center gap-2.5"
        >
          <span className="p-1.5 rounded-lg bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A] shrink-0">
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {currentTrack.surahNumber}. {currentTrack.surahName}
              {activeAyahLabel ? ` · ${activeAyahLabel}` : ''}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {reciter?.name} · {currentTrack.offline ? 'Offline Storage' : 'Ayah-Synced Stream'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => playPrevSurah(surahs)}
            aria-label="Previous Surah"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#15964F] text-white hover:bg-[#0E6F3A]"
          >
            {isLoadingAudio ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => playNextSurah(surahs)}
            aria-label="Next Surah"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            onClick={closePlayer}
            aria-label="Close audio player"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
