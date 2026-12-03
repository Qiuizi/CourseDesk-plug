var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/yuketang/shared/constants.js
var BASE_URL, DEEPSEEK_BASE_URL, ENDPOINTS, WS_OPS, KNOWN_WS_OPS, PROBLEM_TYPES, HEADERS_WEB, HEADERS_H5, DEFAULT_SETTINGS;
var init_constants = __esm({
  "src/yuketang/shared/constants.js"() {
    "use strict";
    BASE_URL = "https://www.yuketang.cn";
    DEEPSEEK_BASE_URL = "https://api.deepseek.com";
    ENDPOINTS = {
      courseList: "/v2/api/web/courses/list?identity=2",
      onLesson: "/api/v3/classroom/on-lesson-upcoming-exam",
      lessonCheckin: "/api/v3/lesson/checkin",
      presentationFetch: "/api/v3/lesson/presentation/fetch",
      presentationActive: "/api/v3/lesson/presentation/active",
      problemDetail: "/api/v3/lesson/problem/detail",
      problemAnswer: "/api/v3/lesson/problem/answer",
      problemRetry: "/api/v3/lesson/problem/retry",
      // 视频学习进度（刷课）：心跳上报 + 进度查询
      videoHeartbeat: "/video-log/heartbeat/",
      videoProgress: "/video-log/get_video_watch_progress"
      // 作业/考试接口族（exercise_get / problem_apply）见 docs/活规格.md 第 9 节，验证后再加入
    };
    WS_OPS = {
      HELLO: "hello",
      UNLOCK_PROBLEM: "unlockproblem",
      EXTEND_TIME: "extendtime",
      CALL_PAUSED: "callpaused",
      LESSON_FINISHED: "lessonfinished",
      FETCH_TIMELINE: "fetchtimeline",
      SHOW_PRESENTATION: "showpresentation",
      PRESENTATION_CREATED: "presentationcreated",
      SLIDE_NAV: "slidenav",
      PROBLEM_INFO: "probleminfo",
      PROBLEM_FINISHED: "problemfinished"
    };
    KNOWN_WS_OPS = Object.values(WS_OPS);
    PROBLEM_TYPES = {
      1: "\u5355\u9009\u9898",
      2: "\u591A\u9009\u9898",
      3: "\u6295\u7968\u9898",
      4: "\u586B\u7A7A\u9898",
      5: "\u4E3B\u89C2\u9898",
      6: "\u5224\u65AD\u9898"
    };
    HEADERS_WEB = {
      "university-id": "0",
      "uv-id": "0",
      "X-Client": "web",
      "Xt-Agent": "web"
    };
    HEADERS_H5 = {
      xtbz: "ykt",
      "X-Client": "h5"
    };
    DEFAULT_SETTINGS = {
      // P1 monitor
      monitorEnabled: true,
      monitorIntervalMin: 0.5,
      notifyOnLesson: true,
      notifyOnProblem: true,
      notifyOnCall: true,
      // P3 auto answer (settings only for now)
      deepseekKey: "",
      deepseekModel: "deepseek-v4-flash",
      autoAnswerEnabled: false,
      confirmBeforeSubmit: true,
      answerDelaySec: 5,
      // Autonomy: how much the agent may do without asking (risk.js holds the tiers)
      autonomyLevel: "balanced",
      // manual | balanced | auto
      autoSubmitTimed: true,
      // time-critical problems (deadline < ~25s) may auto-submit
      solveLeadSec: 8,
      // submit N seconds before the deadline for timed problems
      solveTimeoutSec: 20,
      // DeepSeek request timeout
      // Which homework the agent may solve: only items overlapping class time
      // (user design 2026-10-14), or everything.
      homeworkAutoScope: "in_class",
      // in_class | all
      classSchedule: [],
      // [{weekday:1-7, start:'HH:MM', end:'HH:MM', name}]
      // 刷课（视频学习进度上报）
      studyEnabled: false,
      // explicit opt-in
      studyPace: "normal",
      // normal（按真实节奏）| fast（加速）
      studyIntervalSec: 15,
      // heartbeat interval in seconds
      studyBatchSize: 50,
      // heartbeats per request
      checkinMode: "page",
      // page（开标签页，最稳）| api（仅接口，轻量）
      // Homework remind-first policy (user requirement 2026-10-14)
      homeworkAutoSubmit: true,
      // submit near deadline (NOT on detection)
      homeworkSubmitLeadSec: 20,
      // T-20s window
      homeworkRemindLeadMin: 60,
      // first heads-up N minutes before deadline
      // Feishu "秘书团" push (group custom-bot webhook)
      feishuWebhookUrl: "",
      feishuPushEnabled: false,
      feishuPushErrors: true,
      // Local relay for two-way commands from the Feishu group (relay/relay.mjs)
      relayEnabled: true,
      relayUrl: "http://127.0.0.1:8787",
      voiceAlert: false,
      // extra reminder channel: TTS voice on the page
      // Platform drift detection (动态抓包检查更新提醒)
      driftCheckEnabled: true,
      driftCheckIntervalHours: 6,
      // P4 check-in
      checkinSource: "5",
      autoEnterClassroom: true,
      // Optional location override: some school deployments still validate GPS on
      // check-in. Off by default; the general web build does not need it.
      geoOverrideEnabled: false,
      geoLatitude: 30.557744,
      // SCU Jiang'an campus centre (OSM node 8242842887)
      geoLongitude: 104.004767,
      geoPlaceName: "",
      geoAccuracy: 20
    };
  }
});

// src/yuketang/shared/storage.js
async function getSettings() {
  const stored = await chrome.storage.sync.get("settings");
  return { ...DEFAULT_SETTINGS, ...stored.settings || {} };
}
async function saveSettings(patch) {
  const current = await getSettings();
  await chrome.storage.sync.set({ settings: { ...current, ...patch } });
}
async function getSession(key) {
  const stored = await chrome.storage.session.get(key);
  return stored[key];
}
async function setSession(obj) {
  await chrome.storage.session.set(obj);
}
var init_storage = __esm({
  "src/yuketang/shared/storage.js"() {
    "use strict";
    init_constants();
  }
});

// src/yuketang/background/error-log.js
async function mirrorToRelay(entry) {
  try {
    const stored = await chrome.storage.sync.get("settings");
    const url = (stored.settings?.relayUrl || "http://127.0.0.1:8787").replace(/\/+$/, "");
    if (!stored.settings?.relayEnabled) return;
    await fetch(`${url}/log`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
      signal: AbortSignal.timeout(1500)
    });
  } catch (_) {
  }
}
async function recordError(source, message, detail = "") {
  const entry = {
    at: Date.now(),
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    source: String(source || "unknown"),
    message: String(message || "").slice(0, 300),
    detail: String(detail || "").slice(0, 1500)
  };
  try {
    const stored = await chrome.storage.local.get("errorLog");
    const list = stored.errorLog || [];
    list.unshift(entry);
    await chrome.storage.local.set({ errorLog: list.slice(0, MAX_ENTRIES), errorCount: list.length });
  } catch (err) {
    console.error("[ykt] error-log write failed", err);
  }
  console.error(`[ykt:${entry.source}] ${entry.message}`, entry.detail);
  void mirrorToRelay(entry);
  return entry;
}
async function listErrors() {
  const stored = await chrome.storage.local.get("errorLog");
  return stored.errorLog || [];
}
async function errorCount() {
  const stored = await chrome.storage.local.get("errorCount");
  return stored.errorCount || 0;
}
async function clearErrors() {
  await chrome.storage.local.set({ errorLog: [], errorCount: 0 });
}
var MAX_ENTRIES;
var init_error_log = __esm({
  "src/yuketang/background/error-log.js"() {
    "use strict";
    MAX_ENTRIES = 200;
  }
});

// src/yuketang/background/api-client.js
async function fetchWithRetry(url, init, { retries = 2, timeoutMs = 15e3 } = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      return resp;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastErr || new Error("fetch failed");
}
async function yktFetch(path, { method = "GET", headers = {}, body, useBearer = false, timeoutMs = 15e3, retries = 2, silent = false } = {}) {
  const token = await getSession("bearerToken");
  const finalHeaders = { ...headers };
  if (useBearer && token) finalHeaders.Authorization = `Bearer ${token}`;
  let resp;
  try {
    resp = await fetchWithRetry(
      BASE_URL + path,
      {
        method,
        headers: finalHeaders,
        credentials: "include",
        body: body === void 0 ? void 0 : JSON.stringify(body)
      },
      { retries, timeoutMs }
    );
  } catch (err) {
    if (!silent) await recordError("api", `\u8BF7\u6C42\u5931\u8D25 ${method} ${path}`, String(err));
    return { status: 0, json: null, ok: false, error: String(err) };
  }
  const setAuth = resp.headers.get("Set-Auth");
  if (setAuth) await setSession({ bearerToken: setAuth });
  let json = null;
  try {
    json = await resp.json();
  } catch (_) {
  }
  if (!resp.ok) {
    const authMiss = resp.status === 401 || resp.status === 403;
    if (!silent && !authMiss) {
      await recordError("api", `HTTP ${resp.status} ${method} ${path}`, JSON.stringify(json || "").slice(0, 300));
    }
  }
  return { status: resp.status, json, ok: resp.ok && !!json && json.code === 0 };
}
var api;
var init_api_client = __esm({
  "src/yuketang/background/api-client.js"() {
    "use strict";
    init_constants();
    init_storage();
    init_error_log();
    api = {
      courseList: (opts = {}) => yktFetch(ENDPOINTS.courseList, { headers: HEADERS_WEB, ...opts }),
      onLesson: () => yktFetch(ENDPOINTS.onLesson, { headers: HEADERS_WEB }),
      // BUGFIX: ENDPOINTS.homeworkList is still unverified (docs/活规格.md §9). A bare
      // undefined path made every poll fetch BASE_URL+"undefined" -> "获取作业列表失败".
      // Guard it so an unconfigured endpoint is a no-op instead of an error storm.
      homeworkList: () => ENDPOINTS.homeworkList ? yktFetch(ENDPOINTS.homeworkList, { headers: HEADERS_WEB, retries: 0 }) : Promise.resolve({ status: 0, json: null, ok: false, error: "homework endpoint unverified", unsupported: true }),
      activePresentation: (lessonId) => yktFetch(`${ENDPOINTS.presentationActive}?lessonId=${encodeURIComponent(lessonId)}`, {
        headers: HEADERS_WEB,
        retries: 1
      }),
      problemDetail: (problemId) => yktFetch(`${ENDPOINTS.problemDetail}?problemId=${encodeURIComponent(problemId)}`, { headers: HEADERS_H5, useBearer: true, retries: 0 }),
      // Rain Classroom "attendance" IS entering the classroom: this endpoint is what
      // the official web client calls on page open. Body carries the same `source`
      // fingerprint as the classroom URL (?source=), see reference/lazytool.
      lessonCheckin: (lessonId, classroomId, source = 5) => yktFetch(ENDPOINTS.lessonCheckin, {
        method: "POST",
        headers: HEADERS_H5,
        useBearer: true,
        body: {
          source: Number(source) || 5,
          lessonId,
          ...classroomId ? { classroomId } : {}
        }
      }),
      // ---- video study progress (刷课) ----
      videoHeartbeat: (heartbeats) => fetch(`${BASE_URL}${ENDPOINTS.videoHeartbeat}`, {
        method: "POST",
        headers: { ...HEADERS_WEB, "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ heart_data: heartbeats })
      }).then(async (r) => ({ status: r.status, ok: r.ok, json: await r.json().catch(() => null) })),
      videoProgress: ({ userId, cid, classroomId, cardsId, vUrl, slide, videoType = "ykt_cards" }) => {
        const q = new URLSearchParams({
          user_id: String(userId || ""),
          cid: String(cid || ""),
          video_type: videoType,
          classroom_id: String(classroomId || ""),
          cards_id: String(cardsId || ""),
          v_url: String(vUrl || ""),
          slide: String(slide || "")
        });
        return yktFetch(`${ENDPOINTS.videoProgress}?${q.toString()}`, { headers: HEADERS_WEB, retries: 1 });
      },
      // dt is the server-side "answered at" anchor; helper-auto converts problemId to
      // a number because the server rejects string ids with a generic error.
      answerProblem: (problem, result, dt = Date.now()) => yktFetch(ENDPOINTS.problemAnswer, {
        method: "POST",
        headers: HEADERS_H5,
        useBearer: true,
        body: {
          problemId: Number(problem.problemId) || problem.problemId,
          problemType: Number(problem.problemType) || problem.problemType,
          dt,
          result
        }
      }),
      retryProblem: (problem, result, dt = Date.now()) => yktFetch(ENDPOINTS.problemRetry, {
        method: "POST",
        headers: HEADERS_H5,
        useBearer: true,
        body: { problems: [{ problemId: Number(problem.problemId) || problem.problemId, problemType: Number(problem.problemType) || problem.problemType, dt, result }] }
      })
    };
  }
});

// src/yuketang/background/feishu.js
function feishuConfigured(settings) {
  return !!(settings && settings.feishuPushEnabled && settings.feishuWebhookUrl);
}
async function pushFeishu(title, text, { force = false } = {}) {
  const settings = await getSettings();
  if (!feishuConfigured(settings) && !force) return { ok: false, skipped: true };
  const now = Date.now();
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    pushesInWindow = 0;
  }
  if (pushesInWindow >= MAX_PER_WINDOW) return { ok: false, skipped: true, reason: "rate-limited" };
  pushesInWindow++;
  try {
    const resp = await fetch(settings.feishuWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        msg_type: "text",
        content: { text: `\u3010\u96E8\u8BFE\u5802\u52A9\u624B\u3011${title}
${text}` }
      })
    });
    const json = await resp.json().catch(() => null);
    const code = json ? json.code ?? json.StatusCode ?? json.status_code : void 0;
    if (!resp.ok || code !== void 0 && code !== 0) {
      await recordError("feishu", `webhook \u8FD4\u56DE\u5F02\u5E38 http=${resp.status}`, JSON.stringify(json));
      return { ok: false, status: resp.status, json };
    }
    return { ok: true };
  } catch (err) {
    await recordError("feishu", "webhook \u8BF7\u6C42\u5931\u8D25", String(err));
    return { ok: false, error: String(err) };
  }
}
var windowStart, pushesInWindow, WINDOW_MS, MAX_PER_WINDOW;
var init_feishu = __esm({
  "src/yuketang/background/feishu.js"() {
    "use strict";
    init_storage();
    init_error_log();
    windowStart = 0;
    pushesInWindow = 0;
    WINDOW_MS = 10 * 60 * 1e3;
    MAX_PER_WINDOW = 10;
  }
});

