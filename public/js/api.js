async function req(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  days: (from, to) => req('GET', `/api/days?from=${from}&to=${to}`),
  dashboard: (today) => req('GET', `/api/dashboard?today=${today}`),

  routines: (today) => req('GET', `/api/routines?today=${today}`),
  addRoutine: (r) => req('POST', '/api/routines', r),
  updateRoutine: (id, r) => req('PATCH', `/api/routines/${id}`, r),
  deleteRoutine: (id, today) => req('DELETE', `/api/routines/${id}?today=${today}`),
  checkRoutine: (id, date, done) => req('PUT', `/api/routines/${id}/check`, { date, done }),

  addAdhoc: (title, date) => req('POST', '/api/adhoc', { title, date }),
  updateAdhoc: (id, patch) => req('PATCH', `/api/adhoc/${id}`, patch),
  deleteAdhoc: (id) => req('DELETE', `/api/adhoc/${id}`),

  addReminder: (title, date, time) => req('POST', '/api/reminders', { title, date, time }),
  updateReminder: (id, patch) => req('PATCH', `/api/reminders/${id}`, patch),
  deleteReminder: (id) => req('DELETE', `/api/reminders/${id}`),
};
