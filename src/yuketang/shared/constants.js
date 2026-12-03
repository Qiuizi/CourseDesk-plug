// Shared constants for the Yuketang extension.
// Derived from reference repos (see docs/活规格.md for file:line evidence).

export const BASE_URL = 'https://www.yuketang.cn';
export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com';

export const ENDPOINTS = {
  courseList: '/v2/api/web/courses/list?identity=2',
  onLesson: '/api/v3/classroom/on-lesson-upcoming-exam',
  lessonCheckin: '/api/v3/lesson/checkin',
  presentationFetch: '/api/v3/lesson/presentation/fetch',
  presentationActive: '/api/v3/lesson/presentation/active',
  problemDetail: '/api/v3/lesson/problem/detail',
  problemAnswer: '/api/v3/lesson/problem/answer',
  problemRetry: '/api/v3/lesson/problem/retry',
  // 视频学习进度（刷课）：心跳上报 + 进度查询
  videoHeartbeat: '/video-log/heartbeat/',
  videoProgress: '/video-log/get_video_watch_progress',
  // 作业/考试接口族（exercise_get / problem_apply）见 docs/活规格.md 第 9 节，验证后再加入
};

// WebSocket op codes (wss://<host>/wsapp/). Full payload samples: docs/活规格.md section 4.
export const WS_OPS = {
  HELLO: 'hello',
  UNLOCK_PROBLEM: 'unlockproblem',
  EXTEND_TIME: 'extendtime',
  CALL_PAUSED: 'callpaused',
  LESSON_FINISHED: 'lessonfinished',
  FETCH_TIMELINE: 'fetchtimeline',
  SHOW_PRESENTATION: 'showpresentation',
  PRESENTATION_CREATED: 'presentationcreated',
  SLIDE_NAV: 'slidenav',
  PROBLEM_INFO: 'probleminfo',
  PROBLEM_FINISHED: 'problemfinished',
};

// Known ops: anything outside this set is treated as a platform update signal
// and surfaced as a drift warning (see background/health-check.js).
export const KNOWN_WS_OPS = Object.values(WS_OPS);

export const PROBLEM_TYPES = {
  1: '单选题',
  2: '多选题',
  3: '投票题',
  4: '填空题',
  5: '主观题',
  6: '判断题',
};

// "Check-in fingerprint" = ?source= query param of the classroom URL.
// Confirmed in reference/Yuketang-JS/src/constants.ts.
export const CHECKIN_SOURCES = [
  { value: '1', label: '非 APP 扫二维码 (1)' },
  { value: '21', label: 'APP 扫二维码 (21)' },
  { value: '2', label: '课堂暗号 (2)' },
  { value: '5', label: '网页端“正在上课”提示 (5)' },
  { value: '9', label: '小程序分享 (9)' },
  { value: '30', label: '观看直播回放 (30)' },
  { value: '25', label: '上课提醒 (25)' },
  { value: '80', label: '腾讯会议 (80)' },
  { value: '81', label: '答题器 (81)' },
  { value: '82', label: '点阵笔 (82)' },
  { value: '83', label: '人脸识别 (83)' },
  { value: '26', label: '分享链接 (26)' },
  { value: '0', label: '其他 (0)' },
];

export const HEADERS_WEB = {
  'university-id': '0',
  'uv-id': '0',
  'X-Client': 'web',
  'Xt-Agent': 'web',
};

export const HEADERS_H5 = {
  xtbz: 'ykt',
  'X-Client': 'h5',
};

export const DEEPSEEK_MODELS = [
  { value: 'deepseek-v4-flash', label: 'deepseek-v4-flash（快，限时随堂题）' },
  { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro（强，复杂计算题）' },
];

export const DEFAULT_SETTINGS = {
  // P1 monitor
  monitorEnabled: true,
  monitorIntervalMin: 0.5,
  notifyOnLesson: true,
  notifyOnProblem: true,
  notifyOnCall: true,
  // P3 auto answer (settings only for now)
  deepseekKey: '',
  deepseekModel: 'deepseek-v4-flash',
  autoAnswerEnabled: false,
  confirmBeforeSubmit: true,
  answerDelaySec: 5,
  // Autonomy: how much the agent may do without asking (risk.js holds the tiers)
  autonomyLevel: 'balanced', // manual | balanced | auto
  autoSubmitTimed: true, // time-critical problems (deadline < ~25s) may auto-submit
  solveLeadSec: 8, // submit N seconds before the deadline for timed problems
  solveTimeoutSec: 20, // DeepSeek request timeout
  // Which homework the agent may solve: only items overlapping class time
  // (user design 2026-10-14), or everything.
  homeworkAutoScope: 'in_class', // in_class | all
  classSchedule: [], // [{weekday:1-7, start:'HH:MM', end:'HH:MM', name}]
  // 刷课（视频学习进度上报）
  studyEnabled: false, // explicit opt-in
  studyPace: 'normal', // normal（按真实节奏）| fast（加速）
  studyIntervalSec: 15, // heartbeat interval in seconds
  studyBatchSize: 50, // heartbeats per request
  checkinMode: 'page', // page（开标签页，最稳）| api（仅接口，轻量）
  // Homework remind-first policy (user requirement 2026-10-14)
  homeworkAutoSubmit: true, // submit near deadline (NOT on detection)
  homeworkSubmitLeadSec: 20, // T-20s window
  homeworkRemindLeadMin: 60, // first heads-up N minutes before deadline
  // Feishu "秘书团" push (group custom-bot webhook)
  feishuWebhookUrl: '',
  feishuPushEnabled: false,
  feishuPushErrors: true,
  // Local relay for two-way commands from the Feishu group (relay/relay.mjs)
  relayEnabled: true,
  relayUrl: 'http://127.0.0.1:8787',
  voiceAlert: false, // extra reminder channel: TTS voice on the page
  // Platform drift detection (动态抓包检查更新提醒)
  driftCheckEnabled: true,
  driftCheckIntervalHours: 6,
  // P4 check-in
  checkinSource: '5',
  autoEnterClassroom: true,
  // Optional location override: some school deployments still validate GPS on
  // check-in. Off by default; the general web build does not need it.
  geoOverrideEnabled: false,
  geoLatitude: 30.557744, // SCU Jiang'an campus centre (OSM node 8242842887)
  geoLongitude: 104.004767,
  geoPlaceName: '',
  geoAccuracy: 20,
};
