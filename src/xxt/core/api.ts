// 学习通 API 客户端。SW 内 fetch 自动携带浏览器 cookie（host_permissions），
// 因此扩展本身不需要任何登录逻辑——复用用户当前登录态。
import { API, LIMITS } from '../shared/constants';
import { logError, logWarn } from '../shared/log';
import type { ActiveItem, Course, HomeworkItem } from '../shared/types';

export class ApiError extends Error {
  constructor(msg: string, readonly status?: number) {
    super(msg);
  }
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), LIMITS.fetchTimeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, credentials: 'include' });
  } finally {
    clearTimeout(timer);
  }
}

async function getJson(url: string): Promise<unknown> {
  const resp = await fetchWithTimeout(url, { headers: { Accept: 'application/json, text/plain, */*' } });
  const text = await resp.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError(`响应非 JSON（HTTP ${resp.status}）: ${text.slice(0, 120)}`, resp.status);
  }
  return json;
}

async function getText(url: string): Promise<string> {
  const resp = await fetchWithTimeout(url);
  return resp.text();
}

// ---------- 课程列表 ----------

/** backclazzdata 结构随版本变化，宽松递归收集所有含 courseId+classId 的节点 */
export async function getCourses(): Promise<Course[]> {
  const json = await getJson(API.courseList);
  const found: Course[] = [];
  const seen = new Set<string>();
  walk(json, (obj) => {
    const courseId = str(obj.courseId ?? obj.courseid);
    const classId = str(obj.classId ?? obj.clazzid ?? obj.clazzId);
    if (!courseId || !classId) return;
    const cpi = str(obj.cpi) || '0';
    const key = `${courseId}:${classId}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({
      courseId,
      classId,
      cpi,
      name: str(obj.name ?? obj.courseName ?? obj.coursename) || `课程${courseId}`,
    });
  });
  if (!found.length) {
    await logWarn('课程列表解析为空', { raw: clip(json) });
  }
  return found;
}

// ---------- 活动列表 ----------

export async function getActiveList(course: Course): Promise<ActiveItem[]> {
  const json = await getJson(API.activeList(course.courseId, course.classId));
  const list = pickArray(json, ['activeList', 'list', 'data']);
  const items: ActiveItem[] = [];
  for (const raw of list) {
    const id = str(raw.id ?? raw.activeId ?? raw.activePrimaryId);
    const activeType = num(raw.activeType ?? raw.type);
    if (!id) continue;
    items.push({
      id,
      title: str(raw.nameOne ?? raw.name ?? raw.title) || `活动${id}`,
      activeType,
      status: num(raw.status),
      courseId: course.courseId,
      classId: course.classId,
      courseName: course.name,
    });
  }
  return items;
}

// ---------- 活动详情 ----------

export interface ActiveInfo {
  signcode: string;
  locationText: string;
  locationLatitude: string;
  locationLongitude: string;
  uid: string;
  raw: unknown;
}

export async function getActiveInfo(activeId: string): Promise<ActiveInfo> {
  const json = await getJson(API.activeInfo(activeId));
  const data = (json && typeof json === 'object' && 'data' in json && json.data && typeof json.data === 'object')
    ? (json.data as Record<string, unknown>)
    : ((json || {}) as Record<string, unknown>);
  return {
    signcode: str(data.signcode ?? data.signCode),
    locationText: str(data.locationText ?? data.location ?? data.address),
    locationLatitude: str(data.locationLatitude ?? data.latitude),
    locationLongitude: str(data.locationLongitude ?? data.longitude),
    uid: str(data.uid ?? data.fid),
    raw: json,
  };
}

// ---------- 作业任务列表（HTML） ----------

/**
 * task-list 是 HTML 页。SW 无 DOMParser，用宽松正则：
 *  - workId:  li 的 data 属性 URL 中 taskrefId=
 *  - 状态:    未交 / 已完成 / 待批阅
 *  - 剩余:    "剩余X小时Y分钟" / class="fr" 文本
 * 页面改版会导致解析失败 → 记日志 + 通知人工，不猜。
 */
export async function getWorkList(course: Course): Promise<HomeworkItem[]> {
  const html = await getText(API.workTaskList(course));
  const items: HomeworkItem[] = [];
  const liBlocks = html.split(/<li[\s>]/i).slice(1);
  for (const block of liBlocks) {
    const refMatch = block.match(/taskrefId["=]?[^0-9]*?(\d{4,})/i) || block.match(/workId["=]?[^0-9]*?(\d{4,})/i);
    const workId = refMatch ? refMatch[1] : '';
    if (!workId) continue;
    const statusMatch = block.match(/(未交|已完成|待批阅|已提交|未开始)/);
    const leftMatch = block.match(/剩余[^<>\s][^<>]*/) || block.match(/class="fr"[^>]*>([^<]+)/);
    const titleMatch = block.match(/<p[^>]*>([^<]{2,80})<\/p>/) || block.match(/title="([^"]{2,80})"/);
    items.push({
      workId,
      title: titleMatch ? decodeEntities(titleMatch[1]).trim() : `作业${workId}`,
      statusText: statusMatch ? statusMatch[1] : '未知',
      leftTimeText: leftMatch ? decodeEntities(leftMatch[0].replace(/^class="fr"[^>]*>/, '')).trim() : '',
      courseName: course.name,
    });
  }
  return items;
}

/** 从"剩余23小时45分钟/剩余0小时30分钟"提取小时数；解析不出返回 null */
export function parseLeftHours(text: string): number | null {
  if (!text) return null;
  const d = text.match(/(\d+)\s*天/);
  const h = text.match(/(\d+)\s*小时/);
  const m = text.match(/(\d+)\s*分钟/);
  // BUGFIX: 旧实现把"0小时30分钟"判成 null（有 h 就忽略 m），导致 30 分钟内的
  // 作业漏报 dueSoon。这里按 天/小时/分钟 累加，任何单位单独出现都能正确换算。
  const minutes = (d ? parseInt(d[1], 10) * 1440 : 0) + (h ? parseInt(h[1], 10) * 60 : 0) + (m ? parseInt(m[1], 10) : 0);
  return minutes > 0 ? minutes / 60 : null;
}

// ---------- 工具 ----------

function walk(node: unknown, visit: (obj: Record<string, unknown>) => void): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, visit));
    return;
  }
  const obj = node as Record<string, unknown>;
  visit(obj);
  for (const v of Object.values(obj)) walk(v, visit);
}

function pickArray(json: unknown, keys: string[]): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  walk(json, (obj) => {
    for (const k of keys) {
      const v = obj[k];
      if (Array.isArray(v)) {
        found.push(...(v as Record<string, unknown>[]));
        return;
      }
    }
  });
  return found;
}

function str(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number') return String(v);
  return '';
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : -1;
}

function clip(v: unknown): string {
  try {
    return JSON.stringify(v).slice(0, 500);
  } catch {
    return '<unserializable>';
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}
