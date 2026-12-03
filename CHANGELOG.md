# 更新日志 / Fix Log

## v0.2.1 — 合并插件版 bug 修复

在「雨课堂 + 学习通」合并为单一扩展（CourseDesk-plug）后，针对合并与原有逻辑做了一轮 bug 审计与修复。

### 合并/架构
- 两个 Service Worker 合并为 `src/background-entry.ts` 单一入口；两套 `onMessage` 路由的 `default` 分支改为 `break`，不再用 `sendResponse('unknown')` 抢占对方消息。
- **消息端口修复**：两个 `onMessage` 监听器现在只 `return true` 认领**自己**的消息类型（雨课堂走 `MSG.*`，学习通走 `getStatus/runNow/...`），其余返回 `false`。修掉了合并后「message port closed before a response was received」告警与跨应用串消息。
- 合并 `host_permissions`，补 `https://api.deepseek.com/*`（雨课堂 DeepSeek 答题此前被权限拦截）。
- 弹窗/设置页拆分 `ykt.js` / `xxt.js` 双模块，DOM id 去冲突（学习通保存按钮 `xxt-save/xxt-reset/xxt-saved`）。

### 雨课堂（提醒/提交相关）
- **桌面通知静默丢失**：`chrome.notifications.create` 的 `basic` 类型缺 `iconUrl` 会抛错被吞，导致提醒不弹出。已补 `iconUrl` + `priority:2`。
- **提交失败仍标记已答**：`submitWithPolicy` 原来无条件 `markAnswered`，一次失败后不再重试。改为仅在 `resp.ok` 时标记并清 `pendingAnswer`，失败保留可重试。
- **作业列表端点未定义**：`ENDPOINTS.homeworkList` 未接入却仍 `fetch(BASE_URL + undefined)`，每轮产生「获取作业列表失败」。已加守卫：端点未验证时直接跳过（`homeworkApiOk=false`），不再刷错误日志。
- **弹窗打开即打接口**：`getStatus()` 原来每次打开 popup 都实时请求 `courseList`，未登录时 401 刷满错误日志、popup 卡顿。改为读取轮询缓存的登录态；仅在从未解析时做一次**静默**探测（401/403 不计错误）。
- **瞬时失败清空状态**：`pollOnLesson` 在网络抖动/401 时把 `onLesson` 清空并重置 `prevIds`，导致课程列表闪烁、下一次成功又把所有课当「新课」重复提醒。改为失败时保留上次在课列表，仅刷新登录标记。

### 学习通
- **截止时间解析漏报**：`parseLeftHours('0小时30分钟')` 旧实现返回 `null`（有「小时」就忽略「分钟」），30 分钟内作业漏报 `dueSoon`。改为按 天/小时/分钟 累加换算。
- `onMessage` 端口修复同上（只认领 `getStatus/runNow/setKillSwitch/testNotify/exportLogs`）。

### 校验
- `node build.mjs` 成功；`tsc -p tsconfig.json --noEmit` 0 错误。
- 桩加载 `dist/background.js`：两套 `onMessage/onAlarm/onInstalled/onStartup` 监听各 2 个；`ykt GET_STATUS` 与 `xxt getStatus` 均正确返回；未知消息不再悬挂端口。

## v0.2.0 — 首次合并

- 由 `yuketang_plugin` + `XueXiTongPlugin`（系统 A 扩展部分；系统 B 油猴刷课脚本不并入）合并为单一 MV3 扩展。
