import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  BarChart3,
  BookOpen,
  CalendarDays,
  Code2,
  Headphones,
  Home,
  LayoutGrid,
  Moon,
  Settings,
  Sparkles,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import { AlarmsNotificationsView } from './components/AlarmsNotificationsView';
import { HomeDashboardView } from './components/HomeDashboardView';
import { ProgressView, SettingsBackupView } from './components/ProgressSettingsBackupView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuranAudioPlayerBar } from './components/QuranAudioPlayerBar';
import { QuranReaderView } from './components/QuranReaderView';
import { RecitersDownloadView } from './components/RecitersDownloadView';
import { StudyTrackerView, VideoSocialPlannerView } from './components/StudyVideoPlannersView';
import { TimetableView } from './components/TimetableView';
import { PrayerQuranTrackerView, TahajjudTrackerView } from './components/WorshipTrackersView';
import { QuranAudioProvider, useQuranAudio } from './context/QuranAudioContext';
import { DEFAULT_TIMETABLE } from './data/timetableData';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  playNotificationChime,
  sendLocalBrowserNotification,
  startAlarmLoop,
  stopAlarmLoop,
  unlockAlarmAudio,
} from './services/alarmAudioService';
import {
  DEFAULT_APP_STATE,
  loadAppState,
  saveAppState,
} from './services/storageService';
import type {
  AlarmItem,
  AppDataState,
  AppScreen,
  PrayerLogEntry,
  QuranDataset,
  QuranSurah,
  StudySession,
  StudyTrackKey,
  TimetableActivity,
  VideoProject,
} from './types';
import { getTodayDateKey, getWeekdayKey, parseTimeToMinutes } from './utils/timeUtils';

const LOGO_PATH = `${import.meta.env.BASE_URL}assets/aistudio/Personal_Development_Quran_App_Logo_9687207c.png`;

