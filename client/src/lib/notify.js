// Browser notifications: rest-timer alerts and in-app workout reminders.
import { useEffect } from 'react';
import { isoDate } from '@shared/logic.js';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission === 'granted' || Notification.permission === 'denied') return Notification.permission;
  return Notification.requestPermission();
}

export function notify(title, body) {
  if (notificationsSupported() && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    try { new Notification(title, { body, icon: '/favicon.svg', tag: 'alpha' }); } catch { /* ignore */ }
  }
}

let audioCtx;
export function beep(times = 3) {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < times; i++) {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.frequency.value = i === times - 1 ? 1040 : 820; o.connect(g); g.connect(audioCtx.destination);
      const t = audioCtx.currentTime + i * 0.25;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.start(t); o.stop(t + 0.2);
    }
    navigator.vibrate?.([120, 80, 120]);
  } catch { /* audio not available */ }
}

// Daily reminder at the user's chosen time while the app is open.
export function useReminders(profile) {
  const n = profile?.settings?.notifications;
  useEffect(() => {
    if (!n?.workoutReminder || !n.reminderTime) return undefined;
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const key = `alpha-reminded-${isoDate()}`;
      if (hhmm >= n.reminderTime && !localStorage.getItem(key)) {
        localStorage.setItem(key, '1');
        if (notificationsSupported() && Notification.permission === 'granted') {
          try { new Notification('ALPHA MUSCLES', { body: 'Time to train. No excuses — just progress. 💪', icon: '/favicon.svg' }); } catch { /* ignore */ }
        }
      }
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [n?.workoutReminder, n?.reminderTime]);
}
