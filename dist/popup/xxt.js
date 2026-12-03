// src/xxt/popup/popup.ts
var $ = (id) => document.getElementById(id);
function fmtTime(ts) {
  if (!ts) return "\u2014";
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
async function refresh() {
  const resp = await chrome.runtime.sendMessage({ type: "getStatus" });
  const cfg = resp.config;
  const last = resp.lastRound;
  $("st-state").textContent = cfg.killSwitch ? "\u5DF2\u505C\u6B62\uFF08kill switch\uFF09" : resp.breaker >= 3 ? "\u7194\u65AD\u4E2D" : "\u76D1\u63A7\u4E2D";
  $("dot").className = `dot ${cfg.killSwitch ? "off" : resp.breaker >= 3 ? "warn" : "on"}`;
  $("st-last").textContent = last ? fmtTime(last.finishedAt) : "\u5C1A\u672A\u5DE1\u68C0";
  $("st-courses").textContent = last ? String(last.courses) : "\u2014";
  $("st-sign").textContent = last ? `${last.signAttempted} / ${last.signSucceeded}` : "\u2014";
  $("st-breaker").textContent = `${resp.breaker} / 3`;
  $("btn-kill").textContent = cfg.killSwitch ? "\u6062\u590D\u76D1\u63A7" : "\u505C\u6B62\u76D1\u63A7";
  const box = $("logs");
  box.innerHTML = "";
  for (const l of resp.logs.slice(0, 12)) {
    const div = document.createElement("div");
    div.className = `lv-${l.level}`;
    div.textContent = `${fmtTime(l.ts)} [${l.level}] ${l.msg}`;
    div.title = l.msg;
    box.appendChild(div);
  }
}
$("btn-run").addEventListener("click", async () => {
  $("btn-run").textContent = "\u5DE1\u68C0\u4E2D\u2026";
  await chrome.runtime.sendMessage({ type: "runNow" });
  await refresh();
  $("btn-run").textContent = "\u7ACB\u5373\u5DE1\u68C0";
});
$("btn-kill").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "setKillSwitch" });
  await refresh();
});
$("btn-test").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "testNotify" });
  $("btn-test").textContent = "\u5DF2\u53D1\u9001 \u2713";
  setTimeout(() => $("btn-test").textContent = "\u6D4B\u8BD5\u63A8\u9001", 2e3);
});
$("btn-log").addEventListener("click", async () => {
  const resp = await chrome.runtime.sendMessage({ type: "exportLogs" });
  const blob = new Blob([resp.json], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `xxt-logs-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
  a.click();
});
$("link-opt").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});
void refresh();
