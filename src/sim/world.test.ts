import { describe, expect, it } from 'vitest';
import { sellPrice } from './breeding';
import { MEDICINE_PRICE, sickChancePerHour, treatTank } from './disease';
import { buyEquip } from './equipment';
import { LEVEL_REWARDS, levelOf, MAX_LEVEL, RESERVED, speciesLevel, xpForLevel } from './levels';
import { importSave, exportSave } from './save';
import { advanceTo, buyFish, growthFactor, sellFish, type ActionResult } from './sim';
import { FREE_SPECIES, SPECIES, type SpeciesId } from './species';
import { newGame, type GameState } from './state';
import { actOn, advanceWorld, buyTank, moveFish, newWorld, upgradeTank, view, worldFrom } from './world';

const T0 = Date.UTC(2026, 0, 1);
const HOUR = 3_600_000;

function must(r: ActionResult): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function rich(): GameState {
  return { ...newGame(T0, 9), coins: 100_000, unlocked: Object.keys(SPECIES) as SpeciesId[] };
}

describe('levels', () => {
  it('every level from 2 to 60 unlocks something, and every species is reachable', () => {
    for (let l = 2; l <= MAX_LEVEL; l++) {
      if (RESERVED.includes(l)) continue; // reserved for upcoming features
      expect(LEVEL_REWARDS[l].length, `level ${l}`).toBeGreaterThan(0);
    }
    for (const id of Object.keys(SPECIES) as SpeciesId[]) {
      if (FREE_SPECIES.includes(id)) continue;
      expect(speciesLevel(id), id).toBeGreaterThan(1);
    }
  });

  it('XP thresholds line up with levelOf', () => {
    expect(levelOf(0)).toBe(1);
    for (const l of [2, 10, 37, 60]) {
      expect(levelOf(xpForLevel(l))).toBe(l);
      expect(levelOf(xpForLevel(l) - 1)).toBe(l - 1);
    }
    expect(levelOf(1e12)).toBe(MAX_LEVEL);
  });

  it('coins earned give XP, level-ups pay coins and unlock species', () => {
    let w = worldFrom({ ...newGame(T0, 1), coins: 1000 });
    w = actOn(w, (s) => buyFish(s, 'ca-he')).world;
    expect(w.xp).toBe(0); // spending gives nothing
    const id = view(w).fish[0].id;
    // a grown clown fish sells for enough to pass level 2
    w = { ...w, tanks: [{ ...w.tanks[0], fish: [{ ...w.tanks[0].fish[0], growth: 1 }] }] };
    const before = w.coins;
    const price = sellPrice(view(w).fish[0]);
    w = actOn(w, (s) => sellFish(s, id)).world;
    expect(w.xp).toBe(price);
    expect(w.level).toBe(levelOf(price));
    expect(w.coins).toBeGreaterThan(before + price); // level reward
    const lvl2 = LEVEL_REWARDS[2].find((r) => r.kind === 'species');
    if (lvl2 && lvl2.kind === 'species' && w.level >= 2) expect(w.unlocked).toContain(lvl2.id);
  });
});

describe('tanks', () => {
  it('more tanks and bigger sizes need levels and coins', () => {
    let w = { ...newWorld(T0, 1), coins: 50_000 };
    expect(buyTank(w).ok).toBe(false); // level 1: one tank
    expect(upgradeTank(w).ok).toBe(false); // 60 L comes at level 3
    w = { ...w, xp: xpForLevel(5), level: 5 };
    const r = upgradeTank(w);
    expect(r.ok && view(r.world).tank.litres).toBe(60);
    expect(r.ok && view(r.world).tank.capacity).toBe(12);
    const b = buyTank(r.world);
    expect(b.ok && b.world.tanks.length).toBe(2);
    expect(b.ok && b.world.active).toBe(1);
  });

  it('fish move between tanks if there is room', () => {
    let w = { ...worldFrom(must(buyFish(rich(), 'den-lam'))), xp: xpForLevel(5), level: 5 };
    const b = buyTank(w);
    if (!b.ok) throw new Error(b.error);
    w = { ...b.world, active: 0 };
    const id = view(w).fish[0].id;
    const m = moveFish(w, id, 1);
    expect(m.ok).toBe(true);
    expect(m.ok && m.world.tanks[0].fish).toHaveLength(0);
    expect(m.ok && m.world.tanks[1].fish.map((f) => f.id)).toEqual([id]);
  });

  it('all tanks keep living offline and the save round-trips', () => {
    let w = { ...worldFrom(must(buyFish(rich(), 'den-lam'))), xp: xpForLevel(5), level: 5 };
    const b = buyTank(w);
    if (!b.ok) throw new Error(b.error);
    w = b.world;
    w = actOn(w, (s) => buyFish(s, 'duoi-lua')).world;
    const later = advanceWorld(w, T0 + 5 * HOUR);
    expect(later.lastTick).toBe(T0 + 5 * HOUR);
    for (const t of later.tanks) {
      expect(t.fish[0].growth).toBeGreaterThan(0);
      expect(t.tank.cleanliness).toBeLessThan(100);
    }
    expect(importSave(exportSave(later))).toEqual(later);
  });
});

