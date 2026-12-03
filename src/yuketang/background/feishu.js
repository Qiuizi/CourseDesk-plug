// Feishu "秘书团" push via a group custom-bot webhook.
//
// Setup (one-time, in the Feishu group 秘书团):
//   群设置 → 群机器人 → 添加机器人 → 自定义机器人 → 复制 webhook 地址
// Paste it into the extension options page (feishuWebhookUrl).
//
// Rate limit: max 10 pushes per 10 minutes so a broken endpoint cannot spam
// the group. Failures are recorded in the error log, never thrown.
import { getSettings } from '../shared/storage.js';
import { recordError } from './error-log.js';

let windowStart = 0;
let pushesInWindow = 0;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 10;

export function feishuConfigured(settings) {
  return !!(settings && settings.feishuPushEnabled && settings.feishuWebhookUrl);
}

export async function pushFeishu(title, text, { force = false } = {}) {
  const settings = await getSettings();
  if (!feishuConfigured(settings) && !force) return { ok: false, skipped: true };

  const now = Date.now();
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    pushesInWindow = 0;
  }
  if (pushesInWindow >= MAX_PER_WINDOW) return { ok: false, skipped: true, reason: 'rate-limited' };
  pushesInWindow++;

  try {
    const resp = await fetch(settings.feishuWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msg_type: 'text',
        content: { text: `【雨课堂助手】${title}\n${text}` },
      }),
    });
    const json = await resp.json().catch(() => null);
    const code = json ? json.code ?? json.StatusCode ?? json.status_code : undefined;
    if (!resp.ok || (code !== undefined && code !== 0)) {
      await recordError('feishu', `webhook 返回异常 http=${resp.status}`, JSON.stringify(json));
      return { ok: false, status: resp.status, json };
    }
    return { ok: true };
  } catch (err) {
    await recordError('feishu', 'webhook 请求失败', String(err));
    return { ok: false, error: String(err) };
  }
}