// src/yuketang/shared/schedule.js
function formatSchedule(schedule) {
  const W = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u65E5"];
  return schedule.map((c) => `\u5468${W[(c.weekday - 1 + 7) % 7]} ${c.start}-${c.end} ${c.name}`.trim()).join("\n");
}
function windowsForWeek(tsMs, schedule) {
  const out = [];
  const base = new Date(tsMs);
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const day = new Date(base.getTime() + i * 864e5);
    const wd = day.getDay() === 0 ? 7 : day.getDay();
    for (const c of schedule || []) {
      if (c.weekday !== wd) continue;
      const [sh, sm] = c.start.split(":").map(Number);
      const [eh, em] = c.end.split(":").map(Number);
      const startTs = day.getTime() + sh * 36e5 + sm * 6e4;
      const endTs = day.getTime() + eh * 36e5 + em * 6e4;
      out.push({ startTs, endTs, name: c.name });
    }
  }
  return out.sort((a, b) => a.startTs - b.startTs);
}
function evaluateHomeworkScope(item, schedule, scope = "in_class") {
  if (scope === "all") return { inClass: true, reason: "\u8303\u56F4=\u5168\u90E8\u4F5C\u4E1A" };
  const rows = schedule || [];
  if (rows.length === 0) {
    return { inClass: false, reason: "\u672A\u914D\u7F6E\u8BFE\u8868\uFF0C\u65E0\u6CD5\u5224\u65AD\u662F\u5426\u5728\u4E0A\u8BFE\u65F6\u95F4\u5185" };
  }
  const deadline = Number(item?.deadlineTs || 0);
  if (!deadline) return { inClass: false, reason: "\u65E0\u622A\u6B62\u65F6\u95F4" };
  const open = Number(item?.openTs || 0);
  const windows = windowsForWeek(deadline, rows);
  if (open && open < deadline) {
    const hit2 = windows.find((w) => w.startTs < deadline && w.endTs > open);
    return hit2 ? { inClass: true, reason: "\u4F5C\u4E1A\u7A97\u53E3\u4E0E\u4E0A\u8BFE\u65F6\u95F4\u91CD\u53E0", matchedClass: hit2.name } : { inClass: false, reason: "\u4F5C\u4E1A\u7A97\u53E3\u4E0D\u4E0E\u4EFB\u4F55\u4E0A\u8BFE\u65F6\u95F4\u91CD\u53E0" };
  }
  const hit = windows.find((w) => deadline >= w.startTs && deadline < w.endTs);
  return hit ? { inClass: true, reason: "\u622A\u6B62\u65F6\u95F4\u843D\u5728\u4E0A\u8BFE\u65F6\u95F4\u5185", matchedClass: hit.name } : { inClass: false, reason: "\u622A\u6B62\u65F6\u95F4\u4E0D\u5728\u4E0A\u8BFE\u65F6\u95F4\u5185" };
}
var init_schedule = __esm({
  "src/yuketang/shared/schedule.js"() {
    "use strict";
  }
});

// src/yuketang/shared/classify.js
function classifyClassroomLimit(limitSec) {
  const n = Number(limitSec);
  if (!Number.isFinite(n) || n <= 0) {
    return { timed: false, bucket: TIME_BUCKETS.UNTIMED };
  }
  if (n < 600) return { timed: true, bucket: TIME_BUCKETS.SHORT };
  if (n < 3600) return { timed: true, bucket: TIME_BUCKETS.MEDIUM };
  return { timed: true, bucket: TIME_BUCKETS.LONG };
}
function classifyHomeworkItem(item = {}, now = Date.now()) {
  const type = String(item.type ?? item.exerciseType ?? "").toLowerCase();
  const isExam = SAFETY.EXAM_NEVER_AUTO_ANSWER && (/exam|考试/.test(type) || item.isExam === true);
  const deadline = Number(item.deadlineTs ?? item.ddl ?? item.deadline ?? 0);
  const hoursLeft = deadline > 0 ? (deadline - now) / 36e5 : Infinity;
  if (isExam) {
    return { kind: ITEM_KINDS.EXAM, autoAnswerAllowed: false, reason: "\u8003\u8BD5\uFF1A\u6C38\u4E0D\u81EA\u52A8\u4F5C\u7B54\uFF08\u786C\u89C4\u5219\uFF09" };
  }
  if (deadline > 0 && hoursLeft <= 12) {
    return {
      kind: ITEM_KINDS.QUIZ,
      autoAnswerAllowed: true,
      reason: `\u5C0F\u65F6\u7EA7\u622A\u6B62\uFF08\u5269\u4F59 ${Math.max(0, hoursLeft).toFixed(1)} \u5C0F\u65F6\uFF09\uFF0C\u6309\u968F\u5802\u5C0F\u6D4B\u5904\u7406`
    };
  }
  return { kind: ITEM_KINDS.HOMEWORK, autoAnswerAllowed: true, reason: "\u5929\u7EA7\u622A\u6B62\u4F5C\u4E1A" };
}
var TIME_BUCKETS, SAFETY, ITEM_KINDS;
var init_classify = __esm({
  "src/yuketang/shared/classify.js"() {
    "use strict";
    TIME_BUCKETS = {
      UNTIMED: "untimed",
      // limit <= 0
      SHORT: "short",
      // < 10 min: few-minute timed exercise
      MEDIUM: "medium",
      // 10-60 min
      LONG: "long"
      // >= 1 h
    };
    SAFETY = {
      // Exams are never auto-answered, even with every setting switched on.
      EXAM_NEVER_AUTO_ANSWER: true
    };
    ITEM_KINDS = {
      QUIZ: "quiz",
      // in-class quiz or hours-level exercise: DeepSeek may answer
      HOMEWORK: "homework",
      // day-level deadline: batch answer allowed (soft-gated)
      EXAM: "exam"
      // never auto-answer
    };
  }
});

// src/yuketang/background/deepseek.js
async function callDeepSeek(userPrompt, { systemPrompt = DEFAULT_SYSTEM, jsonMode = true, timeoutSec = 20 } = {}) {
  const settings = await getSettings();
  if (!settings.deepseekKey) return { ok: false, error: "NO_API_KEY" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutSec * 1e3);
  try {
    const resp = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.deepseekKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: settings.deepseekModel || "deepseek-v4-flash",
        temperature: 0.2,
        max_tokens: 1200,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        ...jsonMode ? { response_format: { type: "json_object" } } : {}
      })
    });
    const raw = await resp.text();
    let json = null;
    try {
      json = JSON.parse(raw);
    } catch (_) {
    }
    if (!resp.ok) {
      const detail = JSON.stringify(json || raw).slice(0, 400);
      await recordError("deepseek", `\u63A5\u53E3\u8FD4\u56DE http=${resp.status}`, detail);
      const retryable = resp.status === 429 || resp.status >= 500;
      return { ok: false, error: `HTTP_${resp.status}`, retryable, status: resp.status };
    }
    const message = json?.choices?.[0]?.message || {};
    const text = (message.content || message.reasoning_content || "").trim();
    if (!text) {
      await recordError("deepseek", "\u6A21\u578B\u8FD4\u56DE\u7A7A\u5185\u5BB9", JSON.stringify(json).slice(0, 300));
      return { ok: false, error: "EMPTY_REPLY" };
    }
    return { ok: true, text, raw: json, usage: json.usage || null };
  } catch (err) {
    const aborted = err && err.name === "AbortError";
    await recordError("deepseek", aborted ? `\u8BF7\u6C42\u8D85\u65F6\uFF08${timeoutSec}s\uFF09` : "\u8BF7\u6C42\u5F02\u5E38", String(err));
    return { ok: false, error: aborted ? "TIMEOUT" : "NETWORK", retryable: true };
  } finally {
    clearTimeout(timer);
  }
}
function extractJson(text) {
  if (!text) return null;
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(body);
  } catch (_) {
  }
  const objMatch = body.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      return JSON.parse(objMatch[0]);
    } catch (_) {
    }
  }
  const arrMatch = body.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    try {
      return JSON.parse(arrMatch[0]);
    } catch (_) {
    }
  }
  return null;
}
var DEFAULT_SYSTEM;
var init_deepseek = __esm({
  "src/yuketang/background/deepseek.js"() {
    "use strict";
    init_constants();
    init_storage();
    init_error_log();
    DEFAULT_SYSTEM = `\u4F60\u662F\u4E00\u4E2A\u4E25\u8C28\u7684\u7B54\u9898\u52A9\u624B\u3002\u53EA\u8F93\u51FA JSON\uFF0C\u4E0D\u8981\u4EFB\u4F55\u89E3\u91CA\u6027\u6587\u5B57\u6216 markdown \u4EE3\u7801\u5757\u3002`;
  }
});

// src/yuketang/background/risk.js
function classifyAction(action, ctx = {}) {
  switch (action) {
    case "status":
    case "list":
    case "health":
    case "errors":
    case "solve_only":
      return { level: RISK.L0, needsConfirm: false };
    case "notify":
    case "enter_classroom":
    case "prepare_solve":
    case "solution_only":
      return { level: RISK.L1, needsConfirm: false };
    case "submit_answer":
    case "submit_homework":
      if (ctx.isExam) {
        return { level: RISK.L3, needsConfirm: true, forbidden: true, reason: "\u8003\u8BD5\uFF1A\u6C38\u4E0D\u81EA\u52A8\u4F5C\u7B54\uFF08\u786C\u89C4\u5219\uFF09" };
      }
      return { level: RISK.L2, needsConfirm: true, reason: "\u63D0\u4EA4\u7B54\u6848" };
    case "toggle_settings":
    case "change_safety":
    case "bulk_submit":
      return { level: RISK.L3, needsConfirm: true, reason: "\u9AD8\u98CE\u9669\u64CD\u4F5C" };
    default:
      return { level: RISK.L2, needsConfirm: true, reason: "\u672A\u77E5\u52A8\u4F5C\uFF0C\u9700\u786E\u8BA4" };
  }
}
async function persist() {
  await setSession({ pendingApprovals: listPending() });
}
function listPending() {
  return [...pending.entries()].map(([id, v]) => ({ id, ...v.item }));
}
function requestApproval(item, { timeoutMs = 12e4, onRegistered } = {}) {
  const id = `a${Date.now()}${Math.floor(Math.random() * 100)}`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      void persist();
      resolve({ approved: false, reason: "timeout" });
    }, timeoutMs);
    pending.set(id, { item, resolve, timer });
    void persist();
    try {
      if (typeof onRegistered === "function") onRegistered(id);
    } catch (_) {
    }
    void notifyAll("\u9700\u8981\u4F60\u786E\u8BA4", `${item.title}${item.detail ? "\n" + item.detail : ""}`, "warn");
  }).then((r) => typeof r === "object" ? r.approved : r);
}
function decideApproval(id, approved, answersOverride) {
  const entry = pending.get(id);
  if (!entry) return false;
  clearTimeout(entry.timer);
  pending.delete(id);
  void persist();
  entry.resolve({ approved: !!approved, answers: answersOverride });
  return true;
}
async function denyOrphanApprovals() {
  const stale = await getSession("pendingApprovals") || [];
  if (stale.length) {
    await setSession({ pendingApprovals: [] });
    await notifyAll("\u786E\u8BA4\u5DF2\u5931\u6548", "\u670D\u52A1\u91CD\u542F\u5BFC\u81F4\u5F85\u786E\u8BA4\u9879\u88AB\u81EA\u52A8\u62D2\u7EDD\uFF08\u5B89\u5168\u7B56\u7565\uFF09", "warn");
  }
}
var RISK, pending;
var init_risk = __esm({
  "src/yuketang/background/risk.js"() {
    "use strict";
    init_notifier();
    init_storage();
    RISK = {
      L0: "L0-read",
      L1: "L1-low",
      L2: "L2-medium",
      L3: "L3-high"
    };
    pending = /* @__PURE__ */ new Map();
  }
});

