// P3 auto-answer engine: problem cache -> prompt -> DeepSeek -> risk policy -> submit.
//
// Design notes (docs/活规格.md):
//  - problem bodies come from the presentation/fetch payload captured by the hook
//  - timed problems are solved at T-solveLeadSec before the deadline using a
//    precise page-side timer, because MV3 alarms only tick every ~30s
//  - subjective problems (type 5) are NEVER submitted, only a solution is generated
//  - exams never reach submission (SAFETY hard rule, enforced again in risk.js)
//  - submission goes through risk.js: L2 actions ask first unless the deadline is
//    too close to wait; approval can arrive from the page modal, the popup or Feishu
import { PROBLEM_TYPES } from '../shared/constants.js';
import { classifyClassroomLimit } from '../shared/classify.js';
import { api } from './api-client.js';
import { callDeepSeek, extractJson } from './deepseek.js';
import { recordError } from './error-log.js';
import { notifyAll, scheduleOnPage, sendToPage } from './notifier.js';
import { RISK, classifyAction, decideApproval, requestApproval } from './risk.js';
import { getSession, getSettings, setSession } from '../shared/storage.js';

const TYPE_NAME = {
  1: 'single_choice',
  2: 'multiple_choice',
  3: 'vote',
  4: 'fill_blank',
  5: 'short_answer',
  6: 'judgement',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- problem cache ----------

function normalizeProblem(raw, slide = {}) {
  return {
    problemId: String(raw.problemId ?? raw.prob ?? ''),
    problemType: Number(raw.problemType) || 0,
    body: typeof raw.body === 'string' ? raw.body : raw.body?.text || '',
    options: Array.isArray(raw.options) ? raw.options.map((o) => ({ key: o.key, value: o.value })) : [],
    blanks: Array.isArray(raw.blanks) ? raw.blanks : [],
    slideImageUrl: slide.cover || slide.thumbnail || null,
    answered: false,
  };
}

function extractProblems(presentationJson) {
  const out = {};
  const slides = presentationJson?.data?.slides || [];
  for (const slide of slides) {
    const p = slide?.problem;
    if (!p || p.problemId === undefined || p.problemId === null) continue;
    const problem = normalizeProblem(p, slide);
    if (problem.problemId) out[problem.problemId] = problem;
  }
  return out;
}

export async function cacheProblems(presentationJson) {
  const fresh = extractProblems(presentationJson);
  const ids = Object.keys(fresh);
  if (ids.length === 0) return 0;
  const prev = (await getSession('problemCache')) || {};
  for (const id of ids) fresh[id].answered = !!(prev[id] && prev[id].answered);
  await setSession({ problemCache: { ...prev, ...fresh } });
  return ids.length;
}

export async function getProblem(id) {
  const cache = (await getSession('problemCache')) || {};
  return cache[String(id)] || null;
}

async function markAnswered(id) {
  const cache = (await getSession('problemCache')) || {};
  if (cache[id]) {
    cache[id].answered = true;
    await setSession({ problemCache: cache });
  }
}

// ---------- prompt & answer parsing ----------

function buildPrompt(problem) {
  const type = TYPE_NAME[problem.problemType] || 'unknown';
  const opts = problem.options.length
    ? `\n选项：\n${problem.options.map((o) => `${o.key}: ${o.value}`).join('\n')}`
    : '';
  const blanks = problem.blanks.length ? `\n填空数量：${problem.blanks.length}（按顺序给出）` : '';
  return [
    `题型：${type}（${PROBLEM_TYPES[problem.problemType] || '未知'}）`,
    `题干：\n${problem.body || '（题干可能在幻灯片图片里，文字缺失，请依据已有信息推断）'}`,
    opts + blanks,
    '',
    '严格输出以下 JSON（不要 markdown 代码块、不要多余文字）：',
    '{"target_options":["A"],"blank_answers":["答案"],"confidence":0.0,"reasoning":"50字内"}',
    '规则：选择题只填选项字母，多选按字母升序；填空题每空一个字符串按顺序放入 blank_answers；投票题任选；confidence 为把握程度 0~1。',
  ].join('\n');
}

function parseAnswerPayload(problem, obj) {
  if (Array.isArray(obj)) return obj.map(String);
  if (!obj || typeof obj !== 'object') return null;
  if (problem.problemType === 4 && Array.isArray(obj.blank_answers)) return obj.blank_answers.map(String);
  if (Array.isArray(obj.target_options)) return obj.target_options.map(String).sort();
  if (Array.isArray(obj.blank_answers)) return obj.blank_answers.map(String);
  return null;
}

// ---------- risk-gated submission ----------

// Approval surfaces: page modal (immediate), popup list, Feishu group.
function requestApprovalWithSurfaces(item) {
  return requestApproval(item, {
    onRegistered: (id) => {
      void sendToPage({
        type: 'NOTIFY_CONFIRM',
        requestId: id,
        problemId: item.problemId,
        problemType: item.problemType,
        body: item.body,
        options: item.options,
        answers: item.answers,
        confidence: item.confidence,
      });
    },
  });
}

// Page modal callback -> approval registry.
export function resolveConfirm(requestId, action, answers) {
  return decideApproval(requestId, action === 'submit', answers);
}

/**
 * Submit with the risk policy applied.
 * opts: { action, isExam, secondsLeft, approved }  - `approved` skips asking
 * (used when the human already confirmed, e.g. Feishu "确认 <id>").
 */
async function submitWithPolicy(problem, answers, opts = {}) {
  const settings = await getSettings();
  const verdict = classifyAction(opts.action || 'submit_answer', { isExam: !!opts.isExam });

  if (verdict.forbidden) {
    await notifyAll('已拒绝执行', verdict.reason, 'warn');
    return { ok: false, reason: verdict.reason };
  }

  const autonomy = settings.autonomyLevel || 'balanced';
  const timeCritical = Number.isFinite(opts.secondsLeft) && opts.secondsLeft <= 25;
  let finalAnswers = answers;
  let approved = !!opts.approved;

  if (!approved) {
    if (!verdict.needsConfirm) approved = true;
    else if (autonomy === 'auto' && verdict.level === RISK.L2) approved = true;
    else if (autonomy === 'balanced' && verdict.level === RISK.L2 && timeCritical && settings.autoSubmitTimed) {
      approved = true; // deadline too close to wait for a human
      await notifyAll('限时自动提交', `${problem.problemId} 距截止不足 ${Math.max(0, Math.round(opts.secondsLeft))} 秒，按策略自动提交`, 'warn');
    } else {
      const decision = await requestApprovalWithSurfaces({
        type: opts.action || 'submit_answer',
        problemId: problem.problemId,
        problemType: problem.problemType,
        title: `确认提交题目 ${problem.problemId}？`,
        detail: `${PROBLEM_TYPES[problem.problemType] || ''} 答案：${answers.join(', ')}\n可在页面弹窗、插件面板或飞书群里确认`,
        body: problem.body,
        options: problem.options,
        answers,
        confidence: opts.confidence,
      });
      approved = !!decision.approved;
      if (Array.isArray(decision.answers) && decision.answers.length) finalAnswers = decision.answers.map(String);
    }
  }

  if (!approved) {
    await notifyAll('已取消提交', `题目 ${problem.problemId} 保持未作答`, 'info');
    return { ok: false, reason: 'rejected' };
  }

  const resp = await api.answerProblem(problem, finalAnswers);
  // FIX: only mark answered when the server actually accepted it. Previously it
  // marked answered unconditionally, so a rejected submit was never retried.
  if (resp.ok) {
    await markAnswered(problem.problemId);
    await setSession({ pendingAnswer: null });
    await notifyAll(
      '提交成功',
      `${PROBLEM_TYPES[problem.problemType] || ''} ${problem.problemId}：${finalAnswers.join(', ')}`,
      'info'
    );
    return { ok: true, answers: finalAnswers };
  }
  await recordError('answer', `提交被服务器拒绝 ${problem.problemId}`, JSON.stringify(resp.json || {}));
  await notifyAll('提交失败', `题目 ${problem.problemId} 被服务器拒绝，请手动作答`, 'warn');
  return { ok: false, reason: 'submit_failed' };
}

// ---------- solving ----------

async function generateSolutionOnly(problem) {
  const settings = await getSettings();
  const reply = await callDeepSeek(
    `${buildPrompt(problem)}\n\n这是主观题：请在 reasoning 字段给出可直接抄写的完整答案（300 字以内）。`,
    { timeoutSec: Math.max(30, settings.solveTimeoutSec) }
  );
  if (!reply.ok) {
    await notifyAll('主观题解析失败', `${problem.problemId}：${reply.error}`, 'warn');
    return;
  }
  const obj = extractJson(reply.text);
  const text = (obj && obj.reasoning) || reply.text;
  await sendToPage({ type: 'NOTIFY_SOLUTION', problemId: problem.problemId, text });
  await notifyAll('主观题解析已生成', `${problem.problemId}：题目不会自动提交，请对照抄写`, 'info');
}

// Produce an answer WITHOUT submitting. Shared by the auto-answer flow and the
// Feishu command channel; stores the result so it can be confirmed later.
export async function produceAnswer(problem) {
  const settings = await getSettings();
  if (!problem) return { ok: false, message: '题目数据缺失' };
  if (problem.problemType === 5) return { ok: false, message: '主观题不自动作答，请查看页面解析浮窗' };

  const reply = await callDeepSeek(buildPrompt(problem), { timeoutSec: settings.solveTimeoutSec });
  if (!reply.ok) return { ok: false, errorTitle: '大模型调用失败', message: reply.error };

  const payload = extractJson(reply.text);
  const answers = parseAnswerPayload(problem, payload);
  if (!answers || answers.length === 0) {
    await recordError('answer', `模型回复无法解析为答案：${problem.problemId}`, reply.text);
    return { ok: false, errorTitle: '答案解析失败', message: `题目 ${problem.problemId}，请手动作答` };
  }

  const confidence = Number(payload?.confidence) || null;
  await setSession({
    pendingAnswer: {
      problemId: problem.problemId,
      answers,
      confidence,
      reasoning: payload?.reasoning || '',
      at: Date.now(),
    },
  });
  return { ok: true, answers, confidence, reasoning: payload?.reasoning || '' };
}

// Feishu "确认 <id>" path: the human already approved, so skip the ask.
export async function confirmPending(problemId) {
  const pending = await getSession('pendingAnswer');
  if (!pending || String(pending.problemId) !== String(problemId)) {
    return { ok: false, message: `没有待确认的答案（${problemId}）。先发「答案 ${problemId}」` };
  }
  const problem = await getProblem(problemId);
  if (!problem) return { ok: false, message: `题目 ${problemId} 数据缺失，无法提交` };
  if (problem.problemType === 5) return { ok: false, message: '主观题永不自动提交' };

  const res = await submitWithPolicy(problem, pending.answers, {
    action: 'submit_answer',
    approved: true,
  });
  return { ok: res.ok, message: res.ok ? `已提交题目 ${problemId}：${res.answers.join(', ')}` : `提交失败：${problemId}` };
}

export async function solveProblem(problemId, opts = {}) {
  let problem = await getProblem(problemId);

  if (!problem) {
    // fallback: try the detail endpoint (path still unverified)
    try {
      const detail = await api.problemDetail(problemId);
      const raw = detail?.json?.data;
      if (raw) {
        problem = normalizeProblem(raw.problem || raw);
        const cache = (await getSession('problemCache')) || {};
        await setSession({ problemCache: { ...cache, [problem.problemId]: problem } });
      }
    } catch (_) {
      /* fall through to the error below */
    }
  }

  if (!problem) {
    await recordError('answer', `题目 ${problemId} 不在缓存中，无法作答`);
    await notifyAll('无法作答', `题目 ${problemId} 数据缺失（可能是新题型），请手动作答`, 'warn');
    return;
  }
  if (problem.problemType === 5) {
    await generateSolutionOnly(problem);
    return;
  }
  if (problem.answered) return;

  const produced = await produceAnswer(problem);
  if (!produced.ok) {
    await notifyAll(produced.errorTitle || '自动答题失败', produced.message, 'warn');
    return;
  }

  await submitWithPolicy(problem, produced.answers, {
    action: 'submit_answer',
    secondsLeft: opts.secondsLeft,
    confidence: produced.confidence,
  });
}

// Entry point: a classroom problem was unlocked.
export async function handleUnlock(payload) {
  const settings = await getSettings();
  if (!settings.autoAnswerEnabled) return;

  const id = String(payload.prob ?? payload.problemId ?? '');
  if (!id) return;

  let problem = await getProblem(id);
  if (!problem) {
    await sleep(3000); // the presentation payload may arrive moments later
    problem = await getProblem(id);
  }

  if (problem && problem.problemType === 5) {
    void solveProblem(id);
    return;
  }

  const limit = Number(payload.limit);
  const cls = classifyClassroomLimit(limit);
  const delaySec =
    cls.timed && Number.isFinite(limit) ? Math.max(2, limit - settings.solveLeadSec) : settings.answerDelaySec;

  const delivered = await scheduleOnPage(Date.now() + delaySec * 1000, {
    kind: 'solve',
    problemId: id,
    secondsLeft: cls.timed && Number.isFinite(limit) ? limit - delaySec : undefined,
  });
  if (!delivered) {
    // No yuketang tab open: background timers are best-effort (SW may sleep).
    setTimeout(() => void solveProblem(id), Math.min(delaySec, 25) * 1000);
  }
}
