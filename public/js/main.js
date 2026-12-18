import { renderWeek } from './views/week.js';
import { renderMonth } from './views/month.js';
import { renderDashboard } from './views/dashboard.js';
import { renderRoutines } from './views/routines.js';
import { esc } from './ui.js';
import './reminders.js';

const routes = {
  week: renderWeek,
  month: renderMonth,
  dashboard: renderDashboard,
  routines: renderRoutines,
};

let renderId = 0;

async function route() {
  const [, name = 'week', param] = location.hash.replace(/^#/, '').split('/');
  const render = routes[name] ?? renderWeek;
  const id = ++renderId;

  document.querySelectorAll('[data-nav]').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === (routes[name] ? name : 'week'));
  });

  // Fresh container per route so old event handlers never leak between views.
  const view = document.getElementById('view');
  const fresh = view.cloneNode(false);
  fresh.innerHTML = '<div class="loading">Loading…</div>';
  view.replaceWith(fresh);
  try {
    await render(fresh, param);
  } catch (err) {
    if (id === renderId) fresh.innerHTML = `<div class="loading">Could not load: ${esc(err.message)}</div>`;
  }
}

window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
route();
