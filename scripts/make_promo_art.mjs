#!/usr/bin/env node
// 渲染 TapTap 上架用的 16:9 横版宣传图（1920×1080）与 1:1 方图（1440×1440）
// 用法：
//   node scripts/make_promo_art.mjs --title "游戏名" [--subtitle "副标题"] --bg 背景图.png --out-dir out [--only banner|square] [--chrome <chrome.exe>]
// 依赖：playwright-core（在运行目录 npm i playwright-core，或全局已装）+ 本机 Chromium/Chrome
// 字体：assets/promo/fonts/SmileySans-Oblique.ttf（得意黑，OFL 许可，见同目录 LICENSE-SmileySans.txt）
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROMO_DIR = path.resolve(__dirname, '..', 'assets', 'promo');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const title = args.title;
const subtitle = args.subtitle || '';
const bg = args.bg;
if (!title || !bg) {
  console.error('用法: node scripts/make_promo_art.mjs --title "游戏名" [--subtitle "副标题"] --bg 背景图.png --out-dir out');
  process.exit(2);
}
if (title.length > 10 || subtitle.length > 12) {
  console.error('提示：主标题建议 ≤8 字、副标题建议 ≤12 字，过长会溢出画面；请自行检查输出。');
}

const outDir = path.resolve(args['out-dir'] || path.join(process.cwd(), 'promo-out'));
fs.mkdirSync(outDir, { recursive: true });
const bgUrl = pathToFileURL(path.resolve(bg)).href;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const only = args.only; // banner | square | undefined
const jobs = [
  { key: 'banner', html: 'banner_art.html', out: 'banner_4_art.png', w: 1920, h: 1080 },
  { key: 'square', html: 'square_promo_art.html', out: 'square_promo_art.png', w: 1440, h: 1440 },
].filter(j => !only || only === j.key);

async function loadPlaywright() {
  try { return await import('playwright-core'); } catch {}
  try {
    const req = createRequire(path.join(process.cwd(), 'package.json'));
    const p = req.resolve('playwright-core');
    return await import(pathToFileURL(p).href);
  } catch {
    console.error('未找到 playwright-core：请先执行 `npm i playwright-core`（或在含 node_modules 的目录下运行）。');
    process.exit(1);
  }
}

function findChrome() {
  if (args.chrome) return args.chrome;
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const home = os.homedir();
  const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const candidates = [];
  // playwright 已下载的 chromium
  const pwRoots = [path.join(local, 'ms-playwright'), path.join(home, '.cache', 'ms-playwright'), path.join(home, 'Library', 'Caches', 'ms-playwright')];
  for (const root of pwRoots) {
    if (!fs.existsSync(root)) continue;
    for (const d of fs.readdirSync(root)) {
      if (!d.startsWith('chromium')) continue;
      candidates.push(
        path.join(root, d, 'chrome-win64', 'chrome.exe'),
        path.join(root, d, 'chrome-win', 'chrome.exe'),
        path.join(root, d, 'chrome-linux', 'chrome'),
        path.join(root, d, 'chrome-linux64', 'chrome'),
        path.join(root, d, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
      );
    }
  }
  candidates.push(
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  );
  const hit = candidates.find(p => p && fs.existsSync(p));
  if (!hit) {
    console.error('未找到 Chrome/Chromium，可用 --chrome <路径> 或环境变量 CHROME_PATH 指定。');
    process.exit(1);
  }
  return hit;
}

const pwMod = await loadPlaywright();
const chromium = pwMod.chromium || (pwMod.default && pwMod.default.chromium);
if (!chromium) { console.error('playwright-core 加载异常：未导出 chromium'); process.exit(1); }
const browser = await chromium.launch({ executablePath: findChrome(), headless: true });

for (const j of jobs) {
  const tplPath = path.join(PROMO_DIR, j.html);
  let html = fs.readFileSync(tplPath, 'utf8');
  html = html.replaceAll('{{TITLE}}', esc(title)).replaceAll('{{SUBTITLE}}', esc(subtitle)).replaceAll('{{BG}}', bgUrl);
  if (!subtitle) html = html.replace('</style>', '.t2{display:none}</style>');
  // 模板同目录写临时 html，保证 fonts/ 相对路径可用；渲染后删除
  const tmpPath = path.join(PROMO_DIR, `_render_${j.key}_${process.pid}.html`);
  fs.writeFileSync(tmpPath, html, 'utf8');
  try {
    const ctx = await browser.newContext({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(tmpPath).href);
    await page.waitForTimeout(500);
    const boxes = await page.evaluate(() => {
      const g = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
      return { t1: g('.t1'), t2: g('.t2') };
    });
    const outPath = path.join(outDir, j.out);
    await page.screenshot({ path: outPath });
    await ctx.close();
    const size = fs.statSync(outPath).size;
    console.log(`${j.out}: ${j.w}x${j.h}, ${(size / 1048576).toFixed(2)}MB -> ${outPath}`);
    console.log(`  title bbox [l,t,r,b] = ${JSON.stringify(boxes.t1)}; subtitle bbox = ${JSON.stringify(boxes.t2)}`);
    if (boxes.t1[0] < 40 || boxes.t1[2] > j.w - 40 || boxes.t1[1] < 30) {
      console.log('  ⚠ 标题离边缘过近，建议缩短标题或微调模板字号/位置（审核会嫌弃“贴近边缘”）');
    }
  } finally {
    try { fs.unlinkSync(tmpPath); } catch {}
  }
}
await browser.close();