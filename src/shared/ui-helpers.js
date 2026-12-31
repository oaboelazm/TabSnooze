import { createTranslator } from './i18n.js';

export function applyThemeAndLocale(settings) {
  const lang = settings?.lang === 'ar' ? 'ar' : 'en';
  const t = createTranslator(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  let resolvedTheme = settings?.theme || 'dark';
  if (resolvedTheme === 'system') {
    resolvedTheme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.setAttribute('data-theme', resolvedTheme);
  document.documentElement.setAttribute('data-accent', settings?.accentColor || 'indigo');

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
