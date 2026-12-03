// In-page reminder UI: toast notifications, precise page timers, answer
// confirmation modal and the subjective-solution panel.
// Runs in the ISOLATED world next to content/index.js and exposes window.__yktUi.
(() => {
  if (window.__yktUiInstalled) return;
  window.__yktUiInstalled = true;

  const timers = new Set();
  const FONT = '13px/1.6 "Segoe UI","PingFang SC",system-ui,sans-serif';

  function ensureHost() {
    let host = document.getElementById('__ykt_toast_host__');
    if (host) return host;
    host = document.createElement('div');
    host.id = '__ykt_toast_host__';
    host.style.cssText =
      'position:fixed;top:16px;right:16px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;max-width:340px;font:' +
      FONT +
      ';';
    document.body.appendChild(host);
    return host;
  }

  function toast(title, message, level = 'info') {
    if (!document.body) return;
    const accent = level === 'warn' ? '#B45309' : level === 'danger' ? '#B91C1C' : '#4F46E5';
    const box = document.createElement('div');
    box.style.cssText =
      'background:#fff;border:1px solid #E5E7EB;border-left:4px solid ' +
      accent +
      ';border-radius:8px;padding:10px 12px;box-shadow:0 4px 14px rgba(0,0,0,.12);color:#1F2937;';
    const t = document.createElement('div');
    t.style.cssText = 'font-weight:600;margin-bottom:2px;';
    t.textContent = title;
    const m = document.createElement('div');
    m.style.cssText = 'color:#4B5563;font-size:12px;';
    m.textContent = message || '';
    const close = document.createElement('button');
    close.textContent = '×';
    close.style.cssText = 'float:right;border:none;background:transparent;font-size:15px;cursor:pointer;color:#9CA3AF;';
    close.addEventListener('click', () => box.remove());
    box.append(close, t, m);
    ensureHost().appendChild(box);
    setTimeout(() => box.remove(), level === 'warn' ? 20000 : 12000);
  }

  function speak(message) {
    try {
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(message);
      u.lang = 'zh-CN';
      speechSynthesis.speak(u);
    } catch (_) {
      /* TTS unavailable */
    }
  }

  // Flash the tab title while the page is not focused (extra reminder channel).
  let flashTimer = null;
  function flashTitle(text) {
    if (flashTimer) return;
    const original = document.title;
    let on = false;
    flashTimer = setInterval(() => {
      on = !on;
      document.title = on ? `【${text}】${original}` : original;
    }, 1000);
    setTimeout(() => {
      clearInterval(flashTimer);
      flashTimer = null;
      document.title = original;
    }, 30000);
  }

  // ---- answer confirmation modal ----
  function confirmModal({ requestId, problemId, problemType, body, options, answers, confidence }) {
    document.getElementById('__ykt_confirm_host__')?.remove();
    const host = document.createElement('div');
    host.id = '__ykt_confirm_host__';
    host.style.cssText =
      'position:fixed;inset:0;background:rgba(17,24,39,.45);z-index:2147483647;display:flex;align-items:center;justify-content:center;font:' +
      FONT +
      ';';
    const card = document.createElement('div');
    card.style.cssText =
      'background:#fff;border-radius:12px;width:420px;max-width:92vw;padding:16px 18px;color:#1F2937;box-shadow:0 12px 32px rgba(0,0,0,.24);';

    const head = document.createElement('div');
    head.style.cssText = 'font-weight:600;font-size:14px;margin-bottom:8px;';
    head.textContent = `确认提交 · ${problemId}`;

    const q = document.createElement('div');
    q.style.cssText = 'max-height:120px;overflow:auto;background:#F9FAFB;border:1px solid #E5E7EB;border-radius:8px;padding:8px 10px;margin-bottom:8px;color:#374151;';
    q.textContent = (body || '（题干在幻灯片图片中，插件只拿到了选项）').slice(0, 400);

    const optBox = document.createElement('div');
    optBox.style.cssText = 'color:#4B5563;font-size:12px;margin-bottom:8px;';
    optBox.textContent = (options || []).map((o) => `${o.key}. ${o.value}`).join('　');
    if (!options || options.length === 0) optBox.style.display = 'none';

    const label = document.createElement('div');
    label.style.cssText = 'font-size:12px;color:#6B7280;margin-bottom:4px;';
    label.textContent = `DeepSeek 答案（置信度 ${confidence ?? '?'}）——可直接修改后提交`;

    const input = document.createElement('input');
    input.type = 'text';
    input.value = (answers || []).join(',');
    input.style.cssText =
      'width:100%;padding:8px 10px;border:1px solid #D1D5DB;border-radius:8px;font:inherit;margin-bottom:12px;';

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;';
    const cancel = document.createElement('button');
    cancel.textContent = '取消';
    const submit = document.createElement('button');
    submit.textContent = '确认提交';
    submit.style.cssText = 'background:#4F46E5;color:#fff;border:none;';
    [cancel, submit].forEach((b) => {
      b.style.cssText += 'padding:7px 16px;border-radius:8px;cursor:pointer;font:inherit;border:1px solid #D1D5DB;';
      row.appendChild(b);
    });
    submit.style.cssText += 'background:#4F46E5;color:#fff;border-color:#4F46E5;';

    const done = (action) => {
      const raw = input.value.trim();
      const list = raw ? raw.split(/[,，\s]+/).filter(Boolean) : [];
      try {
        chrome.runtime.sendMessage({ type: 'CONFIRM_RESULT', requestId, action, answers: list });
      } catch (_) {
        /* worker asleep */
      }
      host.remove();
    };
    cancel.addEventListener('click', () => done('cancel'));
    submit.addEventListener('click', () => done('submit'));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') done('submit');
    });

    card.append(head, q, optBox, label, input, row);
    host.appendChild(card);
    document.body.appendChild(host);
    setTimeout(() => input.focus(), 50);
    // fail-safe: if the worker never hears back, it treats this as a cancel
    setTimeout(() => host.remove(), 90000);
  }

  // ---- subjective solution panel ----
  function solutionPanel(problemId, text) {
    document.getElementById('__ykt_solution_host__')?.remove();
    const host = document.createElement('div');
    host.id = '__ykt_solution_host__';
    host.style.cssText =
      'position:fixed;right:16px;bottom:16px;width:340px;max-width:92vw;max-height:52vh;overflow:auto;background:#fff;border:1px solid #E5E7EB;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.16);padding:14px 16px;z-index:2147483646;font:' +
      FONT +
      ';color:#1F2937;';
    const head = document.createElement('div');
    head.style.cssText = 'font-weight:600;margin-bottom:6px;';
    head.textContent = `主观题解析 · ${problemId}（不会自动提交）`;
    const body = document.createElement('div');
    body.style.cssText = 'white-space:pre-wrap;color:#374151;';
    body.textContent = text || '(空)';
    const close = document.createElement('button');
    close.textContent = '关闭';
    close.style.cssText = 'margin-top:10px;padding:5px 14px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;font:inherit;';
    close.addEventListener('click', () => host.remove());
    host.append(head, body, close);
    document.body.appendChild(host);
  }

  window.__yktUi = {
    notify(title, message, level = 'info', voice = false) {
      toast(title, message, level);
      flashTitle(title);
      if (voice) speak(`${title}。${message || ''}`);
    },
    confirm: confirmModal,
    solution: solutionPanel,
    scheduleAt(fireAt, payload) {
      const delay = Math.max(0, Number(fireAt) - Date.now());
      const id = setTimeout(() => {
        timers.delete(id);
        chrome.runtime.sendMessage({ type: 'PAGE_TIMER_FIRED', payload });
      }, delay);
      timers.add(id);
      return delay;
    },
  };
})();
