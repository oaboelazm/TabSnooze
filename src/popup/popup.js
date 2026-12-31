import { createDateTimePicker } from '../shared/datetime-picker.js';
import { createTranslator } from '../shared/i18n.js';
import { getAllState } from '../shared/storage.js';
import {
  computePresetWakeTime,
  formatRelativeCountdown,
  getDomainLabel,
  getPresetSublabel,
  isSnoozableUrl,
} from '../shared/time.js';

const PRESET_DEFS = [
  {
    id: 'quick',
    tone: 'indigo',
    key: '1',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  },
  {
    id: 'two_hours',
    tone: 'indigo',
    key: '2',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  },
  {
    id: 'evening',
    tone: 'violet',
    key: '3',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  },
  {
    id: 'tomorrow',
    tone: 'amber',
    key: '4',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="9" x2="12" y2="2"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/><line x1="23" y1="22" x2="1" y2="22"/><polyline points="8 6 12 2 16 6"/></svg>`,
  },
  {
    id: 'weekend',
    tone: 'emerald',
    key: '5',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>`,
  },
  {
    id: 'next_week',
    tone: 'indigo',
    key: '6',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  },
  {
    id: 'next_month',
    tone: 'violet',
    key: '7',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h5"/><circle cx="17.5" cy="17.5" r="4.5"/><path d="M17.5 15.5v2l1 1"/></svg>`,
  },
  {
    id: 'pick',
    tone: 'emerald',
    key: '8',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  },
];

let appState = null;
let t = createTranslator('en');
let currentScope = 'current';
let activeTab = null;
let selectedTabs = [];
let windowTabs = [];
let currentWindowId = null;
let customPicker = null;

const el = {
  waitingBadgePill: document.getElementById('waitingBadgePill'),
  openDashboardBtn: document.getElementById('openDashboardBtn'),
  openSettingsBtn: document.getElementById('openSettingsBtn'),
  scopeRow: document.getElementById('scopeRow'),
  scopeCurrentBtn: document.getElementById('scopeCurrentBtn'),
  scopeSelectedBtn: document.getElementById('scopeSelectedBtn'),
  scopeWindowBtn: document.getElementById('scopeWindowBtn'),
  targetPreview: document.getElementById('targetPreview'),
  targetFavicon: document.getElementById('targetFavicon'),
  targetTitle: document.getElementById('targetTitle'),
  targetDomain: document.getElementById('targetDomain'),
  unsnoozableBanner: document.getElementById('unsnoozableBanner'),
  bundleTitleWrap: document.getElementById('bundleTitleWrap'),
  bundleTitleInput: document.getElementById('bundleTitleInput'),
  noteInputWrap: document.getElementById('noteInputWrap'),
  noteInput: document.getElementById('noteInput'),
  presetsSection: document.getElementById('presetsSection'),
  customDrawer: document.getElementById('customDrawer'),
  customDatePicker: document.getElementById('customDatePicker'),
  repeatSelect: document.getElementById('repeatSelect'),
  customError: document.getElementById('customError'),
  customCancelBtn: document.getElementById('customCancelBtn'),
  customConfirmBtn: document.getElementById('customConfirmBtn'),
  toastBanner: document.getElementById('toastBanner'),
  toastText: document.getElementById('toastText'),
  undoBtn: document.getElementById('undoBtn'),
  viewAllLink: document.getElementById('viewAllLink'),
  upcomingList: document.getElementById('upcomingList'),
  shortcutHintBtn: document.getElementById('shortcutHintBtn'),
};

function applyThemeAndLocale(settings) {
  const lang = settings.lang === 'ar' ? 'ar' : 'en';
  t = createTranslator(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  let resolvedTheme = settings.theme || 'dark';
  if (resolvedTheme === 'system') {
    resolvedTheme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.setAttribute('data-theme', resolvedTheme);

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  });
}

function getTargetTabs() {
  if (currentScope === 'selected' && selectedTabs.length > 0) return selectedTabs;
  if (currentScope === 'window' && windowTabs.length > 0) return windowTabs;
  return activeTab && isSnoozableUrl(activeTab.url) ? [activeTab] : [];
}

