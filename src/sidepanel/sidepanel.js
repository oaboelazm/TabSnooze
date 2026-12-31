import { createEditModalController } from '../shared/edit-modal.js';
import { createTranslator } from '../shared/i18n.js';
import { mountSettingsUI } from '../shared/settings-ui.js';
import { getAllState } from '../shared/storage.js';
import { mountTimelineUI } from '../shared/timeline-ui.js';
import { applyThemeAndLocale } from '../shared/ui-helpers.js';

let appState = null;
let t = createTranslator('en');
let showingSettings = false;

const el = {
  openFullTabBtn: document.getElementById('openFullTabBtn'),
  toggleSettingsBtn: document.getElementById('toggleSettingsBtn'),
  panelTimelineHost: document.getElementById('panelTimelineHost'),
  panelSettingsHost: document.getElementById('panelSettingsHost'),
  panelSettingsMount: document.getElementById('panelSettingsMount'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
};

const editModal = createEditModalController({
  getState: () => appState,
  onSaved: () => refreshState(),
});

const timelineUI = mountTimelineUI(el.panelTimelineHost, {
  getState: () => appState,
  getT: () => t,
  onRefresh: () => refreshState(),
  onOpenEdit: (item) => editModal.open(item, t),
  showStats: true,
});

const settingsUI = mountSettingsUI(el.panelSettingsMount, {
  getState: () => appState,
  getT: () => t,
  onRefresh: () => refreshState(),
});

function setSettingsMode(enabled) {
  showingSettings = enabled;
  el.toggleSettingsBtn.classList.toggle('active', enabled);
  el.panelTimelineHost.classList.toggle('hidden', enabled);
  el.panelSettingsHost.classList.toggle('hidden', !enabled);
  if (enabled) settingsUI.render();
  else timelineUI.render();
}

async function refreshState() {
  appState = await getAllState();
  t = applyThemeAndLocale(appState.settings);
  if (showingSettings) settingsUI.render();
  else timelineUI.render();
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const queryTab = params.get('tab');
  const pending = await chrome.storage.local.get(['_pendingSidePanelTab']);
  const requested = queryTab || pending._pendingSidePanelTab;
  if (pending._pendingSidePanelTab) {
    await chrome.storage.local.remove(['_pendingSidePanelTab']);
  }

  if (window.innerWidth > 540) {
    el.openFullTabBtn.classList.add('hidden');
  }

  await refreshState();

  if (requested === 'settings') {
    setSettingsMode(true);
  } else if (requested === 'recurring' || requested === 'history') {
    timelineUI.setSubView(requested);
  }

  setInterval(() => {
    if (!showingSettings) timelineUI.render();
  }, 30_000);
}

el.toggleSettingsBtn.addEventListener('click', () => setSettingsMode(!showingSettings));
el.closeSettingsBtn.addEventListener('click', () => setSettingsMode(false));

el.openFullTabBtn.addEventListener('click', async () => {
  await chrome.tabs.create({
    url: chrome.runtime.getURL(`src/sidepanel/sidepanel.html?tab=${showingSettings ? 'settings' : 'upcoming'}`),
  });
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && (changes.snoozes || changes.history || changes.settings || changes.stats)) {
    refreshState();
  }
});

init();
