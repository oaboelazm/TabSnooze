import { ESTIMATED_MB_PER_TAB } from '../shared/constants.js';
import { createDateTimePicker } from '../shared/datetime-picker.js';
import { createTranslator } from '../shared/i18n.js';
import { getAllState } from '../shared/storage.js';
import {
  formatExactDateTime,
  formatRelativeCountdown,
  getDomainLabel,
  groupSnoozesByBucket,
} from '../shared/time.js';

let appState = null;
let t = createTranslator('en');
let activeView = 'upcoming'; // 'upcoming' | 'recurring' | 'history' | 'settings'
let previousListView = 'upcoming';
let editingItemId = null;
let editPicker = null;
const expandedCards = new Set();

const el = {
  openFullTabBtn: document.getElementById('openFullTabBtn'),
  toggleSettingsBtn: document.getElementById('toggleSettingsBtn'),
  statWaiting: document.getElementById('statWaiting'),
  statWoken: document.getElementById('statWoken'),
  statRam: document.getElementById('statRam'),
  controlsBar: document.getElementById('controlsBar'),
  tabUpcoming: document.getElementById('tabUpcoming'),
  tabRecurring: document.getElementById('tabRecurring'),
  tabHistory: document.getElementById('tabHistory'),
  searchInput: document.getElementById('searchInput'),
  timelineContainer: document.getElementById('timelineContainer'),
  settingsView: document.getElementById('settingsView'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  setLang: document.getElementById('setLang'),
  setTheme: document.getElementById('setTheme'),
  setDateFormat: document.getElementById('setDateFormat'),
  setTimeFormat: document.getElementById('setTimeFormat'),
  setQuickMinutes: document.getElementById('setQuickMinutes'),
  setMorningHour: document.getElementById('setMorningHour'),
  setEveningHour: document.getElementById('setEveningHour'),
  setWeekendStart: document.getElementById('setWeekendStart'),
  setWeekStart: document.getElementById('setWeekStart'),
  setWakeBehavior: document.getElementById('setWakeBehavior'),
  setWakeToastMode: document.getElementById('setWakeToastMode'),
  setOsNotification: document.getElementById('setOsNotification'),
  testWakeToastBtn: document.getElementById('testWakeToastBtn'),
  testWakeToastHint: document.getElementById('testWakeToastHint'),
  setKeepTabOpen: document.getElementById('setKeepTabOpen'),
  setSkipDup: document.getElementById('setSkipDup'),
  setShowBadge: document.getElementById('setShowBadge'),
  shortcutsList: document.getElementById('shortcutsList'),
  openShortcutsPageBtn: document.getElementById('openShortcutsPageBtn'),
  exportJsonBtn: document.getElementById('exportJsonBtn'),
  importJsonBtn: document.getElementById('importJsonBtn'),
  importFileInput: document.getElementById('importFileInput'),
  backupStatus: document.getElementById('backupStatus'),
  editModalBackdrop: document.getElementById('editModalBackdrop'),
  editTitleInput: document.getElementById('editTitleInput'),
  editNoteInput: document.getElementById('editNoteInput'),
  editWakePicker: document.getElementById('editWakePicker'),
  editRepeatSelect: document.getElementById('editRepeatSelect'),
  editCancelBtn: document.getElementById('editCancelBtn'),
  editSaveBtn: document.getElementById('editSaveBtn'),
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

function populateHourSelects() {
  const formatHour = (h) => {
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:00 ${suffix}`;
  };
  el.setMorningHour.innerHTML = '';
  for (let h = 5; h <= 12; h += 1) {
    const opt = document.createElement('option');
    opt.value = String(h);
    opt.textContent = formatHour(h);
    el.setMorningHour.appendChild(opt);
  }
  el.setEveningHour.innerHTML = '';
  for (let h = 16; h <= 23; h += 1) {
    const opt = document.createElement('option');
    opt.value = String(h);
    opt.textContent = formatHour(h);
    el.setEveningHour.appendChild(opt);
  }
}

function syncSettingsControls(settings) {
  el.setLang.value = settings.lang;
  el.setTheme.value = settings.theme;
  el.setDateFormat.value = settings.dateFormat || 'dd/mm/yyyy';
  el.setTimeFormat.value = settings.timeFormat || '12h';
  el.setQuickMinutes.value = String(settings.quickMinutes);
  el.setMorningHour.value = String(settings.morningHour);
  el.setEveningHour.value = String(settings.eveningHour);
  el.setWeekendStart.value = String(settings.weekendStartDay);
  el.setWeekStart.value = String(settings.weekStartDay);
  el.setWakeBehavior.value = settings.wakeBehavior;
  el.setWakeToastMode.value = settings.wakeToastMode || (settings.wakeToast === false ? 'off' : 'persistent');
  el.setOsNotification.value = settings.osNotification || 'fallback';
  el.setKeepTabOpen.checked = Boolean(settings.keepTabOpen);
  el.setSkipDup.checked = Boolean(settings.skipIfAlreadyOpen);
  el.setShowBadge.checked = Boolean(settings.showBadge);
}

async function renderShortcutsList() {
  try {
    const res = await chrome.runtime.sendMessage({ type: 'GET_COMMANDS' });
    const cmds = res?.commands || [];
    const labelMap = {
      _execute_action: t('shortcutOpenPopup'),
      'snooze-smart': t('shortcutQuickSnooze'),
      'open-timeline': t('shortcutTimeline'),
    };

    el.shortcutsList.innerHTML = '';
    for (const cmd of cmds) {
      const row = document.createElement('div');
      row.className = 'shortcut-item';
      const label = document.createElement('span');
      label.textContent = labelMap[cmd.name] || cmd.description || cmd.name;
      const key = document.createElement('span');
      key.className = 'shortcut-key';
      key.textContent = cmd.shortcut || t('shortcutNotSet');
      row.append(label, key);
      el.shortcutsList.appendChild(row);
    }
  } catch {
    el.shortcutsList.innerHTML = '';
  }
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

function matchesSearch(item, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  if ((item.title || '').toLowerCase().includes(q)) return true;
  if ((item.url || '').toLowerCase().includes(q)) return true;
  if ((item.note || '').toLowerCase().includes(q)) return true;
  if (Array.isArray(item.tabs)) {
    return item.tabs.some(
      (sub) =>
        (sub.title || '').toLowerCase().includes(q) ||
        (sub.url || '').toLowerCase().includes(q)
    );
  }
  return false;
}

function renderStatsAndTabs() {
  const waitingTabs = appState.snoozes.reduce(
    (sum, s) => sum + (s.kind === 'bundle' ? s.tabs?.length || 1 : 1),
    0
  );
  const recurringCount = appState.snoozes.filter((s) => s.repeat && s.repeat !== 'none').length;

  el.statWaiting.textContent = String(waitingTabs);
  el.statWoken.textContent = String(appState.stats.totalWoken || 0);
  const mb = waitingTabs * ESTIMATED_MB_PER_TAB;
  el.statRam.textContent = mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;

  el.tabUpcoming.textContent = `${t('filterUpcoming')} (${appState.snoozes.length})`;
  el.tabRecurring.textContent = `${t('filterRecurring')} (${recurringCount})`;
  el.tabHistory.textContent = `${t('filterHistory')} (${appState.history.length})`;

  document.querySelectorAll('.tab-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === activeView);
  });

  const isSettings = activeView === 'settings';
  el.toggleSettingsBtn.classList.toggle('active', isSettings);
  el.controlsBar.classList.toggle('hidden', isSettings);
  el.timelineContainer.classList.toggle('hidden', isSettings);
  el.settingsView.classList.toggle('hidden', !isSettings);

  if (isSettings) renderShortcutsList();
}

function buildSnoozeCard(item, { isHistory = false } = {}) {
  const nowMs = Date.now();
  const isOverdue = !isHistory && !item.paused && item.wakeAt <= nowMs;
  const isExpanded = expandedCards.has(item.id);
  const card = document.createElement('article');
  card.className = `snooze-card${isOverdue ? ' overdue' : ''}${item.paused ? ' paused' : ''}${isExpanded ? ' expanded' : ''}`;

  const top = document.createElement('div');
  top.className = 'card-top';
  top.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    if (expandedCards.has(item.id)) expandedCards.delete(item.id);
    else expandedCards.add(item.id);
    renderTimeline();
  });

  const fav = document.createElement('div');
  fav.className = 'favicon-box';
  const domain = getDomainLabel(item.url || item.tabs?.[0]?.url);
  renderFavicon(fav, item.favIconUrl, domain);

  const main = document.createElement('div');
  main.className = 'card-main';

  const titleRow = document.createElement('div');
  titleRow.className = 'card-title-row';

  const titleBtn = document.createElement('button');
  titleBtn.type = 'button';
  titleBtn.className = 'card-title-btn';
  titleBtn.textContent = item.title;
  titleBtn.title = isHistory ? item.url || item.title : t('peekTitle');
  titleBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({
      type: isHistory ? 'OPEN_HISTORY_ITEM' : 'PEEK_SNOOZE',
      id: item.id,
    });
    if (isHistory) await refreshState();
  });
  titleRow.appendChild(titleBtn);

  if (item.repeat && item.repeat !== 'none' && !isHistory) {
    const repBadge = document.createElement('span');
    repBadge.className = 'badge badge-accent';
    repBadge.textContent = t(`repeat_${item.repeat}`);
    titleRow.appendChild(repBadge);
  }

  if (item.paused) {
    const pBadge = document.createElement('span');
    pBadge.className = 'badge badge-warning';
    pBadge.textContent = t('pausedBadge');
    titleRow.appendChild(pBadge);
  }

  if (isHistory && item.status === 'notify-pending') {
    const pendBadge = document.createElement('span');
    pendBadge.className = 'badge badge-success';
    pendBadge.textContent = t('notifyPendingBadge');
    titleRow.appendChild(pendBadge);
  }

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  if (item.kind === 'bundle' && item.tabs?.length) {
    const bundleBadge = document.createElement('span');
    bundleBadge.className = 'badge badge-accent';
    bundleBadge.textContent = t('tabsCount', item.tabs.length);
    meta.appendChild(bundleBadge);
  } else {
    const domSpan = document.createElement('span');
    domSpan.textContent = domain;
    meta.appendChild(domSpan);
  }

  if (item.note && !isExpanded) {
    const noteBadge = document.createElement('span');
    noteBadge.className = 'badge badge-accent';
    noteBadge.textContent = '📝';
    meta.appendChild(noteBadge);
  }

  const chevronBtn = document.createElement('button');
  chevronBtn.type = 'button';
  chevronBtn.className = 'expand-chevron';
  chevronBtn.title = t('detailsNoteLabel');
  chevronBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`;
  chevronBtn.addEventListener('click', () => {
    if (expandedCards.has(item.id)) expandedCards.delete(item.id);
    else expandedCards.add(item.id);
    renderTimeline();
  });

  main.append(titleRow, meta);
  top.append(fav, main, chevronBtn);
  card.appendChild(top);

  if (item.note && !isExpanded) {
    const noteEl = document.createElement('div');
    noteEl.className = 'card-note';
    noteEl.textContent = `📝 ${item.note}`;
    card.appendChild(noteEl);
  }

  if (isExpanded) {
    const details = document.createElement('div');
    details.className = 'card-details';

    const noteBlock = document.createElement('div');
    noteBlock.className = 'details-row';
    const noteLbl = document.createElement('span');
    noteLbl.className = 'details-label';
    noteLbl.textContent = t('detailsNoteLabel');
    const noteVal = document.createElement('div');
    if (item.note) {
      noteVal.className = 'card-note';
      noteVal.textContent = `📝 ${item.note}`;
    } else {
      noteVal.className = 'details-muted';
      noteVal.textContent = t('noNotePlaceholder');
    }
    noteBlock.append(noteLbl, noteVal);
    details.appendChild(noteBlock);

    const urlBlock = document.createElement('div');
    urlBlock.className = 'details-row';
    const urlLbl = document.createElement('span');
    urlLbl.className = 'details-label';
    urlLbl.textContent = t('detailsUrlLabel');
    urlBlock.appendChild(urlLbl);

    if (item.kind === 'bundle' && item.tabs?.length) {
      const drawer = document.createElement('div');
      drawer.className = 'bundle-drawer';
      for (const sub of item.tabs) {
        const link = document.createElement('a');
        link.className = 'bundle-link';
        link.href = sub.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const subTitle = document.createElement('span');
        subTitle.className = 'bundle-link-title';
        subTitle.textContent = sub.title || sub.url;
        const subDom = document.createElement('span');
        subDom.textContent = getDomainLabel(sub.url);
        link.append(subTitle, subDom);
        drawer.appendChild(link);
      }
      urlBlock.appendChild(drawer);
    } else {
      const link = document.createElement('a');
      link.className = 'details-url';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = item.url;
      urlBlock.appendChild(link);
    }

    details.appendChild(urlBlock);
    card.appendChild(details);
  }

  const bottom = document.createElement('div');
  bottom.className = 'card-bottom';

  const timeBox = document.createElement('div');
  timeBox.className = 'card-time';
  if (isHistory) {
    timeBox.textContent = formatExactDateTime(item.wokenAt, appState.settings);
  } else {
    const cd = document.createElement('span');
    cd.className = `card-countdown${isOverdue ? ' overdue' : ''}`;
    cd.textContent = formatRelativeCountdown(item.wakeAt, nowMs, appState.settings.lang);
    const exact = document.createElement('span');
    exact.textContent = `· ${formatExactDateTime(item.wakeAt, appState.settings)}`;
    timeBox.append(cd, exact);
  }

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  if (isHistory) {
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'act-btn primary';
    openBtn.textContent = t('wakeNow');
    openBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'OPEN_HISTORY_ITEM', id: item.id });
      await refreshState();
    });
    actions.appendChild(openBtn);
  } else {
    // 1. Preview / Open (keeps schedule intact)
    const peekBtn = document.createElement('button');
    peekBtn.type = 'button';
    peekBtn.className = 'act-btn primary';
    peekBtn.title = t('peekTitle');
    peekBtn.textContent = t('peekOpen');
    peekBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'PEEK_SNOOZE', id: item.id });
    });

    // 2. Open & Clear (opens tab AND removes from timeline)
    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'act-btn success';
    doneBtn.title = t('completeTitle');
    doneBtn.textContent = t('completeOpen');
    doneBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'WAKE_NOW', id: item.id });
      await refreshState();
    });

    const bumpBtn = document.createElement('button');
    bumpBtn.type = 'button';
    bumpBtn.className = 'act-btn';
    bumpBtn.textContent = t('plusOneHour');
    bumpBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({
        type: 'BUMP_SNOOZE',
        id: item.id,
        deltaMs: 3_600_000,
      });
      await refreshState();
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'act-btn';
    editBtn.textContent = t('edit');
    editBtn.addEventListener('click', () => openEditModal(item));

    actions.append(peekBtn, doneBtn, bumpBtn, editBtn);

    if (item.repeat && item.repeat !== 'none') {
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'act-btn';
      pauseBtn.textContent = item.paused ? t('resume') : t('pause');
      pauseBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({
          type: 'UPDATE_SNOOZE',
          id: item.id,
          patch: { paused: !item.paused },
        });
        await refreshState();
      });
      actions.appendChild(pauseBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'act-btn danger';
    delBtn.title = t('deleteTitle');
    delBtn.textContent = t('delete');
    delBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'DELETE_SNOOZE', id: item.id });
      await refreshState();
    });
    actions.appendChild(delBtn);
  }

  bottom.append(timeBox, actions);
  card.appendChild(bottom);
  return card;
}

