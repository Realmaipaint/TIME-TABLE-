import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Info,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  PDF_KNOWN_CONSTRAINTS,
  SCHEDULE_PRINCIPLES,
  WEEKDAYS,
} from '../data/timetableData';
import type { ActivityCategory, TimetableActivity, WeekdayKey } from '../types';
import {
  formatTimeString,
  getTodayDateKey,
  getWeekdayKey,
  parseTimeToMinutes,
} from '../utils/timeUtils';

interface TimetableViewProps {
  timetable: TimetableActivity[];
  completedActivityKeys: Record<string, boolean>;
  timeFormat: '12h' | '24h';
  onToggleComplete: (dateKey: string, activityId: string) => void;
  onSaveActivity: (activity: TimetableActivity) => void;
  onDeleteActivity: (activityId: string) => void;
  onResetTimetableToPdf: () => void;
}

const CATEGORIES: { value: ActivityCategory; label: string }[] = [
  { value: 'worship', label: 'Worship / Prayer' },
  { value: 'quran', label: "Al-Qur'an" },
  { value: 'lecture', label: 'Lecture' },
  { value: 'study', label: 'Study / Revision' },
  { value: 'programming', label: 'Programming' },
  { value: 'work', label: 'Work (Aiki)' },
  { value: 'video', label: 'Video Creation' },
  { value: 'social', label: 'Social / WhatsApp' },
  { value: 'rest', label: 'Meals & Rest' },
];

