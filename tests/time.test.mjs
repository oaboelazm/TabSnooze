import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeNextRecurringWake,
  computePresetWakeTime,
  formatClockTime,
  formatDateOnly,
  formatExactDateTime,
  formatRelativeCountdown,
  formatShortDaysList,
  getDomainLabel,
  getPresetSublabel,
  getWeekendTargetDay,
  getWeekStartDay,
  getWorkdays,
  groupSnoozesByBucket,
  isSnoozableUrl,
} from '../src/shared/time.js';

const BASE_SETTINGS = {
  morningHour: 9,
  eveningHour: 19,
  weekendStartDay: 6, // Saturday
  weekStartDay: 1,    // Monday
  quickMinutes: 30,
  dateFormat: 'dd/mm/yyyy',
  timeFormat: '12h',
  lang: 'en',
};

test('isSnoozableUrl filters blank/newtab and accepts http/https/file', () => {
  assert.equal(isSnoozableUrl('https://github.com/trending'), true);
  assert.equal(isSnoozableUrl('http://localhost:3000'), true);
  assert.equal(isSnoozableUrl('file:///C:/docs/spec.pdf'), true);
  assert.equal(isSnoozableUrl('chrome://newtab/'), false);
  assert.equal(isSnoozableUrl('about:blank'), false);
  assert.equal(isSnoozableUrl(''), false);
});

test('getDomainLabel cleans www and handles local files', () => {
  assert.equal(getDomainLabel('https://www.reddit.com/r/chrome'), 'reddit.com');
  assert.equal(getDomainLabel('file:///C:/test.pdf'), 'local-file');
});

test('formatDateOnly and formatClockTime obey user dateFormat and timeFormat preferences', () => {
  const sample = new Date(2026, 11, 31, 19, 5, 0, 0).getTime(); // Dec 31, 2026 19:05
  assert.equal(formatDateOnly(sample, { ...BASE_SETTINGS, dateFormat: 'dd/mm/yyyy' }), '31/12/2026');
  assert.equal(formatDateOnly(sample, { ...BASE_SETTINGS, dateFormat: 'mm/dd/yyyy' }), '12/31/2026');
  assert.equal(formatDateOnly(sample, { ...BASE_SETTINGS, dateFormat: 'yyyy-mm-dd' }), '2026-12-31');

  assert.equal(formatClockTime(sample, { ...BASE_SETTINGS, timeFormat: '12h' }), '7:05 PM');
  assert.equal(formatClockTime(sample, { ...BASE_SETTINGS, timeFormat: '24h' }), '19:05');

  const exact = formatExactDateTime(sample, {
    ...BASE_SETTINGS,
    dateFormat: 'dd/mm/yyyy',
    timeFormat: '24h',
  });
  assert.equal(exact.includes('31/12/2026'), true);
  assert.equal(exact.includes('19:05'), true);
});

test('getPresetSublabel formats weekend dates according to dateFormat and timeFormat', () => {
  const wed = new Date(2026, 11, 30, 12, 0, 0, 0).getTime(); // Wed Dec 30 2026
  const wakeAt = computePresetWakeTime('weekend', wed, BASE_SETTINGS); // Sat Jan 2 10:00
  const dmy = getPresetSublabel('weekend', wakeAt, wed, { ...BASE_SETTINGS, dateFormat: 'dd/mm/yyyy', timeFormat: '24h' });
  assert.equal(dmy.includes('02/01'), true);
  assert.equal(dmy.includes('10:00'), true);
});

test('computePresetWakeTime respects custom presetConfig durations and hours', () => {
  const noon = new Date(2026, 5, 10, 12, 0, 0, 0).getTime();
  const custom = {
    ...BASE_SETTINGS,
    presetConfig: {
      quick: { enabled: true, label: 'Coffee', minutes: 15 },
      two_hours: { enabled: true, label: 'Afternoon', minutes: 180 },
      evening: { enabled: true, label: 'Night', hour: 21, minute: 30 },
    },
  };
  assert.equal(computePresetWakeTime('quick', noon, custom), noon + 15 * 60_000);
  assert.equal(computePresetWakeTime('two_hours', noon, custom), noon + 180 * 60_000);
  const ev = new Date(computePresetWakeTime('evening', noon, custom));
  assert.equal(ev.getHours(), 21);
  assert.equal(ev.getMinutes(), 30);
});

test('computePresetWakeTime handles evening rollover when near or past eveningHour', () => {
  const afternoon = new Date(2026, 5, 10, 14, 0, 0, 0).getTime();
  const wake1 = new Date(computePresetWakeTime('evening', afternoon, BASE_SETTINGS));
  assert.equal(wake1.getDate(), 10);
  assert.equal(wake1.getHours(), 19);

  const tooLate = new Date(2026, 5, 10, 18, 50, 0, 0).getTime();
  const wake2 = new Date(computePresetWakeTime('evening', tooLate, BASE_SETTINGS));
  assert.equal(wake2.getDate(), 11);
  assert.equal(wake2.getHours(), 19);
});

