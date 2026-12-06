import type { AlarmSoundId } from '../types';

let activeCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let alarmLoopInterval: number | null = null;
const activeNodes = new Set<AudioNode>();

function getOrCreateAudioCtx(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!activeCtx) {
      activeCtx = new AudioCtx();
      const compressor = activeCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, activeCtx.currentTime);
      compressor.knee.setValueAtTime(12, activeCtx.currentTime);
      compressor.ratio.setValueAtTime(8, activeCtx.currentTime);
      compressor.attack.setValueAtTime(0.003, activeCtx.currentTime);
      compressor.release.setValueAtTime(0.15, activeCtx.currentTime);

      const gain = activeCtx.createGain();
      gain.gain.setValueAtTime(0.98, activeCtx.currentTime);

      gain.connect(compressor);
      compressor.connect(activeCtx.destination);
      masterBus = gain;
    }
    return activeCtx;
  } catch {
    return null;
  }
}

export function unlockAlarmAudio(): boolean {
  const ctx = getOrCreateAudioCtx();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return true;
}

function stopScheduledTones(): void {
  for (const node of activeNodes) {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
  }
  activeNodes.clear();
}

function playRichNote(
  freq: number,
  durationMs: number,
  type: OscillatorType = 'triangle',
  delayMs = 0,
  gainPeak = 0.82,
  withOctaveHarmonic = true
) {
  try {
    const ctx = getOrCreateAudioCtx();
    if (!ctx || !masterBus) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const start = ctx.currentTime + delayMs / 1000;
    const durSec = durationMs / 1000;

    const osc1 = ctx.createOscillator();
    const noteGain = ctx.createGain();
    osc1.type = type;
    osc1.frequency.setValueAtTime(freq, start);

    noteGain.gain.setValueAtTime(0.001, start);
    noteGain.gain.exponentialRampToValueAtTime(Math.min(1.0, gainPeak), start + 0.025);
    noteGain.gain.setValueAtTime(Math.min(1.0, gainPeak * 0.9), start + Math.max(0.05, durSec * 0.55));
    noteGain.gain.exponentialRampToValueAtTime(0.001, start + durSec);

    osc1.connect(noteGain);
    noteGain.connect(masterBus);
    activeNodes.add(osc1);
    osc1.onended = () => {
      activeNodes.delete(osc1);
    };
    osc1.start(start);
    osc1.stop(start + durSec + 0.03);

    if (withOctaveHarmonic) {
      const osc2 = ctx.createOscillator();
      const harmGain = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, start);

      harmGain.gain.setValueAtTime(0.001, start);
      harmGain.gain.exponentialRampToValueAtTime(Math.min(0.6, gainPeak * 0.48), start + 0.02);
      harmGain.gain.exponentialRampToValueAtTime(0.001, start + durSec * 0.85);

      osc2.connect(harmGain);
      harmGain.connect(masterBus);
      activeNodes.add(osc2);
      osc2.onended = () => {
        activeNodes.delete(osc2);
      };
      osc2.start(start);
      osc2.stop(start + durSec + 0.03);
    }
  } catch {
    // Ignore audio context error before user gesture
  }
}

