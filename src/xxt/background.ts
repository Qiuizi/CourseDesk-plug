// Service Worker 入口： alarms 轮询编排 + 熔断恢复 + popup 消息路由。
import { getConfig } from './shared/config';
import { runRound } from './core/monitor';
import { notify } from './notify';
import { getLogs, logError, logInfo, logWarn } from './shared/log';
import { LIMITS, STORAGE_KEYS } from './shared/constants';
import type { Config } from './shared/types';

const ALARM = 'xxt-monitor';
const ALARM_RESUME = 'xxt-monitor-resume';

async function setupAlarm(): Promise<void> {
  const cfg = await getConfig();
  const period = Math.max(1, Math.min(60, Math.round(cfg.pollMinutes) || 1));
  await chrome.alarms.create(ALARM, { periodInMinutes: period });
  await logInfo(`轮询已配置：每 ${period} 分钟`);
}

async function breakerFails(): Promise<number> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.breaker);
  return (stored[STORAGE_KEYS.breaker] as number) || 0;
}

async function lastRoundFinishedAt(): Promise<number> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.lastRound);
  const r = stored[STORAGE_KEYS.lastRound] as { finishedAt?: number } | undefined;
  return r?.finishedAt || 0;
}

async function tick(): Promise<void> {
  const cfg = await getConfig();
  if (cfg.killSwitch) {
    await logInfo('kill switch 开启，跳过本轮');
    return;
  }
  const fails = await breakerFails();
  const lastAt = await lastRoundFinishedAt();
  if (fails >= LIMITS.breakerThreshold && Date.now() - lastAt < LIMITS.breakerCooldownMin * 60000) {
    await logWarn(`熔断冷却中（剩余 ${Math.ceil((LIMITS.breakerCooldownMin * 60000 - (Date.now() - lastAt)) / 60000)} 分钟），跳过本轮`);
    return;
  }
  if (fails >= LIMITS.breakerThreshold) {
    await logInfo('熔断冷却到期，恢复试跑');
    await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: 0 });
  }

  const result = await runRound(cfg);
  if (result.breakerTripped) {
    await logWarn('本轮触发熔断，暂停轮询并安排恢复');
    await chrome.alarms.create(ALARM_RESUME, { delayInMinutes: LIMITS.breakerCooldownMin });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void (async () => {
    await setupAlarm();
    await logInfo('学习通助手已安装/更新，监控启动');
  })();
});

chrome.runtime.onStartup.addListener(() => {
  void setupAlarm();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  void (async () => {
    if (alarm.name === ALARM) {
      await tick();
    } else if (alarm.name === ALARM_RESUME) {
      await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: 0 });
      await logInfo('熔断恢复，重新开始轮询');
      await setupAlarm();
    }
  })();
});

// Only claim our own message types; leave the yuketang app's messages for its
// listener (return false) so merging both service workers doesn't leak ports.
const XXT_MSG_TYPES = new Set(['getStatus', 'runNow', 'setKillSwitch', 'testNotify', 'exportLogs']);

chrome.runtime.onMessage.addListener((msg: Record<string, unknown>, _sender, sendResponse) => {
  if (!msg || !XXT_MSG_TYPES.has(msg.type as string)) return false;
  void (async () => {
    try {
      switch (msg.type) {
        case 'getStatus': {
          const [cfg, logs, breaker, lastRound] = await Promise.all([
            getConfig(),
            getLogs(),
            breakerFails(),
            chrome.storage.local.get(STORAGE_KEYS.lastRound),
          ]);
          sendResponse({
            config: cfg,
            logs: (logs || []).slice(-30).reverse(),
            breaker,
            lastRound: lastRound[STORAGE_KEYS.lastRound] || null,
          });
          break;
        }
        case 'runNow': {
          const r = await tick();
          sendResponse({ ok: true });
          break;
        }
        case 'setKillSwitch': {
          const cfg = await getConfig();
          const next = !cfg.killSwitch;
          await chrome.storage.local.set({ [STORAGE_KEYS.config]: { ...cfg, killSwitch: next } });
          if (!next) await setupAlarm();
          await logInfo(next ? '监控已手动停止（kill switch）' : '监控已手动恢复');
          sendResponse({ ok: true, killSwitch: next });
          break;
        }
        case 'testNotify': {
          const cfg = await getConfig();
          await notify('manual-test', '联调测试', '学习通助手 → 秘书团，通道正常 ✅', cfg);
          sendResponse({ ok: true });
          break;
        }
        case 'exportLogs': {
          const { exportLogs } = await import('./shared/log');
          sendResponse({ ok: true, json: exportLogs() });
          break;
        }
        default:
          // merged build: leave yuketang messages for their own listener.
          break;
      }
    } catch (err) {
      await logError(`消息处理失败: ${String(err)}`);
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true; // async sendResponse
});
