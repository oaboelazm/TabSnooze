import {
  ACCENT_PALETTES,
  ALARM_NAMES,
  CHROME_GROUP_COLOR_LIST,
  DEFAULT_SETTINGS,
  OVERDUE_DIGEST_THRESHOLD,
} from '../shared/constants.js';
import { createTranslator } from '../shared/i18n.js';
import {
  getAllState,
  makeId,
  saveActiveToasts,
  saveHistory,
  saveLastAction,
  saveSettings,
  saveSnoozes,
  saveStats,
} from '../shared/storage.js';
import {
  computeNextRecurringWake,
  computePresetWakeTime,
  getDomainLabel,
  getWorkdays,
  isSnoozableUrl,
} from '../shared/time.js';

let workQueue = Promise.resolve();

function enqueueWork(fn) {
  const next = workQueue.then(fn, fn);
  workQueue = next.catch(() => {});
  return next;
}

function sanitizeFavicon(url) {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:image/')) {
    return url;
  }
  return '';
}

function normalizeUrlForCompare(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = parsed.hash || '';
    return parsed.href;
  } catch {
    return String(url || '').trim();
  }
}

function isInjectableWebTab(tab) {
  return Boolean(
    tab?.id &&
      typeof tab.url === 'string' &&
      (tab.url.startsWith('http://') || tab.url.startsWith('https://'))
  );
}

/**
 * Self-contained floating alert stack synchronized across all browser tabs.
 * Executed inside chrome.scripting.executeScript — must remain completely standalone.
 */
