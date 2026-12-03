#!/usr/bin/env node
// 秘书团中继（relay）——让飞书群消息能驱动雨课堂插件。
//
// 为什么需要它：Chrome 扩展只能用群「自定义机器人 Webhook」往群里发消息，
// 那是单向通道；要在群里发指令让插件干活，需要一个常驻进程接收群消息。
// 事件订阅（长连接）被占用，因此这里用轮询群历史的方式接收命令，
// 身份走 user（bot 没有读群消息的权限）。
//
// 用法：node relay/relay.mjs
//   环境变量：RELAY_CHAT_ID（默认秘书团群）、RELAY_PORT（默认 8787）、RELAY_INTERVAL_MS（默认 3000）
//
// 接口（扩展调用）：
//   GET  /health              中继状态
//   GET  /commands            取新命令（扩展轮询）
//   POST /reply  {text}       让中继把文字发到群里（以 bot 身份）
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CHAT_ID = process.env.RELAY_CHAT_ID || 'oc_f8d0a2e39868c197c1a242974be1a544';
const PORT = Number(process.env.RELAY_PORT || 8787);
const INTERVAL_MS = Number(process.env.RELAY_INTERVAL_MS || 3000);
const STATE_FILE = path.join(__dirname, 'state.json');
const LOG_FILE = path.join(__dirname, 'relay.log');

const ENV = { ...process.env, LARKSUITE_CLI_NO_UPDATE_NOTIFIER: '1', LARKSUITE_CLI_NO_SKILLS_NOTIFIER: '1' };

const LOG_MAX_BYTES = 2 * 1024 * 1024; // keep the log from growing without bound

function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}`;
  console.log(line);
  try {
    // Rotate: when the file exceeds the cap, keep only the newest half.
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > LOG_MAX_BYTES) {
      const lines = fs.readFileSync(LOG_FILE, 'utf8').split('\n');
      fs.writeFileSync(LOG_FILE, lines.slice(Math.floor(lines.length / 2)).join('\n'));
    }
    fs.appendFileSync(LOG_FILE, line + '\n');
  } catch (_) {
    /* logging must never break the relay */
  }
}

function loadState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return { seen: parsed.seen || [], queue: parsed.queue || [] };
  } catch (_) {
    return { seen: [], queue: [] };
  }
}

function saveState(state) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    log('state write failed:', err.message);
  }
}

let state = loadState();
let polling = false;
let lastError = '';

function runCli(args, { timeoutMs = 20000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('lark-cli', args, { env: ENV, shell: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`lark-cli timeout: ${args.join(' ')}`));
    }, timeoutMs);
    child.stdout.on('data', (d) => (out += d.toString()));
    child.stderr.on('data', (d) => (err += d.toString()));
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(err.slice(0, 300) || `exit ${code}`));
      try {
        resolve(JSON.parse(out));
      } catch (parseErr) {
        reject(new Error(`bad json: ${out.slice(0, 200)}`));
      }
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

async function sendToGroup(text) {
  const res = await runCli(['im', '+messages-send', '--chat-id', CHAT_ID, '--as', 'bot', '--text', text]);
  if (!res || res.ok === false) throw new Error(`send failed: ${JSON.stringify(res).slice(0, 200)}`);
  return res;
}

// ---- command polling ----

async function pollOnce() {
  if (polling) return;
  polling = true;
  try {
    // NOTE: --order asc returns nothing on this CLI build; desc works, so we
    // reverse locally to process oldest-first.
    const res = await runCli([
      'im', '+chat-messages-list',
      '--chat-id', CHAT_ID,
      '--as', 'user',
      '--order', 'desc',
      '--page-size', '20',
      '--json',
    ]);
    if (!res || res.ok === false) throw new Error(`list failed: ${JSON.stringify(res).slice(0, 200)}`);
    lastError = '';
    const data = res.data || {};
    const items = (data.items || data.messages || []).slice().reverse();
    let changed = false;
    for (const msg of items) {
      if (!msg || !msg.message_id) continue;
      if (state.seen.includes(msg.message_id)) continue;
      state.seen.push(msg.message_id);
      state.seen = state.seen.slice(-80);
      changed = true;
      const fromUser = msg.sender && msg.sender.sender_type === 'user';
      if (fromUser && msg.msg_type === 'text' && msg.content) {
        state.queue.push({ id: msg.message_id, text: String(msg.content).trim(), ts: Date.now() });
        log('command:', state.queue[state.queue.length - 1].text);
      }
    }
    if (changed) saveState(state);
  } catch (err) {
    lastError = err.message;
    log('poll error:', err.message);
  } finally {
    polling = false;
  }
}

// ---- http server ----

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 200000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_) {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();

  try {
    if (url.pathname === '/health') {
      return json(res, { ok: true, chatId: CHAT_ID, queued: state.queue.length, lastError });
    }
    if (url.pathname === '/commands') {
      // Optional ?peek=1 keeps the queue intact (used by /status debugging)
      const peek = url.searchParams.get('peek') === '1';
      const commands = peek ? state.queue.slice() : state.queue.splice(0, state.queue.length);
      if (!peek && commands.length) saveState(state);
      log(`commands -> ${commands.length}`);
      return json(res, { ok: true, commands });
    }
    if (url.pathname === '/log' && req.method === 'POST') {
      const entry = await readBody(req);
      const dir = path.join(__dirname, 'logs');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const day = new Date().toISOString().slice(0, 10);
      fs.appendFileSync(path.join(dir, `ykt-${day}.jsonl`), JSON.stringify(entry) + '\n');
      return json(res, { ok: true });
    }
    if (url.pathname === '/reply' && req.method === 'POST') {
      const body = await readBody(req);
      const text = String(body.text || '').slice(0, 4000);
      if (!text) return json(res, { ok: false, error: 'empty text' });
      await sendToGroup(text);
      log('reply sent:', text.slice(0, 60).replace(/\n/g, ' '));
      return json(res, { ok: true });
    }
    return json(res, { ok: false, error: 'not found' }, 404);
  } catch (err) {
    return json(res, { ok: false, error: err.message }, 500);
  }
});

function json(res, payload, code = 200) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

server.listen(PORT, '127.0.0.1', () => {
  log(`秘书团中继已启动 http://127.0.0.1:${PORT}  群=${CHAT_ID}`);
  log(`轮询间隔 ${INTERVAL_MS}ms；在群里发消息即可下发给雨课堂插件`);
});

setInterval(pollOnce, INTERVAL_MS);
pollOnce();

process.on('SIGINT', () => {
  log('relay stopped');
  process.exit(0);
});