// src/yuketang/background/answer-engine.js
function normalizeProblem(raw, slide = {}) {
  return {
    problemId: String(raw.problemId ?? raw.prob ?? ""),
    problemType: Number(raw.problemType) || 0,
    body: typeof raw.body === "string" ? raw.body : raw.body?.text || "",
    options: Array.isArray(raw.options) ? raw.options.map((o) => ({ key: o.key, value: o.value })) : [],
    blanks: Array.isArray(raw.blanks) ? raw.blanks : [],
    slideImageUrl: slide.cover || slide.thumbnail || null,
    answered: false
  };
}
function extractProblems(presentationJson) {
  const out = {};
  const slides = presentationJson?.data?.slides || [];
  for (const slide of slides) {
    const p = slide?.problem;
    if (!p || p.problemId === void 0 || p.problemId === null) continue;
    const problem = normalizeProblem(p, slide);
    if (problem.problemId) out[problem.problemId] = problem;
  }
  return out;
}
async function cacheProblems(presentationJson) {
  const fresh = extractProblems(presentationJson);
  const ids = Object.keys(fresh);
  if (ids.length === 0) return 0;
  const prev = await getSession("problemCache") || {};
  for (const id of ids) fresh[id].answered = !!(prev[id] && prev[id].answered);
  await setSession({ problemCache: { ...prev, ...fresh } });
  return ids.length;
}
async function getProblem(id) {
  const cache = await getSession("problemCache") || {};
  return cache[String(id)] || null;
}
async function markAnswered(id) {
  const cache = await getSession("problemCache") || {};
  if (cache[id]) {
    cache[id].answered = true;
    await setSession({ problemCache: cache });
  }
}
function buildPrompt(problem) {
  const type = TYPE_NAME[problem.problemType] || "unknown";
  const opts = problem.options.length ? `
\u9009\u9879\uFF1A
${problem.options.map((o) => `${o.key}: ${o.value}`).join("\n")}` : "";
  const blanks = problem.blanks.length ? `
\u586B\u7A7A\u6570\u91CF\uFF1A${problem.blanks.length}\uFF08\u6309\u987A\u5E8F\u7ED9\u51FA\uFF09` : "";
  return [
    `\u9898\u578B\uFF1A${type}\uFF08${PROBLEM_TYPES[problem.problemType] || "\u672A\u77E5"}\uFF09`,
    `\u9898\u5E72\uFF1A
${problem.body || "\uFF08\u9898\u5E72\u53EF\u80FD\u5728\u5E7B\u706F\u7247\u56FE\u7247\u91CC\uFF0C\u6587\u5B57\u7F3A\u5931\uFF0C\u8BF7\u4F9D\u636E\u5DF2\u6709\u4FE1\u606F\u63A8\u65AD\uFF09"}`,
    opts + blanks,
    "",
    "\u4E25\u683C\u8F93\u51FA\u4EE5\u4E0B JSON\uFF08\u4E0D\u8981 markdown \u4EE3\u7801\u5757\u3001\u4E0D\u8981\u591A\u4F59\u6587\u5B57\uFF09\uFF1A",
    '{"target_options":["A"],"blank_answers":["\u7B54\u6848"],"confidence":0.0,"reasoning":"50\u5B57\u5185"}',
    "\u89C4\u5219\uFF1A\u9009\u62E9\u9898\u53EA\u586B\u9009\u9879\u5B57\u6BCD\uFF0C\u591A\u9009\u6309\u5B57\u6BCD\u5347\u5E8F\uFF1B\u586B\u7A7A\u9898\u6BCF\u7A7A\u4E00\u4E2A\u5B57\u7B26\u4E32\u6309\u987A\u5E8F\u653E\u5165 blank_answers\uFF1B\u6295\u7968\u9898\u4EFB\u9009\uFF1Bconfidence \u4E3A\u628A\u63E1\u7A0B\u5EA6 0~1\u3002"
  ].join("\n");
}
function parseAnswerPayload(problem, obj) {
  if (Array.isArray(obj)) return obj.map(String);
  if (!obj || typeof obj !== "object") return null;
  if (problem.problemType === 4 && Array.isArray(obj.blank_answers)) return obj.blank_answers.map(String);
  if (Array.isArray(obj.target_options)) return obj.target_options.map(String).sort();
  if (Array.isArray(obj.blank_answers)) return obj.blank_answers.map(String);
  return null;
}
function requestApprovalWithSurfaces(item) {
  return requestApproval(item, {
    onRegistered: (id) => {
      void sendToPage({
        type: "NOTIFY_CONFIRM",
        requestId: id,
        problemId: item.problemId,
        problemType: item.problemType,
        body: item.body,
        options: item.options,
        answers: item.answers,
        confidence: item.confidence
      });
    }
  });
}
function resolveConfirm(requestId, action, answers) {
  return decideApproval(requestId, action === "submit", answers);
}
async function submitWithPolicy(problem, answers, opts = {}) {
  const settings = await getSettings();
  const verdict = classifyAction(opts.action || "submit_answer", { isExam: !!opts.isExam });
  if (verdict.forbidden) {
    await notifyAll("\u5DF2\u62D2\u7EDD\u6267\u884C", verdict.reason, "warn");
    return { ok: false, reason: verdict.reason };
  }
  const autonomy = settings.autonomyLevel || "balanced";
  const timeCritical = Number.isFinite(opts.secondsLeft) && opts.secondsLeft <= 25;
  let finalAnswers = answers;
  let approved = !!opts.approved;
  if (!approved) {
    if (!verdict.needsConfirm) approved = true;
    else if (autonomy === "auto" && verdict.level === RISK.L2) approved = true;
    else if (autonomy === "balanced" && verdict.level === RISK.L2 && timeCritical && settings.autoSubmitTimed) {
      approved = true;
      await notifyAll("\u9650\u65F6\u81EA\u52A8\u63D0\u4EA4", `${problem.problemId} \u8DDD\u622A\u6B62\u4E0D\u8DB3 ${Math.max(0, Math.round(opts.secondsLeft))} \u79D2\uFF0C\u6309\u7B56\u7565\u81EA\u52A8\u63D0\u4EA4`, "warn");
    } else {
      const decision = await requestApprovalWithSurfaces({
        type: opts.action || "submit_answer",
        problemId: problem.problemId,
        problemType: problem.problemType,
        title: `\u786E\u8BA4\u63D0\u4EA4\u9898\u76EE ${problem.problemId}\uFF1F`,
        detail: `${PROBLEM_TYPES[problem.problemType] || ""} \u7B54\u6848\uFF1A${answers.join(", ")}
\u53EF\u5728\u9875\u9762\u5F39\u7A97\u3001\u63D2\u4EF6\u9762\u677F\u6216\u98DE\u4E66\u7FA4\u91CC\u786E\u8BA4`,
        body: problem.body,
        options: problem.options,
        answers,
        confidence: opts.confidence
      });
      approved = !!decision.approved;
      if (Array.isArray(decision.answers) && decision.answers.length) finalAnswers = decision.answers.map(String);
    }
  }
  if (!approved) {
    await notifyAll("\u5DF2\u53D6\u6D88\u63D0\u4EA4", `\u9898\u76EE ${problem.problemId} \u4FDD\u6301\u672A\u4F5C\u7B54`, "info");
    return { ok: false, reason: "rejected" };
  }
  const resp = await api.answerProblem(problem, finalAnswers);
  if (resp.ok) {
    await markAnswered(problem.problemId);
    await setSession({ pendingAnswer: null });
    await notifyAll(
      "\u63D0\u4EA4\u6210\u529F",
      `${PROBLEM_TYPES[problem.problemType] || ""} ${problem.problemId}\uFF1A${finalAnswers.join(", ")}`,
      "info"
    );
    return { ok: true, answers: finalAnswers };
  }
  await recordError("answer", `\u63D0\u4EA4\u88AB\u670D\u52A1\u5668\u62D2\u7EDD ${problem.problemId}`, JSON.stringify(resp.json || {}));
  await notifyAll("\u63D0\u4EA4\u5931\u8D25", `\u9898\u76EE ${problem.problemId} \u88AB\u670D\u52A1\u5668\u62D2\u7EDD\uFF0C\u8BF7\u624B\u52A8\u4F5C\u7B54`, "warn");
  return { ok: false, reason: "submit_failed" };
}
async function generateSolutionOnly(problem) {
  const settings = await getSettings();
  const reply = await callDeepSeek(
    `${buildPrompt(problem)}

\u8FD9\u662F\u4E3B\u89C2\u9898\uFF1A\u8BF7\u5728 reasoning \u5B57\u6BB5\u7ED9\u51FA\u53EF\u76F4\u63A5\u6284\u5199\u7684\u5B8C\u6574\u7B54\u6848\uFF08300 \u5B57\u4EE5\u5185\uFF09\u3002`,
    { timeoutSec: Math.max(30, settings.solveTimeoutSec) }
  );
  if (!reply.ok) {
    await notifyAll("\u4E3B\u89C2\u9898\u89E3\u6790\u5931\u8D25", `${problem.problemId}\uFF1A${reply.error}`, "warn");
    return;
  }
  const obj = extractJson(reply.text);
  const text = obj && obj.reasoning || reply.text;
  await sendToPage({ type: "NOTIFY_SOLUTION", problemId: problem.problemId, text });
  await notifyAll("\u4E3B\u89C2\u9898\u89E3\u6790\u5DF2\u751F\u6210", `${problem.problemId}\uFF1A\u9898\u76EE\u4E0D\u4F1A\u81EA\u52A8\u63D0\u4EA4\uFF0C\u8BF7\u5BF9\u7167\u6284\u5199`, "info");
}
async function produceAnswer(problem) {
  const settings = await getSettings();
  if (!problem) return { ok: false, message: "\u9898\u76EE\u6570\u636E\u7F3A\u5931" };
  if (problem.problemType === 5) return { ok: false, message: "\u4E3B\u89C2\u9898\u4E0D\u81EA\u52A8\u4F5C\u7B54\uFF0C\u8BF7\u67E5\u770B\u9875\u9762\u89E3\u6790\u6D6E\u7A97" };
  const reply = await callDeepSeek(buildPrompt(problem), { timeoutSec: settings.solveTimeoutSec });
  if (!reply.ok) return { ok: false, errorTitle: "\u5927\u6A21\u578B\u8C03\u7528\u5931\u8D25", message: reply.error };
  const payload = extractJson(reply.text);
  const answers = parseAnswerPayload(problem, payload);
  if (!answers || answers.length === 0) {
    await recordError("answer", `\u6A21\u578B\u56DE\u590D\u65E0\u6CD5\u89E3\u6790\u4E3A\u7B54\u6848\uFF1A${problem.problemId}`, reply.text);
    return { ok: false, errorTitle: "\u7B54\u6848\u89E3\u6790\u5931\u8D25", message: `\u9898\u76EE ${problem.problemId}\uFF0C\u8BF7\u624B\u52A8\u4F5C\u7B54` };
  }
  const confidence = Number(payload?.confidence) || null;
  await setSession({
    pendingAnswer: {
      problemId: problem.problemId,
      answers,
      confidence,
      reasoning: payload?.reasoning || "",
      at: Date.now()
    }
  });
  return { ok: true, answers, confidence, reasoning: payload?.reasoning || "" };
}
async function confirmPending(problemId) {
  const pending2 = await getSession("pendingAnswer");
  if (!pending2 || String(pending2.problemId) !== String(problemId)) {
    return { ok: false, message: `\u6CA1\u6709\u5F85\u786E\u8BA4\u7684\u7B54\u6848\uFF08${problemId}\uFF09\u3002\u5148\u53D1\u300C\u7B54\u6848 ${problemId}\u300D` };
  }
  const problem = await getProblem(problemId);
  if (!problem) return { ok: false, message: `\u9898\u76EE ${problemId} \u6570\u636E\u7F3A\u5931\uFF0C\u65E0\u6CD5\u63D0\u4EA4` };
  if (problem.problemType === 5) return { ok: false, message: "\u4E3B\u89C2\u9898\u6C38\u4E0D\u81EA\u52A8\u63D0\u4EA4" };
  const res = await submitWithPolicy(problem, pending2.answers, {
    action: "submit_answer",
    approved: true
  });
  return { ok: res.ok, message: res.ok ? `\u5DF2\u63D0\u4EA4\u9898\u76EE ${problemId}\uFF1A${res.answers.join(", ")}` : `\u63D0\u4EA4\u5931\u8D25\uFF1A${problemId}` };
}
async function solveProblem(problemId, opts = {}) {
  let problem = await getProblem(problemId);
  if (!problem) {
    try {
      const detail = await api.problemDetail(problemId);
      const raw = detail?.json?.data;
      if (raw) {
        problem = normalizeProblem(raw.problem || raw);
        const cache = await getSession("problemCache") || {};
        await setSession({ problemCache: { ...cache, [problem.problemId]: problem } });
      }
    } catch (_) {
    }
  }
  if (!problem) {
    await recordError("answer", `\u9898\u76EE ${problemId} \u4E0D\u5728\u7F13\u5B58\u4E2D\uFF0C\u65E0\u6CD5\u4F5C\u7B54`);
    await notifyAll("\u65E0\u6CD5\u4F5C\u7B54", `\u9898\u76EE ${problemId} \u6570\u636E\u7F3A\u5931\uFF08\u53EF\u80FD\u662F\u65B0\u9898\u578B\uFF09\uFF0C\u8BF7\u624B\u52A8\u4F5C\u7B54`, "warn");
    return;
  }
  if (problem.problemType === 5) {
    await generateSolutionOnly(problem);
    return;
  }
  if (problem.answered) return;
  const produced = await produceAnswer(problem);
  if (!produced.ok) {
    await notifyAll(produced.errorTitle || "\u81EA\u52A8\u7B54\u9898\u5931\u8D25", produced.message, "warn");
    return;
  }
  await submitWithPolicy(problem, produced.answers, {
    action: "submit_answer",
    secondsLeft: opts.secondsLeft,
    confidence: produced.confidence
  });
}
async function handleUnlock(payload) {
  const settings = await getSettings();
  if (!settings.autoAnswerEnabled) return;
  const id = String(payload.prob ?? payload.problemId ?? "");
  if (!id) return;
  let problem = await getProblem(id);
  if (!problem) {
    await sleep(3e3);
    problem = await getProblem(id);
  }
  if (problem && problem.problemType === 5) {
    void solveProblem(id);
    return;
  }
  const limit = Number(payload.limit);
  const cls = classifyClassroomLimit(limit);
  const delaySec = cls.timed && Number.isFinite(limit) ? Math.max(2, limit - settings.solveLeadSec) : settings.answerDelaySec;
  const delivered = await scheduleOnPage(Date.now() + delaySec * 1e3, {
    kind: "solve",
    problemId: id,
    secondsLeft: cls.timed && Number.isFinite(limit) ? limit - delaySec : void 0
  });
  if (!delivered) {
    setTimeout(() => void solveProblem(id), Math.min(delaySec, 25) * 1e3);
  }
}
var TYPE_NAME, sleep;
var init_answer_engine = __esm({
  "src/yuketang/background/answer-engine.js"() {
    "use strict";
    init_constants();
    init_classify();
    init_api_client();
    init_deepseek();
    init_error_log();
    init_notifier();
    init_risk();
    init_storage();
    TYPE_NAME = {
      1: "single_choice",
      2: "multiple_choice",
      3: "vote",
      4: "fill_blank",
      5: "short_answer",
      6: "judgement"
    };
    sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  }
});

// src/yuketang/background/study.js
function buildHeartbeatEvents(p) {
  const start = p.startTs || Date.now();
  const events = [];
  const seq = { n: 1 };
  const pg = `${p.videoId}_${start}`;
  const add = (et, cp, offsetMs) => {
    events.push({
      ts: String(start + offsetMs),
      i: 20,
      et,
      p: "web",
      t: "ykt_playback",
      u: p.userId,
      c: p.courseId,
      classroomid: p.classroomId,
      lob: "ykt",
      v: p.videoId,
      fp: 0,
      tp: 0,
      d: 0,
      pg,
      n: "ali-cdn.xuetangx.com",
      lesson_id: p.lessonId,
      source: "ks",
      sp: 1,
      sq: seq.n++,
      cp: Math.round(cp * 1e3) / 1e3
    });
  };
  add("loadstart", 0, 0);
  add("loadeddata", 0, 600);
  add("play", 0, 900);
  add("playing", 0, 920);
  add("waiting", 0, 1100);
  add("playing", 0, 1400);
  const interval = Math.max(5, Number(p.intervalSec) || 15);
  let current = interval;
  let offset = 2e3;
  while (current <= p.duration) {
    add("heartbeat", Math.min(current, p.duration), offset);
    current += interval;
    offset += interval * 1e3;
  }
  const beats = events.filter((e) => e.et === "heartbeat");
  if (beats.length === 0 || beats[beats.length - 1].cp < p.duration) {
    add("heartbeat", p.duration, offset);
  }
  return events;
}
function extractVideos(presentationJson) {
  const out = [];
  const slides = presentationJson?.data?.slides || [];
  slides.forEach((slide, slideIndex) => {
    const shapes = slide?.shapes || slide?.shapelist || [];
    shapes.forEach((shape, shapeIndex) => {
      const playUrl = shape?.playurl || shape?.playUrl || shape?.video_url || shape?.url;
      if (!playUrl) return;
      const rawType = shape?.file_type ?? shape?.fileType;
      const duration = Number(shape?.duration ?? shape?.video_length ?? shape?.length ?? 0);
      let isVideo;
      if (rawType !== void 0 && rawType !== null && rawType !== "") {
        isVideo = Number(rawType) === 1;
      } else {
        isVideo = /\.(mp4|m4s|webm|mov)(\?|$)/i.test(playUrl) || duration > 0;
      }
      if (!isVideo) return;
      out.push({
        slideIndex: slideIndex + 1,
        shapeIndex,
        playUrl,
        duration,
        videoId: String(shape?.id ?? shape?.objectid ?? `${slideIndex + 1}_${shapeIndex}`),
        title: shape?.name || slide?.title || `slide-${slideIndex + 1}`
      });
    });
  });
  return out;
}
async function getIdentity() {
  const id = await getSession("yktIdentity") || {};
  return id;
}
async function reportVideoProgress(ctx) {
  const settings = await getSettings();
  const events = buildHeartbeatEvents({
    userId: ctx.userId,
    courseId: ctx.courseId,
    classroomId: ctx.classroomId,
    lessonId: ctx.lessonId,
    videoId: ctx.videoId,
    duration: Math.max(1, Math.round(ctx.duration || 1)),
    intervalSec: settings.studyIntervalSec || 15
  });
  const batchSize = Math.max(1, settings.studyBatchSize || 50);
  const paceDelay = settings.studyPace === "fast" ? 200 : Math.min(3e3, (settings.studyIntervalSec || 15) * 100);
  for (let i = 0; i < events.length; i += batchSize) {
    const chunk = events.slice(i, i + batchSize);
    const resp = await api.videoHeartbeat(chunk);
    if (!resp.ok) {
      await recordError("study", `\u5FC3\u8DF3\u4E0A\u62A5\u5931\u8D25 http=${resp.status}`, JSON.stringify(resp.json || {}).slice(0, 300));
      return { ok: false, sent: i, total: events.length };
    }
    if (i + batchSize < events.length) await sleep2(paceDelay);
  }
  await setSession({ studyLast: { videoId: ctx.videoId, at: Date.now(), lessonId: ctx.lessonId } });
  return { ok: true, sent: events.length };
}
async function runLessonStudy(lesson, { userId } = {}) {
  const settings = await getSettings();
  if (!settings.studyEnabled) return { ok: false, reason: "\u5237\u8BFE\u672A\u5F00\u542F\uFF08\u8BBE\u7F6E\u9875\u5F00\u542F\uFF09" };
  const identity = await getIdentity();
  const uid = userId || identity.userId;
  if (!uid) {
    await recordError("study", "\u7F3A\u5C11 user_id\uFF08\u9875\u9762 Cookie \u672A\u6355\u83B7\uFF09\uFF0C\u65E0\u6CD5\u4E0A\u62A5\u8FDB\u5EA6");
    return { ok: false, reason: "\u7F3A\u5C11 user_id\uFF1A\u8BF7\u6253\u5F00\u4E00\u6B21\u96E8\u8BFE\u5802\u9875\u9762" };
  }
  if (!lesson.presentationId) {
    await recordError("study", `\u7F3A\u5C11 presentationId\uFF0C\u65E0\u6CD5\u62C9\u53D6\u8BFE\u4EF6\uFF08lesson ${lesson.lessonId}\uFF09`);
    return { ok: false, reason: "\u7F3A\u5C11 presentationId" };
  }
  const payload = await yktFetch(
    `${ENDPOINTS.presentationFetch}?presentation_id=${encodeURIComponent(lesson.presentationId)}`,
    { headers: HEADERS_H5, useBearer: true }
  );
  if (!payload || !payload.json || !payload.json.data) {
    await recordError("study", "\u8BFE\u4EF6\u6570\u636E\u62C9\u53D6\u5931\u8D25", JSON.stringify(payload?.json || {}).slice(0, 200));
    return { ok: false, reason: "\u8BFE\u4EF6\u6570\u636E\u62C9\u53D6\u5931\u8D25" };
  }
  const videos = extractVideos(payload.json);
  if (!videos.length) {
    await notifyAll("\u672A\u53D1\u73B0\u89C6\u9891", `${lesson.courseName || lesson.lessonId} \u7684\u8BFE\u4EF6\u91CC\u6CA1\u6709\u53EF\u4E0A\u62A5\u7684\u89C6\u9891`, "info");
    return { ok: true, videos: 0 };
  }
  let done = 0;
  for (const v of videos) {
    if (!v.duration) continue;
    const r = await reportVideoProgress({
      userId: uid,
      courseId: lesson.courseId,
      classroomId: lesson.classroomId,
      lessonId: lesson.lessonId,
      videoId: v.videoId,
      duration: v.duration
    });
    if (r.ok) done++;
  }
  await notifyAll("\u5237\u8BFE\u5B8C\u6210", `${lesson.courseName || ""}\uFF1A\u4E0A\u62A5 ${done}/${videos.length} \u4E2A\u89C6\u9891`, "info");
  return { ok: true, videos: videos.length, done };
}
var sleep2;
var init_study = __esm({
  "src/yuketang/background/study.js"() {
    "use strict";
    init_constants();
    init_api_client();
    init_error_log();
    init_notifier();
    init_storage();
    sleep2 = (ms) => new Promise((r) => setTimeout(r, ms));
  }
});

