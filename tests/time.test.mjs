import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeNextRecurringWake,
  computePresetWakeTime,
  formatRelativeCountdown,
  getDomainLabel,
  groupSnoozesByBucket,
  isSnoozableUrl,
} from '../src/shared/time.js';

const BASE_SETTINGS = {
  morningHour: 9,
  eveningHour: 19,
  weekendStartDay: 6, // Saturday
  weekStartDay: 1,    // Monday
  quickMinutes: 30,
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

test('computePresetWakeTime handles evening rollover when near or past eveningHour', () => {
  // 2:00 PM local -> evening is same day 7:00 PM
  const afternoon = new Date(2026, 5, 10, 14, 0, 0, 0).getTime();
  const wake1 = new Date(computePresetWakeTime('evening', afternoon, BASE_SETTINGS));
  assert.equal(wake1.getDate(), 10);
  assert.equal(wake1.getHours(), 19);

  // 6:50 PM local (within 15m of 7 PM) -> rolls to tomorrow 7:00 PM
  const tooLate = new Date(2026, 5, 10, 18, 50, 0, 0).getTime();
  const wake2 = new Date(computePresetWakeTime('evening', tooLate, BASE_SETTINGS));
  assert.equal(wake2.getDate(), 11);
  assert.equal(wake2.getHours(), 19);
});

test('computePresetWakeTime supports Friday-start MENA weekend and Sunday-start workweek', () => {
  // Wednesday Jun 10 2026 (getDay() === 3)
  const wed = new Date(2026, 5, 10, 12, 0, 0, 0).getTime();
  const menaSettings = { ...BASE_SETTINGS, weekendStartDay: 5, weekStartDay: 0 };

  const weekendWake = new Date(computePresetWakeTime('weekend', wed, menaSettings));
  assert.equal(weekendWake.getDay(), 5); // Friday
  assert.equal(weekendWake.getHours(), 10);

  const nextWeekWake = new Date(computePresetWakeTime('next_week', wed, menaSettings));
  assert.equal(nextWeekWake.getDay(), 0); // Sunday
  assert.equal(nextWeekWake.getHours(), 9);
});

test('computePresetWakeTime clamps month end cleanly', () => {
  const jan31 = new Date(2026, 0, 31, 10, 0, 0, 0).getTime();
  const nextMonth = new Date(computePresetWakeTime('next_month', jan31, BASE_SETTINGS));
  assert.equal(nextMonth.getMonth(), 1); // February
  assert.equal(nextMonth.getDate(), 28);
});

test('computeNextRecurringWake skips weekend for weekdays repeat', () => {
  // Friday Jun 12 2026 09:00 -> next workday for Mon-Fri should be Monday Jun 15 09:00
  const fri9am = new Date(2026, 5, 12, 9, 0, 0, 0).getTime();
  const item = {
    wakeAt: fri9am,
    repeat: 'weekdays',
    repeatConfig: { hour: 9, minute: 0, dayOfWeek: 5, workdays: [1, 2, 3, 4, 5] },
  };
  const next = new Date(computeNextRecurringWake(item, fri9am, BASE_SETTINGS));
  assert.equal(next.getDay(), 1); // Monday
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
