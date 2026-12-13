import { api } from '../api.js';
import {
  DAY_SHORT, addDays, dow, isWeekend, mondayOf, todayLocal, shortDate, monthName,
} from '../dates.js';
import { esc, progressBar, kindLabel, toast } from '../ui.js';

function weekTitle(monday) {
  const sunday = addDays(monday, 6);
  const year = sunday.slice(0, 4);
  return `${shortDate(monday)} – ${shortDate(sunday)} ${year}`;
}

function taskItem(t, date) {
  const key = `${t.type}-${t.id}-${date}`;
  return `
    <li class="task ${t.kind} ${t.done ? 'done' : ''}">
      <input type="checkbox" id="${key}" ${t.done ? 'checked' : ''}
        data-action="toggle" data-type="${t.type}" data-id="${t.id}" data-date="${date}">
      <label for="${key}"><span>${esc(t.title)}</span><span class="meta">${esc(kindLabel(t))}</span></label>
      ${t.type === 'adhoc'
        ? `<button class="del" title="Delete task" aria-label="Delete ${esc(t.title)}"
             data-action="delete" data-id="${t.id}">×</button>`
        : ''}
    </li>`;
}

function dayColumn(day, today) {
  const cls = ['day', isWeekend(day.date) && 'weekend', day.date === today && 'today'].filter(Boolean).join(' ');
  return `
    <section class="${cls}" aria-label="${DAY_SHORT[dow(day.date)]} ${shortDate(day.date)}">
      <div class="day-head">
        <div class="row">
          <span class="day-name">${DAY_SHORT[dow(day.date)]}</span>
          <span class="day-date">${shortDate(day.date)}</span>
        </div>
        ${progressBar(day.done, day.total)}
        <div class="day-count">${day.done} of ${day.total} done</div>
      </div>
      <ul class="tasks">
        ${day.tasks.length ? day.tasks.map((t) => taskItem(t, day.date)).join('') : '<li class="empty">Nothing planned</li>'}
      </ul>
      <form class="add-form" data-date="${day.date}">
        <input name="title" placeholder="+ Add a task" aria-label="Add a one-off task for ${shortDate(day.date)}" autocomplete="off" maxlength="200">
      </form>
    </section>`;
}

export async function renderWeek(el, param) {
  const today = todayLocal();
  const monday = mondayOf(param || today);
  let focusDate = null;

  async function draw() {
    const days = await api.days(monday, addDays(monday, 6));
    const done = days.reduce((a, d) => a + d.done, 0);
    const total = days.reduce((a, d) => a + d.total, 0);

    el.innerHTML = `
      <div class="toolbar">
        <a class="btn icon" href="#/week/${addDays(monday, -7)}" aria-label="Previous week">‹</a>
        <h1>${weekTitle(monday)}</h1>
        <a class="btn icon" href="#/week/${addDays(monday, 7)}" aria-label="Next week">›</a>
        ${monday !== mondayOf(today) ? `<a class="btn" href="#/week/${mondayOf(today)}">This week</a>` : ''}
        <a class="btn" href="#/month/${monday.slice(0, 7)}">${monthName(monday)} overview</a>
        <span class="spacer"></span>
        <span class="summary-pill">${done} / ${total} done this week</span>
      </div>
      <div class="legend" style="margin:-8px 0 14px">
        <span><i class="swatch routine"></i>Weekday / weekend routine</span>
        <span><i class="swatch specific"></i>Specific-day routine</span>
        <span><i class="swatch adhoc"></i>One-off task</span>
      </div>
      <div class="week">${days.map((d) => dayColumn(d, today)).join('')}</div>`;

    if (focusDate) {
      el.querySelector(`form[data-date="${focusDate}"] input`)?.focus();
      focusDate = null;
    } else if (monday === mondayOf(today)) {
      // When the columns scroll sideways (narrow screens), bring today into view.
      const week = el.querySelector('.week');
      const todayCol = el.querySelector('.day.today');
      if (todayCol && week.scrollWidth > week.clientWidth) week.scrollLeft = todayCol.offsetLeft - week.offsetLeft;
    }
  }

  el.onchange = async (e) => {
    const box = e.target.closest('[data-action="toggle"]');
    if (!box) return;
    const { type, id, date } = box.dataset;
    try {
      if (type === 'routine') await api.checkRoutine(id, date, box.checked);
      else await api.updateAdhoc(id, { done: box.checked });
      await draw();
    } catch (err) { toast(err.message); box.checked = !box.checked; }
  };

  el.onclick = async (e) => {
    const btn = e.target.closest('[data-action="delete"]');
    if (!btn) return;
    try { await api.deleteAdhoc(btn.dataset.id); await draw(); } catch (err) { toast(err.message); }
  };

  el.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const title = form.title.value.trim();
    if (!title) return;
    try {
      await api.addAdhoc(title, form.dataset.date);
      focusDate = form.dataset.date;
      await draw();
    } catch (err) { toast(err.message); }
  };

  await draw();
}
