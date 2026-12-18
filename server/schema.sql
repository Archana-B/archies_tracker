-- Recurring tasks ("routines").
--   kind = 'weekday'  -> every Mon–Fri
--   kind = 'weekend'  -> every Sat–Sun
--   kind = 'specific' -> only on the days listed in `days` (0 = Sun … 6 = Sat)
-- A routine applies from start_date (inclusive) until end_date (exclusive),
-- so deleting one keeps its past history intact.
CREATE TABLE IF NOT EXISTS routines (
  id          SERIAL PRIMARY KEY,
  title       TEXT        NOT NULL,
  kind        TEXT        NOT NULL CHECK (kind IN ('weekday', 'weekend', 'specific')),
  days        SMALLINT[]  NOT NULL DEFAULT '{}',
  start_date  DATE        NOT NULL DEFAULT CURRENT_DATE,
  end_date    DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per routine per day it was completed.
CREATE TABLE IF NOT EXISTS routine_checks (
  routine_id  INT  NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  day         DATE NOT NULL,
  PRIMARY KEY (routine_id, day)
);
CREATE INDEX IF NOT EXISTS routine_checks_day_idx ON routine_checks (day);

-- One-off tasks tied to a single day.
CREATE TABLE IF NOT EXISTS adhoc_tasks (
  id          SERIAL PRIMARY KEY,
  title       TEXT        NOT NULL,
  day         DATE        NOT NULL,
  done        BOOLEAN     NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS adhoc_tasks_day_idx ON adhoc_tasks (day);

-- Reminders: notes for a day, optionally at a time. They are not tasks, so they
-- have no done state and don't count towards progress or the dashboard.
CREATE TABLE IF NOT EXISTS reminders (
  id          SERIAL PRIMARY KEY,
  title       TEXT        NOT NULL,
  day         DATE        NOT NULL,
  at          TIME,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reminders_day_idx ON reminders (day);

-- A routine is either a recurring task or a recurring reminder (with an optional time).
-- Recurring reminders show with the day's reminders and never count as tasks.
ALTER TABLE routines ADD COLUMN IF NOT EXISTS item TEXT NOT NULL DEFAULT 'task' CHECK (item IN ('task', 'reminder'));
ALTER TABLE routines ADD COLUMN IF NOT EXISTS at TIME;