test('computePresetWakeTime supports Friday-start MENA weekend and Sunday-start workweek', () => {
  const wed = new Date(2026, 5, 10, 12, 0, 0, 0).getTime();
  const menaSettings = { ...BASE_SETTINGS, weekendStartDay: 5, weekStartDay: 0 };

  const weekendWake = new Date(computePresetWakeTime('weekend', wed, menaSettings));
  assert.equal(weekendWake.getDay(), 5);
  assert.equal(weekendWake.getHours(), 10);

  const nextWeekWake = new Date(computePresetWakeTime('next_week', wed, menaSettings));
  assert.equal(nextWeekWake.getDay(), 0);
  assert.equal(nextWeekWake.getHours(), 9);
});

test('computePresetWakeTime clamps month end cleanly', () => {
  const jan31 = new Date(2026, 0, 31, 10, 0, 0, 0).getTime();
  const nextMonth = new Date(computePresetWakeTime('next_month', jan31, BASE_SETTINGS));
  assert.equal(nextMonth.getMonth(), 1);
  assert.equal(nextMonth.getDate(), 28);
});

test('computeNextRecurringWake skips weekend for weekdays repeat', () => {
  const fri9am = new Date(2026, 5, 12, 9, 0, 0, 0).getTime();
  const item = {
    wakeAt: fri9am,
    repeat: 'weekdays',
    repeatConfig: { hour: 9, minute: 0, dayOfWeek: 5, workdays: [1, 2, 3, 4, 5] },
  };
  const next = new Date(computeNextRecurringWake(item, fri9am, BASE_SETTINGS));
  assert.equal(next.getDay(), 1);
  assert.equal(next.getDate(), 15);
  assert.equal(next.getHours(), 9);
});

test('groupSnoozesByBucket separates overdue, today, tomorrow, week, and later', () => {
  const now = new Date(2026, 5, 10, 11, 0, 0, 0).getTime();
  const items = [
    { id: '1', wakeAt: now - 60_000 },
    { id: '2', wakeAt: new Date(2026, 5, 10, 18, 0, 0, 0).getTime() },
    { id: '3', wakeAt: new Date(2026, 5, 11, 9, 0, 0, 0).getTime() },
    { id: '4', wakeAt: new Date(2026, 5, 14, 9, 0, 0, 0).getTime() },
    { id: '5', wakeAt: new Date(2026, 5, 25, 9, 0, 0, 0).getTime() },
  ];
  const buckets = groupSnoozesByBucket(items, now);
  assert.deepEqual(buckets.overdue.map((x) => x.id), ['1']);
  assert.deepEqual(buckets.today.map((x) => x.id), ['2']);
  assert.deepEqual(buckets.tomorrow.map((x) => x.id), ['3']);
  assert.deepEqual(buckets.week.map((x) => x.id), ['4']);
  assert.deepEqual(buckets.later.map((x) => x.id), ['5']);
});

test('formatRelativeCountdown supports English and Arabic output', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeCountdown(now + 15 * 60_000, now, 'en'), 'in 15m');
  assert.equal(formatRelativeCountdown(now + 15 * 60_000, now, 'ar'), 'بعد 15 د');
  assert.equal(formatRelativeCountdown(now - 10 * 60_000, now, 'en'), '10m overdue');
});

test('custom multi-select workdays and auto weekend/week-start resolution work for 6-day and custom weeks', () => {
  // 6-day week (Sat-Thu active, Friday off)
  const sixDay = {
    ...BASE_SETTINGS,
    workdays: [0, 1, 2, 3, 4, 6],
    weekStartDay: 'auto',
    weekendStartDay: 'auto',
  };
  assert.deepEqual(getWorkdays(sixDay), [0, 1, 2, 3, 4, 6]);
  assert.equal(getWeekStartDay(sixDay), 6); // Saturday (first workday after Friday off)
  const wed = new Date(2026, 5, 10, 12, 0, 0, 0).getTime(); // Wed
  assert.equal(getWeekendTargetDay(sixDay, 3), 5); // Friday
  assert.equal(new Date(computePresetWakeTime('next_week', wed, sixDay)).getDay(), 6);
  assert.equal(new Date(computePresetWakeTime('weekend', wed, sixDay)).getDay(), 5);

  // Custom repeat days (e.g. Sunday & Wednesday only)
  const sunMorning = new Date(2026, 5, 14, 9, 0, 0, 0).getTime(); // Sun Jun 14
  const nextCustom = new Date(
    computeNextRecurringWake(
      {
        wakeAt: sunMorning,
        repeat: 'custom',
        repeatConfig: { hour: 9, minute: 0, customDays: [0, 3] },
      },
      sunMorning,
      BASE_SETTINGS
    )
  );
  assert.equal(nextCustom.getDay(), 3); // Wed Jun 17
  assert.equal(nextCustom.getDate(), 17);
  assert.equal(formatShortDaysList([0, 3], 'en').includes('Sun'), true);
});
