import React, { useMemo } from 'react';
import {
  AlarmClock,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  Moon,
  Settings,
  Sparkles,
  Video,
} from 'lucide-react';
import { WEEKDAYS } from '../data/timetableData';
import type { AlarmItem, AppScreen, TimetableActivity } from '../types';
import {
  formatClock,
  formatCountdownMinutes,
  formatTimeString,
  getTodayDateKey,
  getWeekdayKey,
  parseTimeToMinutes,
} from '../utils/timeUtils';

interface HomeDashboardViewProps {
  now: Date;
  timeFormat: '12h' | '24h';
  timetable: TimetableActivity[];
  completedActivityKeys: Record<string, boolean>;
  alarms: AlarmItem[];
  onToggleActivityComplete: (dateKey: string, activityId: string) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  now,
  timeFormat,
  timetable,
  completedActivityKeys,
  alarms,
  onToggleActivityComplete,
  onNavigate,
}) => {
  const todayKey = getTodayDateKey(now);
  const weekdayKey = getWeekdayKey(now);
  const weekdayMeta = WEEKDAYS.find((w) => w.key === weekdayKey)!;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const todaysActivities = useMemo(() => {
    return timetable
      .filter((a) => a.day === weekdayKey)
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
  }, [timetable, weekdayKey]);

  const completedCount = todaysActivities.filter(
    (a) => completedActivityKeys[`${todayKey}:${a.id}`]
  ).length;
  const totalCount = todaysActivities.length;
  const pendingCount = totalCount - completedCount;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const ongoingActivity = useMemo(() => {
    return todaysActivities.find((a) => {
      const start = parseTimeToMinutes(a.startTime);
      const end = parseTimeToMinutes(a.endTime);
      return currentMinutes >= start && currentMinutes < end;
    });
  }, [todaysActivities, currentMinutes]);

  const nextActivity = useMemo(() => {
    return todaysActivities.find((a) => parseTimeToMinutes(a.startTime) > currentMinutes) || null;
  }, [todaysActivities, currentMinutes]);

  const nextAlarm = useMemo(() => {
    const enabled = alarms.filter((a) => a.enabled);
    if (enabled.length === 0) return null;
    // Check today's remaining alarms first, then next days
    const todayEnabled = enabled
      .filter((a) => a.days.includes(weekdayKey) && parseTimeToMinutes(a.time) > currentMinutes)
      .sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time));
    if (todayEnabled.length > 0) {
      return {
        alarm: todayEnabled[0],
        minutesUntil: parseTimeToMinutes(todayEnabled[0].time) - currentMinutes,
        dayLabel: 'Today',
      };
    }
    const dayOrder = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const todayIdx = now.getDay();
    for (let offset = 1; offset <= 7; offset++) {
      const targetDay = dayOrder[(todayIdx + offset) % 7] as typeof weekdayKey;
      const matches = enabled
        .filter((a) => a.days.includes(targetDay))
        .sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time));
      if (matches.length > 0) {
        const mins = offset * 1440 - currentMinutes + parseTimeToMinutes(matches[0].time);
        const dayName = WEEKDAYS.find((w) => w.key === targetDay)?.short || '';
        return { alarm: matches[0], minutesUntil: mins, dayLabel: dayName };
      }
    }
    return null;
  }, [alarms, weekdayKey, currentMinutes, now]);

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (completionPct / 100) * ringCircumference;

  const quickActions: { screen: AppScreen; label: string; icon: React.ReactNode }[] = [
    { screen: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-5 h-5" /> },
    { screen: 'quran', label: "Al-Qur'an", icon: <BookOpen className="w-5 h-5" /> },
    { screen: 'alarms', label: 'Alarms', icon: <AlarmClock className="w-5 h-5" /> },
    { screen: 'tahajjud', label: 'Tahajjud', icon: <Moon className="w-5 h-5" /> },
    { screen: 'prayers', label: 'Prayers', icon: <Sparkles className="w-5 h-5" /> },
    { screen: 'study', label: 'Study', icon: <Code2 className="w-5 h-5" /> },
    { screen: 'video', label: 'Video Plan', icon: <Video className="w-5 h-5" /> },
    { screen: 'progress', label: 'Progress', icon: <BarChart3 className="w-5 h-5" /> },
    { screen: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Summary Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Live Clock, Next Activity & Next Alarm */}
        <div className="lg:col-span-7 rounded-2xl bg-[#15964F] text-white p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-emerald-100">
                {now.toLocaleDateString(undefined, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}{' '}
                · {weekdayMeta.hausa}
              </p>
              <p className="text-3xl sm:text-4xl font-bold font-mono-num tracking-tight mt-1">
                {formatClock(now, timeFormat)}
              </p>
              <p className="text-xs text-emerald-100 mt-1">{weekdayMeta.theme}</p>
            </div>

            {nextAlarm && (
              <button
                onClick={() => onNavigate('alarms')}
                className="text-left rounded-xl bg-[#0E6F3A] hover:bg-[#0B5A2E] px-4 py-3 transition-colors min-h-[44px] max-w-full min-w-0"
              >
                <p className="text-xs text-emerald-100">Next Alarm · {nextAlarm.dayLabel}</p>
                <p className="text-sm font-semibold mt-0.5 tabular-nums truncate">
                  {formatTimeString(nextAlarm.alarm.time, timeFormat)} · {nextAlarm.alarm.label}
                </p>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/10 p-4">
              <p className="text-xs text-emerald-100">Ongoing Activity</p>
              {ongoingActivity ? (
                <>
                  <p className="text-sm font-semibold mt-1 line-clamp-2">{ongoingActivity.title}</p>
                  <p className="text-xs text-emerald-100 mt-1 font-mono-num">
                    {formatTimeString(ongoingActivity.startTime, timeFormat)} –{' '}
                    {formatTimeString(ongoingActivity.endTime, timeFormat)}
                  </p>
                </>
              ) : (
                <p className="text-sm font-medium mt-1 text-emerald-50">
                  No scheduled block at this minute
                </p>
              )}
            </div>

            <div className="rounded-xl bg-white/10 p-4">
              <p className="text-xs text-emerald-100">Next Activity</p>
              {nextActivity ? (
                <>
                  <p className="text-sm font-semibold mt-1 line-clamp-2">{nextActivity.title}</p>
                  <p className="text-xs text-emerald-100 mt-1 font-mono-num">
                    {formatTimeString(nextActivity.startTime, timeFormat)} (
                    {formatCountdownMinutes(parseTimeToMinutes(nextActivity.startTime) - currentMinutes)})
                  </p>
                </>
              ) : (
                <p className="text-sm font-medium mt-1 text-emerald-50">
                  All scheduled blocks for today have passed
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Today's Completion Progress */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Today's Progress</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedCount}/{totalCount} blocks
            </span>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative w-28 h-28 shrink-0">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="9"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="#15964F"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold font-mono-num text-slate-900 dark:text-white">
                  {completionPct}%
                </span>
              </div>
            </div>

            <div className="space-y-2.5 flex-1 min-w-0">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Tasks Done</span>
                <span className="font-bold font-mono-num text-[#15964F] dark:text-[#22C56A]">
                  {completedCount}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Pending</span>
                <span className="font-bold font-mono-num text-slate-900 dark:text-white">
                  {pendingCount}
                </span>
              </div>
              <button
                onClick={() => onNavigate('timetable')}
                className="w-full min-h-[44px] mt-1 px-4 py-2 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium transition-colors"
              >
                View Today's Timetable
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Access */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Quick Access</h2>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 sm:gap-2.5">
          {quickActions.map((item) => (
            <button
              key={item.screen}
              onClick={() => onNavigate(item.screen)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-2.5 sm:p-3 hover:border-[#15964F] transition-colors flex flex-col items-center justify-center gap-1.5 min-h-[74px] min-w-0"
            >
              <span className="text-[#15964F] dark:text-[#22C56A]">{item.icon}</span>
              <span className="text-[11px] sm:text-xs font-medium text-slate-800 dark:text-slate-200 truncate max-w-full">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Today's Activities List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Today's Schedule ({weekdayMeta.label} · {weekdayMeta.hausa})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any block to mark it completed. Prayer times follow your local Azan.
            </p>
          </div>
          <button
            onClick={() => onNavigate('timetable')}
            className="text-xs font-semibold text-[#15964F] dark:text-[#22C56A] hover:underline shrink-0 min-h-[40px] px-2"
          >
            Edit Schedule
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {todaysActivities.map((act) => {
            const isDone = !!completedActivityKeys[`${todayKey}:${act.id}`];
            const start = parseTimeToMinutes(act.startTime);
            const end = parseTimeToMinutes(act.endTime);
            const isOngoing = currentMinutes >= start && currentMinutes < end;
            const isPast = currentMinutes >= end;

            const statusLabel = isDone
              ? 'Completed'
              : isOngoing
              ? 'Ongoing'
              : isPast
              ? 'Passed'
              : 'Upcoming';

            return (
              <button
                key={act.id}
                onClick={() => onToggleActivityComplete(todayKey, act.id)}
                className={`w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors min-h-[60px] ${
                  isOngoing ? 'bg-[#15964F]/5 dark:bg-[#22C56A]/10' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-[#15964F] dark:text-[#22C56A]" />
                    ) : isOngoing ? (
                      <Clock className="w-5 h-5 text-[#15964F] dark:text-[#22C56A]" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        isDone
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {act.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {formatTimeString(act.startTime, timeFormat)} –{' '}
                      {formatTimeString(act.endTime, timeFormat)}
                      {act.subtitle ? ` · ${act.subtitle}` : ''}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-xs font-medium shrink-0 ${
                    isDone || isOngoing
                      ? 'text-[#15964F] dark:text-[#22C56A]'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {statusLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
