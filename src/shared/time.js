import { DEFAULT_PRESET_CONFIG, DEFAULT_SETTINGS } from './constants.js';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function normalizeDaysArray(days, fallback = [1, 2, 3, 4, 5]) {
  if (!Array.isArray(days)) return [...fallback];
  const valid = [...new Set(days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
  return valid.length > 0 ? valid.sort((a, b) => a - b) : [...fallback];
}

function withSettings(settings) {
  if (typeof settings === 'string') {
    return { ...DEFAULT_SETTINGS, lang: settings };
  }
  const mergedPresets = {};
  for (const key of Object.keys(DEFAULT_PRESET_CONFIG)) {
    mergedPresets[key] = {
      ...DEFAULT_PRESET_CONFIG[key],
      ...(settings?.presetConfig?.[key] || {}),
    };
  }
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(settings || {}),
    presetConfig: mergedPresets,
  };
  if (!Array.isArray(settings?.workdays)) {
    merged.workdays = settings?.weekStartDay === 0 ? [0, 1, 2, 3, 4] : [...DEFAULT_SETTINGS.workdays];
  } else {
    merged.workdays = normalizeDaysArray(settings.workdays, DEFAULT_SETTINGS.workdays);
  }
  return merged;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function setWallClock(baseDate, hour, minute = 0) {
  const d = new Date(baseDate.getTime());
  d.setHours(hour, minute, 0, 0);
  return d;
}

export function getMergedPresetConfig(settings) {
  return withSettings(settings).presetConfig;
}

export function getWorkdays(settingsOrStart) {
  if (typeof settingsOrStart === 'number') {
    return settingsOrStart === 0 ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 5];
  }
  return withSettings(settingsOrStart).workdays;
}

export function getWeekStartDay(rawSettings = DEFAULT_SETTINGS) {
  const settings = withSettings(rawSettings);
  const explicit = settings.weekStartDay;
  if (explicit !== 'auto' && explicit !== undefined && explicit !== null && explicit !== '') {
    const num = Number(explicit);
    if (Number.isInteger(num) && num >= 0 && num <= 6) return num;
  }
  const workdays = settings.workdays;
  const firstAfterOff = workdays.find((d) => !workdays.includes((d + 6) % 7));
  return firstAfterOff ?? workdays[0] ?? 1;
}

export function getWeekendTargetDay(rawSettings = DEFAULT_SETTINGS, fromDow = null) {
  const settings = withSettings(rawSettings);
  const explicit = settings.weekendStartDay;
  if (explicit !== 'auto' && explicit !== undefined && explicit !== null && explicit !== '') {
    const num = Number(explicit);
    if (Number.isInteger(num) && num >= 0 && num <= 6) return num;
  }
  const workdays = settings.workdays;
  const offDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !workdays.includes(d));
  if (offDays.length === 0) return 6;
  const anchor = Number.isInteger(fromDow) ? fromDow : 0;
  // Prefer the first off-day starting right after a workday (start of a rest block), scanning forward from today
  const offStarts = offDays.filter((d) => workdays.includes((d + 6) % 7));
  const pool = offStarts.length > 0 ? offStarts : offDays;
  let best = pool[0];
  let bestDist = 99;
  for (const d of pool) {
    const dist = (d - anchor + 7) % 7;
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

export function formatShortDaysList(days, lang = 'en') {
  const clean = normalizeDaysArray(days, []);
  if (clean.length === 0) return '';
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  return clean.map((dow) => fmt.format(new Date(2026, 5, 7 + dow))).join(lang === 'ar' ? '، ' : ', ');
}

export function isSnoozableUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const normalized = url.trim().toLowerCase();
  if (
    normalized === 'about:blank' ||
    normalized.startsWith('chrome://newtab') ||
    normalized.startsWith('chrome://new-tab-page') ||
    normalized.startsWith('edge://newtab')
  ) {
    return false;
  }
  return (
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('file://') ||
    normalized.startsWith('chrome://') ||
    normalized.startsWith('view-source:')
  );
}

export function getDomainLabel(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'file:') return 'local-file';
    return parsed.hostname.replace(/^www\./i, '') || parsed.protocol.replace(':', '');
  } catch {
    return 'web';
  }
}

