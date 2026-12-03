// Notification channels: desktop notification, in-page notice, precise page
// timers, and Feishu "秘书团" push.
import { getSettings } from '../shared/storage.js';
import { pushFeishu } from './feishu.js';

export function notify(title, message) {
  try {
    chrome.notifications.create(`ykt-${Date.now()}`, {
      type: 'basic',
      // FIX: 'basic' notifications REQUIRE iconUrl, otherwise create() throws and
      // the desktop reminder is silently dropped. This was a real cause of
      // "reminders not showing up".
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title,
      message,
      priority: 2,
    });
  } catch (_) {
    /* notifications permission missing */
  }
}

export function setBadge(text) {
  chrome.action.setBadgeText({ text: text || '' });
  chrome.action.setBadgeBackgroundColor({ color: '#4F46E5' });
}

async function yuketangTabs() {
  try {
    return await chrome.tabs.query({ url: '*://*.yuketang.cn/*' });
  } catch (_) {
    return [];
  }
}

// Show a toast inside the yuketang page (browser popup-style reminder).
export async function sendPageNotice(title, message, level = 'info', voice = false) {
  const tabs = await yuketangTabs();
  for (const tab of tabs) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'NOTIFY_PAGE', title, message, level, voice });
    } catch (_) {
      /* tab has no content script (e.g. loaded before extension) */
    }
  }
  return tabs.length;
}

// Deliver an arbitrary message to the first available yuketang tab.
// Returns false when no tab could receive it (caller should degrade gracefully).
export async function sendToPage(message) {
  const tabs = await yuketangTabs();
  for (const tab of tabs) {
    try {
      await chrome.tabs.sendMessage(tab.id, message);
      return true;
    } catch (_) {
      /* try the next tab */
    }
  }
  return false;
}

// Ask a page to fire a message at an exact timestamp. MV3 alarms only tick every
// ~30s, which is too coarse for a T-20s submission window, so precise timing is
// delegated to a page-side setTimeout (requires a yuketang tab to be open).
export async function scheduleOnPage(fireAt, payload) {
  return sendToPage({ type: 'SCHEDULE_AT', fireAt, payload });
}

// One call, all channels: desktop + page toast (+ TTS) + Feishu.
export async function notifyAll(title, message, level = 'info') {
  notify(title, message);
  const settings = await getSettings();
  await sendPageNotice(title, message, level, settings.voiceAlert);
  if (settings.feishuPushEnabled && settings.feishuWebhookUrl) await pushFeishu(title, message);
  // Local relay (two-way channel) gets the same text; dynamic import avoids a
  // static cycle (relay -> answer-engine -> notifier).
  if (settings.relayEnabled) {
    try {
      const relay = await import('./relay.js');
      await relay.pushToSecretary(`【${title}】${message}`);
    } catch (_) {
      /* relay module unavailable - ignore */
    }
  }
}
