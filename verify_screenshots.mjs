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

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT_DIR, 'screen_home_routines.png') });

  // Switch to Gym tab and open exercise guide modal
  await page.getByRole('tab', { name: /Gym/i }).click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /Prensa guiada/i }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'screen_gym_routines.png') });
  await page.getByRole('button', { name: /Entendido/i }).click();

  // Go back to Home, start Casa 1 -> capture pre check-in modal
  await page.getByRole('tab', { name: /En Casa/i }).click();
  await page.getByRole('button', { name: /Iniciar sesión/i }).first().click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'screen_checkin_modal.png') });

  // Confirm check-in -> active workout screen
  await page.getByRole('button', { name: /Comenzar entrenamiento guiado/i }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'screen_active_workout.png') });

  // Open offline assistant tab and ask about nerve pull
  await page.getByRole('button', { name: /^Asistente$/i }).click();
  await page.getByRole('button', { name: /nervio al bajar/i }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'screen_assistant_and_sync.png') });

  // Also capture Evolution / Google Sync screen
  await page.getByRole('button', { name: /^Evolución$/i }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'screen_evolution_sync.png') });

  console.log('SCREENSHOTS_CAPTURED_OK');
} finally {
  await browser.close();
  server.close();
}
