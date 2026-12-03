// Class schedule + "is this homework inside a class window?" logic.
//
// Pure functions, no chrome APIs - so they can be unit tested directly.
//
// A homework item is auto-answerable when its completion window overlaps a
// scheduled class; everything else is notify-only. Overlap rule:
//   - if the item has an open time  -> [open, deadline] must overlap a class
//   - otherwise                      -> the deadline must fall inside a class
//
// Schedule entry: { weekday: 1-7 (Mon=1), start: 'HH:MM', end: 'HH:MM', name: string }

export function parseScheduleText(text) {
  const out = [];
  const WEEKDAYS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // 周一 08:00-09:40 数据结构
    const m = line.match(/^(?:周|星期)?([一二三四五六日天])\s*(\d{1,2}):(\d{2})\s*[-–~至]\s*(\d{1,2}):(\d{2})\s*(.*)$/);
    if (!m) continue;
    const weekday = WEEKDAYS[m[1]];
    const sh = Number(m[2]);
    const sm = Number(m[3]);
    const eh = Number(m[4]);
    const em = Number(m[5]);
    if (!weekday || sh > 23 || eh > 23 || sm > 59 || em > 59) continue;
    out.push({
      weekday,
      start: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
      end: `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`,
      name: (m[6] || '').trim() || '课程',
    });
  }
  return out;
}

export function formatSchedule(schedule) {
  const W = ['一', '二', '三', '四', '五', '六', '日'];
  return schedule
    .map((c) => `周${W[(c.weekday - 1 + 7) % 7]} ${c.start}-${c.end} ${c.name}`.trim())
    .join('\n');
}

function minutesOf(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

// All class windows on the week that contains `tsMs` (local time).
export function windowsForWeek(tsMs, schedule) {
  const out = [];
  const base = new Date(tsMs);
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const day = new Date(base.getTime() + i * 86400000);
    // JS getDay(): 0=Sun; our weekday: 1=Mon..7=Sun
    const wd = day.getDay() === 0 ? 7 : day.getDay();
    for (const c of schedule || []) {
      if (c.weekday !== wd) continue;
      const [sh, sm] = c.start.split(':').map(Number);
      const [eh, em] = c.end.split(':').map(Number);
      const startTs = day.getTime() + sh * 3600000 + sm * 60000;
      const endTs = day.getTime() + eh * 3600000 + em * 60000;
      out.push({ startTs, endTs, name: c.name });
    }
  }
  return out.sort((a, b) => a.startTs - b.startTs);
}

/**
 * Decide whether a homework item should be auto-answered.
 * @param item { deadlineTs, openTs? }
 * @param schedule array of class entries
 * @param scope 'in_class' | 'all'
 * @returns { inClass: boolean, reason: string, matchedClass?: string }
 */
export function evaluateHomeworkScope(item, schedule, scope = 'in_class') {
  if (scope === 'all') return { inClass: true, reason: '范围=全部作业' };

  const rows = schedule || [];
  if (rows.length === 0) {
    return { inClass: false, reason: '未配置课表，无法判断是否在上课时间内' };
  }
  const deadline = Number(item?.deadlineTs || 0);
  if (!deadline) return { inClass: false, reason: '无截止时间' };

  const open = Number(item?.openTs || 0);
  const windows = windowsForWeek(deadline, rows);

  // Case 1: explicit open time -> overlap check
  if (open && open < deadline) {
    const hit = windows.find((w) => w.startTs < deadline && w.endTs > open);
    return hit
      ? { inClass: true, reason: '作业窗口与上课时间重叠', matchedClass: hit.name }
      : { inClass: false, reason: '作业窗口不与任何上课时间重叠' };
  }

  // Case 2: deadline itself must sit inside a class window
  const hit = windows.find((w) => deadline >= w.startTs && deadline < w.endTs);
  return hit
    ? { inClass: true, reason: '截止时间落在上课时间内', matchedClass: hit.name }
    : { inClass: false, reason: '截止时间不在上课时间内' };
}
