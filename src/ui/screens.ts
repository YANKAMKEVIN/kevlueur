/**
 * Gabarits HTML des écrans. Aucune logique de jeu ici : chaque fonction
 * reçoit l'état à afficher et renvoie du HTML ; les actions passent par
 * des attributs data-action lus par l'application.
 */
import { CHAPTERS, levelId } from '../gen/levels';
import { chapterUnlocked, doneIn, infiniteUnlocked, levelUnlocked, TO_UNLOCK_INFINITE, TO_UNLOCK_NEXT, totalDone } from '../game/progress';
import type { WeekDay } from '../game/daily';
import type { SaveData } from '../save/save';

export const ICONS = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
  hint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0012 3z"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 3.2A9 9 0 1020.8 15 7.2 7.2 0 0115.5 3.2z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  lotus: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4c1.8 2 2.7 4.3 2.7 6.6S13.8 15 12 17c-1.8-2-2.7-4.1-2.7-6.4S10.2 6 12 4z" opacity=".95"/><path d="M4 9c2.6.1 4.7 1.2 6 3.2.8 1.3 1.3 3 1.5 4.8-2.6-.3-4.6-1.3-5.9-3.1C4.6 12.5 4.1 10.9 4 9zM20 9c-.1 1.9-.6 3.5-1.6 4.9-1.3 1.8-3.3 2.8-5.9 3.1.2-1.8.7-3.5 1.5-4.8 1.3-2 3.4-3.1 6-3.2z" opacity=".75"/><path d="M3 18c3 .6 6 .9 9 .9s6-.3 9-.9c-2.2 1.6-5.2 2.5-9 2.5S5.2 19.6 3 18z" opacity=".55"/></svg>',
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Ce que montre la carte du bassin du jour. */
export interface DailyView {
  /** « mercredi 9 décembre » */
  readonly label: string;
  /** Jardin dont le bassin reprend la recette. */
  readonly garden: string;
  readonly streak: number;
  readonly done: boolean;
  readonly week: readonly WeekDay[];
}

/** Les sept jours de la semaine : pastille dorée et lotus pour chaque jour apaisé, anneau pour aujourd'hui. */
export function weekStrip(week: readonly WeekDay[], fresh = false): string {
  const dots = week
    .map((d) => {
      const cls = ['day', d.done ? 'done' : '', d.today ? 'today' : '', d.future ? 'future' : '', d.today && fresh ? 'fresh' : ''].filter(Boolean).join(' ');
      return `<i class="${cls}" aria-label="${d.label}${d.done ? ', apaisé' : ''}">${d.done ? ICONS.lotus : `<b>${d.label}</b>`}</i>`;
    })
    .join('');
  return `<span class="week" role="img" aria-label="Semaine en cours">${dots}</span>`;
}

export function dailyCard(d: DailyView): string {
  const streak = d.streak > 0 ? `<span class="daily-streak" aria-label="Série de ${d.streak} jours"><b>${d.streak}</b>${d.streak > 1 ? 'jours' : 'jour'}</span>` : '';
  const sub = d.done ? 'Apaisé aujourd’hui · un autre demain' : `${esc(d.label)} · ${esc(d.garden)}`;
  return `<button class="daily ${d.done ? 'done' : ''}" data-action="daily">
      <span class="daily-head">
        <span class="daily-moon">${d.done ? ICONS.check : ICONS.moon}</span>
        <span class="daily-text"><b>Bassin du jour</b><small>${sub}</small></span>
        ${streak}
      </span>
      ${weekStrip(d.week)}
    </button>`;
}

export function titleScreen(save: SaveData, daily?: DailyView): string {
  const started = totalDone(save) > 0 || save.lastLevel !== null;
  const inf = infiniteUnlocked(save);
  return `
  <section class="screen" data-screen="title">
    <div class="title-wrap">
      <h1 class="logo">Douce Lueur</h1>
      <p class="tagline">Puzzles calmes à éclairer</p>
      ${daily ? dailyCard(daily) : ''}
      <div class="menu">
        <button class="btn primary big" data-action="continue">${started ? 'Continuer' : 'Entrer dans le jardin'}</button>
        <div class="menu-row">
          <button class="btn" data-action="gardens">Jardins <small>${totalDone(save)} / 60</small></button>
          <button class="btn" data-action="infinite" ${inf ? '' : 'disabled'}>Infini <small>${inf ? `${save.infinite.solved} apaisés` : `après ${TO_UNLOCK_INFINITE}`}</small></button>
          <button class="btn icon" data-action="settings" aria-label="Réglages">${ICONS.gear}</button>
        </div>
      </div>
      <p class="footnote">Casque conseillé · aucun chrono, aucun échec</p>
    </div>
  </section>`;
}

