export const STORAGE_KEYS = {
  SNOOZES: 'snoozes',
  HISTORY: 'history',
  SETTINGS: 'settings',
  STATS: 'stats',
  LAST_ACTION: 'lastAction',
  ACTIVE_TOASTS: 'activeToasts',
};

export const ALARM_NAMES = {
  NEXT_WAKE: 'tabsnooze_next_wake',
  PERIODIC_SWEEP: 'tabsnooze_periodic_sweep',
};

export const TAB_GROUP_COLORS = {
  grey: '#94a3b8',
  blue: '#3b82f6',
  red: '#ef4444',
  yellow: '#f59e0b',
  green: '#10b981',
  pink: '#ec4899',
  purple: '#8b5cf6',
  cyan: '#06b6d4',
  orange: '#f97316',
};

export const CHROME_GROUP_COLOR_LIST = Object.keys(TAB_GROUP_COLORS);

export const ACCENT_PALETTES = {
  indigo: { primary: '#6366f1', secondary: '#8b5cf6', soft: 'rgba(99, 102, 241, 0.14)', glow: 'rgba(99, 102, 241, 0.35)' },
  blue: { primary: '#3b82f6', secondary: '#06b6d4', soft: 'rgba(59, 130, 246, 0.14)', glow: 'rgba(59, 130, 246, 0.35)' },
  emerald: { primary: '#10b981', secondary: '#14b8a6', soft: 'rgba(16, 185, 129, 0.14)', glow: 'rgba(16, 185, 129, 0.35)' },
  rose: { primary: '#f43f5e', secondary: '#ec4899', soft: 'rgba(244, 63, 94, 0.14)', glow: 'rgba(244, 63, 94, 0.35)' },
  amber: { primary: '#f59e0b', secondary: '#f97316', soft: 'rgba(245, 158, 11, 0.14)', glow: 'rgba(245, 158, 11, 0.35)' },
};

export const DEFAULT_PRESET_CONFIG = {
  quick: { enabled: true, label: '', minutes: 30 },
  two_hours: { enabled: true, label: '', minutes: 120 },
  evening: { enabled: true, label: '', hour: 19, minute: 0 },
  tomorrow: { enabled: true, label: '', hour: 9, minute: 0 },
  weekend: { enabled: true, label: '', hour: 10, minute: 0 },
  next_week: { enabled: true, label: '', hour: 9, minute: 0 },
  next_month: { enabled: true, label: '', hour: 9, minute: 0 },
};

export const DEFAULT_SETTINGS = {
  morningHour: 9,
  eveningHour: 19,
  weekendStartDay: 6, // 'auto' or 0..6 (Sunday..Saturday)
  weekStartDay: 1,    // 'auto' or 0..6 (Sunday..Saturday)
  workdays: [1, 2, 3, 4, 5], // Multi-select 0=Sun .. 6=Sat
  bundleGroupMode: 'tabgroups', // 'tabgroups' | 'always' | 'off'
  quickMinutes: 30,
  presetConfig: DEFAULT_PRESET_CONFIG,
  dateFormat: 'dd/mm/yyyy', // 'dd/mm/yyyy' | 'mm/dd/yyyy' | 'yyyy-mm-dd' | 'text'
  timeFormat: '12h',        // '12h' | '24h'
  titleClickAction: 'preview', // 'preview' | 'expand' | 'complete'
  wakeBehavior: 'auto-open',   // 'auto-open' | 'notify-only'
  wakeToast: true,
  wakeToastMode: 'persistent', // 'persistent' | 'autohide' | 'off'
  toastDurationSec: 10,
  toastPosition: 'top-right',  // 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
  showNoteInToast: true,
  wakeSound: true,
  osNotification: 'fallback',  // 'fallback' | 'always' | 'off'
  overdueBehavior: 'auto-open', // 'auto-open' | 'digest'
  keepTabOpen: false,
  skipIfAlreadyOpen: true,
  showBadge: true,
  accentColor: 'indigo',
  theme: 'system', // 'dark' | 'light' | 'system'
  lang: 'en',    // 'en' | 'ar'
};

export const DEFAULT_STATS = {
  totalSnoozed: 0,
  totalWoken: 0,
};

export const MAX_HISTORY_ITEMS = 120;
export const OVERDUE_DIGEST_THRESHOLD = 4;
export const ESTIMATED_MB_PER_TAB = 95;
