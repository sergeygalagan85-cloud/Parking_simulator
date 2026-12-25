// Browser smoke test for the production entry point. Run after installing Playwright.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const expectedVersion = JSON.parse(fs.readFileSync(path.join(root, 'src', 'version.json'), 'utf8')).version;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  try {
    for (const profile of [
      { name: 'desktop', viewport: { width: 1365, height: 900 }, isMobile: false, hasTouch: false },
      { name: 'android-like', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    ]) {
      const context = await browser.newContext({ viewport: profile.viewport, isMobile: profile.isMobile, hasTouch: profile.hasTouch });
      const page = await context.newPage();
      page.on('pageerror', error => failures.push(profile.name + ': ' + error.message));
      // PeerJS is an external multiplayer dependency; the smoke test validates local app boot without network.
      await page.route('https://unpkg.com/**', route => route.abort());
      const response = await page.goto('http://127.0.0.1:' + address.port + '/', { waitUntil: 'domcontentloaded' });
      assert.equal(response.status(), 200, profile.name + ': index.html must load');
      await page.waitForFunction(version => document.querySelector('#brandName')?.textContent.includes(version), expectedVersion, { timeout: 10000 });
      const canvas = page.locator('#gameCanvas');
      await canvas.waitFor({ state: 'visible' });
      const canvasBox = await canvas.boundingBox();
      assert.ok(canvasBox && canvasBox.width > 100 && canvasBox.height > 100, profile.name + ': game canvas must have a usable size');
      assert.ok(await page.locator('#levelSelect option').count() >= 7, profile.name + ': campaign levels must populate');
      assert.ok(await page.locator('#hudPenaltyPoints').isVisible(), profile.name + ': penalty HUD must be visible');

      const viewButton = page.locator('#btnView');
      const beforeView = await viewButton.textContent();
      await viewButton.click();
      await page.waitForFunction(previous => document.querySelector('#btnView')?.textContent !== previous, beforeView);
      await page.locator('#btnFree').click();
      await page.waitForFunction(() => document.querySelector('#statusText')?.textContent.includes('Свободный город'), null, { timeout: 10000 });
      assert.ok(await page.locator('#btnGas').isVisible(), profile.name + ': accelerator control must remain visible');
      assert.ok(await page.locator('#btnBrake').isVisible(), profile.name + ': brake control must remain visible');
      await context.close();
      console.log('  OK  ' + profile.name + ': boot, canvas, campaign, HUD, camera toggle, city mode, controls');
    }
    assert.deepEqual(failures, [], 'uncaught browser errors: ' + failures.join(' | '));
    console.log('Browser smoke tests passed.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