describe('disease', () => {
  it('sick fish stop growing, sell for half and get cured by medicine', () => {
    let s = must(buyFish(rich(), 'duoi-lua'));
    const f = { ...s.fish[0], growth: 1, fullness: 80, sick: true };
    s = { ...s, fish: [f] };
    expect(growthFactor(f, 100)).toBe(0);
    expect(sellPrice(f)).toBe(Math.round(SPECIES['duoi-lua'].basePrice / 2));
    const r = treatTank(s);
    expect(r.ok && r.cured).toBe(1);
    expect(r.ok && r.state.fish[0].sick).toBe(false);
    expect(r.ok && r.state.coins).toBe(s.coins - MEDICINE_PRICE);
    // protected for a while afterwards, even in filthy water
    const dirty = { ...r.state, tank: { ...r.state.tank, cleanliness: 0 } };
    expect(advanceTo(dirty, T0 + 6 * HOUR).fish[0].sick).toBe(false);
  });

  it('dirty water, hunger and sick tank mates raise the odds; UV lowers them', () => {
    const s = must(buyFish(rich(), 'den-lam'));
    const f = { ...s.fish[0], fullness: 80, health: 80 };
    const base = sickChancePerHour(s, f, 0);
    expect(sickChancePerHour({ ...s, tank: { ...s.tank, cleanliness: 10 } }, f, 0)).toBeGreaterThan(base * 5);
    expect(sickChancePerHour(s, { ...f, fullness: 10 }, 0)).toBeGreaterThan(base);
    expect(sickChancePerHour(s, f, 3)).toBeGreaterThan(base);
    const uv = must(buyEquip(s, 'uv'));
    expect(sickChancePerHour(uv, f, 3)).toBeLessThan(sickChancePerHour(s, f, 3));
  });

  it('a neglected, filthy tank gets sick but nobody dies', () => {
    let s = rich();
    for (let i = 0; i < 6; i++) s = must(buyFish(s, 'den-lam'));
    s = { ...s, tank: { ...s.tank, cleanliness: 5 } };
    const later = advanceTo(s, T0 + 48 * HOUR);
    expect(later.fish).toHaveLength(6);
    expect(later.fish.some((f) => f.sick)).toBe(true);
  });
});

describe('equipment', () => {
  it('filter slows dirt, heater speeds growth, auto feeder feeds from the box', () => {
    let s = rich();
    for (let i = 0; i < 4; i++) s = must(buyFish(s, 'den-lam'));
    const plain = advanceTo(s, T0 + 10 * HOUR);
    const filtered = advanceTo(must(buyEquip(s, 'loc')), T0 + 10 * HOUR);
    expect(100 - filtered.tank.cleanliness).toBeLessThan(100 - plain.tank.cleanliness);

    const f = { ...s.fish[0], fullness: 80 };
    expect(growthFactor(f, 100, 0, true)).toBeCloseTo(1.2);

    const fed = advanceTo(must(buyEquip(s, 'cho-an')), T0 + 24 * HOUR);
    expect(fed.food).toBeLessThan(s.food);
    expect(fed.fish.every((x) => x.fullness > 20)).toBe(true);
    expect(buyEquip(must(buyEquip(s, 'loc')), 'loc').ok).toBe(false);
  });
});
