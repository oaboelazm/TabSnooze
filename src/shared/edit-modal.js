import { createDateTimePicker } from './datetime-picker.js';

export function createEditModalController({ getState, onSaved }) {
  let editingId = null;
  let picker = null;
  let currentT = null;
  let customDays = [1, 2, 3, 4, 5];

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop hidden';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true">
      <h3 data-modal-i18n="editModalTitle">Edit Snooze</h3>
      <label class="modal-field">
        <span data-modal-i18n="editTitleLabel">Title</span>
        <input id="tsEditTitleInput" type="text" maxlength="140" />
      </label>
      <label class="modal-field">
        <span data-modal-i18n="detailsNoteLabel">Your Note</span>
        <input id="tsEditNoteInput" type="text" maxlength="160" />
      </label>
      <div class="modal-field">
        <span data-modal-i18n="dateTimeLabel">Wake date & time</span>
        <div id="tsEditWakePicker"></div>
      </div>
      <label class="modal-field">
        <span data-modal-i18n="repeatLabel">Repeat</span>
        <select id="tsEditRepeatSelect">
          <option value="none" data-modal-i18n="repeat_none">Once (no repeat)</option>
          <option value="daily" data-modal-i18n="repeat_daily">Every day</option>
          <option value="weekdays" data-modal-i18n="repeat_weekdays">Every workday</option>
          <option value="weekly" data-modal-i18n="repeat_weekly">Every week</option>
          <option value="custom" data-modal-i18n="repeat_custom">Custom days</option>
        </select>
      </label>
      <div id="tsEditCustomDaysWrap" class="setting-stack hidden">
        <span data-modal-i18n="customDaysLabel" style="font-size:11px;color:var(--text-muted)">Select repeat days</span>
        <div id="tsEditCustomDaysRow" class="days-chips-row"></div>
      </div>
      <div class="modal-actions">
        <button id="tsEditCancelBtn" type="button" class="btn-ghost" data-modal-i18n="cancel">Cancel</button>
        <button id="tsEditSaveBtn" type="button" class="btn-primary" data-modal-i18n="saveChanges">Save</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const titleInput = backdrop.querySelector('#tsEditTitleInput');
  const noteInput = backdrop.querySelector('#tsEditNoteInput');
  const pickerHost = backdrop.querySelector('#tsEditWakePicker');
  const repeatSelect = backdrop.querySelector('#tsEditRepeatSelect');
  const customDaysWrap = backdrop.querySelector('#tsEditCustomDaysWrap');
  const customDaysRow = backdrop.querySelector('#tsEditCustomDaysRow');
  const cancelBtn = backdrop.querySelector('#tsEditCancelBtn');
  const saveBtn = backdrop.querySelector('#tsEditSaveBtn');

  function renderCustomDaysChips() {
    const show = repeatSelect.value === 'custom';
    customDaysWrap.classList.toggle('hidden', !show);
    if (!show || !currentT) return;
    const state = getState();
    const ordered = state?.settings?.lang === 'ar' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
    customDaysRow.innerHTML = '';
    for (const dow of ordered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `day-chip${customDays.includes(dow) ? ' active' : ''}`;
      btn.textContent = currentT(`dayShort_${dow}`);
      btn.title = currentT(`day_${dow}`);
      btn.addEventListener('click', () => {
        if (customDays.includes(dow)) {
          if (customDays.length <= 1) return;
          customDays = customDays.filter((d) => d !== dow);
        } else {
          customDays = [...customDays, dow].sort((a, b) => a - b);
        }
        renderCustomDaysChips();
      });
      customDaysRow.appendChild(btn);
    }
  }

  repeatSelect.addEventListener('change', renderCustomDaysChips);

  function close() {
    editingId = null;
    backdrop.classList.add('hidden');
  }

  function open(item, t) {
    const state = getState();
    currentT = t;
    editingId = item.id;
    backdrop.querySelectorAll('[data-modal-i18n]').forEach((node) => {
      node.textContent = t(node.dataset.modalI18n);
    });
    titleInput.value = item.title || '';
    noteInput.value = item.note || '';
    repeatSelect.value = item.repeat || 'none';
    customDays = Array.isArray(item.repeatConfig?.customDays) && item.repeatConfig.customDays.length > 0
      ? [...item.repeatConfig.customDays]
      : [new Date(item.wakeAt || Date.now()).getDay()];

    if (!picker) {
      picker = createDateTimePicker(pickerHost, {
        settings: state.settings,
        t,
        initialMs: item.wakeAt,
      });
    } else {
      picker.setValue(item.wakeAt, state.settings, t);
    }
    picker.closeCalendar();
    renderCustomDaysChips();
    backdrop.classList.remove('hidden');
  }

  cancelBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  saveBtn.addEventListener('click', async () => {
    if (!editingId || !picker) return;
    const wakeAt = picker.getValue();
    if (!Number.isFinite(wakeAt)) return;
    await chrome.runtime.sendMessage({
      type: 'UPDATE_SNOOZE',
      id: editingId,
      patch: {
        title: titleInput.value,
        note: noteInput.value,
        wakeAt,
        repeat: repeatSelect.value,
        customDays: repeatSelect.value === 'custom' ? customDays : undefined,
      },
    });
    close();
    if (onSaved) await onSaved();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !backdrop.classList.contains('hidden')) {
      close();
    }
  });

  return { open, close, isOpen: () => !backdrop.classList.contains('hidden') };
}