export function gardensScreen(save: SaveData, artUrl: (k: string) => string): string {
  const cards = CHAPTERS.map((c, i) => {
    const open = chapterUnlocked(save, i);
    const done = doneIn(save, i);
    const lock = open ? '' : `<span class="lock">${TO_UNLOCK_NEXT} bassins de « ${esc(CHAPTERS[i - 1].name)} »</span>`;
    return `<button class="garden ${open ? '' : 'locked'}" data-action="garden" data-chapter="${i}" style="background-image:url('${artUrl(c.art)}')" ${open ? '' : 'aria-disabled="true"'}>
      ${lock}
      <span class="num">Jardin ${['I', 'II', 'III', 'IV', 'V'][i]}</span>
      <h3>${esc(c.name)}</h3>
      <p>${esc(c.subtitle)} · ${done} / ${c.levels.length}</p>
      <div class="bar"><i style="width:${(done / c.levels.length) * 100}%"></i></div>
    </button>`;
  }).join('');
  return `
  <section class="screen" data-screen="gardens">
    <div class="topbar"><button class="icon-btn" data-action="title" aria-label="Retour">${ICONS.back}</button><h2>Les cinq jardins</h2><span class="spacer"></span></div>
    <div class="gardens">${cards}</div>
  </section>`;
}

export function basinsScreen(save: SaveData, chapter: number): string {
  const c = CHAPTERS[chapter];
  const cells = c.levels.map((_, l) => {
    const id = levelId(chapter, l);
    const done = Boolean(save.completed[id]);
    const open = levelUnlocked(save, chapter, l);
    return `<button class="basin ${done ? 'done' : ''} ${open ? '' : 'locked'}" data-action="level" data-chapter="${chapter}" data-level="${l}" ${open ? '' : 'disabled'} aria-label="Bassin ${l + 1}${done ? ', apaisé' : ''}">${l + 1}</button>`;
  }).join('');
  return `
  <section class="screen" data-screen="basins">
    <div class="topbar"><button class="icon-btn" data-action="gardens" aria-label="Retour">${ICONS.back}</button><h2>${esc(c.name)}</h2><span class="spacer"></span></div>
    <p class="lesson">${esc(c.lesson)}</p>
    <div class="basins">${cells}</div>
  </section>`;
}

export function gameHud(chapterLabel: string, levelLabel: string, tip = ''): string {
  return `
  <section class="screen passthrough" data-screen="game" style="padding:0">
    <div class="hud-top">
      <button class="icon-btn" data-action="leave" aria-label="Quitter le bassin">${ICONS.back}</button>
      <div class="hud-title"><div class="chap">${esc(chapterLabel)}</div><div class="lvl">${esc(levelLabel)}</div></div>
      <span class="lotus-count" aria-label="Lotus éclos">${ICONS.lotus}<span data-ref="lotus">0/0</span></span>
    </div>
    ${tip ? `<p class="hud-tip">${esc(tip)}</p>` : ''}
    <div class="hud-bottom">
      <div class="tool"><button class="icon-btn" data-action="undo" aria-label="Annuler">${ICONS.undo}</button>Annuler</div>
      <div class="tool"><button class="icon-btn" data-action="hint" aria-label="Indice">${ICONS.hint}</button>Indice</div>
      <div class="tool"><button class="icon-btn" data-action="reset" aria-label="Recommencer">${ICONS.reset}</button>Reprendre</div>
    </div>
  </section>`;
}

/** Main fantôme du premier geste : elle tapote la tuile à tourner (voir game/coach.ts). */
export const COACH_HAND = `<div class="coach-hand" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z" fill="#fff6e4" stroke="#1b1408" stroke-width="2.5" stroke-linejoin="round"/></svg></div>`;

