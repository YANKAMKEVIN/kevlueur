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

// ——— Grille « top 10 mobile », mesurée sur téléphone ———
const NUIT = [10, 17, 34];
const CARTE = [12, 20, 40];
const lum = (c) => {
  const f = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
/** Contraste WCAG d'une couleur CSS (rgb ou rgba) posée sur un fond opaque. */
function contraste(css, fond) {
  const [r, g, b, a = 1] = css.match(/[\d.]+/g).map(Number);
  const c = [r, g, b].map((v, k) => v * a + fond[k] * (1 - a));
  const [hi, lo] = [lum(c), lum(fond)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
async function lisible(page, selecteurs, fond, ou) {
  for (const sel of selecteurs) {
    const css = await page.$eval(sel, (el) => getComputedStyle(el).color);
    const c = contraste(css, fond);
    check(c >= 4.5, `${ou} : « ${sel} » lisible (contraste ${c.toFixed(1)}:1)`);
  }
}

async function grille(page, t0) {
  const h = page.viewportSize().height;
  // Accueil : un seul gros bouton, sous le pouce.
  const b = await page.$eval('[data-action="continue"]', (el) => el.getBoundingClientRect().toJSON());
  const centre = (b.y + b.height / 2) / h;
  check(b.width >= 240 && b.height >= 52, `bouton principal de l'accueil : ${Math.round(b.width)} × ${Math.round(b.height)} px (au moins 240 × 52)`);
  check(centre >= 0.72 && centre <= 0.79, `bouton principal à ${(centre * 100).toFixed(1)} % de la hauteur (entre 72 et 79 %)`);
  check((await page.$$eval('.btn.primary', (els) => els.length)) === 1, 'un seul bouton principal à l’accueil');
  const petits = await page.$$eval('[data-screen="title"] button', (els) => els.map((el) => el.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
  check(petits === 0, 'accueil : toutes les commandes font au moins 44 px');
  await lisible(page, ['.tagline', '.footnote', '[data-action="gardens"]', '[data-action="gardens"] small'], NUIT, 'accueil');
  // Vitrine : un petit jardin résolu s'allume sur l'étang, entre le sous-titre et les boutons, puis s'éteint.
  await page.waitForFunction(() => { const v = window.__kevlueur.vitrine(); return v.active && v.lotus === 3; }, null, { timeout: 4000 });
  const v = await page.evaluate(() => window.__kevlueur.vitrine());
  check(v.active && v.allumees === 19 && v.lotus === 3, `accueil : la vitrine s'allume (${v.allumees} tuiles, ${v.lotus} lotus ouverts)`);
  const tag = await page.$eval('.tagline', (el) => el.getBoundingClientRect().bottom);
  const vit = await page.evaluate(() => { const r = window.__kevlueur.vitrineTiles(); return { min: Math.min(...r.map((t) => t.y)), max: Math.max(...r.map((t) => t.y)) }; });
  check(vit.min > tag && vit.max < b.y, `accueil : la vitrine tient entre le sous-titre et le bouton (${Math.round(vit.min)} … ${Math.round(vit.max)} px)`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, '20_mobile_titre.png') });

  // Un seul écran avant de jouer : le premier bassin, sans carte ni leçon à fermer.
  await page.tap('[data-action="continue"]');
  await page.waitForFunction(() => window.__kevlueur.screen() === 'game' && window.__kevlueur.coach() >= 0);
  check((await page.evaluate(() => window.__kevlueur.overlay())) === null, 'premier lancement : le bassin s’ouvre sans carte à fermer');
  await page.waitForSelector('.coach-hand');
  const pret = Date.now() - t0;
  check(pret < 10000, `premier geste possible ${(pret / 1000).toFixed(1)} s après l'ouverture (moins de 10 s), 1 écran avant de jouer`);
  const main = await page.$eval('.coach-hand', (el) => el.getBoundingClientRect().toJSON());
  const cible = await page.evaluate(() => window.__kevlueur.tiles()[window.__kevlueur.coach()]);
  const rayon = await page.evaluate(() => window.__kevlueur.tileSize());
  check(Math.hypot(main.x + main.width / 2 - cible.x, main.y + main.height / 2 - cible.y) < rayon * 1.2, 'la main fantôme désigne la tuile à tourner');
  const dessous = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [main.x + main.width / 2, main.y + main.height / 2]);
  check(dessous === 'CANVAS', 'la main laisse passer le toucher jusqu’au bassin');
  await lisible(page, ['.hud-tip', '.tool'], NUIT, 'premier bassin');
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, '22_mobile_premier_geste.png') });

  // Un geste, et le bassin est apaisé.
  await page.touchscreen.tap(cible.x, cible.y);
  await page.waitForFunction(() => window.__kevlueur.solved(), null, { timeout: 3000 });
  check((await page.evaluate(() => window.__kevlueur.save().stats.taps)) === 1, 'le premier bassin se gagne en un seul geste');
  check((await page.$('.coach-hand')) === null, 'la main disparaît dès le premier geste');
  await page.waitForSelector('[data-screen="win"]', { timeout: 5000 });

  // Carte de réussite : lignes en file (300 ms), prochaine récompense en dernier, bouton sous le pouce.
  const file = await page.$$eval('.card.win .seq > *', (els) => els.map((el) => ({ cls: el.className, d: parseFloat(getComputedStyle(el).animationDelay) })));
  check(file.at(-1).cls === 'reward' && file.every((f, k) => k === 0 || Math.abs(f.d - file[k - 1].d - 0.3) < 0.001), `carte de réussite : ${file.length} lignes en file, la prochaine récompense en dernier`);
  check((await page.$eval('.card.win .feat', (el) => el.textContent)) === 'Un seul geste, et tout s’éclaire.', 'la carte nomme la réussite');
  check(/bassins pour ouvrir/.test(await page.$eval('.card.win .reward', (el) => el.textContent)), 'la carte annonce le prochain jardin');
  await page.waitForTimeout(700); // la feuille finit de glisser
  const suite = await page.$eval('[data-action="next"]', (el) => el.getBoundingClientRect().toJSON());
  const cs = (suite.y + suite.height / 2) / h;
  check(suite.width >= 240 && suite.height >= 52 && cs >= 0.72 && cs <= 0.79, `« Bassin suivant » : ${Math.round(suite.width)} × ${Math.round(suite.height)} px à ${(cs * 100).toFixed(1)} % de la hauteur`);
  const feuille = await page.$eval('.card.win', (el) => el.getBoundingClientRect().top);
  const jardin = await page.evaluate(() => {
    const r = window.__kevlueur.tileSize();
    return Math.max(...window.__kevlueur.tiles().map((t) => t.y)) + r;
  });
  check(jardin <= feuille, `le bassin apaisé reste entier au-dessus de la feuille (${Math.round(jardin)} ≤ ${Math.round(feuille)} px)`);
  await lisible(page, ['.card.win .eyebrow', '.card.win h2', '.card.win .verse', '.card.win .feat', '.card.win .stats span', '.card.win .reward', '[data-action="after-win"]'], CARTE, 'carte de réussite');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(OUT, '23_mobile_reussite.png') });

  // Deuxième bassin : la règle tient en une ligne sous le titre, et chaque toucher compte.
  await page.tap('[data-action="next"]');
  await page.waitForFunction(() => window.__kevlueur.levelId() === 'aube-2' && !window.__kevlueur.solved());
  check((await page.$eval('.hud-tip', (el) => el.textContent.length)) > 20 && (await page.evaluate(() => window.__kevlueur.coach())) === -1, 'deuxième bassin : consigne affichée, plus de main');
  const tuiles = await page.evaluate(() => window.__kevlueur.tiles().filter((t) => t.canRotate).slice(0, 6));
  const avant = await page.evaluate(() => window.__kevlueur.save().stats.taps);
  for (const t of tuiles) await page.touchscreen.tap(t.x, t.y);
  check((await page.evaluate(() => window.__kevlueur.save().stats.taps)) === avant + tuiles.length, `aucun toucher sans effet (${tuiles.length} touchers, ${tuiles.length} tuiles tournées)`);
  await solveCurrent(page, (x, y) => page.touchscreen.tap(x, y));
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

  const tapMouse = (x, y) => page.mouse.click(x, y);
  const shots = new Set(['aube-1', 'lunes-3', 'pierres-6', 'ponts-9', 'jumelles-12']);
  let solved = 0;
  for (;;) {
    const id = await page.evaluate(() => window.__kevlueur.levelId());
    if (shots.has(id)) await page.screenshot({ path: join(OUT, `10_${id}_avant.png`) });
    if (id === 'aube-2') {
      // Outils : indice, annuler, reprendre (au deuxième bassin : le premier se gagne en un geste).
      const tiles0 = await page.evaluate(() => window.__kevlueur.tiles().filter((t) => t.canRotate));
      const avant = await page.evaluate(() => window.__kevlueur.save().stats.taps);
      await page.mouse.click(tiles0[0].x, tiles0[0].y);
      await page.click('[data-action="undo"]');
      await page.click('[data-action="hint"]');
      const apres = await page.evaluate(() => window.__kevlueur.save().stats.taps);
      check(apres === avant + 1, 'appui, annulation et indice répondent');
      await page.click('[data-action="reset"]');
    }
    await solveCurrent(page, tapMouse);
    solved++;
    if (shots.has(id)) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(OUT, `11_${id}_apaise.png`) });
      // La lumière a fini de courir et l'aube se lève sur l'étang apaisé.
      await page.waitForTimeout(700);
      const flow = await page.evaluate(() => window.__kevlueur.flow());
      check(flow.pending === 0 && flow.dawn > 0.5, `${id} : la lumière est arrivée et l'aube se lève (${flow.dawn.toFixed(2)})`);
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
  check(Object.keys(reloaded.completed).length === 60 && reloaded.settings.colorblind === false, 'la progression et les réglages survivent au rechargement');
  await page.evaluate(() => localStorage.setItem('kevlueur.save', '{"v":2,"sum":"00000000","data":"{}"}'));
  await page.reload();
  await page.waitForFunction(() => window.__kevlueur);
  const restored = await page.evaluate(() => window.__kevlueur.save());
  check(Object.keys(restored.completed).length >= 59, 'une sauvegarde abîmée est récupérée depuis la copie de secours');
  await ctx.close();

  // ——— Vitrine de l'accueil : la lumière s'éteint puis revient, en boucle ———
  const vctx = await browser.newContext({ ...devices['Pixel 7'] });
  const vp = await vctx.newPage();
  vp.on('pageerror', (e) => errors.push(e.message));
  await vp.goto(URL_BASE);
  await vp.waitForFunction(() => window.__kevlueur?.vitrine().lotus === 3, null, { timeout: 5000 });
  await vp.waitForFunction(() => window.__kevlueur.vitrine().lotus === 0 && window.__kevlueur.vitrine().allumees < 5, null, { timeout: 9000 });
  check(true, 'accueil : la vitrine s’éteint, les pierres de lune gardent leur lueur');
  await vp.waitForFunction(() => window.__kevlueur.vitrine().cycle >= 1 && window.__kevlueur.vitrine().lotus === 3, null, { timeout: 6000 });
  check(true, 'accueil : la vitrine se rallume au cycle suivant');
  await vp.click('[data-action="continue"]');
  await vp.waitForFunction(() => window.__kevlueur.screen() === 'game');
  check(!(await vp.evaluate(() => window.__kevlueur.vitrine().active)), 'la vitrine s’arrête dès qu’on entre dans le jardin');
  await vctx.close();

  // ——— Téléphone : tactile, portrait ———
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const mp = await phone.newPage();
  mp.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await mp.goto(URL_BASE);
  await mp.waitForFunction(() => window.__kevlueur);
  await mp.waitForSelector('[data-action="continue"]');
  await grille(mp, t0);
  await mp.tap('[data-action="after-win"]');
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
  await mp.screenshot({ path: join(OUT, '24_mobile_jeu.png') });

  // ——— Bassin du jour : la carte de l'accueil, la série qui grandit d'un jour à l'autre ———
  const jourA = async (day) => {
    await mp.waitForTimeout(500);
    await mp.goto(`${URL_BASE}&jour=${day}`);
    await mp.waitForFunction(() => window.__kevlueur);
    await mp.waitForSelector('.daily');
  };
  await jourA('2026-12-09');
  await mp.waitForTimeout(700);
  const h = mp.viewportSize().height;
  const boxes = await mp.evaluate(() => ['.tagline', '.daily', '[data-action="continue"]'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()));
  const [tag, carte, principal] = boxes;
  const centreJ = (principal.y + principal.height / 2) / h;
  check(carte.y >= tag.bottom && carte.bottom <= principal.y, 'accueil : la carte du bassin du jour tient entre le titre et le bouton principal');
  check(centreJ >= 0.72 && centreJ <= 0.79, `avec la carte du jour, le bouton principal reste à ${(centreJ * 100).toFixed(1)} % de la hauteur`);
  check((await mp.$$eval('.week .day', (els) => els.length)) === 7 && (await mp.$$eval('.week .day.today', (els) => els.length)) === 1, 'la semaine montre 7 jours et désigne aujourd’hui');
  await lisible(mp, ['.daily-text b', '.daily-text small', '.daily-streak, .daily-text b'], CARTE, 'carte du jour');
  await mp.screenshot({ path: join(OUT, '27_mobile_titre_jour.png') });
  await mp.tap('.daily');
  await mp.waitForFunction(() => window.__kevlueur.levelId() === 'jour-2026-12-09');
  await solveCurrent(mp, tapTouch);
  await mp.waitForSelector('.reward.streak .day.today.done');
  check((await mp.$eval('.reward.streak', (el) => el.textContent)).includes('Première lueur'), 'bassin du jour apaisé : la série commence et la pastille du jour s’allume');
  await mp.waitForTimeout(1900);
  await mp.screenshot({ path: join(OUT, '28_mobile_jour_apaise.png') });
  await mp.tap('[data-action="after-win"]');
  await mp.waitForSelector('.daily.done');
  check((await mp.$eval('.daily-streak b', (el) => el.textContent)) === '1', 'accueil : « Apaisé aujourd’hui », série de 1 jour');
  await jourA('2026-12-10');
  check(!(await mp.$('.daily.done')), 'le lendemain, un nouveau bassin du jour attend');
  await mp.tap('.daily');
  await mp.waitForFunction(() => window.__kevlueur.levelId() === 'jour-2026-12-10');
  await solveCurrent(mp, tapTouch);
  await mp.waitForSelector('.reward.streak');
  check((await mp.$eval('.reward.streak', (el) => el.textContent)).includes('Série de 2 jours'), 'deux jours d’affilée : « Série de 2 jours »');
  await mp.tap('[data-action="continue"]');
  await mp.waitForFunction(() => window.__kevlueur.screen() === 'game' && !window.__kevlueur.levelId().startsWith('jour-'));
  check(true, '« Continuer le jardin » reprend les bassins après celui du jour');
  // Le plus grand bassin du jeu doit rester jouable au doigt.
  await mp.evaluate(() => window.__kevlueur.open(4, 11));
  await mp.waitForTimeout(400);
  await mp.screenshot({ path: join(OUT, '25_mobile_grand_bassin.png') });
  // mesurée pendant la partie : une fois apaisé, le jardin rapetisse pour remonter au-dessus de la feuille
  const size = await mp.evaluate(() => window.__kevlueur.tileSize());
  check(size >= 20, `tuiles assez grandes pour le doigt (${size.toFixed(1)} px de rayon)`);
  await solveCurrent(mp, tapTouch);
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: join(OUT, '26_mobile_grand_bassin_apaise.png') });
  const tiles = await mp.evaluate(() => window.__kevlueur.tiles());
  const vw = await mp.evaluate(() => innerWidth);
  check(tiles.every((t) => t.x > 0 && t.x < vw), 'tout le jardin tient dans l’écran du téléphone');
  await phone.close();

  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors.join(' | ')}` : ''}`);
} finally {
  await browser.close();
  server.close();
}
