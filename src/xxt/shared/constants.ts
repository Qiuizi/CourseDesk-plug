// 学习通 API 端点与常量。依据开源项目交叉验证（MetaQiu/xxtSignApi、cxOrz/chaoxing-signin、
// Past-Tang/chaoxing-sign、greasyfork 任务列表脚本），字段解析全部宽松匹配 + 原始响应入日志。

export const API = {
  /** 课程列表：返回 courseId / classId / cpi */
  courseList: 'https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&rss=1',
  /** 课程活动列表（v2）：返回 activeList，含签到/作业等任务 */
  activeList: (courseId: string, classId: string) =>
    `https://mobilelearn.chaoxing.com/v2/apis/active/student/activelist?fid=0&courseId=${courseId}&classId=${classId}&showNotStartedActive=0`,
  /** 活动详情：位置签到的 locationText/lat/lng、手势/签到码的 signcode */
  activeInfo: (activeId: string) =>
    `https://mobilelearn.chaoxing.com/v2/apis/active/getPPTActiveInfo?activeId=${activeId}`,
  /** 预签到：部分账号签到前必须调用，失败时兜底重试 */
  preSign: (p: { courseId: string; classId: string; activeId: string; uid: string }) =>
    `https://mobilelearn.chaoxing.com/newsign/preSign?courseId=${p.courseId}&classId=${p.classId}&activePrimaryId=${p.activeId}&general=1&sys=1&ls=1&appType=15&uid=${p.uid}&ut=s`,
  /** 签到执行（通用 + 位置 + 手势/签到码） */
  sign: 'https://mobilelearn.chaoxing.com/pptSign/stuSignajax',
  /** 作业任务列表（HTML 页，解析未交状态与剩余时间） */
  workTaskList: (p: { courseId: string; classId: string; cpi: string }) =>
    `https://mooc1-api.chaoxing.com/work/task-list?courseId=${p.courseId}&classId=${p.classId}&cpi=${p.cpi}`,
} as const;

/** 活动类型 → 签到（0/2 普通签到，74 亦为签到相关，多源一致） */
export const ACTIVE_TYPE_SIGN = new Set([0, 2, 74]);
/** 活动类型 → 作业 */
export const ACTIVE_TYPE_HOMEWORK = 47;
/** status: 1=进行中 2=已结束 */
export const ACTIVE_STATUS_ONGOING = 1;

/** 默认签到位置（四川大学江安校区，可在设置页修改） */
export const DEFAULT_LOCATION = {
  locationText: '四川大学江安校区',
  latitude: '30.5560',
  longitude: '103.9890',
};

export const STORAGE_KEYS = {
  config: 'xxt.config',
  logs: 'xxt.logs',
  signedIds: 'xxt.signedIds',
  notifiedWorkIds: 'xxt.notifiedWorkIds',
  notifyThrottle: 'xxt.notifyThrottle',
  lastRound: 'xxt.lastRound',
  breaker: 'xxt.breaker',
} as const;

/** 飞书「秘书团」群（2026-10-14 新建，relay 默认目标） */
export const FEISHU_CHAT_ID = 'oc_f8d0a2e39868c197c1a242974be1a544';

export const LIMITS = {
  logRingSize: 500,
  notifyThrottleMs: 10 * 60 * 1000, // 同类通知 10 分钟节流
  fetchTimeoutMs: 15000,
  courseConcurrency: 3,
  courseJitterMs: [300, 800],
  breakerThreshold: 3, // 连续失败 3 轮熔断
  breakerCooldownMin: 30,
} as const;
