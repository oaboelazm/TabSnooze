import { createTranslator } from './i18n.js';

let activeMediaQuery = null;
let lastKnownSettings = null;

function resolveTheme(themeSetting) {
  if (themeSetting === 'light') return 'light';
  if (themeSetting === 'dark') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyThemeAndLocale(settings) {
  lastKnownSettings = settings;
  const lang = settings?.lang === 'ar' ? 'ar' : 'en';
  const t = createTranslator(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  const themePref = settings?.theme || 'system';
  const resolvedTheme = resolveTheme(themePref);
  const accent = settings?.accentColor || 'indigo';

  document.documentElement.setAttribute('data-theme', resolvedTheme);
  document.documentElement.setAttribute('data-accent', accent);

  try {
    localStorage.setItem('ts_boot_theme', themePref);
    localStorage.setItem('ts_boot_accent', accent);
  } catch {
    // Ignore
  }

  if (!activeMediaQuery && window.matchMedia) {
    activeMediaQuery = window.matchMedia('(prefers-color-scheme: light)');
    activeMediaQuery.addEventListener('change', () => {
      if ((lastKnownSettings?.theme || 'system') === 'system') {
        document.documentElement.setAttribute('data-theme', resolveTheme('system'));
      }
    });
  }

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  });
  return t;
}

export function renderFavicon(container, favIconUrl, labelText) {
  container.innerHTML = '';
  if (favIconUrl && (favIconUrl.startsWith('http') || favIconUrl.startsWith('data:image/'))) {
    const img = document.createElement('img');
    img.src = favIconUrl;
    img.alt = '';
    img.addEventListener('error', () => {
      container.textContent = (labelText || 'W').slice(0, 1);
    });
    container.appendChild(img);
  } else {
    container.textContent = (labelText || 'W').slice(0, 1);
  }
}