export function computePresetWakeTime(presetId, nowMs = Date.now(), rawSettings = DEFAULT_SETTINGS) {
  const settings = withSettings(rawSettings);
  const cfg = settings.presetConfig[presetId] || {};
  const now = new Date(nowMs);

  switch (presetId) {
    case 'quick': {
      const hasCustom = rawSettings?.presetConfig?.quick?.minutes != null;
      const mins = Math.max(
        1,
        Number(hasCustom ? cfg.minutes : rawSettings?.quickMinutes ?? cfg.minutes) || 30
      );
      return nowMs + mins * MINUTE_MS;
    }

    case 'two_hours': {
      const mins = Math.max(1, Number(cfg.minutes) || 120);
      return nowMs + mins * MINUTE_MS;
    }

    case 'evening': {
      const hasCustom = rawSettings?.presetConfig?.evening?.hour != null;
      const hour = Number(hasCustom ? cfg.hour : rawSettings?.eveningHour ?? cfg.hour ?? 19);
      const minute = Number(cfg.minute ?? 0);
      const candidate = setWallClock(now, hour, minute);
      if (candidate.getTime() <= nowMs + 15 * MINUTE_MS) {
        candidate.setDate(candidate.getDate() + 1);
      }
      return candidate.getTime();
    }

    case 'tomorrow': {
      const hasCustom = rawSettings?.presetConfig?.tomorrow?.hour != null;
      const hour = Number(hasCustom ? cfg.hour : rawSettings?.morningHour ?? cfg.hour ?? 9);
      const minute = Number(cfg.minute ?? 0);
      const candidate = setWallClock(now, hour, minute);
      if (candidate.getTime() <= nowMs + 45 * MINUTE_MS) {
        candidate.setDate(candidate.getDate() + 1);
      }
      return candidate.getTime();
    }

    case 'weekend': {
      const targetDay = getWeekendTargetDay(settings, now.getDay());
      const hour = Number(cfg.hour ?? 10);
      const minute = Number(cfg.minute ?? 0);
      const candidate = setWallClock(now, hour, minute);
      let delta = (targetDay - now.getDay() + 7) % 7;
      if (delta === 0 && candidate.getTime() <= nowMs + 15 * MINUTE_MS) {
        delta = 7;
      }
      candidate.setDate(candidate.getDate() + delta);
      return candidate.getTime();
    }

    case 'next_week': {
      const targetDay = getWeekStartDay(settings);
      const hasCustom = rawSettings?.presetConfig?.next_week?.hour != null;
      const hour = Number(hasCustom ? cfg.hour : rawSettings?.morningHour ?? cfg.hour ?? 9);
      const minute = Number(cfg.minute ?? 0);
      const candidate = setWallClock(now, hour, minute);
      let delta = (targetDay - now.getDay() + 7) % 7;
      if (delta === 0) delta = 7;
      candidate.setDate(candidate.getDate() + delta);
      return candidate.getTime();
    }

    case 'next_month': {
      const originalDay = now.getDate();
      const hasCustom = rawSettings?.presetConfig?.next_month?.hour != null;
      const hour = Number(hasCustom ? cfg.hour : rawSettings?.morningHour ?? cfg.hour ?? 9);
      const minute = Number(cfg.minute ?? 0);
      const candidate = new Date(now.getFullYear(), now.getMonth() + 1, 1, hour, minute, 0, 0);
      const daysInTargetMonth = new Date(candidate.getFullYear(), candidate.getMonth() + 1, 0).getDate();
      candidate.setDate(Math.min(originalDay, daysInTargetMonth));
      return candidate.getTime();
    }

    default:
      return nowMs + 30 * MINUTE_MS;
  }
}

