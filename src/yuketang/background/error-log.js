// Error log: persisted ring buffer (chrome.storage.local, survives restarts) plus
// a mirrored copy in the local relay's log file, so failures can be inspected
// after the fact without opening DevTools. Every failure path in the extension
// funnels through recordError().
const MAX_ENTRIES = 200;

// Best-effort mirror to the relay: POST /log -> relay/logs/*.jsonl on disk.
async function mirrorToRelay(entry) {
  try {
    const stored = await chrome.storage.sync.get('settings');
    const url = (stored.settings?.relayUrl || 'http://127.0.0.1:8787').replace(/\/+$/, '');
    if (!stored.settings?.relayEnabled) return;
    await fetch(`${url}/log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
      signal: AbortSignal.timeout(1500),
    });
  } catch (_) {
    /* relay not running - the storage copy is still there */
  }
}

export async function recordError(source, message, detail = '') {
  const entry = {
    at: Date.now(),
    ts: new Date().toISOString(),
    source: String(source || 'unknown'),
    message: String(message || '').slice(0, 300),
    detail: String(detail || '').slice(0, 1500),
  };
  try {
    const stored = await chrome.storage.local.get('errorLog');
    const list = stored.errorLog || [];
    list.unshift(entry);
    await chrome.storage.local.set({ errorLog: list.slice(0, MAX_ENTRIES), errorCount: list.length });
  } catch (err) {
    // storage itself failed - last resort is the console only
    console.error('[ykt] error-log write failed', err);
  }
  console.error(`[ykt:${entry.source}] ${entry.message}`, entry.detail);
  void mirrorToRelay(entry);
  return entry;
}

export async function listErrors() {
  const stored = await chrome.storage.local.get('errorLog');
  return stored.errorLog || [];
}

export async function errorCount() {
  const stored = await chrome.storage.local.get('errorCount');
  return stored.errorCount || 0;
}

export async function clearErrors() {
  await chrome.storage.local.set({ errorLog: [], errorCount: 0 });
}
