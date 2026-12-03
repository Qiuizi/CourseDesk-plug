import { LIMITS, STORAGE_KEYS } from './constants';
import type { LogEntry, LogLevel } from './types';

let buffer: LogEntry[] = [];

/** 内存环形缓冲 + storage 持久化（弹窗/导出用） */
export async function log(level: LogLevel, msg: string, data?: unknown): Promise<void> {
  const entry: LogEntry = { ts: Date.now(), level, msg, data: safe(data) };
  buffer.push(entry);
  if (buffer.length > LIMITS.logRingSize) buffer = buffer.slice(-LIMITS.logRingSize);
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.logs]: buffer });
  } catch {
    /* 存储写失败不能打断主流程 */
  }
}

export const logInfo = (msg: string, data?: unknown) => log('info', msg, data);
export const logWarn = (msg: string, data?: unknown) => log('warn', msg, data);
export const logError = (msg: string, data?: unknown) => log('error', msg, data);

export async function getLogs(): Promise<LogEntry[]> {
  if (buffer.length) return buffer;
  const stored = await chrome.storage.local.get(STORAGE_KEYS.logs);
  buffer = (stored[STORAGE_KEYS.logs] as LogEntry[]) || [];
  return buffer;
}

export function exportLogs(): string {
  return JSON.stringify({ exportedAt: new Date().toISOString(), logs: buffer }, null, 2);
}

function safe(data: unknown): unknown {
  if (data === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? String(v) : v)));
  } catch {
    return String(data);
  }
}
