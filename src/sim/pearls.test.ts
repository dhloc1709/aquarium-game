import { describe, expect, it } from 'vitest';
import { sprinkle } from './feeding';
import { harvestPearl, PEARL_MINUTES, PEARL_PRICE, pearlReady } from './pearls';
import { advanceTo, buyFish, capacityUsed } from './sim';
import { SPECIES, type SpeciesId } from './species';
import { newGame, type Fish, type GameState } from './state';

const T0 = Date.UTC(2026, 0, 1, 8, 0);
const HOUR = 3_600_000;

function tank(list: SpeciesId[], extra: Partial<Fish> = {}): GameState {
  let s = { ...newGame(T0, 3), coins: 10_000, unlocked: Object.keys(SPECIES) as SpeciesId[] };
  for (const sp of list) {
    const r = buyFish(s, sp);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return { ...s, fish: s.fish.map((f) => ({ ...f, ...extra })) };
}

describe('mussels', () => {
  it('never get hungry', () => {
    const s = advanceTo(tank(['trai-ngoc'], { fullness: 100 }), T0 + 24 * HOUR);
    expect(s.fish[0].fullness).toBe(100);
  });

  it('adults filter the water', () => {
    const fish = tank(['den-lam', 'den-lam'], { growth: 1 });
    const withMussel = tank(['den-lam', 'trai-ngoc'], { growth: 1 });
    const a = advanceTo({ ...fish, tank: { ...fish.tank, cleanliness: 80 } }, T0 + 10 * HOUR);
    const b = advanceTo({ ...withMussel, tank: { ...withMussel.tank, cleanliness: 80 } }, T0 + 10 * HOUR);
    expect(b.tank.cleanliness - a.tank.cleanliness).toBeCloseTo(0.3 * 10, 5);
  });

  it('grow a pearl in PEARL_MINUTES of clean water, then it can be harvested', () => {
    const s0 = tank(['trai-ngoc'], { growth: 1 });
    const half = advanceTo(s0, T0 + (PEARL_MINUTES / 2) * 60_000);
    expect(half.fish[0].pearl).toBeCloseTo(0.5, 5);
    expect(harvestPearl(half, half.fish[0].id).ok).toBe(false);
    const ready = advanceTo(s0, T0 + PEARL_MINUTES * 60_000);
    expect(pearlReady(ready.fish[0])).toBe(true);
    const r = harvestPearl(ready, ready.fish[0].id);
    expect(r.ok).toBe(true);
    expect(PEARL_PRICE).toContain(r.coins);
    expect(r.state.coins).toBe(ready.coins + r.coins!);
    expect(r.state.fish[0].pearl).toBe(0);
  });

  it('young mussels and dirty water grow no pearl', () => {
    expect(advanceTo(tank(['trai-ngoc'], { growth: 0.2 }), T0 + 1 * HOUR).fish[0].pearl ?? 0).toBe(0);
    const s = tank(['trai-ngoc'], { growth: 1 });
    const dirty = advanceTo({ ...s, tank: { ...s.tank, cleanliness: 50 } }, T0 + 10 * HOUR);
    expect(dirty.fish[0].pearl ?? 0).toBe(0);
  });

  it('only mussels can be harvested', () => {
    const s = tank(['den-lam']);
    expect(harvestPearl(s, s.fish[0].id).ok).toBe(false);
  });

  it('are left out when sizing a pinch of food', () => {
    const r = sprinkle(tank(['den-lam', 'trai-ngoc', 'trai-ngoc']));
    expect(r.pinch?.pellets).toBe(4); // as for one fish
  });
});

describe('new species', () => {
  it('shrimp take half a capacity point', () => {
    const s = tank(Array(16).fill('tom-anh-dao'));
    expect(capacityUsed(s)).toBe(8);
    expect(buyFish(s, 'tom-anh-dao').ok).toBe(false);
  });

  it('shrimp, puffers and seahorses are all present', () => {
    const kinds = Object.values(SPECIES).map((s) => s.kind);
    expect(kinds.filter((k) => k === 'shrimp')).toHaveLength(2);
    expect(kinds.filter((k) => k === 'puffer')).toHaveLength(3);
    expect(kinds.filter((k) => k === 'seahorse')).toHaveLength(2);
    expect(kinds.filter((k) => k === 'mussel')).toHaveLength(1);
  });
});