function renderFavicon(container, favIconUrl, labelText) {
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

function renderTargetSection() {
  const canCurrent = activeTab && isSnoozableUrl(activeTab.url);
  const showScope = selectedTabs.length > 1 || windowTabs.length > 1;
  el.scopeRow.classList.toggle('hidden', !showScope);

  el.scopeCurrentBtn.textContent = t('scopeCurrent');
  el.scopeCurrentBtn.disabled = !canCurrent;
  el.scopeSelectedBtn.classList.toggle('hidden', selectedTabs.length <= 1);
  el.scopeSelectedBtn.textContent = `${t('scopeSelected')} (${selectedTabs.length})`;
  el.scopeWindowBtn.textContent = `${t('scopeWindow')} (${windowTabs.length})`;

  document.querySelectorAll('.scope-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.scope === currentScope);
  });

  const targets = getTargetTabs();
  const hasTargets = targets.length > 0;

  el.targetPreview.classList.toggle('hidden', !hasTargets);
  el.unsnoozableBanner.classList.toggle('hidden', hasTargets);
  el.noteInputWrap.classList.toggle('hidden', !hasTargets);
  el.bundleTitleWrap.classList.toggle('hidden', targets.length <= 1);

  if (hasTargets) {
    if (targets.length === 1) {
      const tab = targets[0];
      const domain = getDomainLabel(tab.url);
      renderFavicon(el.targetFavicon, tab.favIconUrl, domain);
      el.targetTitle.textContent = tab.title || domain;
      el.targetDomain.textContent = domain;
    } else {
      renderFavicon(el.targetFavicon, targets[0].favIconUrl, String(targets.length));
      el.targetTitle.textContent = t('bundleDefaultTitle', targets.length);
      const domains = [...new Set(targets.map((tab) => getDomainLabel(tab.url)))].slice(0, 3);
      el.targetDomain.textContent = domains.join(' · ');
    }
  }
}

function renderPresets() {
  const nowMs = Date.now();
  const hasTargets = getTargetTabs().length > 0;
  el.presetsSection.innerHTML = '';

  for (const preset of PRESET_DEFS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';
    btn.dataset.preset = preset.id;
    btn.dataset.tone = preset.tone;
    btn.disabled = !hasTargets;

    let label = t(`preset_${preset.id}`);
    let sub = '';

    if (preset.id === 'pick') {
      sub = t('customTitle');
      if (!el.customDrawer.classList.contains('hidden')) {
        btn.classList.add('active-custom');
      }
    } else {
      const wakeAt = computePresetWakeTime(preset.id, nowMs, appState.settings);
      if (preset.id === 'tomorrow') {
        const wakeDate = new Date(wakeAt);
        const nowDate = new Date(nowMs);
        if (wakeDate.getDate() === nowDate.getDate()) {
          label = t('preset_tomorrow_early');
        }
      }
      if (preset.id === 'quick') {
        const mins = appState.settings.quickMinutes || 30;
        sub = appState.settings.lang === 'ar'
          ? `بعد ${mins} د · ${getPresetSublabel('quick', wakeAt, nowMs, appState.settings)}`
          : `${mins}m · ${getPresetSublabel('quick', wakeAt, nowMs, appState.settings)}`;
      } else {
        sub = getPresetSublabel(preset.id, wakeAt, nowMs, appState.settings);
      }
    }

    btn.innerHTML = `
      <span class="preset-icon">${preset.icon}</span>
      <span class="preset-body">
        <span class="preset-label">${label}</span>
        <span class="preset-sub">${sub}</span>
      </span>
      <span class="preset-kbd">${preset.key}</span>
    `;

    btn.addEventListener('click', () => handlePresetClick(preset.id));
    el.presetsSection.appendChild(btn);
  }
}

function renderUpcoming() {
  const active = appState.snoozes
    .filter((s) => !s.paused)
    .sort((a, b) => a.wakeAt - b.wakeAt);

  el.waitingBadgePill.textContent = active.length > 0 ? String(active.length) : '';
  el.upcomingList.innerHTML = '';

  if (active.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'upcoming-empty';
    empty.textContent = t('noUpcoming');
    el.upcomingList.appendChild(empty);
    return;
  }

  const nowMs = Date.now();
  for (const item of active.slice(0, 3)) {
    const row = document.createElement('div');
    row.className = 'mini-item';

    const fav = document.createElement('div');
    fav.className = 'favicon-box';
    renderFavicon(fav, item.favIconUrl, getDomainLabel(item.url));

    // Clicking title peeks at the tab while preserving its snooze schedule
    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'mini-title-btn';
    titleBtn.textContent = item.title;
    titleBtn.title = item.note
      ? `${item.title}\n📝 ${item.note}\n(${t('peekTitle')})`
      : t('peekTitle');
    titleBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'PEEK_SNOOZE', id: item.id });
    });

    const time = document.createElement('span');
    time.className = 'mini-time';
    time.textContent = formatRelativeCountdown(item.wakeAt, nowMs, appState.settings.lang);

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'mini-open';
    openBtn.title = t('peekTitle');
    openBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
    openBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'PEEK_SNOOZE', id: item.id });
    });

    row.append(fav, titleBtn, time, openBtn);
    el.upcomingList.appendChild(row);
  }
}

function showToast(text, showUndo = false) {
  el.toastText.textContent = text;
  el.undoBtn.classList.toggle('hidden', !showUndo);
  el.toastBanner.classList.remove('hidden');
}

async function performSnooze({ presetId, wakeAt, repeat = 'none' }) {
  const targets = getTargetTabs();
  if (targets.length === 0) return;

  const response = await chrome.runtime.sendMessage({
    type: 'SNOOZE_TABS',
    payload: {
      tabs: targets,
      presetId,
      wakeAt,
      repeat,
      note: el.noteInput.value,
      bundleTitle: el.bundleTitleInput.value,
    },
  });

  if (response?.ok) {
    showToast(t('snoozedToast'), true);
    if (!appState.settings.keepTabOpen) {
      setTimeout(() => window.close(), 220);
    } else {
      el.noteInput.value = '';
      el.bundleTitleInput.value = '';
      el.customDrawer.classList.add('hidden');
      await refreshState();
    }
  }
}

