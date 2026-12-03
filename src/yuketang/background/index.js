// Service worker entry: message router, pollers, WS handling, error capture.
import { MSG } from '../shared/protocol.js';
import { WS_OPS } from '../shared/constants.js';
import { api } from './api-client.js';
import { pollOnLesson, startMonitorLoop } from './monitor.js';
import { notify, notifyAll, sendPageNotice, setBadge } from './notifier.js';
import { onDeadlineReached, pollHomework } from './homework-watcher.js';
import { cacheProblems, handleUnlock, resolveConfirm, solveProblem } from './answer-engine.js';
import { noteWsOp, resetBaseline, runHealthCheck, seenWsOps } from './health-check.js';
import { clearErrors, errorCount, listErrors, recordError } from './error-log.js';
import { pushFeishu } from './feishu.js';
import { pollRelayCommands, relayHealth } from './relay.js';
import { decideApproval, denyOrphanApprovals, listPending } from './risk.js';
import { getSession, getSettings, saveSettings, setSession } from '../shared/storage.js';

const HEALTH_ALARM = 'ykt-health';
const POLL_ALARM = 'ykt-poll';
const RELAY_ALARM = 'ykt-relay';

// ---------- scheduled work ----------

async function runPollers() {
  try {
    await pollOnLesson();
  } catch (err) {
    await recordError('monitor', '在课轮询异常', String(err));
  }
  try {
    await pollHomework();
  } catch (err) {
    await recordError('homework', '作业轮询异常', String(err));
  }
}

async function runHealth() {
  try {
    await runHealthCheck();
  } catch (err) {
    await recordError('drift', '健康检查异常', String(err));
  }
}

async function ensureAlarms() {
  const settings = await getSettings();
  await chrome.alarms.create(POLL_ALARM, {
    periodInMinutes: Math.max(0.5, Number(settings.monitorIntervalMin) || 0.5),
  });
  await chrome.alarms.create(HEALTH_ALARM, {
    periodInMinutes: Math.max(1, (Number(settings.driftCheckIntervalHours) || 6) * 60),
  });
  await chrome.alarms.create(RELAY_ALARM, { periodInMinutes: 0.5 });
}

chrome.runtime.onInstalled.addListener(async () => {
  await ensureAlarms();
  await denyOrphanApprovals();
  await runPollers();
  await runHealth();
});

// The service worker is evicted aggressively; re-arm alarms on every startup.
chrome.runtime.onStartup.addListener(() => {
  void denyOrphanApprovals();
  void ensureAlarms();
  void startMonitorLoop();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL_ALARM) runPollers();
  else if (alarm.name === HEALTH_ALARM) runHealth();
  else if (alarm.name === RELAY_ALARM) pollRelayCommands();
});

// ---------- error capture (fault tolerance) ----------

self.addEventListener('unhandledrejection', (ev) => {
  void recordError('sw', '未处理的 Promise 拒绝', String((ev.reason && ev.reason.stack) || ev.reason));
});
self.addEventListener('error', (ev) => {
  void recordError('sw', `脚本错误：${ev.message}`, `${ev.filename}:${ev.lineno}`);
});

// ---------- status ----------

async function getStatus() {
  const settings = await getSettings();
  // BUGFIX: don't hit the network on every popup open (it 401-spammed the error
  // log and made the popup slow). Use the value cached by the pollers; only do a
  // single silent probe when we have never resolved login state yet.
  let loggedIn = await getSession('loggedIn');
  let courses = await getSession('lastCourses');
  if (loggedIn === undefined || loggedIn === null) {
    try {
      const r = await api.courseList({ silent: true });
      loggedIn = !!(r.json && r.json.code === 0);
      courses = loggedIn ? r.json.data : null;
      await setSession({ loggedIn, lastCourses: courses });
    } catch (_) {
      loggedIn = false;
    }
  }
  const problemCache = (await getSession('problemCache')) || {};
  return {
    loggedIn,
    courses,
    onLesson: (await getSession('onLesson')) || [],
    lastWsEvent: await getSession('lastWsEvent'),
    lastPresentation: await getSession('lastPresentation'),
    homeworkItems: (await getSession('homeworkItems')) || [],
    homeworkApiOk: (await getSession('homeworkApiOk')) ?? null,
    monitorEnabled: settings.monitorEnabled,
    autoAnswerEnabled: settings.autoAnswerEnabled,
    feishuConfigured: !!(settings.feishuPushEnabled && settings.feishuWebhookUrl),
    driftLast: await getSession('driftLast'),
    wsOpsSeen: Object.keys(await seenWsOps()),
    cachedProblems: Object.keys(problemCache).length,
    errorCount: await errorCount(),
    relay: await relayHealth(),
    pendingApprovals: listPending(),
    autonomyLevel: settings.autonomyLevel,
    voiceAlert: settings.voiceAlert,
  };
}