export const TimetableView: React.FC<TimetableViewProps> = ({
  timetable,
  completedActivityKeys,
  timeFormat,
  onToggleComplete,
  onSaveActivity,
  onDeleteActivity,
  onResetTimetableToPdf,
}) => {
  const todayWeekday = getWeekdayKey();
  const todayDateKey = getTodayDateKey();
  const [selectedDay, setSelectedDay] = useState<WeekdayKey>(todayWeekday);
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [showPdfGuide, setShowPdfGuide] = useState(false);

  // Add / Edit Modal
  const [editing, setEditing] = useState<TimetableActivity | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetPdf, setConfirmResetPdf] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const dayActivities = useMemo(() => {
    return timetable
      .filter((a) => a.day === selectedDay)
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
  }, [timetable, selectedDay]);

  const selectedDayMeta = WEEKDAYS.find((w) => w.key === selectedDay)!;

  const openCreateModal = () => {
    setFormError(null);
    setIsCreating(true);
    setEditing({
      id: `custom-${Date.now()}`,
      day: selectedDay,
      startTime: '09:00',
      endTime: '10:00',
      title: '',
      subtitle: '',
      category: 'study',
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    if (parseTimeToMinutes(editing.endTime) <= parseTimeToMinutes(editing.startTime)) {
      setFormError('End time must be later than start time.');
      return;
    }
    setFormError(null);
    onSaveActivity({
      ...editing,
      title: editing.title.trim(),
      subtitle: editing.subtitle?.trim() || undefined,
    });
    setEditing(null);
    setIsCreating(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Personal Development Timetable
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Source of truth from your Weekly Personal Development Timetable PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              onClick={() => setViewMode('daily')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'daily'
                  ? 'bg-white dark:bg-[#121C16] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Daily View
            </button>
            <button
              onClick={() => setViewMode('weekly')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'weekly'
                  ? 'bg-white dark:bg-[#121C16] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Weekly Overview
            </button>
          </div>

          <button
            onClick={() => setShowPdfGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] text-xs font-medium hover:border-[#15964F]"
          >
            <Info className="w-4 h-4 text-[#15964F]" />
            Routine Rules
          </button>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Activity
          </button>
        </div>
      </div>

      {/* PDF Guide / Constraints & Principles */}
      {showPdfGuide && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Fixed Routine Constraints & 7 Schedule Principles
            </h2>
            <button
              onClick={() => setShowPdfGuide(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {PDF_KNOWN_CONSTRAINTS.map((c) => (
              <div key={c.label} className="rounded-xl bg-slate-50 dark:bg-slate-900/50 p-3.5">
                <p className="text-xs font-semibold text-[#15964F] dark:text-[#22C56A]">{c.label}</p>
                <p className="text-sm text-slate-800 dark:text-slate-200 mt-1">{c.value}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Ka'idojin bin jadawalin (Schedule Principles)
            </h3>
            <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-5">
              {SCHEDULE_PRINCIPLES.map((p) => (
                <li key={p.id}>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{p.hausa}</span> — {p.english}
                </li>
              ))}
            </ol>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {!confirmResetPdf ? (
              <button
                onClick={() => setConfirmResetPdf(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Default PDF Timetable
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-red-600">Restore original timetable?</span>
                <button
                  onClick={() => {
                    onResetTimetableToPdf();
                    setConfirmResetPdf(false);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold"
                >
                  Confirm Restore
                </button>
                <button
                  onClick={() => setConfirmResetPdf(false)}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DAILY VIEW */}
      {viewMode === 'daily' && (
        <div className="space-y-4">
          {/* Mon-Sun Selector */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {WEEKDAYS.map((w) => {
              const isSelected = w.key === selectedDay;
              const isToday = w.key === todayWeekday;
              return (
                <button
                  key={w.key}
                  onClick={() => setSelectedDay(w.key)}
                  className={`min-h-[54px] min-w-0 rounded-xl border px-1 py-2 text-center transition-colors flex flex-col items-center justify-center ${
                    isSelected
                      ? 'bg-[#15964F] border-[#15964F] text-white'
                      : 'bg-white dark:bg-[#121C16] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#15964F]'
                  }`}
                >
                  <span className="text-[11px] sm:text-xs font-bold leading-tight">{w.short}</span>
                  <span
                    className={`hidden sm:block text-[11px] truncate max-w-full ${
                      isSelected ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isToday ? 'Today' : w.hausa}
                  </span>
                  <span
                    className={`sm:hidden text-[10px] truncate max-w-full ${
                      isSelected ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isToday ? 'Yau' : w.hausa.slice(0, 3)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Day Header */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedDayMeta.label} ({selectedDayMeta.hausa})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{selectedDayMeta.theme}</p>
              </div>
              <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                {dayActivities.length} time blocks
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dayActivities.map((act) => {
                const isDone =
                  selectedDay === todayWeekday &&
                  !!completedActivityKeys[`${todayDateKey}:${act.id}`];

                return (
                  <div
                    key={act.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {selectedDay === todayWeekday && (
                        <button
                          onClick={() => onToggleComplete(todayDateKey, act.id)}
                          aria-label={`Toggle ${act.title}`}
                          className="mt-0.5 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-5 h-5 text-[#15964F] dark:text-[#22C56A]" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                          )}
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-mono-num font-semibold text-[#15964F] dark:text-[#22C56A]">
                          {formatTimeString(act.startTime, timeFormat)} –{' '}
                          {formatTimeString(act.endTime, timeFormat)} · {act.category}
                        </p>
                        <p
                          className={`text-sm font-semibold mt-0.5 ${
                            isDone
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {act.title}
                        </p>
                        {act.subtitle && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {act.subtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        onClick={() => {
                          setFormError(null);
                          setIsCreating(false);
                          setEditing({ ...act });
                        }}
                        aria-label={`Edit ${act.title}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      {confirmDeleteId === act.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              onDeleteActivity(act.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                          >
                            Delete
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(act.id)}
                          aria-label={`Delete ${act.title}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY OVERVIEW */}
      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {WEEKDAYS.map((w) => {
            const items = timetable
              .filter((a) => a.day === w.key)
              .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
            return (
              <div
                key={w.key}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] overflow-hidden flex flex-col"
              >
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {w.label} · {w.hausa}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{w.theme}</p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedDay(w.key);
                      setViewMode('daily');
                    }}
                    className="text-xs font-semibold text-[#15964F] dark:text-[#22C56A] hover:underline"
                  >
                    Open
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
                  {items.map((item) => (
                    <div key={item.id} className="px-4 py-2.5">
                      <p className="text-[11px] font-mono-num text-[#15964F] dark:text-[#22C56A]">
                        {formatTimeString(item.startTime, timeFormat)} –{' '}
                        {formatTimeString(item.endTime, timeFormat)}
                      </p>
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                        {item.title}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleFormSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121C16] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isCreating ? 'Add Timetable Activity' : 'Edit Timetable Activity'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Day
                </label>
                <select
                  value={editing.day}
                  onChange={(e) => setEditing({ ...editing, day: e.target.value as WeekdayKey })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B120E] text-sm"
                >
                  {WEEKDAYS.map((w) => (
                    <option key={w.key} value={w.key}>
                      {w.label} ({w.hausa})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={editing.startTime}
                    onChange={(e) => setEditing({ ...editing, startTime: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    required
                    value={editing.endTime}
                    onChange={(e) => setEditing({ ...editing, endTime: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Activity Title
                </label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="e.g., Revision Course 1"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Notes / Subtitle (Optional)
                </label>
                <input
                  type="text"
                  value={editing.subtitle || ''}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                  placeholder="Optional detail"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value as ActivityCategory })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B120E] text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium"
              >
                Save Activity
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
