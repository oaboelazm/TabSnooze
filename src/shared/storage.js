import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  MAX_HISTORY_ITEMS,
  STORAGE_KEYS,
} from './constants.js';

export function makeId(prefix = 'snz') {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}_${globalThis.crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function getAllState() {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.SNOOZES,
    STORAGE_KEYS.HISTORY,
    STORAGE_KEYS.SETTINGS,
    STORAGE_KEYS.STATS,
    STORAGE_KEYS.LAST_ACTION,
    STORAGE_KEYS.ACTIVE_TOASTS,
  ]);
  return {
    snoozes: Array.isArray(data[STORAGE_KEYS.SNOOZES]) ? data[STORAGE_KEYS.SNOOZES] : [],
    history: Array.isArray(data[STORAGE_KEYS.HISTORY]) ? data[STORAGE_KEYS.HISTORY] : [],
    settings: { ...DEFAULT_SETTINGS, ...(data[STORAGE_KEYS.SETTINGS] || {}) },
    stats: { ...DEFAULT_STATS, ...(data[STORAGE_KEYS.STATS] || {}) },
    lastAction: data[STORAGE_KEYS.LAST_ACTION] || null,
    activeToasts: Array.isArray(data[STORAGE_KEYS.ACTIVE_TOASTS])
      ? data[STORAGE_KEYS.ACTIVE_TOASTS]
      : [],
  };
}

export async function saveSnoozes(snoozes) {
  await chrome.storage.local.set({ [STORAGE_KEYS.SNOOZES]: snoozes });
}

export async function saveHistory(history) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.HISTORY]: history.slice(0, MAX_HISTORY_ITEMS),
  });
}

export async function saveSettings(partial) {
  const { settings } = await getAllState();
  const next = { ...settings, ...partial };
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: next });
  return next;
}

export async function saveStats(stats) {
  await chrome.storage.local.set({ [STORAGE_KEYS.STATS]: stats });
}

export async function saveLastAction(action) {
  await chrome.storage.local.set({ [STORAGE_KEYS.LAST_ACTION]: action });
}

export async function saveActiveToasts(activeToasts) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.ACTIVE_TOASTS]: (activeToasts || []).slice(0, 12),
  });
}
