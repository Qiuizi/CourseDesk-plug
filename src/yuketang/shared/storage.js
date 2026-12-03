// chrome.storage helpers. Settings sync across devices; session state does not.
import { DEFAULT_SETTINGS } from './constants.js';

export async function getSettings() {
  const stored = await chrome.storage.sync.get('settings');
  return { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
}

export async function saveSettings(patch) {
  const current = await getSettings();
  await chrome.storage.sync.set({ settings: { ...current, ...patch } });
}

export async function getSession(key) {
  const stored = await chrome.storage.session.get(key);
  return stored[key];
}

export async function setSession(obj) {
  await chrome.storage.session.set(obj);
}
