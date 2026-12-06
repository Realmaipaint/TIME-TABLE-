import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Code2,
  Film,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import type { StudySession, StudyTrackKey, VideoProject, VideoStage } from '../types';
import { getStartOfWeekDates, getTodayDateKey } from '../utils/timeUtils';

interface StudyTrackerViewProps {
  sessions: StudySession[];
  studyNotes: Record<StudyTrackKey, string>;
  referenceDateKey?: string;
  onAddSession: (session: StudySession) => void;
  onToggleSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onUpdateNotes: (track: StudyTrackKey, notes: string) => void;
}

const STUDY_TRACKS: { key: StudyTrackKey; label: string; goal: string }[] = [
  { key: 'programming', label: 'Programming', goal: 'At least 4 sessions/week (Mon, Tue, Fri, Sat)' },
  { key: 'course1', label: 'Revision Course 1', goal: 'Monday · COM 225 (8–10 AM) & COM 223 (10 AM–12 PM)' },
  { key: 'course2', label: 'Revision Course 2', goal: 'Tuesday · COM 221 (8–10 AM) & COM 226 (10–11 AM)' },
  { key: 'mobile_apps', label: 'Mobile App Topics', goal: 'Thursday, Saturday & short workday slots' },
];

export const StudyTrackerView: React.FC<StudyTrackerViewProps> = ({
  sessions,
  studyNotes,
  referenceDateKey,
  onAddSession,
  onToggleSession,
  onDeleteSession,
  onUpdateNotes,
}) => {
  const [activeTrack, setActiveTrack] = useState<StudyTrackKey>('programming');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('45');

  const weekDates = useMemo(
    () =>
      getStartOfWeekDates(
        referenceDateKey ? new Date(`${referenceDateKey}T12:00:00`) : new Date()
      ),
    [referenceDateKey]
  );

  const trackSessions = useMemo(
    () => sessions.filter((s) => s.track === activeTrack),
    [sessions, activeTrack]
  );

  const trackStats = useMemo(() => {
    const out: Record<StudyTrackKey, { weeklyCount: number; totalMinutes: number }> = {
      programming: { weeklyCount: 0, totalMinutes: 0 },
      course1: { weeklyCount: 0, totalMinutes: 0 },
      course2: { weeklyCount: 0, totalMinutes: 0 },
      mobile_apps: { weeklyCount: 0, totalMinutes: 0 },
    };
    for (const s of sessions) {
      if (s.completed) {
        out[s.track].totalMinutes += s.durationMinutes;
        if (weekDates.includes(s.date)) {
          out[s.track].weeklyCount += 1;
        }
      }
    }
    return out;
  }, [sessions, weekDates]);

  const activeMeta = STUDY_TRACKS.find((t) => t.key === activeTrack)!;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddSession({
      id: `std-${Date.now()}`,
      track: activeTrack,
      title: title.trim(),
      durationMinutes: Math.max(5, Number(duration) || 30),
      date: getTodayDateKey(),
      completed: true,
      notes: '',
    });
    setTitle('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Study, Revision & Programming
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Separate weekly goals for Programming, Course 1, Course 2, and Mobile App learning.
        </p>
      </div>

      {/* 4 Track Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {STUDY_TRACKS.map((t) => {
          const stats = trackStats[t.key];
          const active = t.key === activeTrack;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTrack(t.key)}
              className={`text-left rounded-2xl border p-4 transition-colors ${
                active
                  ? 'border-[#15964F] bg-[#15964F]/5 dark:bg-[#22C56A]/10'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] hover:border-[#15964F]'
              }`}
            >
              <div className="flex items-center justify-between">
                <Code2 className="w-4 h-4 text-[#15964F] dark:text-[#22C56A]" />
                <span className="text-xs font-mono-num text-slate-500">
                  {stats.weeklyCount} this wk
                </span>
              </div>
              <p className="font-bold text-sm text-slate-900 dark:text-white mt-2">{t.label}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {stats.totalMinutes} min logged
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Track Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {activeMeta.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{activeMeta.goal}</p>
            </div>

            <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Log ${activeMeta.label} topic or session...`}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
              <input
                type="number"
                min={5}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                aria-label="Duration in minutes"
                className="w-full sm:w-24 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium shrink-0"
              >
                <Plus className="w-4 h-4" />
                Log
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] divide-y divide-slate-100 dark:divide-slate-800">
            {trackSessions.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No sessions logged yet for {activeMeta.label}. Add your first session above.
              </div>
            ) : (
              trackSessions.map((s) => (
                <div key={s.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <button
                    onClick={() => onToggleSession(s.id)}
                    className="flex items-center gap-3 text-left min-w-0 flex-1 min-h-[44px]"
                  >
                    {s.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-[#15964F] shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {s.title}
                      </p>
                      <p className="text-xs text-slate-500 font-mono-num">
                        {s.date} · {s.durationMinutes} min
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => onDeleteSession(s.id)}
                    aria-label="Delete session"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Dedicated Study Notes */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {activeMeta.label} Notes
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Saved automatically offline on this device.
          </p>
          <textarea
            rows={10}
            value={studyNotes[activeTrack] || ''}
            onChange={(e) => onUpdateNotes(activeTrack, e.target.value)}
            placeholder={`Write key concepts, exam reminders, or code snippets for ${activeMeta.label}...`}
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#15964F]"
          />
        </div>
      </div>
    </div>
  );
};

interface VideoSocialPlannerViewProps {
  videos: VideoProject[];
  socialAccounts: string[];
  onSaveVideo: (video: VideoProject) => void;
  onDeleteVideo: (id: string) => void;
  onUpdateAccounts: (accounts: string[]) => void;
}

const STAGES: { key: VideoStage; label: string }[] = [
  { key: 'idea', label: 'Idea' },
  { key: 'scripting', label: 'Scripting' },
  { key: 'recording', label: 'Recording' },
  { key: 'editing', label: 'Editing' },
  { key: 'posted', label: 'Posted' },
];

export const VideoSocialPlannerView: React.FC<VideoSocialPlannerViewProps> = ({
  videos,
  socialAccounts,
  onSaveVideo,
  onDeleteVideo,
  onUpdateAccounts,
}) => {
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [stage, setStage] = useState<VideoStage>('idea');
  const [targetDate, setTargetDate] = useState(getTodayDateKey());
  const [reminderTime, setReminderTime] = useState('19:00');
  const [newAccount, setNewAccount] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | VideoStage>('all');

  const handleAddVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSaveVideo({
      id: `vid-${Date.now()}`,
      title: title.trim(),
      topic: topic.trim(),
      stage,
      targetDate,
      reminderTime,
      accounts: [...socialAccounts],
      postedAccounts: [],
      notes: '',
    });
    setTitle('');
    setTopic('');
  };

  const togglePostedAccount = (video: VideoProject, account: string) => {
    const exists = video.postedAccounts.includes(account);
    const nextPosted = exists
      ? video.postedAccounts.filter((a) => a !== account)
      : [...video.postedAccounts, account];
    onSaveVideo({ ...video, postedAccounts: nextPosted });
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAccount.trim();
    if (!trimmed || socialAccounts.includes(trimmed)) return;
    onUpdateAccounts([...socialAccounts, trimmed]);
    setNewAccount('');
  };

  const filteredVideos = useMemo(() => {
    if (stageFilter === 'all') return videos;
    return videos.filter((v) => v.stage === stageFilter);
  }, [videos, stageFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Video Creation & Social Media Planner
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Batch video creation & editing (Mon, Fri, Sat) and track which accounts received each post. No social API required.
        </p>
      </div>

      {/* Add Video Project + Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddVideo}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Film className="w-4 h-4 text-[#15964F]" />
            New Video / Content Plan
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Video title or hook..."
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic / script notes..."
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as VideoStage)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B120E] text-sm"
            >
              {STAGES.map((st) => (
                <option key={st.key} value={st.key}>
                  Stage: {st.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
            />
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono-num"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#15964F] hover:bg-[#0E6F3A] text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add to Planner
          </button>
        </form>

        {/* Social Media Accounts List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#15964F]" />
            Your Social Media Accounts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rarraba post ɗaya zuwa accounts ɗinka (distribute each video across accounts).
          </p>

          <form onSubmit={handleAddAccount} className="flex gap-2">
            <input
              type="text"
              value={newAccount}
              onChange={(e) => setNewAccount(e.target.value)}
              placeholder="Add platform/account name..."
              className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
            />
            <button
              type="submit"
              className="min-h-[40px] px-3 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-medium"
            >
              Add
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {socialAccounts.map((acc) => (
              <div key={acc} className="py-2 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200">{acc}</span>
                <button
                  onClick={() => onUpdateAccounts(socialAccounts.filter((a) => a !== acc))}
                  className="text-slate-400 hover:text-red-500 px-2 py-1"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stage Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setStageFilter('all')}
          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold ${
            stageFilter === 'all'
              ? 'bg-[#15964F] text-white'
              : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16]'
          }`}
        >
          All ({videos.length})
        </button>
        {STAGES.map((st) => (
          <button
            key={st.key}
            onClick={() => setStageFilter(st.key)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold ${
              stageFilter === st.key
                ? 'bg-[#15964F] text-white'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16]'
            }`}
          >
            {st.label} ({videos.filter((v) => v.stage === st.key).length})
          </button>
        ))}
      </div>

      {/* Videos Grid */}
      {filteredVideos.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-8 text-center text-sm text-slate-500">
          No video projects in this view yet. Add an idea above to plan your batch filming and posting.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredVideos.map((vid) => (
            <div
              key={vid.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C16] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">{vid.title}</h3>
                  {vid.topic && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{vid.topic}</p>
                  )}
                  <p className="text-xs text-slate-400 font-mono-num mt-1">
                    Target: {vid.targetDate} {vid.reminderTime ? `· ${vid.reminderTime}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => onDeleteVideo(vid.id)}
                  aria-label="Delete video"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Production Stage</label>
                <div className="flex flex-wrap gap-1.5">
                  {STAGES.map((st) => (
                    <button
                      key={st.key}
                      onClick={() => onSaveVideo({ ...vid, stage: st.key })}
                      className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border ${
                        vid.stage === st.key
                          ? 'bg-[#15964F] border-[#15964F] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 mb-1.5">
                  Posted Accounts (
                  {vid.postedAccounts.filter((a) => socialAccounts.includes(a)).length}/
                  {socialAccounts.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {socialAccounts.map((acc) => {
                    const posted = vid.postedAccounts.includes(acc);
                    return (
                      <button
                        key={acc}
                        onClick={() => togglePostedAccount(vid, acc)}
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border ${
                          posted
                            ? 'border-[#15964F] bg-[#15964F]/10 text-[#15964F] dark:text-[#22C56A]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        {posted ? `✓ ${acc}` : acc}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
