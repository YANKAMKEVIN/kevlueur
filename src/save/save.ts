/**
 * Sauvegarde versionnée : enveloppe { v, sum, data }, double emplacement
 * (principal + secours), migrations successives et validation stricte.
 * Une sauvegarde abîmée n'efface jamais la progression : on retombe sur
 * la copie de secours, puis sur une partie neuve.
 */
import { parseLevelId } from '../gen/levels';
import { DAY_RE, type DailyState, freshDaily } from '../game/daily';

export const SAVE_VERSION = 2;
export const SAVE_KEY = 'kevlueur.save';
export const BACKUP_KEY = 'kevlueur.save.bak';

export interface LevelRecord {
  taps: number;
  seconds: number;
  hints: number;
}

export interface Settings {
  music: number;
  sfx: number;
  colorblind: boolean;
  reducedMotion: boolean;
  haptics: boolean;
}

export interface SaveData {
  completed: Record<string, LevelRecord>;
  /** Rotations des bassins commencés mais pas finis. */
  progress: Record<string, number[]>;
  /** Prochain bassin du jardin infini et nombre de bassins terminés. */
  infinite: { next: number; solved: number };
  /** Bassin du jour : série de jours d'affilée et jours apaisés récents. */
  daily: DailyState;
  settings: Settings;
  stats: { taps: number; seconds: number; lotus: number };
  lastLevel: string | null;
  savedAt: number;
}