// src/yuketang/background/health-check.js
function signatureOf(json, status) {
  if (!json || typeof json !== "object") return `http:${status}|non-json`;
  const keys = Object.keys(json).sort().join(",");
  let dataShape = "none";
  if (Array.isArray(json.data)) dataShape = `array[${json.data.length}]`;
  else if (json.data && typeof json.data === "object") dataShape = Object.keys(json.data).sort().join(",");
  return `http:${status}|code:${json.code}|keys:${keys}|data:${dataShape}`;
}
async function runHealthCheck() {
  const settings = await getSettings();
  if (!settings.driftCheckEnabled) return null;
  const probes = {
    courseList: async () => (await api.courseList()).json,
    onLesson: async () => (await api.onLesson()).json,
    homeworkList: async () => (await api.homeworkList()).json
  };
  const current = {};
  for (const [name, fn] of Object.entries(probes)) {
    try {
      const r = await fn();
      current[name] = signatureOf(r, 200);
    } catch (err) {
      current[name] = `error:${String(err).slice(0, 80)}`;
    }
  }
  const stored = await chrome.storage.local.get(BASELINE_KEY);
  if (!stored[BASELINE_KEY]) {
    await chrome.storage.local.set({ [BASELINE_KEY]: { sig: current, at: Date.now() } });
    await setSession({ driftLast: null });
    return null;
  }
  const baseline = stored[BASELINE_KEY];
  const diffs = Object.keys(current).filter((k) => baseline.sig[k] && baseline.sig[k] !== current[k]);
  if (diffs.length === 0) return null;
  const last = await getSession("driftLast") || {};
  const fingerprint = diffs.join(",");
  if (last.fingerprint === fingerprint && Date.now() - (last.at || 0) < 24 * 3600 * 1e3) return diffs;
  await setSession({ driftLast: { fingerprint, diffs, at: Date.now() } });
  await recordError(
    "drift",
    `\u63A5\u53E3\u7ED3\u6784\u53D8\u5316\uFF1A${diffs.join(", ")}`,
    JSON.stringify(
      {
        before: Object.fromEntries(diffs.map((d) => [d, baseline.sig[d]])),
        after: Object.fromEntries(diffs.map((d) => [d, current[d]]))
      },
      null,
      1
    )
  );
  await notifyAll("\u96E8\u8BFE\u5802\u63A5\u53E3\u7591\u4F3C\u66F4\u65B0", `\u7ED3\u6784\u53D8\u5316\uFF1A${diffs.join(", ")}\u3002\u9002\u914D\u5C42\u53EF\u80FD\u9700\u8981\u66F4\u65B0\uFF0C\u8BE6\u89C1\u9519\u8BEF\u65E5\u5FD7\u3002`, "warn");
  return diffs;
}
async function resetBaseline() {
  await chrome.storage.local.remove(BASELINE_KEY);
  await setSession({ driftLast: null });
}
async function noteWsOp(op) {
  if (!op) return false;
  const seen = await getSession("wsOpsSeen") || {};
  if (seen[op]) return false;
  seen[op] = Date.now();
  await setSession({ wsOpsSeen: seen });
  const unknown = !KNOWN_WS_OPS.includes(op);
  if (unknown) {
    await recordError("drift", `\u53D1\u73B0\u672A\u77E5\u7684 WebSocket \u4E8B\u4EF6\uFF1A${op}`, "\u534F\u8BAE\u53EF\u80FD\u5DF2\u66F4\u65B0\uFF0C\u89E3\u6790\u903B\u8F91\u9700\u8865\u5145");
    await notifyAll("\u53D1\u73B0\u65B0\u7684\u8BFE\u5802\u4E8B\u4EF6\u7C7B\u578B", `\u672A\u8BC6\u522B\u7684 WS op\uFF1A${op}\u3002\u53EF\u80FD\u96E8\u8BFE\u5802\u66F4\u65B0\u4E86\u534F\u8BAE\u3002`, "warn");
  }
  return unknown;
}
async function seenWsOps() {
  return await getSession("wsOpsSeen") || {};
}
var BASELINE_KEY;
var init_health_check = __esm({
  "src/yuketang/background/health-check.js"() {
    "use strict";
    init_constants();
    init_api_client();
    init_notifier();
    init_error_log();
    init_storage();
    BASELINE_KEY = "driftBaseline";
  }
});

