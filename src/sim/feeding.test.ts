import { describe, expect, it } from 'vitest';
import { eatPellet, peckLeftover, pinchFor, settlePellet, sprinkle } from './feeding';
import { RULES } from './rules';
import { advanceTo, buyFish, capacityUsed, feed } from './sim';
import { SPECIES } from './species';
import { STARTER_FISH, starterGame } from './starter';
import { view } from './world';
import { newGame, type GameState } from './state';

const T0 = Date.UTC(2026, 0, 1, 8, 0);

function tank(...species: (keyof typeof SPECIES)[]): GameState {
  let s = { ...newGame(T0, 1), coins: 10_000 };
  for (const sp of species) {
    const r = buyFish(s, sp);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return { ...s, fish: s.fish.map((f) => ({ ...f, fullness: 20 })) };
}

describe('pinch', () => {
  it('carries the same total as one feed()', () => {
    for (const n of [0, 1, 3, 8]) {
      const p = pinchFor(n);
      expect(p.pellets * p.pelletFullness).toBeCloseTo(RULES.feedAmount * Math.max(1, n));
      expect(p.pellets * p.pelletServings).toBeCloseTo(1);
    }
  });

  it('uses one feeding from the box and needs food', () => {
    const s = tank('den-lam');
    const r = sprinkle(s);
    expect(r.ok && r.state.food).toBe(29);
    expect(r.state.fish).toEqual(s.fish); // nobody is fed until they catch a pellet
    expect(sprinkle({ ...s, food: 0 }).ok).toBe(false);
  });

  it('eating every pellet matches feed() exactly', () => {
    const s = tank('den-lam', 'duoi-lua');
    const p = pinchFor(2);
    let a = s;
    for (let i = 0; i < p.pellets; i++) a = eatPellet(a, s.fish[i % 2].id, p.pelletFullness);
    const b = feed(s).state;
    expect(a.fish.map((f) => f.fullness)).toEqual(b.fish.map((f) => f.fullness));
  });
});

describe('pellets', () => {
  it('caps fullness at 100', () => {
    const s = tank('den-lam');
    expect(eatPellet(s, s.fish[0].id, 500).fish[0].fullness).toBe(100);
  });

  it('settled pellets become leftover that dirties the water', () => {
    const s = tank('den-lam');
    const dirty = settlePellet(s, 0.5);
    expect(dirty.tank.leftoverFood).toBe(0.5);
    expect(advanceTo(dirty, T0 + 3_600_000).tank.cleanliness).toBeLessThan(
      advanceTo(s, T0 + 3_600_000).tank.cleanliness,
    );
  });

  it('leftover food rots away within ~2 hours, costing ~20 cleanliness per serving', () => {
    const s = settlePellet(tank(), 1);
    const later = advanceTo(s, T0 + 2 * 3_600_000);
    expect(later.tank.leftoverFood).toBeCloseTo(0, 9);
    const clean = advanceTo(tank(), T0 + 2 * 3_600_000).tank.cleanliness;
    expect(clean - later.tank.cleanliness).toBeCloseTo(20, 0);
  });

  it('only bottom dwellers peck leftovers, never more than there is', () => {
    let s = settlePellet(tank('den-lam', 'trang-nguyen'), 0.1);
    const [neon, mandarin] = s.fish;
    expect(peckLeftover(s, neon.id, 0.05)).toBe(s);
    s = peckLeftover(s, mandarin.id, 0.5);
    expect(s.tank.leftoverFood).toBe(0);
    expect(s.fish[1].fullness).toBeCloseTo(20 + 0.1 * RULES.feedAmount);
  });
});

describe('species', () => {
  it('has 33 species with sane stats', () => {
    const all = Object.values(SPECIES);
    expect(all).toHaveLength(33);
    for (const sp of all) {
      expect(sp.basePrice).toBeGreaterThan(sp.seedPrice);
      expect(sp.capacity).toBeGreaterThanOrEqual(0.5);
      expect(sp.growMinutes).toBeGreaterThan(0);
    }
  });
});

describe('starter game', () => {
  it('is newGame() plus free fish', () => {
    const s = view(starterGame(T0, 3));
    const n = newGame(T0, 3);
    expect(s.coins).toBe(n.coins);
    expect(s.food).toBe(n.food);
    expect(s.fish.map((f) => f.species)).toEqual(STARTER_FISH.map((f) => f.species));
    expect(capacityUsed(s)).toBeLessThanOrEqual(s.tank.capacity);
    expect(new Set(s.fish.map((f) => f.id)).size).toBe(s.fish.length);
  });
});
