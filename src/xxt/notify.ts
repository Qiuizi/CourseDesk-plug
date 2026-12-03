// 通知：relay（本地中继 → lark-cli bot → 秘书团群）优先，webhook 兜底，都不通只落日志。
// 同类通知按 key 节流（默认 10 分钟），防止风暴。
import { LIMITS } from './shared/constants';
import { logError, logInfo, logWarn } from './shared/log';
import type { Config } from './shared/types';

const memoryThrottle = new Map<string, number>();

export async function notify(key: string, title: string, text: string, cfg: Config): Promise<void> {
  const now = Date.now();
  if (memoryThrottle.get(key) && now - (memoryThrottle.get(key) as number) < LIMITS.notifyThrottleMs) {
    return;
  }
  memoryThrottle.set(key, now);

  const full = `【学习通助手】${title}\n${text}`;

  // 通道 1：本地 relay
  try {
    const resp = await fetch(`${cfg.relayUrl.replace(/\/$/, '')}/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: `【学习通助手】${title}`, text }),
    });
    if (resp.ok) {
      await logInfo(`通知已推送(relay): ${title}`);
      return;
    }
    await logWarn(`relay 返回 ${resp.status}，尝试 webhook 兜底`);
  } catch {
    await logWarn('relay 不可达，尝试 webhook 兜底');
  }

  // 通道 2：飞书群自定义机器人 webhook
  if (cfg.webhookUrl) {
    try {
      const resp = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msg_type: 'text', content: { text: full } }),
      });
      if (resp.ok) {
        await logInfo(`通知已推送(webhook): ${title}`);
        return;
      }
      await logWarn(`webhook 返回 ${resp.status}`);
    } catch (err) {
      await logWarn('webhook 推送异常', { err: String(err) });
    }
  }

  await logError('通知推送失败（relay 与 webhook 均不可用）', { title, text: full });
}