function syncInPageToastStack(toasts, config) {
  const STACK_ID = 'tabsnooze-wake-stack';
  const existingHost = document.getElementById(STACK_ID);

  if (!Array.isArray(toasts) || toasts.length === 0) {
    if (existingHost) {
      if (existingHost._tsAgeTimer) clearInterval(existingHost._tsAgeTimer);
      existingHost.remove();
    }
    return;
  }

  const pos = config.position || (config.isRtl ? 'top-left' : 'top-right');
  const isLeft = pos.endsWith('left');
  const isBottom = pos.startsWith('bottom');
  const accent1 = config.accentPrimary || '#6366f1';
  const accent2 = config.accentSecondary || '#8b5cf6';
  const durationMs = Math.max(3000, Number(config.durationMs) || 10_000);
  const isLight =
    config.themeSetting === 'light' ||
    (config.themeSetting === 'system' &&
      window.matchMedia('(prefers-color-scheme: light)').matches);

  const formatAge = (wokenAt) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - wokenAt) / 1000));
    if (diffSec < 45) return config.isRtl ? 'الآن' : 'now';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return config.isRtl ? `منذ ${mins} د` : `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return config.isRtl ? `منذ ${hrs} س` : `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return config.isRtl ? `منذ ${days} ي` : `${days}d ago`;
  };

  const buildStackCss = () => `
    :host { all: initial; }
    .ts-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 368px;
      max-width: calc(100vw - 24px);
      max-height: calc(100vh - 24px);
      overflow-y: auto;
      padding: 8px 14px 18px 14px;
    }
    .ts-banner {
      pointer-events: auto;
      position: relative;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', 'Tajawal', system-ui, sans-serif;
      direction: ${config.isRtl ? 'rtl' : 'ltr'};
      background: ${isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(18, 21, 32, 0.92)'};
      color: ${isLight ? '#0f172a' : '#f3f5f9'};
      border: 1px solid ${isLight ? 'rgba(15, 23, 42, 0.11)' : 'rgba(255, 255, 255, 0.12)'};
      border-radius: 16px;
      box-shadow:
        0 20px 48px rgba(0, 0, 0, ${isLight ? '0.15' : '0.52'}),
        inset 0 1px 0 rgba(255, 255, 255, ${isLight ? '0.85' : '0.10'});
      -webkit-backdrop-filter: blur(26px) saturate(185%);
      backdrop-filter: blur(26px) saturate(185%);
      padding: 12px 13px;
      display: flex;
      gap: 11px;
      align-items: flex-start;
      overflow: hidden;
      transform: translateX(${isLeft ? '-120%' : '120%'});
      opacity: 0;
      transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease;
    }
    .ts-banner.ts-in {
      transform: translateX(0);
      opacity: 1;
    }
    .ts-banner.ts-out {
      transform: translateX(${isLeft ? '-120%' : '120%'});
      opacity: 0;
      transition: transform 0.22s ease-in, opacity 0.18s ease-in;
    }
    .ts-app-icon {
      width: 36px;
      height: 36px;
      border-radius: 9px;
      flex-shrink: 0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, ${isLight ? '0.18' : '0.35'});
    }
    .ts-content {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .ts-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .ts-app-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 600;
      color: ${isLight ? '#475569' : '#98a2b3'};
    }
    .ts-app-name {
      color: ${isLight ? '#0f172a' : '#f3f5f9'};
      font-weight: 700;
    }
    .ts-close {
      width: 22px;
      height: 22px;
      border-radius: 999px;
      border: none;
      background: ${isLight ? '#f1f3f9' : '#171b28'};
      color: ${isLight ? '#475569' : '#98a2b3'};
      font-size: 14px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.12s ease, color 0.12s ease;
    }
    .ts-close:hover {
      background: ${isLight ? '#e2e8f0' : '#1e2334'};
      color: ${isLight ? '#0f172a' : '#ffffff'};
    }
    .ts-title {
      font-size: 13px;
      font-weight: 700;
      line-height: 1.32;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .ts-domain {
      font-size: 11px;
      color: ${isLight ? '#64748b' : '#98a2b3'};
    }
    .ts-note {
      margin-top: 2px;
      font-size: 11.5px;
      line-height: 1.35;
      padding: 5px 8px;
      border-radius: 8px;
      background: ${isLight ? '#f1f3f9' : '#0e111a'};
      border: 1px solid ${isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.08)'};
      border-${config.isRtl ? 'right' : 'left'}: 3px solid ${accent1};
      color: ${isLight ? '#334155' : '#cbd5e1'};
      word-break: break-word;
    }
    .ts-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 5px;
      flex-wrap: wrap;
    }
    .ts-btn {
      border: 1px solid ${isLight ? 'rgba(15, 23, 42, 0.11)' : 'rgba(255, 255, 255, 0.12)'};
      background: ${isLight ? '#f1f3f9' : '#171b28'};
      color: ${isLight ? '#0f172a' : '#f3f5f9'};
      font-size: 11.5px;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.12s ease;
    }
    .ts-btn:hover {
      background: ${isLight ? '#e2e8f0' : '#1e2334'};
    }
    .ts-btn.primary {
      border: none;
      background: linear-gradient(135deg, ${accent1}, ${accent2});
      color: #ffffff;
      box-shadow: 0 3px 10px rgba(0, 0, 0, ${isLight ? '0.16' : '0.30'});
    }
    .ts-btn.primary:hover {
      opacity: 0.95;
    }
    .ts-progress {
      position: absolute;
      bottom: 0;
      left: 0;
      height: 2px;
      width: 100%;
      background: linear-gradient(90deg, ${accent1}, #10b981);
      transform-origin: ${config.isRtl ? 'right' : 'left'};
      transition: transform ${durationMs}ms linear;
    }
  `;

  let stackHost = existingHost;
  if (!stackHost) {
    stackHost = document.createElement('div');
    stackHost.id = STACK_ID;
    const root = stackHost.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    const list = document.createElement('div');
    list.className = 'ts-stack';
    root.append(style, list);
    document.documentElement.appendChild(stackHost);
  }

  stackHost.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;margin:0;padding:0;${isBottom ? 'bottom:8px;top:auto;' : 'top:8px;bottom:auto;'}${isLeft ? 'left:4px;right:auto;' : 'right:4px;left:auto;'}`;
  const styleEl = stackHost.shadowRoot.querySelector('style');
  if (styleEl) styleEl.textContent = buildStackCss();

  const stackList = stackHost.shadowRoot.querySelector('.ts-stack');
  if (!stackList) return;

  const incomingIds = new Set(toasts.map((t) => t.id));
  for (const node of [...stackList.querySelectorAll('.ts-banner')]) {
    if (!incomingIds.has(node.dataset.toastId)) {
      node.remove();
    }
  }

  const ordered = isBottom ? [...toasts] : [...toasts].reverse();
  for (const item of ordered) {
    const existingBanner = stackList.querySelector(`[data-toast-id="${item.id}"]`);
    if (existingBanner) {
      const ageEl = existingBanner.querySelector('.ts-age');
      if (ageEl) ageEl.textContent = formatAge(item.wokenAt);
      const iconGrad = existingBanner.querySelector('#tsbg');
      if (iconGrad) {
        const stops = iconGrad.querySelectorAll('stop');
        if (stops[1]) stops[1].setAttribute('stop-color', accent1);
        if (stops[2]) stops[2].setAttribute('stop-color', accent2);
      }
      continue;
    }

    const banner = document.createElement('div');
    banner.className = 'ts-banner';
    banner.dataset.toastId = item.id;
    banner.dataset.wokenAt = String(item.wokenAt);

    const iconWrap = document.createElement('div');
    iconWrap.className = 'ts-app-icon';
    iconWrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 512 512" fill="none"><defs><linearGradient id="tsbg" x1="48" y1="32" x2="464" y2="480" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#1E1B4B"/><stop offset="50%" stop-color="${accent1}"/><stop offset="100%" stop-color="${accent2}"/></linearGradient><linearGradient id="tsmoon" x1="168" y1="138" x2="364" y2="374" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#E0E7FF"/></linearGradient></defs><rect x="0" y="0" width="512" height="512" rx="124" fill="url(#tsbg)"/><path d="M294 148C231.5 148 181 198.5 181 261C181 323.5 231.5 374 294 374C320.2 374 344.3 365.1 363.5 350.1C318.9 348.7 283 312.1 283 267.1C283 221.3 320.1 184.2 365.9 184.1C346.4 161.9 321.6 148 294 148Z" fill="url(#tsmoon)"/><path d="M358 124L368.5 151.5L396 162L368.5 172.5L358 200L347.5 172.5L320 162L347.5 151.5L358 124Z" fill="#FBBF24"/></svg>`;

    const content = document.createElement('div');
    content.className = 'ts-content';

    const top = document.createElement('div');
    top.className = 'ts-top';

    const appMeta = document.createElement('div');
    appMeta.className = 'ts-app-meta';
    const appName = document.createElement('span');
    appName.className = 'ts-app-name';
    appName.textContent = 'TabSnooze';
    const sep = document.createElement('span');
    sep.textContent = '·';
    const ageSpan = document.createElement('span');
    ageSpan.className = 'ts-age';
    ageSpan.textContent = formatAge(item.wokenAt);
    appMeta.append(appName, sep, ageSpan);

    if (item.bundleCount > 1) {
      const bSpan = document.createElement('span');
      bSpan.textContent = config.isRtl ? `(${item.bundleCount} تابات)` : `(${item.bundleCount} tabs)`;
      appMeta.appendChild(bSpan);
    }

    const closeBtn = document.createElement('button');
    closeBtn.className = 'ts-close';
    closeBtn.textContent = '×';
    closeBtn.title = config.dismissLabel;

    top.append(appMeta, closeBtn);
    content.appendChild(top);

    const titleEl = document.createElement('div');
    titleEl.className = 'ts-title';
    titleEl.textContent = item.title;
    content.appendChild(titleEl);

    if (item.domain) {
      const domEl = document.createElement('div');
      domEl.className = 'ts-domain';
      domEl.textContent = item.domain;
      content.appendChild(domEl);
    }

    if (config.showNote && item.note) {
      const noteEl = document.createElement('div');
      noteEl.className = 'ts-note';
      noteEl.textContent = `📝 ${item.note}`;
      content.appendChild(noteEl);
    }

    const actions = document.createElement('div');
    actions.className = 'ts-actions';

    const dismissLocally = () => {
      banner.classList.remove('ts-in');
      banner.classList.add('ts-out');
      setTimeout(() => {
        banner.remove();
        if (stackList.children.length === 0) {
          if (stackHost._tsAgeTimer) clearInterval(stackHost._tsAgeTimer);
          stackHost.remove();
        }
      }, 220);
    };

    if (item.showOpenButton) {
      const openBtn = document.createElement('button');
      openBtn.className = 'ts-btn primary';
      openBtn.textContent = config.openLabel;
      openBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({
          type: 'TOAST_OPEN_WOKEN',
          toastId: item.id,
          tabId: item.targetTabId,
          windowId: item.targetWindowId,
          historyId: item.historyId,
          isPreviewTest: item.isPreviewTest,
        });
        dismissLocally();
      });
      actions.appendChild(openBtn);
    }

    const snooze30Btn = document.createElement('button');
    snooze30Btn.className = 'ts-btn';
    snooze30Btn.textContent = config.snooze30Label;
    snooze30Btn.addEventListener('click', () => {
      chrome.runtime.sendMessage({
        type: 'TOAST_RESNOOZE',
        toastId: item.id,
        historyId: item.historyId,
        closeTabIds: item.openedTabIds,
        minutes: 30,
        isPreviewTest: item.isPreviewTest,
      });
      dismissLocally();
    });
    actions.appendChild(snooze30Btn);

    content.appendChild(actions);
    banner.append(iconWrap, content);

    let expireTimer = null;
    if (item.expiresAt) {
      const remaining = Math.max(500, item.expiresAt - Date.now());
      const progress = document.createElement('div');
      progress.className = 'ts-progress';
      progress.style.transition = `transform ${remaining}ms linear`;
      banner.appendChild(progress);
      requestAnimationFrame(() => {
        progress.style.transform = 'scaleX(0)';
      });
      expireTimer = setTimeout(() => {
        chrome.runtime.sendMessage({ type: 'TOAST_DISMISS', toastId: item.id });
        dismissLocally();
      }, remaining);
      banner.addEventListener('mouseenter', () => {
        clearTimeout(expireTimer);
        progress.style.transition = 'none';
      });
      banner.addEventListener('mouseleave', () => {
        expireTimer = setTimeout(() => {
          chrome.runtime.sendMessage({ type: 'TOAST_DISMISS', toastId: item.id });
          dismissLocally();
        }, 4_000);
      });
    }

    closeBtn.addEventListener('click', () => {
      if (expireTimer) clearTimeout(expireTimer);
      chrome.runtime.sendMessage({ type: 'TOAST_DISMISS', toastId: item.id });
      dismissLocally();
    });

    stackList.appendChild(banner);
    if (config.animate) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => banner.classList.add('ts-in'));
      });
    } else {
      banner.style.transition = 'none';
      banner.classList.add('ts-in');
      requestAnimationFrame(() => {
        banner.style.transition = '';
      });
    }
  }

  if (stackHost._tsAgeTimer) clearInterval(stackHost._tsAgeTimer);
  stackHost._tsAgeTimer = setInterval(() => {
    for (const banner of stackList.querySelectorAll('.ts-banner')) {
      const wokenAt = Number(banner.dataset.wokenAt);
      const ageEl = banner.querySelector('.ts-age');
      if (ageEl && Number.isFinite(wokenAt)) {
        ageEl.textContent = formatAge(wokenAt);
      }
    }
  }, 10_000);
}

