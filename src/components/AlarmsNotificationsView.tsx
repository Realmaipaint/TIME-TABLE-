import React, { useEffect, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellRing,
  CheckCircle2,
  Info,
  Plus,
  ShieldCheck,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { WEEKDAYS } from '../data/timetableData';
import {
  playAlarmSoundOnce,
  requestBrowserNotifications,
  requestPersistentStorage,
  sendLocalBrowserNotification,
  stopAlarmLoop,
  unlockAlarmAudio,
} from '../services/alarmAudioService';
import type { AlarmItem, AlarmSoundId, NotificationSettings, WeekdayKey } from '../types';
import { formatTimeString } from '../utils/timeUtils';

interface AlarmsNotificationsViewProps {
  alarms: AlarmItem[];
  notificationSettings: NotificationSettings;
  timeFormat: '12h' | '24h';
  defaultAlarmSound: AlarmSoundId;
  onSaveAlarm: (alarm: AlarmItem) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onUpdateNotifications: (settings: NotificationSettings) => void;
  onTestAlarmModal: (alarm: AlarmItem) => void;
}

const SOUND_OPTIONS: { id: AlarmSoundId; label: string }[] = [
  { id: 'fajr_chime', label: 'Loud Fajr Dawn Chime (Long)' },
  { id: 'tahajjud_bell', label: 'Loud Tahajjud Sanctuary Bell (Long)' },
  { id: 'classic_tone', label: 'Loud Classic Alarm Ringtone (Long)' },
  { id: 'soft_pulse', label: 'Loud Hijaz Rising Chime (Long)' },
];

export const AlarmsNotificationsView: React.FC<AlarmsNotificationsViewProps> = ({
  alarms,
  notificationSettings,
  timeFormat,
  defaultAlarmSound,
  onSaveAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  onUpdateNotifications,
  onTestAlarmModal,
}) => {
  const [activeTab, setActiveTab] = useState<'alarms' | 'notifications'>('alarms');
  const [editing, setEditing] = useState<AlarmItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [permState, setPermState] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [storagePersisted, setStoragePersisted] = useState<boolean>(false);
  const [permFeedback, setPermFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (navigator.storage?.persisted) {
      void navigator.storage.persisted().then(setStoragePersisted);
    }
  }, []);

  const handleGrantPermissions = async () => {
    unlockAlarmAudio();
    const res = await requestBrowserNotifications();
    setPermState(res);
    const persisted = await requestPersistentStorage();
    setStoragePersisted(persisted);
    if (res === 'granted') {
      setPermFeedback('Notification permission and offline audio are enabled.');
    } else if (res === 'denied') {
      setPermFeedback(
        'Notifications are blocked by your browser. Tap the lock icon in your address bar to allow Notifications.'
      );
    } else if (res === 'unsupported') {
      setPermFeedback('System notifications are unavailable in this browser; in-app alarms still work.');
    }
  };

  const handleSendTestNotification = async () => {
    unlockAlarmAudio();
    if (permState !== 'granted') {
      const res = await requestBrowserNotifications();
      setPermState(res);
      if (res !== 'granted') {
        setPermFeedback('Please allow Notifications when prompted by your phone/browser.');
        return;
      }
    }
    const result = await sendLocalBrowserNotification(
      "My Personal Development & Qur'an Companion",
      'Test notification: Notifications are working on your device!'
    );
    if (result.sent) {
      playAlarmSoundOnce('fajr_chime');
      setPermFeedback('Test notification sent! Check your phone notification shade.');
    } else {
      setPermFeedback(result.reason || 'Could not display notification.');
    }
  };

  const openNewAlarm = () => {
    setEditing({
      id: `alm-${Date.now()}`,
      label: '',
      time: '06:00',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      enabled: true,
      sound: defaultAlarmSound,
      category: 'general',
    });
  };

  const toggleDayInEdit = (day: WeekdayKey) => {
    if (!editing) return;
    const exists = editing.days.includes(day);
    if (exists && editing.days.length <= 1) return;
    const nextDays = exists ? editing.days.filter((d) => d !== day) : [...editing.days, day];
    setEditing({ ...editing, days: nextDays });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.label.trim() || editing.days.length === 0) return;
    stopAlarmLoop();
    unlockAlarmAudio();
    onSaveAlarm({ ...editing, label: editing.label.trim() });
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Alarm Manager & Notifications
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Schedule audible alarms and lead-time reminders for prayers, Tahajjud, study, and work.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              onClick={() => setActiveTab('alarms')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === 'alarms'
                  ? 'bg-white dark:bg-[#121C16] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Alarms ({alarms.length})
            </button>
            <button
              onClick={() => setActiveTab('notifications')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === 'notifications'
                  ? 'bg-white dark:bg-[#121C16] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Notification Settings
            </button>
          </div>

          {activeTab === 'alarms' && (
            <button
              onClick={openNewAlarm}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Alarm
            </button>
          )}
        </div>
      </div>

      {/* Device Permissions & Quick Test Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#15964F] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Phone Permissions & Alarm Readiness
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Notifications:{' '}
                <span className="font-semibold capitalize text-slate-800 dark:text-slate-200">
                  {permState}
                </span>{' '}
                · Offline Storage: {storagePersisted ? 'Protected' : 'Standard'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void handleGrantPermissions()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-xs font-semibold whitespace-nowrap"
            >
              {permState === 'granted' ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Permissions Ready
                </>
              ) : (
                <>
                  <BellRing className="w-4 h-4" />
                  Grant Phone Permission
                </>
              )}
            </button>

            <button
              onClick={() => void handleSendTestNotification()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#15964F] whitespace-nowrap"
            >
              Test Notification
            </button>
          </div>
        </div>

        {permFeedback && (
          <p className="text-xs font-medium text-[#15964F] dark:text-[#22C56A]">{permFeedback}</p>
        )}

        <div className="flex items-start gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Alarms play offline audio + phone vibration and trigger Snooze/Dismiss controls while the installed PWA or browser tab is running. Keep the PWA installed for the best mobile notification experience.
          </p>
        </div>
      </div>

      {activeTab === 'alarms' && (
        <div className="space-y-3">
          {alarms.map((alm) => (
            <div
              key={alm.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A] flex items-center justify-center shrink-0">
                  <AlarmClock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xl font-bold font-mono-num text-slate-900 dark:text-white">
                    {formatTimeString(alm.time, timeFormat)}
                  </p>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 break-words">
                    {alm.label}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {alm.days.length === 7
                      ? 'Every day'
                      : alm.days
                          .map((d) => WEEKDAYS.find((w) => w.key === d)?.short)
                          .join(', ')}{' '}
                    · {SOUND_OPTIONS.find((s) => s.id === alm.sound)?.label}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                <button
                  onClick={() => {
                    unlockAlarmAudio();
                    onTestAlarmModal(alm);
                  }}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#15964F] whitespace-nowrap"
                >
                  Test Ring
                </button>
                <button
                  onClick={() => setEditing({ ...alm })}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#15964F] whitespace-nowrap"
                >
                  Edit
                </button>
                {confirmDeleteId === alm.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        onDeleteAlarm(alm.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[40px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(alm.id)}
                    aria-label={`Delete alarm ${alm.label}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={alm.enabled}
                  onClick={() => {
                    unlockAlarmAudio();
                    onToggleAlarm(alm.id);
                  }}
                  className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center shrink-0 ${
                    alm.enabled ? 'bg-[#15964F] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Advance Reminder Interval
                </label>
                <div className="flex flex-wrap gap-2">
                  {([0, 5, 10, 15, 30] as const).map((mins) => (
                    <button
                      key={mins}
                      onClick={() =>
                        onUpdateNotifications({ ...notificationSettings, leadMinutes: mins })
                      }
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border whitespace-nowrap ${
                        notificationSettings.leadMinutes === mins
                          ? 'bg-[#15964F] border-[#15964F] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {mins === 0 ? 'At Start Only' : `${mins} min before`}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 min-h-[44px]">
                <span className="text-sm text-slate-700 dark:text-slate-200">
                  Notify at exact activity start time
                </span>
                <input
                  type="checkbox"
                  checked={notificationSettings.notifyAtStart}
                  onChange={(e) =>
                    onUpdateNotifications({
                      ...notificationSettings,
                      notifyAtStart: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-[#15964F] shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 min-h-[44px]">
                <span className="text-sm text-slate-700 dark:text-slate-200">
                  Play subtle notification chime
                </span>
                <input
                  type="checkbox"
                  checked={notificationSettings.soundEnabled}
                  onChange={(e) =>
                    onUpdateNotifications({
                      ...notificationSettings,
                      soundEnabled: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-[#15964F] shrink-0"
                />
              </label>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <label className="flex items-center justify-between gap-3 min-h-[44px]">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Quiet Hours (Do Not Disturb)
                  </span>
                  <input
                    type="checkbox"
                    checked={notificationSettings.quietHoursEnabled}
                    onChange={(e) =>
                      onUpdateNotifications({
                        ...notificationSettings,
                        quietHoursEnabled: e.target.checked,
                      })
                    }
                    className="w-5 h-5 accent-[#15964F] shrink-0"
                  />
                </label>

                {notificationSettings.quietHoursEnabled && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">From</label>
                      <input
                        type="time"
                        value={notificationSettings.quietStart}
                        onChange={(e) =>
                          onUpdateNotifications({
                            ...notificationSettings,
                            quietStart: e.target.value,
                          })
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">To</label>
                      <input
                        type="time"
                        value={notificationSettings.quietEnd}
                        onChange={(e) =>
                          onUpdateNotifications({
                            ...notificationSettings,
                            quietEnd: e.target.value,
                          })
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#15964F]" />
                Per-Activity Reminder Categories
              </h3>
              {(
                [
                  { key: 'tahajjud', label: 'Tahajjud Reminders (3:00 AM)' },
                  { key: 'prayers', label: 'Five Daily Prayers (Azan)' },
                  { key: 'quran', label: "Daily Al-Qur'an Reading" },
                  { key: 'study', label: 'Study, Revision & Programming' },
                  { key: 'islamicBooks', label: 'Islamic Books (Sat & Sun 7:00 AM)' },
                  { key: 'videoPosting', label: 'Video Creation & Social Posting' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 min-h-[44px] px-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900/40"
                >
                  <span className="text-sm text-slate-700 dark:text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={notificationSettings.categories[item.key]}
                    onChange={(e) =>
                      onUpdateNotifications({
                        ...notificationSettings,
                        categories: {
                          ...notificationSettings.categories,
                          [item.key]: e.target.checked,
                        },
                      })
                    }
                    className="w-5 h-5 accent-[#15964F] shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit / Create Alarm Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121C16] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Configure Alarm</h3>
              <button
                type="button"
                onClick={() => {
                  stopAlarmLoop();
                  setEditing(null);
                }}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Label
                </label>
                <input
                  type="text"
                  required
                  value={editing.label}
                  onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                  placeholder="e.g., Tahajjud & Addu'a"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Alarm Time
                </label>
                <input
                  type="time"
                  required
                  value={editing.time}
                  onChange={(e) => setEditing({ ...editing, time: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-base font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Repeat Days
                </label>
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((w) => {
                    const active = editing.days.includes(w.key);
                    return (
                      <button
                        type="button"
                        key={w.key}
                        onClick={() => toggleDayInEdit(w.key)}
                        className={`min-h-[40px] min-w-0 px-0.5 rounded-lg text-[11px] font-semibold border ${
                          active
                            ? 'bg-[#15964F] border-[#15964F] text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {w.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Alarm Sound
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={editing.sound}
                    onChange={(e) =>
                      setEditing({ ...editing, sound: e.target.value as AlarmSoundId })
                    }
                    className="flex-1 min-w-[160px] min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B120E] text-sm"
                  >
                    {SOUND_OPTIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      unlockAlarmAudio();
                      playAlarmSoundOnce(editing.sound);
                    }}
                    aria-label="Preview sound"
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 shrink-0"
                  >
                    <Volume2 className="w-4 h-4 text-[#15964F]" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => stopAlarmLoop()}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium shrink-0"
                  >
                    Stop
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  stopAlarmLoop();
                  setEditing(null);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium"
              >
                Save Alarm
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
