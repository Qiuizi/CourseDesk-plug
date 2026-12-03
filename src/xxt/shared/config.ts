import { DEFAULT_LOCATION, STORAGE_KEYS } from './constants';
import type { Config } from './types';

export const DEFAULT_CONFIG: Config = {
  killSwitch: false,
  autoSign: true,
  notifyHomework: true,
  pollMinutes: 2,
  relayUrl: 'http://127.0.0.1:8788',
  webhookUrl: '',
  ...DEFAULT_LOCATION,
};

export async function getConfig(): Promise<Config> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.config);
  return { ...DEFAULT_CONFIG, ...(stored[STORAGE_KEYS.config] || {}) };
}

export async function setConfig(patch: Partial<Config>): Promise<Config> {
  const cur = await getConfig();
  const next = { ...cur, ...patch };
  await chrome.storage.local.set({ [STORAGE_KEYS.config]: next });
  return next;
}