function buildToastConfig(settings) {
  const isAr = settings.lang === 'ar';
  const palette = ACCENT_PALETTES[settings.accentColor] || ACCENT_PALETTES.indigo;
  return {
    isRtl: isAr,
    themeSetting: settings.theme || 'system',
    position: settings.toastPosition || (isAr ? 'top-left' : 'top-right'),
    durationMs: Math.max(3, Number(settings.toastDurationSec) || 10) * 1000,
    accentPrimary: palette.primary,
    accentSecondary: palette.secondary,
    showNote: settings.showNoteInToast !== false,
    openLabel: isAr ? 'فتح التاب' : 'Open Tab',
    snooze30Label: isAr ? 'تأجيل +30د' : 'Snooze +30m',
    dismissLabel: isAr ? 'إغلاق' : 'Dismiss',
  };
}

async function pruneExpiredToasts(stateArg) {
  const state = stateArg || (await getAllState());
  const now = Date.now();
  const valid = (state.activeToasts || []).filter(
    (t) => !t.expiresAt || t.expiresAt > now
  );
  if (valid.length !== (state.activeToasts || []).length) {
    state.activeToasts = valid;
    await saveActiveToasts(valid);
  }
  return state;
}

async function syncToastsToTab(tabId, stateArg, { animate = false } = {}) {
  const state = await pruneExpiredToasts(stateArg);
  const toastMode = state.settings.wakeToastMode || (state.settings.wakeToast === false ? 'off' : 'persistent');
  const payloadToasts = toastMode === 'off' ? [] : state.activeToasts;
  const config = { ...buildToastConfig(state.settings), animate };

  const perTabToasts = payloadToasts.map((item) => ({
    ...item,
    showOpenButton: item.isPreviewTest || item.notifyOnly || item.targetTabId !== tabId,
  }));

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: syncInPageToastStack,
      args: [perTabToasts, config],
    });
    return true;
  } catch {
    return false;
  }
}

async function syncToastsOnActiveTab({ animate = false } = {}) {
  const state = await pruneExpiredToasts();
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (isInjectableWebTab(activeTab)) {
      return await syncToastsToTab(activeTab.id, state, { animate });
    }
  } catch {
    // Ignore
  }
  return false;
}

let creatingOffscreenDoc = null;
async function triggerWakeSound() {
  if (!chrome.offscreen?.createDocument) return;
  try {
    const offscreenUrl = chrome.runtime.getURL('src/offscreen/chime.html');
    if (chrome.runtime.getContexts) {
      const existing = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [offscreenUrl],
      });
      if (existing.length > 0) {
        chrome.runtime.sendMessage({ type: 'PLAY_WAKE_CHIME' }).catch(() => {});
        return;
      }
    }
    if (creatingOffscreenDoc) {
      await creatingOffscreenDoc;
      chrome.runtime.sendMessage({ type: 'PLAY_WAKE_CHIME' }).catch(() => {});
      return;
    }
    creatingOffscreenDoc = chrome.offscreen.createDocument({
      url: 'src/offscreen/chime.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play optional gentle reminder chime when a snoozed tab wakes up',
    });
    await creatingOffscreenDoc;
    creatingOffscreenDoc = null;
  } catch {
    creatingOffscreenDoc = null;
    chrome.runtime.sendMessage({ type: 'PLAY_WAKE_CHIME' }).catch(() => {});
  }
}

async function clearToastsAcrossAllTabs(stateArg) {
  const state = stateArg || (await getAllState());
  const config = { ...buildToastConfig(state.settings), animate: false };
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (isInjectableWebTab(tab)) {
        const list = (state.activeToasts || []).map((item) => ({
          ...item,
          showOpenButton: item.isPreviewTest || item.notifyOnly || item.targetTabId !== tab.id,
        }));
        chrome.scripting
          .executeScript({
            target: { tabId: tab.id },
            func: syncInPageToastStack,
            args: [list, config],
          })
          .catch(() => {});
      }
    }
  } catch {
    // Ignore
  }
}

