// 构建合并版扩展：esbuild 分别打包 background / popup / options，拷贝内容脚本、HTML、Leaflet、图标。
// 加载方式：Chrome → 扩展 → 开发者模式 → 加载已解压的扩展 → 选择本目录（含 manifest.json 的根目录）。
import * as esbuild from 'esbuild';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
process.chdir(__dirname);

const watch = process.argv.includes('--watch');

rmSync('dist', { recursive: true, force: true });
for (const d of ['dist/popup', 'dist/options', 'dist/content', 'dist/vendor/leaflet/images']) {
  mkdirSync(d, { recursive: true });
}
mkdirSync('icons', { recursive: true });

// 打包目标：background 合并两个子应用；popup/options 各出 ykt 与 xxt 两个独立模块（互不覆盖 DOM id）
const targets = [
  ['src/background-entry.ts', 'dist/background.js'],
  ['src/yuketang/popup/index.js', 'dist/popup/ykt.js'],
  ['src/xxt/popup/popup.ts', 'dist/popup/xxt.js'],
  ['src/yuketang/options/index.js', 'dist/options/ykt.js'],
  ['src/xxt/options/options.ts', 'dist/options/xxt.js'],
];

const common = { bundle: true, format: 'esm', target: 'chrome114', platform: 'browser', logLevel: 'info', legalComments: 'none' };

if (watch) {
  for (const [entry, out] of targets) {
    const ctx = await esbuild.context({ entryPoints: [entry], outfile: out, ...common });
    await ctx.watch();
    console.log(`[watch] ${out}`);
  }
} else {
  for (const [entry, out] of targets) {
    await esbuild.build({ entryPoints: [entry], outfile: out, ...common });
  }
}

// 内容脚本：本身是自包含 IIFE，直接拷贝（content script 不支持 ESM import）
copyFileSync('src/yuketang/content/toast.js', 'dist/content/ykt-toast.js');
copyFileSync('src/yuketang/content/index.js', 'dist/content/ykt-content.js');
copyFileSync('src/yuketang/injected/hook.js', 'dist/content/ykt-hook.js');

// HTML
copyFileSync('src/popup/popup.html', 'dist/popup/popup.html');
copyFileSync('src/options/options.html', 'dist/options/options.html');

// Leaflet（本地化，避免 CDN 不可达）
copyFileSync('node_modules/leaflet/dist/leaflet.js', 'dist/vendor/leaflet/leaflet.js');
copyFileSync('node_modules/leaflet/dist/leaflet.css', 'dist/vendor/leaflet/leaflet.css');
for (const img of ['marker-icon.png', 'marker-icon-2x.png', 'marker-shadow.png', 'layers.png', 'layers-2x.png']) {
  try { copyFileSync(`node_modules/leaflet/dist/images/${img}`, `dist/vendor/leaflet/images/${img}`); } catch (_) {}
}

// 图标（manifest 与通知 iconUrl 使用根目录 icons/）
try { copyFileSync('src/icons/icon128.png', 'icons/icon128.png'); } catch (_) {}
try { copyFileSync('src/icons/icon48.png', 'icons/icon48.png'); } catch (_) {}

console.log('[build] done -> 加载根目录（含 manifest.json）');
