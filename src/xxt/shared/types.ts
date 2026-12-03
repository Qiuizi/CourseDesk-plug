export interface Config {
  /** 总开关：true = 停止所有监控（kill switch） */
  killSwitch: boolean;
  /** 自动签到（普通/位置/手势/签到码）；二维码/滑块/拍照一律转人工 */
  autoSign: boolean;
  /** 作业监控：新作业 + 截止 <24h 提醒 */
  notifyHomework: boolean;
  /** 轮询间隔（分钟，MV3 alarms 下限 1） */
  pollMinutes: number;
  /** 本地中继地址（relay.mjs） */
  relayUrl: string;
  /** 备选：飞书群自定义机器人 webhook（relay 不通时兜底） */
  webhookUrl: string;
  /** 默认签到位置 */
  locationText: string;
  latitude: string;
  longitude: string;
}

export interface Course {
  courseId: string;
  classId: string;
  cpi: string;
  name: string;
}

export interface ActiveItem {
  id: string;
  title: string;
  activeType: number;
  status: number;
  courseId: string;
  classId: string;
  courseName: string;
}

export interface HomeworkItem {
  workId: string;
  title: string;
  statusText: string;
  leftTimeText: string;
  courseName: string;
}

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  ts: number;
  level: LogLevel;
  msg: string;
  data?: unknown;
}

export type SignOutcome =
  | { ok: true; kind: 'success'; detail: string }
  | { ok: true; kind: 'manual'; detail: string }
  | { ok: false; kind: 'failed'; detail: string };