async function syncAlarmsAndBadge(stateArg) {
  const state = stateArg || (await getAllState());
  const activeSnoozes = state.snoozes.filter((s) => !s.paused && Number.isFinite(s.wakeAt));

  await chrome.alarms.clear(ALARM_NAMES.NEXT_WAKE);
  if (activeSnoozes.length > 0) {
    const earliest = Math.min(...activeSnoozes.map((s) => s.wakeAt));
    await chrome.alarms.create(ALARM_NAMES.NEXT_WAKE, {
      when: Math.max(Date.now() + 1000, earliest),
    });
  }

  const existingSweep = await chrome.alarms.get(ALARM_NAMES.PERIODIC_SWEEP);
  if (!existingSweep) {
    await chrome.alarms.create(ALARM_NAMES.PERIODIC_SWEEP, { periodInMinutes: 5 });
  }

  if (state.settings.showBadge && activeSnoozes.length > 0) {
    const palette = ACCENT_PALETTES[state.settings.accentColor] || ACCENT_PALETTES.indigo;
    await chrome.action.setBadgeText({ text: String(activeSnoozes.length) });
    await chrome.action.setBadgeBackgroundColor({ color: palette.primary });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
    }
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

async function safeCloseTabs(tabIds) {
  const validIds = [...new Set((tabIds || []).filter((id) => Number.isInteger(id)))];
  if (validIds.length === 0) return;

  const tabsToClose = [];
  for (const id of validIds) {
    try {
      const tab = await chrome.tabs.get(id);
      if (tab) tabsToClose.push(tab);
    } catch {
      // Tab might already be closed
    }
  }
  if (tabsToClose.length === 0) return;

  const byWindow = new Map();
  for (const tab of tabsToClose) {
    const list = byWindow.get(tab.windowId) || [];
    list.push(tab.id);
    byWindow.set(tab.windowId, list);
  }

  for (const [windowId, idsInWindow] of byWindow.entries()) {
    try {
      const allInWindow = await chrome.tabs.query({ windowId });
      const closingSet = new Set(idsInWindow);
      const remaining = allInWindow.filter((t) => !closingSet.has(t.id));
      if (remaining.length === 0) {
        await chrome.tabs.create({ windowId, active: true });
      }
    } catch {
      // Ignore if window disappeared
    }
  }

  try {
    await chrome.tabs.remove(tabsToClose.map((t) => t.id));
  } catch {
    for (const tab of tabsToClose) {
      try {
        await chrome.tabs.remove(tab.id);
      } catch {
        // Ignore already closed
      }
    }
  }
}

async function openItemsInBrowser(targets, { skipIfAlreadyOpen = true, focus = false, groupMeta = null } = {}) {
  const validTargets = (targets || []).filter((t) => t?.url);
  if (validTargets.length === 0) return [];

  let openTabs = [];
  try {
    openTabs = await chrome.tabs.query({});
  } catch {
    openTabs = [];
  }

  const openByUrl = new Map();
  for (const t of openTabs) {
    const key = normalizeUrlForCompare(t.url);
    if (!openByUrl.has(key)) openByUrl.set(key, t);
  }

  let targetWindowId = null;
  try {
    const lastWin = await chrome.windows.getLastFocused({ windowTypes: ['normal'] });
    if (lastWin?.id) targetWindowId = lastWin.id;
  } catch {
    // No normal focused window yet
  }

  const openedTabs = [];
  for (let i = 0; i < validTargets.length; i += 1) {
    const target = validTargets[i];
    const shouldActivate = focus && i === 0;
    const key = normalizeUrlForCompare(target.url);

    if (skipIfAlreadyOpen && openByUrl.has(key)) {
      const existing = openByUrl.get(key);
      if (shouldActivate) {
        try {
          await chrome.tabs.update(existing.id, { active: true });
          await chrome.windows.update(existing.windowId, { focused: true });
        } catch {
          // Ignore
        }
      }
      openedTabs.push(existing);
      continue;
    }

    if (targetWindowId == null) {
      const createdWin = await chrome.windows.create({
        url: target.url,
        focused: focus,
      });
      targetWindowId = createdWin.id;
      if (createdWin.tabs?.[0]) openedTabs.push(createdWin.tabs[0]);
    } else {
      const createdTab = await chrome.tabs.create({
        windowId: targetWindowId,
        url: target.url,
        active: shouldActivate,
      });
      openedTabs.push(createdTab);
      if (shouldActivate) {
        try {
          await chrome.windows.update(targetWindowId, { focused: true });
        } catch {
          // Ignore
        }
      }
    }
  }

  if (groupMeta && openedTabs.length > 0 && chrome.tabs.group) {
    const primaryWinId = targetWindowId ?? openedTabs[0]?.windowId;
    const groupTabIds = [
      ...new Set(
        openedTabs
          .filter((t) => Number.isInteger(t?.id) && (primaryWinId == null || t.windowId === primaryWinId))
          .map((t) => t.id)
      ),
    ];
    if (groupTabIds.length > 0) {
      try {
        const groupId = await chrome.tabs.group({
          tabIds: groupTabIds,
          createProperties: primaryWinId != null ? { windowId: primaryWinId } : undefined,
        });
        if (chrome.tabGroups?.update) {
          const safeColor = CHROME_GROUP_COLOR_LIST.includes(groupMeta.color) ? groupMeta.color : 'blue';
          await chrome.tabGroups.update(groupId, {
            title: groupMeta.title || '',
            color: safeColor,
          });
        }
      } catch {
        // Browser or window type may disallow grouping; keep tabs open
      }
    }
  }

  return openedTabs;
}

function getGroupMetaForItem(item, settings) {
  const mode = settings?.bundleGroupMode || 'tabgroups';
  if (mode === 'off') return null;
  if (item.kind === 'group') {
    return {
      title: item.groupTitle ?? item.title ?? '',
      color: item.groupColor || 'blue',
    };
  }
  if (item.kind === 'bundle' && mode === 'always' && (item.tabs?.length || 0) > 1) {
    return {
      title: item.title || '',
      color: 'blue',
    };
  }
  return null;
}

async function emitWakeNotificationAndToast(item, historyId, openedTabs, state, notifyOnly = false) {
  const settings = state.settings;
  const t = createTranslator(settings.lang);
  const firstTab = openedTabs?.[0];
  const isGroup = item.kind === 'group';
  const isCollection = item.kind === 'bundle' || isGroup;
  const count = isCollection ? item.tabs?.length || 1 : 1;

  const title = isGroup
    ? t('notifGroupTitle', item.groupTitle || item.title || t('groupBadgeLabel'), count)
    : isCollection
      ? t('notifBundleTitle', count)
      : t('notifTitle');
  let message = item.title || getDomainLabel(item.url || item.tabs?.[0]?.url);
  if (notifyOnly) {
    message = t('notifNotifyOnlyBody', message);
  } else if (item.note) {
    message = `${message}\n📝 ${item.note}`;
  }

  const notifId = notifyOnly
    ? `tabsnooze_pending_${historyId}`
    : firstTab
      ? `tabsnooze_focus_${firstTab.id}_${firstTab.windowId}`
      : `tabsnooze_info_${historyId}`;

  const toastMode = settings.wakeToastMode || (settings.wakeToast === false ? 'off' : 'persistent');
  let injectedOnActive = false;

  if (toastMode !== 'off') {
    const durationMs = Math.max(3, Number(settings.toastDurationSec) || 10) * 1000;
    const domainLabel = isCollection
      ? t('tabsCount', count)
      : getDomainLabel(item.url || item.tabs?.[0]?.url);

    const toastItem = {
      id: makeId('toast'),
      historyId,
      wokenAt: Date.now(),
      expiresAt: toastMode === 'autohide' ? Date.now() + durationMs : null,
      title: item.title || domainLabel,
      domain: domainLabel,
      note: item.note || '',
      bundleCount: count,
      notifyOnly,
      isPreviewTest: false,
      targetTabId: firstTab?.id ?? null,
      targetWindowId: firstTab?.windowId ?? null,
      openedTabIds: openedTabs.map((tab) => tab.id).filter(Number.isInteger),
    };

    state.activeToasts = [toastItem, ...(state.activeToasts || [])].slice(0, 10);
    await saveActiveToasts(state.activeToasts);

    injectedOnActive = await syncToastsOnActiveTab({ animate: true });
    if (!notifyOnly && isInjectableWebTab(firstTab)) {
      setTimeout(() => {
        syncToastsToTab(firstTab.id, null, { animate: false });
      }, 700);
    }
  }

  const osMode = settings.osNotification || 'fallback';
  const shouldSendOsNotif =
    osMode === 'always' || (osMode === 'fallback' && !injectedOnActive);

  if (shouldSendOsNotif) {
    try {
      await chrome.notifications.create(notifId, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon128.png'),
        title,
        message,
        priority: 2,
      });
    } catch {
      // Notifications may be blocked at OS level
    }
  }
}

