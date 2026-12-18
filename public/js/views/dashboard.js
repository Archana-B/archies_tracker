import { api } from '../api.js';
import { todayLocal, shortDate, DAY_SHORT, dow } from '../dates.js';
import { esc, pct, progressBar, kindLabel } from '../ui.js';

function tile(label, done, total, accent = false) {
  return `
    <div class="tile ${accent ? 'accent' : ''}">
      <div class="label">${label}</div>
      <div class="value">${total ? `${pct(done, total)}%` : '—'}</div>
      <div class="sub">${done} of ${total} tasks</div>
      ${progressBar(done, total)}
    </div>`;
}

/** Daily completion % for the last 30 days: one series, bars from a zero baseline. */
function dailyChart(series) {
  const W = 720, H = 220, padL = 34, padR = 6, padT = 10, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const step = plotW / series.length;
  const barW = Math.max(4, step - 4); // 4px gap between bars
  const y = (p) => padT + plotH - (p / 100) * plotH;
  const r = 4;

  const grid = [0, 50, 100].map((p) => `
    <line x1="${padL}" x2="${W - padR}" y1="${y(p)}" y2="${y(p)}"></line>`).join('');
  const yLabels = [0, 50, 100].map((p) => `
    <text x="${padL - 8}" y="${y(p) + 4}" text-anchor="end">${p}%</text>`).join('');

  const cols = series.map((d, i) => {
    const x = padL + i * step + (step - barW) / 2;
    const p = pct(d.done, d.total);
    const top = y(p);
    const base = y(0);
    const h = base - top;
    const rr = Math.min(r, h, barW / 2);
    // Rounded top, square base anchored to the baseline.
    const mark = !d.total
      ? ''
      : h <= 0
        ? `<rect class="zero" x="${x}" y="${base - 2}" width="${barW}" height="2"></rect>`
        : `<path class="bar-mark ${p === 100 ? 'full' : ''}" d="M${x},${base} V${top + rr} Q${x},${top} ${x + rr},${top}
             H${x + barW - rr} Q${x + barW},${top} ${x + barW},${top + rr} V${base} Z"></path>`;
    const tip = d.total
      ? `${DAY_SHORT[dow(d.date)]} ${shortDate(d.date)} · ${d.done}/${d.total} done (${p}%)`
      : `${DAY_SHORT[dow(d.date)]} ${shortDate(d.date)} · no tasks`;
    const label = i % 7 === series.length % 7 || i === series.length - 1
      ? `<text x="${x + barW / 2}" y="${H - 8}" text-anchor="middle">${i === series.length - 1 ? 'Today' : shortDate(d.date)}</text>`
      : '';
    return `<g class="col" data-tip="${esc(tip)}" data-x="${x + barW / 2}" data-y="${Math.min(top, base - 2)}">
      <rect class="hit" x="${padL + i * step}" y="${padT}" width="${step}" height="${plotH}"></rect>${mark}</g>
      <g class="axis">${label}</g>`;
  }).join('');

  return `
    <div class="chart" id="daily-chart">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily completion rate for the last 30 days">
        <g class="grid">${grid}</g>
        <g class="axis">${yLabels}</g>
        ${cols}
      </svg>
      <div class="tooltip" hidden></div>
    </div>`;
}

function wireTooltip(root) {
  const chart = root.querySelector('#daily-chart');
  if (!chart) return;
  const svg = chart.querySelector('svg');
  const tipEl = chart.querySelector('.tooltip');
  chart.addEventListener('mouseover', (e) => {
    const col = e.target.closest('.col');
    if (!col) return;
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    tipEl.textContent = col.dataset.tip;
    tipEl.style.left = `${Number(col.dataset.x) * scale}px`;
    tipEl.style.top = `${Number(col.dataset.y) * scale}px`;
    tipEl.hidden = false;
  });
  chart.addEventListener('mouseleave', () => { tipEl.hidden = true; });
}

function hbar(label, sub, done, total) {
  return `
    <div class="hbar">
      <div class="top"><span>${esc(label)}${sub ? ` <span class="days">· ${esc(sub)}</span>` : ''}</span>
        <span class="num">${done}/${total} · ${pct(done, total)}%</span></div>
      ${progressBar(done, total)}
    </div>`;
}

export async function renderDashboard(el) {
  const today = todayLocal();
  const d = await api.dashboard(today);

  const types = [
    ['Weekday routines', d.byType.weekday],
    ['Weekend routines', d.byType.weekend],
    ['Specific-day routines', d.byType.specific],
    ['One-off tasks', d.byType.adhoc],
  ].filter(([, v]) => v.total);

  el.innerHTML = `
    <div class="toolbar"><h1 style="text-align:left">Dashboard</h1></div>
    <div class="tiles">
      ${tile('Today', d.today.done, d.today.total, true)}
      ${tile('This week', d.week.done, d.week.total)}
      ${tile('This month', d.month.done, d.month.total)}
      <div class="tile">
        <div class="label">Current streak</div>
        <div class="value">${d.streak} <span style="font-size:1rem;font-weight:550">day${d.streak === 1 ? '' : 's'}</span></div>
        <div class="sub">Best in the last year: ${d.bestStreak} day${d.bestStreak === 1 ? '' : 's'}</div>
      </div>
    </div>
    <div class="panels">
      <section class="panel">
        <h2>Daily completion · last 30 days</h2>
        <p class="panel-sub">Share of each day's tasks completed. Bars marked <i class="swatch full"></i> are days with everything done.</p>
        ${dailyChart(d.last30)}
      </section>
      <section class="panel">
        <h2>By task type · last 30 days</h2>
        <p class="panel-sub">Completed of scheduled.</p>
        <div class="hbars">
          ${types.length ? types.map(([l, v]) => hbar(l, '', v.done, v.total)).join('') : '<p class="empty">No tasks yet.</p>'}
        </div>
      </section>
      <section class="panel wide">
        <h2>Routines · last 30 days</h2>
        <p class="panel-sub">How consistently each recurring task gets done, best first.</p>
        <div class="hbars">
          ${d.routines.length
            ? d.routines.map((r) => hbar(r.title, kindLabel(r), r.done, r.total)).join('')
            : '<p class="empty">No routines yet. <a href="#/routines">Add some</a>.</p>'}
        </div>
      </section>
    </div>`;

  wireTooltip(el);
}
