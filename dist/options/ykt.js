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
var CHECKIN_SOURCES = [
  { value: "1", label: "\u975E APP \u626B\u4E8C\u7EF4\u7801 (1)" },
  { value: "21", label: "APP \u626B\u4E8C\u7EF4\u7801 (21)" },
  { value: "2", label: "\u8BFE\u5802\u6697\u53F7 (2)" },
  { value: "5", label: "\u7F51\u9875\u7AEF\u201C\u6B63\u5728\u4E0A\u8BFE\u201D\u63D0\u793A (5)" },
  { value: "9", label: "\u5C0F\u7A0B\u5E8F\u5206\u4EAB (9)" },
  { value: "30", label: "\u89C2\u770B\u76F4\u64AD\u56DE\u653E (30)" },
  { value: "25", label: "\u4E0A\u8BFE\u63D0\u9192 (25)" },
  { value: "80", label: "\u817E\u8BAF\u4F1A\u8BAE (80)" },
  { value: "81", label: "\u7B54\u9898\u5668 (81)" },
  { value: "82", label: "\u70B9\u9635\u7B14 (82)" },
  { value: "83", label: "\u4EBA\u8138\u8BC6\u522B (83)" },
  { value: "26", label: "\u5206\u4EAB\u94FE\u63A5 (26)" },
  { value: "0", label: "\u5176\u4ED6 (0)" }
];
var DEEPSEEK_MODELS = [
  { value: "deepseek-v4-flash", label: "deepseek-v4-flash\uFF08\u5FEB\uFF0C\u9650\u65F6\u968F\u5802\u9898\uFF09" },
  { value: "deepseek-v4-pro", label: "deepseek-v4-pro\uFF08\u5F3A\uFF0C\u590D\u6742\u8BA1\u7B97\u9898\uFF09" }
];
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

// src/yuketang/shared/places.js
var CAMPUS = {
  name: "\u56DB\u5DDD\u5927\u5B66\u6C5F\u5B89\u6821\u533A",
  lat: 30.557744,
  lng: 104.004767,
  source: "OpenStreetMap node 8242842887"
};
var PRESET_PLACES = [
  { name: "\u7B2C\u4E00\u6559\u5B66\u697C A \u5EA7", lat: 30.5583, lng: 104.0036 },
  { name: "\u7B2C\u4E00\u6559\u5B66\u697C B \u5EA7", lat: 30.5581, lng: 104.0042 },
  { name: "\u7B2C\u4E00\u6559\u5B66\u697C C \u5EA7", lat: 30.5579, lng: 104.0048 },
  { name: "\u7B2C\u4E00\u6559\u5B66\u697C D \u5EA7", lat: 30.5577, lng: 104.0054 },
  { name: "\u7EFC\u5408\u697C B \u5EA7", lat: 30.5568, lng: 104.0052 },
  { name: "\u7EFC\u5408\u697C C \u5EA7", lat: 30.5566, lng: 104.0047 },
  { name: "\u4E00\u7EA7\u697C", lat: 30.5574, lng: 104.006 },
  { name: "\u4E8C\u7EA7\u697C", lat: 30.557, lng: 104.0064 },
  { name: "\u6587\u79D1\u697C", lat: 30.5576, lng: 104.007 },
  { name: "\u56FE\u4E66\u9986", lat: 30.5575, lng: 104.004 },
  { name: "\u4F53\u80B2\u9986", lat: 30.5569, lng: 104.0035 },
  { name: "\u6E38\u6CF3\u9986", lat: 30.5567, lng: 104.0033 },
  { name: "\u5357\u95E8\uFF08\u5DDD\u5927\u8DEF\uFF09", lat: 30.5562, lng: 104.005 }
];
function findPreset(name) {
  return PRESET_PLACES.find((p) => p.name === name) || null;
}

