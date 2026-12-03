// Message protocol shared between page hook, content script and service worker.

// 注：postMessage 的信封常量 'ykt-deepseek-ext' 在 injected/hook.js（MAIN world）与
// content/index.js（classic script）中各自内联——这两处无法 import，故此处不再重复定义。

// chrome.runtime message types
export const MSG = {
  GET_STATUS: 'GET_STATUS',
  GET_SETTINGS: 'GET_SETTINGS',
  SET_MONITOR: 'SET_MONITOR',
  TEST_NOTIFY: 'TEST_NOTIFY',
  TEST_FEISHU: 'TEST_FEISHU',
  TEST_RELAY: 'TEST_RELAY',
  GET_ERRORS: 'GET_ERRORS',
  CLEAR_ERRORS: 'CLEAR_ERRORS',
  RUN_HEALTH: 'RUN_HEALTH',
  RESET_BASELINE: 'RESET_BASELINE',
  CONFIRM_RESULT: 'CONFIRM_RESULT',
  APPROVAL_DECISION: 'APPROVAL_DECISION',
  LIST_APPROVALS: 'LIST_APPROVALS',
  PAGE_ERROR: 'PAGE_ERROR',
  AUTH_TOKEN: 'AUTH_TOKEN',
  IDENTITY: 'IDENTITY',
  PAGE_READY: 'PAGE_READY',
  CONTENT_LOADED: 'CONTENT_LOADED',
  WS_EVENT: 'WS_EVENT',
  WS_SEND_LOG: 'WS_SEND_LOG',
  PRESENTATION_DATA: 'PRESENTATION_DATA',
  PAGE_TIMER_FIRED: 'PAGE_TIMER_FIRED',
};