export interface WinInfo {
  /** Titre qui varie d'un bassin à l'autre. */
  readonly praise: string;
  /** Phrase qui nomme la réussite. */
  readonly feat: string;
  /** Prochaine récompense, annoncée en dernier. */
  readonly reward: string;
  readonly title: string;
  readonly verse: readonly string[];
  readonly taps: number;
  readonly seconds: number;
  readonly hints: number;
  readonly hasNext: boolean;
  readonly chapterDone: boolean;
  /** Bassin du jour : la série et la semaine, à la place de la prochaine récompense. */
  readonly daily?: { readonly line: string; readonly week: readonly WeekDay[] };
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function winCard(w: WinInfo): string {
  return `
  <div class="veil" data-screen="win">
    <div class="card win">
      <div class="seq">
        <div class="eyebrow">${esc(w.praise)}</div>
        <h2>${esc(w.title)}</h2>
        <p class="feat">${esc(w.feat)}</p>
        <div class="stats"><span><b>${w.taps}</b>${w.taps > 1 ? 'gestes' : 'geste'}</span><span><b>${fmtTime(w.seconds)}</b>temps</span><span><b>${w.hints}</b>${w.hints > 1 ? 'indices' : 'indice'}</span></div>
        ${w.daily ? `<div class="reward streak">${weekStrip(w.daily.week, true)}<span>${esc(w.daily.line)}</span></div>` : `<p class="reward">${ICONS.lotus}<span>${esc(w.reward)}</span></p>`}
      </div>
      <div class="menu">
        ${w.daily ? '<button class="btn primary big" data-action="continue">Continuer le jardin</button>' : w.hasNext ? '<button class="btn primary big" data-action="next">Bassin suivant</button>' : ''}
        <button class="btn" data-action="after-win">${w.hasNext && !w.daily ? 'Revenir aux jardins' : 'Retour'}</button>
      </div>
      <p class="verse coda">${w.verse.map(esc).join('<br>')}</p>
    </div>
  </div>`;
}

export function settingsScreen(save: SaveData): string {
  const s = save.settings;
  const sw = (key: string, on: boolean, label: string, help: string) =>
    `<div class="row"><label for="sw-${key}">${label}<small>${help}</small></label><button id="sw-${key}" class="switch" role="switch" aria-checked="${on}" data-action="toggle" data-key="${key}"></button></div>`;
  return `
  <section class="screen" data-screen="settings">
    <div class="topbar"><button class="icon-btn" data-action="title" aria-label="Retour">${ICONS.back}</button><h2>Réglages</h2><span class="spacer"></span></div>
    <div class="settings">
      <div class="row"><label for="vol-music">Ambiance<small>nappe, eau, clochettes lointaines</small></label><input id="vol-music" type="range" min="0" max="1" step="0.05" value="${s.music}" data-action="volume" data-key="music"></div>
      <div class="row"><label for="vol-sfx">Effets<small>verre et lotus</small></label><input id="vol-sfx" type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-action="volume" data-key="sfx"></div>
      ${sw('colorblind', s.colorblind, 'Signes de couleur', 'un glyphe sur chaque pierre et chaque lotus')}
      ${sw('reducedMotion', s.reducedMotion, 'Mouvements réduits', 'moins d’animations et de pétales')}
      ${sw('haptics', s.haptics, 'Vibrations', 'un léger retour au toucher')}
      <div class="row"><label>Progression<small>${totalDone(save)} bassins apaisés · ${save.stats.taps} gestes</small></label><button class="btn danger" data-action="wipe">Effacer</button></div>
      <p class="credits">Douce Lueur · un jeu de Kevin · musique et sons générés en direct</p>
    </div>
  </section>`;
}

export function confirmCard(text: string, yes: string): string {
  return `
  <div class="veil" data-screen="confirm">
    <div class="card">
      <h2>Vraiment ?</h2>
      <p>${esc(text)}</p>
      <div class="menu"><button class="btn primary" data-action="confirm-yes">${esc(yes)}</button><button class="btn" data-action="confirm-no">Annuler</button></div>
    </div>
  </div>`;
}
