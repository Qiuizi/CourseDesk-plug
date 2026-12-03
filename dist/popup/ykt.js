// src/yuketang/shared/constants.js
var WS_OPS = {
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
var KNOWN_WS_OPS = Object.values(WS_OPS);
var DEFAULT_SETTINGS = {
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

// src/yuketang/shared/storage.js
async function getSettings() {
  const stored = await chrome.storage.sync.get("settings");
  return { ...DEFAULT_SETTINGS, ...stored.settings || {} };
}
async function saveSettings(patch) {
  const current = await getSettings();
  await chrome.storage.sync.set({ settings: { ...current, ...patch } });
}

// src/yuketang/popup/index.js
var $ = (id) => document.getElementById(id);
function fmtTime(ts) {
  if (!ts) return "-";
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}
function fmtLeft(deadline) {
  if (!deadline) return "\u622A\u6B62\u672A\u77E5";
  const ms = deadline - Date.now();
  if (ms <= 0) return "\u5DF2\u622A\u6B62";
  const min = Math.round(ms / 6e4);
  if (min < 60) return `\u5269 ${min} \u5206\u949F`;
  if (min < 2880) return `\u5269 ${(min / 60).toFixed(1)} \u5C0F\u65F6`;
  return `\u5269 ${(min / 1440).toFixed(1)} \u5929`;
}
var KIND_LABEL = { exam: "\u8003\u8BD5\xB7\u4E0D\u4F1A\u81EA\u52A8\u7B54", quiz: "\u5C0F\u65F6\u7EA7\xB7\u6309\u5C0F\u6D4B\u5904\u7406", homework: "\u8BFE\u540E\u4F5C\u4E1A" };
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
async function refresh() {
  const status = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
  $("login-dot").className = `dot ${status.loggedIn ? "ok" : "off"}`;
  $("login-text").textContent = status.loggedIn ? "\u5DF2\u767B\u5F55" : "\u672A\u767B\u5F55";
  $("monitor-toggle").checked = !!status.monitorEnabled;
  const items = status.onLesson || [];
  $("onlesson-count").textContent = items.length > 0 ? `${items.length} \u95E8` : "\u65E0";
  $("onlesson-list").innerHTML = items.map(
    (i) => `<div class="list-item">${i.courseName || "\u672A\u77E5\u8BFE\u7A0B"} - ${i.classroomName || "\u672A\u77E5\u73ED\u7EA7"}<br><span class="muted">lessonId: ${i.lessonId}</span></div>`
  ).join("");
  $("course-count").textContent = status.courses ? "\u5DF2\u83B7\u53D6\uFF08\u7ED3\u6784\u5F85\u6293\u5305\u6821\u51C6\uFF09" : "-";
  $("last-event").textContent = status.lastWsEvent ? `${status.lastWsEvent.op} @ ${fmtTime(status.lastWsEvent.at)}` : "\u6682\u65E0";
  $("last-presentation").textContent = status.lastPresentation ? `${status.lastPresentation.problemCount} \u9898 @ ${fmtTime(status.lastPresentation.at)}` : "\u6682\u65E0";
  const hw = status.homeworkItems || [];
  const apiState = status.homeworkApiOk === null ? "\u63A5\u53E3\u672A\u63A2\u6D4B" : status.homeworkApiOk ? "\u63A5\u53E3\u6B63\u5E38" : "\u63A5\u53E3\u4E0D\u53EF\u7528\uFF08\u5F85\u6293\u5305\u9A8C\u8BC1\uFF09";
  $("hw-status").textContent = `${apiState} \xB7 ${hw.length} \u9879`;
  $("hw-list").innerHTML = hw.map(
    (i) => `<div class="list-item">${esc(i.title)}<br><span class="muted">${esc(KIND_LABEL[i.kind] || "\u4F5C\u4E1A")} \xB7 ${fmtLeft(i.deadline)}</span></div>`
  ).join("");
  const approvals = status.pendingApprovals || [];
  $("approval-count").textContent = approvals.length > 0 ? `${approvals.length} \u9879` : "\u65E0";
  $("approval-list").innerHTML = approvals.map(
    (a) => `<div class="list-item"><div>${esc(a.title || a.type)}</div><div class="muted">${esc(String(a.detail || "").slice(0, 70))}</div><div style="margin-top:6px;display:flex;gap:6px;"><button data-approve="${esc(a.id)}" style="flex:1;">\u786E\u8BA4</button><button data-reject="${esc(a.id)}" style="flex:1;">\u62D2\u7EDD</button></div></div>`
  ).join("");
  $("feishu-state").textContent = status.feishuConfigured ? "\u5DF2\u914D\u7F6E" : "\u672A\u914D\u7F6E";
  const relay = status.relay || {};
  $("relay-state").textContent = relay.disabled ? "\u5DF2\u7981\u7528" : relay.ok ? `\u5DF2\u8FDE\u63A5\uFF08\u961F\u5217 ${relay.queued ?? 0}\uFF09` : "\u672A\u8FDE\u63A5";
  $("health-state").textContent = status.driftLast ? `${status.driftLast.diffs.join(", ")}\uFF08${fmtTime(status.driftLast.at)}\uFF09` : "\u6B63\u5E38";
  $("cache-count").textContent = `${status.cachedProblems} / ${status.autoAnswerEnabled ? "\u5F00" : "\u5173"}`;
  $("error-count").textContent = status.errorCount > 0 ? `${status.errorCount} \u6761` : "\u65E0";
  const res = await chrome.runtime.sendMessage({ type: "GET_ERRORS" });
  const errors = res && res.errors || [];
  $("error-list").innerHTML = errors.slice(0, 3).map((e) => `<div class="list-item">[${esc(e.source)}] ${esc(e.message).slice(0, 60)}<br><span class="muted">${fmtTime(e.at)}</span></div>`).join("");
}
$("monitor-toggle").addEventListener("change", async (e) => {
  await saveSettings({ monitorEnabled: e.target.checked });
  await chrome.runtime.sendMessage({ type: "SET_MONITOR", enabled: e.target.checked });
  refresh();
});
$("test-notify").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "TEST_NOTIFY" });
});
document.addEventListener("click", (e) => {
  const approveId = e.target.getAttribute && e.target.getAttribute("data-approve");
  const rejectId = e.target.getAttribute && e.target.getAttribute("data-reject");
  if (approveId) chrome.runtime.sendMessage({ type: "APPROVAL_DECISION", id: approveId, approved: true });
  if (rejectId) chrome.runtime.sendMessage({ type: "APPROVAL_DECISION", id: rejectId, approved: false });
  if (approveId || rejectId) refresh();
});
$("open-options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
refresh();
