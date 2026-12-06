import type { AlarmSoundId } from '../types';

let activeCtx: AudioContext | null = null;
let alarmLoopInterval: number | null = null;

function getOrCreateAudioCtx(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!activeCtx) {
      activeCtx = new AudioCtx();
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

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = 'sine',
  delayMs = 0,
  gainPeak = 0.28
) {
  try {
    const ctx = getOrCreateAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const start = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio context error before user gesture
  }
}

export function playAlarmSoundOnce(sound: AlarmSoundId): void {
  switch (sound) {
    case 'fajr_chime':
      playTone(523.25, 350, 'sine', 0, 0.28);
      playTone(659.25, 350, 'sine', 240, 0.28);
      playTone(783.99, 550, 'sine', 480, 0.3);
      break;
    case 'tahajjud_bell':
      playTone(440, 600, 'triangle', 0, 0.24);
      playTone(554.37, 650, 'sine', 380, 0.26);
      break;
    case 'classic_tone':
      playTone(880, 180, 'square', 0, 0.14);
      playTone(880, 180, 'square', 240, 0.14);
      playTone(880, 180, 'square', 480, 0.14);
      break;
    case 'soft_pulse':
      playTone(392, 420, 'sine', 0, 0.22);
      playTone(493.88, 480, 'sine', 350, 0.22);
      break;
  }
}

export function startAlarmLoop(sound: AlarmSoundId): void {
  stopAlarmLoop();
  playAlarmSoundOnce(sound);
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([400, 200, 400, 200, 400]);
    } catch {
      // Ignore unsupported vibrate
    }
  }
  alarmLoopInterval = window.setInterval(() => {
    playAlarmSoundOnce(sound);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([400, 200, 400]);
      } catch {
        // Ignore
      }
    }
  }, 2400);
}

export function stopAlarmLoop(): void {
  if (alarmLoopInterval !== null) {
    window.clearInterval(alarmLoopInterval);
    alarmLoopInterval = null;
  }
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
    vibrate: options?.isAlarm ? [400, 200, 400] : [200, 100, 200],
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
