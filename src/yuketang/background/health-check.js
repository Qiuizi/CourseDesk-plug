// Platform drift detection ("动态抓包检查雨课堂的更新提醒").
//
// Strategy: periodically probe the endpoints we depend on and compare a
// structural signature (HTTP status / code / top-level keys / data keys) against
// a stored baseline. Any drift means the platform changed and the adapter layer
// probably needs an update - we notify instead of failing silently.
//
// Two signals:
//   1. endpoint shape drift (this file)
//   2. unknown WebSocket op (noteWsOp) - a new op means a protocol change
import { KNOWN_WS_OPS } from '../shared/constants.js';
import { api } from './api-client.js';
import { notifyAll } from './notifier.js';
import { recordError } from './error-log.js';
import { getSession, getSettings, setSession } from '../shared/storage.js';

const BASELINE_KEY = 'driftBaseline';

function signatureOf(json, status) {
  if (!json || typeof json !== 'object') return `http:${status}|non-json`;
  const keys = Object.keys(json).sort().join(',');
  let dataShape = 'none';
  if (Array.isArray(json.data)) dataShape = `array[${json.data.length}]`;
  else if (json.data && typeof json.data === 'object') dataShape = Object.keys(json.data).sort().join(',');
  return `http:${status}|code:${json.code}|keys:${keys}|data:${dataShape}`;
}

export async function runHealthCheck() {
  const settings = await getSettings();
  if (!settings.driftCheckEnabled) return null;

  const probes = {
    courseList: async () => (await api.courseList()).json,
    onLesson: async () => (await api.onLesson()).json,
    homeworkList: async () => (await api.homeworkList()).json,
  };

  const current = {};
  for (const [name, fn] of Object.entries(probes)) {
    try {
      const r = await fn();
      current[name] = signatureOf(r, 200);
    } catch (err) {
      current[name] = `error:${String(err).slice(0, 80)}`;
    }
  }

  const stored = await chrome.storage.local.get(BASELINE_KEY);
  if (!stored[BASELINE_KEY]) {
    await chrome.storage.local.set({ [BASELINE_KEY]: { sig: current, at: Date.now() } });
    await setSession({ driftLast: null });
    return null;
  }

  const baseline = stored[BASELINE_KEY];
  const diffs = Object.keys(current).filter((k) => baseline.sig[k] && baseline.sig[k] !== current[k]);
  if (diffs.length === 0) return null;

  // Rate limit: one notification per distinct diff per 24h.
  const last = (await getSession('driftLast')) || {};
  const fingerprint = diffs.join(',');
  if (last.fingerprint === fingerprint && Date.now() - (last.at || 0) < 24 * 3600 * 1000) return diffs;

  await setSession({ driftLast: { fingerprint, diffs, at: Date.now() } });
  await recordError(
    'drift',
    `接口结构变化：${diffs.join(', ')}`,
    JSON.stringify(
      {
        before: Object.fromEntries(diffs.map((d) => [d, baseline.sig[d]])),
        after: Object.fromEntries(diffs.map((d) => [d, current[d]])),
      },
      null,
      1
    )
  );
  await notifyAll('雨课堂接口疑似更新', `结构变化：${diffs.join(', ')}。适配层可能需要更新，详见错误日志。`, 'warn');
  return diffs;
}

export async function resetBaseline() {
  await chrome.storage.local.remove(BASELINE_KEY);
  await setSession({ driftLast: null });
}


// Returns true when the op is new AND unknown (i.e. possible protocol change).
export async function noteWsOp(op) {
  if (!op) return false;
  const seen = (await getSession('wsOpsSeen')) || {};
  if (seen[op]) return false;
  seen[op] = Date.now();
  await setSession({ wsOpsSeen: seen });
  const unknown = !KNOWN_WS_OPS.includes(op);
  if (unknown) {
    await recordError('drift', `发现未知的 WebSocket 事件：${op}`, '协议可能已更新，解析逻辑需补充');
    await notifyAll('发现新的课堂事件类型', `未识别的 WS op：${op}。可能雨课堂更新了协议。`, 'warn');
  }
  return unknown;
}

export async function seenWsOps() {
  return (await getSession('wsOpsSeen')) || {};
}