export function computeNextRecurringWake(item, fromMs = Date.now(), rawSettings = DEFAULT_SETTINGS) {
  const settings = withSettings(rawSettings);
  const repeat = item?.repeat || 'none';
  if (repeat === 'none') return null;

  const baseDate = new Date(fromMs);
  const prevDate = item?.wakeAt ? new Date(item.wakeAt) : baseDate;
  const hour = item?.repeatConfig?.hour ?? prevDate.getHours();
  const minute = item?.repeatConfig?.minute ?? prevDate.getMinutes();
  const targetDow = item?.repeatConfig?.dayOfWeek ?? prevDate.getDay();
  const workdays = Array.isArray(rawSettings?.workdays)
    ? settings.workdays
    : item?.repeatConfig?.workdays?.length
      ? item.repeatConfig.workdays
      : settings.workdays;
  const customDays = normalizeDaysArray(item?.repeatConfig?.customDays, workdays);

  for (let offset = 0; offset <= 14; offset += 1) {
    const candidate = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate() + offset,
      hour,
      minute,
      0,
      0
    );
    if (candidate.getTime() <= fromMs + 30_000) continue;

    const dow = candidate.getDay();
    if (repeat === 'daily') return candidate.getTime();
    if (repeat === 'weekdays' && workdays.includes(dow)) return candidate.getTime();
    if (repeat === 'custom' && customDays.includes(dow)) return candidate.getTime();
    if (repeat === 'weekly' && dow === targetDow) return candidate.getTime();
  }

  return fromMs + 7 * DAY_MS;
}

export function formatClockTime(ms, rawSettings = DEFAULT_SETTINGS, { compactZeroMinutes = false } = {}) {
  const settings = withSettings(rawSettings);
  const d = new Date(ms);
  const h = d.getHours();
  const m = d.getMinutes();

  if (settings.timeFormat === '24h') {
    return `${pad2(h)}:${pad2(m)}`;
  }

  const isPm = h >= 12;
  const h12 = h % 12 || 12;
  const suffix = settings.lang === 'ar' ? (isPm ? 'م' : 'ص') : (isPm ? 'PM' : 'AM');
  if (compactZeroMinutes && m === 0) {
    return `${h12} ${suffix}`;
  }
  return `${h12}:${pad2(m)} ${suffix}`;
}

export function formatDateOnly(ms, rawSettings = DEFAULT_SETTINGS, { includeYear = true } = {}) {
  const settings = withSettings(rawSettings);
  const d = new Date(ms);
  const dd = pad2(d.getDate());
  const mm = pad2(d.getMonth() + 1);
  const yyyy = String(d.getFullYear());

  switch (settings.dateFormat) {
    case 'mm/dd/yyyy':
      return includeYear ? `${mm}/${dd}/${yyyy}` : `${mm}/${dd}`;
    case 'yyyy-mm-dd':
      return includeYear ? `${yyyy}-${mm}-${dd}` : `${mm}-${dd}`;
    case 'text': {
      const locale = settings.lang === 'ar' ? 'ar-EG' : 'en-GB';
      return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        ...(includeYear ? { year: 'numeric' } : {}),
      }).format(d);
    }
    case 'dd/mm/yyyy':
    default:
      return includeYear ? `${dd}/${mm}/${yyyy}` : `${dd}/${mm}`;
  }
}

export function formatDurationLabel(minutes, lang = 'en') {
  const mins = Math.max(1, Number(minutes) || 30);
  if (mins < 60) {
    return lang === 'ar' ? `${mins} د` : `${mins}m`;
  }
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (rem === 0) return lang === 'ar' ? `${hrs} س` : `${hrs}h`;
  return lang === 'ar' ? `${hrs} س ${rem} د` : `${hrs}h ${rem}m`;
}