// src/yuketang/background/relay.js
var relay_exports = {};
__export(relay_exports, {
  pollRelayCommands: () => pollRelayCommands,
  pushToSecretary: () => pushToSecretary,
  relayHealth: () => relayHealth
});
async function baseUrl() {
  const s = await getSettings();
  const raw = (s.relayUrl || "http://127.0.0.1:8787").replace(/\/+$/, "");
  return raw;
}
async function relayHealth() {
  const s = await getSettings();
  if (!s.relayEnabled) return { ok: false, disabled: true };
  try {
    const resp = await fetch(`${await baseUrl()}/health`, { signal: AbortSignal.timeout(2e3) });
    const json = await resp.json().catch(() => null);
    return { ok: !!(json && json.ok), queued: json?.queued, lastError: json?.lastError };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}
async function pushToSecretary(text) {
  const s = await getSettings();
  if (!s.relayEnabled) return { ok: false, skipped: true };
  try {
    const resp = await fetch(`${await baseUrl()}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: String(text).slice(0, 3500) }),
      signal: AbortSignal.timeout(4e3)
    });
    const json = await resp.json().catch(() => null);
    return { ok: !!(json && json.ok) };
  } catch (err) {
    await recordError("relay", "\u63A8\u9001\u5931\u8D25\uFF08\u4E2D\u7EE7\u672A\u8FD0\u884C\uFF1F\uFF09", String(err));
    return { ok: false, error: String(err) };
  }
}
async function statusText() {
  const s = await getSettings();
  const onLesson = await getSession("onLesson") || [];
  const hw = await getSession("homeworkItems") || [];
  const last = await getSession("lastWsEvent");
  const cache = await getSession("problemCache") || {};
  const errors = await getSession("errorCount") || 0;
  const pending2 = await getSession("pendingAnswer");
  return [
    "\u3010\u96E8\u8BFE\u5802 Agent \u72B6\u6001\u3011",
    `\u81EA\u52A8\u8FDB\u8BFE\u5802\uFF1A${s.autoEnterClassroom ? "\u5F00" : "\u5173"}\u3000\u81EA\u52A8\u7B54\u9898\uFF1A${s.autoAnswerEnabled ? "\u5F00" : "\u5173"}`,
    `\u6B63\u5728\u4E0A\u8BFE\uFF1A${onLesson.length ? onLesson.map((i) => i.courseName || i.lessonId).join("\u3001") : "\u65E0"}`,
    `\u4F5C\u4E1A/\u8003\u8BD5\uFF1A${hw.length ? hw.map((i) => `${i.title}(${i.kind})`).join("\u3001") : "\u65E0"}`,
    `\u7F13\u5B58\u9898\u76EE\uFF1A${Object.keys(cache).length} \u9053`,
    `\u5F85\u786E\u8BA4\u7B54\u6848\uFF1A${pending2 ? `${pending2.problemId} \u2192 ${pending2.answers.join(",")}` : "\u65E0"}`,
    `\u6700\u8FD1\u4E8B\u4EF6\uFF1A${last ? last.op : "\u65E0"}`,
    `\u9519\u8BEF\u6570\uFF1A${errors}`
  ].join("\n");
}
async function handleCommand(text) {
  const raw = String(text || "").trim();
  if (!raw) return;
  const [cmdRaw, ...rest] = raw.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const arg = rest[0];
  try {
    if (["\u72B6\u6001", "status", "\u4F60\u597D", "hi", "\u5728\u5417"].includes(cmd)) {
      return pushToSecretary(await statusText());
    }
    if (["\u5E2E\u52A9", "help", "?", "\uFF1F"].includes(cmd)) {
      return pushToSecretary(HELP);
    }
    if (["\u4F5C\u4E1A", "hw", "homework"].includes(cmd)) {
      const hw = await getSession("homeworkItems") || [];
      const apiOk = await getSession("homeworkApiOk");
      const body = hw.length ? hw.map(
        (i) => `\xB7 ${i.title}\uFF5C${i.kind}\uFF5C${i.inClass ? `\u4E0A\u8BFE\u65F6\u95F4\u5185${i.matchedClass ? `(${i.matchedClass})` : ""}` : "\u4E0D\u5728\u4E0A\u8BFE\u65F6\u95F4\u5185\xB7\u53EA\u63D0\u9192"}\uFF5C${i.deadline ? new Date(i.deadline).toLocaleString("zh-CN") : "\u622A\u6B62\u672A\u77E5"}`
      ).join("\n") : "\uFF08\u6682\u65E0\u4F5C\u4E1A\u8BB0\u5F55\uFF09";
      return pushToSecretary(`\u3010\u4F5C\u4E1A/\u8003\u8BD5\u3011\u63A5\u53E3${apiOk ? "\u6B63\u5E38" : "\u672A\u9A8C\u8BC1"}
${body}`);
    }
    if (["\u5237\u8BFE", "study", "\u770B\u89C6\u9891"].includes(cmd)) {
      const s = await getSettings();
      if (!s.studyEnabled) return pushToSecretary("\u5237\u8BFE\u672A\u5F00\u542F\u3002\u8BF7\u5728\u63D2\u4EF6\u8BBE\u7F6E\u9875\u52FE\u9009\u300C\u5237\u8BFE\uFF08\u89C6\u9891\u8FDB\u5EA6\u4E0A\u62A5\uFF09\u300D\u540E\u518D\u8BD5\u3002");
      const onLesson = await getSession("onLesson") || [];
      const targets = arg ? onLesson.filter((i) => String(i.courseName || "").includes(arg)) : onLesson;
      if (!targets.length) return pushToSecretary(`\u6CA1\u6709\u627E\u5230\u6B63\u5728\u4E0A\u7684\u8BFE\u7A0B${arg ? `\uFF08\u5173\u952E\u8BCD\uFF1A${arg}\uFF09` : ""}\u3002\u5237\u8BFE\u9700\u8981\u8BFE\u5728\u8FDB\u884C\u4E2D\u3002`);
      if (targets.length > 1 && !arg) {
        return pushToSecretary(
          `\u6709\u591A\u95E8\u8BFE\u5728\u4E0A\uFF0C\u8BF7\u6307\u5B9A\u5173\u952E\u8BCD\uFF1A
${targets.map((i) => `\xB7 ${i.courseName}`).join("\n")}`
        );
      }
      const lesson = targets[0];
      await pushToSecretary(`\u5F00\u59CB\u5237\u8BFE\uFF1A${lesson.courseName}\uFF08\u6309${s.studyPace === "fast" ? "\u52A0\u901F" : "\u6B63\u5E38"}\u8282\u594F\uFF09`);
      const active = await api.activePresentation(lesson.lessonId);
      const presentationId = active?.json?.data?.presentation || active?.json?.data?.presentationId || active?.json?.presentation;
      if (!presentationId) {
        return pushToSecretary("\u62FF\u4E0D\u5230 presentationId\uFF08\u63A5\u53E3\u5F85\u9A8C\u8BC1\uFF09\uFF0C\u8BF7\u5728\u8BFE\u5802\u9875\u9762\u624B\u52A8\u64AD\u653E\u4E00\u6B21\u518D\u8BD5");
      }
      const r = await runLessonStudy({ ...lesson, presentationId });
      return pushToSecretary(
        r.ok ? `\u5237\u8BFE\u5B8C\u6210\uFF1A${r.done || 0}/${r.videos || 0} \u4E2A\u89C6\u9891\u5DF2\u4E0A\u62A5\u8FDB\u5EA6` : `\u5237\u8BFE\u672A\u5B8C\u6210\uFF1A${r.reason || "\u672A\u77E5\u539F\u56E0"}`
      );
    }
    if (["\u8FDB\u5EA6", "progress"].includes(cmd)) {
      const last = await getSession("studyLast");
      return pushToSecretary(
        last ? `\u6700\u8FD1\u4E0A\u62A5\uFF1Avideo ${last.videoId}\uFF08lesson ${last.lessonId}\uFF09` : "\u8FD8\u6CA1\u6709\u4E0A\u62A5\u8FC7\u89C6\u9891\u8FDB\u5EA6"
      );
    }
    if (["\u8BFE\u8868", "schedule", "timetable"].includes(cmd)) {
      const s = await getSettings();
      const rows = s.classSchedule || [];
      const body = rows.length ? formatSchedule(rows) : '\uFF08\u672A\u914D\u7F6E\u8BFE\u8868\uFF0C\u4F5C\u4E1A\u7684"\u4E0A\u8BFE\u65F6\u95F4\u5185"\u5224\u5B9A\u4F1A\u4FDD\u5B88\u8DF3\u8FC7\uFF09';
      return pushToSecretary(
        `\u3010\u8BFE\u8868\u3011\u8303\u56F4\uFF1A${s.homeworkAutoScope === "all" ? "\u5168\u90E8\u4F5C\u4E1A" : "\u53EA\u505A\u4E0A\u8BFE\u65F6\u95F4\u5185\u7684\u4F5C\u4E1A"}
${body}`
      );
    }
    if (["\u7B54\u6848", "answer", "\u7B54"].includes(cmd) && arg) {
      const problem = await getProblem(arg);
      if (!problem) {
        return pushToSecretary(`\u6CA1\u6709\u627E\u5230\u9898\u76EE ${arg}\uFF08\u53EF\u80FD\u4E0D\u662F\u968F\u5802\u9898\uFF0C\u6216\u8BFE\u4EF6\u6570\u636E\u5C1A\u672A\u6355\u83B7\uFF09`);
      }
      await pushToSecretary(`\u6B63\u5728\u89E3\u9898 ${arg}\u2026`);
      const r = await produceAnswer(problem);
      if (!r.ok) return pushToSecretary(`\u3010\u9898\u76EE ${arg}\u3011${r.message}`);
      return pushToSecretary(
        [
          `\u3010\u9898\u76EE ${arg}\u3011${PROBLEM_TYPES[problem.problemType] || ""}\u3000\u7F6E\u4FE1\u5EA6 ${r.confidence ?? "?"}`,
          `\u7B54\u6848\uFF1A${r.answers.join(", ")}`,
          r.reasoning ? `\u7406\u7531\uFF1A${r.reasoning}` : "",
          `\u8981\u63D0\u4EA4\u5C31\u53D1\uFF1A\u786E\u8BA4 ${arg}`
        ].filter(Boolean).join("\n")
      );
    }
    if (["\u786E\u8BA4", "\u63D0\u4EA4", "submit", "confirm"].includes(cmd) && arg) {
      const res = await confirmPending(arg);
      return pushToSecretary(res.message);
    }
    if (["\u5F85\u786E\u8BA4", "\u5F85\u529E", "pending", "approvals"].includes(cmd)) {
      const list = listPending();
      if (!list.length) return pushToSecretary("\u5F53\u524D\u6CA1\u6709\u5F85\u786E\u8BA4\u7684\u64CD\u4F5C");
      const body = list.map((a) => `\xB7 ${a.id}\uFF5C${a.title}`).join("\n");
      return pushToSecretary(`\u3010\u5F85\u786E\u8BA4\u3011
${body}
\u6279\u51C6\uFF1A\u6279\u51C6 <id>\u3000\u62D2\u7EDD\uFF1A\u62D2\u7EDD <id>`);
    }
    if (["\u6279\u51C6", "approve", "\u540C\u610F"].includes(cmd) && arg) {
      const ok = decideApproval(arg, true);
      return pushToSecretary(ok ? `\u5DF2\u6279\u51C6 ${arg}` : `\u627E\u4E0D\u5230\u5F85\u786E\u8BA4\u9879 ${arg}`);
    }
    if (["\u62D2\u7EDD", "reject", "\u53D6\u6D88"].includes(cmd) && arg) {
      const ok = decideApproval(arg, false);
      return pushToSecretary(ok ? `\u5DF2\u62D2\u7EDD ${arg}` : `\u627E\u4E0D\u5230\u5F85\u786E\u8BA4\u9879 ${arg}`);
    }
    if (["\u68C0\u67E5", "health", "\u6F02\u79FB"].includes(cmd)) {
      const diffs = await runHealthCheck();
      return pushToSecretary(
        diffs ? `\u3010\u5065\u5EB7\u68C0\u67E5\u3011\u53D1\u73B0\u7ED3\u6784\u53D8\u5316\uFF1A${diffs.join(", ")}\uFF08\u9002\u914D\u5C42\u53EF\u80FD\u9700\u66F4\u65B0\uFF09` : "\u3010\u5065\u5EB7\u68C0\u67E5\u3011\u7ED3\u6784\u4E0E\u57FA\u7EBF\u4E00\u81F4"
      );
    }
    if (["\u9519\u8BEF", "errors", "log"].includes(cmd)) {
      const errs = await listErrors();
      const body = errs.slice(0, 5).map((e) => `\xB7 [${e.source}] ${e.message}`).join("\n");
      return pushToSecretary(`\u3010\u6700\u8FD1\u9519\u8BEF\u3011
${body || "\uFF08\u65E0\uFF09"}`);
    }
    return pushToSecretary(`\u672A\u77E5\u547D\u4EE4\u300C${cmdRaw}\u300D\u3002
${HELP}`);
  } catch (err) {
    await recordError("relay", `\u547D\u4EE4\u5904\u7406\u5931\u8D25\uFF1A${raw.slice(0, 30)}`, String(err && err.stack || err));
    return pushToSecretary(`\u547D\u4EE4\u6267\u884C\u51FA\u9519\uFF1A${String(err).slice(0, 200)}`);
  }
}
async function pollRelayCommands() {
  const s = await getSettings();
  if (!s.relayEnabled) return 0;
  let payload;
  try {
    const resp = await fetch(`${await baseUrl()}/commands`, { signal: AbortSignal.timeout(4e3) });
    payload = await resp.json();
  } catch (_) {
    await setSession({ relayConnected: false });
    return 0;
  }
  const commands = payload && payload.commands || [];
  if (commands.length) await setSession({ relayConnected: true, relayLastCommandAt: Date.now() });
  else await setSession({ relayConnected: true });
  for (const cmd of commands) {
    await handleCommand(cmd.text);
  }
  return commands.length;
}
var HELP;
var init_relay = __esm({
  "src/yuketang/background/relay.js"() {
    "use strict";
    init_constants();
    init_schedule();
    init_api_client();
    init_answer_engine();
    init_study();
    init_health_check();
    init_risk();
    init_error_log();
    init_storage();
    HELP = `\u96E8\u8BFE\u5802 Agent \u547D\u4EE4\uFF1A
\u72B6\u6001 / status \u2014 \u5F53\u524D\u72B6\u6001\u6458\u8981
\u4F5C\u4E1A / hw \u2014 \u4F5C\u4E1A\u4E0E\u8003\u8BD5\u5217\u8868
\u7B54\u6848 <\u9898\u76EEid> \u2014 \u7ACB\u5373\u89E3\u9898\u5E76\u628A\u7B54\u6848\u53D1\u5230\u7FA4\u91CC\uFF08\u4E0D\u63D0\u4EA4\uFF09
\u786E\u8BA4 <\u9898\u76EEid> \u2014 \u63D0\u4EA4\u4E0A\u6B21\u7684\u7B54\u6848\uFF08\u53D7\u5B89\u5168\u89C4\u5219\u7EA6\u675F\uFF0C\u8003\u8BD5\u6C38\u4E0D\u81EA\u52A8\u63D0\u4EA4\uFF09
\u5F85\u786E\u8BA4 \u2014 \u5217\u51FA\u5F85\u4F60\u786E\u8BA4\u7684\u64CD\u4F5C
\u6279\u51C6 <id> / \u62D2\u7EDD <id> \u2014 \u786E\u8BA4\u6216\u62D2\u7EDD\u5F85\u529E
\u68C0\u67E5 / health \u2014 \u7ACB\u5373\u505A\u63A5\u53E3\u5065\u5EB7\u68C0\u67E5
\u5237\u8BFE [\u8BFE\u7A0B\u540D] \u2014 \u4E0A\u62A5\u89C6\u9891\u5B66\u4E60\u8FDB\u5EA6\uFF08\u9700\u5148\u5728\u8BBE\u7F6E\u91CC\u5F00\u542F\uFF09
\u8FDB\u5EA6 \u2014 \u67E5\u770B\u6700\u8FD1\u4E00\u6B21\u4E0A\u62A5
\u9519\u8BEF / errors \u2014 \u6700\u8FD1\u9519\u8BEF
\u5E2E\u52A9 / help \u2014 \u672C\u8BF4\u660E`;
  }
});

// src/yuketang/background/notifier.js
function notify(title, message) {
  try {
    chrome.notifications.create(`ykt-${Date.now()}`, {
      type: "basic",
      // FIX: 'basic' notifications REQUIRE iconUrl, otherwise create() throws and
      // the desktop reminder is silently dropped. This was a real cause of
      // "reminders not showing up".
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title,
      message,
      priority: 2
    });
  } catch (_) {
  }
}
function setBadge(text) {
  chrome.action.setBadgeText({ text: text || "" });
  chrome.action.setBadgeBackgroundColor({ color: "#4F46E5" });
}
async function yuketangTabs() {
  try {
    return await chrome.tabs.query({ url: "*://*.yuketang.cn/*" });
  } catch (_) {
    return [];
  }
}
async function sendPageNotice(title, message, level = "info", voice = false) {
  const tabs = await yuketangTabs();
  for (const tab of tabs) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "NOTIFY_PAGE", title, message, level, voice });
    } catch (_) {
    }
  }
  return tabs.length;
}
async function sendToPage(message) {
  const tabs = await yuketangTabs();
  for (const tab of tabs) {
    try {
      await chrome.tabs.sendMessage(tab.id, message);
      return true;
    } catch (_) {
    }
  }
  return false;
}
async function scheduleOnPage(fireAt, payload) {
  return sendToPage({ type: "SCHEDULE_AT", fireAt, payload });
}
async function notifyAll(title, message, level = "info") {
  notify(title, message);
  const settings = await getSettings();
  await sendPageNotice(title, message, level, settings.voiceAlert);
  if (settings.feishuPushEnabled && settings.feishuWebhookUrl) await pushFeishu(title, message);
  if (settings.relayEnabled) {
    try {
      const relay = await Promise.resolve().then(() => (init_relay(), relay_exports));
      await relay.pushToSecretary(`\u3010${title}\u3011${message}`);
    } catch (_) {
    }
  }
}
var init_notifier = __esm({
  "src/yuketang/background/notifier.js"() {
    "use strict";
    init_storage();
    init_feishu();
  }
});

// src/xxt/shared/constants.ts
var API, ACTIVE_TYPE_SIGN, ACTIVE_STATUS_ONGOING, DEFAULT_LOCATION, STORAGE_KEYS, LIMITS;
var init_constants2 = __esm({
  "src/xxt/shared/constants.ts"() {
    "use strict";
    API = {
      /** 课程列表：返回 courseId / classId / cpi */
      courseList: "https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&rss=1",
      /** 课程活动列表（v2）：返回 activeList，含签到/作业等任务 */
      activeList: (courseId, classId) => `https://mobilelearn.chaoxing.com/v2/apis/active/student/activelist?fid=0&courseId=${courseId}&classId=${classId}&showNotStartedActive=0`,
      /** 活动详情：位置签到的 locationText/lat/lng、手势/签到码的 signcode */
      activeInfo: (activeId) => `https://mobilelearn.chaoxing.com/v2/apis/active/getPPTActiveInfo?activeId=${activeId}`,
      /** 预签到：部分账号签到前必须调用，失败时兜底重试 */
      preSign: (p) => `https://mobilelearn.chaoxing.com/newsign/preSign?courseId=${p.courseId}&classId=${p.classId}&activePrimaryId=${p.activeId}&general=1&sys=1&ls=1&appType=15&uid=${p.uid}&ut=s`,
      /** 签到执行（通用 + 位置 + 手势/签到码） */
      sign: "https://mobilelearn.chaoxing.com/pptSign/stuSignajax",
      /** 作业任务列表（HTML 页，解析未交状态与剩余时间） */
      workTaskList: (p) => `https://mooc1-api.chaoxing.com/work/task-list?courseId=${p.courseId}&classId=${p.classId}&cpi=${p.cpi}`
    };
    ACTIVE_TYPE_SIGN = /* @__PURE__ */ new Set([0, 2, 74]);
    ACTIVE_STATUS_ONGOING = 1;
    DEFAULT_LOCATION = {
      locationText: "\u56DB\u5DDD\u5927\u5B66\u6C5F\u5B89\u6821\u533A",
      latitude: "30.5560",
      longitude: "103.9890"
    };
    STORAGE_KEYS = {
      config: "xxt.config",
      logs: "xxt.logs",
      signedIds: "xxt.signedIds",
      notifiedWorkIds: "xxt.notifiedWorkIds",
      notifyThrottle: "xxt.notifyThrottle",
      lastRound: "xxt.lastRound",
      breaker: "xxt.breaker"
    };
    LIMITS = {
      logRingSize: 500,
      notifyThrottleMs: 10 * 60 * 1e3,
      // 同类通知 10 分钟节流
      fetchTimeoutMs: 15e3,
      courseConcurrency: 3,
      courseJitterMs: [300, 800],
      breakerThreshold: 3,
      // 连续失败 3 轮熔断
      breakerCooldownMin: 30
    };
  }
});

// src/xxt/shared/log.ts
var log_exports = {};
__export(log_exports, {
  exportLogs: () => exportLogs,
  getLogs: () => getLogs,
  log: () => log,
  logError: () => logError,
  logInfo: () => logInfo,
  logWarn: () => logWarn
});
async function log(level, msg, data) {
  const entry = { ts: Date.now(), level, msg, data: safe(data) };
  buffer.push(entry);
  if (buffer.length > LIMITS.logRingSize) buffer = buffer.slice(-LIMITS.logRingSize);
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.logs]: buffer });
  } catch {
  }
}
async function getLogs() {
  if (buffer.length) return buffer;
  const stored = await chrome.storage.local.get(STORAGE_KEYS.logs);
  buffer = stored[STORAGE_KEYS.logs] || [];
  return buffer;
}
function exportLogs() {
  return JSON.stringify({ exportedAt: (/* @__PURE__ */ new Date()).toISOString(), logs: buffer }, null, 2);
}
function safe(data) {
  if (data === void 0) return void 0;
  try {
    return JSON.parse(JSON.stringify(data, (_k, v) => typeof v === "bigint" ? String(v) : v));
  } catch {
    return String(data);
  }
}
var buffer, logInfo, logWarn, logError;
var init_log = __esm({
  "src/xxt/shared/log.ts"() {
    "use strict";
    init_constants2();
    buffer = [];
    logInfo = (msg, data) => log("info", msg, data);
    logWarn = (msg, data) => log("warn", msg, data);
    logError = (msg, data) => log("error", msg, data);
  }
});

