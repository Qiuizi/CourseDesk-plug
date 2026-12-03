// 作业监控：解析各课程 task-list，检出「未交」作业。
//   - 新作业（未见过的 workId）→ 推送提醒
//   - 截止 < 24h 且未交 → 推送预警
// 只读提醒，绝不进入答题、绝不提交。
import { LIMITS, STORAGE_KEYS } from '../shared/constants';
import { logError, logInfo, logWarn } from '../shared/log';
import { getWorkList, parseLeftHours } from './api';
import { notify } from '../notify';
import type { Config, Course, HomeworkItem } from '../shared/types';

async function getNotifiedWorkIds(): Promise<Set<string>> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.notifiedWorkIds);
  return new Set((stored[STORAGE_KEYS.notifiedWorkIds] as string[]) || []);
}

async function addNotifiedWorkIds(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const cur = await getNotifiedWorkIds();
  ids.forEach((i) => cur.add(i));
  // 只保留最近 500 条，防止无限增长
  await chrome.storage.local.set({
    [STORAGE_KEYS.notifiedWorkIds]: [...cur].slice(-500),
  });
}

export async function checkHomework(courses: Course[], cfg: Config): Promise<HomeworkItem[]> {
  if (!cfg.notifyHomework) return [];
  const notified = await getNotifiedWorkIds();
  const freshIds: string[] = [];
  const pending: HomeworkItem[] = [];

  for (let i = 0; i < courses.length; i += LIMITS.courseConcurrency) {
    const batch = courses.slice(i, i + LIMITS.courseConcurrency);
    const results = await Promise.all(
      batch.map(async (c) => {
        try {
          return await getWorkList(c);
        } catch (err) {
          await logWarn(`作业列表获取失败[${c.name}]`, { err: String(err) });
          return [] as HomeworkItem[];
        }
      }),
    );
    results.flat().forEach((w) => pending.push(w));
    if (i + LIMITS.courseConcurrency < courses.length) await jitter();
  }

  for (const w of pending) {
    if (w.statusText !== '未交') continue;
    const isNew = !notified.has(w.workId);
    const hours = parseLeftHours(w.leftTimeText);
    const dueSoon = hours !== null && hours < 24;

    if (isNew) {
      freshIds.push(w.workId);
      const dueLine = dueSoon ? `\n⏰ 剩余 ${w.leftTimeText}（不足 24 小时）` : '';
      await notify(
        `hw-new-${w.workId}`,
        `新作业：${w.courseName}`,
        `《${w.title}》未交${dueLine}`,
        cfg,
      );
    } else if (dueSoon) {
      await notify(
        `hw-due-${w.workId}`,
        `作业临近截止：${w.courseName}`,
        `《${w.title}》剩余 ${w.leftTimeText}，尽快完成。`,
        cfg,
      );
    }
  }

  await addNotifiedWorkIds(freshIds);
  await logInfo(`作业巡检完成：${pending.length} 项，未交 ${pending.filter((w) => w.statusText === '未交').length}`);
  return pending;
}

function jitter(): Promise<void> {
  const [lo, hi] = LIMITS.courseJitterMs;
  const ms = lo + Math.random() * (hi - lo);
  return new Promise((r) => setTimeout(r, ms));
}
