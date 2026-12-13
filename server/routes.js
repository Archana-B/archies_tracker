import { Router } from 'express';
import { pool } from './db.js';
import {
  addDays, dow, mondayOf, monthStart, range, daysBetween,
} from '../public/js/dates.js';

export const api = Router();

const KINDS = ['weekday', 'weekend', 'specific'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 400;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function needDate(v, name) {
  if (typeof v !== 'string' || !DATE_RE.test(v)) throw new HttpError(400, `${name} must be YYYY-MM-DD`);
  return v;
}
function needTitle(v) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!t) throw new HttpError(400, 'title is required');
  if (t.length > 200) throw new HttpError(400, 'title is too long (max 200 characters)');
  return t;
}
function needId(v) {
  const id = Number(v);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'invalid id');
  return id;
}
function needSchedule(kind, days) {
  if (!KINDS.includes(kind)) throw new HttpError(400, `kind must be one of ${KINDS.join(', ')}`);
  if (kind !== 'specific') return [];
  const list = Array.isArray(days) ? [...new Set(days.map(Number))].sort() : [];
  if (!list.length || list.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    throw new HttpError(400, 'pick at least one day of the week');
  }
  return list;
}

const KIND_ORDER = { weekday: 0, weekend: 1, specific: 2 };

function routineApplies(r, day) {
  if (day < r.start_date) return false;
  if (r.end_date && day >= r.end_date) return false;
  const d = dow(day);
  if (r.kind === 'weekday') return d >= 1 && d <= 5;
  if (r.kind === 'weekend') return d === 0 || d === 6;
  return r.days.includes(d);
}

/** Resolve every task (routines + one-offs) for each day in [from, to]. */
async function buildDays(from, to) {
  if (from > to) throw new HttpError(400, 'from must be on or before to');
  if (daysBetween(from, to) > MAX_RANGE_DAYS) throw new HttpError(400, 'date range too large');

  const [routines, checks, adhoc] = await Promise.all([
    pool.query(
      `SELECT * FROM routines
        WHERE start_date <= $2 AND (end_date IS NULL OR end_date > $1)
        ORDER BY id`, [from, to]),
    pool.query('SELECT routine_id, day FROM routine_checks WHERE day BETWEEN $1 AND $2', [from, to]),
    pool.query('SELECT * FROM adhoc_tasks WHERE day BETWEEN $1 AND $2 ORDER BY id', [from, to]),
  ]);

  const sorted = routines.rows.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.id - b.id);
  const checked = new Set(checks.rows.map((c) => `${c.routine_id}|${c.day}`));
  const days = range(from, to).map((date) => ({ date, tasks: [] }));
  const byDate = new Map(days.map((d) => [d.date, d]));

  for (const day of days) {
    for (const r of sorted) {
      if (!routineApplies(r, day.date)) continue;
      day.tasks.push({
        type: 'routine', id: r.id, kind: r.kind, days: r.days, title: r.title,
        done: checked.has(`${r.id}|${day.date}`),
      });
    }
  }
  for (const a of adhoc.rows) {
    byDate.get(a.day)?.tasks.push({ type: 'adhoc', id: a.id, kind: 'adhoc', title: a.title, done: a.done });
  }
  for (const d of days) {
    d.total = d.tasks.length;
    d.done = d.tasks.filter((t) => t.done).length;
  }
  return days;
}

// ---------- Days ----------

api.get('/days', async (req, res) => {
  const from = needDate(req.query.from, 'from');
  const to = needDate(req.query.to, 'to');
  res.json(await buildDays(from, to));
});

// ---------- Routines (recurring tasks) ----------

api.get('/routines', async (req, res) => {
  const today = needDate(req.query.today, 'today');
  const { rows } = await pool.query(
    `SELECT id, title, kind, days, start_date FROM routines
      WHERE end_date IS NULL OR end_date > $1
      ORDER BY id`, [today]);
  res.json(rows);
});

api.post('/routines', async (req, res) => {
  const title = needTitle(req.body.title);
  const kind = req.body.kind;
  const days = needSchedule(kind, req.body.days);
  const start = needDate(req.body.start_date, 'start_date');
  const { rows } = await pool.query(
    'INSERT INTO routines (title, kind, days, start_date) VALUES ($1, $2, $3, $4) RETURNING *',
    [title, kind, days, start]);
  res.status(201).json(rows[0]);
});

api.patch('/routines/:id', async (req, res) => {
  const id = needId(req.params.id);
  const { rows: [current] } = await pool.query('SELECT * FROM routines WHERE id = $1', [id]);
  if (!current) throw new HttpError(404, 'routine not found');
  const title = req.body.title !== undefined ? needTitle(req.body.title) : current.title;
  const kind = req.body.kind ?? current.kind;
  const days = needSchedule(kind, req.body.days ?? current.days);
  const { rows } = await pool.query(
    'UPDATE routines SET title = $2, kind = $3, days = $4 WHERE id = $1 RETURNING *',
    [id, title, kind, days]);
  res.json(rows[0]);
});

