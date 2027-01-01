import { TAB_GROUP_COLORS } from '../shared/constants.js';
import { createDateTimePicker } from '../shared/datetime-picker.js';
import { createEditModalController } from '../shared/edit-modal.js';
import { createTranslator } from '../shared/i18n.js';
import { mountSettingsUI } from '../shared/settings-ui.js';
import { getAllState } from '../shared/storage.js';
import {
  computePresetWakeTime,
  formatRelativeCountdown,
  getDomainLabel,
  getMergedPresetConfig,
  getPresetSublabel,
  isSnoozableUrl,
} from '../shared/time.js';
import { mountTimelineUI } from '../shared/timeline-ui.js';
import { applyThemeAndLocale, renderFavicon } from '../shared/ui-helpers.js';

const PRESET_DEFS = [
  {
    id: 'quick',
    tone: 'indigo',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  },
  {
    id: 'two_hours',
    tone: 'indigo',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  },
  {
    id: 'evening',
    tone: 'violet',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  },
  {
    id: 'tomorrow',
    tone: 'amber',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="9" x2="12" y2="2"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/><line x1="23" y1="22" x2="1" y2="22"/><polyline points="8 6 12 2 16 6"/></svg>`,
  },
  {
    id: 'weekend',
    tone: 'emerald',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>`,
  },
  {
    id: 'next_week',
    tone: 'indigo',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  },
  {
    id: 'next_month',
    tone: 'violet',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h5"/><circle cx="17.5" cy="17.5" r="4.5"/><path d="M17.5 15.5v2l1 1"/></svg>`,
  },
  {
    id: 'pick',
    tone: 'emerald',
    icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  },
];

let appState = null;
let t = createTranslator('en');
let currentNav = 'snooze'; // 'snooze' | 'timeline' | 'settings'
let currentScope = 'current';
let activeTab = null;
let selectedTabs = [];
let windowTabs = [];
let groupScopes = []; // [{ id, title, color, tabs }]
let customRepeatDays = [1, 2, 3, 4, 5];
let currentWindowId = null;
let customPicker = null;
let activeShortcutMap = [];

const el = {
  navTimelineBtn: document.getElementById('navTimelineBtn'),
  popoutPanelBtn: document.getElementById('popoutPanelBtn'),
  viewSnooze: document.getElementById('viewSnooze'),
  viewTimeline: document.getElementById('viewTimeline'),
  viewSettings: document.getElementById('viewSettings'),
  scopeRow: document.getElementById('scopeRow'),
  scopeCurrentBtn: document.getElementById('scopeCurrentBtn'),
  scopeGroupsHost: document.getElementById('scopeGroupsHost'),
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
  customDaysWrap: document.getElementById('customDaysWrap'),
  customDaysRow: document.getElementById('customDaysRow'),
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

const editModal = createEditModalController({
  getState: () => appState,
  onSaved: () => refreshState(),
});

const timelineUI = mountTimelineUI(el.viewTimeline, {
  getState: () => appState,
  getT: () => t,
  onRefresh: () => refreshState(),
  onOpenEdit: (item) => editModal.open(item, t),
  showStats: true,
});

const settingsUI = mountSettingsUI(el.viewSettings, {
  getState: () => appState,
  getT: () => t,
  onRefresh: () => refreshState(),
});

function switchNav(nav) {
  currentNav = nav;
  document.querySelectorAll('.nav-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.nav === nav);
  });
  el.viewSnooze.classList.toggle('hidden', nav !== 'snooze');
  el.viewTimeline.classList.toggle('hidden', nav !== 'timeline');
  el.viewSettings.classList.toggle('hidden', nav !== 'settings');

  if (nav === 'timeline') timelineUI.render();
  if (nav === 'settings') settingsUI.render();
}

function getActiveGroupScope() {
  if (!currentScope.startsWith('group:')) return null;
  const gid = Number(currentScope.slice(6));
  return groupScopes.find((g) => g.id === gid) || null;
}

function getTargetTabs() {
  const grp = getActiveGroupScope();
  if (grp && grp.tabs.length > 0) return grp.tabs;
  if (currentScope === 'selected' && selectedTabs.length > 0) return selectedTabs;
  if (currentScope === 'window' && windowTabs.length > 0) return windowTabs;
  return activeTab && isSnoozableUrl(activeTab.url) ? [activeTab] : [];
}

function renderCustomDaysChips() {
  const show = el.repeatSelect.value === 'custom';
  el.customDaysWrap.classList.toggle('hidden', !show);
  if (!show) return;
  el.customDaysRow.innerHTML = '';
  const orderedDays = appState?.settings?.lang === 'ar' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  for (const dow of orderedDays) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `day-chip${customRepeatDays.includes(dow) ? ' active' : ''}`;
    btn.textContent = t(`dayShort_${dow}`);
    btn.title = t(`day_${dow}`);
    btn.addEventListener('click', () => {
      if (customRepeatDays.includes(dow)) {
        if (customRepeatDays.length <= 1) return;
        customRepeatDays = customRepeatDays.filter((d) => d !== dow);
      } else {
        customRepeatDays = [...customRepeatDays, dow].sort((a, b) => a - b);
      }
      renderCustomDaysChips();
    });
    el.customDaysRow.appendChild(btn);
  }
}