async function wakeSingleSnooze(item, state, { manual = false, nowMs = Date.now() } = {}) {
  const isCollection = item.kind === 'bundle' || item.kind === 'group';
  const targets = isCollection
    ? item.tabs || []
    : [{ title: item.title, url: item.url, favIconUrl: item.favIconUrl }];

  const notifyOnly = !manual && state.settings.wakeBehavior === 'notify-only';
  let openedTabs = [];

  if (!notifyOnly) {
    openedTabs = await openItemsInBrowser(targets, {
      skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
      focus: manual,
      groupMeta: getGroupMetaForItem(item, state.settings),
    });
  }

  const historyEntry = {
    id: makeId('hist'),
    snoozeId: item.id,
    kind: item.kind,
    groupTitle: item.groupTitle,
    groupColor: item.groupColor,
    title: item.title,
    url: item.url || targets[0]?.url || '',
    favIconUrl: item.favIconUrl || targets[0]?.favIconUrl || '',
    tabs: targets,
    note: item.note || '',
    snoozedAt: item.createdAt,
    wokenAt: nowMs,
    status: notifyOnly ? 'notify-pending' : manual ? 'completed' : 'woken',
  };

  state.history.unshift(historyEntry);
  state.stats.totalWoken = (state.stats.totalWoken || 0) + targets.length;

  if (!manual) {
    await emitWakeNotificationAndToast(item, historyEntry.id, openedTabs, state, notifyOnly);
  }

  if (item.repeat && item.repeat !== 'none') {
    const nextWake = computeNextRecurringWake(item, nowMs, state.settings);
    item.wakeAt = nextWake;
    return { keepItem: true, item };
  }

  return { keepItem: false };
}

async function processDueSnoozes({ fromStartup = false } = {}) {
  return enqueueWork(async () => {
    const state = await getAllState();
    const nowMs = Date.now();
    const dueItems = [];
    const remainingItems = [];

    for (const item of state.snoozes) {
      if (!item.paused && Number.isFinite(item.wakeAt) && item.wakeAt <= nowMs) {
        dueItems.push(item);
      } else {
        remainingItems.push(item);
      }
    }

    if (dueItems.length === 0) {
      await syncAlarmsAndBadge(state);
      return { wokenCount: 0 };
    }

    if (
      fromStartup &&
      state.settings.overdueBehavior === 'digest' &&
      dueItems.length >= OVERDUE_DIGEST_THRESHOLD
    ) {
      const t = createTranslator(state.settings.lang);
      try {
        await chrome.notifications.create('tabsnooze_digest', {
          type: 'basic',
          iconUrl: chrome.runtime.getURL('icons/icon128.png'),
          title: t('notifDigestTitle', dueItems.length),
          message: t('notifDigestBody'),
          priority: 2,
        });
      } catch {
        // Ignore
      }
      if (state.settings.wakeSound !== false) {
        triggerWakeSound();
      }
      await syncAlarmsAndBadge(state);
      return { wokenCount: 0, digestShown: true };
    }

    dueItems.sort((a, b) => a.wakeAt - b.wakeAt);
    const updatedSnoozes = [...remainingItems];

    for (const item of dueItems) {
      const result = await wakeSingleSnooze(item, state, { manual: false, nowMs });
      if (result.keepItem) {
        updatedSnoozes.push(result.item);
      }
    }

    state.snoozes = updatedSnoozes;
    await saveSnoozes(state.snoozes);
    await saveHistory(state.history);
    await saveStats(state.stats);
    if (state.settings.wakeSound !== false) {
      triggerWakeSound();
    }
    await syncAlarmsAndBadge(state);
    return { wokenCount: dueItems.length };
  });
}

