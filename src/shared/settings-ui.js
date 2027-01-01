import {
  ACCENT_PALETTES,
  DEFAULT_PRESET_CONFIG,
  DEFAULT_SETTINGS,
} from './constants.js';
import { getMergedPresetConfig, getWorkdays } from './time.js';

const PRESET_ORDER = [
  { id: 'quick', type: 'minutes' },
  { id: 'two_hours', type: 'minutes' },
  { id: 'evening', type: 'time' },
  { id: 'tomorrow', type: 'time' },
  { id: 'weekend', type: 'time' },
  { id: 'next_week', type: 'time' },
  { id: 'next_month', type: 'time' },
];

export function mountSettingsUI(container, { getState, getT, onRefresh }) {
  container.innerHTML = `
    <div class="settings-view">
      <!-- Appearance & Formats -->
      <div class="settings-card">
        <div class="section-heading" data-st-i18n="sectionAppearance">Appearance & Formats</div>

        <label class="setting-row">
          <span data-st-i18n="settingLang">Language</span>
          <select data-st="lang">
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingTheme">Theme</span>
          <select data-st="theme">
            <option value="dark" data-st-i18n="themeDark">Dark</option>
            <option value="light" data-st-i18n="themeLight">Light</option>
            <option value="system" data-st-i18n="themeSystem">System</option>
          </select>
        </label>

        <div class="setting-row">
          <span data-st-i18n="settingAccent">Accent color</span>
          <div class="accent-swatches" data-role="swatches"></div>
        </div>

        <label class="setting-row">
          <span data-st-i18n="settingDateFormat">Date format</span>
          <select data-st="dateFormat">
            <option value="dd/mm/yyyy" data-st-i18n="dateFmtDMY">DD/MM/YYYY</option>
            <option value="mm/dd/yyyy" data-st-i18n="dateFmtMDY">MM/DD/YYYY</option>
            <option value="yyyy-mm-dd" data-st-i18n="dateFmtYMD">YYYY-MM-DD</option>
            <option value="text" data-st-i18n="dateFmtText">31 Dec 2026</option>
          </select>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingTimeFormat">Clock format</span>
          <select data-st="timeFormat">
            <option value="12h" data-st-i18n="time12h">12-hour</option>
            <option value="24h" data-st-i18n="time24h">24-hour</option>
          </select>
        </label>
      </div>

      <!-- Customize Quick Presets -->
      <div class="settings-card">
        <div class="section-heading">
          <span data-st-i18n="sectionPresets">Customize Quick Presets</span>
          <button type="button" class="btn-ghost" data-role="reset-presets" data-st-i18n="resetPresets">Reset Presets</button>
        </div>
        <p class="section-desc" data-st-i18n="sectionPresetsDesc">Rename, adjust durations/hours, or hide any preset tile.</p>
        <div class="preset-customizer-list" data-role="preset-list"></div>
      </div>

      <!-- Schedule & Card Behavior -->
      <div class="settings-card">
        <div class="section-heading" data-st-i18n="sectionSchedule">Schedule & Card Behavior</div>

        <div class="setting-stack">
          <div class="setting-stack-head">
            <span data-st-i18n="settingWorkdays">Active workdays</span>
            <div class="schedule-quick-row">
              <button type="button" class="quick-fill-chip" data-workdays-preset="mon_fri" data-st-i18n="quickScheduleMonFri">Mon–Fri</button>
              <button type="button" class="quick-fill-chip" data-workdays-preset="sun_thu" data-st-i18n="quickScheduleSunThu">Sun–Thu</button>
              <button type="button" class="quick-fill-chip" data-workdays-preset="sat_thu" data-st-i18n="quickScheduleFriOff">Sat–Thu</button>
            </div>
          </div>
          <div class="days-chips-row" data-role="workdays-chips"></div>
        </div>

        <label class="setting-row">
          <span data-st-i18n="settingWeekend">"This Weekend" target day</span>
          <select data-st="weekendStartDay">
            <option value="auto" data-st-i18n="weekendAuto">Auto (from workdays)</option>
            <option value="5" data-st-i18n="day_5">Friday</option>
            <option value="6" data-st-i18n="day_6">Saturday</option>
            <option value="0" data-st-i18n="day_0">Sunday</option>
            <option value="1" data-st-i18n="day_1">Monday</option>
            <option value="2" data-st-i18n="day_2">Tuesday</option>
            <option value="3" data-st-i18n="day_3">Wednesday</option>
            <option value="4" data-st-i18n="day_4">Thursday</option>
          </select>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingWorkweek">"Next Week" starts on</span>
          <select data-st="weekStartDay">
            <option value="auto" data-st-i18n="weekAuto">Auto (first workday)</option>
            <option value="1" data-st-i18n="day_1">Monday</option>
            <option value="0" data-st-i18n="day_0">Sunday</option>
            <option value="6" data-st-i18n="day_6">Saturday</option>
            <option value="2" data-st-i18n="day_2">Tuesday</option>
            <option value="3" data-st-i18n="day_3">Wednesday</option>
            <option value="4" data-st-i18n="day_4">Thursday</option>
            <option value="5" data-st-i18n="day_5">Friday</option>
          </select>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingBundleGroupMode">Chrome Tab Groups on wake</span>
          <select data-st="bundleGroupMode">
            <option value="tabgroups" data-st-i18n="bundleGroupTabGroups">Recreate Chrome Tab Groups</option>
            <option value="always" data-st-i18n="bundleGroupAlways">Always group multi-tab bundles</option>
            <option value="off" data-st-i18n="bundleGroupOff">Open as individual tabs</option>
          </select>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingTitleClick">Clicking card title</span>
          <select data-st="titleClickAction">
            <option value="preview" data-st-i18n="titleClickPreview">Open tab (keep schedule)</option>
            <option value="expand" data-st-i18n="titleClickExpand">Expand note & details</option>
            <option value="complete" data-st-i18n="titleClickComplete">Open & remove</option>
          </select>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingOverdue">Many missed tabs on startup</span>
          <select data-st="overdueBehavior">
            <option value="auto-open" data-st-i18n="overdueAuto">Auto-open all</option>
            <option value="digest" data-st-i18n="overdueDigest">Notify digest only</option>
          </select>
        </label>

        <label class="setting-check">
          <input type="checkbox" data-st="keepTabOpen" />
          <span data-st-i18n="settingKeepTab">Keep original tab open after snoozing</span>
        </label>

        <label class="setting-check">
          <input type="checkbox" data-st="skipIfAlreadyOpen" />
          <span data-st-i18n="settingSkipDup">Focus existing tab if URL is already open</span>
        </label>

        <label class="setting-check">
          <input type="checkbox" data-st="showBadge" />
          <span data-st-i18n="settingBadge">Show waiting count on extension icon</span>
        </label>
      </div>

      <!-- Wake Popup & Notifications -->
      <div class="settings-card">
        <div class="section-heading" data-st-i18n="sectionWake">Wake Popup & Notifications</div>

        <label class="setting-row">
          <span data-st-i18n="settingWakeMode">When tab wakes up</span>
          <select data-st="wakeBehavior">
            <option value="auto-open" data-st-i18n="wakeAuto">Auto-open tab + side alert</option>
            <option value="notify-only" data-st-i18n="wakeNotifyOnly">Side alert only (open on click)</option>
          </select>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingWakeToastMode">Chrome side popup</span>
          <select data-st="wakeToastMode">
            <option value="persistent" data-st-i18n="wakeToastPersistent">Stay until dismissed</option>
            <option value="autohide" data-st-i18n="wakeToastAutohide">Auto-hide after timer</option>
            <option value="off" data-st-i18n="wakeToastOff">Disabled</option>
          </select>
        </label>

        <label class="setting-row" data-role="duration-row">
          <span data-st-i18n="settingToastDuration">Auto-hide seconds</span>
          <input type="number" min="3" max="120" step="1" data-st="toastDurationSec" />
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingToastPos">Side popup corner</span>
          <select data-st="toastPosition">
            <option value="top-right" data-st-i18n="posTopRight">Top Right</option>
            <option value="top-left" data-st-i18n="posTopLeft">Top Left</option>
            <option value="bottom-right" data-st-i18n="posBottomRight">Bottom Right</option>
            <option value="bottom-left" data-st-i18n="posBottomLeft">Bottom Left</option>
          </select>
        </label>

        <label class="setting-check">
          <input type="checkbox" data-st="showNoteInToast" />
          <span data-st-i18n="settingShowNoteToast">Show note inside alert</span>
        </label>

        <label class="setting-check">
          <input type="checkbox" data-st="wakeSound" />
          <span data-st-i18n="settingWakeSound">Play gentle chime sound on wake alert</span>
        </label>

        <label class="setting-row">
          <span data-st-i18n="settingOsNotif">Windows / OS alerts</span>
          <select data-st="osNotification">
            <option value="fallback" data-st-i18n="osNotifFallback">Fallback only</option>
            <option value="always" data-st-i18n="osNotifAlways">Always send</option>
            <option value="off" data-st-i18n="osNotifOff">Disabled</option>
          </select>
        </label>

        <div class="setting-test-row">
          <button type="button" class="btn-ghost" data-role="test-toast" data-st-i18n="testWakeToastBtn">Preview Side Popup</button>
          <span class="test-toast-hint hidden" data-role="test-toast-hint" data-st-i18n="testWakeToastHint"></span>
        </div>
      </div>

      <!-- Shortcuts -->
      <div class="settings-card">
        <div class="section-heading" data-st-i18n="sectionShortcuts">Quick Access & Shortcuts</div>
        <p class="section-desc" data-st-i18n="shortcutsDesc"></p>
        <div class="shortcuts-list" data-role="shortcuts-list"></div>
        <button type="button" class="btn-ghost" data-role="open-shortcuts" data-st-i18n="customizeShortcuts">Customize Shortcuts in Chrome</button>
      </div>

      <!-- Local Backup & Reset -->
      <div class="settings-card">
        <div class="section-heading" data-st-i18n="sectionBackup">Local Backup & Reset</div>
        <div class="backup-actions">
          <button type="button" class="btn-ghost" data-role="export-json" data-st-i18n="exportJson">Export JSON</button>
          <button type="button" class="btn-ghost" data-role="import-json" data-st-i18n="importJson">Import JSON</button>
          <button type="button" class="btn-ghost" data-role="reset-all" data-st-i18n="resetAllSettings">Reset All Settings</button>
          <input type="file" accept=".json,application/json" class="hidden" data-role="import-file" />
        </div>
        <div class="backup-status hidden" data-role="backup-status"></div>
      </div>
    </div>
  `;

  const swatchesEl = container.querySelector('[data-role="swatches"]');
  const workdaysChipsEl = container.querySelector('[data-role="workdays-chips"]');
  const presetListEl = container.querySelector('[data-role="preset-list"]');
  const durationRow = container.querySelector('[data-role="duration-row"]');
  const shortcutsListEl = container.querySelector('[data-role="shortcuts-list"]');
  const backupStatusEl = container.querySelector('[data-role="backup-status"]');
  const testHintEl = container.querySelector('[data-role="test-toast-hint"]');
  const importFileInput = container.querySelector('[data-role="import-file"]');

  const pad = (n) => String(n).padStart(2, '0');

  async function savePartial(partial) {
    await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings: partial });
    await onRefresh();
  }

  function renderSwatches(activeAccent) {
    swatchesEl.innerHTML = '';
    for (const [name, palette] of Object.entries(ACCENT_PALETTES)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `accent-swatch${activeAccent === name ? ' active' : ''}`;
      btn.style.background = `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`;
      btn.title = name;
      btn.addEventListener('click', () => savePartial({ accentColor: name }));
      swatchesEl.appendChild(btn);
    }
  }

  function renderWorkdayChips(settings, t) {
    const active = getWorkdays(settings);
    const orderedDays = settings.lang === 'ar' || settings.weekStartDay === 0 || settings.weekStartDay === 6
      ? [6, 0, 1, 2, 3, 4, 5]
      : [0, 1, 2, 3, 4, 5, 6];
    workdaysChipsEl.innerHTML = '';
    for (const dow of orderedDays) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `day-chip${active.includes(dow) ? ' active' : ''}`;
      btn.dataset.dow = String(dow);
      btn.textContent = t(`dayShort_${dow}`);
      btn.title = t(`day_${dow}`);
      btn.addEventListener('click', () => {
        const current = getWorkdays(getState().settings);
        let next;
        if (current.includes(dow)) {
          if (current.length <= 1) return; // keep at least 1 workday
          next = current.filter((d) => d !== dow);
        } else {
          next = [...current, dow].sort((a, b) => a - b);
        }
        savePartial({ workdays: next });
      });
      workdaysChipsEl.appendChild(btn);
    }
  }

  function renderPresetCustomizer(settings, t) {
    const merged = getMergedPresetConfig(settings);
    presetListEl.innerHTML = '';

    for (const def of PRESET_ORDER) {
      const cfg = merged[def.id];
      const row = document.createElement('div');
      row.className = 'preset-cfg-row';

      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = cfg.enabled !== false;
      chk.addEventListener('change', () => {
        const next = getMergedPresetConfig(getState().settings);
        next[def.id] = { ...next[def.id], enabled: chk.checked };
        savePartial({ presetConfig: next });
      });

      const labelInp = document.createElement('input');
      labelInp.type = 'text';
      labelInp.className = 'preset-cfg-label';
      labelInp.maxLength = 32;
      labelInp.placeholder = t(`preset_${def.id}`);
      labelInp.value = cfg.label || '';
      labelInp.addEventListener('change', () => {
        const next = getMergedPresetConfig(getState().settings);
        next[def.id] = { ...next[def.id], label: labelInp.value.trim() };
        savePartial({ presetConfig: next });
      });

      const timingWrap = document.createElement('div');
      timingWrap.className = 'preset-cfg-timing';

      if (def.type === 'minutes') {
        const minsInp = document.createElement('input');
        minsInp.type = 'number';
        minsInp.min = '1';
        minsInp.max = '1440';
        minsInp.value = String(cfg.minutes || (def.id === 'quick' ? 30 : 120));
        minsInp.addEventListener('change', () => {
          const val = Math.max(1, Math.min(1440, Number(minsInp.value) || 30));
          const next = getMergedPresetConfig(getState().settings);
          next[def.id] = { ...next[def.id], minutes: val };
          const extra = def.id === 'quick' ? { quickMinutes: val } : {};
          savePartial({ presetConfig: next, ...extra });
        });
        const unit = document.createElement('span');
        unit.textContent = t('presetMinutesUnit');
        timingWrap.append(minsInp, unit);
      } else {
        const timeInp = document.createElement('input');
        timeInp.type = 'time';
        timeInp.value = `${pad(cfg.hour ?? 9)}:${pad(cfg.minute ?? 0)}`;
        timeInp.addEventListener('change', () => {
          const [hh, mm] = (timeInp.value || '09:00').split(':').map(Number);
          if (!Number.isFinite(hh) || !Number.isFinite(mm)) return;
          const next = getMergedPresetConfig(getState().settings);
          next[def.id] = { ...next[def.id], hour: hh, minute: mm };
          const extra =
            def.id === 'tomorrow'
              ? { morningHour: hh }
              : def.id === 'evening'
                ? { eveningHour: hh }
                : {};
          savePartial({ presetConfig: next, ...extra });
        });
        timingWrap.appendChild(timeInp);
      }

      row.append(chk, labelInp, timingWrap);
      presetListEl.appendChild(row);
    }
  }

  async function renderShortcuts(t) {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GET_COMMANDS' });
      const cmds = res?.commands || [];
      const labelMap = {
        _execute_action: t('shortcutOpenPopup'),
        'snooze-smart': t('shortcutQuickSnooze'),
        'open-timeline': t('shortcutTimeline'),
      };
      shortcutsListEl.innerHTML = '';
      for (const cmd of cmds) {
        const row = document.createElement('div');
        row.className = 'shortcut-item';
        const lbl = document.createElement('span');
        lbl.textContent = labelMap[cmd.name] || cmd.description || cmd.name;
        const key = document.createElement('span');
        key.className = 'shortcut-key';
        key.textContent = cmd.shortcut || t('shortcutNotSet');
        row.append(lbl, key);
        shortcutsListEl.appendChild(row);
      }
    } catch {
      shortcutsListEl.innerHTML = '';
    }
  }

  function render() {
    const state = getState();
    const t = getT();
    if (!state) return;
    const s = { ...DEFAULT_SETTINGS, ...state.settings };

    container.querySelectorAll('[data-st-i18n]').forEach((n) => {
      n.textContent = t(n.dataset.stI18n);
    });

    container.querySelectorAll('[data-st]').forEach((ctrl) => {
      const key = ctrl.dataset.st;
      if (ctrl.type === 'checkbox') {
        ctrl.checked = Boolean(s[key]);
      } else {
        ctrl.value = String(s[key] ?? '');
      }
    });

    durationRow.classList.toggle('hidden', s.wakeToastMode !== 'autohide');
    renderSwatches(s.accentColor || 'indigo');
    renderWorkdayChips(s, t);
    renderPresetCustomizer(s, t);
    renderShortcuts(t);
  }

  container.querySelectorAll('[data-workdays-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const map = {
        mon_fri: { workdays: [1, 2, 3, 4, 5], weekStartDay: 'auto', weekendStartDay: 'auto' },
        sun_thu: { workdays: [0, 1, 2, 3, 4], weekStartDay: 'auto', weekendStartDay: 'auto' },
        sat_thu: { workdays: [0, 1, 2, 3, 4, 6], weekStartDay: 'auto', weekendStartDay: 'auto' },
      };
      const patch = map[btn.dataset.workdaysPreset];
      if (patch) savePartial(patch);
    });
  });

  container.querySelectorAll('[data-st]').forEach((ctrl) => {
    ctrl.addEventListener('change', () => {
      const key = ctrl.dataset.st;
      let val;
      if (ctrl.type === 'checkbox') {
        val = ctrl.checked;
      } else if (ctrl.type === 'number') {
        val = Number(ctrl.value);
      } else if (key === 'weekendStartDay' || key === 'weekStartDay') {
        val = ctrl.value === 'auto' ? 'auto' : Number(ctrl.value);
      } else {
        val = ctrl.value;
      }
      const extra =
        key === 'wakeToastMode' ? { wakeToast: val !== 'off' } : {};
      savePartial({ [key]: val, ...extra });
    });
  });

  container.querySelector('[data-role="reset-presets"]').addEventListener('click', () => {
    savePartial({
      presetConfig: DEFAULT_PRESET_CONFIG,
      quickMinutes: 30,
      morningHour: 9,
      eveningHour: 19,
    });
  });

  container.querySelector('[data-role="test-toast"]').addEventListener('click', async () => {
    const res = await chrome.runtime.sendMessage({ type: 'TEST_WAKE_TOAST' });
    testHintEl.classList.toggle('hidden', Boolean(res?.ok));
  });

  container.querySelector('[data-role="open-shortcuts"]').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'OPEN_SHORTCUTS_PAGE' });
  });

  container.querySelector('[data-role="export-json"]').addEventListener('click', () => {
    const state = getState();
    const payload = {
      app: 'TabSnooze',
      version: '1.3.0',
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

  container.querySelector('[data-role="import-json"]').addEventListener('click', () => {
    importFileInput.click();
  });

  importFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const t = getT();
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : parsed?.snoozes;
      if (!Array.isArray(list)) throw new Error('Invalid');
      const res = await chrome.runtime.sendMessage({ type: 'IMPORT_SNOOZES', snoozes: list });
      backupStatusEl.textContent = t('importSuccess', res?.added || 0);
      backupStatusEl.classList.remove('hidden');
      await onRefresh();
    } catch {
      backupStatusEl.textContent = t('importError');
      backupStatusEl.classList.remove('hidden');
    } finally {
      importFileInput.value = '';
    }
  });

  container.querySelector('[data-role="reset-all"]').addEventListener('click', async () => {
    const t = getT();
    await savePartial(DEFAULT_SETTINGS);
    backupStatusEl.textContent = t('settingsResetDone');
    backupStatusEl.classList.remove('hidden');
  });

  return { render };
}
