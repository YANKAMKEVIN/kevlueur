/**
 * Parcours complet dans un vrai navigateur : un bot termine les 60 bassins
 * en tapant sur les tuiles comme un joueur (le plan vient du solveur, qui
 * ne lit que les tuiles visibles), puis vérifie le jardin infini, la reprise
 * après rechargement, la copie de secours et le jeu tactile sur mobile.
 *
 * Usage : npm run build && npm run e2e   (CHROMIUM_PATH pour un Chromium précis)
 */
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium, devices } from 'playwright';

const DIST = resolve('dist');
const OUT = resolve('captures-e2e');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(DIST, path === '/' ? 'index.html' : path);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, r));
const URL_BASE = `http://127.0.0.1:${server.address().port}/?bot`;
await mkdir(OUT, { recursive: true });

const fail = (msg) => {
  console.error(`✗ ${msg}`);
  process.exitCode = 1;
  throw new Error(msg);
};
const check = (cond, msg) => (cond ? console.log(`✓ ${msg}`) : fail(msg));

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];

async function solveCurrent(page, tap) {
  const before = await page.evaluate(() => window.__kevlueur.levelId());
  const plan = await page.evaluate(() => window.__kevlueur.plan());
  if (!plan.length) fail(`aucun plan pour ${before}`);
  for (const [i, k] of plan) {
    for (let n = 0; n < k; n++) {
      const t = await page.evaluate((j) => window.__kevlueur.tiles()[j], i);
      await tap(t.x, t.y);
    }
  }
  await page.waitForFunction(() => window.__kevlueur.solved(), null, { timeout: 5000 });
  await page.waitForSelector('[data-screen="win"]', { timeout: 5000 });
  return before;
}

try {
  // ——— Ordinateur : les 60 bassins ———
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/fonts\.g|art\/|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.goto(URL_BASE);
  await page.waitForFunction(() => window.__kevlueur);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, '01_titre.png') });
  await page.click('[data-action="gardens"]');
  await page.screenshot({ path: join(OUT, '02_jardins.png') });
  await page.click('[data-action="title"]');
  await page.click('[data-action="continue"]');
  await page.waitForFunction(() => window.__kevlueur.screen() === 'game');

  // Outils : indice, annuler, reprendre.
  const tiles0 = await page.evaluate(() => window.__kevlueur.tiles().filter((t) => t.canRotate));
  await page.mouse.click(tiles0[0].x, tiles0[0].y);
  await page.click('[data-action="undo"]');
  await page.click('[data-action="hint"]');
  const hinted = await page.evaluate(() => window.__kevlueur.save().stats.taps);
  check(hinted === 1, 'appui, annulation et indice répondent');
  await page.click('[data-action="reset"]');

  const tapMouse = (x, y) => page.mouse.click(x, y);
  const shots = new Set(['aube-1', 'lunes-3', 'pierres-6', 'ponts-9', 'jumelles-12']);
  let solved = 0;
  for (;;) {
    const id = await page.evaluate(() => window.__kevlueur.levelId());
    if (shots.has(id)) await page.screenshot({ path: join(OUT, `10_${id}_avant.png`) });
    await solveCurrent(page, tapMouse);
    solved++;
    if (shots.has(id)) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(OUT, `11_${id}_apaise.png`) });
    }
    const next = await page.$('[data-action="next"]');
    if (!next) break;
    await next.click();
    await page.waitForFunction((prev) => window.__kevlueur.levelId() !== prev && !window.__kevlueur.solved(), id);
    if (solved > 70) fail('boucle infinie');
  }
  const save = await page.evaluate(() => window.__kevlueur.save());
  check(solved === 60 && Object.keys(save.completed).length === 60, `le bot a apaisé les 60 bassins (${solved})`);

  // ——— Jardin infini ———
  await page.click('[data-action="after-win"]');
  await page.click('[data-action="gardens"]');
  await page.screenshot({ path: join(OUT, '03_jardins_finis.png') });
  await page.click('[data-action="title"]');
  await page.click('[data-action="infinite"]');
  for (let n = 0; n < 3; n++) {
    await solveCurrent(page, tapMouse);
    await page.click('[data-action="next"]');
    await page.waitForFunction(() => !window.__kevlueur.solved());
  }
  await page.screenshot({ path: join(OUT, '04_infini.png') });
  check((await page.evaluate(() => window.__kevlueur.save().infinite.solved)) === 3, 'jardin infini : 3 bassins apaisés');

  // ——— Réglages ———
  await page.click('[data-action="leave"]');
  await page.click('[data-action="settings"]');
  await page.click('[data-key="colorblind"]');
  await page.screenshot({ path: join(OUT, '05_reglages.png') });

  // ——— Reprise après rechargement, puis sauvegarde abîmée ———
  await page.waitForTimeout(600);
  await page.reload();
  await page.waitForFunction(() => window.__kevlueur);
  const reloaded = await page.evaluate(() => window.__kevlueur.save());
  check(Object.keys(reloaded.completed).length === 60 && reloaded.settings.colorblind, 'la progression et les réglages survivent au rechargement');
  await page.evaluate(() => localStorage.setItem('kevlueur.save', '{"v":2,"sum":"00000000","data":"{}"}'));
  await page.reload();
  await page.waitForFunction(() => window.__kevlueur);
  const restored = await page.evaluate(() => window.__kevlueur.save());
  check(Object.keys(restored.completed).length >= 59, 'une sauvegarde abîmée est récupérée depuis la copie de secours');
  await ctx.close();

  // ——— Téléphone : tactile, portrait ———
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const mp = await phone.newPage();
  mp.on('pageerror', (e) => errors.push(e.message));
  await mp.goto(URL_BASE);
  await mp.waitForFunction(() => window.__kevlueur);
  await mp.waitForTimeout(300);
  await mp.screenshot({ path: join(OUT, '20_mobile_titre.png') });
  await mp.tap('[data-action="gardens"]');
  await mp.waitForTimeout(200);
  await mp.screenshot({ path: join(OUT, '21_mobile_jardins.png') });
  await mp.tap('[data-action="title"]');
  await mp.tap('[data-action="continue"]');
  await mp.waitForFunction(() => window.__kevlueur.screen() === 'game');
  const tapTouch = (x, y) => mp.touchscreen.tap(x, y);
  for (let n = 0; n < 3; n++) {
    await solveCurrent(mp, tapTouch);
    await mp.tap('[data-action="next"]');
    await mp.waitForFunction(() => !window.__kevlueur.solved());
  }
  await mp.screenshot({ path: join(OUT, '22_mobile_jeu.png') });
  // Le plus grand bassin du jeu doit rester jouable au doigt.
  await mp.evaluate(() => window.__kevlueur.open(4, 11));
  await mp.waitForTimeout(400);
  await mp.screenshot({ path: join(OUT, '23_mobile_grand_bassin.png') });
  await solveCurrent(mp, tapTouch);
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: join(OUT, '24_mobile_grand_bassin_apaise.png') });
  const size = await mp.evaluate(() => window.__kevlueur.tileSize());
  check(size >= 20, `tuiles assez grandes pour le doigt (${size.toFixed(1)} px de rayon)`);
  const tiles = await mp.evaluate(() => window.__kevlueur.tiles());
  const vw = await mp.evaluate(() => innerWidth);
  check(tiles.every((t) => t.x > 0 && t.x < vw), 'tout le jardin tient dans l’écran du téléphone');
  await phone.close();

  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors.join(' | ')}` : ''}`);
} finally {
  await browser.close();
  server.close();
}
