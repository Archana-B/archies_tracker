import { api } from '../api.js';
import { todayLocal, DAY_SHORT } from '../dates.js';
import { checkReminders, askNotifyPermission } from '../reminders.js';
import { esc, daysLabel, toast, timeLabel } from '../ui.js';

const GROUPS = [
  { kind: 'weekday', title: 'Weekday routine', sub: 'Repeats every Monday to Friday.', swatch: 'routine' },
  { kind: 'weekend', title: 'Weekend routine', sub: 'Repeats every Saturday and Sunday.', swatch: 'routine' },
  { kind: 'specific', title: 'Specific days', sub: 'Repeats only on the days you pick.', swatch: 'specific' },
];
const PICK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const dayPicker = (name, selected = []) => `
  <div class="daypick" role="group" aria-label="Days of the week">
    ${PICK_ORDER.map((d) => `
      <label><input type="checkbox" name="${name}" value="${d}" ${selected.includes(d) ? 'checked' : ''}>
        <span>${DAY_SHORT[d]}</span></label>`).join('')}
  </div>`;

const itemPicker = (item) => `
  <div class="item-pick" role="radiogroup" aria-label="Add a task or a reminder">
    <label><input type="radio" name="item" value="task" ${item === 'task' ? 'checked' : ''}><span>Task</span></label>
    <label><input type="radio" name="item" value="reminder" ${item === 'reminder' ? 'checked' : ''}><span>🔔 Reminder</span></label>
  </div>`;

const placeholder = (kind, item) => {
  const what = item === 'reminder' ? 'reminder' : 'task';
  return kind === 'specific' ? `New ${what}` : `New ${kind} ${what}`;
};

export async function renderRoutines(el) {
  const today = todayLocal();
  let editing = null;
  const lastItem = { weekday: 'task', weekend: 'task', specific: 'task' }; // remembered per group

  async function draw() {
    const routines = await api.routines(today);

    const item = (r) => editing === r.id
      ? `<li class="ritem" data-id="${r.id}">
           <form class="rform" data-action="save" data-id="${r.id}" data-kind="${r.kind}" style="flex:1">
             <div class="row">
               <input type="text" name="title" value="${esc(r.title)}" maxlength="200" aria-label="Name" required>
               ${r.item === 'reminder'
                 ? `<input type="time" name="time" value="${r.time ?? ''}" aria-label="Time (optional)" title="Time (optional)">` : ''}
               <button class="btn primary" type="submit">Save</button>
               <button class="btn" type="button" data-action="cancel">Cancel</button>
             </div>
             ${r.kind === 'specific' ? dayPicker('days', r.days) : ''}
           </form>
         </li>`
      : `<li class="ritem" data-id="${r.id}">
           <span class="title ${r.item}">${r.item === 'reminder'
             ? `<span class="bell" aria-hidden="true">🔔</span>${r.time ? `<b>${timeLabel(r.time)}</b> ` : ''}` : ''}${esc(r.title)}${
             r.kind === 'specific' ? `<br><span class="days">${daysLabel(r.days)}</span>` : ''}</span>
           <button data-action="edit" data-id="${r.id}" aria-label="Edit ${esc(r.title)}">Edit</button>
           <button data-action="delete" data-id="${r.id}" aria-label="Delete ${esc(r.title)}">Delete</button>
         </li>`;

    el.innerHTML = `
      <div class="toolbar"><h1 style="text-align:left">Routines</h1></div>
      <p class="panel-sub" style="margin:-8px 0 18px">Recurring tasks and 🔔 reminders show up automatically in the week view from today onward.
        Deleting one removes it from today on but keeps its history. One-off tasks and reminders are added straight from the week view.</p>
      <div class="routine-groups">
        ${GROUPS.map((g) => {
          const list = routines.filter((r) => r.kind === g.kind);
          return `
            <section class="panel group">
              <h2><i class="swatch ${g.swatch}"></i>${g.title}</h2>
              <p class="panel-sub">${g.sub}</p>
              <ul class="rlist">${list.length ? list.map(item).join('') : '<li class="empty">None yet</li>'}</ul>
              <form class="rform" data-action="add" data-kind="${g.kind}">
                ${itemPicker(lastItem[g.kind])}
                <div class="row">
                  <input type="text" name="title" placeholder="${placeholder(g.kind, lastItem[g.kind])}" maxlength="200" aria-label="Name" required>
                  <input type="time" name="time" class="rtime" aria-label="Reminder time (optional)" title="Time (optional)">
                  <button class="btn primary" type="submit">Add</button>
                </div>
                ${g.kind === 'specific' ? dayPicker('days') : ''}
              </form>
            </section>`;
        }).join('')}
      </div>`;

    el.querySelector('form[data-action="save"] input[name="title"]')?.focus();
  }

  const pickedDays = (form) => [...form.querySelectorAll('input[name="days"]:checked')].map((i) => Number(i.value));

  el.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const { action, kind, id } = form.dataset;
    const title = form.title.value.trim();
    const timeInput = form.querySelector('input[name="time"]');
    const time = timeInput ? timeInput.value || null : undefined;
    const item = form.querySelector('input[name="item"]:checked')?.value ?? 'task';
    const days = kind === 'specific' ? pickedDays(form) : [];
    if (kind === 'specific' && !days.length) return toast('Pick at least one day.');
    try {
      if (action === 'add') {
        if (item === 'reminder' && time) askNotifyPermission();
        lastItem[kind] = item;
        await api.addRoutine({ title, kind, days, start_date: today, item, time: item === 'reminder' ? time : null });
        checkReminders();
      } else {
        await api.updateRoutine(id, time === undefined ? { title, days } : { title, days, time });
        checkReminders();
        editing = null;
      }
      await draw();
      if (action === 'add') el.querySelector(`form[data-kind="${kind}"][data-action="add"] input[name="title"]`)?.focus();
    } catch (err) { toast(err.message); }
  };

  // Switching Task / Reminder updates the placeholder (the time box is shown by CSS).
  el.onchange = (e) => {
    if (e.target.name !== 'item') return;
    const form = e.target.form;
    form.title.placeholder = placeholder(form.dataset.kind, e.target.value);
  };

  el.onclick = async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'edit') { editing = Number(id); return draw(); }
    if (action === 'cancel') { editing = null; return draw(); }
    if (action === 'delete') {
      if (!confirm('Delete this routine from today onward? Past history is kept.')) return;
      try { await api.deleteRoutine(id, today); await draw(); } catch (err) { toast(err.message); }
    }
  };

  await draw();
}