async function handleWsEvent(msg) {
  const data = msg.data;
  if (typeof data !== 'string') return; // binary frames ignored
  let json;
  try {
    json = JSON.parse(data);
  } catch (_) {
    return;
  }
  if (!json || !json.op) return;

  await setSession({ lastWsEvent: { op: json.op, at: Date.now() } });
  await noteWsOp(json.op); // unknown op => platform drift warning

  const settings = await getSettings();
  const problem = json.problem || {};
  switch (json.op) {
    case WS_OPS.UNLOCK_PROBLEM: {
      const limit = Number(problem.limit);
      if (settings.notifyOnProblem) {
        await notifyAll(
          '新题目解锁',
          limit > 0 ? `限时 ${limit} 秒，请注意作答` : '请注意作答',
          'info'
        );
      }
      void handleUnlock(problem); // P3 auto answer (no-op unless enabled)
      break;
    }
    case WS_OPS.EXTEND_TIME:
      if (settings.notifyOnProblem) {
        await notifyAll('题目延时', `答题时间延长 ${problem.extend || '?'} 秒`, 'info');
      }
      break;
    case WS_OPS.CALL_PAUSED:
      if (settings.notifyOnCall) {
        const who = `${json.name || ''} ${json.sid || ''}`.trim();
        await notifyAll('随机点名', who ? `选中：${who}` : '有同学被随机点名', 'warn');
      }
      break;
    case WS_OPS.LESSON_FINISHED:
      await notifyAll('下课', '本节课已结束', 'info');
      break;
    default:
      break; // other ops only recorded
  }
}

// ---------- message router ----------

// Only these message types belong to the yuketang app. Anything else (e.g. the
// xxt app's 'getStatus') is left for the other listener -> return false so we
// don't keep a dangling message port open ("message port closed" warnings).
const YKT_MSG_TYPES = new Set(Object.values(MSG));

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !YKT_MSG_TYPES.has(msg.type)) return false;
  (async () => {
    try {
      switch (msg.type) {
        case MSG.GET_STATUS:
          sendResponse(await getStatus());
          break;
        case MSG.GET_SETTINGS:
          sendResponse({ ok: true, settings: await getSettings() });
          break;
        case MSG.SET_MONITOR: {
          await saveSettings({ monitorEnabled: !!msg.enabled });
          if (msg.enabled) await runPollers();
          else {
            setBadge('');
            await setSession({ onLessonIds: [], onLesson: [] });
          }
          sendResponse({ ok: true });
          break;
        }
        case MSG.TEST_NOTIFY: {
          const s = await getSettings();
          notify('测试通知', '这是桌面通知');
          await sendPageNotice('页面弹窗测试', '这是雨课堂页面内的提醒弹窗', 'info', s.voiceAlert);
          if (s.feishuPushEnabled && s.feishuWebhookUrl) await pushFeishu('测试推送', '秘书团通道正常', { force: true });
          sendResponse({ ok: true });
          break;
        }
        case MSG.TEST_FEISHU: {
          const r = await pushFeishu('测试推送', '雨课堂助手 → 秘书团，通道正常。', { force: true });
          if (!r.ok && !r.skipped) await recordError('feishu', '测试推送失败', JSON.stringify(r));
          sendResponse(r);
          break;
        }
        case MSG.TEST_RELAY: {
          sendResponse(await relayHealth());
          break;
        }
        case MSG.GET_ERRORS:
          sendResponse({ ok: true, errors: await listErrors() });
          break;
        case MSG.CLEAR_ERRORS:
          await clearErrors();
          sendResponse({ ok: true });
          break;
        case MSG.RUN_HEALTH:
          sendResponse({ ok: true, diffs: await runHealthCheck() });
          break;
        case MSG.RESET_BASELINE:
          await resetBaseline();
          sendResponse({ ok: true });
          break;
        case MSG.LIST_APPROVALS:
          sendResponse({ ok: true, approvals: listPending() });
          break;
        case MSG.APPROVAL_DECISION:
          sendResponse({ ok: decideApproval(msg.id, !!msg.approved, msg.answers) });
          break;
        case MSG.PAGE_TIMER_FIRED: {
          const payload = msg.payload || {};
          if (payload.kind === 'solve') await solveProblem(payload.problemId, { secondsLeft: payload.secondsLeft });
          else await onDeadlineReached(payload);
          sendResponse({ ok: true });
          break;
        }
        case MSG.CONFIRM_RESULT:
          sendResponse({ ok: resolveConfirm(msg.requestId, msg.action, msg.answers) });
          break;
        case MSG.IDENTITY:
          await setSession({
            yktIdentity: {
              userId: msg.userId || (await getSession('yktIdentity'))?.userId || null,
              classroomId: msg.classroomId || null,
              at: Date.now(),
            },
          });
          sendResponse({ ok: true });
          break;
        case MSG.AUTH_TOKEN:
          if (msg.token) await setSession({ bearerToken: msg.token });
          sendResponse({ ok: true });
          break;
        case MSG.PAGE_READY:
        case MSG.CONTENT_LOADED:
          await setSession({ hookReady: true, lastPageUrl: msg.url });
          sendResponse({ ok: true });
          break;
        case MSG.PAGE_ERROR:
          await recordError('page', msg.message || '页面脚本异常', msg.detail || '');
          sendResponse({ ok: true });
          break;
        case MSG.WS_EVENT:
          await handleWsEvent(msg);
          sendResponse({ ok: true });
          break;
        case MSG.WS_SEND_LOG:
          await setSession({ lastWsSend: { data: String(msg.data).slice(0, 500), at: Date.now() } });
          sendResponse({ ok: true });
          break;
        case MSG.PRESENTATION_DATA: {
          const count = await cacheProblems(msg.json);
          await setSession({
            lastPresentation: { url: msg.url, at: Date.now(), problemCount: count },
          });
          sendResponse({ ok: true, problemCount: count });
          break;
        }
        default:
          // merged build: leave other apps' messages (e.g. xxt 'getStatus') for
          // their own listener instead of replying "unknown" and pre-empting them.
          break;
      }
    } catch (err) {
      await recordError('router', `处理 ${msg && msg.type} 失败`, String((err && err.stack) || err));
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true; // async response
});
