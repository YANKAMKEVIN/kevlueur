import { describe, expect, it } from 'vitest';
import { BACKUP_KEY, MemoryKV, SAVE_KEY, SAVE_VERSION, checksum, decode, encode, freshSave, load, store, validate } from '../src/save/save';

describe('sauvegarde', () => {
  it('aller-retour sans perte', () => {
    const kv = new MemoryKV();
    const d = freshSave();
    d.completed['aube-1'] = { taps: 12, seconds: 40, hints: 0 };
    d.progress['aube-2'] = [1, 2, 3];
    d.settings.music = 0.25;
    d.lastLevel = 'aube-2';
    store(kv, d, 1234);
    const r = load(kv);
    expect(r.source).toBe('principal');
    expect(r.data.completed['aube-1'].taps).toBe(12);
    expect(r.data.progress['aube-2']).toEqual([1, 2, 3]);
    expect(r.data.settings.music).toBe(0.25);
    expect(r.data.savedAt).toBe(1234);
  });
  it('une sauvegarde corrompue retombe sur la copie de secours', () => {
    const kv = new MemoryKV();
    const d = freshSave();
    d.completed['aube-1'] = { taps: 1, seconds: 1, hints: 0 };
    store(kv, d);
    d.completed['aube-2'] = { taps: 2, seconds: 2, hints: 0 };
    store(kv, d);
    kv.setItem(SAVE_KEY, kv.getItem(SAVE_KEY)!.replace('aube-2', 'aube-3'));
    const r = load(kv);
    expect(r.source).toBe('secours');
    expect(r.error).toMatch(/contrôle/);
    expect(Object.keys(r.data.completed)).toEqual(['aube-1']);
  });
  it('tout illisible : partie neuve, sans planter', () => {
    const kv = new MemoryKV();
    kv.setItem(SAVE_KEY, '{oups');
    kv.setItem(BACKUP_KEY, 'null');
    const r = load(kv);
    expect(r.source).toBe('neuve');
    expect(r.data).toEqual(freshSave());
  });
  it('refuse une version future', () => {
    const json = JSON.stringify(freshSave());
    expect(() => decode(JSON.stringify({ v: SAVE_VERSION + 1, sum: checksum(json), data: json }))).toThrow(/récente/);
  });
  it('migre une sauvegarde v1 du prototype', () => {
    const v1 = JSON.stringify({ done: ['aube-1', 'lunes-3', 'inconnu-9'], mute: true, infinite: 4 });
    const d = decode(JSON.stringify({ v: 1, sum: checksum(v1), data: v1 }));
    expect(Object.keys(d.completed).sort()).toEqual(['aube-1', 'lunes-3']);
    expect(d.settings.music).toBe(0);
    expect(d.infinite.next).toBe(4);
  });
  it('nettoie les valeurs hors bornes', () => {
    const d = validate({
      completed: { 'aube-1': { taps: -4, seconds: 'x' }, 'pas-un-bassin': {} },
      progress: { 'aube-2': [0, 9], 'aube-3': [1, 2] },
      settings: { music: 7, sfx: -1, colorblind: 'oui' },
      lastLevel: '../../etc',
    });
    expect(d.completed['aube-1']).toEqual({ taps: 0, seconds: 0, hints: 0 });
    expect(d.completed['pas-un-bassin']).toBeUndefined();
    expect(d.progress['aube-2']).toBeUndefined();
    expect(d.progress['aube-3']).toEqual([1, 2]);
    expect(d.settings.music).toBe(1);
    expect(d.settings.sfx).toBe(0);
    expect(d.settings.colorblind).toBe(false);
    expect(d.lastLevel).toBeNull();
  });
  it('l’enveloppe porte la version et une somme de contrôle', () => {
    const env = JSON.parse(encode(freshSave()));
    expect(env.v).toBe(SAVE_VERSION);
    expect(env.sum).toBe(checksum(env.data));
  });
});
