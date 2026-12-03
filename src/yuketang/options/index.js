// Options page logic.
import { CHECKIN_SOURCES, DEEPSEEK_MODELS } from '../shared/constants.js';
import { CAMPUS, PRESET_PLACES, findPreset } from '../shared/places.js';
import { formatSchedule, parseScheduleText } from '../shared/schedule.js';
import { getSettings, saveSettings } from '../shared/storage.js';

const $ = (id) => document.getElementById(id);

// ---------- location map ----------
let map = null;
let marker = null;

function initMap(lat, lng) {
  if (typeof L === 'undefined' || map) return;
  map = L.map('geo-map', { zoomControl: true, attributionControl: true }).setView([lat, lng], 17);
  L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
    subdomains: '1234',
    maxZoom: 19,
    attribution: '© 高德地图',
  }).addTo(map);
  map.on('click', (e) => {
    setLocation(e.latlng.lat, e.latlng.lng, '地图点选');
  });
}

function setLocation(lat, lng, label) {
  $('geo-lat').value = Number(lat).toFixed(6);
  $('geo-lng').value = Number(lng).toFixed(6);
  $('geo-current').textContent = label || '自定义坐标';
  $('geo-preset').value = '';
  if (map) {
    if (marker) marker.setLatLng([lat, lng]);
    else
      marker = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#4F46E5',
        fillColor: '#4F46E5',
        fillOpacity: 0.85,
      }).addTo(map);
    map.setView([lat, lng], Math.max(map.getZoom(), 17));
  }
}

function fillPresetSelect() {
  const sel = $('geo-preset');
  sel.innerHTML =
    '<option value="">— 自定义坐标 —</option>' +
    PRESET_PLACES.map((p) => `<option value="${p.name}">${p.name}</option>`).join('');
}


function fillSelect(select, options) {
  select.innerHTML = options.map((o) => `<option value="${o.value}">${o.label}</option>`).join('');
}

async function load() {
  fillSelect($('checkin-source'), CHECKIN_SOURCES);
  fillSelect($('deepseek-model'), DEEPSEEK_MODELS);

  const s = await getSettings();
  $('monitor-interval').value = String(s.monitorIntervalMin);
  $('notify-lesson').checked = !!s.notifyOnLesson;
  $('notify-problem').checked = !!s.notifyOnProblem;
  $('notify-call').checked = !!s.notifyOnCall;
  $('deepseek-key').value = s.deepseekKey || '';
  $('deepseek-model').value = s.deepseekModel || 'deepseek-v4-flash';
  $('auto-answer').checked = !!s.autoAnswerEnabled;
  $('confirm-submit').checked = !!s.confirmBeforeSubmit;
  $('hw-lead-remind').checked = s.homeworkRemindLeadMin > 0;
  $('hw-lead-min').value = String(s.homeworkRemindLeadMin);
  $('hw-auto-submit').checked = !!s.homeworkAutoSubmit;
  $('hw-submit-lead').value = String(s.homeworkSubmitLeadSec);
  $('voice-alert').checked = !!s.voiceAlert;
  $('answer-delay').value = String(s.answerDelaySec);
  $('checkin-source').value = s.checkinSource || '5';
  $('auto-enter').checked = s.autoEnterClassroom !== false;
  $('feishu-enabled').checked = !!s.feishuPushEnabled;
  $('feishu-webhook').value = s.feishuWebhookUrl || '';
  $('feishu-errors').checked = s.feishuPushErrors !== false;
  $('drift-enabled').checked = s.driftCheckEnabled !== false;
  $('drift-hours').value = String(s.driftCheckIntervalHours);
  $('relay-enabled').checked = s.relayEnabled !== false;
  $('relay-url').value = s.relayUrl || 'http://127.0.0.1:8787';
  $('autonomy').value = s.autonomyLevel || 'balanced';
  $('auto-submit-timed').checked = s.autoSubmitTimed !== false;
  $('geo-enabled').checked = !!s.geoOverrideEnabled;
  $('geo-lat').value = String(s.geoLatitude);
  $('geo-lng').value = String(s.geoLongitude);
  $('geo-acc').value = String(s.geoAccuracy);
  fillPresetSelect();
  const lat = Number(s.geoLatitude) || CAMPUS.lat;
  const lng = Number(s.geoLongitude) || CAMPUS.lng;
  $('geo-preset').value = s.geoPlaceName || '';
  $('geo-current').textContent = s.geoPlaceName || (findPreset('') ? '' : '自定义坐标');
  initMap(lat, lng);
  if (map) {
    marker = L.circleMarker([lat, lng], {
      radius: 8,
      color: '#4F46E5',
      fillColor: '#4F46E5',
      fillOpacity: 0.85,
    }).addTo(map);
    map.setView([lat, lng], 17);
  }
  $('class-schedule').value = formatSchedule(s.classSchedule || []);
  $('hw-scope').value = s.homeworkAutoScope || 'in_class';
  $('checkin-mode').value = s.checkinMode || 'page';
  $('study-enabled').checked = !!s.studyEnabled;
  $('study-pace').value = s.studyPace || 'normal';
  $('study-interval').value = String(s.studyIntervalSec);
  renderErrors();
}