// src/yuketang/shared/schedule.js
function parseScheduleText(text) {
  const out = [];
  const WEEKDAYS = { \u4E00: 1, \u4E8C: 2, \u4E09: 3, \u56DB: 4, \u4E94: 5, \u516D: 6, \u65E5: 7, \u5929: 7 };
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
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
      start: `${String(sh).padStart(2, "0")}:${String(sm).padStart(2, "0")}`,
      end: `${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`,
      name: (m[6] || "").trim() || "\u8BFE\u7A0B"
    });
  }
  return out;
}
function formatSchedule(schedule) {
  const W = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u65E5"];
  return schedule.map((c) => `\u5468${W[(c.weekday - 1 + 7) % 7]} ${c.start}-${c.end} ${c.name}`.trim()).join("\n");
}

// src/yuketang/shared/storage.js
async function getSettings() {
  const stored = await chrome.storage.sync.get("settings");
  return { ...DEFAULT_SETTINGS, ...stored.settings || {} };
}
async function saveSettings(patch) {
  const current = await getSettings();
  await chrome.storage.sync.set({ settings: { ...current, ...patch } });
}

// src/yuketang/options/index.js
var $ = (id) => document.getElementById(id);
var map = null;
var marker = null;
function initMap(lat, lng) {
  if (typeof L === "undefined" || map) return;
  map = L.map("geo-map", { zoomControl: true, attributionControl: true }).setView([lat, lng], 17);
  L.tileLayer("https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}", {
    subdomains: "1234",
    maxZoom: 19,
    attribution: "\xA9 \u9AD8\u5FB7\u5730\u56FE"
  }).addTo(map);
  map.on("click", (e) => {
    setLocation(e.latlng.lat, e.latlng.lng, "\u5730\u56FE\u70B9\u9009");
  });
}
function setLocation(lat, lng, label) {
  $("geo-lat").value = Number(lat).toFixed(6);
  $("geo-lng").value = Number(lng).toFixed(6);
  $("geo-current").textContent = label || "\u81EA\u5B9A\u4E49\u5750\u6807";
  $("geo-preset").value = "";
  if (map) {
    if (marker) marker.setLatLng([lat, lng]);
    else
      marker = L.circleMarker([lat, lng], {
        radius: 8,
        color: "#4F46E5",
        fillColor: "#4F46E5",
        fillOpacity: 0.85
      }).addTo(map);
    map.setView([lat, lng], Math.max(map.getZoom(), 17));
  }
}
function fillPresetSelect() {
  const sel = $("geo-preset");
  sel.innerHTML = '<option value="">\u2014 \u81EA\u5B9A\u4E49\u5750\u6807 \u2014</option>' + PRESET_PLACES.map((p) => `<option value="${p.name}">${p.name}</option>`).join("");
}
function fillSelect(select, options) {
  select.innerHTML = options.map((o) => `<option value="${o.value}">${o.label}</option>`).join("");
}
async function load() {
  fillSelect($("checkin-source"), CHECKIN_SOURCES);
  fillSelect($("deepseek-model"), DEEPSEEK_MODELS);
  const s = await getSettings();
  $("monitor-interval").value = String(s.monitorIntervalMin);
  $("notify-lesson").checked = !!s.notifyOnLesson;
  $("notify-problem").checked = !!s.notifyOnProblem;
  $("notify-call").checked = !!s.notifyOnCall;
  $("deepseek-key").value = s.deepseekKey || "";
  $("deepseek-model").value = s.deepseekModel || "deepseek-v4-flash";
  $("auto-answer").checked = !!s.autoAnswerEnabled;
  $("confirm-submit").checked = !!s.confirmBeforeSubmit;
  $("hw-lead-remind").checked = s.homeworkRemindLeadMin > 0;
  $("hw-lead-min").value = String(s.homeworkRemindLeadMin);
  $("hw-auto-submit").checked = !!s.homeworkAutoSubmit;
  $("hw-submit-lead").value = String(s.homeworkSubmitLeadSec);
  $("voice-alert").checked = !!s.voiceAlert;
  $("answer-delay").value = String(s.answerDelaySec);
  $("checkin-source").value = s.checkinSource || "5";
  $("auto-enter").checked = s.autoEnterClassroom !== false;
  $("feishu-enabled").checked = !!s.feishuPushEnabled;
  $("feishu-webhook").value = s.feishuWebhookUrl || "";
  $("feishu-errors").checked = s.feishuPushErrors !== false;
  $("drift-enabled").checked = s.driftCheckEnabled !== false;
  $("drift-hours").value = String(s.driftCheckIntervalHours);
  $("relay-enabled").checked = s.relayEnabled !== false;
  $("relay-url").value = s.relayUrl || "http://127.0.0.1:8787";
  $("autonomy").value = s.autonomyLevel || "balanced";
  $("auto-submit-timed").checked = s.autoSubmitTimed !== false;
  $("geo-enabled").checked = !!s.geoOverrideEnabled;
  $("geo-lat").value = String(s.geoLatitude);
  $("geo-lng").value = String(s.geoLongitude);
  $("geo-acc").value = String(s.geoAccuracy);
  fillPresetSelect();
  const lat = Number(s.geoLatitude) || CAMPUS.lat;
  const lng = Number(s.geoLongitude) || CAMPUS.lng;
  $("geo-preset").value = s.geoPlaceName || "";
  $("geo-current").textContent = s.geoPlaceName || (findPreset("") ? "" : "\u81EA\u5B9A\u4E49\u5750\u6807");
  initMap(lat, lng);
  if (map) {
    marker = L.circleMarker([lat, lng], {
      radius: 8,
      color: "#4F46E5",
      fillColor: "#4F46E5",
      fillOpacity: 0.85
    }).addTo(map);
    map.setView([lat, lng], 17);
  }
  $("class-schedule").value = formatSchedule(s.classSchedule || []);
  $("hw-scope").value = s.homeworkAutoScope || "in_class";
  $("checkin-mode").value = s.checkinMode || "page";
  $("study-enabled").checked = !!s.studyEnabled;
  $("study-pace").value = s.studyPace || "normal";
  $("study-interval").value = String(s.studyIntervalSec);
  renderErrors();
}
function fmt(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}
async function renderErrors() {
  const res = await chrome.runtime.sendMessage({ type: "GET_ERRORS" });
  const errors = res && res.errors || [];
  $("error-summary").textContent = errors.length === 0 ? "\u6682\u65E0\u9519\u8BEF\u8BB0\u5F55" : `\u5171 ${errors.length} \u6761\uFF08\u6700\u591A\u4FDD\u7559 50 \u6761\uFF09`;
  $("error-list").innerHTML = errors.slice(0, 12).map(
    (e) => `<div style="border-bottom:1px solid #F3F4F6;padding:4px 0;"><b>[${e.source}]</b> ${fmt(e.at)} ${e.message}${e.detail ? `<br><span style="color:#6B7280">${String(e.detail).slice(0, 160)}</span>` : ""}</div>`
  ).join("");
}
$("geo-preset").addEventListener("change", (e) => {
  const place = findPreset(e.target.value);
  if (place) setLocation(place.lat, place.lng, `${place.name}\uFF08\u9884\u8BBE\u5750\u6807\uFF09`);
});
$("save").addEventListener("click", async () => {
  await saveSettings({
    monitorIntervalMin: Number($("monitor-interval").value),
    notifyOnLesson: $("notify-lesson").checked,
    notifyOnProblem: $("notify-problem").checked,
    notifyOnCall: $("notify-call").checked,
    deepseekKey: $("deepseek-key").value.trim(),
    deepseekModel: $("deepseek-model").value,
    autoAnswerEnabled: $("auto-answer").checked,
    confirmBeforeSubmit: $("confirm-submit").checked,
    homeworkRemindLeadMin: Math.max(0, Number($("hw-lead-min").value) || 0),
    homeworkAutoSubmit: $("hw-auto-submit").checked,
    homeworkSubmitLeadSec: Math.max(5, Number($("hw-submit-lead").value) || 20),
    voiceAlert: $("voice-alert").checked,
    feishuPushEnabled: $("feishu-enabled").checked,
    feishuWebhookUrl: $("feishu-webhook").value.trim(),
    feishuPushErrors: $("feishu-errors").checked,
    driftCheckEnabled: $("drift-enabled").checked,
    driftCheckIntervalHours: Math.max(1, Number($("drift-hours").value) || 6),
    relayEnabled: $("relay-enabled").checked,
    relayUrl: $("relay-url").value.trim() || "http://127.0.0.1:8787",
    autonomyLevel: $("autonomy").value,
    autoSubmitTimed: $("auto-submit-timed").checked,
    geoOverrideEnabled: $("geo-enabled").checked,
    geoLatitude: Number($("geo-lat").value) || CAMPUS.lat,
    geoLongitude: Number($("geo-lng").value) || CAMPUS.lng,
    geoPlaceName: $("geo-preset").value || $("geo-current").textContent || "",
    geoAccuracy: Math.max(1, Number($("geo-acc").value) || 20),
    classSchedule: parseScheduleText($("class-schedule").value),
    homeworkAutoScope: $("hw-scope").value,
    checkinMode: $("checkin-mode").value,
    studyEnabled: $("study-enabled").checked,
    studyPace: $("study-pace").value,
    studyIntervalSec: Math.max(5, Number($("study-interval").value) || 15),
    answerDelaySec: Math.max(0, Number($("answer-delay").value) || 0),
    checkinSource: $("checkin-source").value,
    autoEnterClassroom: $("auto-enter").checked
  });
  const tip = $("save-tip");
  tip.style.visibility = "visible";
  setTimeout(() => tip.style.visibility = "hidden", 1500);
});
$("test-feishu").addEventListener("click", async () => {
  const url = $("feishu-webhook").value.trim();
  if (!url) {
    $("feishu-tip").textContent = "\u8BF7\u5148\u586B\u5199 Webhook \u5730\u5740";
    return;
  }
  await saveSettings({ feishuWebhookUrl: url, feishuPushEnabled: $("feishu-enabled").checked });
  const res = await chrome.runtime.sendMessage({ type: "TEST_FEISHU" });
  $("feishu-tip").textContent = res && res.ok ? "\u63A8\u9001\u6210\u529F\uFF0C\u53BB\u7FA4\u91CC\u770B\u770B" : "\u63A8\u9001\u5931\u8D25\uFF0C\u8BE6\u89C1\u9519\u8BEF\u65E5\u5FD7";
});
$("run-health").addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "RUN_HEALTH" });
  const diffs = res && res.diffs;
  $("health-tip").textContent = !diffs ? "\u7ED3\u6784\u4E0E\u57FA\u7EBF\u4E00\u81F4" : `\u68C0\u6D4B\u5230\u53D8\u5316\uFF1A${diffs.join(", ")}\uFF08\u9996\u6B21\u8FD0\u884C\u4F1A\u81EA\u52A8\u5EFA\u7ACB\u57FA\u7EBF\uFF09`;
});
$("reset-baseline").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "RESET_BASELINE" });
  $("health-tip").textContent = "\u57FA\u7EBF\u5DF2\u91CD\u7F6E\uFF0C\u4E0B\u6B21\u68C0\u67E5\u5C06\u91CD\u65B0\u5EFA\u7ACB";
});
$("clear-errors").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "CLEAR_ERRORS" });
  renderErrors();
});
$("test-relay").addEventListener("click", async () => {
  await saveSettings({ relayUrl: $("relay-url").value.trim(), relayEnabled: $("relay-enabled").checked });
  const res = await chrome.runtime.sendMessage({ type: "TEST_RELAY" });
  $("relay-tip").textContent = !res || res.ok ? "\u4E2D\u7EE7\u5DF2\u8FDE\u63A5" : res && res.disabled ? "\u5DF2\u7981\u7528" : "\u8FDE\u4E0D\u4E0A\uFF08\u5148\u8FD0\u884C node relay/relay.mjs\uFF09";
});
load();
