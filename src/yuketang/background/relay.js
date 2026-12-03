// Two-way Feishu command channel.
//
// The extension can push to the group through the custom-bot webhook, but a
// webhook cannot receive. For commands ("状态 / 答案 123 / 确认 123") we talk to
// a small local relay (relay/relay.mjs) that polls the group and exposes a tiny
// HTTP API on 127.0.0.1. If the relay is not running, every function here fails
// softly - the webhook path keeps working.
import { PROBLEM_TYPES } from '../shared/constants.js';
import { formatSchedule } from '../shared/schedule.js';
import { api } from './api-client.js';
import { confirmPending, getProblem, produceAnswer } from './answer-engine.js';
import { runLessonStudy } from './study.js';
import { runHealthCheck } from './health-check.js';
import { decideApproval, listPending } from './risk.js';
import { listErrors, recordError } from './error-log.js';
import { getSession, getSettings, setSession } from '../shared/storage.js';

async function baseUrl() {
  const s = await getSettings();
  const raw = (s.relayUrl || 'http://127.0.0.1:8787').replace(/\/+$/, '');
  return raw;
}

export async function relayHealth() {
  const s = await getSettings();
  if (!s.relayEnabled) return { ok: false, disabled: true };
  try {
    const resp = await fetch(`${await baseUrl()}/health`, { signal: AbortSignal.timeout(2000) });
    const json = await resp.json().catch(() => null);
    return { ok: !!(json && json.ok), queued: json?.queued, lastError: json?.lastError };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

// Push a message into the group through the relay (bot identity, nicer than a
// webhook echo). Returns {ok:false, skipped:true} when the relay is unavailable.
export async function pushToSecretary(text) {
  const s = await getSettings();
  if (!s.relayEnabled) return { ok: false, skipped: true };
  try {
    const resp = await fetch(`${await baseUrl()}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: String(text).slice(0, 3500) }),
      signal: AbortSignal.timeout(4000),
    });
    const json = await resp.json().catch(() => null);
    return { ok: !!(json && json.ok) };
  } catch (err) {
    await recordError('relay', '推送失败（中继未运行？）', String(err));
    return { ok: false, error: String(err) };
  }
}

const HELP = `雨课堂 Agent 命令：
状态 / status — 当前状态摘要
作业 / hw — 作业与考试列表
答案 <题目id> — 立即解题并把答案发到群里（不提交）
确认 <题目id> — 提交上次的答案（受安全规则约束，考试永不自动提交）
待确认 — 列出待你确认的操作
批准 <id> / 拒绝 <id> — 确认或拒绝待办
检查 / health — 立即做接口健康检查
刷课 [课程名] — 上报视频学习进度（需先在设置里开启）
进度 — 查看最近一次上报
错误 / errors — 最近错误
帮助 / help — 本说明`;

async function statusText() {
  const s = await getSettings();
  const onLesson = (await getSession('onLesson')) || [];
  const hw = (await getSession('homeworkItems')) || [];
  const last = await getSession('lastWsEvent');
  const cache = (await getSession('problemCache')) || {};
  const errors = (await getSession('errorCount')) || 0;
  const pending = await getSession('pendingAnswer');
  return [
    '【雨课堂 Agent 状态】',
    `自动进课堂：${s.autoEnterClassroom ? '开' : '关'}　自动答题：${s.autoAnswerEnabled ? '开' : '关'}`,
    `正在上课：${onLesson.length ? onLesson.map((i) => i.courseName || i.lessonId).join('、') : '无'}`,
    `作业/考试：${hw.length ? hw.map((i) => `${i.title}(${i.kind})`).join('、') : '无'}`,
    `缓存题目：${Object.keys(cache).length} 道`,
    `待确认答案：${pending ? `${pending.problemId} → ${pending.answers.join(',')}` : '无'}`,
    `最近事件：${last ? last.op : '无'}`,
    `错误数：${errors}`,
  ].join('\n');
}

async function handleCommand(text) {
  const raw = String(text || '').trim();
  if (!raw) return;
  const [cmdRaw, ...rest] = raw.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const arg = rest[0];

  try {
    if (['状态', 'status', '你好', 'hi', '在吗'].includes(cmd)) {
      return pushToSecretary(await statusText());
    }
    if (['帮助', 'help', '?', '？'].includes(cmd)) {
      return pushToSecretary(HELP);
    }
    if (['作业', 'hw', 'homework'].includes(cmd)) {
      const hw = (await getSession('homeworkItems')) || [];
      const apiOk = await getSession('homeworkApiOk');
      const body = hw.length
        ? hw
            .map(
              (i) =>
                `· ${i.title}｜${i.kind}｜${i.inClass ? `上课时间内${i.matchedClass ? `(${i.matchedClass})` : ''}` : '不在上课时间内·只提醒'}｜${
                  i.deadline ? new Date(i.deadline).toLocaleString('zh-CN') : '截止未知'
                }`
            )
            .join('\n')
        : '（暂无作业记录）';
      return pushToSecretary(`【作业/考试】接口${apiOk ? '正常' : '未验证'}\n${body}`);
    }
    if (['刷课', 'study', '看视频'].includes(cmd)) {
      const s = await getSettings();
      if (!s.studyEnabled) return pushToSecretary('刷课未开启。请在插件设置页勾选「刷课（视频进度上报）」后再试。');
      const onLesson = (await getSession('onLesson')) || [];
      const targets = arg
        ? onLesson.filter((i) => String(i.courseName || '').includes(arg))
        : onLesson;
      if (!targets.length) return pushToSecretary(`没有找到正在上的课程${arg ? `（关键词：${arg}）` : ''}。刷课需要课在进行中。`);
      if (targets.length > 1 && !arg) {
        return pushToSecretary(
          `有多门课在上，请指定关键词：\n${targets.map((i) => `· ${i.courseName}`).join('\n')}`
        );
      }
      const lesson = targets[0];
      await pushToSecretary(`开始刷课：${lesson.courseName}（按${s.studyPace === 'fast' ? '加速' : '正常'}节奏）`);
      const active = await api.activePresentation(lesson.lessonId);
      const presentationId =
        active?.json?.data?.presentation || active?.json?.data?.presentationId || active?.json?.presentation;
      if (!presentationId) {
        return pushToSecretary('拿不到 presentationId（接口待验证），请在课堂页面手动播放一次再试');
      }
      const r = await runLessonStudy({ ...lesson, presentationId });
      return pushToSecretary(
        r.ok ? `刷课完成：${r.done || 0}/${r.videos || 0} 个视频已上报进度` : `刷课未完成：${r.reason || '未知原因'}`
      );
    }
    if (['进度', 'progress'].includes(cmd)) {
      const last = await getSession('studyLast');
      return pushToSecretary(
        last ? `最近上报：video ${last.videoId}（lesson ${last.lessonId}）` : '还没有上报过视频进度'
      );
    }
    if (['课表', 'schedule', 'timetable'].includes(cmd)) {
      const s = await getSettings();
      const rows = s.classSchedule || [];
      const body = rows.length ? formatSchedule(rows) : '（未配置课表，作业的"上课时间内"判定会保守跳过）';
      return pushToSecretary(
        `【课表】范围：${s.homeworkAutoScope === 'all' ? '全部作业' : '只做上课时间内的作业'}\n${body}`
      );
    }
    if (['答案', 'answer', '答'].includes(cmd) && arg) {
      const problem = await getProblem(arg);
      if (!problem) {
        return pushToSecretary(`没有找到题目 ${arg}（可能不是随堂题，或课件数据尚未捕获）`);
      }
      await pushToSecretary(`正在解题 ${arg}…`);
      const r = await produceAnswer(problem);
      if (!r.ok) return pushToSecretary(`【题目 ${arg}】${r.message}`);
      return pushToSecretary(
        [
          `【题目 ${arg}】${PROBLEM_TYPES[problem.problemType] || ''}　置信度 ${r.confidence ?? '?'}`,
          `答案：${r.answers.join(', ')}`,
          r.reasoning ? `理由：${r.reasoning}` : '',
          `要提交就发：确认 ${arg}`,
        ]
          .filter(Boolean)
          .join('\n')
      );
    }
    if (['确认', '提交', 'submit', 'confirm'].includes(cmd) && arg) {
      const res = await confirmPending(arg);
      return pushToSecretary(res.message);
    }
    if (['待确认', '待办', 'pending', 'approvals'].includes(cmd)) {
      const list = listPending();
      if (!list.length) return pushToSecretary('当前没有待确认的操作');
      const body = list.map((a) => `· ${a.id}｜${a.title}`).join('\n');
      return pushToSecretary(`【待确认】\n${body}\n批准：批准 <id>　拒绝：拒绝 <id>`);
    }
    if (['批准', 'approve', '同意'].includes(cmd) && arg) {
      const ok = decideApproval(arg, true);
      return pushToSecretary(ok ? `已批准 ${arg}` : `找不到待确认项 ${arg}`);
    }
    if (['拒绝', 'reject', '取消'].includes(cmd) && arg) {
      const ok = decideApproval(arg, false);
      return pushToSecretary(ok ? `已拒绝 ${arg}` : `找不到待确认项 ${arg}`);
    }
    if (['检查', 'health', '漂移'].includes(cmd)) {
      const diffs = await runHealthCheck();
      return pushToSecretary(
        diffs ? `【健康检查】发现结构变化：${diffs.join(', ')}（适配层可能需更新）` : '【健康检查】结构与基线一致'
      );
    }
    if (['错误', 'errors', 'log'].includes(cmd)) {
      const errs = await listErrors();
      const body = errs.slice(0, 5).map((e) => `· [${e.source}] ${e.message}`).join('\n');
      return pushToSecretary(`【最近错误】\n${body || '（无）'}`);
    }
    return pushToSecretary(`未知命令「${cmdRaw}」。\n${HELP}`);
  } catch (err) {
    await recordError('relay', `命令处理失败：${raw.slice(0, 30)}`, String((err && err.stack) || err));
    return pushToSecretary(`命令执行出错：${String(err).slice(0, 200)}`);
  }
}

// Called by the alarm loop: drain the relay's command queue.
export async function pollRelayCommands() {
  const s = await getSettings();
  if (!s.relayEnabled) return 0;
  let payload;
  try {
    const resp = await fetch(`${await baseUrl()}/commands`, { signal: AbortSignal.timeout(4000) });
    payload = await resp.json();
  } catch (_) {
    await setSession({ relayConnected: false });
    return 0; // relay not running: normal, not an error
  }
  const commands = (payload && payload.commands) || [];
  if (commands.length) await setSession({ relayConnected: true, relayLastCommandAt: Date.now() });
  else await setSession({ relayConnected: true });
  for (const cmd of commands) {
    await handleCommand(cmd.text);
  }
  return commands.length;
}
