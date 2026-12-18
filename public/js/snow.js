// Gentle falling snow on a canvas behind the page content.
// Turn it on or off with the ❄ button in the top bar (remembered per browser).
// Stays off for people who ask their system for reduced motion, and only runs in the Christmas theme.

const canvas = document.getElementById('snow');
const toggle = document.getElementById('snow-toggle');
const ctx = canvas.getContext('2d');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let flakes = [];
let running = false;
let frame = 0;
let w = 0;
let h = 0;

function readPref() {
  try { return localStorage.getItem('snow') !== 'off'; } catch { return true; }
}
function savePref(on) {
  try { localStorage.setItem('snow', on ? 'on' : 'off'); } catch { /* storage unavailable */ }
}

function makeFlake(anywhere) {
  const r = Math.random() * 2.4 + 0.8;
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -10,
    r,
    speed: r * 0.35 + 0.25,
    drift: Math.random() * Math.PI * 2,
    glyph: r > 2.6 && Math.random() < 0.5, // a few bigger ones are drawn as ❄
    alpha: Math.random() * 0.5 + 0.45,
  };
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.round(Math.min(140, (w * h) / 11000));
  flakes = Array.from({ length: count }, () => makeFlake(true));
}

function tick() {
  ctx.clearRect(0, 0, w, h);
  for (const f of flakes) {
    f.drift += 0.01;
    f.y += f.speed;
    f.x += Math.sin(f.drift) * 0.4;
    if (f.y > h + 10) Object.assign(f, makeFlake(false));
    if (f.x > w + 10) f.x = -10;
    if (f.x < -10) f.x = w + 10;

    ctx.globalAlpha = f.alpha;
    ctx.fillStyle = '#fff';
    if (f.glyph) {
      ctx.font = `${f.r * 5}px system-ui`;
      ctx.fillText('❄', f.x, f.y);
    } else {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  frame = requestAnimationFrame(tick);
}

function setSnow(on) {
  toggle.setAttribute('aria-pressed', String(on));
  toggle.title = on ? 'Stop the snow' : 'Let it snow';
  if (on && !running) {
    running = true;
    resize();
    tick();
  } else if (!on && running) {
    running = false;
    cancelAnimationFrame(frame);
    ctx.clearRect(0, 0, w, h);
  }
}

toggle.addEventListener('click', () => {
  const on = toggle.getAttribute('aria-pressed') !== 'true';
  savePref(on);
  setSnow(on);
});
window.addEventListener('resize', () => { if (running) resize(); });

const isChristmas = () => document.documentElement.dataset.theme === 'christmas';
const wanted = () => isChristmas() && !reduceMotion && readPref();
window.addEventListener('themechange', () => setSnow(wanted()));

setSnow(wanted());
