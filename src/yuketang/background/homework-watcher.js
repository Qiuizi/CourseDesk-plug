// Homework / exam watcher - remind-first policy.
//
// User requirement (2026-10-14):
//   1. on detection: REMIND only, never submit
//   2. submit either at T-20s before the deadline, or after manual confirmation
//   3. exams are never auto-answered (SAFETY rule in shared/classify.js)
//
// The list endpoint is still UNVERIFIED (docs/活规格.md section 9). This module
// probes it on every poll and reports homeworkApiOk so the popup can tell us
// instead of silently doing nothing.
import { BASE_URL, ENDPOINTS, HEADERS_WEB } from '../shared/constants.js';
import { classifyHomeworkItem, ITEM_KINDS } from '../shared/classify.js';
import { evaluateHomeworkScope } from '../shared/schedule.js';
import { getSession, getSettings, setSession } from '../shared/storage.js';
import { notify, scheduleOnPage, sendPageNotice } from './notifier.js';

function extractItems(json) {
  if (!json) return [];
  const d = json.data ?? json;
  const list = d.list || d.homework || d.homeworks || d.items || d.exercises || (Array.isArray(d) ? d : []);
  return Array.isArray(list) ? list : [];
}

function pickDeadline(item) {
  const candidates = [item.deadline, item.ddl, item.end_time, item.endTime, item.close_time, item.due_at];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n > 1e12 ? n : n * 1000; // seconds -> ms
  }
  return 0;
}

function pickOpenTime(item) {
  const candidates = [item.open_time, item.openTime, item.start_time, item.startTime, item.available_from];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n > 1e12 ? n : n * 1000;
  }
  return 0;
}

const pickTitle = (item) => item.title || item.name || item.exercise_name || '未命名作业';
const pickId = (item) => String(item.leaf_id ?? item.id ?? item.exercise_id ?? pickTitle(item));

const KIND_LABEL = {
  [ITEM_KINDS.EXAM]: '考试',
  [ITEM_KINDS.QUIZ]: '小时级作业（按小测处理）',
  [ITEM_KINDS.HOMEWORK]: '课后作业',
};

function fmtLeft(ms) {
  if (!Number.isFinite(ms)) return '截止时间未知';
  if (ms <= 0) return '已截止';
  const min = Math.round(ms / 60000);
  if (min < 60) return `剩 ${min} 分钟`;
  if (min < 60 * 48) return `剩 ${(min / 60).toFixed(1)} 小时`;
  return `剩 ${(min / 1440).toFixed(1)} 天`;
}