// src/yuketang/shared/protocol.js
var MSG = {
  GET_STATUS: "GET_STATUS",
  GET_SETTINGS: "GET_SETTINGS",
  SET_MONITOR: "SET_MONITOR",
  TEST_NOTIFY: "TEST_NOTIFY",
  TEST_FEISHU: "TEST_FEISHU",
  TEST_RELAY: "TEST_RELAY",
  GET_ERRORS: "GET_ERRORS",
  CLEAR_ERRORS: "CLEAR_ERRORS",
  RUN_HEALTH: "RUN_HEALTH",
  RESET_BASELINE: "RESET_BASELINE",
  CONFIRM_RESULT: "CONFIRM_RESULT",
  APPROVAL_DECISION: "APPROVAL_DECISION",
  LIST_APPROVALS: "LIST_APPROVALS",
  PAGE_ERROR: "PAGE_ERROR",
  AUTH_TOKEN: "AUTH_TOKEN",
  IDENTITY: "IDENTITY",
  PAGE_READY: "PAGE_READY",
  CONTENT_LOADED: "CONTENT_LOADED",
  WS_EVENT: "WS_EVENT",
  WS_SEND_LOG: "WS_SEND_LOG",
  PRESENTATION_DATA: "PRESENTATION_DATA",
  PAGE_TIMER_FIRED: "PAGE_TIMER_FIRED"
};

// src/yuketang/background/index.js
init_constants();
init_api_client();

// src/yuketang/background/monitor.js
init_constants();
init_api_client();
init_notifier();
init_storage();
async function openClassroom(lessonId, source) {
  const url = `${BASE_URL}/lesson/fullscreen/v3/${lessonId}?source=${encodeURIComponent(source || "5")}`;
  try {
    await chrome.tabs.create({ url, active: true });
    return true;
  } catch (_) {
    return false;
  }
}
function extractItems(json) {
  if (!json || json.code !== 0) return [];
  const d = json.data || {};
  const list = d.onLessonClassrooms || d.onLessonClassroads || d.result || (Array.isArray(d) ? d : []);
  return Array.isArray(list) ? list : [];
}
async function pollOnLesson() {
  const settings = await getSettings();
  if (!settings.monitorEnabled) {
    setBadge("");
    return;
  }
  let items = [];
  const r = await api.onLesson();
  if (!r.ok || !r.json) {
    const wasLoggedIn = await getSession("loggedIn") ?? null;
    if (r.status === 401 || r.status === 403) await setSession({ loggedIn: false });
    else if (wasLoggedIn === null) await setSession({ loggedIn: false });
    return;
  }
  await setSession({ loggedIn: true });
  items = extractItems(r.json);
  const seeded = await getSession("monitorSeeded");
  const prevIds = await getSession("onLessonIds") || [];
  const ids = items.map((i) => String(i.lessonId));
  if (seeded) {
    const fresh = items.filter((i) => !prevIds.includes(String(i.lessonId)));
    for (const item of fresh) {
      if (settings.notifyOnLesson) {
        notify("\u8BFE\u7A0B\u5F00\u59CB", `${item.courseName || ""} - ${item.classroomName || ""}`.replace(/^ - $/, ""));
      }
      if (settings.autoEnterClassroom && item.lessonId) {
        if (settings.checkinMode === "api") {
          const r2 = await api.lessonCheckin(item.lessonId, item.classroomId, settings.checkinSource);
          if (r2.ok) {
            notify("\u5DF2\u7B7E\u5230\uFF08\u63A5\u53E3\uFF09", `${item.courseName || ""} \u8FDB\u5165\u8BFE\u5802\u6210\u529F`);
          } else {
            notify("\u63A5\u53E3\u7B7E\u5230\u5931\u8D25", "\u5DF2\u56DE\u9000\u4E3A\u6253\u5F00\u8BFE\u5802\u9875\u9762");
            await openClassroom(item.lessonId, settings.checkinSource);
          }
        } else {
          await openClassroom(item.lessonId, settings.checkinSource);
        }
      }
    }
  } else {
    await setSession({ monitorSeeded: true });
  }
  await setSession({ onLessonIds: ids, onLesson: items });
  setBadge(items.length > 0 ? String(items.length) : "");
}
async function startMonitorLoop() {
  const settings = await getSettings();
  await chrome.alarms.create("ykt-poll", {
    periodInMinutes: Math.max(0.5, Number(settings.monitorIntervalMin) || 0.5)
  });
  await pollOnLesson();
}

// src/yuketang/background/index.js
init_notifier();

// src/yuketang/background/homework-watcher.js
init_constants();
init_classify();
init_schedule();
init_storage();
init_notifier();
function extractItems2(json) {
  if (!json) return [];
  const d = json.data ?? json;
  const list = d.list || d.homework || d.homeworks || d.items || d.exercises || (Array.isArray(d) ? d : []);
  return Array.isArray(list) ? list : [];
}
function pickDeadline(item) {
  const candidates = [item.deadline, item.ddl, item.end_time, item.endTime, item.close_time, item.due_at];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n > 1e12 ? n : n * 1e3;
  }
  return 0;
}
function pickOpenTime(item) {
  const candidates = [item.open_time, item.openTime, item.start_time, item.startTime, item.available_from];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n > 1e12 ? n : n * 1e3;
  }
  return 0;
}
var pickTitle = (item) => item.title || item.name || item.exercise_name || "\u672A\u547D\u540D\u4F5C\u4E1A";
var pickId = (item) => String(item.leaf_id ?? item.id ?? item.exercise_id ?? pickTitle(item));
var KIND_LABEL = {
  [ITEM_KINDS.EXAM]: "\u8003\u8BD5",
  [ITEM_KINDS.QUIZ]: "\u5C0F\u65F6\u7EA7\u4F5C\u4E1A\uFF08\u6309\u5C0F\u6D4B\u5904\u7406\uFF09",
  [ITEM_KINDS.HOMEWORK]: "\u8BFE\u540E\u4F5C\u4E1A"
};
function fmtLeft(ms) {
  if (!Number.isFinite(ms)) return "\u622A\u6B62\u65F6\u95F4\u672A\u77E5";
  if (ms <= 0) return "\u5DF2\u622A\u6B62";
  const min = Math.round(ms / 6e4);
  if (min < 60) return `\u5269 ${min} \u5206\u949F`;
  if (min < 60 * 48) return `\u5269 ${(min / 60).toFixed(1)} \u5C0F\u65F6`;
  return `\u5269 ${(min / 1440).toFixed(1)} \u5929`;
}
async function pollHomework() {
  const settings = await getSettings();
  const now = Date.now();
  if (!ENDPOINTS.homeworkList) {
    await setSession({ homeworkApiOk: false, homeworkItems: [] });
    return;
  }
  let items = [];
  let apiOk = false;
  try {
    const resp = await fetch(BASE_URL + ENDPOINTS.homeworkList, {
      headers: HEADERS_WEB,
      credentials: "include"
    });
    if (resp.ok) {
      const json = await resp.json();
      items = extractItems2(json);
      apiOk = true;
    }
  } catch (_) {
  }
  const prev = await getSession("homeworkState") || {};
  const seeded = await getSession("homeworkSeeded");
  const current = items.map((raw) => {
    const id = pickId(raw);
    const deadline = pickDeadline(raw);
    const openTs = pickOpenTime(raw);
    const cls = classifyHomeworkItem(raw, now);
    const scopeVerdict = evaluateHomeworkScope(
      { deadlineTs: deadline, openTs },
      settings.classSchedule,
      settings.homeworkAutoScope
    );
    return {
      id,
      title: pickTitle(raw),
      deadline,
      openTs,
      kind: cls.kind,
      reason: cls.reason,
      autoAnswerAllowed: cls.autoAnswerAllowed && scopeVerdict.inClass,
      inClass: scopeVerdict.inClass,
      scopeReason: scopeVerdict.reason,
      matchedClass: scopeVerdict.matchedClass || null,
      firstSeenAt: prev[id]?.firstSeenAt || now,
      reminded: !!prev[id]?.reminded,
      leadReminded: !!prev[id]?.leadReminded,
      submitScheduled: !!prev[id]?.submitScheduled
    };
  });
  if (seeded) {
    for (const it of current) {
      if (!it.reminded) {
        it.reminded = true;
        const label = KIND_LABEL[it.kind] || "\u4F5C\u4E1A";
        const left = it.deadline ? fmtLeft(it.deadline - now) : "";
        const plan = it.inClass ? `\u5728\u4E0A\u8BFE\u65F6\u95F4\u5185\uFF08${it.matchedClass || "\u5339\u914D\u8BFE\u7A0B"}\uFF09\uFF0C\u5230\u671F\u6309\u81EA\u52A8\u7B54\u9898\u6D41\u7A0B\u5904\u7406` : `${it.scopeReason}\uFF0C\u53EA\u63D0\u9192\u4E0D\u81EA\u52A8\u4F5C\u7B54`;
        notify(`\u53D1\u73B0${label}`, `${it.title}${left ? `\uFF08${left}\uFF09` : ""}`);
        await sendPageNotice(
          `${label}\uFF1A${it.title}`,
          `${left ? left + " \xB7 " : ""}${it.reason}\u3002${plan}\u3002\u68C0\u6D4B\u5230\u540E\u4E0D\u4F1A\u7ACB\u5373\u63D0\u4EA4\uFF0C\u5230\u622A\u6B62\u524D ${settings.homeworkSubmitLeadSec} \u79D2\u6216\u4F60\u786E\u8BA4\u540E\u624D\u63D0\u4EA4\u3002`,
          it.kind === ITEM_KINDS.EXAM ? "warn" : "info",
          settings.voiceAlert
        );
      }
      if (!it.deadline) continue;
      const remaining = it.deadline - now;
      if (!it.leadReminded && remaining <= settings.homeworkRemindLeadMin * 6e4 && remaining > 0) {
        it.leadReminded = true;
        notify("\u4F5C\u4E1A\u4E34\u8FD1\u622A\u6B62", `${it.title}\uFF08${fmtLeft(remaining)}\uFF09`);
        await sendPageNotice(`\u4E34\u8FD1\u622A\u6B62\uFF1A${it.title}`, fmtLeft(remaining), "warn", settings.voiceAlert);
      }
      const leadMs = settings.homeworkSubmitLeadSec * 1e3;
      if (settings.homeworkAutoSubmit && it.inClass && it.kind !== ITEM_KINDS.EXAM && it.autoAnswerAllowed && !it.submitScheduled && remaining <= leadMs + 3e4 && remaining > -5e3) {
        it.submitScheduled = true;
        const scheduled = await scheduleOnPage(Math.max(now, it.deadline - leadMs), {
          kind: "homework-deadline",
          id: it.id,
          title: it.title
        });
        if (!scheduled) {
          notify("\u622A\u6B62\u5728\u5373", `${it.title} \u5373\u5C06\u622A\u6B62\uFF0C\u8BF7\u7ACB\u5373\u624B\u52A8\u5904\u7406`);
        }
      }
    }
  } else if (apiOk) {
    await setSession({ homeworkSeeded: true });
  }
  const nextState = {};
  for (const it of current) {
    nextState[it.id] = {
      firstSeenAt: it.firstSeenAt,
      reminded: it.reminded,
      leadReminded: it.leadReminded,
      submitScheduled: it.submitScheduled
    };
  }
  await setSession({ homeworkState: nextState, homeworkItems: current, homeworkApiOk: apiOk });
}
async function onDeadlineReached(payload) {
  const settings = await getSettings();
  notify("\u622A\u6B62\u524D " + settings.homeworkSubmitLeadSec + " \u79D2", `${payload.title}\uFF1A\u73B0\u5728\u63D0\u4EA4\u6216\u786E\u8BA4\u63D0\u4EA4`);
  await sendPageNotice(
    `\u622A\u6B62\u5728\u5373\uFF1A${payload.title}`,
    `\u5DF2\u5230\u63D0\u4EA4\u7A97\u53E3\uFF08\u622A\u6B62\u524D ${settings.homeworkSubmitLeadSec} \u79D2\uFF09\u3002\u81EA\u52A8\u7B54\u9898\u5F15\u64CE\u4E0A\u7EBF\u540E\u5C06\u81EA\u52A8\u63D0\u4EA4\uFF1B\u5F53\u524D\u8BF7\u624B\u52A8\u786E\u8BA4\u3002`,
    "warn",
    settings.voiceAlert
  );
}