function renderTargetSection() {
  const canCurrent = activeTab && isSnoozableUrl(activeTab.url);
  const showScope = selectedTabs.length > 1 || windowTabs.length > 1 || groupScopes.length > 0;
  el.scopeRow.classList.toggle('hidden', !showScope);

  el.scopeCurrentBtn.textContent = t('scopeCurrent');
  el.scopeCurrentBtn.disabled = !canCurrent;

  el.scopeGroupsHost.innerHTML = '';
  for (const grp of groupScopes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scope-chip';
    btn.dataset.scope = `group:${grp.id}`;
    const dot = document.createElement('span');
    dot.className = 'group-dot';
    dot.style.backgroundColor = TAB_GROUP_COLORS[grp.color] || TAB_GROUP_COLORS.blue;
    dot.style.marginInlineEnd = '5px';
    const labelText = grp.title ? `${grp.title} (${grp.tabs.length})` : `${t('scopeGroupPrefix')} (${grp.tabs.length})`;
    btn.append(dot, document.createTextNode(labelText));
    btn.addEventListener('click', () => {
      currentScope = `group:${grp.id}`;
      renderTargetSection();
      renderPresets();
    });
    el.scopeGroupsHost.appendChild(btn);
  }

  el.scopeSelectedBtn.classList.toggle('hidden', selectedTabs.length <= 1);
  el.scopeSelectedBtn.textContent = `${t('scopeSelected')} (${selectedTabs.length})`;
  el.scopeWindowBtn.textContent = `${t('scopeWindow')} (${windowTabs.length})`;

  document.querySelectorAll('.scope-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.scope === currentScope);
  });

  const targets = getTargetTabs();
  const grpScope = getActiveGroupScope();
  const hasTargets = targets.length > 0;

  el.targetPreview.classList.toggle('hidden', !hasTargets);
  el.unsnoozableBanner.classList.toggle('hidden', hasTargets);
  el.noteInputWrap.classList.toggle('hidden', !hasTargets);
  el.bundleTitleWrap.classList.toggle('hidden', targets.length <= 1 && !grpScope);
  el.bundleTitleInput.placeholder = grpScope?.title || t('bundlePlaceholder');

  if (hasTargets) {
    if (grpScope) {
      renderFavicon(el.targetFavicon, targets[0]?.favIconUrl, String(targets.length));
      el.targetTitle.textContent = grpScope.title
        ? `${grpScope.title} (${targets.length})`
        : t('groupDefaultTitle', targets.length);
      const domains = [...new Set(targets.map((tab) => getDomainLabel(tab.url)))].slice(0, 3);
      el.targetDomain.textContent = domains.join(' · ');
    } else if (targets.length === 1) {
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
  const mergedCfg = getMergedPresetConfig(appState.settings);
  el.presetsSection.innerHTML = '';

  const visiblePresets = PRESET_DEFS.filter(
    (p) => p.id === 'pick' || mergedCfg[p.id]?.enabled !== false
  );
  activeShortcutMap = [];

  visiblePresets.forEach((preset, idx) => {
    const keyChar = String(idx + 1);
    activeShortcutMap.push({ key: keyChar, id: preset.id });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';
    btn.dataset.preset = preset.id;
    btn.dataset.tone = preset.tone;
    btn.disabled = !hasTargets;

    const customLabel = mergedCfg[preset.id]?.label?.trim();
    let label = customLabel || t(`preset_${preset.id}`);
    let sub = '';

    if (preset.id === 'pick') {
      sub = t('customTitle');
      if (!el.customDrawer.classList.contains('hidden')) {
        btn.classList.add('active-custom');
      }
    } else {
      const wakeAt = computePresetWakeTime(preset.id, nowMs, appState.settings);
      if (preset.id === 'tomorrow' && !customLabel) {
        const wakeDate = new Date(wakeAt);
        const nowDate = new Date(nowMs);
        if (wakeDate.getDate() === nowDate.getDate()) {
          label = t('preset_tomorrow_early');
        }
      }
      sub = getPresetSublabel(preset.id, wakeAt, nowMs, appState.settings);
    }

    btn.innerHTML = `
      <span class="preset-icon">${preset.icon}</span>
      <span class="preset-body">
        <span class="preset-label">${label}</span>
        <span class="preset-sub">${sub}</span>
      </span>
      <span class="preset-kbd">${keyChar}</span>
    `;

    btn.addEventListener('click', () => handlePresetClick(preset.id));
    el.presetsSection.appendChild(btn);
  });
}

function renderUpcomingStrip() {
  const active = appState.snoozes
    .filter((s) => !s.paused)
    .sort((a, b) => a.wakeAt - b.wakeAt);

  el.navTimelineBtn.textContent =
    appState.snoozes.length > 0
      ? `${t('navTimeline')} (${appState.snoozes.length})`
      : t('navTimeline');

  el.upcomingList.innerHTML = '';
  if (active.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'upcoming-empty';
    empty.textContent = t('noUpcoming');
    el.upcomingList.appendChild(empty);
    return;
  }

  const nowMs = Date.now();
  for (const item of active.slice(0, 2)) {
    const row = document.createElement('div');
    row.className = 'mini-item';

    const fav = document.createElement('div');
    fav.className = 'favicon-box';
    renderFavicon(fav, item.favIconUrl, getDomainLabel(item.url));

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

  const grpScope = getActiveGroupScope();
  const response = await chrome.runtime.sendMessage({
    type: 'SNOOZE_TABS',
    payload: {
      tabs: targets,
      presetId,
      wakeAt,
      repeat,
      customDays: repeat === 'custom' ? customRepeatDays : undefined,
      note: el.noteInput.value,
      bundleTitle: el.bundleTitleInput.value || grpScope?.title || '',
      kind: grpScope ? 'group' : undefined,
      groupTitle: grpScope ? (el.bundleTitleInput.value.trim() || grpScope.title || '') : undefined,
      groupColor: grpScope ? grpScope.color : undefined,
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
      customRepeatDays = [new Date(defaultWake).getDay()];
      renderCustomDaysChips();
    }
    renderPresets();
    return;
  }
  performSnooze({ presetId });
}

async function popoutSidePanel() {
  if (chrome.sidePanel?.open && currentWindowId != null) {
    try {
      await chrome.storage.local.set({
        _pendingSidePanelTab: currentNav === 'settings' ? 'settings' : 'upcoming',
      });
      await chrome.sidePanel.open({ windowId: currentWindowId });
      window.close();
      return;
    } catch {
      // Fallback below
    }
  }
  await chrome.tabs.create({
    url: chrome.runtime.getURL('src/sidepanel/sidepanel.html'),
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
  t = applyThemeAndLocale(appState.settings);

  document.querySelectorAll('[data-i18n-title]').forEach((node) => {
    node.title = t(node.dataset.i18nTitle);
  });

  if (customPicker && !el.customDrawer.classList.contains('hidden')) {
    customPicker.setValue(customPicker.getValue(), appState.settings, t);
  }
  renderTargetSection();
  renderPresets();
  renderCustomDaysChips();
  renderUpcomingStrip();
  if (currentNav === 'timeline') timelineUI.render();
  if (currentNav === 'settings') settingsUI.render();
}

async function init() {
  const tabsInWindow = await chrome.tabs.query({ currentWindow: true });
  activeTab = tabsInWindow.find((tab) => tab.active) || tabsInWindow[0] || null;
  currentWindowId = activeTab?.windowId ?? null;

  selectedTabs = tabsInWindow.filter((tab) => tab.highlighted && isSnoozableUrl(tab.url));
  windowTabs = tabsInWindow.filter((tab) => isSnoozableUrl(tab.url));

  groupScopes = [];
  if (chrome.tabGroups?.query && currentWindowId != null) {
    try {
      const winGroups = await chrome.tabGroups.query({ windowId: currentWindowId });
      for (const grp of winGroups) {
        const gTabs = windowTabs.filter((tab) => tab.groupId === grp.id);
        if (gTabs.length > 0) {
          groupScopes.push({
            id: grp.id,
            title: grp.title || '',
            color: grp.color || 'blue',
            tabs: gTabs,
          });
        }
      }
      if (activeTab && activeTab.groupId >= 0) {
        groupScopes.sort((a, b) => (a.id === activeTab.groupId ? -1 : b.id === activeTab.groupId ? 1 : 0));
      }
    } catch {
      groupScopes = [];
    }
  }

  if (!activeTab || !isSnoozableUrl(activeTab.url)) {
    if (windowTabs.length > 0) currentScope = 'window';
  }

  await refreshState();
  switchNav('snooze');
  refreshShortcutBadge();
  setInterval(() => {
    if (currentNav === 'timeline') timelineUI.render();
    else renderUpcomingStrip();
  }, 30_000);
}

document.querySelectorAll('.nav-pill').forEach((pill) => {
  pill.addEventListener('click', () => switchNav(pill.dataset.nav));
});

el.viewAllLink.addEventListener('click', () => switchNav('timeline'));
el.shortcutHintBtn.addEventListener('click', () => switchNav('settings'));
el.popoutPanelBtn.addEventListener('click', popoutSidePanel);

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

el.repeatSelect.addEventListener('change', () => {
  renderCustomDaysChips();
});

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
  if (editModal.isOpen()) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') document.activeElement.blur();
    return;
  }
  if (currentNav !== 'snooze') return;
  const match = activeShortcutMap.find((p) => p.key === e.key);
  if (match && getTargetTabs().length > 0) {
    e.preventDefault();
    handlePresetClick(match.id);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && (changes.snoozes || changes.history || changes.settings || changes.stats)) {
    refreshState();
  }
});

init();
