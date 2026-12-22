import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = 'C:\\Users\\Usuario\\.gemini\\antigravity\\brain\\fd140841-a983-4245-994d-a7f23c7c57b6';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(DIST_DIR, 'index.html')).pipe(res);
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });

  // 1. Plan & Monthly Calendar (Default Tab)
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT_DIR, 'v11_plan_calendar.png') });

  // 2. Smart Coach IA with actionable recommendations
  await page.getByRole('button', { name: /^Coach IA$/i }).click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /rodilla derecha en 5\/10/i }).click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT_DIR, 'v11_coach_ia.png') });

  // 3. Simplified 1-Tap Google Account & Drive Sync in Evolución
  await page.getByRole('button', { name: /^Evolución$/i }).click();
  await page.waitForTimeout(250);
  await page.evaluate(() => window.scrollTo(0, 520));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'v11_google_onetap.png') });

  console.log('V11_SCREENSHOTS_OK');
} finally {
  await browser.close();
  server.close();
}