// src/yuketang/background/index.js
init_answer_engine();
init_health_check();
init_error_log();
init_feishu();
init_relay();
init_risk();
init_storage();
var HEALTH_ALARM = "ykt-health";
var POLL_ALARM = "ykt-poll";
var RELAY_ALARM = "ykt-relay";
async function runPollers() {
  try {
    await pollOnLesson();
  } catch (err) {
    await recordError("monitor", "\u5728\u8BFE\u8F6E\u8BE2\u5F02\u5E38", String(err));
  }
  try {
    await pollHomework();
  } catch (err) {
    await recordError("homework", "\u4F5C\u4E1A\u8F6E\u8BE2\u5F02\u5E38", String(err));
  }
}
async function runHealth() {
  try {
    await runHealthCheck();
  } catch (err) {
    await recordError("drift", "\u5065\u5EB7\u68C0\u67E5\u5F02\u5E38", String(err));
  }
}
async function ensureAlarms() {
  const settings = await getSettings();
  await chrome.alarms.create(POLL_ALARM, {
    periodInMinutes: Math.max(0.5, Number(settings.monitorIntervalMin) || 0.5)
  });
  await chrome.alarms.create(HEALTH_ALARM, {
    periodInMinutes: Math.max(1, (Number(settings.driftCheckIntervalHours) || 6) * 60)
  });
  await chrome.alarms.create(RELAY_ALARM, { periodInMinutes: 0.5 });
}
chrome.runtime.onInstalled.addListener(async () => {
  await ensureAlarms();
  await denyOrphanApprovals();
  await runPollers();
  await runHealth();
});
chrome.runtime.onStartup.addListener(() => {
  void denyOrphanApprovals();
  void ensureAlarms();
  void startMonitorLoop();
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL_ALARM) runPollers();
  else if (alarm.name === HEALTH_ALARM) runHealth();
  else if (alarm.name === RELAY_ALARM) pollRelayCommands();
});
self.addEventListener("unhandledrejection", (ev) => {
  void recordError("sw", "\u672A\u5904\u7406\u7684 Promise \u62D2\u7EDD", String(ev.reason && ev.reason.stack || ev.reason));
});
self.addEventListener("error", (ev) => {
  void recordError("sw", `\u811A\u672C\u9519\u8BEF\uFF1A${ev.message}`, `${ev.filename}:${ev.lineno}`);
});
async function getStatus() {
  const settings = await getSettings();
  let loggedIn = await getSession("loggedIn");
  let courses = await getSession("lastCourses");
  if (loggedIn === void 0 || loggedIn === null) {
    try {
      const r = await api.courseList({ silent: true });
      loggedIn = !!(r.json && r.json.code === 0);
      courses = loggedIn ? r.json.data : null;
      await setSession({ loggedIn, lastCourses: courses });
    } catch (_) {
      loggedIn = false;
    }
  }
  const problemCache = await getSession("problemCache") || {};
  return {
    loggedIn,
    courses,
    onLesson: await getSession("onLesson") || [],
    lastWsEvent: await getSession("lastWsEvent"),
    lastPresentation: await getSession("lastPresentation"),
    homeworkItems: await getSession("homeworkItems") || [],
    homeworkApiOk: await getSession("homeworkApiOk") ?? null,
    monitorEnabled: settings.monitorEnabled,
    autoAnswerEnabled: settings.autoAnswerEnabled,
    feishuConfigured: !!(settings.feishuPushEnabled && settings.feishuWebhookUrl),
    driftLast: await getSession("driftLast"),
    wsOpsSeen: Object.keys(await seenWsOps()),
    cachedProblems: Object.keys(problemCache).length,
    errorCount: await errorCount(),
    relay: await relayHealth(),
    pendingApprovals: listPending(),
    autonomyLevel: settings.autonomyLevel,
    voiceAlert: settings.voiceAlert
  };
}
async function handleWsEvent(msg) {
  const data = msg.data;
  if (typeof data !== "string") return;
  let json;
  try {
    json = JSON.parse(data);
  } catch (_) {
    return;
  }
  if (!json || !json.op) return;
  await setSession({ lastWsEvent: { op: json.op, at: Date.now() } });
  await noteWsOp(json.op);
  const settings = await getSettings();
  const problem = json.problem || {};
  switch (json.op) {
    case WS_OPS.UNLOCK_PROBLEM: {
      const limit = Number(problem.limit);
      if (settings.notifyOnProblem) {
        await notifyAll(
          "\u65B0\u9898\u76EE\u89E3\u9501",
          limit > 0 ? `\u9650\u65F6 ${limit} \u79D2\uFF0C\u8BF7\u6CE8\u610F\u4F5C\u7B54` : "\u8BF7\u6CE8\u610F\u4F5C\u7B54",
          "info"
        );
      }
      void handleUnlock(problem);
      break;
    }
    case WS_OPS.EXTEND_TIME:
      if (settings.notifyOnProblem) {
        await notifyAll("\u9898\u76EE\u5EF6\u65F6", `\u7B54\u9898\u65F6\u95F4\u5EF6\u957F ${problem.extend || "?"} \u79D2`, "info");
      }
      break;
    case WS_OPS.CALL_PAUSED:
      if (settings.notifyOnCall) {
        const who = `${json.name || ""} ${json.sid || ""}`.trim();
        await notifyAll("\u968F\u673A\u70B9\u540D", who ? `\u9009\u4E2D\uFF1A${who}` : "\u6709\u540C\u5B66\u88AB\u968F\u673A\u70B9\u540D", "warn");
      }
      break;
    case WS_OPS.LESSON_FINISHED:
      await notifyAll("\u4E0B\u8BFE", "\u672C\u8282\u8BFE\u5DF2\u7ED3\u675F", "info");
      break;
    default:
      break;
  }
}
var YKT_MSG_TYPES = new Set(Object.values(MSG));
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !YKT_MSG_TYPES.has(msg.type)) return false;
  (async () => {
    try {
      switch (msg.type) {
        case MSG.GET_STATUS:
          sendResponse(await getStatus());
          break;
        case MSG.GET_SETTINGS:
          sendResponse({ ok: true, settings: await getSettings() });
          break;
        case MSG.SET_MONITOR: {
          await saveSettings({ monitorEnabled: !!msg.enabled });
          if (msg.enabled) await runPollers();
          else {
            setBadge("");
            await setSession({ onLessonIds: [], onLesson: [] });
          }
          sendResponse({ ok: true });
          break;
        }
        case MSG.TEST_NOTIFY: {
          const s = await getSettings();
          notify("\u6D4B\u8BD5\u901A\u77E5", "\u8FD9\u662F\u684C\u9762\u901A\u77E5");
          await sendPageNotice("\u9875\u9762\u5F39\u7A97\u6D4B\u8BD5", "\u8FD9\u662F\u96E8\u8BFE\u5802\u9875\u9762\u5185\u7684\u63D0\u9192\u5F39\u7A97", "info", s.voiceAlert);
          if (s.feishuPushEnabled && s.feishuWebhookUrl) await pushFeishu("\u6D4B\u8BD5\u63A8\u9001", "\u79D8\u4E66\u56E2\u901A\u9053\u6B63\u5E38", { force: true });
          sendResponse({ ok: true });
          break;
        }
        case MSG.TEST_FEISHU: {
          const r = await pushFeishu("\u6D4B\u8BD5\u63A8\u9001", "\u96E8\u8BFE\u5802\u52A9\u624B \u2192 \u79D8\u4E66\u56E2\uFF0C\u901A\u9053\u6B63\u5E38\u3002", { force: true });
          if (!r.ok && !r.skipped) await recordError("feishu", "\u6D4B\u8BD5\u63A8\u9001\u5931\u8D25", JSON.stringify(r));
          sendResponse(r);
          break;
        }
        case MSG.TEST_RELAY: {
          sendResponse(await relayHealth());
          break;
        }
        case MSG.GET_ERRORS:
          sendResponse({ ok: true, errors: await listErrors() });
          break;
        case MSG.CLEAR_ERRORS:
          await clearErrors();
          sendResponse({ ok: true });
          break;
        case MSG.RUN_HEALTH:
          sendResponse({ ok: true, diffs: await runHealthCheck() });
          break;
        case MSG.RESET_BASELINE:
          await resetBaseline();
          sendResponse({ ok: true });
          break;
        case MSG.LIST_APPROVALS:
          sendResponse({ ok: true, approvals: listPending() });
          break;
        case MSG.APPROVAL_DECISION:
          sendResponse({ ok: decideApproval(msg.id, !!msg.approved, msg.answers) });
          break;
        case MSG.PAGE_TIMER_FIRED: {
          const payload = msg.payload || {};
          if (payload.kind === "solve") await solveProblem(payload.problemId, { secondsLeft: payload.secondsLeft });
          else await onDeadlineReached(payload);
          sendResponse({ ok: true });
          break;
        }
        case MSG.CONFIRM_RESULT:
          sendResponse({ ok: resolveConfirm(msg.requestId, msg.action, msg.answers) });
          break;
        case MSG.IDENTITY:
          await setSession({
            yktIdentity: {
              userId: msg.userId || (await getSession("yktIdentity"))?.userId || null,
              classroomId: msg.classroomId || null,
              at: Date.now()
            }
          });
          sendResponse({ ok: true });
          break;
        case MSG.AUTH_TOKEN:
          if (msg.token) await setSession({ bearerToken: msg.token });
          sendResponse({ ok: true });
          break;
        case MSG.PAGE_READY:
        case MSG.CONTENT_LOADED:
          await setSession({ hookReady: true, lastPageUrl: msg.url });
          sendResponse({ ok: true });
          break;
        case MSG.PAGE_ERROR:
          await recordError("page", msg.message || "\u9875\u9762\u811A\u672C\u5F02\u5E38", msg.detail || "");
          sendResponse({ ok: true });
          break;
        case MSG.WS_EVENT:
          await handleWsEvent(msg);
          sendResponse({ ok: true });
          break;
        case MSG.WS_SEND_LOG:
          await setSession({ lastWsSend: { data: String(msg.data).slice(0, 500), at: Date.now() } });
          sendResponse({ ok: true });
          break;
        case MSG.PRESENTATION_DATA: {
          const count = await cacheProblems(msg.json);
          await setSession({
            lastPresentation: { url: msg.url, at: Date.now(), problemCount: count }
          });
          sendResponse({ ok: true, problemCount: count });
          break;
        }
        default:
          break;
      }
    } catch (err) {
      await recordError("router", `\u5904\u7406 ${msg && msg.type} \u5931\u8D25`, String(err && err.stack || err));
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true;
});

// src/xxt/shared/config.ts
init_constants2();
var DEFAULT_CONFIG = {
  killSwitch: false,
  autoSign: true,
  notifyHomework: true,
  pollMinutes: 2,
  relayUrl: "http://127.0.0.1:8788",
  webhookUrl: "",
  ...DEFAULT_LOCATION
};
async function getConfig() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.config);
  return { ...DEFAULT_CONFIG, ...stored[STORAGE_KEYS.config] || {} };
}

// src/xxt/core/monitor.ts
init_constants2();

// src/xxt/core/api.ts
init_constants2();
init_log();
var ApiError = class extends Error {
  constructor(msg, status) {
    super(msg);
    this.status = status;
  }
};
async function fetchWithTimeout(url, init) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), LIMITS.fetchTimeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, credentials: "include" });
  } finally {
    clearTimeout(timer);
  }
}
async function getJson(url) {
  const resp = await fetchWithTimeout(url, { headers: { Accept: "application/json, text/plain, */*" } });
  const text = await resp.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError(`\u54CD\u5E94\u975E JSON\uFF08HTTP ${resp.status}\uFF09: ${text.slice(0, 120)}`, resp.status);
  }
  return json;
}
async function getText(url) {
  const resp = await fetchWithTimeout(url);
  return resp.text();
}
async function getCourses() {
  const json = await getJson(API.courseList);
  const found = [];
  const seen = /* @__PURE__ */ new Set();
  walk(json, (obj) => {
    const courseId = str(obj.courseId ?? obj.courseid);
    const classId = str(obj.classId ?? obj.clazzid ?? obj.clazzId);
    if (!courseId || !classId) return;
    const cpi = str(obj.cpi) || "0";
    const key = `${courseId}:${classId}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({
      courseId,
      classId,
      cpi,
      name: str(obj.name ?? obj.courseName ?? obj.coursename) || `\u8BFE\u7A0B${courseId}`
    });
  });
  if (!found.length) {
    await logWarn("\u8BFE\u7A0B\u5217\u8868\u89E3\u6790\u4E3A\u7A7A", { raw: clip(json) });
  }
  return found;
}
async function getActiveList(course) {
  const json = await getJson(API.activeList(course.courseId, course.classId));
  const list = pickArray(json, ["activeList", "list", "data"]);
  const items = [];
  for (const raw of list) {
    const id = str(raw.id ?? raw.activeId ?? raw.activePrimaryId);
    const activeType = num(raw.activeType ?? raw.type);
    if (!id) continue;
    items.push({
      id,
      title: str(raw.nameOne ?? raw.name ?? raw.title) || `\u6D3B\u52A8${id}`,
      activeType,
      status: num(raw.status),
      courseId: course.courseId,
      classId: course.classId,
      courseName: course.name
    });
  }
  return items;
}
async function getActiveInfo(activeId) {
  const json = await getJson(API.activeInfo(activeId));
  const data = json && typeof json === "object" && "data" in json && json.data && typeof json.data === "object" ? json.data : json || {};
  return {
    signcode: str(data.signcode ?? data.signCode),
    locationText: str(data.locationText ?? data.location ?? data.address),
    locationLatitude: str(data.locationLatitude ?? data.latitude),
    locationLongitude: str(data.locationLongitude ?? data.longitude),
    uid: str(data.uid ?? data.fid),
    raw: json
  };
}
async function getWorkList(course) {
  const html = await getText(API.workTaskList(course));
  const items = [];
  const liBlocks = html.split(/<li[\s>]/i).slice(1);
  for (const block of liBlocks) {
    const refMatch = block.match(/taskrefId["=]?[^0-9]*?(\d{4,})/i) || block.match(/workId["=]?[^0-9]*?(\d{4,})/i);
    const workId = refMatch ? refMatch[1] : "";
    if (!workId) continue;
    const statusMatch = block.match(/(未交|已完成|待批阅|已提交|未开始)/);
    const leftMatch = block.match(/剩余[^<>\s][^<>]*/) || block.match(/class="fr"[^>]*>([^<]+)/);
    const titleMatch = block.match(/<p[^>]*>([^<]{2,80})<\/p>/) || block.match(/title="([^"]{2,80})"/);
    items.push({
      workId,
      title: titleMatch ? decodeEntities(titleMatch[1]).trim() : `\u4F5C\u4E1A${workId}`,
      statusText: statusMatch ? statusMatch[1] : "\u672A\u77E5",
      leftTimeText: leftMatch ? decodeEntities(leftMatch[0].replace(/^class="fr"[^>]*>/, "")).trim() : "",
      courseName: course.name
    });
  }
  return items;
}
function parseLeftHours(text) {
  if (!text) return null;
  const d = text.match(/(\d+)\s*天/);
  const h = text.match(/(\d+)\s*小时/);
  const m = text.match(/(\d+)\s*分钟/);
  const minutes = (d ? parseInt(d[1], 10) * 1440 : 0) + (h ? parseInt(h[1], 10) * 60 : 0) + (m ? parseInt(m[1], 10) : 0);
  return minutes > 0 ? minutes / 60 : null;
}
function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, visit));
    return;
  }
  const obj = node;
  visit(obj);
  for (const v of Object.values(obj)) walk(v, visit);
}
function pickArray(json, keys) {
  const found = [];
  walk(json, (obj) => {
    for (const k of keys) {
      const v = obj[k];
      if (Array.isArray(v)) {
        found.push(...v);
        return;
      }
    }
  });
  return found;
}
function str(v) {
  if (v === null || v === void 0) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  return "";
}
function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : -1;
}
function clip(v) {
  try {
    return JSON.stringify(v).slice(0, 500);
  } catch {
    return "<unserializable>";
  }
}
function decodeEntities(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ");
}

// src/xxt/core/sign.ts
init_constants2();
init_log();
async function executeSign(active, cfg, uidHint) {
  let info;
  try {
    info = await getActiveInfo(active.id);
  } catch (err) {
    await logWarn(`\u7B7E\u5230[${active.title}] \u8BE6\u60C5\u83B7\u53D6\u5931\u8D25\uFF0C\u4ECD\u5C1D\u8BD5\u76F4\u63A5\u7B7E`, { err: String(err) });
    info = void 0;
  }
  const params = new URLSearchParams({
    activeId: active.id,
    address: info?.locationText || cfg.locationText,
    latitude: info?.locationLatitude || cfg.latitude,
    longitude: info?.locationLongitude || cfg.longitude,
    fid: "0",
    appType: "15",
    ifTiJiao: "1"
  });
  if (info?.signcode) params.set("code", info.signcode);
  const first = await postSign(params);
  if (first === "success") {
    await logInfo(`\u7B7E\u5230\u6210\u529F[${active.courseName}] ${active.title}`);
    return { ok: true, kind: "success", detail: active.title };
  }
  const uid = uidHint || info?.uid || "";
  if (uid) {
    try {
      await fetch(API.preSign({ courseId: active.courseId, classId: active.classId, activeId: active.id, uid }), {
        credentials: "include"
      });
      const retry = await postSign(params);
      if (retry === "success") {
        await logInfo(`\u7B7E\u5230\u6210\u529F(preSign \u515C\u5E95)[${active.courseName}] ${active.title}`);
        return { ok: true, kind: "success", detail: active.title };
      }
    } catch (err) {
      await logWarn(`\u7B7E\u5230[${active.title}] preSign \u515C\u5E95\u5F02\u5E38`, { err: String(err) });
    }
  }
  await logWarn(`\u7B7E\u5230\u5931\u8D25[${active.courseName}] ${active.title}`, { resp: first.slice(0, 200) });
  return { ok: false, kind: "failed", detail: first.slice(0, 120) };
}
async function postSign(params) {
  try {
    const resp = await fetch(API.sign, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
      body: params.toString()
    });
    return (await resp.text()).trim();
  } catch (err) {
    return `network-error: ${String(err).slice(0, 100)}`;
  }
}
function looksManual(resp) {
  return /二维码|滑块|验证|拍照|人脸|频繁|refuse/i.test(resp);
}
var SIGN_MANUAL_HINT = "\u68C0\u6D4B\u5230\u9700\u4EBA\u5DE5\u5904\u7406\u7684\u7B7E\u5230\uFF08\u4E8C\u7EF4\u7801/\u6ED1\u5757/\u62CD\u7167/\u9A8C\u8BC1\uFF09\u3002\u8BF7\u624B\u52A8\u5B8C\u6210\uFF0C\u63D2\u4EF6\u4E0D\u4F1A\u4EE3\u7B7E\u3002";

// src/xxt/core/homework.ts
init_constants2();
init_log();

// src/xxt/notify.ts
init_constants2();
init_log();
var memoryThrottle = /* @__PURE__ */ new Map();
async function notify2(key, title, text, cfg) {
  const now = Date.now();
  if (memoryThrottle.get(key) && now - memoryThrottle.get(key) < LIMITS.notifyThrottleMs) {
    return;
  }
  memoryThrottle.set(key, now);
  const full = `\u3010\u5B66\u4E60\u901A\u52A9\u624B\u3011${title}
${text}`;
  try {
    const resp = await fetch(`${cfg.relayUrl.replace(/\/$/, "")}/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: `\u3010\u5B66\u4E60\u901A\u52A9\u624B\u3011${title}`, text })
    });
    if (resp.ok) {
      await logInfo(`\u901A\u77E5\u5DF2\u63A8\u9001(relay): ${title}`);
      return;
    }
    await logWarn(`relay \u8FD4\u56DE ${resp.status}\uFF0C\u5C1D\u8BD5 webhook \u515C\u5E95`);
  } catch {
    await logWarn("relay \u4E0D\u53EF\u8FBE\uFF0C\u5C1D\u8BD5 webhook \u515C\u5E95");
  }
  if (cfg.webhookUrl) {
    try {
      const resp = await fetch(cfg.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ msg_type: "text", content: { text: full } })
      });
      if (resp.ok) {
        await logInfo(`\u901A\u77E5\u5DF2\u63A8\u9001(webhook): ${title}`);
        return;
      }
      await logWarn(`webhook \u8FD4\u56DE ${resp.status}`);
    } catch (err) {
      await logWarn("webhook \u63A8\u9001\u5F02\u5E38", { err: String(err) });
    }
  }
  await logError("\u901A\u77E5\u63A8\u9001\u5931\u8D25\uFF08relay \u4E0E webhook \u5747\u4E0D\u53EF\u7528\uFF09", { title, text: full });
}