export async function pollHomework() {
  const settings = await getSettings();
  const now = Date.now();

  // BUGFIX: the homework list endpoint is still unverified (docs/活规格.md §9).
  // Guard the whole poll so we never fetch BASE_URL+"undefined" and never write a
  // spurious "获取作业列表失败" error every cycle. Popup shows apiOk=false.
  if (!ENDPOINTS.homeworkList) {
    await setSession({ homeworkApiOk: false, homeworkItems: [] });
    return;
  }

  let items = [];
  let apiOk = false;
  try {
    const resp = await fetch(BASE_URL + ENDPOINTS.homeworkList, {
      headers: HEADERS_WEB,
      credentials: 'include',
    });
    if (resp.ok) {
      const json = await resp.json();
      items = extractItems(json);
      apiOk = true;
    }
  } catch (_) {
    /* endpoint unverified / offline: stay quiet, popup shows apiOk=false */
  }

  const prev = (await getSession('homeworkState')) || {};
  const seeded = await getSession('homeworkSeeded');
  const current = items.map((raw) => {
    const id = pickId(raw);
    const deadline = pickDeadline(raw);
    const openTs = pickOpenTime(raw);
    const cls = classifyHomeworkItem(raw, now);
    // User design 2026-10-14: only homework that overlaps class time is
    // auto-answered; everything else is notify-only.
    const scopeVerdict = evaluateHomeworkScope(
      { deadlineTs: deadline, openTs },
      settings.classSchedule,
      settings.homeworkAutoScope
    );
    return {
      id,
      title: pickTitle(raw),
      deadline,
      openTs,
      kind: cls.kind,
      reason: cls.reason,
      autoAnswerAllowed: cls.autoAnswerAllowed && scopeVerdict.inClass,
      inClass: scopeVerdict.inClass,
      scopeReason: scopeVerdict.reason,
      matchedClass: scopeVerdict.matchedClass || null,
      firstSeenAt: prev[id]?.firstSeenAt || now,
      reminded: !!prev[id]?.reminded,
      leadReminded: !!prev[id]?.leadReminded,
      submitScheduled: !!prev[id]?.submitScheduled,
    };
  });

  if (seeded) {
    for (const it of current) {
      // 1) first sight -> remind, never submit
      if (!it.reminded) {
        it.reminded = true;
        const label = KIND_LABEL[it.kind] || '作业';
        const left = it.deadline ? fmtLeft(it.deadline - now) : '';
        const plan = it.inClass
          ? `在上课时间内（${it.matchedClass || '匹配课程'}），到期按自动答题流程处理`
          : `${it.scopeReason}，只提醒不自动作答`;
        notify(`发现${label}`, `${it.title}${left ? `（${left}）` : ''}`);
        await sendPageNotice(
          `${label}：${it.title}`,
          `${left ? left + ' · ' : ''}${it.reason}。${plan}。检测到后不会立即提交，到截止前 ${settings.homeworkSubmitLeadSec} 秒或你确认后才提交。`,
          it.kind === ITEM_KINDS.EXAM ? 'warn' : 'info',
          settings.voiceAlert
        );
      }

      if (!it.deadline) continue;
      const remaining = it.deadline - now;

      // 2) lead reminder (default 60 min before deadline)
      if (!it.leadReminded && remaining <= settings.homeworkRemindLeadMin * 60000 && remaining > 0) {
        it.leadReminded = true;
        notify('作业临近截止', `${it.title}（${fmtLeft(remaining)}）`);
        await sendPageNotice(`临近截止：${it.title}`, fmtLeft(remaining), 'warn', settings.voiceAlert);
      }

      // 3) T-20s submission window (page-side precise timer, alarm poll as backup)
      // Only for items inside class time - out-of-class homework stays untouched.
      const leadMs = settings.homeworkSubmitLeadSec * 1000;
      if (
        settings.homeworkAutoSubmit &&
        it.inClass &&
        it.kind !== ITEM_KINDS.EXAM &&
        it.autoAnswerAllowed &&
        !it.submitScheduled &&
        remaining <= leadMs + 30000 &&
        remaining > -5000
      ) {
        it.submitScheduled = true;
        const scheduled = await scheduleOnPage(Math.max(now, it.deadline - leadMs), {
          kind: 'homework-deadline',
          id: it.id,
          title: it.title,
        });
        if (!scheduled) {
          // no yuketang tab open: fall back to an urgent heads-up
          notify('截止在即', `${it.title} 即将截止，请立即手动处理`);
        }
      }
    }
  } else if (apiOk) {
    // first successful poll: seed silently, no notification storm on SW restart
    await setSession({ homeworkSeeded: true });
  }

  const nextState = {};
  for (const it of current) {
    nextState[it.id] = {
      firstSeenAt: it.firstSeenAt,
      reminded: it.reminded,
      leadReminded: it.leadReminded,
      submitScheduled: it.submitScheduled,
    };
  }
  await setSession({ homeworkState: nextState, homeworkItems: current, homeworkApiOk: apiOk });
}

// Called by the page-side precise timer when the T-20s moment arrives.
// P3 will replace the notification with the actual DeepSeek answer + submit.
export async function onDeadlineReached(payload) {
  const settings = await getSettings();
  notify('截止前 ' + settings.homeworkSubmitLeadSec + ' 秒', `${payload.title}：现在提交或确认提交`);
  await sendPageNotice(
    `截止在即：${payload.title}`,
    `已到提交窗口（截止前 ${settings.homeworkSubmitLeadSec} 秒）。自动答题引擎上线后将自动提交；当前请手动确认。`,
    'warn',
    settings.voiceAlert
  );
}
