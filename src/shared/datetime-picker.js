import { formatDateOnly, formatClockTime } from './time.js';

/**
 * Reusable locale-aware Date & Time picker supporting DD/MM/YYYY, MM/DD/YYYY,
 * YYYY-MM-DD, 12h/24h clocks, and an inline mini calendar popover.
 */
export function createDateTimePicker(container, { settings, t, initialMs }) {
  let state = {
    settings: { ...settings },
    date: new Date(initialMs || Date.now() + 3_600_000),
    calendarOpen: false,
    viewYear: new Date(initialMs || Date.now()).getFullYear(),
    viewMonth: new Date(initialMs || Date.now()).getMonth(),
  };

  container.classList.add('dtp-root');
  container.innerHTML = `
    <div class="dtp-top-row">
      <div class="dtp-date-segments" dir="ltr"></div>
      <div class="dtp-time-segments" dir="ltr"></div>
      <button type="button" class="icon-btn dtp-cal-toggle" title="${t('pickerCalendar')}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
      </button>
    </div>
    <div class="dtp-quick-row">
      <button type="button" class="dtp-chip" data-add-mins="15">${t('pickerPlus15m')}</button>
      <button type="button" class="dtp-chip" data-add-mins="60">${t('pickerPlus1h')}</button>
      <button type="button" class="dtp-chip" data-tomorrow="1">${t('pickerTomorrow')}</button>
      <span class="dtp-preview"></span>
    </div>
    <div class="dtp-calendar hidden">
      <div class="dtp-cal-head">
        <button type="button" class="icon-btn dtp-cal-prev">&lsaquo;</button>
        <span class="dtp-cal-title"></span>
        <button type="button" class="icon-btn dtp-cal-next">&rsaquo;</button>
      </div>
      <div class="dtp-cal-weekdays"></div>
      <div class="dtp-cal-grid"></div>
    </div>
  `;

  const dateSegsEl = container.querySelector('.dtp-date-segments');
  const timeSegsEl = container.querySelector('.dtp-time-segments');
  const calToggleBtn = container.querySelector('.dtp-cal-toggle');
  const previewEl = container.querySelector('.dtp-preview');
  const calEl = container.querySelector('.dtp-calendar');
  const calTitleEl = container.querySelector('.dtp-cal-title');
  const calWeekdaysEl = container.querySelector('.dtp-cal-weekdays');
  const calGridEl = container.querySelector('.dtp-cal-grid');

  const pad = (n) => String(n).padStart(2, '0');

  let dayInput, monthInput, yearInput, hourInput, minuteInput, ampmBtn;

  function buildDateInputs() {
    dateSegsEl.innerHTML = '';
    const fmt = state.settings.dateFormat || 'dd/mm/yyyy';
    const sep = fmt === 'yyyy-mm-dd' ? '-' : '/';
    const order =
      fmt === 'mm/dd/yyyy'
        ? ['month', 'day', 'year']
        : fmt === 'yyyy-mm-dd'
          ? ['year', 'month', 'day']
          : ['day', 'month', 'year'];

    dayInput = makeNumInput(t('pickerDay'), 1, 31, 2);
    monthInput = makeNumInput(t('pickerMonth'), 1, 12, 2);
    yearInput = makeNumInput(t('pickerYear'), 2024, 2099, 4);

    const map = { day: dayInput, month: monthInput, year: yearInput };
    order.forEach((key, idx) => {
      if (idx > 0) {
        const s = document.createElement('span');
        s.className = 'dtp-sep';
        s.textContent = sep;
        dateSegsEl.appendChild(s);
      }
      dateSegsEl.appendChild(map[key]);
    });
  }

  function buildTimeInputs() {
    timeSegsEl.innerHTML = '';
    const is24 = state.settings.timeFormat === '24h';
    hourInput = makeNumInput('HH', is24 ? 0 : 1, is24 ? 23 : 12, 2);
    minuteInput = makeNumInput('MM', 0, 59, 2);

    const colon = document.createElement('span');
    colon.className = 'dtp-sep';
    colon.textContent = ':';

    timeSegsEl.append(hourInput, colon, minuteInput);

    if (!is24) {
      ampmBtn = document.createElement('button');
      ampmBtn.type = 'button';
      ampmBtn.className = 'dtp-ampm-btn';
      ampmBtn.addEventListener('click', () => {
        const curH = state.date.getHours();
        state.date.setHours(curH >= 12 ? curH - 12 : curH + 12);
        syncViewFromDate();
      });
      timeSegsEl.appendChild(ampmBtn);
    } else {
      ampmBtn = null;
    }
  }

  function makeNumInput(title, min, max, digits) {
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.min = String(min);
    inp.max = String(max);
    inp.title = title;
    inp.className = `dtp-num ${digits === 4 ? 'w4' : 'w2'}`;
    inp.addEventListener('change', commitInputsToDate);
    inp.addEventListener('input', () => {
      if (inp.value.length >= digits) {
        commitInputsToDate({ keepRawText: true });
      }
    });
    return inp;
  }

  function commitInputsToDate({ keepRawText = false } = {}) {
    const y = Math.min(2099, Math.max(2024, Number(yearInput.value) || state.date.getFullYear()));
    const m = Math.min(12, Math.max(1, Number(monthInput.value) || state.date.getMonth() + 1));
    const maxDay = new Date(y, m, 0).getDate();
    const d = Math.min(maxDay, Math.max(1, Number(dayInput.value) || state.date.getDate()));

    let h = Number(hourInput.value);
    const min = Math.min(59, Math.max(0, Number(minuteInput.value) || 0));

    if (state.settings.timeFormat === '24h') {
      h = Math.min(23, Math.max(0, Number.isFinite(h) ? h : state.date.getHours()));
    } else {
      const h12 = Math.min(12, Math.max(1, Number.isFinite(h) && h > 0 ? h : 12));
      const isPm = ampmBtn?.dataset.period === 'PM';
      h = (h12 % 12) + (isPm ? 12 : 0);
    }

    state.date = new Date(y, m - 1, d, h, min, 0, 0);
    state.viewYear = y;
    state.viewMonth = m - 1;
    updatePreview();
    if (!keepRawText) syncViewFromDate();
    if (state.calendarOpen) renderCalendar();
  }

  function updatePreview() {
    previewEl.textContent = `${formatDateOnly(state.date.getTime(), state.settings)} · ${formatClockTime(state.date.getTime(), state.settings)}`;
  }

  function syncViewFromDate() {
    dayInput.value = pad(state.date.getDate());
    monthInput.value = pad(state.date.getMonth() + 1);
    yearInput.value = String(state.date.getFullYear());

    const h24 = state.date.getHours();
    if (state.settings.timeFormat === '24h') {
      hourInput.value = pad(h24);
    } else {
      hourInput.value = pad(h24 % 12 || 12);
      if (ampmBtn) {
        const isPm = h24 >= 12;
        ampmBtn.dataset.period = isPm ? 'PM' : 'AM';
        ampmBtn.textContent = state.settings.lang === 'ar' ? (isPm ? 'م' : 'ص') : (isPm ? 'PM' : 'AM');
      }
    }
    minuteInput.value = pad(state.date.getMinutes());
    updatePreview();
    if (state.calendarOpen) renderCalendar();
  }

  function renderCalendar() {
    const locale = state.settings.lang === 'ar' ? 'ar-EG' : 'en-US';
    const monthDate = new Date(state.viewYear, state.viewMonth, 1);
    calTitleEl.textContent = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(monthDate);

    const startDow = state.settings.weekStartDay === 0 ? 0 : 1; // Sun or Mon
    calWeekdaysEl.innerHTML = '';
    for (let i = 0; i < 7; i += 1) {
      const dow = (startDow + i) % 7;
      // 2026-06-07 is Sunday
      const ref = new Date(2026, 5, 7 + dow);
      const lbl = document.createElement('span');
      lbl.textContent = new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(ref);
      calWeekdaysEl.appendChild(lbl);
    }

    calGridEl.innerHTML = '';
    const firstDow = monthDate.getDay();
    const offset = (firstDow - startDow + 7) % 7;
    const daysInMonth = new Date(state.viewYear, state.viewMonth + 1, 0).getDate();
    const today = new Date();

    for (let i = 0; i < offset; i += 1) {
      calGridEl.appendChild(document.createElement('span'));
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dtp-cal-day';
      btn.textContent = String(d);

      const isSelected =
        state.date.getFullYear() === state.viewYear &&
        state.date.getMonth() === state.viewMonth &&
        state.date.getDate() === d;
      const isToday =
        today.getFullYear() === state.viewYear &&
        today.getMonth() === state.viewMonth &&
        today.getDate() === d;

      if (isSelected) btn.classList.add('selected');
      if (isToday) btn.classList.add('today');

      btn.addEventListener('click', () => {
        state.date.setFullYear(state.viewYear, state.viewMonth, d);
        syncViewFromDate();
      });
      calGridEl.appendChild(btn);
    }
  }

  calToggleBtn.addEventListener('click', () => {
    state.calendarOpen = !state.calendarOpen;
    calEl.classList.toggle('hidden', !state.calendarOpen);
    calToggleBtn.classList.toggle('active', state.calendarOpen);
    if (state.calendarOpen) renderCalendar();
  });

  container.querySelector('.dtp-cal-prev').addEventListener('click', () => {
    state.viewMonth -= 1;
    if (state.viewMonth < 0) {
      state.viewMonth = 11;
      state.viewYear -= 1;
    }
    renderCalendar();
  });

  container.querySelector('.dtp-cal-next').addEventListener('click', () => {
    state.viewMonth += 1;
    if (state.viewMonth > 11) {
      state.viewMonth = 0;
      state.viewYear += 1;
    }
    renderCalendar();
  });

  container.querySelectorAll('.dtp-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.dataset.addMins) {
        const mins = Number(chip.dataset.addMins);
        const base = Math.max(Date.now(), state.date.getTime());
        state.date = new Date(base + mins * 60_000);
      } else if (chip.dataset.tomorrow) {
        const next = new Date();
        next.setDate(next.getDate() + 1);
        next.setHours(state.settings.morningHour || 9, 0, 0, 0);
        state.date = next;
      }
      state.viewYear = state.date.getFullYear();
      state.viewMonth = state.date.getMonth();
      syncViewFromDate();
    });
  });

  buildDateInputs();
  buildTimeInputs();
  syncViewFromDate();

  return {
    setValue(ms, newSettings, newT) {
      if (newSettings) state.settings = { ...newSettings };
      if (newT) t = newT;
      state.date = new Date(ms || Date.now() + 3_600_000);
      state.viewYear = state.date.getFullYear();
      state.viewMonth = state.date.getMonth();
      buildDateInputs();
      buildTimeInputs();
      syncViewFromDate();
    },
    getValue() {
      commitInputsToDate();
      return state.date.getTime();
    },
    closeCalendar() {
      state.calendarOpen = false;
      calEl.classList.add('hidden');
      calToggleBtn.classList.remove('active');
    },
  };
}
