// Merged MV3 service-worker entry point.
//
// The two original extensions were fully self-registering service workers:
//   - yuketang: src/yuketang/background/index.js  (alarms ykt-poll / ykt-health / ykt-relay)
//   - xxt:      src/xxt/background.ts             (alarms xxt-monitor / xxt-monitor-resume)
// Importing each for its side effects runs BOTH backgrounds inside one worker.
// They keep separate alarm names, separate storage keys (ykt: chrome.storage.sync
// 'settings'; xxt: chrome.storage.local 'xxt.config') and separate message types
// (UPPER_SNAKE for yuketang vs camelCase for xxt), so they coexist. Each router's
// `default` branch was changed to NOT reply, so one app never pre-empts the other.
import './yuketang/background/index.js';
import './xxt/background';
