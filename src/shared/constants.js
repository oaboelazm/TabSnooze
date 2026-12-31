export const STORAGE_KEYS = {
  SNOOZES: 'snoozes',
  HISTORY: 'history',
  SETTINGS: 'settings',
  STATS: 'stats',
  LAST_ACTION: 'lastAction',
};

export const ALARM_NAMES = {
  NEXT_WAKE: 'tabsnooze_next_wake',
  PERIODIC_SWEEP: 'tabsnooze_periodic_sweep',
};

export const DEFAULT_SETTINGS = {
  morningHour: 9,
  eveningHour: 19,
  weekendStartDay: 6, // 6 = Saturday, 5 = Friday
  weekStartDay: 1,    // 1 = Monday, 0 = Sunday
  quickMinutes: 30,
  dateFormat: 'dd/mm/yyyy', // 'dd/mm/yyyy' | 'mm/dd/yyyy' | 'yyyy-mm-dd' | 'text'
  timeFormat: '12h',        // '12h' | '24h'
  wakeBehavior: 'auto-open',   // 'auto-open' | 'notify-only'
  wakeToast: true,             // Legacy compatibility flag
  wakeToastMode: 'persistent', // 'persistent' | 'autohide' | 'off'
  osNotification: 'fallback',  // 'fallback' | 'always' | 'off'
  overdueBehavior: 'auto-open', // 'auto-open' | 'digest'
  keepTabOpen: false,
  skipIfAlreadyOpen: true,
  showBadge: true,
  theme: 'dark', // 'dark' | 'light' | 'system'
  lang: 'en',    // 'en' | 'ar'
};

export const DEFAULT_STATS = {
  totalSnoozed: 0,
  totalWoken: 0,
};

export const MAX_HISTORY_ITEMS = 120;
export const OVERDUE_DIGEST_THRESHOLD = 4;
export const ESTIMATED_MB_PER_TAB = 95;
