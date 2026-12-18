import { api } from '../api.js';
import {
  addDays, addMonths, mondayOf, monthEnd, monthName, todayLocal, dayNum,
} from '../dates.js';
import { progressBar } from '../ui.js';

const HEAD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function countText(d, today) {
  if (!d.total) return '—';
  if (d.date > today) return `${d.total}<span class="word"> planned</span>`;
  return `${d.done}/${d.total}<span class="word"> done</span>`;
}

export async function renderMonth(el, param) {
  const today = todayLocal();
  const first = /^\d{4}-\d{2}$/.test(param || '') ? `${param}-01` : `${today.slice(0, 7)}-01`;
  const last = monthEnd(first);
  const gridStart = mondayOf(first);
  const gridEnd = addDays(mondayOf(last), 6);

  const days = await api.days(gridStart, gridEnd);
  const inMonth = days.filter((d) => d.date >= first && d.date <= last && d.date <= today);
  const done = inMonth.reduce((a, d) => a + d.done, 0);
  const total = inMonth.reduce((a, d) => a + d.total, 0);
  const prev = addMonths(first, -1).slice(0, 7);
  const next = addMonths(first, 1).slice(0, 7);

  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const cell = (d) => {
    const cls = ['cell', (d.date < first || d.date > last) && 'out', d.date === today && 'today',
      d.total && d.done === d.total && 'full'].filter(Boolean).join(' ');
    return `
      <a class="${cls}" href="#/week/${mondayOf(d.date)}" title="Open week of ${d.date}">
        <span class="num">${dayNum(d.date)}${d.reminders.length
          ? `<span class="rem-count" title="${d.reminders.length} reminder${d.reminders.length > 1 ? 's' : ''}">🔔${d.reminders.length > 1 ? d.reminders.length : ''}</span>`
          : ''}</span>
        ${d.total && d.date <= today ? progressBar(d.done, d.total) : ''}
        <span class="count ${d.total ? '' : 'none'}">${countText(d, today)}</span>
      </a>`;
  };

  el.innerHTML = `
    <div class="toolbar">
      <a class="btn icon" href="#/month/${prev}" aria-label="Previous month">‹</a>
      <h1>${monthName(first)} ${first.slice(0, 4)}</h1>
      <a class="btn icon" href="#/month/${next}" aria-label="Next month">›</a>
      ${first.slice(0, 7) !== today.slice(0, 7) ? `<a class="btn" href="#/month/${today.slice(0, 7)}">This month</a>` : ''}
      <span class="spacer"></span>
      <span class="summary-pill">${done} / ${total} done so far</span>
    </div>
    <div class="month">
      <div class="month-head"><div></div>${HEAD.map((h) => `<div>${h}</div>`).join('')}</div>
      ${weeks.map((w) => `
        <div class="month-row">
          <a class="week-link" href="#/week/${w[0].date}" title="Open this week">WEEK</a>
          ${w.map(cell).join('')}
        </div>`).join('')}
    </div>
    <p class="hint">Click any day or the WEEK strip to open that week.</p>`;
}