/** Plays a loud ~5-second melodic alarm phrase for the selected ringtone */
export function playAlarmSoundOnce(sound: AlarmSoundId): number {
  stopScheduledTones();
  switch (sound) {
    case 'fajr_chime': {
      // Loud, resonant 5-second Dawn Chime (G5-B5-D6-G6 progression)
      const notes = [
        [783.99, 650, 0],
        [987.77, 650, 420],
        [1174.66, 750, 840],
        [1567.98, 1100, 1260],
        [1174.66, 600, 2350],
        [987.77, 600, 2850],
        [1174.66, 650, 3350],
        [1567.98, 1250, 3850],
      ];
      for (const [f, d, t] of notes) {
        playRichNote(f, d, 'triangle', t, 0.88, true);
      }
      return 5200;
    }
    case 'tahajjud_bell': {
      // Deep, loud, sustained Tahajjud Bell (~5.2s)
      const notes = [
        [659.25, 950, 0],
        [830.61, 950, 620],
        [987.77, 1100, 1240],
        [1318.51, 1300, 1950],
        [987.77, 850, 3150],
        [1318.51, 1350, 3800],
      ];
      for (const [f, d, t] of notes) {
        playRichNote(f, d, 'triangle', t, 0.9, true);
      }
      return 5250;
    }
    case 'classic_tone': {
      // Loud piercing classic digital clock ringtone (~4.8s double-bursts)
      const bursts = [0, 300, 600, 1300, 1600, 1900, 2600, 2900, 3200, 3900, 4200, 4500];
      for (const t of bursts) {
        playRichNote(1396.91, 210, 'sawtooth', t, 0.78, true);
        playRichNote(1864.66, 210, 'square', t, 0.45, false);
      }
      return 5000;
    }
    case 'soft_pulse': {
      // Loud, long Hijaz-inspired rising chime (~5.2s)
      const notes = [
        [587.33, 620, 0],
        [622.25, 620, 480],
        [739.99, 680, 960],
        [783.99, 850, 1480],
        [880.0, 950, 2150],
        [783.99, 650, 2950],
        [739.99, 650, 3450],
        [587.33, 1200, 3950],
      ];
      for (const [f, d, t] of notes) {
        playRichNote(f, d, 'triangle', t, 0.88, true);
      }
      return 5250;
    }
  }
}

/** Crisp shorter chime for advance timetable / prayer reminders */
export function playNotificationChime(sound: AlarmSoundId = 'fajr_chime'): void {
  if (sound === 'classic_tone') {
    playRichNote(1174.66, 220, 'triangle', 0, 0.72, true);
    playRichNote(1567.98, 380, 'triangle', 240, 0.75, true);
    return;
  }
  playRichNote(783.99, 320, 'triangle', 0, 0.72, true);
  playRichNote(1046.5, 420, 'triangle', 260, 0.76, true);
  playRichNote(1318.51, 650, 'triangle', 540, 0.78, true);
}

export function startAlarmLoop(sound: AlarmSoundId): void {
  stopAlarmLoop();
  const phraseMs = playAlarmSoundOnce(sound);
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([600, 200, 600, 200, 600, 200, 600]);
    } catch {
      // Ignore unsupported vibrate
    }
  }
  alarmLoopInterval = window.setInterval(() => {
    playAlarmSoundOnce(sound);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([600, 200, 600, 200, 600]);
      } catch {
        // Ignore
      }
    }
  }, phraseMs);
}

export function stopAlarmLoop(): void {
  if (alarmLoopInterval !== null) {
    window.clearInterval(alarmLoopInterval);
    alarmLoopInterval = null;
  }
  stopScheduledTones();
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

export async function requestBrowserNotifications(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  unlockAlarmAudio();
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendLocalBrowserNotification(
  title: string,
  body: string,
  options?: { isAlarm?: boolean }
): Promise<{ sent: boolean; reason?: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { sent: false, reason: 'Notifications are not supported in this browser.' };
  }
  if (Notification.permission !== 'granted') {
    return { sent: false, reason: 'Notification permission has not been granted yet.' };
  }

  const iconUrl = `${import.meta.env.BASE_URL}pwa-192x192.png`;
  const notifOptions: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body,
    icon: iconUrl,
    badge: iconUrl,
    tag: options?.isAlarm ? 'quran-companion-alarm' : 'quran-companion-reminder',
    renotify: true,
    requireInteraction: !!options?.isAlarm,
    vibrate: options?.isAlarm ? [600, 200, 600, 200, 600] : [300, 120, 300],
  };

  // Prefer ServiceWorkerRegistration.showNotification for Android Chrome & installed PWAs
  if ('serviceWorker' in navigator) {
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
      ]);
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, notifOptions);
        return { sent: true };
      }
    } catch {
      // Fall through to window.Notification
    }
  }

  try {
    new Notification(title, notifOptions);
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: (err as Error)?.message || 'Browser blocked notification popup.',
    };
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}
