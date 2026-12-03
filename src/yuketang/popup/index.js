// Popup logic: status display + monitor toggle.
import { saveSettings } from '../shared/storage.js';

const $ = (id) => document.getElementById(id);

function fmtTime(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function fmtLeft(deadline) {
  if (!deadline) return '截止未知';
  const ms = deadline - Date.now();
  if (ms <= 0) return '已截止';
  const min = Math.round(ms / 60000);
  if (min < 60) return `剩 ${min} 分钟`;
  if (min < 2880) return `剩 ${(min / 60).toFixed(1)} 小时`;
  return `剩 ${(min / 1440).toFixed(1)} 天`;
}

const KIND_LABEL = { exam: '考试·不会自动答', quiz: '小时级·按小测处理', homework: '课后作业' };

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function refresh() {
  const status = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
  $('login-dot').className = `dot ${status.loggedIn ? 'ok' : 'off'}`;
  $('login-text').textContent = status.loggedIn ? '已登录' : '未登录';
  $('monitor-toggle').checked = !!status.monitorEnabled;

  const items = status.onLesson || [];
  $('onlesson-count').textContent = items.length > 0 ? `${items.length} 门` : '无';
  $('onlesson-list').innerHTML = items
    .map(
      (i) =>
        `<div class="list-item">${i.courseName || '未知课程'} - ${i.classroomName || '未知班级'}<br><span class="muted">lessonId: ${i.lessonId}</span></div>`
    )
    .join('');

  // courses payload shape is still unverified (docs/活规格.md TODO#1); show a
  // coarse signal until the capture confirms field names.
  $('course-count').textContent = status.courses ? '已获取（结构待抓包校准）' : '-';
  $('last-event').textContent = status.lastWsEvent
    ? `${status.lastWsEvent.op} @ ${fmtTime(status.lastWsEvent.at)}`
    : '暂无';
  $('last-presentation').textContent = status.lastPresentation
    ? `${status.lastPresentation.problemCount} 题 @ ${fmtTime(status.lastPresentation.at)}`
    : '暂无';

  const hw = status.homeworkItems || [];
  const apiState =
    status.homeworkApiOk === null ? '接口未探测' : status.homeworkApiOk ? '接口正常' : '接口不可用（待抓包验证）';
  $('hw-status').textContent = `${apiState} · ${hw.length} 项`;
  $('hw-list').innerHTML = hw
    .map(
      (i) =>
        `<div class="list-item">${esc(i.title)}<br><span class="muted">${esc(KIND_LABEL[i.kind] || '作业')} · ${fmtLeft(i.deadline)}</span></div>`
    )
    .join('');

  const approvals = status.pendingApprovals || [];
  $('approval-count').textContent = approvals.length > 0 ? `${approvals.length} 项` : '无';
  $('approval-list').innerHTML = approvals
    .map(
      (a) =>
        `<div class="list-item"><div>${esc(a.title || a.type)}</div><div class="muted">${esc(String(a.detail || '').slice(0, 70))}</div>` +
        `<div style="margin-top:6px;display:flex;gap:6px;"><button data-approve="${esc(a.id)}" style="flex:1;">确认</button><button data-reject="${esc(a.id)}" style="flex:1;">拒绝</button></div></div>`
    )
    .join('');

  $('feishu-state').textContent = status.feishuConfigured ? '已配置' : '未配置';
  const relay = status.relay || {};
  $('relay-state').textContent = relay.disabled
    ? '已禁用'
    : relay.ok
      ? `已连接（队列 ${relay.queued ?? 0}）`
      : '未连接';
  $('health-state').textContent = status.driftLast
    ? `${status.driftLast.diffs.join(', ')}（${fmtTime(status.driftLast.at)}）`
    : '正常';
  $('cache-count').textContent = `${status.cachedProblems} / ${status.autoAnswerEnabled ? '开' : '关'}`;
  $('error-count').textContent = status.errorCount > 0 ? `${status.errorCount} 条` : '无';

  const res = await chrome.runtime.sendMessage({ type: 'GET_ERRORS' });
  const errors = (res && res.errors) || [];
  $('error-list').innerHTML = errors
    .slice(0, 3)
    .map((e) => `<div class="list-item">[${esc(e.source)}] ${esc(e.message).slice(0, 60)}<br><span class="muted">${fmtTime(e.at)}</span></div>`)
    .join('');
}

$('monitor-toggle').addEventListener('change', async (e) => {
  await saveSettings({ monitorEnabled: e.target.checked });
  await chrome.runtime.sendMessage({ type: 'SET_MONITOR', enabled: e.target.checked });
  refresh();
});

$('test-notify').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'TEST_NOTIFY' });
});

// Delegated approval buttons (popup list)
document.addEventListener('click', (e) => {
  const approveId = e.target.getAttribute && e.target.getAttribute('data-approve');
  const rejectId = e.target.getAttribute && e.target.getAttribute('data-reject');
  if (approveId) chrome.runtime.sendMessage({ type: 'APPROVAL_DECISION', id: approveId, approved: true });
  if (rejectId) chrome.runtime.sendMessage({ type: 'APPROVAL_DECISION', id: rejectId, approved: false });
  if (approveId || rejectId) refresh();
});

$('open-options').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

refresh();