function handlePresetClick(presetId) {
  if (presetId === 'pick') {
    const opening = el.customDrawer.classList.contains('hidden');
    el.customDrawer.classList.toggle('hidden', !opening);
    if (opening) {
      const defaultWake = computePresetWakeTime('tomorrow', Date.now(), appState.settings);
      if (!customPicker) {
        customPicker = createDateTimePicker(el.customDatePicker, {
          settings: appState.settings,
          t,
          initialMs: defaultWake,
        });
      } else {
        customPicker.setValue(defaultWake, appState.settings, t);
      }
      el.customError.classList.add('hidden');
    }
    renderPresets();
    return;
  }
  performSnooze({ presetId });
}

async function openDashboard(hashTab = 'upcoming') {
  if (chrome.sidePanel?.open && currentWindowId != null) {
    try {
      await chrome.storage.local.set({ _pendingSidePanelTab: hashTab });
      await chrome.sidePanel.open({ windowId: currentWindowId });
      window.close();
      return;
    } catch {
      // Fallback to opening in new tab
    }
  }
  await chrome.tabs.create({
    url: chrome.runtime.getURL(`src/sidepanel/sidepanel.html?tab=${hashTab}`),
  });
  window.close();
}

async function refreshShortcutBadge() {
  try {
    const res = await chrome.runtime.sendMessage({ type: 'GET_COMMANDS' });
    const execCmd = res?.commands?.find((c) => c.name === '_execute_action');
    if (execCmd?.shortcut) {
      el.shortcutHintBtn.textContent = execCmd.shortcut;
    }
  } catch {
    // Ignore
  }
}

async function refreshState() {
  appState = await getAllState();
  applyThemeAndLocale(appState.settings);
  if (customPicker && !el.customDrawer.classList.contains('hidden')) {
    customPicker.setValue(customPicker.getValue(), appState.settings, t);
  }
  renderTargetSection();
  renderPresets();
  renderUpcoming();
}

async function init() {
  const tabsInWindow = await chrome.tabs.query({ currentWindow: true });
  activeTab = tabsInWindow.find((tab) => tab.active) || tabsInWindow[0] || null;
  currentWindowId = activeTab?.windowId ?? null;

  selectedTabs = tabsInWindow.filter((tab) => tab.highlighted && isSnoozableUrl(tab.url));
  windowTabs = tabsInWindow.filter((tab) => isSnoozableUrl(tab.url));

  if (!activeTab || !isSnoozableUrl(activeTab.url)) {
    if (windowTabs.length > 0) currentScope = 'window';
  }

  await refreshState();
  refreshShortcutBadge();
}

el.scopeCurrentBtn.addEventListener('click', () => {
  currentScope = 'current';
  renderTargetSection();
  renderPresets();
});

el.scopeSelectedBtn.addEventListener('click', () => {
  currentScope = 'selected';
  renderTargetSection();
  renderPresets();
});

el.scopeWindowBtn.addEventListener('click', () => {
  currentScope = 'window';
  renderTargetSection();
  renderPresets();
});

el.openDashboardBtn.addEventListener('click', () => openDashboard('upcoming'));
el.viewAllLink.addEventListener('click', () => openDashboard('upcoming'));
el.openSettingsBtn.addEventListener('click', () => openDashboard('settings'));
el.shortcutHintBtn.addEventListener('click', () => openDashboard('settings'));

el.customCancelBtn.addEventListener('click', () => {
  el.customDrawer.classList.add('hidden');
  renderPresets();
});

el.customConfirmBtn.addEventListener('click', () => {
  const parsed = customPicker ? customPicker.getValue() : NaN;
  if (!Number.isFinite(parsed)) {
    el.customError.textContent = t('invalidDateInput');
    el.customError.classList.remove('hidden');
    return;
  }
  if (parsed <= Date.now() + 15_000) {
    el.customError.textContent = t('invalidPastTime');
    el.customError.classList.remove('hidden');
    return;
  }
  el.customError.classList.add('hidden');
  performSnooze({
    wakeAt: parsed,
    repeat: el.repeatSelect.value,
  });
});

el.undoBtn.addEventListener('click', async () => {
  const res = await chrome.runtime.sendMessage({ type: 'UNDO_LAST_SNOOZE' });
  if (res?.ok) {
    showToast(t('undoneToast'), false);
    await refreshState();
  }
});

document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') document.activeElement.blur();
    return;
  }
  const match = PRESET_DEFS.find((p) => p.key === e.key);
  if (match && getTargetTabs().length > 0) {
    e.preventDefault();
    handlePresetClick(match.id);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && (changes.snoozes || changes.settings)) {
    refreshState();
  }
});

init();