// Ends the routine from `today` onwards; past days (and their history) are kept.
api.delete('/routines/:id', async (req, res) => {
  const id = needId(req.params.id);
  const today = needDate(req.query.today, 'today');
  const { rows: [r] } = await pool.query('SELECT * FROM routines WHERE id = $1', [id]);
  if (!r) throw new HttpError(404, 'routine not found');
  if (r.start_date >= today) {
    await pool.query('DELETE FROM routines WHERE id = $1', [id]);
  } else {
    await pool.query('UPDATE routines SET end_date = $2 WHERE id = $1', [id, today]);
    await pool.query('DELETE FROM routine_checks WHERE routine_id = $1 AND day >= $2', [id, today]);
  }
  res.status(204).end();
});

api.put('/routines/:id/check', async (req, res) => {
  const id = needId(req.params.id);
  const date = needDate(req.body.date, 'date');
  if (req.body.done) {
    await pool.query(
      'INSERT INTO routine_checks (routine_id, day) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, date]);
  } else {
    await pool.query('DELETE FROM routine_checks WHERE routine_id = $1 AND day = $2', [id, date]);
  }
  res.status(204).end();
});

// ---------- Ad-hoc tasks ----------

api.post('/adhoc', async (req, res) => {
  const title = needTitle(req.body.title);
  const date = needDate(req.body.date, 'date');
  const { rows } = await pool.query(
    'INSERT INTO adhoc_tasks (title, day) VALUES ($1, $2) RETURNING *', [title, date]);
  res.status(201).json(rows[0]);
});

api.patch('/adhoc/:id', async (req, res) => {
  const id = needId(req.params.id);
  const sets = [];
  const vals = [id];
  if (req.body.title !== undefined) { vals.push(needTitle(req.body.title)); sets.push(`title = $${vals.length}`); }
  if (req.body.done !== undefined) { vals.push(Boolean(req.body.done)); sets.push(`done = $${vals.length}`); }
  if (req.body.date !== undefined) { vals.push(needDate(req.body.date, 'date')); sets.push(`day = $${vals.length}`); }
  if (!sets.length) throw new HttpError(400, 'nothing to update');
  const { rows } = await pool.query(
    `UPDATE adhoc_tasks SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, vals);
  if (!rows[0]) throw new HttpError(404, 'task not found');
  res.json(rows[0]);
});

api.delete('/adhoc/:id', async (req, res) => {
  await pool.query('DELETE FROM adhoc_tasks WHERE id = $1', [needId(req.params.id)]);
  res.status(204).end();
});

// ---------- Dashboard ----------

const sum = (days) => days.reduce(
  (a, d) => ({ done: a.done + d.done, total: a.total + d.total }), { done: 0, total: 0 });
const complete = (d) => d.total > 0 && d.done === d.total;

api.get('/dashboard', async (req, res) => {
  const today = needDate(req.query.today, 'today');
  const days = await buildDays(addDays(today, -364), today);
  const last30 = days.slice(-30);

  // Current streak: consecutive fully-completed days ending today (or yesterday,
  // since today is still in progress). Days with no tasks neither count nor break it.
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (d.total === 0) continue;
    if (complete(d)) streak++;
    else if (d.date === today) continue;
    else break;
  }
  let best = 0;
  let run = 0;
  for (const d of days) {
    if (d.total === 0) continue;
    run = complete(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }

  // Per routine and per type, over the last 30 days.
  const perRoutine = new Map();
  const perType = { weekday: { done: 0, total: 0 }, weekend: { done: 0, total: 0 },
    specific: { done: 0, total: 0 }, adhoc: { done: 0, total: 0 } };
  for (const d of last30) {
    for (const t of d.tasks) {
      perType[t.kind].total++;
      if (t.done) perType[t.kind].done++;
      if (t.type !== 'routine') continue;
      const r = perRoutine.get(t.id) ?? { id: t.id, title: t.title, kind: t.kind, days: t.days, done: 0, total: 0 };
      r.total++;
      if (t.done) r.done++;
      perRoutine.set(t.id, r);
    }
  }

  res.json({
    today: sum(days.slice(-1)),
    week: sum(days.filter((d) => d.date >= mondayOf(today))),
    month: sum(days.filter((d) => d.date >= monthStart(today))),
    streak,
    bestStreak: best,
    last30: last30.map(({ date, done, total }) => ({ date, done, total })),
    routines: [...perRoutine.values()].sort((a, b) => b.done / b.total - a.done / a.total),
    byType: perType,
  });
});

// ---------- Errors ----------

api.use((err, req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});