// src/xxt/core/homework.ts
async function getNotifiedWorkIds() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.notifiedWorkIds);
  return new Set(stored[STORAGE_KEYS.notifiedWorkIds] || []);
}
async function addNotifiedWorkIds(ids) {
  if (!ids.length) return;
  const cur = await getNotifiedWorkIds();
  ids.forEach((i) => cur.add(i));
  await chrome.storage.local.set({
    [STORAGE_KEYS.notifiedWorkIds]: [...cur].slice(-500)
  });
}
async function checkHomework(courses, cfg) {
  if (!cfg.notifyHomework) return [];
  const notified = await getNotifiedWorkIds();
  const freshIds = [];
  const pending2 = [];
  for (let i = 0; i < courses.length; i += LIMITS.courseConcurrency) {
    const batch = courses.slice(i, i + LIMITS.courseConcurrency);
    const results = await Promise.all(
      batch.map(async (c) => {
        try {
          return await getWorkList(c);
        } catch (err) {
          await logWarn(`\u4F5C\u4E1A\u5217\u8868\u83B7\u53D6\u5931\u8D25[${c.name}]`, { err: String(err) });
          return [];
        }
      })
    );
    results.flat().forEach((w) => pending2.push(w));
    if (i + LIMITS.courseConcurrency < courses.length) await jitter();
  }
  for (const w of pending2) {
    if (w.statusText !== "\u672A\u4EA4") continue;
    const isNew = !notified.has(w.workId);
    const hours = parseLeftHours(w.leftTimeText);
    const dueSoon = hours !== null && hours < 24;
    if (isNew) {
      freshIds.push(w.workId);
      const dueLine = dueSoon ? `
\u23F0 \u5269\u4F59 ${w.leftTimeText}\uFF08\u4E0D\u8DB3 24 \u5C0F\u65F6\uFF09` : "";
      await notify2(
        `hw-new-${w.workId}`,
        `\u65B0\u4F5C\u4E1A\uFF1A${w.courseName}`,
        `\u300A${w.title}\u300B\u672A\u4EA4${dueLine}`,
        cfg
      );
    } else if (dueSoon) {
      await notify2(
        `hw-due-${w.workId}`,
        `\u4F5C\u4E1A\u4E34\u8FD1\u622A\u6B62\uFF1A${w.courseName}`,
        `\u300A${w.title}\u300B\u5269\u4F59 ${w.leftTimeText}\uFF0C\u5C3D\u5FEB\u5B8C\u6210\u3002`,
        cfg
      );
    }
  }
  await addNotifiedWorkIds(freshIds);
  await logInfo(`\u4F5C\u4E1A\u5DE1\u68C0\u5B8C\u6210\uFF1A${pending2.length} \u9879\uFF0C\u672A\u4EA4 ${pending2.filter((w) => w.statusText === "\u672A\u4EA4").length}`);
  return pending2;
}
function jitter() {
  const [lo, hi] = LIMITS.courseJitterMs;
  const ms = lo + Math.random() * (hi - lo);
  return new Promise((r) => setTimeout(r, ms));
}

// src/xxt/core/monitor.ts
init_log();
async function getSignedIds() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.signedIds);
  return new Set(stored[STORAGE_KEYS.signedIds] || []);
}
async function addSignedId(id) {
  const cur = await getSignedIds();
  cur.add(id);
  await chrome.storage.local.set({ [STORAGE_KEYS.signedIds]: [...cur].slice(-500) });
}
async function jitter2() {
  const [lo, hi] = LIMITS.courseJitterMs;
  return new Promise((r) => setTimeout(r, lo + Math.random() * (hi - lo)));
}
async function runRound(cfg) {
  const startedAt = Date.now();
  const result = {
    startedAt,
    finishedAt: 0,
    courses: 0,
    signAttempted: 0,
    signSucceeded: 0,
    signManual: 0,
    breakerTripped: false
  };
  try {
    const courses = await getCourses();
    result.courses = courses.length;
    if (!courses.length) {
      await handleFailure("\u8BFE\u7A0B\u5217\u8868\u4E3A\u7A7A\uFF08\u767B\u5F55\u6001\u53EF\u80FD\u5931\u6548\uFF09", cfg, result);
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
            await notify2(`sign-seen-${a.id}`, `\u53D1\u73B0\u7B7E\u5230\uFF1A${a.courseName}`, `\u300A${a.title}\u300B\u8FDB\u884C\u4E2D\uFF08\u81EA\u52A8\u7B7E\u5230\u5DF2\u5173\u95ED\uFF0C\u8BF7\u624B\u52A8\u5904\u7406\uFF09`, cfg);
            continue;
          }
          const outcome = await executeSign(a, cfg, "");
          if (outcome.ok && outcome.kind === "success") {
            result.signSucceeded++;
            signed.add(a.id);
            await addSignedId(a.id);
            await notify2(`sign-ok-${a.id}`, `\u7B7E\u5230\u6210\u529F\uFF1A${a.courseName}`, `\u300A${a.title}\u300B\u2705`, cfg);
          } else if (!outcome.ok) {
            const manual = looksManual(outcome.detail);
            if (manual) {
              result.signManual++;
              await notify2(`sign-manual-${a.id}`, `\u9700\u624B\u52A8\u7B7E\u5230\uFF1A${a.courseName}`, `${SIGN_MANUAL_HINT}
\u300A${a.title}\u300B
\u54CD\u5E94\uFF1A${outcome.detail}`, cfg);
            } else {
              await notify2(`sign-fail-${a.id}`, `\u7B7E\u5230\u5931\u8D25\uFF1A${a.courseName}`, `\u300A${a.title}\u300B
\u54CD\u5E94\uFF1A${outcome.detail}
\u4E0B\u8F6E\u5C06\u91CD\u8BD5\u3002`, cfg);
            }
          }
        }
      }
      if (i + LIMITS.courseConcurrency < courses.length) await jitter2();
    }
    await checkHomework(courses, cfg);
    await resetBreaker();
  } catch (err) {
    await handleFailure(String(err), cfg, result);
  }
  return finish(result);
}
async function handleFailure(reason, cfg, result) {
  result.error = reason;
  await logError(`\u5DE1\u68C0\u5931\u8D25\uFF1A${reason}`);
  const stored = await chrome.storage.local.get(STORAGE_KEYS.breaker);
  const fails = (stored[STORAGE_KEYS.breaker] || 0) + 1;
  await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: fails });
  if (fails >= LIMITS.breakerThreshold) {
    result.breakerTripped = true;
    await notify2(
      "breaker-tripped",
      "\u76D1\u63A7\u5DF2\u7194\u65AD",
      `\u8FDE\u7EED ${fails} \u8F6E\u5931\u8D25\uFF0C\u5DF2\u6682\u505C\u8F6E\u8BE2 ${LIMITS.breakerCooldownMin} \u5206\u949F\u3002
\u539F\u56E0\uFF1A${reason}
\u8BF7\u68C0\u67E5\u767B\u5F55\u6001\u540E\u624B\u52A8\u6062\u590D\u3002`,
      cfg
    );
  }
}
async function resetBreaker() {
  await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: 0 });
}
function finish(result) {
  result.finishedAt = Date.now();
  chrome.storage.local.set({ [STORAGE_KEYS.lastRound]: result });
  return result;
}

// src/xxt/background.ts
init_log();
init_constants2();
var ALARM = "xxt-monitor";
var ALARM_RESUME = "xxt-monitor-resume";
async function setupAlarm() {
  const cfg = await getConfig();
  const period = Math.max(1, Math.min(60, Math.round(cfg.pollMinutes) || 1));
  await chrome.alarms.create(ALARM, { periodInMinutes: period });
  await logInfo(`\u8F6E\u8BE2\u5DF2\u914D\u7F6E\uFF1A\u6BCF ${period} \u5206\u949F`);
}
async function breakerFails() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.breaker);
  return stored[STORAGE_KEYS.breaker] || 0;
}
async function lastRoundFinishedAt() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.lastRound);
  const r = stored[STORAGE_KEYS.lastRound];
  return r?.finishedAt || 0;
}
async function tick() {
  const cfg = await getConfig();
  if (cfg.killSwitch) {
    await logInfo("kill switch \u5F00\u542F\uFF0C\u8DF3\u8FC7\u672C\u8F6E");
    return;
  }
  const fails = await breakerFails();
  const lastAt = await lastRoundFinishedAt();
  if (fails >= LIMITS.breakerThreshold && Date.now() - lastAt < LIMITS.breakerCooldownMin * 6e4) {
    await logWarn(`\u7194\u65AD\u51B7\u5374\u4E2D\uFF08\u5269\u4F59 ${Math.ceil((LIMITS.breakerCooldownMin * 6e4 - (Date.now() - lastAt)) / 6e4)} \u5206\u949F\uFF09\uFF0C\u8DF3\u8FC7\u672C\u8F6E`);
    return;
  }
  if (fails >= LIMITS.breakerThreshold) {
    await logInfo("\u7194\u65AD\u51B7\u5374\u5230\u671F\uFF0C\u6062\u590D\u8BD5\u8DD1");
    await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: 0 });
  }
  const result = await runRound(cfg);
  if (result.breakerTripped) {
    await logWarn("\u672C\u8F6E\u89E6\u53D1\u7194\u65AD\uFF0C\u6682\u505C\u8F6E\u8BE2\u5E76\u5B89\u6392\u6062\u590D");
    await chrome.alarms.create(ALARM_RESUME, { delayInMinutes: LIMITS.breakerCooldownMin });
  }
}
chrome.runtime.onInstalled.addListener(() => {
  void (async () => {
    await setupAlarm();
    await logInfo("\u5B66\u4E60\u901A\u52A9\u624B\u5DF2\u5B89\u88C5/\u66F4\u65B0\uFF0C\u76D1\u63A7\u542F\u52A8");
  })();
});
chrome.runtime.onStartup.addListener(() => {
  void setupAlarm();
});
chrome.alarms.onAlarm.addListener((alarm) => {
  void (async () => {
    if (alarm.name === ALARM) {
      await tick();
    } else if (alarm.name === ALARM_RESUME) {
      await chrome.storage.local.set({ [STORAGE_KEYS.breaker]: 0 });
      await logInfo("\u7194\u65AD\u6062\u590D\uFF0C\u91CD\u65B0\u5F00\u59CB\u8F6E\u8BE2");
      await setupAlarm();
    }
  })();
});
var XXT_MSG_TYPES = /* @__PURE__ */ new Set(["getStatus", "runNow", "setKillSwitch", "testNotify", "exportLogs"]);
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !XXT_MSG_TYPES.has(msg.type)) return false;
  void (async () => {
    try {
      switch (msg.type) {
        case "getStatus": {
          const [cfg, logs, breaker, lastRound] = await Promise.all([
            getConfig(),
            getLogs(),
            breakerFails(),
            chrome.storage.local.get(STORAGE_KEYS.lastRound)
          ]);
          sendResponse({
            config: cfg,
            logs: (logs || []).slice(-30).reverse(),
            breaker,
            lastRound: lastRound[STORAGE_KEYS.lastRound] || null
          });
          break;
        }
        case "runNow": {
          const r = await tick();
          sendResponse({ ok: true });
          break;
        }
        case "setKillSwitch": {
          const cfg = await getConfig();
          const next = !cfg.killSwitch;
          await chrome.storage.local.set({ [STORAGE_KEYS.config]: { ...cfg, killSwitch: next } });
          if (!next) await setupAlarm();
          await logInfo(next ? "\u76D1\u63A7\u5DF2\u624B\u52A8\u505C\u6B62\uFF08kill switch\uFF09" : "\u76D1\u63A7\u5DF2\u624B\u52A8\u6062\u590D");
          sendResponse({ ok: true, killSwitch: next });
          break;
        }
        case "testNotify": {
          const cfg = await getConfig();
          await notify2("manual-test", "\u8054\u8C03\u6D4B\u8BD5", "\u5B66\u4E60\u901A\u52A9\u624B \u2192 \u79D8\u4E66\u56E2\uFF0C\u901A\u9053\u6B63\u5E38 \u2705", cfg);
          sendResponse({ ok: true });
          break;
        }
        case "exportLogs": {
          const { exportLogs: exportLogs2 } = await Promise.resolve().then(() => (init_log(), log_exports));
          sendResponse({ ok: true, json: exportLogs2() });
          break;
        }
        default:
          break;
      }
    } catch (err) {
      await logError(`\u6D88\u606F\u5904\u7406\u5931\u8D25: ${String(err)}`);
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true;
});
