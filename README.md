# CourseDesk-plug（雨课堂 × 学习通 浏览器插件版）

> ⚠️ **本仓库已归档（archived / 只读）。** 插件版已收拢进主仓库 **CourseDesk** 的 [`extension/`](https://github.com/Qiuizi/CourseDesk/tree/main/extension) 目录，统一维护、随主仓库一起发版。
> - 最新插件（MV3，零构建）：<https://github.com/Qiuizi/CourseDesk/tree/main/extension>
> - 下载 `CourseDesk-plug-*.zip`：<https://github.com/Qiuizi/CourseDesk/releases>
> - 桌面版：<https://github.com/Qiuizi/CourseDesk>
>
> 本仓库保留作历史存档，不再更新。


> 桌面版：[**CourseDesk**](https://github.com/Qiuizi/CourseDesk) · 插件版：[**CourseDesk-plug**](https://github.com/Qiuizi/CourseDesk-plug) · [下载 Release](https://github.com/Qiuizi/CourseDesk-plug/releases) · [更新日志](CHANGELOG.md) · License: MIT

CourseDesk 的**浏览器扩展版**：把 `yuketang_plugin`（雨课堂）与 `XueXiTongPlugin`（学习通，仅系统 A 的扩展部分；系统 B 的油猴刷课脚本 `course-bot/xxt-course.user.js` 不并入）合并为一个 MV3 扩展。
桌面/工作台版见 [Qiuizi/CourseDesk](https://github.com/Qiuizi/CourseDesk)。

## 目录结构
```
CourseDesk-plug/                ← 加载这个目录（含 manifest.json 的根）
├─ manifest.json                ← 合并后的清单（根清单）
├─ build.mjs                    ← 构建脚本（esbuild）
├─ package.json / tsconfig.json
├─ icons/icon48.png, icon128.png
├─ src/
│  ├─ background-entry.ts       ← 合并入口：同时加载雨课堂 + 学习通两个 service worker 逻辑
│  ├─ popup/popup.html          ← 合并弹窗（雨课堂 / 学习通 双 Tab）
│  ├─ options/options.html      ← 合并设置页（双 Tab，Leaflet 选点共用）
│  ├─ yuketang/ …               ← 雨课堂原源码（整体拷贝）
│  └─ xxt/ …                    ← 学习通原源码（整体拷贝，含共享模块）
├─ dist/                        ← 构建产物（扩展实际加载这里，已随仓库提交）
├─ docs/                        ← 雨课堂接口活规格 / 抓包手册
├─ relay/                       ← 本机飞书中继（node relay.mjs）
└─ 雨课堂故障诊断.md             ← 「不能提醒 / 提交报错」排查结论
```

## 构建
```bash
cd CourseDesk-plug
node build.mjs          # 生产构建
node build.mjs --watch  # 开发监听
```
> `dist/` 已随仓库提交，可直接加载；改动源码后再构建。若在 Linux/WSL 下 `@esbuild/win32-x64` 报平台不符，执行
> `npm install --no-save @esbuild/linux-x64@0.24.0` 补上当前平台二进制即可（Windows 原生 node 直接构建无需处理）。

## 加载
Chrome / Edge → 扩展管理 → 打开「开发者模式」→「加载已解压的扩展程序」→ 选择 **CourseDesk-plug 根目录**（`manifest.json` 所在目录，不是 `dist/`）。

## 合并要点（为什么不冲突）
- **后台**：`background-entry.ts` 同时 `import` 两个子应用的 background，两个 `chrome.runtime.onMessage` 监听器各自处理自己的消息；两个路由的 `default` 分支都改为 `break`（不再 `sendResponse('unknown')` 抢答对方消息）。
- **告警**：雨课堂 `ykt-poll / ykt-health / ykt-relay`，学习通 `xxt-monitor / xxt-monitor-resume`，名字隔离，互不覆盖。
- **UI**：弹窗/设置页各拆成 `ykt.js` 与 `xxt.js` 两个独立打包模块，分别绑定各自 Tab 内的 DOM，元素 id 已做区分（学习通保存按钮改为 `xxt-save/xxt-reset/xxt-saved`）。
- **权限**：合并 `host_permissions`，并补上 `https://api.deepseek.com/*`（雨课堂 DeepSeek 答题需要）。

## 版本校验
- `tsc --noEmit` 通过（类型检查 0 错误）。
- `dist/background.js` 以 chrome 桩加载：2 个 onMessage / 2 个 onAlarm / 2 个 onInstalled / 2 个 onStartup 监听器全部注册成功；`xxt getStatus` 正确返回；`ykt GET_STATUS` 走真实接口（401 = 无登录态）。
- 合并弹窗/设置页所有 JS 引用的元素 id 均能在对应 HTML 中找到（无缺失）。

## License

[MIT](LICENSE) © 2026 Qiuizi。个人本地测试用途：只操作自己的账号、只在自己的机器上跑、不对外提供服务。
