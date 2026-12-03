// 监控编排：一轮巡检 = 课程列表 → 各课程活动列表 → 签到执行 / 作业巡检。
// 保险：连续失败熔断、登录失效检测、签到去重、请求抖动。
import { ACTIVE_STATUS_ONGOING, ACTIVE_TYPE_HOMEWORK, ACTIVE_TYPE_SIGN, LIMITS, STORAGE_KEYS } from '../shared/constants';
import { getActiveList, getCourses } from './api';
import { executeSign, looksManual, SIGN_MANUAL_HINT } from './sign';
import { checkHomework } from './homework';
import { notify } from '../notify';
import { logError, logInfo, logWarn } from '../shared/log';
import type { Config } from '../shared/types';

export interface RoundResult {
  startedAt: number;
  finishedAt: number;
  courses: number;
  signAttempted: number;
  signSucceeded: number;
  signManual: number;
  breakerTripped: boolean;
  error?: string;
}

async function getSignedIds(): Promise<Set<string>> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.signedIds);
  return new Set((stored[STORAGE_KEYS.signedIds] as string[]) || []);
}

async function addSignedId(id: string): Promise<void> {
  const cur = await getSignedIds();
  cur.add(id);
  await chrome.storage.local.set({ [STORAGE_KEYS.signedIds]: [...cur].slice(-500) });
}

async function jitter(): Promise<void> {
  const [lo, hi] = LIMITS.courseJitterMs;
  return new Promise((r) => setTimeout(r, lo + Math.random() * (hi - lo)));
}

export async function runRound(cfg: Config): Promise<RoundResult> {
  const startedAt = Date.now();
  const result: RoundResult = {
    startedAt,
    finishedAt: 0,
    courses: 0,
    signAttempted: 0,
    signSucceeded: 0,
    signManual: 0,
    breakerTripped: false,
  };

  try {
    const courses = await getCourses();
    result.courses = courses.length;

    if (!courses.length) {
      await handleFailure('课程列表为空（登录态可能失效）', cfg, result);
      return finish(result);
    }

    const signed = await getSignedIds();

    for (let i = 0; i < courses.length; i += LIMITS.courseConcurrency) {
      const batch = courses.slice(i, i + LIMITS.courseConcurrency);
      const actives = (await Promise.all(batch.map((c) => getActiveList(c).catch(() => [])))).flat();

      for (const a of actives) {
        if (ACTIVE_TYPE_SIGN.has(a.activeType) && a.status === ACTIVE_STATUS_ONGOING && !signed.has(a.id)) {
          result.signAttempted++;
          if (!cfg.autoSign) {
            await notify(`sign-seen-${a.id}`, `发现签到：${a.courseName}`, `《${a.title}》进行中（自动签到已关闭，请手动处理）`, cfg);
            continue;
          }
          const outcome = await executeSign(a, cfg, '');
          if (outcome.ok && outcome.kind === 'success') {
            result.signSucceeded++;
            signed.add(a.id);
            await addSignedId(a.id);
            await notify(`sign-ok-${a.id}`, `签到成功：${a.courseName}`, `《${a.title}》✅`, cfg);
          } else if (!outcome.ok) {
            const manual = looksManual(outcome.detail);
            if (manual) {
              result.signManual++;
              await notify(`sign-manual-${a.id}`, `需手动签到：${a.courseName}`, `${SIGN_MANUAL_HINT}\n《${a.title}》\n响应：${outcome.detail}`, cfg);
            } else {
              await notify(`sign-fail-${a.id}`, `签到失败：${a.courseName}`, `《${a.title}》\n响应：${outcome.detail}\n下轮将重试。`, cfg);
            }
          }
        }
      }

      if (i + LIMITS.courseConcurrency < courses.length) await jitter();
    }

    await checkHomework(courses, cfg);
    await resetBreaker();
  } catch (err) {
    await handleFailure(String(err), cfg, result);
  }

  return finish(result);
}

async function handleFailure(reason: string, cfg: Config, result: RoundResult): Promise<void> {
  result.error = reason;
  await logError(`巡检失败：${reason}`);
  const stored = await chrome.storage.local.get(STORAGE_KEYS.breaker);
  const fails = ((stored[STORAGE_KEYS.breaker] as number) || 0) + 1;
  await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: fails });

  if (fails >= LIMITS.breakerThreshold) {
    result.breakerTripped = true;
    await notify(
      'breaker-tripped',
      '监控已熔断',
      `连续 ${fails} 轮失败，已暂停轮询 ${LIMITS.breakerCooldownMin} 分钟。\n原因：${reason}\n请检查登录态后手动恢复。`,
      cfg,
    );
  }
}

async function resetBreaker(): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: 0 });
}

function finish(result: RoundResult): RoundResult {
  result.finishedAt = Date.now();
  chrome.storage.local.set({ [STORAGE_KEYS.lastRound]: result });
  return result;
}
