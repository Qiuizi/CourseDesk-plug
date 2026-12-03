#!/usr/bin/env node
// 学习通助手中继（relay）——Chrome 扩展无法直接跑本地命令，
// 由本进程代发：扩展 POST /notify → lark-cli bot → 飞书「秘书团」群。
//
// 用法：node relay/relay.mjs   （或跑 relay/install-autostart.ps1 开机自启）
// 环境变量：
//   XXT_CHAT_ID    目标群 id（默认：秘书团 oc_f8d0a2e39868c197c1a242974be1a544）
//   XXT_RELAY_PORT 监听端口（默认 8788）
//
// 接口（扩展调用）：
//   POST /notify  {title, text}   推送一条群消息
//   GET  /health                  {ok, chatId, lastError}
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CHAT_ID = process.env.XXT_CHAT_ID || 'oc_f8d0a2e39868c197c1a242974be1a544';
const PORT = Number(process.env.XXT_RELAY_PORT || 8788);
const LOG_FILE = path.join(__dirname, 'relay.log');

// lark-cli 入口：node <run.js> <args>。不用 shell 调用，避免含空格/特殊字符的
// 文本参数被命令行拆分（lark-cli 会拒绝位置参数）。
const NODE_EXE =
  process.env.XXT_NODE_EXE ||
  'C:\\Users\\123\\.workbuddy\\binaries\\node\\versions\\22.22.2-6\\node.exe';
const CLI_RUN_JS =
  process.env.XXT_LARK_RUN_JS ||
  'C:\\Users\\123\\.workbuddy\\binaries\\node\\cli-connector-packages\\node_modules\\@larksuite\\cli\\scripts\\run.js';

const ENV = { ...process.env, LARKSUITE_CLI_NO_UPDATE_NOTIFIER: '1', LARKSUITE_CLI_NO_SKILLS_NOTIFIER: '1' };

let lastError = '';

function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_FILE, line + '\n');
  } catch (_) {
    /* logging must never break the relay */
  }
}

function runCli(args, { timeoutMs = 20000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(NODE_EXE, [CLI_RUN_JS, ...args], { env: ENV, windowsHide: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`lark-cli timeout: ${args.join(' ')}`));
    }, timeoutMs);
    child.stdout.on('data', (d) => (out += d.toString()));
    child.stderr.on('data', (d) => (err += d.toString()));
    child.on('error', (e) => reject(new Error(`spawn failed: ${e.message}`)));
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(err.slice(0, 300) || `exit ${code}`));
      try {
        resolve(JSON.parse(out));
      } catch (parseErr) {
        reject(new Error(`bad json: ${out.slice(0, 200)}`));
      }
    });
  });
}

/** 推送一条群消息。text 已由调用方拼好（含「学习通助手」署名）。 */
async function pushToChat(text) {
  await runCli(['im', '+messages-send', '--chat-id', CHAT_ID, '--as', 'bot', '--text', text]);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, chatId: CHAT_ID, lastError }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/notify') {
    let body = '';
    req.on('data', (c) => {
      body += c.toString();
      if (body.length > 64 * 1024) req.destroy(); // 防御：消息体上限 64KB
    });
    req.on('end', async () => {
      try {
        const { title = '', text = '' } = JSON.parse(body || '{}');
        const full = `【学习通助手】${title}\n${text}`.trim();
        await pushToChat(full);
        lastError = '';
        log('notify ok:', title);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        lastError = String(err.message || err);
        log('notify failed:', lastError);
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: lastError }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: false, error: 'not found' }));
});

server.listen(PORT, '127.0.0.1', () => {
  log(`学习通 relay listening on http://127.0.0.1:${PORT} → chat ${CHAT_ID}`);
});
