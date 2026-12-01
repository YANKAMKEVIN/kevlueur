/**
 * Parcours complet de l'appli Android de KEVLUEUR sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, écrans au
 * doigt, premier bassin résolu en touchant les tuiles (plan du solveur, qui ne lit que les tuiles
 * visibles), bouton retour (cartes, bassin, bassins, jardins, réglages, titre), arrière-plan
 * (progression enregistrée), paysage, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const ecran = (page) => page.evaluate(() => window.__kevlueur.screen());
const sauvegarde = (page) => page.evaluate(() => window.__kevlueur.save());

/** Bouton retour, puis attente de l'écran (et de la carte) attendus. */
async function retourVers(page, attendu, fenetre, libelle) {
  await back();
  const ok = await until(page, libelle, ([e, f]) => window.__kevlueur.screen() === e && window.__kevlueur.overlay() === f, 8000, [attendu, fenetre]);
  if (ok) check(true, libelle);
  else await diag(libelle);
}

/** Vrai toucher sur une tuile du bassin. */
async function toucherTuile(page, i) {
  const t = await page.evaluate((j) => window.__kevlueur.tiles()[j], i);
  const p = await screenPoint(page, t.x, t.y);
  await sh(`input tap ${p.x} ${p.y}`);
  await sleep(450);
}

/** Résout le bassin ouvert au doigt : chaque tuile du plan est touchée jusqu'à son orientation. */
async function resoudre(page) {
  for (let essai = 0; essai < 3 && !(await page.evaluate(() => window.__kevlueur.solved())); essai++) {
    const plan = await page.evaluate(() => window.__kevlueur.plan());
    for (const [i, k] of plan) for (let n = 0; n < k; n++) await toucherTuile(page, i);
    await sleep(600);
  }
  return page.evaluate(() => window.__kevlueur.solved());
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevlueur?.screen() === 'title' && !!document.querySelector('[data-action=continue]'), 60000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['300 20px Fraunces', '500 20px Figtree'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Fraunces', 'Figtree'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVLUEUR natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Réglages au doigt : la confirmation d'effacement se referme au retour (rien n'est effacé), puis le titre.
  await tapOn(page, '[data-action=settings]');
  await until(page, 'réglages au toucher', () => window.__kevlueur.screen() === 'settings');
  await tapOn(page, '[data-action=wipe]');
  await until(page, "confirmation d'effacement", () => window.__kevlueur.overlay() === 'confirm');
  await retourVers(page, 'settings', null, 'retour sur la confirmation : elle se referme, rien n’est effacé');
  await retourVers(page, 'title', null, 'retour depuis les réglages : titre');

  // Jardins puis bassins au doigt ; le bouton retour remonte écran par écran.
  await tapOn(page, '[data-action=gardens]');
  await until(page, 'jardins au toucher', () => window.__kevlueur.screen() === 'gardens');
  await tapOn(page, '[data-action=garden][data-chapter="0"]');
  await until(page, 'bassins du premier jardin', () => window.__kevlueur.screen() === 'basins');
  await shot('2-bassins');
  await retourVers(page, 'gardens', null, 'retour depuis les bassins : jardins');
  await retourVers(page, 'title', null, 'retour depuis les jardins : titre');

  // Premier lancement : le premier bassin s'ouvre sans carte à fermer, une main montre la tuile à tourner.
  await tapOn(page, '[data-action=continue]');
  await until(page, 'premier bassin et sa main fantôme', () => window.__kevlueur.screen() === 'game' && window.__kevlueur.coach() >= 0 && !!document.querySelector('.coach-hand'), 15000);
  check((await page.evaluate(() => window.__kevlueur.overlay())) === null, 'premier lancement : bassin ouvert directement, main fantôme sur la tuile à tourner');
  const id = await page.evaluate(() => window.__kevlueur.levelId());
  check(await resoudre(page), `bassin ${id} résolu en touchant les tuiles`);
  await until(page, 'carte du bassin réussi', () => window.__kevlueur.overlay() === 'win', 8000);
  check(!!(await sauvegarde(page)).completed[id], 'bassin réussi enregistré');
  await shot('3-reussi');
  await retourVers(page, 'basins', null, 'retour sur la carte de réussite : liste des bassins');

  // Deuxième bassin ouvert au doigt, une tuile tournée : le retour en sort et garde la position.
  await tapOn(page, '[data-action=level][data-chapter="0"][data-level="1"]');
  await until(page, 'deuxième bassin', (prev) => window.__kevlueur.screen() === 'game' && !!window.__kevlueur.levelId() && window.__kevlueur.levelId() !== prev, 15000, id);
  const id2 = await page.evaluate(() => window.__kevlueur.levelId());
  const tuile = await page.evaluate(() => window.__kevlueur.tiles().find((t) => t.canRotate)?.i ?? -1);
  const taps0 = (await sauvegarde(page)).stats.taps;
  for (let k = 0; k < 3 && (await sauvegarde(page)).stats.taps === taps0; k++) await toucherTuile(page, tuile);
  check((await sauvegarde(page)).stats.taps > taps0, `tuile tournée au doigt dans le bassin ${id2}`);
  await sleep(1000);
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence dans un bassin : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Arrière-plan (bouton accueil) : progression enregistrée, bassin toujours là au retour.
  await page.evaluate(() => localStorage.removeItem('kevlueur.save'));
  await homeAndBack();
  await sleep(1500);
  // Sauvegarde : une enveloppe { v, data } dont data est la progression encodée en JSON.
  const sauve = await page.evaluate((lvl) => { try { const env = JSON.parse(localStorage.getItem('kevlueur.save') || 'null'); return Array.isArray(JSON.parse(env.data).progress[lvl]); } catch { return false; } }, id2);
  if (!check(sauve && (await ecran(page)) === 'game', `après un passage en arrière-plan : progression enregistrée (${sauve}), bassin toujours ouvert`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale) : bassin entier, commandes visibles.
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.querySelector('canvas').getBoundingClientRect();
    const tuiles = window.__kevlueur.tiles().every((t) => t.x > 0 && t.x < innerWidth && t.y > 0 && t.y < innerHeight);
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, tuiles, quitter: inside('[data-action=leave]'), indice: inside('[data-action=hint]') };
  });
  check(land.landscape && !land.overflow && land.canvas && land.tuiles && land.quitter && land.indice, `paysage : bassin entier et commandes visibles (${JSON.stringify(land)})`);
  await shot('4-paysage');
  await rotate(page, 0);

  // Le retour sort du bassin (position gardée), puis remonte jusqu'au titre et quitte l'appli.
  await retourVers(page, 'basins', null, 'retour dans un bassin : liste des bassins');
  check(Array.isArray((await sauvegarde(page)).progress[id2]), 'la position des tuiles du bassin quitté est gardée');
  await retourVers(page, 'gardens', null, 'retour depuis les bassins : jardins');
  await retourVers(page, 'title', null, 'retour depuis les jardins : titre');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
}
await finish(error);
