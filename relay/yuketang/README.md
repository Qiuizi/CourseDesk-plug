# 秘书团中继（relay）

让飞书群里的消息能驱动雨课堂插件（双向对话）。插件本身只能用群「自定义机器人 Webhook」往群里发消息（单向），要在群里发指令让插件干活，必须有一个常驻进程接收群消息——就是这个中继。

## 运行

### 方式 A：开机自启（推荐，无窗口）

```powershell
pwsh -File relay/install-autostart.ps1            # 安装
pwsh -File relay/install-autostart.ps1 -Uninstall # 卸载
```

写 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` 启动项，优先用 `nodew.exe`，登录后静默在后台运行。

### 方式 B：手动（调试）

```bash
cd D:/Qiuizi/project/yuketang_plugin
node relay/relay.mjs
```

手动方式必须让窗口保持打开；挂在临时 shell 里会随会话结束被杀（插件表现为"连不上中继"）。

环境变量（都有默认值）：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `RELAY_CHAT_ID` | 秘书团群 id | 要监听的群 |
| `RELAY_PORT` | 8787 | 本地 HTTP 端口（插件设置里要一致） |
| `RELAY_INTERVAL_MS` | 3000 | 群消息轮询间隔，别调太短（会限流） |

状态与日志：`relay/state.json`、`relay/relay.log`。

## 接口（插件调用）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | `{ok, chatId, queued, lastError}` |
| GET | `/commands` | 取走待处理命令（队列清空） |
| GET | `/commands?peek=1` | 只看不取（调试） |
| POST | `/reply` | `{text}` — 以 bot 身份把文字发到群里 |
| POST | `/log` | 扩展的错误日志 → 落盘到 `logs/ykt-YYYY-MM-DD.jsonl` |

## 群里的命令

| 命令 | 作用 |
|---|---|
| `状态` / `status` | 当前状态摘要（在课、作业、缓存题目、待确认答案、错误数） |
| `作业` / `hw` | 作业与考试列表 |
| `答案 <题目id>` | 立即解题，把答案发到群里（**不提交**） |
| `确认 <题目id>` | 提交上次的答案（考试类永远拒绝） |
| `检查` / `health` | 立即跑接口健康检查 |
| `错误` / `errors` | 最近 5 条错误 |
| `帮助` / `help` | 命令说明 |

## 当前状态（2026-10-14 实测通过）

端到端已验证：用户群消息 → 中继入队 → （插件执行）→ 中继回群。

- ✅ 用户身份读群消息：`lark-cli im +chat-messages-list --as user --order desc`（注意返回字段是 `messages` 不是 `items`）
- ✅ 以用户身份发消息做自测：需 `im:message.send_as_user` scope（已授权）
- ✅ `/reply` 以 bot 身份发消息到群
- ❌ 事件订阅长连接：仍不可用（`another event bus is already connected`，全局只允许一个），所以走轮询
- ❌ bot 身份读群消息：无权限（230027），所以轮询必须用 user 身份

排错提示：
- 中继必须**独立常驻**（自己的终端窗口或进程管理器）。挂在临时 shell 里会随会话结束被杀掉，表现是插件报"连不上中继"。
- 轮询间隔别低于 3 秒，避免触发飞书限流。
- 群 id 变了就改 `RELAY_CHAT_ID`；插件设置里的中继地址要与 `RELAY_PORT` 一致。

