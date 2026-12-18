// Theme picker. The theme itself is applied by a tiny script in <head> (before the
// page paints) so there is no flash of the wrong colours; this wires up the menu.

export const THEMES = { classic: 'Classic', christmas: 'Christmas' };
export const DEFAULT_THEME = 'christmas';

const ICONS = { classic: '/favicon-classic.svg', christmas: '/favicon.svg' };

export function currentTheme() {
  const t = document.documentElement.dataset.theme;
  return t in THEMES ? t : DEFAULT_THEME;
}

export function applyTheme(theme) {
  if (!(theme in THEMES)) theme = DEFAULT_THEME;
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch { /* storage unavailable */ }
  const icon = document.querySelector('link[rel="icon"]');
  if (icon) icon.href = ICONS[theme];
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

const select = document.getElementById('theme-select');
select.innerHTML = Object.entries(THEMES)
  .map(([value, label]) => `<option value="${value}">${label}</option>`)
  .join('');
select.value = currentTheme();
select.addEventListener('change', () => applyTheme(select.value));

const icon = document.querySelector('link[rel="icon"]');
if (icon) icon.href = ICONS[currentTheme()];