async function createSnoozeFromPayload(payload) {
  return enqueueWork(async () => {
    const state = await getAllState();
    const nowMs = Date.now();
    const rawTabs = (payload.tabs || []).filter((t) => isSnoozableUrl(t?.url));
    if (rawTabs.length === 0) {
      return { ok: false, error: 'NO_VALID_TABS' };
    }

    let wakeAt = Number(payload.wakeAt);
    if (!Number.isFinite(wakeAt)) {
      wakeAt = computePresetWakeTime(payload.presetId || 'tomorrow', nowMs, state.settings);
    }
    if (wakeAt <= nowMs + 5_000) {
      wakeAt = nowMs + 30_000;
    }

    const repeat = payload.repeat || 'none';
    const wakeDate = new Date(wakeAt);
    const activeWorkdays = getWorkdays(state.settings);
    const customDays = Array.isArray(payload.customDays) && payload.customDays.length > 0
      ? payload.customDays
      : activeWorkdays;
    const repeatConfig = {
      hour: wakeDate.getHours(),
      minute: wakeDate.getMinutes(),
      dayOfWeek: wakeDate.getDay(),
      workdays: activeWorkdays,
      customDays,
    };

    const t = createTranslator(state.settings.lang);
    const isGroup = payload.kind === 'group';
    const isBundle = !isGroup && rawTabs.length > 1;
    const isCollection = isGroup || isBundle;
    const cleanedTabs = rawTabs.map((tab) => ({
      title: tab.title || getDomainLabel(tab.url),
      url: tab.url,
      favIconUrl: sanitizeFavicon(tab.favIconUrl),
    }));

    const item = {
      id: makeId('snz'),
      kind: isGroup ? 'group' : isBundle ? 'bundle' : 'tab',
      groupTitle: isGroup ? (payload.groupTitle || payload.bundleTitle || '').trim() : undefined,
      groupColor: isGroup ? payload.groupColor || 'blue' : undefined,
      title: isGroup
        ? (payload.bundleTitle || payload.groupTitle || '').trim() || t('groupDefaultTitle', cleanedTabs.length)
        : isBundle
          ? (payload.bundleTitle || '').trim() || t('bundleDefaultTitle', cleanedTabs.length)
          : cleanedTabs[0].title,
      url: cleanedTabs[0].url,
      favIconUrl: cleanedTabs[0].favIconUrl,
      tabs: isCollection ? cleanedTabs : undefined,
      note: (payload.note || '').trim(),
      createdAt: nowMs,
      wakeAt,
      repeat,
      repeatConfig,
      paused: false,
    };

    state.snoozes.push(item);
    state.stats.totalSnoozed = (state.stats.totalSnoozed || 0) + cleanedTabs.length;

    await saveSnoozes(state.snoozes);
    await saveStats(state.stats);

    const closeOriginal = payload.closeOriginal ?? !state.settings.keepTabOpen;
    const closeTabIds = closeOriginal
      ? rawTabs.map((tab) => tab.id).filter((id) => Number.isInteger(id))
      : [];

    if (closeTabIds.length > 0) {
      await safeCloseTabs(closeTabIds);
    }

    await saveLastAction({
      snoozeId: item.id,
      tabs: cleanedTabs,
      closed: closeTabIds.length > 0,
      createdAt: nowMs,
    });

    await syncAlarmsAndBadge(state);
    return { ok: true, item };
  });
}

async function setupContextMenus() {
  try {
    await chrome.contextMenus.removeAll();
    const { settings } = await getAllState();
    const t = createTranslator(settings.lang);

    chrome.contextMenus.create({
      id: 'ts_root',
      title: 'TabSnooze',
      contexts: ['page', 'link'],
    });

    const pagePresets = [
      ['ts_page_quick', t('preset_quick')],
      ['ts_page_evening', t('preset_evening')],
      ['ts_page_tomorrow', t('preset_tomorrow')],
      ['ts_page_next_week', t('preset_next_week')],
    ];
    for (const [id, title] of pagePresets) {
      chrome.contextMenus.create({
        id,
        parentId: 'ts_root',
        title,
        contexts: ['page'],
      });
    }

    chrome.contextMenus.create({
      id: 'ts_link_tomorrow',
      parentId: 'ts_root',
      title: `${t('preset_tomorrow')} (Link)`,
      contexts: ['link'],
    });

    chrome.contextMenus.create({
      id: 'ts_link_evening',
      parentId: 'ts_root',
      title: `${t('preset_evening')} (Link)`,
      contexts: ['link'],
    });

    chrome.contextMenus.create({
      id: 'ts_open_dashboard',
      title: t('openSidePanel'),
      contexts: ['action', 'page'],
    });
  } catch {
    // Ignore context menu setup errors
  }
}

// Keep active wake alerts visible across tab switches, page loads, and window focus
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (isInjectableWebTab(tab)) {
      await syncToastsToTab(tabId, null, { animate: false });
    }
  } catch {
    // Ignore
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.active && isInjectableWebTab(tab)) {
    await syncToastsToTab(tabId, null, { animate: false });
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  await syncToastsOnActiveTab({ animate: false });
});

chrome.runtime.onInstalled.addListener(async () => {
  const state = await getAllState();
  await saveSettings({ ...DEFAULT_SETTINGS, ...state.settings });
  await setupContextMenus();
  await processDueSnoozes({ fromStartup: true });
});

chrome.runtime.onStartup.addListener(async () => {
  await setupContextMenus();
  await processDueSnoozes({ fromStartup: true });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (
    alarm.name === ALARM_NAMES.NEXT_WAKE ||
    alarm.name === ALARM_NAMES.PERIODIC_SWEEP
  ) {
    await processDueSnoozes({ fromStartup: false });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open-timeline') {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab?.windowId && chrome.sidePanel?.open) {
      try {
        await chrome.sidePanel.open({ windowId: activeTab.windowId });
        return;
      } catch {
        // Fallback below
      }
    }
    await chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/sidepanel.html') });
    return;
  }

  if (command !== 'snooze-smart') return;
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab || !isSnoozableUrl(activeTab.url)) return;
  const hour = new Date().getHours();
  const { settings } = await getAllState();
  const presetId = hour < (settings.eveningHour || 19) - 1 ? 'evening' : 'tomorrow';
  await createSnoozeFromPayload({
    tabs: [activeTab],
    presetId,
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'ts_open_dashboard') {
    if (tab?.windowId && chrome.sidePanel?.open) {
      try {
        await chrome.sidePanel.open({ windowId: tab.windowId });
        return;
      } catch {
        // Fallback below
      }
    }
    await chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/sidepanel.html') });
    return;
  }

  if (info.menuItemId === 'ts_link_tomorrow' || info.menuItemId === 'ts_link_evening') {
    if (!isSnoozableUrl(info.linkUrl)) return;
    const presetId = info.menuItemId === 'ts_link_evening' ? 'evening' : 'tomorrow';
    await createSnoozeFromPayload({
      tabs: [
        {
          url: info.linkUrl,
          title: info.selectionText?.trim() || getDomainLabel(info.linkUrl),
          favIconUrl: '',
        },
      ],
      presetId,
      closeOriginal: false,
    });
    return;
  }

  const presetMap = {
    ts_page_quick: 'quick',
    ts_page_evening: 'evening',
    ts_page_tomorrow: 'tomorrow',
    ts_page_next_week: 'next_week',
  };
  const presetId = presetMap[info.menuItemId];
  if (presetId && tab && isSnoozableUrl(tab.url)) {
    await createSnoozeFromPayload({ tabs: [tab], presetId });
  }
});

