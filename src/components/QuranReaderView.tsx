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

interface MushafPageSegment {
  surah: QuranSurah;
  ayahs: QuranAyah[];
}

interface MushafPageData {
  page: number;
  juz: number;
  segments: MushafPageSegment[];
}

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
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [selectedVerse, setSelectedVerse] = useState<{ surah: QuranSurah; ayah: QuranAyah } | null>(
    null
  );
  const [indexTab, setIndexTab] = useState<IndexTab>('surahs');
  const [surahFilter, setSurahFilter] = useState('');
  const [verseSearchQuery, setVerseSearchQuery] = useState('');
  const [jumpPage, setJumpPage] = useState('1');
  const [highlightVerseKey, setHighlightVerseKey] = useState<string | null>(null);
  const [autoFollowTrace, setAutoFollowTrace] = useState(true);

  const lastAutoScrolledKeyRef = useRef<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const jumpInputRef = useRef<HTMLInputElement | null>(null);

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
  } = useQuranAudio();

  const activeReciter = RECITERS.find((r) => r.id === defaultReciterId) || RECITERS[0];
  const surahs = quranData?.surahs ?? [];

  // Build authentic 604-page Madani Mushaf index grouping consecutive Surah segments per page
  const mushafPages = useMemo(() => {
    const pagesMap = new Map<number, MushafPageData>();
    for (const surah of surahs) {
      for (const ayah of surah.ayahs) {
        let pData = pagesMap.get(ayah.page);
        if (!pData) {
          pData = { page: ayah.page, juz: ayah.juz, segments: [] };
          pagesMap.set(ayah.page, pData);
        }
        const lastSeg = pData.segments[pData.segments.length - 1];
        if (!lastSeg || lastSeg.surah.number !== surah.number) {
          pData.segments.push({ surah, ayahs: [ayah] });
        } else {
          lastSeg.ayahs.push(ayah);
        }
      }
    }
    return pagesMap;
  }, [surahs]);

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

  const activePageData = selectedPage ? mushafPages.get(selectedPage) ?? null : null;

  // Primary Surah on this Mushaf page (prefer one currently playing, or one starting on this page, or first segment)
  const primarySurahOnPage = useMemo(() => {
    if (!activePageData || activePageData.segments.length === 0) return null;
    if (currentTrack) {
      const playingMatch = activePageData.segments.find(
        (seg) => seg.surah.number === currentTrack.surahNumber
      );
      if (playingMatch) return playingMatch.surah;
    }
    const startingOnPage = activePageData.segments.find((seg) => seg.ayahs[0]?.numberInSurah === 1);
    return (startingOnPage || activePageData.segments[0]).surah;
  }, [activePageData, currentTrack]);

  // Auto-flip Mushaf page + immediate auto-scroll during live Ayah tracing (0 = opening Basmalah)
  useEffect(() => {
    if (!selectedPage || !autoFollowTrace || !currentTrack || tracedAyahNumber === null) return;
    const playingSurah = surahs.find((s) => s.number === currentTrack.surahNumber);
    const lookupAyahNum = tracedAyahNumber === 0 ? 1 : tracedAyahNumber;
    const tracedAyahObj = playingSurah?.ayahs.find((a) => a.numberInSurah === lookupAyahNum);
    if (!tracedAyahObj) return;

    const needsPageFlip = tracedAyahObj.page !== selectedPage;
    if (needsPageFlip) {
      setSelectedPage(tracedAyahObj.page);
      setJumpPage(String(tracedAyahObj.page));
    }

    const key = `${currentTrack.surahNumber}:${tracedAyahNumber}`;
    if (lastAutoScrolledKeyRef.current !== key) {
      lastAutoScrolledKeyRef.current = key;
      const targetId =
        tracedAyahNumber === 0
          ? `basmalah-${currentTrack.surahNumber}`
          : `ayah-${currentTrack.surahNumber}-${tracedAyahNumber}`;
      const scrollNow = () => {
        const el = document.getElementById(targetId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
      if (needsPageFlip) {
        window.requestAnimationFrame(scrollNow);
      } else {
        scrollNow();
      }
    }
  }, [selectedPage, autoFollowTrace, currentTrack, tracedAyahNumber, surahs]);

  const openPageAt = (pageNum: number, targetSurah?: number, targetAyah?: number) => {
    const clamped = Math.max(1, Math.min(604, pageNum));
    const pageInfo = mushafPages.get(clamped);
    setSelectedPage(clamped);
    setJumpPage(String(clamped));
    setSelectedVerse(null);
    lastAutoScrolledKeyRef.current = null;

    if (targetSurah && targetAyah) {
      setHighlightVerseKey(`${targetSurah}:${targetAyah}`);
      onUpdateLastRead(targetSurah, targetAyah, clamped);
      setTimeout(() => {
        const el = document.getElementById(`ayah-${targetSurah}-${targetAyah}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    } else {
      setHighlightVerseKey(null);
      const firstSeg = pageInfo?.segments[0];
      if (firstSeg && firstSeg.ayahs[0]) {
        onUpdateLastRead(firstSeg.surah.number, firstSeg.ayahs[0].numberInSurah, clamped);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openSurahAt = (surahNumber: number, ayahNumber = 1, explicitPage?: number) => {
    const surahObj = surahs.find((s) => s.number === surahNumber);
    const ayahObj = surahObj?.ayahs.find((a) => a.numberInSurah === ayahNumber) || surahObj?.ayahs[0];
    const targetPage = explicitPage && explicitPage > 0 ? explicitPage : ayahObj?.page || 1;
    openPageAt(targetPage, surahNumber, ayahNumber);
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

  // AUTHENTIC 604-PAGE MADANI MUSHAF READING VIEW
  if (activePageData && primarySurahOnPage) {
    const audioKey = `${activeReciter.id}:${primarySurahOnPage.number}`;
    const isDownloaded = !!downloadedMap[audioKey];
    const dlTask = downloadTasks[audioKey];
    const isThisSurahTrack =
      currentTrack?.surahNumber === primarySurahOnPage.number &&
      currentTrack?.reciterId === activeReciter.id;
    const isThisSurahPlaying = isThisSurahTrack && isPlaying;

    const selectedIsBookmarked = selectedVerse
      ? bookmarks.some(
          (b) =>
            b.surahNumber === selectedVerse.surah.number &&
            b.ayahNumber === selectedVerse.ayah.numberInSurah
        )
      : false;
    const selectedIsLastRead = selectedVerse
      ? lastRead.surahNumber === selectedVerse.surah.number &&
        lastRead.ayahNumber === selectedVerse.ayah.numberInSurah
      : false;

    const pageSurahTitles = activePageData.segments
      .map((s) => `Surah ${s.surah.englishName}`)
      .join(' · ');

    const isTracedPlayingOnThisPage =
      currentTrack &&
      tracedAyahNumber !== null &&
      activePageData.segments.some(
        (seg) =>
          seg.surah.number === currentTrack.surahNumber &&
          ((tracedAyahNumber === 0 && seg.ayahs[0]?.numberInSurah === 1) ||
            seg.ayahs.some((a) => a.numberInSurah === tracedAyahNumber))
      );

    return (
      <div className="space-y-4">
        {/* Organized Reader Controls Bar */}
        <div className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-3.5 sm:p-4 space-y-3">
          {/* Row 1: Navigation, Page Jump, Auto-Trace & Typography */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              onClick={() => {
                setSelectedPage(null);
                setSelectedVerse(null);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Index
            </button>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => activePageData.page > 1 && openPageAt(activePageData.page - 1)}
                disabled={activePageData.page <= 1}
                aria-label="Previous Mushaf Page"
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  jumpInputRef.current?.blur();
                }}
                className="flex items-center gap-1.5 px-1"
              >
                <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">Page</span>
                <input
                  ref={jumpInputRef}
                  type="number"
                  min={1}
                  max={604}
                  value={jumpPage}
                  onChange={(e) => setJumpPage(e.target.value)}
                  onBlur={() => {
                    const parsed = Number(jumpPage);
                    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 604) {
                      if (parsed !== activePageData.page) {
                        openPageAt(parsed);
                      }
                    } else {
                      setJumpPage(String(activePageData.page));
                    }
                  }}
                  aria-label="Mushaf Page Number"
                  className="w-14 min-h-[38px] px-2 text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-mono-num font-bold text-slate-900 dark:text-white"
                />
                <span className="text-xs text-slate-400 font-mono-num">/ 604</span>
              </form>

              <button
                onClick={() => activePageData.page < 604 && openPageAt(activePageData.page + 1)}
                disabled={activePageData.page >= 604}
                aria-label="Next Mushaf Page"
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setAutoFollowTrace((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                  autoFollowTrace
                    ? 'border-[#15964F] bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Auto-Trace</span>
              </button>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => onUpdateFontSize(Math.max(20, fontSize - 2))}
                  aria-label="Decrease Arabic font size"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-6 text-center text-xs font-mono-num text-slate-700 dark:text-slate-200">
                  {fontSize}
                </span>
                <button
                  onClick={() => onUpdateFontSize(Math.min(44, fontSize + 2))}
                  aria-label="Increase Arabic font size"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Recitation Playback, Qari Switch & Live Sync Status */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  if (isThisSurahTrack) {
                    togglePlayPause();
                  } else {
                    const startAyah =
                      activePageData.segments.find((s) => s.surah.number === primarySurahOnPage.number)
                        ?.ayahs[0]?.numberInSurah || 1;
                    const playArg =
                      startAyah === 1 &&
                      primarySurahOnPage.number !== 1 &&
                      primarySurahOnPage.number !== 9
                        ? undefined
                        : startAyah;
                    void playSurah(
                      activeReciter.id,
                      primarySurahOnPage.number,
                      primarySurahOnPage.englishName,
                      playArg
                    );
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-xs sm:text-sm font-medium transition-colors"
              >
                {isThisSurahPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isThisSurahPlaying ? 'Pause' : `Listen ${primarySurahOnPage.englishName}`}
              </button>

              {isDownloaded ? (
                <span className="text-xs font-medium text-[#15964F] dark:text-[#22C56A] px-1">
                  Offline Ready
                </span>
              ) : dlTask && dlTask.status === 'downloading' ? (
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 px-1 tabular-nums">
                  Downloading {dlTask.progress}%
                </span>
              ) : (
                <button
                  onClick={() =>
                    queueSurahDownload(
                      activeReciter.id,
                      primarySurahOnPage.number,
                      primarySurahOnPage.englishName
                    )
                  }
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save MP3
                </button>
              )}
            </div>

            <button
              onClick={onOpenReciters}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#15964F] hover:text-[#15964F] transition-colors max-w-full"
            >
              <Headphones className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{activeReciter.name}</span>
            </button>
          </div>

          {/* Live Ayah Tracing Strip (shown only during active recitation) */}
          {currentTrack && tracedAyahNumber !== null && (
            <div className="rounded-xl bg-[#15964F]/10 dark:bg-[#22C56A]/15 border border-[#15964F]/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0E6F3A] dark:text-[#22C56A] tabular-nums">
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>
                  {tracedAyahNumber === 0
                    ? `Tracing ${currentTrack.surahName} · Basmalah`
                    : `Tracing ${currentTrack.surahName} ${currentTrack.surahNumber}:${tracedAyahNumber}`}
                  {!isTracedPlayingOnThisPage ? ' (on another page)' : ''}
                </span>
              </div>
              {!isTracedPlayingOnThisPage && (
                <button
                  onClick={() =>
                    openSurahAt(
                      currentTrack.surahNumber,
                      tracedAyahNumber === 0 ? 1 : tracedAyahNumber
                    )
                  }
                  className="text-xs font-bold underline text-[#15964F] dark:text-[#22C56A]"
                >
                  Go to Recited Ayah
                </button>
              )}
            </div>
          )}
        </div>

        {/* AUTHENTIC PRINTED-STYLE MADANI MUSHAF PAGE SURFACE */}
        <div
          onTouchStart={(e) => {
            const t = e.touches[0];
            touchStartRef.current = t ? { x: t.clientX, y: t.clientY } : null;
          }}
          onTouchEnd={(e) => {
            if (!touchStartRef.current) return;
            const t = e.changedTouches[0];
            const start = touchStartRef.current;
            touchStartRef.current = null;
            if (!t) return;
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.abs(dx) < 65 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
            if (dx > 0 && activePageData.page < 604) {
              openPageAt(activePageData.page + 1);
            } else if (dx < 0 && activePageData.page > 1) {
              openPageAt(activePageData.page - 1);
            }
          }}
          className="max-w-3xl mx-auto rounded-lg sm:rounded-xl border border-[#D8D0BE] dark:border-slate-700 bg-[#FAF6EC] dark:bg-[#101913] p-2.5 sm:p-4 shadow-[4px_0_0_#EDE7D8,7px_0_0_#E2DAC6] dark:shadow-[4px_0_0_#19261E,7px_0_0_#223228]"
        >
          {/* Classic Top Running Header (Surah Name on Left · Juz' on Right) */}
          <div className="flex items-center justify-between gap-2 px-2 pb-2.5 mb-3 border-b border-[#E5DEC9] dark:border-slate-800 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
            <span className="truncate">{pageSurahTitles}</span>
            <span className="shrink-0 tabular-nums">Juz&apos; {activePageData.juz}</span>
          </div>

          {/* Inner Framed Mushaf Page Margin */}
          <div className="rounded-md border border-[#E2DAC5] dark:border-slate-800/90 px-3.5 py-4 sm:px-6 sm:py-5 space-y-5">
            {activePageData.segments.map((segment) => {
              const startsAtAyahOne = segment.ayahs[0]?.numberInSurah === 1;
              const isBasmalahTraced =
                currentTrack?.surahNumber === segment.surah.number && tracedAyahNumber === 0;

              return (
                <div key={`${activePageData.page}-${segment.surah.number}`} className="space-y-3.5">
                  {/* Ornate Mushaf Surah Cartouche Banner when a Surah begins on this page */}
                  {startsAtAyahOne && (
                    <div className="space-y-2.5">
                      <div className="relative border-2 border-[#4A4336] dark:border-[#22C56A]/60 rounded-sm bg-[#F2EBDA] dark:bg-[#16231B] px-3 py-2 flex items-center justify-between gap-2">
                        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-[#4A4336] dark:border-[#22C56A]/60 bg-[#FAF6EC] dark:bg-[#101913] flex items-center justify-center text-[10px] font-mono-num font-bold text-[#4A4336] dark:text-[#22C56A] shrink-0">
                          {segment.surah.number}
                        </span>
                        <div className="flex-1 border-y border-[#4A4336]/40 dark:border-[#22C56A]/30 py-0.5 text-center">
                          <p className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 dark:text-emerald-100 leading-tight">
                            {segment.surah.name}
                          </p>
                        </div>
                        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-[#4A4336] dark:border-[#22C56A]/60 bg-[#FAF6EC] dark:bg-[#101913] flex items-center justify-center text-[10px] font-mono-num font-bold text-[#4A4336] dark:text-[#22C56A] shrink-0">
                          {segment.surah.ayahs.length}
                        </span>
                      </div>

                      {/* Centered Basmalah immediately under the Surah Banner (Surahs 2..114 except 9) */}
                      {segment.surah.number !== 1 && segment.surah.number !== 9 && (
                        <div className="text-center pt-1">
                          <span
                            id={`basmalah-${segment.surah.number}`}
                            dir="rtl"
                            className={`inline-block font-arabic text-2xl sm:text-3xl rounded-lg px-3 py-0.5 transition-colors duration-100 ${
                              isBasmalahTraced
                                ? 'bg-[#15964F]/22 dark:bg-[#22C56A]/28 text-[#06381B] dark:text-emerald-50'
                                : 'text-slate-950 dark:text-slate-100'
                            }`}
                          >
                            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Continuous Justified Arabic Ayahs Flowing Together Like Printed Qur'an */}
                  <p
                    dir="rtl"
                    style={{ fontSize: `${fontSize}px`, lineHeight: 2.15 }}
                    className="font-arabic text-justify text-slate-950 dark:text-slate-50 select-text"
                  >
                    {segment.ayahs.map((ayah) => {
                      const displayText = stripOpeningBasmalah(segment.surah.number, ayah);
                      const isBookmarked = bookmarks.some(
                        (b) =>
                          b.surahNumber === segment.surah.number &&
                          b.ayahNumber === ayah.numberInSurah
                      );
                      const isLastRead =
                        lastRead.surahNumber === segment.surah.number &&
                        lastRead.ayahNumber === ayah.numberInSurah;
                      const isTraced =
                        currentTrack?.surahNumber === segment.surah.number &&
                        tracedAyahNumber === ayah.numberInSurah;
                      const isSelected =
                        selectedVerse?.surah.number === segment.surah.number &&
                        selectedVerse?.ayah.numberInSurah === ayah.numberInSurah;
                      const isJumped =
                        highlightVerseKey === `${segment.surah.number}:${ayah.numberInSurah}`;

                      return (
                        <span
                          key={ayah.number}
                          id={`ayah-${segment.surah.number}-${ayah.numberInSurah}`}
                          onClick={() =>
                            setSelectedVerse((prev) =>
                              prev?.surah.number === segment.surah.number &&
                              prev?.ayah.numberInSurah === ayah.numberInSurah
                                ? null
                                : { surah: segment.surah, ayah }
                            )
                          }
                          className={`inline cursor-pointer box-decoration-clone rounded-[4px] transition-colors duration-75 ${
                            isTraced
                              ? 'bg-[#15964F]/24 dark:bg-[#22C56A]/30 text-[#06381B] dark:text-emerald-50'
                              : isSelected || isJumped
                              ? 'bg-[#15964F]/14 dark:bg-[#22C56A]/20'
                              : isLastRead || isBookmarked
                              ? 'underline decoration-[#15964F]/60 decoration-2 underline-offset-8'
                              : 'hover:bg-[#15964F]/8'
                          }`}
                        >
                          {displayText}{' '}
                          <span
                            className={`inline-block text-[0.76em] font-semibold mx-0.5 ${
                              isTraced
                                ? 'text-[#0E6F3A] dark:text-emerald-200'
                                : 'text-[#5C5343] dark:text-[#22C56A]'
                            }`}
                          >
                            {ayah.sajda ? '۩ ' : ''}﴿{ayah.numberInSurah.toLocaleString('ar-EG')}﴾
                          </span>{' '}
                        </span>
                      );
                    })}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Centered Classic Mushaf Page Number Footer */}
          <div className="pt-3.5 mt-3 text-center">
            <span className="text-sm font-mono-num font-medium text-slate-600 dark:text-slate-400">
              {activePageData.page}
            </span>
          </div>
        </div>

        {/* SELECTED AYAH ACTION SHEET (Floating inline bar when user taps any verse) */}
        {selectedVerse && (
          <div
            className={`sticky ${
              currentTrack ? 'bottom-32 md:bottom-16' : 'bottom-20 md:bottom-4'
            } z-20 max-w-3xl mx-auto rounded-2xl border border-[#15964F] bg-white dark:bg-[#121C16] p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 shadow-lg`}
          >
            <div className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 tabular-nums">
              {selectedVerse.surah.englishName} {selectedVerse.surah.number}:
              {selectedVerse.ayah.numberInSurah} · Juz {selectedVerse.ayah.juz} · Page{' '}
              {selectedVerse.ayah.page}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() =>
                  handleListenFromAyah(selectedVerse.surah, selectedVerse.ayah.numberInSurah)
                }
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                Listen from Here
              </button>

              <button
                onClick={() =>
                  onUpdateLastRead(
                    selectedVerse.surah.number,
                    selectedVerse.ayah.numberInSurah,
                    selectedVerse.ayah.page
                  )
                }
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
                  onToggleBookmark(
                    selectedVerse.surah,
                    selectedVerse.ayah.numberInSurah,
                    selectedVerse.ayah.text
                  )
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
                onClick={() => setSelectedVerse(null)}
                aria-label="Close verse actions"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Page Navigation */}
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <button
            onClick={() => activePageData.page > 1 && openPageAt(activePageData.page - 1)}
            disabled={activePageData.page <= 1}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-sm font-medium disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            Page {Math.max(1, activePageData.page - 1)}
          </button>

          <button
            onClick={() => activePageData.page < 604 && openPageAt(activePageData.page + 1)}
            disabled={activePageData.page >= 604}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] text-white text-sm font-medium disabled:opacity-40"
          >
            Page {Math.min(604, activePageData.page + 1)}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-center text-slate-500 dark:text-slate-400">
          Madani Mushaf Layout (Pages 1–604) · {quranData.riwayah} · Tap any verse to listen, bookmark, or save spot.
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
            Authentic 604-page Madani Mushaf reading with live Ayah-by-Ayah recitation tracing.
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
                Continue: {lastReadSurah.englishName} ({lastRead.surahNumber}:{lastRead.ayahNumber}) · Page {lastRead.page}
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
                        {s.englishNameTranslation} · {s.ayahs.length} Ayahs · Page {s.ayahs[0]?.page}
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
              onClick={() => openPageAt(Number(jumpPage) || 1)}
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
                Open any Mushaf page and tap any verse to bookmark it offline.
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