function renderEmpty(messageKey) {
  const box = document.createElement('div');
  box.className = 'empty-state';
  box.innerHTML = `
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
    <span>${t(messageKey)}</span>
  `;
  el.timelineContainer.appendChild(box);
}

function renderTimeline() {
  if (activeView === 'settings') return;
  el.timelineContainer.innerHTML = '';
  const query = el.searchInput.value.trim();

  if (activeView === 'history') {
    const items = appState.history.filter((h) => matchesSearch(h, query));
    if (items.length === 0) {
      renderEmpty(query ? 'emptySearch' : 'emptyHistory');
      return;
    }
    const head = document.createElement('div');
    head.className = 'history-head';
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn-ghost';
    clearBtn.textContent = t('clearHistory');
    clearBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'CLEAR_HISTORY' });
      await refreshState();
    });
    head.appendChild(clearBtn);
    el.timelineContainer.appendChild(head);

    for (const item of items) {
      el.timelineContainer.appendChild(buildSnoozeCard(item, { isHistory: true }));
    }
    return;
  }

  const baseItems =
    activeView === 'recurring'
      ? appState.snoozes.filter((s) => s.repeat && s.repeat !== 'none')
      : appState.snoozes;

  const filtered = baseItems.filter((s) => matchesSearch(s, query));
  if (filtered.length === 0) {
    renderEmpty(
      query ? 'emptySearch' : activeView === 'recurring' ? 'emptyRecurring' : 'emptyUpcoming'
    );
    return;
  }

  if (activeView === 'recurring') {
    const sorted = [...filtered].sort((a, b) => a.wakeAt - b.wakeAt);
    for (const item of sorted) {
      el.timelineContainer.appendChild(buildSnoozeCard(item));
    }
    return;
  }

  const buckets = groupSnoozesByBucket(filtered, Date.now());
  const order = ['overdue', 'today', 'tomorrow', 'week', 'later'];
  for (const key of order) {
    const list = buckets[key];
    if (!list || list.length === 0) continue;
    const section = document.createElement('section');
    section.className = 'bucket-group';

    const head = document.createElement('div');
    head.className = `bucket-head${key === 'overdue' ? ' overdue' : ''}`;
    head.innerHTML = `<span>${t(`bucket_${key}`)}</span><span class="bucket-count">${list.length}</span>`;
    section.appendChild(head);

    for (const item of list) {
      section.appendChild(buildSnoozeCard(item));
    }
    el.timelineContainer.appendChild(section);
  }
}