function fmt(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

async function renderErrors() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_ERRORS' });
  const errors = (res && res.errors) || [];
  $('error-summary').textContent = errors.length === 0 ? '暂无错误记录' : `共 ${errors.length} 条（最多保留 50 条）`;
  $('error-list').innerHTML = errors
    .slice(0, 12)
    .map(
      (e) =>
        `<div style="border-bottom:1px solid #F3F4F6;padding:4px 0;"><b>[${e.source}]</b> ${fmt(e.at)} ${e.message}${
          e.detail ? `<br><span style="color:#6B7280">${String(e.detail).slice(0, 160)}</span>` : ''
        }</div>`
    )
    .join('');
}

$('geo-preset').addEventListener('change', (e) => {
  const place = findPreset(e.target.value);
  if (place) setLocation(place.lat, place.lng, `${place.name}（预设坐标）`);
});

$('save').addEventListener('click', async () => {
  await saveSettings({
    monitorIntervalMin: Number($('monitor-interval').value),
    notifyOnLesson: $('notify-lesson').checked,
    notifyOnProblem: $('notify-problem').checked,
    notifyOnCall: $('notify-call').checked,
    deepseekKey: $('deepseek-key').value.trim(),
    deepseekModel: $('deepseek-model').value,
    autoAnswerEnabled: $('auto-answer').checked,
    confirmBeforeSubmit: $('confirm-submit').checked,
    homeworkRemindLeadMin: Math.max(0, Number($('hw-lead-min').value) || 0),
    homeworkAutoSubmit: $('hw-auto-submit').checked,
    homeworkSubmitLeadSec: Math.max(5, Number($('hw-submit-lead').value) || 20),
    voiceAlert: $('voice-alert').checked,
    feishuPushEnabled: $('feishu-enabled').checked,
    feishuWebhookUrl: $('feishu-webhook').value.trim(),
    feishuPushErrors: $('feishu-errors').checked,
    driftCheckEnabled: $('drift-enabled').checked,
    driftCheckIntervalHours: Math.max(1, Number($('drift-hours').value) || 6),
    relayEnabled: $('relay-enabled').checked,
    relayUrl: $('relay-url').value.trim() || 'http://127.0.0.1:8787',
    autonomyLevel: $('autonomy').value,
    autoSubmitTimed: $('auto-submit-timed').checked,
    geoOverrideEnabled: $('geo-enabled').checked,
    geoLatitude: Number($('geo-lat').value) || CAMPUS.lat,
    geoLongitude: Number($('geo-lng').value) || CAMPUS.lng,
    geoPlaceName: $('geo-preset').value || $('geo-current').textContent || '',
    geoAccuracy: Math.max(1, Number($('geo-acc').value) || 20),
    classSchedule: parseScheduleText($('class-schedule').value),
    homeworkAutoScope: $('hw-scope').value,
    checkinMode: $('checkin-mode').value,
    studyEnabled: $('study-enabled').checked,
    studyPace: $('study-pace').value,
    studyIntervalSec: Math.max(5, Number($('study-interval').value) || 15),
    answerDelaySec: Math.max(0, Number($('answer-delay').value) || 0),
    checkinSource: $('checkin-source').value,
    autoEnterClassroom: $('auto-enter').checked,
  });
  const tip = $('save-tip');
  tip.style.visibility = 'visible';
  setTimeout(() => (tip.style.visibility = 'hidden'), 1500);
});

$('test-feishu').addEventListener('click', async () => {
  const url = $('feishu-webhook').value.trim();
  if (!url) {
    $('feishu-tip').textContent = '请先填写 Webhook 地址';
    return;
  }
  await saveSettings({ feishuWebhookUrl: url, feishuPushEnabled: $('feishu-enabled').checked });
  const res = await chrome.runtime.sendMessage({ type: 'TEST_FEISHU' });
  $('feishu-tip').textContent = res && res.ok ? '推送成功，去群里看看' : '推送失败，详见错误日志';
});

$('run-health').addEventListener('click', async () => {
  const res = await chrome.runtime.sendMessage({ type: 'RUN_HEALTH' });
  const diffs = res && res.diffs;
  $('health-tip').textContent = !diffs
    ? '结构与基线一致'
    : `检测到变化：${diffs.join(', ')}（首次运行会自动建立基线）`;
});

$('reset-baseline').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'RESET_BASELINE' });
  $('health-tip').textContent = '基线已重置，下次检查将重新建立';
});

$('clear-errors').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'CLEAR_ERRORS' });
  renderErrors();
});

$('test-relay').addEventListener('click', async () => {
  await saveSettings({ relayUrl: $('relay-url').value.trim(), relayEnabled: $('relay-enabled').checked });
  const res = await chrome.runtime.sendMessage({ type: 'TEST_RELAY' });
  $('relay-tip').textContent = !res || res.ok
    ? '中继已连接'
    : res && res.disabled
      ? '已禁用'
      : '连不上（先运行 node relay/relay.mjs）';
});

load();
