import { DAY_SHORT } from './dates.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const pct = (done, total) => (total ? Math.round((done / total) * 100) : 0);

export function progressBar(done, total) {
  const p = pct(done, total);
  return `<div class="bar ${total && done === total ? 'full' : ''}" role="progressbar"
    aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>`;
}

// Order days Mon → Sun for display.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const daysLabel = (days) => WEEK_ORDER.filter((d) => days.includes(d)).map((d) => DAY_SHORT[d]).join(' · ');

export function kindLabel(task) {
  if (task.kind === 'weekday') return 'Weekdays';
  if (task.kind === 'weekend') return 'Weekend';
  if (task.kind === 'specific') return daysLabel(task.days);
  return 'One-off';
}

// '14:30' -> '2:30 pm'
export function timeLabel(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
}