export function getPresetSublabel(presetId, wakeAt, nowMs = Date.now(), rawSettings = DEFAULT_SETTINGS) {
  const settings = withSettings(rawSettings);
  const target = new Date(wakeAt);
  const now = new Date(nowMs);
  const timeStr = formatClockTime(wakeAt, settings, {
    compactZeroMinutes: presetId !== 'quick' && presetId !== 'two_hours',
  });

  if (presetId === 'quick' || presetId === 'two_hours') {
    const mins = settings.presetConfig?.[presetId]?.minutes || (presetId === 'quick' ? settings.quickMinutes : 120);
    return `${formatDurationLabel(mins, settings.lang)} · ${timeStr}`;
  }

  const sameDay = isSameLocalDay(target, now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const isTomorrow = isSameLocalDay(target, tomorrow);

  if (sameDay) {
    return `${settings.lang === 'ar' ? 'اليوم' : 'Today'} · ${timeStr}`;
  }
  if (isTomorrow) {
    return `${settings.lang === 'ar' ? 'غداً' : 'Tomorrow'} · ${timeStr}`;
  }

  const locale = settings.lang === 'ar' ? 'ar-EG' : 'en-US';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(target);
  const datePart = formatDateOnly(wakeAt, settings, { includeYear: false });
  return `${weekday}, ${datePart} · ${timeStr}`;
}

export function isSameLocalDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatExactDateTime(ms, rawSettings = DEFAULT_SETTINGS) {
  const settings = withSettings(rawSettings);
  const locale = settings.lang === 'ar' ? 'ar-EG' : 'en-US';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(ms));
  const datePart = formatDateOnly(ms, settings, { includeYear: true });
  const timePart = formatClockTime(ms, settings, { compactZeroMinutes: false });
  return `${weekday}, ${datePart} · ${timePart}`;
}

export function formatRelativeCountdown(wakeAt, nowMs = Date.now(), lang = 'en') {
  const diff = wakeAt - nowMs;
  const abs = Math.abs(diff);
  const mins = Math.round(abs / MINUTE_MS);

  if (diff <= 0) {
    if (mins < 1) return lang === 'ar' ? 'الآن' : 'Due now';
    if (mins < 60) return lang === 'ar' ? `متأخر ${mins} د` : `${mins}m overdue`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return lang === 'ar' ? `متأخر ${hrs} س` : `${hrs}h overdue`;
    const days = Math.floor(hrs / 24);
    return lang === 'ar' ? `متأخر ${days} ي` : `${days}d overdue`;
  }

  if (mins < 1) return lang === 'ar' ? 'أقل من دقيقة' : '< 1m';
  if (mins < 60) return lang === 'ar' ? `بعد ${mins} د` : `in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) {
    if (remMins === 0) return lang === 'ar' ? `بعد ${hrs} س` : `in ${hrs}h`;
    return lang === 'ar' ? `بعد ${hrs} س ${remMins} د` : `in ${hrs}h ${remMins}m`;
  }
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  if (days < 7) {
    if (remHrs === 0) return lang === 'ar' ? `بعد ${days} ي` : `in ${days}d`;
    return lang === 'ar' ? `بعد ${days} ي ${remHrs} س` : `in ${days}d ${remHrs}h`;
  }
  const weeks = Math.floor(days / 7);
  return lang === 'ar' ? `بعد ${weeks} أسبوع` : `in ${weeks}w`;
}

export function groupSnoozesByBucket(items, nowMs = Date.now()) {
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTomorrow = startOfToday + DAY_MS;
  const startOfDayAfter = startOfTomorrow + DAY_MS;
  const startOfNextWeek = startOfToday + 7 * DAY_MS;

  const buckets = {
    overdue: [],
    today: [],
    tomorrow: [],
    week: [],
    later: [],
  };

  const sorted = [...(items || [])].sort((a, b) => a.wakeAt - b.wakeAt);
  for (const item of sorted) {
    if (item.wakeAt <= nowMs) {
      buckets.overdue.push(item);
    } else if (item.wakeAt < startOfTomorrow) {
      buckets.today.push(item);
    } else if (item.wakeAt < startOfDayAfter) {
      buckets.tomorrow.push(item);
    } else if (item.wakeAt < startOfNextWeek) {
      buckets.week.push(item);
    } else {
      buckets.later.push(item);
    }
  }

  return buckets;
}

export function formatDateTimeLocalInput(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
