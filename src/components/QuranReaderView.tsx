import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Headphones,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { RECITERS } from '../data/recitersData';
import { useQuranAudio } from '../context/QuranAudioContext';
import type { LastReadPosition, QuranAyah, QuranBookmark, QuranDataset, QuranSurah } from '../types';

interface QuranReaderViewProps {
  quranData: QuranDataset | null;
  isLoadingQuran: boolean;
  quranError: string | null;
  bookmarks: QuranBookmark[];
  lastRead: LastReadPosition;
  fontSize: number;
  defaultReciterId: string;
  onUpdateFontSize: (size: number) => void;
  onToggleBookmark: (surah: QuranSurah, ayahNumberInSurah: number, text: string) => void;
  onUpdateLastRead: (surahNumber: number, ayahNumber: number, page: number) => void;
  onOpenReciters: () => void;
}

type IndexTab = 'surahs' | 'juz' | 'pages' | 'bookmarks' | 'search';

function stripOpeningBasmalah(surahNumber: number, ayah: QuranAyah): string {
  const clean = ayah.text.replace(/^\uFEFF/, '');
  if (surahNumber === 1 || surahNumber === 9 || ayah.numberInSurah !== 1) {
    return clean;
  }
  return clean.replace(
    /^ب[\u064B-\u065F]*س[\u064B-\u065F]*م[\u064B-\u065F]*\s+ٱللَّهِ\s+ٱلرَّحْمَٰنِ\s+ٱلرَّحِيمِ\s+/,
    ''
  );
}

