import {
  ALARM_NAMES,
  DEFAULT_SETTINGS,
  OVERDUE_DIGEST_THRESHOLD,
} from '../shared/constants.js';
import { createTranslator } from '../shared/i18n.js';
import {
  getAllState,
  makeId,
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
 * Self-contained DOM injection payload executed inside chrome.scripting.executeScript.
 * Must remain isolated and dependency-free.
 */
function renderInPageWakeToast(payload) {
  const HOST_ID = 'tabsnooze-wake-toast-host';
  const existing = document.getElementById(HOST_ID);
  if (existing) existing.remove();

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText =
    'position:fixed;top:18px;right:18px;z-index:2147483647;pointer-events:auto;';
  if (payload.isRtl) {
    host.style.right = 'auto';
    host.style.left = '18px';
  }

  const shadow = host.attachShadow({ mode: 'open' });
  const isLight = payload.theme === 'light';

  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .ts-card {
      width: 340px;
      max-width: calc(100vw - 36px);
      font-family: 'Inter', 'Segoe UI', 'Tajawal', system-ui, sans-serif;
      direction: ${payload.isRtl ? 'rtl' : 'ltr'};
      background: ${isLight ? 'rgba(255,255,255,0.96)' : 'rgba(17,20,31,0.95)'};
      color: ${isLight ? '#0f172a' : '#f3f5f9'};
      border: 1px solid ${isLight ? 'rgba(79,70,229,0.28)' : 'rgba(129,140,248,0.35)'};
      border-radius: 14px;
      box-shadow: 0 18px 42px rgba(0, 0, 0, ${isLight ? '0.16' : '0.5'});
      backdrop-filter: blur(12px);
      padding: 12px 13px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      animation: tsSlideIn 0.24s cubic-bezier(0.16, 1, 0.3, 1);
      overflow: hidden;
      position: relative;
    }
    @keyframes tsSlideIn {
      from { opacity: 0; transform: translateY(-10px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .ts-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .ts-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      font-weight: 700;
      color: ${isLight ? '#4f46e5' : '#a5b4fc'};
    }
    .ts-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: #10b981;
      box-shadow: 0 0 8px #10b981;
    }
    .ts-close {
      border: none;
      background: transparent;
      color: ${isLight ? '#64748b' : '#94a3b8'};
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .ts-close:hover {
      background: ${isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)'};
      color: ${isLight ? '#0f172a' : '#ffffff'};
    }
    .ts-title {
      font-size: 13px;
      font-weight: 700;
      line-height: 1.35;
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
      font-size: 12px;
      padding: 6px 9px;
      border-radius: 8px;
      background: ${isLight ? '#f1f5f9' : 'rgba(255,255,255,0.05)'};
      border-${payload.isRtl ? 'right' : 'left'}: 3px solid #6366f1;
      color: ${isLight ? '#334155' : '#e2e8f0'};
      word-break: break-word;
    }
    .ts-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 2px;
    }
    .ts-btn {
      border: 1px solid ${isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)'};
      background: ${isLight ? '#f8fafc' : 'rgba(255,255,255,0.06)'};
      color: ${isLight ? '#0f172a' : '#e2e8f0'};
      font-size: 11.5px;
      font-weight: 600;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
    }
    .ts-btn:hover {
      background: ${isLight ? '#e2e8f0' : 'rgba(255,255,255,0.12)'};
    }
    .ts-btn.primary {
      border: none;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: #ffffff;
    }
    .ts-btn.primary:hover { opacity: 0.94; }
    .ts-progress {
      position: absolute;
      bottom: 0;
      left: 0;
      height: 2.5px;
      width: 100%;
      background: linear-gradient(90deg, #6366f1, #10b981);
      transform-origin: left;
      transition: transform 12s linear;
    }
  `;

  const card = document.createElement('div');
  card.className = 'ts-card';

  const head = document.createElement('div');
  head.className = 'ts-head';

  const badge = document.createElement('div');
  badge.className = 'ts-badge';
  badge.innerHTML = `<span class="ts-dot"></span><span>${payload.headerText}</span>`;

  const closeBtn = document.createElement('button');
  closeBtn.className = 'ts-close';
  closeBtn.textContent = '×';
  closeBtn.title = payload.dismissLabel;

  head.append(badge, closeBtn);
  card.appendChild(head);

  const titleEl = document.createElement('div');
  titleEl.className = 'ts-title';
  titleEl.textContent = payload.title;
  card.appendChild(titleEl);

  if (payload.domain) {
    const domEl = document.createElement('div');
    domEl.className = 'ts-domain';
    domEl.textContent = payload.domain;
    card.appendChild(domEl);
  }

  if (payload.note) {
    const noteEl = document.createElement('div');
    noteEl.className = 'ts-note';
    noteEl.textContent = `📝 ${payload.note}`;
    card.appendChild(noteEl);
  }

  const actions = document.createElement('div');
  actions.className = 'ts-actions';

  if (payload.showOpenButton) {
    const openBtn = document.createElement('button');
    openBtn.className = 'ts-btn primary';
    openBtn.textContent = payload.openLabel;
    openBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({
        type: 'TOAST_OPEN_WOKEN',
        tabId: payload.targetTabId,
        windowId: payload.targetWindowId,
        historyId: payload.historyId,
      });
      host.remove();
    });
    actions.appendChild(openBtn);
  }

  const snooze30Btn = document.createElement('button');
  snooze30Btn.className = 'ts-btn';
  snooze30Btn.textContent = payload.snooze30Label;
  snooze30Btn.addEventListener('click', () => {
    chrome.runtime.sendMessage({
      type: 'TOAST_RESNOOZE',
      historyId: payload.historyId,
      closeTabIds: payload.openedTabIds,
      minutes: 30,
    });
    host.remove();
  });
  actions.appendChild(snooze30Btn);

  card.appendChild(actions);

  const progress = document.createElement('div');
  progress.className = 'ts-progress';
  card.appendChild(progress);

  shadow.append(style, card);
  (document.body || document.documentElement).appendChild(host);

  let timer = setTimeout(() => host.remove(), 12_000);
  requestAnimationFrame(() => {
    progress.style.transform = 'scaleX(0)';
  });

  card.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    progress.style.transition = 'none';
  });

  card.addEventListener('mouseleave', () => {
    timer = setTimeout(() => host.remove(), 4_000);
  });

  closeBtn.addEventListener('click', () => {
    clearTimeout(timer);
    host.remove();
  });
}

async function injectWakeToastOnTab(tabId, payload) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: renderInPageWakeToast,
      args: [payload],
    });
    return true;
  } catch {
    return false;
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
    await chrome.action.setBadgeText({ text: String(activeSnoozes.length) });
    await chrome.action.setBadgeBackgroundColor({ color: '#4F46E5' });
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

async function openItemsInBrowser(targets, { skipIfAlreadyOpen = true, focus = false } = {}) {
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

  return openedTabs;
}

async function emitWakeNotificationAndToast(item, historyId, openedTabs, settings, notifyOnly = false) {
  const isAr = settings.lang === 'ar';
  const t = createTranslator(settings.lang);
  const firstTab = openedTabs?.[0];
  const isBundle = item.kind === 'bundle';
  const count = isBundle ? item.tabs?.length || 1 : 1;

  const title = isBundle ? t('notifBundleTitle', count) : t('notifTitle');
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

  // Inject floating in-page side popup toast when enabled
  if (settings.wakeToast !== false) {
    const resolvedTheme = settings.theme === 'light' ? 'light' : 'dark';
    const domainLabel = isBundle
      ? t('tabsCount', count)
      : getDomainLabel(item.url || item.tabs?.[0]?.url);

    const baseToastPayload = {
      isRtl: isAr,
      theme: resolvedTheme,
      headerText: isBundle
        ? isAr ? `TabSnooze · ${count} تابات جاهزة` : `TabSnooze · ${count} tabs ready`
        : isAr ? 'TabSnooze · حان موعد التاب' : 'TabSnooze · Tab Ready',
      title: item.title || domainLabel,
      domain: domainLabel,
      note: item.note || '',
      historyId,
      targetTabId: firstTab?.id ?? null,
      targetWindowId: firstTab?.windowId ?? null,
      openedTabIds: openedTabs.map((tab) => tab.id).filter(Number.isInteger),
      openLabel: isAr ? 'فتح التاب' : 'Open Tab',
      snooze30Label: isAr ? 'تأجيل +30د' : 'Snooze +30m',
      dismissLabel: isAr ? 'إغلاق' : 'Dismiss',
    };

    try {
      const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (isInjectableWebTab(activeTab)) {
        await injectWakeToastOnTab(activeTab.id, {
          ...baseToastPayload,
          showOpenButton: notifyOnly || activeTab.id !== firstTab?.id,
        });
      }

      if (!notifyOnly && isInjectableWebTab(firstTab) && firstTab.id !== activeTab?.id) {
        // Slightly delay injection until newly created tab commits DOM
        setTimeout(() => {
          injectWakeToastOnTab(firstTab.id, {
            ...baseToastPayload,
            showOpenButton: false,
          });
        }, 700);
      }
    } catch {
      // Ignore active tab lookup error
    }
  }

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

async function wakeSingleSnooze(item, state, { manual = false, nowMs = Date.now() } = {}) {
  const targets =
    item.kind === 'bundle'
      ? item.tabs || []
      : [{ title: item.title, url: item.url, favIconUrl: item.favIconUrl }];

  const notifyOnly = !manual && state.settings.wakeBehavior === 'notify-only';
  let openedTabs = [];

  if (!notifyOnly) {
    openedTabs = await openItemsInBrowser(targets, {
      skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
      focus: manual,
    });
  }

  const historyEntry = {
    id: makeId('hist'),
    snoozeId: item.id,
    kind: item.kind,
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
    await emitWakeNotificationAndToast(
      item,
      historyEntry.id,
      openedTabs,
      state.settings,
      notifyOnly
    );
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
    const repeatConfig = {
      hour: wakeDate.getHours(),
      minute: wakeDate.getMinutes(),
      dayOfWeek: wakeDate.getDay(),
      workdays: getWorkdays(state.settings.weekStartDay),
    };

    const t = createTranslator(state.settings.lang);
    const isBundle = rawTabs.length > 1;
    const cleanedTabs = rawTabs.map((tab) => ({
      title: tab.title || getDomainLabel(tab.url),
      url: tab.url,
      favIconUrl: sanitizeFavicon(tab.favIconUrl),
    }));

    const item = {
      id: makeId('snz'),
      kind: isBundle ? 'bundle' : 'tab',
      title: isBundle
        ? (payload.bundleTitle || '').trim() || t('bundleDefaultTitle', cleanedTabs.length)
        : cleanedTabs[0].title,
      url: cleanedTabs[0].url,
      favIconUrl: cleanedTabs[0].favIconUrl,
      tabs: isBundle ? cleanedTabs : undefined,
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
      title: t('openDashboard'),
      contexts: ['action', 'page'],
    });
  } catch {
    // Ignore context menu setup errors
  }
}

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
        // Fallback to opening in new tab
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
          const targets =
            item.kind === 'bundle'
              ? item.tabs || []
              : [{ title: item.title, url: item.url, favIconUrl: item.favIconUrl }];
          await openItemsInBrowser(targets, {
            skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
            focus: true,
          });
          // Deliberately keep item in state.snoozes with original wakeAt untouched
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

      case 'TOAST_OPEN_WOKEN':
        return enqueueWork(async () => {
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
          const state = await getAllState();
          const entry = state.history.find((h) => h.id === message.historyId);
          if (!entry) return { ok: false };
          const targets =
            entry.tabs?.length > 0
              ? entry.tabs
              : [{ title: entry.title, url: entry.url, favIconUrl: entry.favIconUrl }];
          await openItemsInBrowser(targets, {
            skipIfAlreadyOpen: state.settings.skipIfAlreadyOpen,
            focus: true,
          });
          if (entry.status === 'notify-pending') {
            entry.status = 'woken';
            await saveHistory(state.history);
          }
          return { ok: true };
        });

      case 'TOAST_RESNOOZE': {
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
          bundleTitle: entry.kind === 'bundle' ? entry.title : '',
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
              workdays: getWorkdays(state.settings.weekStartDay),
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
