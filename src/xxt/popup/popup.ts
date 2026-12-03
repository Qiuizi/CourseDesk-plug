import type { Config } from '../shared/types';

interface StatusResp {
  config: Config;
  logs: { ts: number; level: string; msg: string }[];
  breaker: number;
  lastRound: {
    startedAt: number; finishedAt: number; courses: number;
    signAttempted: number; signSucceeded: number; signManual: number;
    breakerTripped: boolean; error?: string;
  } | null;
}

const $ = (id: string) => document.getElementById(id) as HTMLElement;

function fmtTime(ts: number): string {
  if (!ts) return '—';
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

async function refresh(): Promise<void> {
  const resp = (await chrome.runtime.sendMessage({ type: 'getStatus' })) as StatusResp;
  const cfg = resp.config;
  const last = resp.lastRound;

  $('st-state').textContent = cfg.killSwitch ? '已停止（kill switch）' : resp.breaker >= 3 ? '熔断中' : '监控中';
  ($('dot') as HTMLElement).className = `dot ${cfg.killSwitch ? 'off' : resp.breaker >= 3 ? 'warn' : 'on'}`;
  $('st-last').textContent = last ? fmtTime(last.finishedAt) : '尚未巡检';
  $('st-courses').textContent = last ? String(last.courses) : '—';
  $('st-sign').textContent = last ? `${last.signAttempted} / ${last.signSucceeded}` : '—';
  $('st-breaker').textContent = `${resp.breaker} / 3`;
  ($('btn-kill') as HTMLButtonElement).textContent = cfg.killSwitch ? '恢复监控' : '停止监控';

  const box = $('logs');
  box.innerHTML = '';
  for (const l of resp.logs.slice(0, 12)) {
    const div = document.createElement('div');
    div.className = `lv-${l.level}`;
    div.textContent = `${fmtTime(l.ts)} [${l.level}] ${l.msg}`;
    div.title = l.msg;
    box.appendChild(div);
  }
}

$('btn-run').addEventListener('click', async () => {
  ($('btn-run') as HTMLButtonElement).textContent = '巡检中…';
  await chrome.runtime.sendMessage({ type: 'runNow' });
  await refresh();
  ($('btn-run') as HTMLButtonElement).textContent = '立即巡检';
});

$('btn-kill').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'setKillSwitch' });
  await refresh();
});

$('btn-test').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'testNotify' });
  ($('btn-test') as HTMLButtonElement).textContent = '已发送 ✓';
  setTimeout(() => (($('btn-test') as HTMLButtonElement).textContent = '测试推送'), 2000);
});

$('btn-log').addEventListener('click', async () => {
  const resp = (await chrome.runtime.sendMessage({ type: 'exportLogs' })) as { json: string };
  const blob = new Blob([resp.json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `xxt-logs-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
});

$('link-opt').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

void refresh();