export const QuranReaderView: React.FC<QuranReaderViewProps> = ({
  quranData,
  isLoadingQuran,
  quranError,
  bookmarks,
  lastRead,
  fontSize,
  defaultReciterId,
  onUpdateFontSize,
  onToggleBookmark,
  onUpdateLastRead,
  onOpenReciters,
}) => {
  const [selectedSurahNum, setSelectedSurahNum] = useState<number | null>(null);
  const [selectedAyah, setSelectedAyah] = useState<QuranAyah | null>(null);
  const [indexTab, setIndexTab] = useState<IndexTab>('surahs');
  const [surahFilter, setSurahFilter] = useState('');
  const [verseSearchQuery, setVerseSearchQuery] = useState('');
  const [jumpPage, setJumpPage] = useState('1');
  const [highlightAyah, setHighlightAyah] = useState<number | null>(null);
  const [autoFollowTrace, setAutoFollowTrace] = useState(true);
  const lastAutoScrolledKeyRef = useRef<string | null>(null);

  const {
    downloadedMap,
    downloadTasks,
    queueSurahDownload,
    playSurah,
    seekToAyah,
    currentTrack,
    isPlaying,
    togglePlayPause,
    tracedAyahNumber,
    tracingMode,
  } = useQuranAudio();

  const activeReciter = RECITERS.find((r) => r.id === defaultReciterId) || RECITERS[0];
  const surahs = quranData?.surahs ?? [];

  const filteredSurahs = useMemo(() => {
    const q = surahFilter.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        String(s.number) === q
    );
  }, [surahs, surahFilter]);

  const juzIndex = useMemo(() => {
    const map = new Map<
      number,
      { juz: number; startSurah: number; startSurahName: string; startAyah: number; startPage: number }
    >();
    for (const s of surahs) {
      for (const a of s.ayahs) {
        if (!map.has(a.juz)) {
          map.set(a.juz, {
            juz: a.juz,
            startSurah: s.number,
            startSurahName: s.englishName,
            startAyah: a.numberInSurah,
            startPage: a.page,
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.juz - b.juz);
  }, [surahs]);

  const searchResults = useMemo(() => {
    const q = verseSearchQuery.trim();
    if (q.length < 2) return [];
    const results: {
      surahNumber: number;
      surahName: string;
      arabicName: string;
      ayahNumber: number;
      page: number;
      text: string;
    }[] = [];
    for (const s of surahs) {
      for (const a of s.ayahs) {
        const plain = a.text.replace(/[\u064B-\u065F\u0670]/g, '');
        const queryPlain = q.replace(/[\u064B-\u065F\u0670]/g, '');
        if (a.text.includes(q) || plain.includes(queryPlain)) {
          results.push({
            surahNumber: s.number,
            surahName: s.englishName,
            arabicName: s.name,
            ayahNumber: a.numberInSurah,
            page: a.page,
            text: a.text,
          });
          if (results.length >= 60) return results;
        }
      }
    }
    return results;
  }, [surahs, verseSearchQuery]);

  const activeSurah = useMemo(
    () => (selectedSurahNum ? surahs.find((s) => s.number === selectedSurahNum) ?? null : null),
    [surahs, selectedSurahNum]
  );

  // Determine whether audio tracing applies to the currently displayed Surah
  const activeTracingAyah = useMemo(() => {
    if (!activeSurah || !currentTrack) return null;
    if (currentTrack.surahNumber !== activeSurah.number) return null;
    return tracedAyahNumber;
  }, [activeSurah, currentTrack, tracedAyahNumber]);

  const activeTracingAyahMeta = useMemo(() => {
    if (!activeSurah || activeTracingAyah === null) return null;
    return activeSurah.ayahs.find((a) => a.numberInSurah === activeTracingAyah) ?? null;
  }, [activeSurah, activeTracingAyah]);

  // Smoothly auto-scroll to keep the currently recited Ayah centered when autoFollowTrace is active
  useEffect(() => {
    if (!autoFollowTrace || !activeSurah || activeTracingAyah === null) return;
    const key = `${activeSurah.number}:${activeTracingAyah}`;
    if (lastAutoScrolledKeyRef.current === key) return;
    lastAutoScrolledKeyRef.current = key;
    const el = document.getElementById(`ayah-${activeSurah.number}-${activeTracingAyah}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [autoFollowTrace, activeSurah, activeTracingAyah]);

  const openSurahAt = (surahNumber: number, ayahNumber = 1, page = 1) => {
    setSelectedSurahNum(surahNumber);
    setSelectedAyah(null);
    setHighlightAyah(ayahNumber > 1 ? ayahNumber : null);
    lastAutoScrolledKeyRef.current = null;
    onUpdateLastRead(surahNumber, ayahNumber, page);
    setTimeout(() => {
      if (ayahNumber > 1) {
        const el = document.getElementById(`ayah-${surahNumber}-${ayahNumber}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 80);
  };

  const handleJumpToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(604, pageNum));
    for (const s of surahs) {
      const found = s.ayahs.find((a) => a.page >= clamped);
      if (found) {
        openSurahAt(s.number, found.numberInSurah, found.page);
        return;
      }
    }
  };

  const handleListenFromAyah = (surah: QuranSurah, ayahNumber: number) => {
    if (currentTrack?.surahNumber === surah.number && currentTrack?.reciterId === activeReciter.id) {
      seekToAyah(surah.number, ayahNumber);
    } else {
      void playSurah(activeReciter.id, surah.number, surah.englishName, ayahNumber);
    }
  };

  if (isLoadingQuran) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-20 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (quranError || !quranData) {
    return (
      <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-6">
        <h2 className="text-lg font-semibold text-red-900 dark:text-red-200">
          Unable to Load Bundled Qur’an Text
        </h2>
        <p className="mt-1 text-sm text-red-700 dark:text-red-300">
          {quranError || 'Bundled Qur’an dataset not found.'}
        </p>
      </div>
    );
  }

  // SURAH CONTINUOUS MUSHAF READING VIEW
  if (activeSurah) {
    const audioKey = `${activeReciter.id}:${activeSurah.number}`;
    const isDownloaded = !!downloadedMap[audioKey];
    const dlTask = downloadTasks[audioKey];
    const isThisSurahTrack =
      currentTrack?.surahNumber === activeSurah.number &&
      currentTrack?.reciterId === activeReciter.id;
    const isThisSurahPlaying = isThisSurahTrack && isPlaying;

    const selectedIsBookmarked = selectedAyah
      ? bookmarks.some(
          (b) => b.surahNumber === activeSurah.number && b.ayahNumber === selectedAyah.numberInSurah
        )
      : false;
    const selectedIsLastRead = selectedAyah
      ? lastRead.surahNumber === activeSurah.number &&
        lastRead.ayahNumber === selectedAyah.numberInSurah
      : false;

    const startPage = activeSurah.ayahs[0]?.page || 1;
    const endPage = activeSurah.ayahs[activeSurah.ayahs.length - 1]?.page || startPage;
    const pageRangeLabel =
      startPage === endPage ? `Page ${startPage}` : `Pages ${startPage}–${endPage}`;

    return (
      <div className="space-y-5">
        {/* Reader Controls Header */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                setSelectedSurahNum(null);
                setSelectedAyah(null);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              All 114 Surahs
            </button>

            <div className="text-center w-full sm:w-auto sm:flex-1 min-w-0 order-last sm:order-none">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate max-w-full">
                  {activeSurah.number}. {activeSurah.englishName}
                </h2>
                <span className="font-arabic text-2xl font-bold text-[#15964F] dark:text-[#22C56A]">
                  {activeSurah.name}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {activeSurah.englishNameTranslation} · {activeSurah.revelationType} ·{' '}
                {activeSurah.ayahs.length} Verses · Juz {activeTracingAyahMeta?.juz ?? activeSurah.ayahs[0]?.juz} ·{' '}
                {activeTracingAyahMeta ? `Page ${activeTracingAyahMeta.page}` : pageRangeLabel}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => activeSurah.number > 1 && openSurahAt(activeSurah.number - 1)}
                disabled={activeSurah.number <= 1}
                aria-label="Previous Surah"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => activeSurah.number < 114 && openSurahAt(activeSurah.number + 1)}
                disabled={activeSurah.number >= 114}
                aria-label="Next Surah"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Audio + Live Tracing Controls + Font Size Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  if (isThisSurahTrack) {
                    togglePlayPause();
                  } else {
                    void playSurah(activeReciter.id, activeSurah.number, activeSurah.englishName);
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium transition-colors"
              >
                {isThisSurahPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isThisSurahPlaying ? 'Pause' : 'Listen & Trace'} · {activeReciter.name.split(' ')[0]}
              </button>

              {isDownloaded ? (
                <span className="text-xs font-medium text-[#15964F] dark:text-[#22C56A] px-2">
                  Offline Ready
                </span>
              ) : dlTask && dlTask.status === 'downloading' ? (
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 px-2 tabular-nums">
                  Downloading {dlTask.progress}%
                </span>
              ) : (
                <button
                  onClick={() =>
                    queueSurahDownload(activeReciter.id, activeSurah.number, activeSurah.englishName)
                  }
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-4 h-4" />
                  Download MP3
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => setAutoFollowTrace((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  autoFollowTrace
                    ? 'border-[#15964F] bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Navigation className="w-3.5 h-3.5" />
                Auto-Follow: {autoFollowTrace ? 'On' : 'Off'}
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onUpdateFontSize(Math.max(20, fontSize - 2))}
                  aria-label="Decrease Arabic font size"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-7 text-center text-xs font-mono-num text-slate-700 dark:text-slate-200">
                  {fontSize}
                </span>
                <button
                  onClick={() => onUpdateFontSize(Math.min(44, fontSize + 2))}
                  aria-label="Increase Arabic font size"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Live Ayah Tracing Banner when playing this Surah */}
          {currentTrack?.surahNumber === activeSurah.number && activeTracingAyah !== null && (
            <div className="rounded-xl bg-[#15964F]/10 dark:bg-[#22C56A]/15 border border-[#15964F]/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0E6F3A] dark:text-[#22C56A] tabular-nums">
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>
                  Tracing Ayah {activeSurah.number}:{activeTracingAyah} / {activeSurah.ayahs.length}
                </span>
                {activeTracingAyahMeta && (
                  <span className="text-xs font-normal text-slate-600 dark:text-slate-300">
                    · Juz {activeTracingAyahMeta.juz} · Page {activeTracingAyahMeta.page}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium text-[#15964F] dark:text-[#22C56A]">
                {tracingMode === 'exact' ? 'Exact Timestamp Sync' : 'Audio Synced'}
              </span>
            </div>
          )}
        </div>

        {/* UNIFIED CONTINUOUS MUSHAF CONTAINER (All Ayahs Joined Together Like Printed Qur'an) */}
        <div className="rounded-2xl border-2 border-[#15964F]/25 dark:border-[#22C56A]/25 bg-[#FCFDFB] dark:bg-[#0F1913] p-4 sm:p-8 space-y-6">
          {/* Ornamental Surah Header */}
          <div className="rounded-xl border border-[#15964F]/30 bg-[#15964F]/5 dark:bg-[#22C56A]/10 py-3.5 px-4 text-center space-y-1">
            <p className="font-arabic text-2xl sm:text-3xl font-bold text-[#0E6F3A] dark:text-[#22C56A]">
              {activeSurah.name}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              {activeSurah.englishName} · {activeSurah.ayahs.length} Ayahs · {activeSurah.revelationType}
            </p>
          </div>

          {/* Single Centered Basmalah (Surahs 2..114 except 9) */}
          {activeSurah.number !== 9 && activeSurah.number !== 1 && (
            <div className="text-center py-1">
              <p className="font-arabic text-2xl sm:text-3xl text-slate-900 dark:text-slate-100">
                بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
              </p>
            </div>
          )}

          {/* ONE Seamless Continuous RTL Mushaf Flow — Zero Separated Verse Boxes or Page Breaks */}
          <p
            dir="rtl"
            style={{ fontSize: `${fontSize}px`, lineHeight: 2.3 }}
            className="font-arabic text-justify text-slate-900 dark:text-slate-50 select-text"
          >
            {activeSurah.ayahs.map((ayah) => {
              const displayText = stripOpeningBasmalah(activeSurah.number, ayah);
              const isBookmarked = bookmarks.some(
                (b) =>
                  b.surahNumber === activeSurah.number &&
                  b.ayahNumber === ayah.numberInSurah
              );
              const isLastRead =
                lastRead.surahNumber === activeSurah.number &&
                lastRead.ayahNumber === ayah.numberInSurah;
              const isTraced = activeTracingAyah === ayah.numberInSurah;
              const isSelected = selectedAyah?.numberInSurah === ayah.numberInSurah;
              const isJumpedHighlight = highlightAyah === ayah.numberInSurah;

              return (
                <span
                  key={ayah.number}
                  id={`ayah-${activeSurah.number}-${ayah.numberInSurah}`}
                  onClick={() =>
                    setSelectedAyah((prev) =>
                      prev?.numberInSurah === ayah.numberInSurah ? null : ayah
                    )
                  }
                  className={`inline cursor-pointer rounded-md transition-colors duration-150 ${
                    isTraced
                      ? 'bg-[#15964F]/22 dark:bg-[#22C56A]/28 text-[#083D1E] dark:text-emerald-50 ring-2 ring-[#15964F]/50 dark:ring-[#22C56A]/60 px-1'
                      : isSelected || isJumpedHighlight
                      ? 'bg-[#15964F]/15 dark:bg-[#22C56A]/20 px-0.5'
                      : isLastRead || isBookmarked
                      ? 'underline decoration-[#15964F]/55 decoration-2 underline-offset-8'
                      : 'hover:bg-[#15964F]/5'
                  }`}
                >
                  {displayText}{' '}
                  <span
                    className={`inline-block text-[0.78em] font-semibold mx-0.5 ${
                      isTraced
                        ? 'text-[#0E6F3A] dark:text-emerald-200 scale-105'
                        : 'text-[#15964F] dark:text-[#22C56A]'
                    }`}
                  >
                    {ayah.sajda ? '۩ ' : ''}﴿{ayah.numberInSurah.toLocaleString('ar-EG')}﴾
                  </span>{' '}
                </span>
              );
            })}
          </p>

          <p className="text-center text-xs text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-200/70 dark:border-slate-800">
            Tap any verse to listen from that ayah, bookmark it, or mark your last-read spot.
          </p>
        </div>

        {/* SELECTED AYAH ACTION SHEET (Floating inline bar when user taps a verse) */}
        {selectedAyah && (
          <div className="sticky bottom-20 md:bottom-16 z-20 rounded-2xl border border-[#15964F] bg-white dark:bg-[#121C16] p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
            <div className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 tabular-nums">
              {activeSurah.englishName} {activeSurah.number}:{selectedAyah.numberInSurah} · Juz{' '}
              {selectedAyah.juz} · Page {selectedAyah.page}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleListenFromAyah(activeSurah, selectedAyah.numberInSurah)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                Listen from Here
              </button>

              <button
                onClick={() => {
                  onUpdateLastRead(activeSurah.number, selectedAyah.numberInSurah, selectedAyah.page);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                  selectedIsLastRead
                    ? 'bg-[#15964F]/15 text-[#15964F] dark:text-[#22C56A] border border-[#15964F]'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {selectedIsLastRead ? 'Last Read' : 'Mark Last Read'}
              </button>

              <button
                onClick={() =>
                  onToggleBookmark(activeSurah, selectedAyah.numberInSurah, selectedAyah.text)
                }
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                  selectedIsBookmarked
                    ? 'bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A] border border-[#15964F]'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {selectedIsBookmarked ? (
                  <BookmarkCheck className="w-3.5 h-3.5" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" />
                )}
                {selectedIsBookmarked ? 'Bookmarked' : 'Bookmark'}
              </button>

              <button
                onClick={() => setSelectedAyah(null)}
                aria-label="Close verse actions"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Surah Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => activeSurah.number > 1 && openSurahAt(activeSurah.number - 1)}
            disabled={activeSurah.number <= 1}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-sm font-medium disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            Previous Surah
          </button>
          <button
            onClick={() => activeSurah.number < 114 && openSurahAt(activeSurah.number + 1)}
            disabled={activeSurah.number >= 114}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] text-white text-sm font-medium disabled:opacity-40"
          >
            Next Surah
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-center text-slate-500 dark:text-slate-400">
          Verified Text Source: {quranData.source} · Riwayah: {quranData.riwayah}
        </p>
      </div>
    );
  }

  // MAIN AL-QUR'AN AL-KAREEM HUB
  const lastReadSurah = surahs.find((s) => s.number === lastRead.surahNumber);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#15964F] text-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-emerald-100">
            Offline Verified Arabic Mushaf · {quranData.riwayah}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Al-Qur'an Al-Kareem</h1>
          <p className="text-sm text-emerald-50">
            All 114 Surahs and 30 Juz bundled locally with continuous Mushaf reading & live Ayah tracing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {lastReadSurah && (
            <button
              onClick={() => openSurahAt(lastRead.surahNumber, lastRead.ayahNumber, lastRead.page)}
              className="inline-flex items-center gap-2 min-h-[44px] max-w-full px-4 py-2.5 rounded-xl bg-white text-[#0E6F3A] text-sm font-semibold hover:bg-emerald-50 transition-colors"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Continue: {lastReadSurah.englishName} ({lastRead.surahNumber}:{lastRead.ayahNumber})
              </span>
            </button>
          )}
          <button
            onClick={onOpenReciters}
            className="inline-flex items-center gap-2 min-h-[44px] max-w-full px-4 py-2.5 rounded-xl bg-[#0E6F3A] hover:bg-[#0B5A2E] text-white text-sm font-medium transition-colors"
          >
            <Headphones className="w-4 h-4 shrink-0" />
            <span className="truncate">Qari & Audio Downloads</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          [
            { id: 'surahs', label: '114 Surahs' },
            { id: 'juz', label: '30 Juz' },
            { id: 'pages', label: 'Page Jump (1–604)' },
            { id: 'bookmarks', label: `Bookmarks (${bookmarks.length})` },
            { id: 'search', label: 'Verse Search' },
          ] as { id: IndexTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setIndexTab(tab.id)}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
              indexTab === tab.id
                ? 'bg-[#15964F] text-white'
                : 'bg-white dark:bg-[#121C16] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {indexTab === 'surahs' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={surahFilter}
              onChange={(e) => setSurahFilter(e.target.value)}
              placeholder="Search Surah by name, meaning, or number (1–114)..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-sm focus:outline-none focus:ring-2 focus:ring-[#15964F]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSurahs.map((s) => {
              const isDownloaded = !!downloadedMap[`${activeReciter.id}:${s.number}`];
              return (
                <button
                  key={s.number}
                  onClick={() => openSurahAt(s.number, 1, s.ayahs[0]?.page || 1)}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4 hover:border-[#15964F] transition-colors flex items-center justify-between gap-3 min-h-[72px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-lg bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A] font-mono-num text-sm font-semibold flex items-center justify-center shrink-0">
                      {s.number}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {s.englishName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {s.englishNameTranslation} · {s.ayahs.length} Ayahs
                        {isDownloaded ? ' · Offline Audio' : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-arabic text-xl font-bold text-[#15964F] dark:text-[#22C56A] shrink-0">
                    {s.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {indexTab === 'juz' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {juzIndex.map((item) => (
            <button
              key={item.juz}
              onClick={() => openSurahAt(item.startSurah, item.startAyah, item.startPage)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4 hover:border-[#15964F] transition-colors flex items-center justify-between min-h-[68px]"
            >
              <div>
                <p className="font-semibold text-sm text-slate-900 dark:text-white">Juz {item.juz}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Starts at {item.startSurahName} {item.startSurah}:{item.startAyah} · Page{' '}
                  {item.startPage}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {indexTab === 'pages' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-6 max-w-lg space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Jump to Mushaf Page
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Standard Madani Mushaf pagination (Pages 1 to 604).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={1}
              max={604}
              value={jumpPage}
              onChange={(e) => setJumpPage(e.target.value)}
              className="w-32 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent font-mono-num text-sm"
            />
            <button
              onClick={() => handleJumpToPage(Number(jumpPage) || 1)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#15964F] text-white text-sm font-medium hover:bg-[#0E6F3A]"
            >
              Open Page
            </button>
          </div>
        </div>
      )}

      {indexTab === 'bookmarks' && (
        <div className="space-y-3">
          {bookmarks.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-8 text-center">
              <Sparkles className="w-6 h-6 text-[#15964F] mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                No bookmarks saved yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Open any Surah and tap any verse to bookmark it offline.
              </p>
            </div>
          ) : (
            bookmarks.map((b) => {
              const targetPage =
                surahs
                  .find((s) => s.number === b.surahNumber)
                  ?.ayahs.find((a) => a.numberInSurah === b.ayahNumber)?.page || 1;
              return (
                <button
                  key={b.id}
                  onClick={() => openSurahAt(b.surahNumber, b.ayahNumber, targetPage)}
                  className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4 hover:border-[#15964F] transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#15964F] dark:text-[#22C56A]">
                      {b.surahName} · {b.surahNumber}:{b.ayahNumber} · Page {targetPage}
                    </span>
                    <span>{new Date(b.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p dir="rtl" className="font-arabic text-lg text-slate-900 dark:text-slate-100 line-clamp-2">
                    {b.ayahTextSnippet}
                  </p>
                </button>
              );
            })
          )}
        </div>
      )}

      {indexTab === 'search' && (
        <div className="space-y-4">
          <div className="relative max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              dir="rtl"
              value={verseSearchQuery}
              onChange={(e) => setVerseSearchQuery(e.target.value)}
              placeholder="ابحث في آيات القرآن الكريم (اكتب كلمتين أو كلمة)..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-base font-arabic focus:outline-none focus:ring-2 focus:ring-[#15964F]"
            />
          </div>

          {verseSearchQuery.trim().length >= 2 && (
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Showing {searchResults.length} matching verses (offline search across all 6,236 ayahs)
            </p>
          )}

          <div className="space-y-3">
            {searchResults.map((res) => (
              <button
                key={`${res.surahNumber}:${res.ayahNumber}`}
                onClick={() => openSurahAt(res.surahNumber, res.ayahNumber, res.page)}
                className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4 hover:border-[#15964F] transition-colors space-y-2"
              >
                <div className="text-xs text-[#15964F] dark:text-[#22C56A] font-medium tabular-nums">
                  {res.surahName} ({res.arabicName}) · {res.surahNumber}:{res.ayahNumber} · Page{' '}
                  {res.page}
                </div>
                <p dir="rtl" className="font-arabic text-xl text-slate-900 dark:text-slate-100 leading-loose">
                  {res.text}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Attribution: {quranData.source} · Verified Riwayah: {quranData.riwayah}
      </p>
    </div>
  );
};