interface Envelope {
  v: number;
  sum: string;
  data: string;
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export const defaultSettings = (): Settings => ({ music: 0.6, sfx: 0.8, colorblind: true, reducedMotion: false, haptics: true });

export const freshSave = (): SaveData => ({
  completed: {},
  progress: {},
  infinite: { next: 0, solved: 0 },
  daily: freshDaily(),
  settings: defaultSettings(),
  stats: { taps: 0, seconds: 0, lotus: 0 },
  lastLevel: null,
  savedAt: 0,
});

/** Somme de contrôle FNV-1a 32 bits. */
export function checksum(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

type Raw = Record<string, unknown>;

/** MIGRATIONS[n] transforme une sauvegarde v(n) en v(n+1). */
export const MIGRATIONS: Record<number, (d: Raw) => Raw> = {
  /** v1 (prototype) : liste `done` de bassins finis, sans statistiques. */
  1: (d) => {
    const completed: Record<string, LevelRecord> = {};
    for (const id of Array.isArray(d.done) ? d.done : []) if (typeof id === 'string') completed[id] = { taps: 0, seconds: 0, hints: 0 };
    return {
      completed,
      progress: {},
      infinite: { next: typeof d.infinite === 'number' ? d.infinite : 0, solved: 0 },
      settings: { ...defaultSettings(), music: d.mute ? 0 : 0.6, sfx: d.mute ? 0 : 0.8 },
      stats: { taps: 0, seconds: 0, lotus: 0 },
      lastLevel: null,
      savedAt: typeof d.savedAt === 'number' ? d.savedAt : 0,
    };
  },
};

const clamp01 = (v: unknown, dflt: number): number => (typeof v === 'number' && isFinite(v) ? Math.min(1, Math.max(0, v)) : dflt);
const count = (v: unknown): number => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** Vérifie la forme et nettoie (bassins inconnus retirés, bornes appliquées). */
export function validate(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') throw new Error('Sauvegarde vide');
  const d = raw as Raw;
  const out = freshSave();
  for (const [id, rec] of Object.entries((d.completed as Raw) ?? {})) {
    if (!parseLevelId(id) || !rec || typeof rec !== 'object') continue;
    const r = rec as Raw;
    out.completed[id] = { taps: count(r.taps), seconds: count(r.seconds), hints: count(r.hints) };
  }
  for (const [id, rots] of Object.entries((d.progress as Raw) ?? {})) {
    if (!/^([a-z]+-\d+|infini-\d+|jour-\d{4}-\d{2}-\d{2})$/.test(id) || !Array.isArray(rots) || rots.length > 200) continue;
    if (!rots.every((r) => Number.isInteger(r) && r >= 0 && r < 6)) continue;
    out.progress[id] = rots as number[];
  }
  const inf = (d.infinite as Raw) ?? {};
  out.infinite = { next: count(inf.next), solved: count(inf.solved) };
  const dl = (d.daily as Raw) ?? {};
  const days = Array.isArray(dl.days) ? dl.days.filter((x): x is string => typeof x === 'string' && DAY_RE.test(x)).slice(-14) : [];
  const last = typeof dl.last === 'string' && DAY_RE.test(dl.last) ? dl.last : null;
  out.daily = { last, streak: last ? count(dl.streak) : 0, best: count(dl.best), days };
  out.daily.best = Math.max(out.daily.best, out.daily.streak);
  const s = (d.settings as Raw) ?? {};
  const def = defaultSettings();
  out.settings = {
    music: clamp01(s.music, def.music),
    sfx: clamp01(s.sfx, def.sfx),
    colorblind: s.colorblind === true,
    reducedMotion: s.reducedMotion === true,
    haptics: s.haptics !== false,
  };
  const st = (d.stats as Raw) ?? {};
  out.stats = { taps: count(st.taps), seconds: count(st.seconds), lotus: count(st.lotus) };
  out.lastLevel = typeof d.lastLevel === 'string' && (parseLevelId(d.lastLevel) || /^infini-\d+$/.test(d.lastLevel)) ? d.lastLevel : null;
  out.savedAt = count(d.savedAt);
  return out;
}

export function encode(data: SaveData): string {
  const json = JSON.stringify(data);
  const env: Envelope = { v: SAVE_VERSION, sum: checksum(json), data: json };
  return JSON.stringify(env);
}

/** Décode une enveloppe ; lève une erreur si elle est abîmée ou trop récente. */
export function decode(text: string): SaveData {
  const env = JSON.parse(text) as Partial<Envelope>;
  if (typeof env.v !== 'number' || typeof env.data !== 'string' || typeof env.sum !== 'string') throw new Error('Enveloppe invalide');
  if (checksum(env.data) !== env.sum) throw new Error('Somme de contrôle incorrecte');
  if (env.v > SAVE_VERSION) throw new Error('Sauvegarde d’une version plus récente');
  let d = JSON.parse(env.data) as Raw;
  for (let v = env.v; v < SAVE_VERSION; v++) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error(`Migration manquante v${v}`);
    d = m(d);
  }
  return validate(d);
}

export interface LoadResult {
  data: SaveData;
  source: 'principal' | 'secours' | 'neuve';
  error?: string;
}

export function load(kv: KV): LoadResult {
  let error: string | undefined;
  for (const [key, source] of [[SAVE_KEY, 'principal'], [BACKUP_KEY, 'secours']] as const) {
    try {
      const text = kv.getItem(key);
      if (!text) continue;
      return { data: decode(text), source, error };
    } catch (e) {
      error = error ?? (e instanceof Error ? e.message : String(e));
    }
  }
  return { data: freshSave(), source: 'neuve', error };
}

/** Écrit la sauvegarde ; l'ancienne version saine devient la copie de secours. */
export function store(kv: KV, data: SaveData, now = Date.now()): void {
  data.savedAt = now;
  const prev = kv.getItem(SAVE_KEY);
  if (prev) {
    try {
      decode(prev);
      kv.setItem(BACKUP_KEY, prev);
    } catch {
      /* l'ancienne est abîmée : on garde la copie de secours existante */
    }
  }
  kv.setItem(SAVE_KEY, encode(data));
}

/** Stockage mémoire (tests, navigation privée sans localStorage). */
export class MemoryKV implements KV {
  readonly map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

/** localStorage si disponible, sinon mémoire. */
export function browserKV(): KV {
  try {
    const ls = globalThis.localStorage;
    const probe = '__kevlueur_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return new MemoryKV();
  }
}
