// Alerts for timed reminders while the tracker is open in a browser tab.
// Every 30 seconds it looks at today's reminders; when one reaches its time it shows
// a desktop notification (if allowed) and an on-page toast. Each reminder alerts once.
// Reminders more than 10 minutes overdue are skipped, so opening the page late in the
// day doesn't replay a burst of old alerts.

import { api } from './api.js';
import { todayLocal } from './dates.js';
import { toast, timeLabel } from './ui.js';

const CHECK_EVERY_MS = 30_000;
const GRACE_MINUTES = 10;
const STORE_KEY = 'reminders-alerted';

function loadAlerted() {
  try { return new Set(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); } catch { return new Set(); }
}
function saveAlerted(set) {
  // Keep the list short: only the most recent ids matter.
  try { localStorage.setItem(STORE_KEY, JSON.stringify([...set].slice(-200))); } catch { /* storage unavailable */ }
}

const alerted = loadAlerted();

export function askNotifyPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
}

function minutesNow() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function alert(r) {
  const text = `${timeLabel(r.time)} · ${r.title}`;
  toast(`🔔 ${text}`);
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification('Reminder', { body: text, tag: `reminder-${r.type}-${r.id}` }); } catch { /* unsupported */ }
  }
}

export async function checkReminders() {
  const today = todayLocal();
  let day;
  try { [day] = await api.days(today, today); } catch { return; }
  const now = minutesNow();
  for (const r of day?.reminders ?? []) {
    // Recurring reminders alert every day they apply, so the key includes the date.
    const key = `${r.type}-${r.id}-${today}`;
    if (!r.time || alerted.has(key)) continue;
    const [h, m] = r.time.split(':').map(Number);
    const due = h * 60 + m;
    if (due > now) continue;
    alerted.add(key);
    if (now - due <= GRACE_MINUTES) alert(r);
  }
  saveAlerted(alerted);
}

checkReminders();
setInterval(checkReminders, CHECK_EVERY_MS);