chrome.notifications.onClicked.addListener((notificationId) => {
  enqueueWork(async () => {
    await chrome.notifications.clear(notificationId);

    if (notificationId.startsWith('tabsnooze_focus_')) {
      const parts = notificationId.split('_');
      const tabId = Number(parts[2]);
      const windowId = Number(parts[3]);
      if (Number.isInteger(tabId)) {
        try {
          await chrome.tabs.update(tabId, { active: true });
          if (Number.isInteger(windowId)) {
            await chrome.windows.update(windowId, { focused: true });
          }
          return;
        } catch {
          // Tab may have been closed
        }
      }
    }

    if (notificationId.startsWith('tabsnooze_pending_')) {
      const historyId = notificationId.replace('tabsnooze_pending_', '');
      const state = await getAllState();
      const entry = state.history.find((h) => h.id === historyId);
      if (entry) {
        const targets =
          entry.tabs?.length > 0
            ? entry.tabs
            : [{ title: entry.title, url: entry.url, favIconUrl: entry.favIconUrl }];
        await openItemsInBrowser(targets, {
          skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
          focus: true,
        });
        entry.status = 'woken';
        await saveHistory(state.history);
      }
      return;
    }

    if (notificationId === 'tabsnooze_digest') {
      await chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/sidepanel.html') });
    }
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handle = async () => {
    switch (message?.type) {
      case 'SNOOZE_TABS':
        return createSnoozeFromPayload(message.payload);

      case 'UNDO_LAST_SNOOZE':
        return enqueueWork(async () => {
          const state = await getAllState();
          const last = state.lastAction;
          if (!last?.snoozeId) return { ok: false };
          state.snoozes = state.snoozes.filter((s) => s.id !== last.snoozeId);
          await saveSnoozes(state.snoozes);
          await saveLastAction(null);
          if (last.closed && last.tabs?.length) {
            await openItemsInBrowser(last.tabs, { skipIfAlreadyOpen: false, focus: true });
          }
          await syncAlarmsAndBadge(state);
          return { ok: true };
        });

      case 'PEEK_SNOOZE':
        return enqueueWork(async () => {
          const state = await getAllState();
          const item = state.snoozes.find((s) => s.id === message.id);
          if (!item) return { ok: false };
          const isCollection = item.kind === 'bundle' || item.kind === 'group';
          const targets = isCollection
            ? item.tabs || []
            : [{ title: item.title, url: item.url, favIconUrl: item.favIconUrl }];
          await openItemsInBrowser(targets, {
            skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
            focus: true,
            groupMeta: getGroupMetaForItem(item, state.settings),
          });
          return { ok: true };
        });

      case 'WAKE_NOW':
        return enqueueWork(async () => {
          const state = await getAllState();
          const idx = state.snoozes.findIndex((s) => s.id === message.id);
          if (idx === -1) return { ok: false };
          const item = state.snoozes[idx];
          const res = await wakeSingleSnooze(item, state, { manual: true });
          if (!res.keepItem) {
            state.snoozes.splice(idx, 1);
          }
          await saveSnoozes(state.snoozes);
          await saveHistory(state.history);
          await saveStats(state.stats);
          await syncAlarmsAndBadge(state);
          return { ok: true };
        });

      case 'TOAST_DISMISS':
        return enqueueWork(async () => {
          const state = await getAllState();
          state.activeToasts = (state.activeToasts || []).filter(
            (t) => t.id !== message.toastId
          );
          await saveActiveToasts(state.activeToasts);
          await clearToastsAcrossAllTabs(state);
          return { ok: true };
        });

      case 'TOAST_OPEN_WOKEN':
        return enqueueWork(async () => {
          const state = await getAllState();
          state.activeToasts = (state.activeToasts || []).filter(
            (t) => t.id !== message.toastId
          );
          await saveActiveToasts(state.activeToasts);
          await clearToastsAcrossAllTabs(state);

          if (message.isPreviewTest) return { ok: true };

          if (Number.isInteger(message.tabId)) {
            try {
              await chrome.tabs.update(message.tabId, { active: true });
              if (Number.isInteger(message.windowId)) {
                await chrome.windows.update(message.windowId, { focused: true });
              }
              return { ok: true };
            } catch {
              // Fallback to opening from history entry
            }
          }
          const entry = state.history.find((h) => h.id === message.historyId);
          if (!entry) return { ok: false };
          const targets =
            entry.tabs?.length > 0
              ? entry.tabs
              : [{ title: entry.title, url: entry.url, favIconUrl: entry.favIconUrl }];
          await openItemsInBrowser(targets, {
            skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
            focus: true,
            groupMeta: getGroupMetaForItem(entry, state.settings),
          });
          if (entry.status === 'notify-pending') {
            entry.status = 'woken';
            await saveHistory(state.history);
          }
          return { ok: true };
        });

      case 'TOAST_RESNOOZE': {
        await enqueueWork(async () => {
          const state = await getAllState();
          state.activeToasts = (state.activeToasts || []).filter(
            (t) => t.id !== message.toastId
          );
          await saveActiveToasts(state.activeToasts);
          await clearToastsAcrossAllTabs(state);
        });

        if (message.isPreviewTest) return { ok: true };

        const { history } = await getAllState();
        const entry = history.find((h) => h.id === message.historyId);
        if (!entry) return { ok: false };
        const targets =
          entry.tabs?.length > 0
            ? entry.tabs
            : [{ title: entry.title, url: entry.url, favIconUrl: entry.favIconUrl }];
        const closeIds = Array.isArray(message.closeTabIds) ? message.closeTabIds : [];
        const tabsPayload = targets.map((tgt, idx) => ({
          ...tgt,
          id: closeIds[idx],
        }));
        const mins = Math.max(5, Number(message.minutes) || 30);
        return createSnoozeFromPayload({
          tabs: tabsPayload,
          wakeAt: Date.now() + mins * 60_000,
          note: entry.note || '',
          kind: entry.kind === 'group' ? 'group' : undefined,
          groupTitle: entry.groupTitle,
          groupColor: entry.groupColor,
          bundleTitle: (entry.kind === 'bundle' || entry.kind === 'group') ? entry.title : '',
          closeOriginal: closeIds.length > 0,
        });
      }

      case 'OPEN_HISTORY_ITEM':
        return enqueueWork(async () => {
          const state = await getAllState();
          const entry = state.history.find((h) => h.id === message.id);
          if (!entry) return { ok: false };
          const targets =
            entry.tabs?.length > 0
              ? entry.tabs
              : [{ title: entry.title, url: entry.url, favIconUrl: entry.favIconUrl }];
          await openItemsInBrowser(targets, {
            skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
            focus: true,
            groupMeta: getGroupMetaForItem(entry, state.settings),
          });
          if (entry.status === 'notify-pending') {
            entry.status = 'woken';
            await saveHistory(state.history);
          }
          return { ok: true };
        });

      case 'BUMP_SNOOZE':
        return enqueueWork(async () => {
          const state = await getAllState();
          const item = state.snoozes.find((s) => s.id === message.id);
          if (!item) return { ok: false };
          const base = Math.max(Date.now(), item.wakeAt);
          item.wakeAt = base + (Number(message.deltaMs) || 3_600_000);
          await saveSnoozes(state.snoozes);
          await syncAlarmsAndBadge(state);
          return { ok: true, item };
        });

      case 'UPDATE_SNOOZE':
        return enqueueWork(async () => {
          const state = await getAllState();
          const item = state.snoozes.find((s) => s.id === message.id);
          if (!item) return { ok: false };
          if (typeof message.patch?.title === 'string') {
            item.title = message.patch.title.trim() || item.title;
          }
          if (typeof message.patch?.note === 'string') {
            item.note = message.patch.note.trim();
          }
          if (typeof message.patch?.paused === 'boolean') {
            item.paused = message.patch.paused;
          }
          if (Number.isFinite(message.patch?.wakeAt)) {
            item.wakeAt = message.patch.wakeAt;
            const d = new Date(item.wakeAt);
            item.repeatConfig = {
              ...(item.repeatConfig || {}),
              hour: d.getHours(),
              minute: d.getMinutes(),
              dayOfWeek: d.getDay(),
              workdays: getWorkdays(state.settings),
            };
          }
          if (Array.isArray(message.patch?.customDays) && message.patch.customDays.length > 0) {
            item.repeatConfig = {
              ...(item.repeatConfig || {}),
              customDays: message.patch.customDays,
            };
          }
          if (typeof message.patch?.repeat === 'string') {
            item.repeat = message.patch.repeat;
          }
          await saveSnoozes(state.snoozes);
          await syncAlarmsAndBadge(state);
          return { ok: true, item };
        });

      case 'DELETE_SNOOZE':
        return enqueueWork(async () => {
          const state = await getAllState();
          state.snoozes = state.snoozes.filter((s) => s.id !== message.id);
          await saveSnoozes(state.snoozes);
          await syncAlarmsAndBadge(state);
          return { ok: true };
        });

      case 'CLEAR_HISTORY':
        return enqueueWork(async () => {
          await saveHistory([]);
          return { ok: true };
        });

      case 'SAVE_SETTINGS':
        return enqueueWork(async () => {
          const next = await saveSettings(message.settings || {});
          const state = await getAllState();
          await syncAlarmsAndBadge(state);
          await setupContextMenus();
          await clearToastsAcrossAllTabs(state);
          return { ok: true, settings: next };
        });

      case 'IMPORT_SNOOZES':
        return enqueueWork(async () => {
          const state = await getAllState();
          const incoming = Array.isArray(message.snoozes) ? message.snoozes : [];
          const existingIds = new Set(state.snoozes.map((s) => s.id));
          let added = 0;
          for (const raw of incoming) {
            if (!raw || (!raw.url && !Array.isArray(raw.tabs))) continue;
            const id = existingIds.has(raw.id) ? makeId('snz') : raw.id || makeId('snz');
            existingIds.add(id);
            state.snoozes.push({
              ...raw,
              id,
              wakeAt: Number(raw.wakeAt) || Date.now() + 3_600_000,
              createdAt: Number(raw.createdAt) || Date.now(),
              repeat: raw.repeat || 'none',
              paused: Boolean(raw.paused),
            });
            added += 1;
          }
          await saveSnoozes(state.snoozes);
          await syncAlarmsAndBadge(state);
          return { ok: true, added };
        });

      case 'GET_COMMANDS':
        return { ok: true, commands: await chrome.commands.getAll() };

      case 'OPEN_SHORTCUTS_PAGE':
        await chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
        return { ok: true };

      case 'TEST_WAKE_TOAST':
        return enqueueWork(async () => {
          const state = await getAllState();
          const isAr = state.settings.lang === 'ar';
          const toastMode = state.settings.wakeToastMode || 'persistent';
          const durationMs = Math.max(3, Number(state.settings.toastDurationSec) || 10) * 1000;
          const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
          if (!isInjectableWebTab(activeTab)) {
            return { ok: false, reason: 'NOT_WEB_TAB' };
          }
          const previewToast = {
            id: makeId('toast'),
            historyId: `preview_${Date.now()}`,
            wokenAt: Date.now(),
            expiresAt: toastMode === 'autohide' ? Date.now() + durationMs : null,
            title: isAr
              ? 'مراجعة عرض العميل — TabSnooze'
              : 'Review Client Proposal — Sample Wake Alert',
            domain: getDomainLabel(activeTab.url),
            note: isAr
              ? 'التنبيه ده هيفضل ظاهر معاك لو غيرت التابات، والوقت هيتحدّث تلقائياً.'
              : 'This alert stays visible across tabs until dismissed, with a live timer.',
            bundleCount: 1,
            notifyOnly: false,
            isPreviewTest: true,
            targetTabId: activeTab.id,
            targetWindowId: activeTab.windowId,
            openedTabIds: [],
          };
          state.activeToasts = [
            previewToast,
            ...(state.activeToasts || []).filter((t) => !t.isPreviewTest),
          ].slice(0, 10);
          await saveActiveToasts(state.activeToasts);
          const ok = await syncToastsToTab(activeTab.id, state, { animate: true });
          if (ok && state.settings.wakeSound !== false) {
            triggerWakeSound();
          }
          return { ok };
        });

      case 'PROCESS_DUE_NOW':
        return processDueSnoozes({ fromStartup: false });

      default:
        return { ok: false, error: 'UNKNOWN_MESSAGE' };
    }
  };

  handle().then(sendResponse).catch((err) => {
    sendResponse({ ok: false, error: String(err?.message || err) });
  });
  return true;
});
