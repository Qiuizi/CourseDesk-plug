// ISOLATED world content script: relay page-hook messages to the service worker,
// render in-page reminders, confirmation modals and page error reports.
(() => {
  if (window.__yktContentLoaded) return;
  window.__yktContentLoaded = true;

  const PM_SOURCE = 'ykt-deepseek-ext';
  const send = (msg) => {
    try {
      chrome.runtime.sendMessage(msg);
    } catch (_) {
      /* service worker may be asleep */
    }
  };

  // Page-side error capture -> error log (fault tolerance).
  window.addEventListener('error', (ev) => {
    send({
      type: 'PAGE_ERROR',
      message: ev.message || '页面脚本错误',
      detail: `${ev.filename || ''}:${ev.lineno || ''}:${ev.colno || ''}`,
    });
  });
  window.addEventListener('unhandledrejection', (ev) => {
    send({ type: 'PAGE_ERROR', message: '页面未处理的 Promise 拒绝', detail: String(ev.reason) });
  });

  // Messages coming from the MAIN world hook via window.postMessage.
  window.addEventListener('message', (ev) => {
    const d = ev.data;
    if (!d || d.source !== PM_SOURCE || !d.type) return;
    switch (d.type) {
      case 'WS_RECV':
        send({ type: 'WS_EVENT', url: d.payload.url, data: d.payload.data });
        break;
      case 'WS_SEND':
        send({ type: 'WS_SEND_LOG', data: d.payload.data });
        break;
      case 'AUTH_TOKEN':
        send({ type: 'AUTH_TOKEN', token: d.payload.token });
        break;
      case 'PRESENTATION_DATA':
        send({ type: 'PRESENTATION_DATA', url: d.payload.url, json: d.payload.json });
        break;
      case 'HOOK_READY':
        send({ type: 'PAGE_READY', url: d.payload.url });
        break;
      default:
        break;
    }
  });

  // Messages coming from the service worker.
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || !msg.type) return;
    const ui = window.__yktUi;
    if (msg.type === 'NOTIFY_PAGE') {
      if (ui) ui.notify(msg.title, msg.message, msg.level, msg.voice);
    } else if (msg.type === 'NOTIFY_CONFIRM') {
      if (ui) ui.confirm(msg);
    } else if (msg.type === 'NOTIFY_SOLUTION') {
      if (ui) ui.solution(msg.problemId, msg.text);
    } else if (msg.type === 'SCHEDULE_AT') {
      if (ui) ui.scheduleAt(msg.fireAt, msg.payload);
    }
  });

  // Keep the MAIN-world geolocation override config in sync. localStorage is
  // same-origin, so the injected hook can read it without chrome.* access.
  function applyGeo(settings) {
    if (!settings) return;
    try {
      localStorage.setItem(
        '__ykt_geo__',
        JSON.stringify({
          enabled: !!settings.geoOverrideEnabled,
          lat: settings.geoLatitude,
          lng: settings.geoLongitude,
          accuracy: settings.geoAccuracy,
        })
      );
    } catch (_) {
      /* storage may be blocked */
    }
  }

  // Identity bits the background needs but cannot read from the cookie store:
  // user_id is required by the video progress endpoint.
  try {
    const cookieUser = (document.cookie.match(/(?:^|;\s*)user_id=(\d+)/) || [])[1];
    const cookieClassroom = (document.cookie.match(/(?:^|;\s*)classroom_id=([^;]+)/) || [])[1];
    if (cookieUser || cookieClassroom) {
      send({ type: 'IDENTITY', userId: cookieUser || null, classroomId: cookieClassroom || null, url: location.href });
    }
  } catch (_) {
    /* cookie access can be blocked */
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.settings) applyGeo(changes.settings.newValue);
  });
  chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }).then((r) => applyGeo(r && r.settings));

  send({ type: 'CONTENT_LOADED', url: location.href });
})();
