import type { AlarmSoundId } from '../types';

let activeCtx: AudioContext | null = null;
let alarmLoopInterval: number | null = null;

function playTone(freq: number, durationMs: number, type: OscillatorType = 'sine', delayMs = 0, gainPeak = 0.25) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!activeCtx) {
      activeCtx = new AudioCtx();
    }
    if (activeCtx.state === 'suspended') {
      void activeCtx.resume();
    }
    const start = activeCtx.currentTime + delayMs / 1000;
    const osc = activeCtx.createOscillator();
    const gain = activeCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + durationMs / 1000);

    osc.connect(gain);
    gain.connect(activeCtx.destination);
    osc.start(start);
    osc.stop(start + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio context block before user gesture
  }
}

export function playAlarmSoundOnce(sound: AlarmSoundId): void {
  switch (sound) {
    case 'fajr_chime':
      playTone(523.25, 350, 'sine', 0, 0.25);
      playTone(659.25, 350, 'sine', 240, 0.25);
      playTone(783.99, 550, 'sine', 480, 0.28);
      break;
    case 'tahajjud_bell':
      playTone(440, 600, 'triangle', 0, 0.22);
      playTone(554.37, 650, 'sine', 380, 0.24);
      break;
    case 'classic_tone':
      playTone(880, 180, 'square', 0, 0.12);
      playTone(880, 180, 'square', 240, 0.12);
      playTone(880, 180, 'square', 480, 0.12);
      break;
    case 'soft_pulse':
      playTone(392, 420, 'sine', 0, 0.2);
      playTone(493.88, 480, 'sine', 350, 0.2);
      break;
  }
}

export function startAlarmLoop(sound: AlarmSoundId): void {
  stopAlarmLoop();
  playAlarmSoundOnce(sound);
  alarmLoopInterval = window.setInterval(() => {
    playAlarmSoundOnce(sound);
  }, 2400);
}

export function stopAlarmLoop(): void {
  if (alarmLoopInterval !== null) {
    window.clearInterval(alarmLoopInterval);
    alarmLoopInterval = null;
  }
}

export async function requestBrowserNotifications(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function sendLocalBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
      });
    } catch {
      // Fallback via Service Worker registration if direct Notification throws
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.ready.then((reg) =>
          reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
          })
        );
      }
    }
  }
}
