// Risk-tiered autonomy + approval registry.
//
// The agent acts on its own for low-risk actions and asks before anything that
// touches grades, settings or bulk operations. An approval can be answered from
// either surface: the page modal, the browser popup, or the Feishu group.
//
// L0 只读     —— 查状态、列作业、健康检查、只答不交
// L1 低风险   —— 通知、进课堂、准备解题、生成解析
// L2 中风险   —— 提交答案/作业（需确认；限时题可配置为时间敏感自动提交）
// L3 高风险   —— 改设置、批量提交、考试类（考试永远禁止自动提交）
import { notifyAll } from './notifier.js';
import { getSession, setSession } from '../shared/storage.js';

export const RISK = {
  L0: 'L0-read',
  L1: 'L1-low',
  L2: 'L2-medium',
  L3: 'L3-high',
};

export function classifyAction(action, ctx = {}) {
  switch (action) {
    case 'status':
    case 'list':
    case 'health':
    case 'errors':
    case 'solve_only':
      return { level: RISK.L0, needsConfirm: false };

    case 'notify':
    case 'enter_classroom':
    case 'prepare_solve':
    case 'solution_only':
      return { level: RISK.L1, needsConfirm: false };

    case 'submit_answer':
    case 'submit_homework':
      if (ctx.isExam) {
        return { level: RISK.L3, needsConfirm: true, forbidden: true, reason: '考试：永不自动作答（硬规则）' };
      }
      return { level: RISK.L2, needsConfirm: true, reason: '提交答案' };

    case 'toggle_settings':
    case 'change_safety':
    case 'bulk_submit':
      return { level: RISK.L3, needsConfirm: true, reason: '高风险操作' };

    default:
      return { level: RISK.L2, needsConfirm: true, reason: '未知动作，需确认' };
  }
}

// ---------- approval registry ----------

const pending = new Map(); // id -> { item, resolve, timer }

async function persist() {
  await setSession({ pendingApprovals: listPending() });
}

export function listPending() {
  return [...pending.entries()].map(([id, v]) => ({ id, ...v.item }));
}

/**
 * Ask the user. Resolves true (approved) / false (rejected or timed out).
 * @param item {type, title, detail, problemId, answers}
 */
export function requestApproval(item, { timeoutMs = 120000, onRegistered } = {}) {
  const id = `a${Date.now()}${Math.floor(Math.random() * 100)}`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      void persist();
      resolve({ approved: false, reason: 'timeout' });
    }, timeoutMs);
    pending.set(id, { item, resolve, timer });
    void persist();
    try {
      if (typeof onRegistered === 'function') onRegistered(id);
    } catch (_) {
      /* a broken surface must not block the approval flow */
    }
    void notifyAll('需要你确认', `${item.title}${item.detail ? '\n' + item.detail : ''}`, 'warn');
  }).then((r) => (typeof r === 'object' ? r.approved : r));
}

export function decideApproval(id, approved, answersOverride) {
  const entry = pending.get(id);
  if (!entry) return false;
  clearTimeout(entry.timer);
  pending.delete(id);
  void persist();
  entry.resolve({ approved: !!approved, answers: answersOverride });
  return true;
}

// Fail-safe: approvals do not survive a service worker restart.
export async function denyOrphanApprovals() {
  const stale = (await getSession('pendingApprovals')) || [];
  if (stale.length) {
    await setSession({ pendingApprovals: [] });
    await notifyAll('确认已失效', '服务重启导致待确认项被自动拒绝（安全策略）', 'warn');
  }
}
