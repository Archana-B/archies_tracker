// Date helpers shared by the browser and the server.
// All dates are plain 'YYYY-MM-DD' strings; arithmetic is done in UTC so
// daylight-saving changes never shift a day.

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const pad = (n) => String(n).padStart(2, '0');

export const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const fmt = (d) => d.toISOString().slice(0, 10);

export const addDays = (s, n) => {
  const d = parse(s);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
};

/** 0 = Sunday … 6 = Saturday */
export const dow = (s) => parse(s).getUTCDay();
export const isWeekend = (s) => dow(s) === 0 || dow(s) === 6;

/** Weeks start on Monday. */
export const mondayOf = (s) => addDays(s, -((dow(s) + 6) % 7));

export const monthStart = (s) => s.slice(0, 8) + '01';
export const addMonths = (s, n) => {
  const d = parse(monthStart(s));
  d.setUTCMonth(d.getUTCMonth() + n);
  return fmt(d);
};
export const monthEnd = (s) => addDays(addMonths(s, 1), -1);

export const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function range(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export const dayNum = (s) => Number(s.slice(8, 10));
export const monthName = (s) => MONTHS[Number(s.slice(5, 7)) - 1];
export const shortDate = (s) => `${dayNum(s)} ${monthName(s).slice(0, 3)}`;
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