const NAV_ITEMS: { id: AppScreen; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
  { id: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-4 h-4" /> },
  { id: 'quran', label: "Al-Qur'an", icon: <BookOpen className="w-4 h-4" /> },
  { id: 'reciters', label: 'Qari & Audio', icon: <Headphones className="w-4 h-4" /> },
  { id: 'alarms', label: 'Alarms', icon: <AlarmClock className="w-4 h-4" /> },
  { id: 'tahajjud', label: 'Tahajjud', icon: <Moon className="w-4 h-4" /> },
  { id: 'prayers', label: 'Prayers', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'study', label: 'Study & Code', icon: <Code2 className="w-4 h-4" /> },
  { id: 'video', label: 'Video & Social', icon: <Video className="w-4 h-4" /> },
  { id: 'progress', label: 'Progress', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

function AppShell() {
  const [state, setState] = useState<AppDataState>(() => loadAppState());
  const [screen, setScreen] = useState<AppScreen>('home');
  const [showSplash, setShowSplash] = useState(true);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());

  // Bundled Offline Qur'an Dataset
  const [quranData, setQuranData] = useState<QuranDataset | null>(null);
  const [isLoadingQuran, setIsLoadingQuran] = useState(true);
  const [quranError, setQuranError] = useState<string | null>(null);

  // Active Ringing Alarm Modal
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [snoozedAlarm, setSnoozedAlarm] = useState<{ alarm: AlarmItem; triggerAtMs: number } | null>(null);
  const snoozedAlarmRef = useRef<{ alarm: AlarmItem; triggerAtMs: number } | null>(null);
  const firedMinuteKeysRef = useRef<Set<string>>(new Set());
  const lastDateKeyRef = useRef<string>(getTodayDateKey());
  const { setSurahsCatalog } = useQuranAudio();

  useEffect(() => {
    snoozedAlarmRef.current = snoozedAlarm;
  }, [snoozedAlarm]);

  const isOnline = useOnlineStatus();

  // Persist app state to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Sync Tailwind dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.settings.appearance === 'dark');
  }, [state.settings.appearance]);

  // Unlock Web Audio API on first user tap/click so scheduled alarms play reliably on mobile
  useEffect(() => {
    const onFirstGesture = () => {
      unlockAlarmAudio();
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  // Brief branded splash
  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 750);
    return () => window.clearTimeout(t);
  }, []);

  // Load bundled offline Qur'an JSON
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}data/quran-uthmani.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as QuranDataset;
        if (active) {
          setQuranData(json);
          setSurahsCatalog(json.surahs);
          setIsLoadingQuran(false);
        }
      } catch (err) {
        if (active) {
          setQuranError((err as Error).message || 'Failed loading Qur’an text');
          setIsLoadingQuran(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Clock + Real Alarm & Lead-Time Notification Scheduler
  useEffect(() => {
    const isTimetableCategoryEnabled = (act: TimetableActivity): boolean => {
      const cats = state.settings.notifications.categories;
      const t = act.title.toLowerCase();
      if (t.includes('tahajjud')) return cats.tahajjud;
      if (t.includes('islamic book') || t.includes('karatun littattafan')) return cats.islamicBooks;
      if (act.category === 'worship') return cats.prayers;
      if (act.category === 'quran') return cats.quran;
      if (act.category === 'lecture' || act.category === 'study' || act.category === 'programming') {
        return cats.study;
      }
      if (act.category === 'video' || act.category === 'social') return cats.videoPosting;
      return true;
    };

    const interval = window.setInterval(() => {
      const d = new Date();
      setNow(d);

      const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const dateKey = getTodayDateKey(d);
      if (lastDateKeyRef.current !== dateKey) {
        firedMinuteKeysRef.current.clear();
        lastDateKeyRef.current = dateKey;
      }

      const weekday = getWeekdayKey(d);
      const currentMins = d.getHours() * 60 + d.getMinutes();

      // Check snoozed alarm without recreating interval
      const activeSnooze = snoozedAlarmRef.current;
      if (activeSnooze && Date.now() >= activeSnooze.triggerAtMs) {
        setRingingAlarm(activeSnooze.alarm);
        startAlarmLoop(activeSnooze.alarm.sound);
        void sendLocalBrowserNotification(
          `Snoozed Alarm: ${activeSnooze.alarm.label}`,
          `Scheduled for ${activeSnooze.alarm.time}`,
          { isAlarm: true }
        );
        snoozedAlarmRef.current = null;
        setSnoozedAlarm(null);
      }

      // Quiet hours check for notifications
      const notif = state.settings.notifications;
      let inQuiet = false;
      if (notif.quietHoursEnabled) {
        const qs = parseTimeToMinutes(notif.quietStart);
        const qe = parseTimeToMinutes(notif.quietEnd);
        inQuiet = qs <= qe ? currentMins >= qs && currentMins <= qe : currentMins >= qs || currentMins <= qe;
      }

      // Scheduled alarms
      for (const alm of state.alarms) {
        if (!alm.enabled || !alm.days.includes(weekday)) continue;
        if (alm.time === hhmm) {
          const fireKey = `alm:${dateKey}:${hhmm}:${alm.id}`;
          if (!firedMinuteKeysRef.current.has(fireKey)) {
            firedMinuteKeysRef.current.add(fireKey);
            setRingingAlarm(alm);
            startAlarmLoop(alm.sound);
            void sendLocalBrowserNotification(`Alarm: ${alm.label}`, `Scheduled for ${alm.time}`, {
              isAlarm: true,
            });
          }
        }
      }

      // Advance timetable notifications (including midnight-crossing early-morning lead alerts)
      if (!inQuiet) {
        const todays = state.timetable.filter((a) => a.day === weekday);
        for (const act of todays) {
          if (!isTimetableCategoryEnabled(act)) continue;
          const startMins = parseTimeToMinutes(act.startTime);
          if (
            notif.leadMinutes > 0 &&
            startMins >= notif.leadMinutes &&
            currentMins === startMins - notif.leadMinutes
          ) {
            const k = `lead:${dateKey}:${hhmm}:${act.id}`;
            if (!firedMinuteKeysRef.current.has(k)) {
              firedMinuteKeysRef.current.add(k);
              if (notif.soundEnabled) playNotificationChime('soft_pulse');
              void sendLocalBrowserNotification(
                `Upcoming in ${notif.leadMinutes} min`,
                act.title
              );
            }
          }
          if (notif.notifyAtStart && currentMins === startMins) {
            const k = `start:${dateKey}:${hhmm}:${act.id}`;
            if (!firedMinuteKeysRef.current.has(k)) {
              firedMinuteKeysRef.current.add(k);
              if (notif.soundEnabled) playNotificationChime('soft_pulse');
              void sendLocalBrowserNotification('Activity Starting Now', act.title);
            }
          }
        }

        if (notif.leadMinutes > 0) {
          const tomorrowDate = new Date(d);
          tomorrowDate.setDate(d.getDate() + 1);
          const tomorrowWeekday = getWeekdayKey(tomorrowDate);
          const tomorrows = state.timetable.filter((a) => a.day === tomorrowWeekday);
          for (const act of tomorrows) {
            if (!isTimetableCategoryEnabled(act)) continue;
            const startMins = parseTimeToMinutes(act.startTime);
            if (startMins < notif.leadMinutes) {
              const leadTriggerMins = ((startMins - notif.leadMinutes) + 1440) % 1440;
              if (currentMins === leadTriggerMins) {
                const k = `lead:${dateKey}:${hhmm}:next:${act.id}`;
                if (!firedMinuteKeysRef.current.has(k)) {
                  firedMinuteKeysRef.current.add(k);
                  if (notif.soundEnabled) playNotificationChime('soft_pulse');
                  void sendLocalBrowserNotification(
                    `Upcoming in ${notif.leadMinutes} min`,
                    act.title
                  );
                }
              }
            }
          }
        }

        // Configured Prayer time reminders
        if (state.prayerSettings.remindersEnabled && notif.categories.prayers) {
          for (const [prayerName, pTime] of Object.entries(state.prayerSettings.manualTimes)) {
            if (pTime && pTime === hhmm) {
              const k = `prayer:${dateKey}:${hhmm}:${prayerName}`;
              if (!firedMinuteKeysRef.current.has(k)) {
                firedMinuteKeysRef.current.add(k);
                if (notif.soundEnabled) playNotificationChime('fajr_chime');
                void sendLocalBrowserNotification(
                  `Prayer Time: ${prayerName}`,
                  `Configured local Azan time (${pTime}) has entered.`
                );
              }
            }
          }
        }

        // Configured Tahajjud reminder
        if (
          state.tahajjud.reminderEnabled &&
          notif.categories.tahajjud &&
          state.tahajjud.configuredDays.includes(weekday) &&
          state.tahajjud.targetTime === hhmm
        ) {
          const k = `tahajjud:${dateKey}:${hhmm}`;
          if (!firedMinuteKeysRef.current.has(k)) {
            firedMinuteKeysRef.current.add(k);
            if (notif.soundEnabled) playNotificationChime('tahajjud_bell');
            void sendLocalBrowserNotification(
              'Tahajjud Reminder',
              `Time for Tahajjud & Addu'a (${state.tahajjud.targetTime}).`
            );
          }
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    state.alarms,
    state.timetable,
    state.settings.notifications,
    state.prayerSettings,
    state.tahajjud,
    setSurahsCatalog,
  ]);

  const dismissRingingAlarm = () => {
    stopAlarmLoop();
    setRingingAlarm(null);
  };

  const snoozeRingingAlarm = (minutes = 5) => {
    if (!ringingAlarm) return;
    stopAlarmLoop();
    setSnoozedAlarm({ alarm: ringingAlarm, triggerAtMs: Date.now() + minutes * 60 * 1000 });
    setRingingAlarm(null);
  };

  const triggerTestAlarm = (alm: AlarmItem) => {
    setRingingAlarm(alm);
    startAlarmLoop(alm.sound);
  };

  const todayDateKey = getTodayDateKey(now);

  const currentNavMeta = useMemo(
    () => NAV_ITEMS.find((n) => n.id === screen) || NAV_ITEMS[0],
    [screen]
  );

  // Handlers
  const toggleActivityComplete = (dateKey: string, activityId: string) => {
    const key = `${dateKey}:${activityId}`;
    setState((prev) => ({
      ...prev,
      completedActivityKeys: {
        ...prev.completedActivityKeys,
        [key]: !prev.completedActivityKeys[key],
      },
    }));
  };

  const saveActivity = (act: TimetableActivity) => {
    setState((prev) => {
      const exists = prev.timetable.some((t) => t.id === act.id);
      return {
        ...prev,
        timetable: exists
          ? prev.timetable.map((t) => (t.id === act.id ? act : t))
          : [...prev.timetable, act],
      };
    });
  };

  const deleteActivity = (id: string) => {
    setState((prev) => ({
      ...prev,
      timetable: prev.timetable.filter((t) => t.id !== id),
    }));
  };

  const toggleBookmark = (surah: QuranSurah, ayahNumberInSurah: number, text: string) => {
    setState((prev) => {
      const exists = prev.bookmarks.some(
        (b) => b.surahNumber === surah.number && b.ayahNumber === ayahNumberInSurah
      );
      if (exists) {
        return {
          ...prev,
          bookmarks: prev.bookmarks.filter(
            (b) => !(b.surahNumber === surah.number && b.ayahNumber === ayahNumberInSurah)
          ),
        };
      }
      return {
        ...prev,
        bookmarks: [
          {
            id: `bm-${surah.number}-${ayahNumberInSurah}`,
            surahNumber: surah.number,
            surahName: surah.englishName,
            ayahNumber: ayahNumberInSurah,
            ayahTextSnippet: text,
            createdAt: new Date().toISOString(),
          },
          ...prev.bookmarks,
        ],
      };
    });
  };

  const updateLastRead = (surahNumber: number, ayahNumber: number, page: number) => {
    setState((prev) => ({
      ...prev,
      lastRead: {
        surahNumber,
        ayahNumber,
        page,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const saveAlarm = (alarm: AlarmItem) => {
    setState((prev) => {
      const exists = prev.alarms.some((a) => a.id === alarm.id);
      return {
        ...prev,
        alarms: exists
          ? prev.alarms.map((a) => (a.id === alarm.id ? alarm : a))
          : [...prev.alarms, alarm],
      };
    });
  };

  const toggleAlarm = (id: string) => {
    setState((prev) => ({
      ...prev,
      alarms: prev.alarms.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)),
    }));
  };

  const deleteAlarm = (id: string) => {
    setState((prev) => ({
      ...prev,
      alarms: prev.alarms.filter((a) => a.id !== id),
    }));
  };

  const updatePrayerLog = (entry: PrayerLogEntry) => {
    setState((prev) => ({
      ...prev,
      prayerLogs: {
        ...prev.prayerLogs,
        [entry.date]: entry,
      },
    }));
  };

  const addStudySession = (session: StudySession) => {
    setState((prev) => ({
      ...prev,
      studySessions: [session, ...prev.studySessions],
    }));
  };

  const toggleStudySession = (id: string) => {
    setState((prev) => ({
      ...prev,
      studySessions: prev.studySessions.map((s) =>
        s.id === id ? { ...s, completed: !s.completed } : s
      ),
    }));
  };

  const deleteStudySession = (id: string) => {
    setState((prev) => ({
      ...prev,
      studySessions: prev.studySessions.filter((s) => s.id !== id),
    }));
  };

  const updateStudyNotes = (track: StudyTrackKey, notes: string) => {
    setState((prev) => ({
      ...prev,
      studyNotes: {
        ...prev.studyNotes,
        [track]: notes,
      },
    }));
  };

  const saveVideo = (video: VideoProject) => {
    setState((prev) => {
      const exists = prev.videos.some((v) => v.id === video.id);
      return {
        ...prev,
        videos: exists
          ? prev.videos.map((v) => (v.id === video.id ? video : v))
          : [video, ...prev.videos],
      };
    });
  };

  const deleteVideo = (id: string) => {
    setState((prev) => ({
      ...prev,
      videos: prev.videos.filter((v) => v.id !== id),
    }));
  };

  const navigateTo = (next: AppScreen) => {
    setScreen(next);
    setShowMobileMore(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (showSplash) {
    return (
      <div
        onClick={() => setShowSplash(false)}
        className="min-h-screen bg-white dark:bg-[#0B120E] flex flex-col items-center justify-center p-6 text-center cursor-pointer"
      >
        <img
          src={LOGO_PATH}
          alt="My Personal Development & Qur'an Companion Logo"
          className="w-24 h-24 rounded-2xl mb-5"
        />
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white max-w-sm">
          My Personal Development & Qur'an Companion
        </h1>
        <p className="text-sm font-medium text-[#15964F] dark:text-[#22C56A] mt-2">
          Plan · Learn · Worship · Achieve
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex overflow-x-hidden bg-[#F8FAF9] dark:bg-[#0B120E] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] z-30">
        <div className="h-16 px-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <img
            src={LOGO_PATH}
            alt="App Logo"
            className="w-9 h-9 rounded-xl shrink-0"
          />
          <span className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
            Qur'an Companion
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#15964F] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Column */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Bar (3-zone contract) */}
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#121C16]/95 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={LOGO_PATH}
              alt="App Logo"
              className="w-7 h-7 rounded-lg md:hidden shrink-0"
            />
            <span className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {currentNavMeta.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                Offline
              </span>
            )}
            <PWAInstallButton />
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-32 md:pb-24">
          {screen === 'home' && (
            <HomeDashboardView
              now={now}
              timeFormat={state.settings.timeFormat}
              timetable={state.timetable}
              completedActivityKeys={state.completedActivityKeys}
              alarms={state.alarms}
              onToggleActivityComplete={toggleActivityComplete}
              onNavigate={navigateTo}
            />
          )}

          {screen === 'timetable' && (
            <TimetableView
              timetable={state.timetable}
              completedActivityKeys={state.completedActivityKeys}
              timeFormat={state.settings.timeFormat}
              onToggleComplete={toggleActivityComplete}
              onSaveActivity={saveActivity}
              onDeleteActivity={deleteActivity}
              onResetTimetableToPdf={() =>
                setState((prev) => ({ ...prev, timetable: DEFAULT_TIMETABLE }))
              }
            />
          )}

          {screen === 'quran' && (
            <QuranReaderView
              quranData={quranData}
              isLoadingQuran={isLoadingQuran}
              quranError={quranError}
              bookmarks={state.bookmarks}
              lastRead={state.lastRead}
              fontSize={state.settings.quranFontSize}
              defaultReciterId={state.settings.defaultReciterId}
              onUpdateFontSize={(quranFontSize) =>
                setState((prev) => ({ ...prev, settings: { ...prev.settings, quranFontSize } }))
              }
              onToggleBookmark={toggleBookmark}
              onUpdateLastRead={updateLastRead}
              onOpenReciters={() => navigateTo('reciters')}
            />
          )}

          {screen === 'reciters' && (
            <RecitersDownloadView
              surahs={quranData?.surahs ?? []}
              defaultReciterId={state.settings.defaultReciterId}
              onSelectDefaultReciter={(defaultReciterId) =>
                setState((prev) => ({ ...prev, settings: { ...prev.settings, defaultReciterId } }))
              }
            />
          )}

          {screen === 'alarms' && (
            <AlarmsNotificationsView
              alarms={state.alarms}
              notificationSettings={state.settings.notifications}
              timeFormat={state.settings.timeFormat}
              defaultAlarmSound={state.settings.alarmSound}
              onSaveAlarm={saveAlarm}
              onToggleAlarm={toggleAlarm}
              onDeleteAlarm={deleteAlarm}
              onUpdateNotifications={(notifications) =>
                setState((prev) => ({ ...prev, settings: { ...prev.settings, notifications } }))
              }
              onTestAlarmModal={triggerTestAlarm}
            />
          )}

          {screen === 'tahajjud' && (
            <TahajjudTrackerView
              tahajjud={state.tahajjud}
              timeFormat={state.settings.timeFormat}
              referenceDateKey={todayDateKey}
              onUpdateTahajjud={(tahajjud) => setState((prev) => ({ ...prev, tahajjud }))}
            />
          )}

          {screen === 'prayers' && (
            <PrayerQuranTrackerView
              prayerLogs={state.prayerLogs}
              prayerSettings={state.prayerSettings}
              timeFormat={state.settings.timeFormat}
              onUpdateLog={updatePrayerLog}
              onUpdateSettings={(prayerSettings) =>
                setState((prev) => ({ ...prev, prayerSettings }))
              }
            />
          )}

          {screen === 'study' && (
            <StudyTrackerView
              sessions={state.studySessions}
              studyNotes={state.studyNotes}
              referenceDateKey={todayDateKey}
              onAddSession={addStudySession}
              onToggleSession={toggleStudySession}
              onDeleteSession={deleteStudySession}
              onUpdateNotes={updateStudyNotes}
            />
          )}

          {screen === 'video' && (
            <VideoSocialPlannerView
              videos={state.videos}
              socialAccounts={state.socialAccounts}
              onSaveVideo={saveVideo}
              onDeleteVideo={deleteVideo}
              onUpdateAccounts={(socialAccounts) =>
                setState((prev) => ({ ...prev, socialAccounts }))
              }
            />
          )}

          {screen === 'progress' && (
            <ProgressView
              state={state}
              referenceDateKey={todayDateKey}
              onToggleWeeklyChecklist={(id) =>
                setState((prev) => ({
                  ...prev,
                  weeklyChecklist: {
                    ...prev.weeklyChecklist,
                    [id]: !prev.weeklyChecklist[id],
                  },
                }))
              }
            />
          )}

          {screen === 'settings' && (
            <SettingsBackupView
              state={state}
              onUpdateSettings={(settings) => setState((prev) => ({ ...prev, settings }))}
              onRestoreFullState={(restored) => setState(restored)}
              onFactoryReset={() => setState(DEFAULT_APP_STATE)}
              onOpenReciters={() => navigateTo('reciters')}
            />
          )}
        </main>
      </div>

      {/* Persistent Audio Player */}
      <QuranAudioPlayerBar surahs={quranData?.surahs ?? []} />

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#121C16]/95 backdrop-blur-md grid grid-cols-5 items-center">
        {(
          [
            { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
            { id: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-5 h-5" /> },
            { id: 'quran', label: "Qur'an", icon: <BookOpen className="w-5 h-5" /> },
            { id: 'progress', label: 'Progress', icon: <BarChart3 className="w-5 h-5" /> },
          ] as { id: AppScreen; label: string; icon: React.ReactNode }[]
        ).map((tab) => {
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => navigateTo(tab.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 ${
                active ? 'text-[#15964F] dark:text-[#22C56A]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {tab.icon}
              <span className="text-[11px] font-medium">{tab.label}</span>
            </button>
          );
        })}

        <button
          onClick={() => setShowMobileMore((v) => !v)}
          className={`h-full flex flex-col items-center justify-center gap-0.5 ${
            showMobileMore ||
            ['reciters', 'alarms', 'tahajjud', 'prayers', 'study', 'video', 'settings'].includes(
              screen
            )
              ? 'text-[#15964F] dark:text-[#22C56A]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[11px] font-medium">More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {showMobileMore && (
        <div
          onClick={() => setShowMobileMore(false)}
          className="md:hidden fixed inset-0 z-50 bg-black/50 flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-white dark:bg-[#121C16] border-t border-slate-200 dark:border-slate-800 p-5 pb-8 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">All Sections</h2>
              <button
                onClick={() => setShowMobileMore(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {NAV_ITEMS.filter((i) => !['home', 'timetable', 'quran', 'progress'].includes(i.id)).map(
                (item) => (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className={`rounded-xl border p-3 flex flex-col items-center justify-center gap-1.5 min-h-[72px] ${
                      screen === item.id
                        ? 'border-[#15964F] bg-[#15964F]/10 text-[#15964F]'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {item.icon}
                    <span className="text-xs font-medium text-center">{item.label}</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Active Snoozed Alarm Banner */}
      {snoozedAlarm && !ringingAlarm && (
        <div className="fixed top-16 right-4 z-40 rounded-2xl border border-[#15964F] bg-white dark:bg-[#121C16] px-4 py-2.5 shadow-lg flex items-center gap-3 max-w-[calc(100vw-2rem)]">
          <AlarmClock className="w-4 h-4 text-[#15964F] shrink-0" />
          <div className="min-w-0 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white truncate">
              Snoozed: {snoozedAlarm.alarm.label}
            </p>
            <p className="text-slate-500 font-mono-num">
              Ringing in {Math.max(1, Math.ceil((snoozedAlarm.triggerAtMs - now.getTime()) / 60000))} min
            </p>
          </div>
          <button
            onClick={() => {
              snoozedAlarmRef.current = null;
              setSnoozedAlarm(null);
            }}
            className="text-xs font-semibold text-red-600 hover:underline shrink-0 px-1"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Active Ringing Alarm Modal */}
      {ringingAlarm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#121C16] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-[#15964F] text-white flex items-center justify-center mx-auto">
              <AlarmClock className="w-8 h-8" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#15964F] dark:text-[#22C56A]">
                Scheduled Alarm
              </p>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {ringingAlarm.label}
              </h2>
              <p className="text-lg font-mono-num text-slate-500 mt-1">{ringingAlarm.time}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => snoozeRingingAlarm(5)}
                className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100"
              >
                Snooze 5 min
              </button>
              <button
                onClick={dismissRingingAlarm}
                className="min-h-[48px] rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-semibold"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white text-slate-900 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 p-6 space-y-3">
            <h1 className="text-lg font-bold text-[#15964F]">
              My Personal Development &amp; Qur&apos;an Companion
            </h1>
            <p className="text-sm text-slate-600">
              Something interrupted loading on this device: {this.state.error.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] text-white text-sm font-medium"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <QuranAudioProvider>
        <AppShell />
      </QuranAudioProvider>
    </AppErrorBoundary>
  );
}
