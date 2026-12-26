#!/usr/bin/env node
// 通用验证：assets/ad-bridge.js 在「无 window.tap / 模拟 TapTap 容器」下的行为
// 用法: node assets/ad-bridge.test.mjs [ad-bridge.js 路径] [--chrome <chrome.exe>]
// 依赖: playwright-core + 本机 Chromium/Chrome
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
let chromeArg = null, bridgeArg = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--chrome') { chromeArg = argv[++i]; continue; }
  if (!argv[i].startsWith('--')) bridgeArg = argv[i];
}
const bridgePath = path.resolve(bridgeArg || path.join(__dirname, 'ad-bridge.js'));

async function loadPlaywright() {
  try { return await import('playwright-core'); } catch {}
  const req = createRequire(path.join(process.cwd(), 'package.json'));
  return await import(pathToFileURL(req.resolve('playwright-core')).href);
}
function findChrome() {
  if (chromeArg) return chromeArg;
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const home = os.homedir();
  const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const out = [];
  for (const root of [path.join(local, 'ms-playwright'), path.join(home, '.cache', 'ms-playwright'), path.join(home, 'Library', 'Caches', 'ms-playwright')]) {
    if (!fs.existsSync(root)) continue;
    for (const d of fs.readdirSync(root)) if (d.startsWith('chromium')) out.push(
      path.join(root, d, 'chrome-win64', 'chrome.exe'), path.join(root, d, 'chrome-win', 'chrome.exe'),
      path.join(root, d, 'chrome-linux', 'chrome'), path.join(root, d, 'chrome-linux64', 'chrome'),
      path.join(root, d, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'));
  }
  out.push('C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium');
  return out.find(p => fs.existsSync(p));
}

const tmpHtml = path.join(os.tmpdir(), `adbridge_test_${process.pid}.html`);
fs.writeFileSync(tmpHtml, `<!doctype html><meta charset="utf-8"><script src="${pathToFileURL(bridgePath).href}"></script>`);
const htmlUrl = pathToFileURL(tmpHtml).href;

const pw = await loadPlaywright();
const chromium = pw.chromium || (pw.default && pw.default.chromium);
const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
let failed = 0;
const check = (name, cond, extra) => { if (cond) console.log('PASS', name); else { failed++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };

// 1) 普通浏览器：无 window.tap → 桥为 null
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(htmlUrl);
  check('no-tap: TapRewardedBridge is null', await page.evaluate(() => window.TapRewardedBridge === null));
  await ctx.close();
}

// 2) 模拟 TapTap 容器
const ctx = await browser.newContext();
await ctx.addInitScript(() => {
  const L = {};
  window.__calls = [];
  window.__mode = 'end';
  window.__shows = 0;
  const ad = {
    onLoad(cb) { L.load = cb; }, onError(cb) { L.error = cb; }, onClose(cb) { L.close = cb; },
    show() {
      window.__calls.push('show'); window.__shows++;
      if (window.__mode === 'reject-once' && window.__shows === 1) return Promise.reject(new Error('not loaded'));
      if (window.__mode === 'error') { setTimeout(() => L.error && L.error({ errCode: 1004 }), 5); return Promise.resolve(); }
      setTimeout(() => L.close && L.close({ isEnded: window.__mode !== 'cancel' }), 10);
      return Promise.resolve();
    },
    load() { window.__calls.push('load'); return Promise.resolve(); },
  };
  window.tap = { createRewardedVideoAd() { window.__calls.push('create'); return ad; } };
});
const page = await ctx.newPage();
await page.goto(htmlUrl);
check('tap: bridge exposed', await page.evaluate(() => !!(window.TapRewardedBridge && typeof window.TapRewardedBridge.show === 'function')));
const show = mode => page.evaluate(async m => { window.__mode = m; window.__shows = 0; window.__calls = []; return await window.TapRewardedBridge.show('test'); }, mode);
check('ended -> true', (await show('end')) === true);
check('cancelled -> false', (await show('cancel')) === false);
check('error -> false', (await show('error')) === false);
const retried = await show('reject-once');
check('show reject once -> load + retry -> true', retried === true && (await page.evaluate(() => window.__calls.join(','))) === 'show,load,show', await page.evaluate(() => window.__calls));

await ctx.close();
await browser.close();
try { fs.unlinkSync(tmpHtml); } catch {}
console.log('SUMMARY:', failed === 0 ? 'ALL PASS' : failed + ' FAILED');
process.exit(failed === 0 ? 0 : 1);