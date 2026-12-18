# archies_tracker

A personal daily to-do tracker with week, month and dashboard views.
It's a Node.js app: an Express API plus a plain-JavaScript frontend served by the same process, with data stored in PostgreSQL.

## Run it

```bash
npm install
npm start          # or: npm run dev   (restarts on file changes)
```

Open http://localhost:4100.

Configuration lives in `.env`. Copy `.env.example` if you're setting up from scratch:

```
DATABASE_URL=postgres://USER:PASSWORD@localhost:5433/archies_tracker
PORT=4100
```

The tables are created automatically on startup (`server/schema.sql`).
The database itself was created in the `apc-postgres` Docker container with:

```bash
docker exec apc-postgres psql -U apc -d postgres -c 'CREATE DATABASE archies_tracker;'
```

## Task types

| Type | Where you add it | Shows up on |
|---|---|---|
| Weekday routine | Routines page | Every Mon–Fri |
| Weekend routine | Routines page | Every Sat–Sun |
| Specific-day routine | Routines page (pick the days) | Only the chosen weekdays |
| Recurring reminder | Routines page (switch to 🔔 Reminder) | Same schedules as routines, shown as reminders |
| One-off task | "+ Add a task" in any day column of the week view | That one day |

**Reminders** are separate from tasks: add one with "🔔 Add a reminder" at the bottom of any day column, optionally with a time. They show at the top of that day with a 🔔, have no checkbox, and don't count towards progress or the dashboard. Reminders can also repeat: on the Routines page, switch the add form to **🔔 Reminder** to add a weekday, weekend or specific-day reminder (with an optional time); edit or delete those on the Routines page. The month view shows a 🔔 on days that have reminders. While the tracker is open in a browser tab, a timed reminder pops up when it's due (as a desktop notification if you allow it, and always as a message on the page).

Routines appear from the day you add them. Deleting a routine removes it from today onward and keeps its past check-offs, so your history and metrics stay accurate.

## Pages

- **Week** (`#/week/YYYY-MM-DD`): one column per day, Monday to Sunday. Tick tasks off and add one-offs.
- **Month** (`#/month/YYYY-MM`): calendar with each day's progress. Click a day or the WEEK strip to open that week.
- **Dashboard** (`#/dashboard`): today, this week and this month completion; current and best streak (days with every task done); a 30-day daily chart; completion by task type and by routine.
- **Routines** (`#/routines`): add, rename or remove recurring tasks.

## Themes

Pick a theme from the menu at the right of the top bar; your choice is remembered in the browser.

- **Christmas** (default): pine green and berry red, fairy lights, candy-cane stripes and falling snow (toggle the snow with the ❄ button).
- **Classic**: the original matte yellow and mild blue.

Each task type has its own text colour in both themes. All colours are tokens at the top of `public/styles.css`, one block per theme, so adding a theme means adding one block plus an entry in `public/js/theme.js`.

## Layout

```
server/
  index.js     Express app: serves /api and the static frontend
  routes.js    API endpoints and task/metric calculation
  db.js        Postgres pool and schema migration
  schema.sql   Tables: routines, routine_checks, adhoc_tasks, reminders
public/
  index.html, styles.css
  js/          main.js (router), api.js, dates.js (shared with the server), ui.js, theme.js, snow.js, reminders.js, views/*
  img/         Christmas charms (SVG)
```
