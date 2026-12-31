import { createDateTimePicker } from './datetime-picker.js';

export function createEditModalController({ getState, onSaved }) {
  let editingId = null;
  let picker = null;
  let currentT = null;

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
        </select>
      </label>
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
  const cancelBtn = backdrop.querySelector('#tsEditCancelBtn');
  const saveBtn = backdrop.querySelector('#tsEditSaveBtn');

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