function openEditModal(item) {
  editingItemId = item.id;
  el.editTitleInput.value = item.title || '';
  el.editNoteInput.value = item.note || '';
  if (!editPicker) {
    editPicker = createDateTimePicker(el.editWakePicker, {
      settings: appState.settings,
      t,
      initialMs: item.wakeAt,
    });
  } else {
    editPicker.setValue(item.wakeAt, appState.settings, t);
  }
  editPicker.closeCalendar();
  el.editRepeatSelect.value = item.repeat || 'none';
  el.editModalBackdrop.classList.remove('hidden');
}

function closeEditModal() {
  editingItemId = null;
  el.editModalBackdrop.classList.add('hidden');
}

async function persistSettingsFromUI() {
  const next = {
    lang: el.setLang.value,
    theme: el.setTheme.value,
    dateFormat: el.setDateFormat.value,
    timeFormat: el.setTimeFormat.value,
    quickMinutes: Math.max(1, Math.min(240, Number(el.setQuickMinutes.value) || 30)),
    morningHour: Number(el.setMorningHour.value) || 9,
    eveningHour: Number(el.setEveningHour.value) || 19,
    weekendStartDay: Number(el.setWeekendStart.value),
    weekStartDay: Number(el.setWeekStart.value),
    wakeBehavior: el.setWakeBehavior.value,
    wakeToastMode: el.setWakeToastMode.value,
    wakeToast: el.setWakeToastMode.value !== 'off',
    osNotification: el.setOsNotification.value,
    keepTabOpen: el.setKeepTabOpen.checked,
    skipIfAlreadyOpen: el.setSkipDup.checked,
    showBadge: el.setShowBadge.checked,
  };
  await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings: next });
  await refreshState();
}

