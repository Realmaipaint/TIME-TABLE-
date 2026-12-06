import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Circle, Moon, Plus, Sparkles } from 'lucide-react';
import { WEEKDAYS } from '../data/timetableData';
import type { PrayerLogEntry, PrayerName, PrayerSettings, TahajjudState, WeekdayKey } from '../types';
import {
  formatTimeString,
  getMonthPrefix,
  getStartOfWeekDates,
  getTodayDateKey,
} from '../utils/timeUtils';

interface TahajjudTrackerViewProps {
  tahajjud: TahajjudState;
  timeFormat: '12h' | '24h';
  referenceDateKey?: string;
  onUpdateTahajjud: (next: TahajjudState) => void;
}

export const TahajjudTrackerView: React.FC<TahajjudTrackerViewProps> = ({
  tahajjud,
  timeFormat,
  referenceDateKey,
  onUpdateTahajjud,
}) => {
  const [extraNote, setExtraNote] = useState('');
  const activeDate = useMemo(
    () => (referenceDateKey ? new Date(`${referenceDateKey}T12:00:00`) : new Date()),
    [referenceDateKey]
  );
  const weekDates = useMemo(() => getStartOfWeekDates(activeDate), [activeDate]);
  const monthPrefix = useMemo(() => getMonthPrefix(activeDate), [activeDate]);

  const weekdayDateMap = useMemo(() => {
    const order: WeekdayKey[] = [
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
      'sunday',
    ];
    const m: Record<WeekdayKey, string> = {} as Record<WeekdayKey, string>;
    order.forEach((k, idx) => {
      m[k] = weekDates[idx];
    });
    return m;
  }, [weekDates]);

  const weeklyCompletedCount = tahajjud.configuredDays.filter((d) =>
    tahajjud.completedDates.includes(weekdayDateMap[d])
  ).length;

  const monthlyCount =
    tahajjud.completedDates.filter((d) => d.startsWith(monthPrefix)).length +
    tahajjud.extraSessions.filter((s) => s.date.startsWith(monthPrefix)).length;

  const toggleConfiguredDay = (day: WeekdayKey) => {
    const exists = tahajjud.configuredDays.includes(day);
    if (exists) {
      if (tahajjud.configuredDays.length <= 1) return;
      onUpdateTahajjud({
        ...tahajjud,
        configuredDays: tahajjud.configuredDays.filter((d) => d !== day),
      });
    } else {
      if (tahajjud.configuredDays.length >= 3) {
        onUpdateTahajjud({
          ...tahajjud,
          configuredDays: [...tahajjud.configuredDays.slice(1), day],
        });
      } else {
        onUpdateTahajjud({
          ...tahajjud,
          configuredDays: [...tahajjud.configuredDays, day],
        });
      }
    }
  };

  const toggleDateDone = (dateStr: string) => {
    const exists = tahajjud.completedDates.includes(dateStr);
    onUpdateTahajjud({
      ...tahajjud,
      completedDates: exists
        ? tahajjud.completedDates.filter((d) => d !== dateStr)
        : [...tahajjud.completedDates, dateStr],
    });
  };

  const addExtraSession = (e: React.FormEvent) => {
    e.preventDefault();
    const today = getTodayDateKey();
    onUpdateTahajjud({
      ...tahajjud,
      extraSessions: [
        { id: `ex-${Date.now()}`, date: today, note: extraNote.trim() || 'Additional Tahajjud session' },
        ...tahajjud.extraSessions,
      ],
    });
    setExtraNote('');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="rounded-2xl bg-[#15964F] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-emerald-100">Tahajjud sau uku a mako · Configurable 3 Nights/Week</p>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Moon className="w-6 h-6" />
            Tahajjud Tracker
          </h1>
          <p className="text-sm text-emerald-50">
            Target time: {formatTimeString(tahajjud.targetTime, timeFormat)} · Sleep early (9:00–9:30 PM) before Tahajjud nights.
          </p>
        </div>

        <div className="rounded-xl bg-white/15 px-5 py-3 text-center shrink-0">
          <p className="text-3xl font-bold font-mono-num">
            {weeklyCompletedCount} / {tahajjud.configuredDays.length}
          </p>
          <p className="text-xs text-emerald-100">This Week · {monthlyCount} this month</p>
        </div>
      </div>

      {/* Configure 3 Days & Time */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Select Your 3 Weekly Tahajjud Days
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pre-configured from your PDF (Talata, Juma'a, Asabar). Tap any weekday to adjust.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-500">Target Time</label>
            <input
              type="time"
              value={tahajjud.targetTime}
              onChange={(e) => onUpdateTahajjud({ ...tahajjud, targetTime: e.target.value })}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
            />
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {WEEKDAYS.map((w) => {
            const active = tahajjud.configuredDays.includes(w.key);
            return (
              <button
                key={w.key}
                onClick={() => toggleConfiguredDay(w.key)}
                className={`min-h-[50px] min-w-0 rounded-xl border px-1 py-2 text-center transition-colors ${
                  active
                    ? 'bg-[#15964F] border-[#15964F] text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#15964F]'
                }`}
              >
                <span className="block text-[11px] sm:text-xs font-bold">{w.short}</span>
                <span className={`hidden sm:block text-[11px] truncate ${active ? 'text-emerald-100' : 'text-slate-400'}`}>
                  {w.hausa}
                </span>
                <span className={`sm:hidden block text-[10px] truncate ${active ? 'text-emerald-100' : 'text-slate-400'}`}>
                  {w.hausa.slice(0, 3)}
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 min-h-[44px]">
          <span className="text-sm text-slate-700 dark:text-slate-200">
            Enable Tahajjud reminder notification
          </span>
          <input
            type="checkbox"
            checked={tahajjud.reminderEnabled}
            onChange={(e) => onUpdateTahajjud({ ...tahajjud, reminderEnabled: e.target.checked })}
            className="w-5 h-5 accent-[#15964F]"
          />
        </label>
      </div>

      {/* This Week's Scheduled Sessions */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] divide-y divide-slate-100 dark:divide-slate-800">
        <div className="px-5 py-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            This Week's Scheduled Tahajjud Nights
          </h2>
        </div>
        {tahajjud.configuredDays.map((day) => {
          const meta = WEEKDAYS.find((w) => w.key === day)!;
          const dateStr = weekdayDateMap[day];
          const done = tahajjud.completedDates.includes(dateStr);
          return (
            <button
              key={day}
              onClick={() => toggleDateDone(dateStr)}
              className="w-full text-left px-5 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-900/40 min-h-[60px]"
            >
              <div className="flex items-center gap-3">
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-[#15964F] dark:text-[#22C56A]" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {meta.label} ({meta.hausa}) — {formatTimeString(tahajjud.targetTime, timeFormat)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">{dateStr}</p>
                </div>
              </div>
              <span className={`text-xs font-medium ${done ? 'text-[#15964F]' : 'text-slate-400'}`}>
                {done ? 'Completed' : 'Tap to complete'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Log Extra Session */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Record Additional Tahajjud Session
        </h2>
        <form onSubmit={addExtraSession} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={extraNote}
            onChange={(e) => setExtraNote(e.target.value)}
            placeholder="Optional note (e.g., 4 rak'ats + Witr + Du'a)..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium shrink-0"
          >
            <Plus className="w-4 h-4" />
            Log Session
          </button>
        </form>

        {tahajjud.extraSessions.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {tahajjud.extraSessions.slice(0, 6).map((s) => (
              <div key={s.id} className="flex items-center justify-between text-xs py-1">
                <span className="text-slate-700 dark:text-slate-200">{s.note}</span>
                <span className="font-mono-num text-slate-500">{s.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface PrayerQuranTrackerViewProps {
  prayerLogs: Record<string, PrayerLogEntry>;
  prayerSettings: PrayerSettings;
  timeFormat: '12h' | '24h';
  onUpdateLog: (entry: PrayerLogEntry) => void;
  onUpdateSettings: (settings: PrayerSettings) => void;
}

const PRAYERS: { name: PrayerName; hausa: string }[] = [
  { name: 'Fajr', hausa: 'Asuba' },
  { name: 'Dhuhr', hausa: 'Azahar' },
  { name: 'Asr', hausa: "La'asar" },
  { name: 'Maghrib', hausa: 'Magariba' },
  { name: 'Isha', hausa: "Isha'i" },
];

export const PrayerQuranTrackerView: React.FC<PrayerQuranTrackerViewProps> = ({
  prayerLogs,
  prayerSettings,
  timeFormat,
  onUpdateLog,
  onUpdateSettings,
}) => {
  const [selectedDate, setSelectedDate] = useState(getTodayDateKey());
  const [editingTimes, setEditingTimes] = useState(false);

  const currentLog: PrayerLogEntry = prayerLogs[selectedDate] || {
    date: selectedDate,
    prayers: { Fajr: false, Dhuhr: false, Asr: false, Maghrib: false, Isha: false },
    quranMinutes: 0,
    quranPages: 0,
    quranCompleted: false,
  };

  const completedPrayers = PRAYERS.filter((p) => currentLog.prayers[p.name]).length;

  const togglePrayer = (p: PrayerName) => {
    onUpdateLog({
      ...currentLog,
      prayers: {
        ...currentLog.prayers,
        [p]: !currentLog.prayers[p],
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Prayer & Daily Qur'an Tracker
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Prayers follow your local Azan times. Edit your prayer times manually below.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-sm font-mono-num"
          />
          <button
            onClick={() => setEditingTimes((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-sm font-medium hover:border-[#15964F]"
          >
            {editingTimes ? 'Done Editing Times' : 'Edit Azan Times'}
          </button>
        </div>
      </div>

      {/* Summary & Daily Prayers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#15964F]" />
              Five Daily Prayers ({completedPrayers}/5)
            </h2>
            <span className="text-xs font-mono-num text-slate-500">{selectedDate}</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {PRAYERS.map((p) => {
              const done = currentLog.prayers[p.name];
              const timeVal = prayerSettings.manualTimes[p.name];
              return (
                <div
                  key={p.name}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <button
                    onClick={() => togglePrayer(p.name)}
                    className="flex items-center gap-3 text-left flex-1 min-h-[44px]"
                  >
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-[#15964F] dark:text-[#22C56A] shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {p.name} ({p.hausa})
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        {timeVal ? formatTimeString(timeVal, timeFormat) : 'Manual time not set'}
                      </p>
                    </div>
                  </button>

                  {editingTimes ? (
                    <input
                      type="time"
                      value={timeVal}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...prayerSettings,
                          manualTimes: {
                            ...prayerSettings.manualTimes,
                            [p.name]: e.target.value,
                          },
                        })
                      }
                      className="min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-mono-num"
                    />
                  ) : (
                    <span className={`text-xs font-medium ${done ? 'text-[#15964F]' : 'text-slate-400'}`}>
                      {done ? 'Prayed' : 'Pending'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Qur'an Reading Log */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#15964F]" />
            Daily Qur'an Reading
          </h2>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 min-h-[52px]">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Completed today's Qur'an reading
            </span>
            <input
              type="checkbox"
              checked={currentLog.quranCompleted}
              onChange={(e) =>
                onUpdateLog({ ...currentLog, quranCompleted: e.target.checked })
              }
              className="w-5 h-5 accent-[#15964F]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Pages Read</label>
              <input
                type="number"
                min={0}
                value={currentLog.quranPages}
                onChange={(e) =>
                  onUpdateLog({
                    ...currentLog,
                    quranPages: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Minutes</label>
              <input
                type="number"
                min={0}
                value={currentLog.quranMinutes}
                onChange={(e) =>
                  onUpdateLog({
                    ...currentLog,
                    quranMinutes: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <label className="block text-xs font-medium text-slate-500">Location / Azan Source Note</label>
            <input
              type="text"
              value={prayerSettings.locationNote}
              onChange={(e) =>
                onUpdateSettings({ ...prayerSettings, locationNote: e.target.value })
              }
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
            />
            <label className="flex items-center justify-between min-h-[40px]">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Enable local prayer-time reminders
              </span>
              <input
                type="checkbox"
                checked={prayerSettings.remindersEnabled}
                onChange={(e) =>
                  onUpdateSettings({ ...prayerSettings, remindersEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#15964F]"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
