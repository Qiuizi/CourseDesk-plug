// MAIN world injection: intercept WebSocket / XHR / fetch on yuketang pages.
// Runs before page scripts (document_start). Forwards events to the ISOLATED
// content script via window.postMessage. Self-contained on purpose: MAIN world
// scripts cannot use ES module imports.
//
// Ported from reference/Yuketang-JS/src/utils/ws-mitm.ts + xhr-spy.ts and
// reference/yuketang-helper-auto/ykt-helper/src/net/*-interceptor.js
(() => {
  if (window.__yktHookInstalled) return;
  window.__yktHookInstalled = true;

  const PM_SOURCE = 'ykt-deepseek-ext';
  const post = (type, payload) => {
    try {
      window.postMessage({ source: PM_SOURCE, type, payload }, '*');
    } catch (_) {
      /* page may be navigating */
    }
  };
  const guard = (fn) => {
    try {
      fn();
    } catch (_) {
      /* never break the page */
    }
  };

  // ---------- WebSocket MITM ----------
  const OrigWS = window.WebSocket;
  class HookedWS extends OrigWS {
    constructor(url, protocols) {
      super(url, protocols);
      const wsUrl = String(url);
      if (!/wsapp/i.test(wsUrl)) return;

      const emit = (data) =>
        guard(() => {
          if (typeof data === 'string') post('WS_RECV', { url: wsUrl, data });
        });
      const emitSend = (data) =>
        guard(() => {
          if (typeof data === 'string') post('WS_SEND', { url: wsUrl, data });
        });

      const origSend = this.send.bind(this);
      this.send = (data) => {
        emitSend(data);
        return origSend(data);
      };

      const origAdd = this.addEventListener.bind(this);
      this.addEventListener = (type, listener, opts) => {
        if (type === 'message') {
          const wrapped = (ev) => {
            emit(ev.data);
            if (typeof listener === 'function') listener(ev);
            else if (listener && listener.handleEvent) listener.handleEvent(ev);
          };
          return origAdd('message', wrapped, opts);
        }
        return origAdd(type, listener, opts);
      };

      // onmessage property: wrap once, rewrap on reassignment
      let userOnMessage = null;
      let wrappedListener = null;
      Object.defineProperty(this, 'onmessage', {
        get: () => userOnMessage,
        set: (cb) => {
          userOnMessage = cb;
          if (wrappedListener) origRemove(wrappedListener);
          wrappedListener = (ev) => {
            emit(ev.data);
            if (cb) cb.call(this, ev);
          };
          origAdd('message', wrappedListener);
        },
        configurable: true,
      });
      const origRemove = this.removeEventListener.bind(this);
    }
  }
  window.WebSocket = HookedWS;

  // ---------- XHR MITM ----------
  // Captures: Set-Auth response header (bearer token) + presentation payloads.
  const origOpen = XMLHttpRequest.prototype.open;
  const origXhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__yktUrl = String(url);
    return origOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    this.addEventListener('load', () =>
      guard(() => {
        const url = this.responseURL || this.__yktUrl || '';
        if (!/yuketang\.cn/.test(url)) return;
        const auth = this.getResponseHeader('Set-Auth');
        if (auth) post('AUTH_TOKEN', { token: auth });
        if (/presentation\/fetch/.test(url)) {
          let json = null;
          try {
            json = JSON.parse(this.responseText);
          } catch (_) {
            /* not json */
          }
          if (json) post('PRESENTATION_DATA', { url, json });
        }
      })
    );
    return origXhrSend.call(this, body);
  };

  // ---------- fetch MITM (Chrome 141+ may switch to fetch) ----------
  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const resp = await origFetch.apply(this, args);
    guard(() => {
      const req = args[0];
      const url = typeof req === 'string' ? req : req && req.url ? req.url : '';
      if (!/yuketang\.cn/.test(url)) return;
      const auth = resp.headers.get('Set-Auth');
      if (auth) post('AUTH_TOKEN', { token: auth });
      if (/presentation\/fetch/.test(url)) {
        resp
          .clone()
          .json()
          .then((json) => post('PRESENTATION_DATA', { url, json }))
          .catch(() => {});
      }
    });
    return resp;
  };

  // ---------- geolocation override (opt-in) ----------
  // Runs in the MAIN world because navigator.geolocation cannot be replaced from
  // the ISOLATED world. Config comes from localStorage (same origin, readable
  // here); the ISOLATED content script keeps it in sync whenever settings change.
  try {
    const raw = window.localStorage.getItem('__ykt_geo__');
    const cfg = raw ? JSON.parse(raw) : null;
    if (cfg && cfg.enabled) {
      const position = {
        coords: {
          latitude: Number(cfg.lat),
          longitude: Number(cfg.lng),
          accuracy: Number(cfg.accuracy) || 20,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
        },
        timestamp: Date.now(),
      };
      const succeed = (cb) => {
        if (typeof cb === 'function') setTimeout(() => cb(position), 10);
      };
      const original = navigator.geolocation;
      const patched = {
        getCurrentPosition(success, error, options) {
          if (original && typeof original.getCurrentPosition === 'function' && cfg.fallbackReal) {
            return original.getCurrentPosition.call(original, success, error, options);
          }
          succeed(success);
        },
        watchPosition(success) {
          succeed(success);
          return 1;
        },
        clearWatch() {},
      };
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: patched });
      post('GEO_OVERRIDE', position.coords);
    }
  } catch (_) {
    /* geolocation stays untouched */
  }

  post('HOOK_READY', { url: location.href });
})();