async function refreshState() {
  appState = await getAllState();
  applyThemeAndLocale(appState.settings);
  syncSettingsControls(appState.settings);
  renderStatsAndTabs();
  renderTimeline();
}

async function init() {
  populateHourSelects();

  const params = new URLSearchParams(window.location.search);
  const queryTab = params.get('tab');
  const pending = await chrome.storage.local.get(['_pendingSidePanelTab']);
  const requested = queryTab || pending._pendingSidePanelTab;
  if (pending._pendingSidePanelTab) {
    await chrome.storage.local.remove(['_pendingSidePanelTab']);
  }
  if (requested === 'settings' || requested === 'recurring' || requested === 'history') {
    activeView = requested;
  }

  if (window.innerWidth > 540) {
    el.openFullTabBtn.classList.add('hidden');
  }

  await refreshState();
  setInterval(renderTimeline, 30_000);
}

document.querySelectorAll('.tab-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeView = btn.dataset.view;
    previousListView = activeView;
    renderStatsAndTabs();
    renderTimeline();
  });
});

el.searchInput.addEventListener('input', () => renderTimeline());

el.toggleSettingsBtn.addEventListener('click', () => {
  if (activeView === 'settings') {
    activeView = previousListView;
  } else {
    previousListView = activeView === 'settings' ? 'upcoming' : activeView;
    activeView = 'settings';
  }
  renderStatsAndTabs();
  renderTimeline();
});

el.closeSettingsBtn.addEventListener('click', () => {
  activeView = previousListView;
  renderStatsAndTabs();
  renderTimeline();
});

el.openFullTabBtn.addEventListener('click', async () => {
  await chrome.tabs.create({
    url: chrome.runtime.getURL(`src/sidepanel/sidepanel.html?tab=${activeView}`),
  });
});

el.openShortcutsPageBtn.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'OPEN_SHORTCUTS_PAGE' });
});

el.testWakeToastBtn.addEventListener('click', async () => {
  const res = await chrome.runtime.sendMessage({ type: 'TEST_WAKE_TOAST' });
  el.testWakeToastHint.classList.toggle('hidden', Boolean(res?.ok));
});

[
  el.setLang,
  el.setTheme,
  el.setDateFormat,
  el.setTimeFormat,
  el.setQuickMinutes,
  el.setMorningHour,
  el.setEveningHour,
  el.setWeekendStart,
  el.setWeekStart,
  el.setWakeBehavior,
  el.setWakeToastMode,
  el.setOsNotification,
  el.setKeepTabOpen,
  el.setSkipDup,
  el.setShowBadge,
].forEach((input) => {
  input.addEventListener('change', persistSettingsFromUI);
});

el.exportJsonBtn.addEventListener('click', async () => {
  const state = await getAllState();
  const payload = {
    app: 'TabSnooze',
    version: '1.1.0',
    exportedAt: new Date().toISOString(),
    snoozes: state.snoozes,
    settings: state.settings,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tabsnooze-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

el.importJsonBtn.addEventListener('click', () => el.importFileInput.click());

el.importFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : parsed?.snoozes;
    if (!Array.isArray(list)) throw new Error('Invalid format');
    const res = await chrome.runtime.sendMessage({ type: 'IMPORT_SNOOZES', snoozes: list });
    el.backupStatus.textContent = t('importSuccess', res?.added || 0);
    el.backupStatus.classList.remove('hidden');
    await refreshState();
  } catch {
    el.backupStatus.textContent = t('importError');
    el.backupStatus.classList.remove('hidden');
  } finally {
    el.importFileInput.value = '';
  }
});

el.editCancelBtn.addEventListener('click', closeEditModal);
el.editModalBackdrop.addEventListener('click', (e) => {
  if (e.target === el.editModalBackdrop) closeEditModal();
});

el.editSaveBtn.addEventListener('click', async () => {
  if (!editingItemId || !editPicker) return;
  const wakeAt = editPicker.getValue();
  if (!Number.isFinite(wakeAt)) return;
  await chrome.runtime.sendMessage({
    type: 'UPDATE_SNOOZE',
    id: editingItemId,
    patch: {
      title: el.editTitleInput.value,
      note: el.editNoteInput.value,
      wakeAt,
      repeat: el.editRepeatSelect.value,
    },
  });
  closeEditModal();
  await refreshState();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !el.editModalBackdrop.classList.contains('hidden')) {
    closeEditModal();
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && (changes.snoozes || changes.history || changes.settings || changes.stats)) {
    refreshState();
  }
});

init();
