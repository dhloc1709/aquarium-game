import { describe, expect, it } from 'vitest';
import {
  adultPrice,
  BREED_MEAN_MINUTES,
  breed,
  breedBlocker,
  GRADE_ODDS,
  MUTATION_CHANCE,
  MUTATIONS,
  rollGrade,
  rollMutation,
  sellPrice,
  unlockSpecies,
} from './breeding';
import { COINS_PER_FULLNESS, eatPellet } from './feeding';
import { importSave } from './save';
import { view, worldFrom } from './world';
import { advanceTo, buyFish, feed, sellFish } from './sim';
import { FREE_SPECIES, SPECIES } from './species';
import { newGame, type Fish, type GameState } from './state';

const T0 = Date.UTC(2026, 0, 1, 8, 0);
const HOUR = 3_600_000;

function adults(species: keyof typeof SPECIES, n: number, extra: Partial<Fish> = {}, seed = 5): GameState {
  let s = { ...newGame(T0, seed), coins: 10_000, unlocked: Object.keys(SPECIES) as (keyof typeof SPECIES)[] };
  for (let i = 0; i < n; i++) {
    const r = buyFish(s, species);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return { ...s, fish: s.fish.map((f) => ({ ...f, growth: 1, fullness: 100, ...extra })) };
}

/** Advance `hours`, feeding every 6 h so the parents stay eligible. */
function keepFed(s: GameState, hours: number): GameState {
  for (let h = 6; h <= hours; h += 6) s = feed(advanceTo(s, s.lastTick + 6 * HOUR)).state;
  return s;
}

describe('feeding pays', () => {
  it('1 coin per 30 fullness eaten, carrying fractions', () => {
    let s = adults('den-lam', 1, { fullness: 0 });
    const start = s.coins;
    s = eatPellet(s, s.fish[0].id, 45);
    expect(s.coins).toBe(start + 1);
    expect(s.coinDust).toBeCloseTo(15 * COINS_PER_FULLNESS);
    s = eatPellet(s, s.fish[0].id, 15);
    expect(s.coins).toBe(start + 2);
    expect(s.coinDust).toBeCloseTo(0);
  });

  it('a full fish earns nothing', () => {
    const s = adults('den-lam', 1, { fullness: 100 });
    expect(eatPellet(s, s.fish[0].id, 30).coins).toBe(s.coins);
  });
});

describe('breeding', () => {
  it('a fed pair in clean water has fry over a few days', () => {
    const s = keepFed(adults('den-lam', 2), 72);
    const fry = s.fish.filter((f) => f.parents);
    expect(fry.length).toBeGreaterThan(0);
    expect(fry.length + 2).toBeLessThanOrEqual(s.tank.capacity);
    // the first fry comes from the original pair; later ones may be grandchildren
    expect(fry[0].parents).toEqual(['f1', 'f2']);
    const ids = new Set(s.fish.map((f) => f.id));
    for (const f of fry) {
      expect(f.species).toBe('den-lam');
      expect(f.parents!.every((p) => ids.has(p))).toBe(true);
      expect([0, 1, 2]).toContain(f.grade);
    }
  });

  it('is deterministic for the same seed', () => {
    const a = keepFed(adults('duoi-lua', 2), 72);
    const b = keepFed(adults('duoi-lua', 2), 72);
    expect(a.fish).toEqual(b.fish);
  });

  it('needs two adults', () => {
    expect(keepFed(adults('den-lam', 1), 72).fish).toHaveLength(1);
    const young = adults('den-lam', 2, { growth: 0.5 });
    expect(breed(young, BREED_MEAN_MINUTES * 50).fish).toHaveLength(2);
  });

  it('needs fed parents and clean water', () => {
    const hungry = adults('den-lam', 2, { fullness: 40 });
    expect(breed(hungry, BREED_MEAN_MINUTES * 50).fish).toHaveLength(2);
    const fed = adults('den-lam', 2);
    const dirty = { ...fed, tank: { ...fed.tank, cleanliness: 60 } };
    expect(breed(dirty, BREED_MEAN_MINUTES * 50).fish).toHaveLength(2);
    expect(breed(fed, BREED_MEAN_MINUTES * 50).fish).toHaveLength(3);
  });

  it('stops when the tank is full', () => {
    const full = adults('den-lam', 8);
    expect(breed(full, BREED_MEAN_MINUTES * 50).fish).toHaveLength(8);
  });

  it('also happens during offline catch-up', () => {
    let born = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = { ...adults('den-lam', 2), rngSeed: seed };
      born += advanceTo(s, T0 + 10 * HOUR).fish.length - 2;
    }
    expect(born).toBeGreaterThan(0);
  });
});

describe('grades', () => {
  it('better parents give better odds', () => {
    for (const g of [0, 1, 2] as const) expect(GRADE_ODDS[g].reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(GRADE_ODDS[2][2]).toBeGreaterThan(GRADE_ODDS[0][2]);
    expect(rollGrade(0, 0.5)).toBe(0);
    expect(rollGrade(0, 0.9)).toBe(1);
    expect(rollGrade(0, 0.99)).toBe(2);
  });

  it('sell price scales with grade', () => {
    const s = adults('duoi-lua', 3);
    const fish = s.fish.map((f, i) => ({ ...f, grade: i as 0 | 1 | 2 }));
    expect(fish.map(sellPrice)).toEqual([80, 160, 400]);
    const r = sellFish({ ...s, fish }, fish[2].id);
    expect(r.ok && r.state.coins).toBe(s.coins + 400);
  });
});

describe('mutations', () => {
  const base = adults('den-lam', 2).fish;
  const [plain1, plain2] = base;
  const albino = { ...plain1, mutation: 'bach-tang' as const };
  const albino2 = { ...plain2, mutation: 'bach-tang' as const };
  const golden = { ...plain2, mutation: 'vang-kim' as const };

  it('plain parents: about 1% brand-new mutations', () => {
    expect(rollMutation(plain1, plain2, 0, 0.5)).toBeUndefined();
    expect(rollMutation(plain1, plain2, 0, MUTATION_CHANCE * 0.1)).toBe(MUTATIONS[0]);
    expect(rollMutation(plain1, plain2, 0, MUTATION_CHANCE * 0.99)).toBe(MUTATIONS[3]);
    // over a fine sweep of the random number, ~1% of newborns mutate
    let n = 0;
    for (let i = 0; i < 10_000; i++) if (rollMutation(plain1, plain2, 0.99, i / 10_000)) n++;
    expect(n).toBe(100);
  });

  it('one mutant parent passes it on 25% of the time, two matching parents 50%', () => {
    expect(rollMutation(albino, plain2, 0.2, 0.5)).toBe('bach-tang');
    expect(rollMutation(albino, plain2, 0.3, 0.5)).toBeUndefined();
    expect(rollMutation(albino, albino2, 0.45, 0.5)).toBe('bach-tang');
    expect(rollMutation(albino, albino2, 0.55, 0.5)).toBeUndefined();
    // two different mutations count as "one mutant parent": the first one wins
    expect(rollMutation(albino, golden, 0.1, 0.5)).toBe('bach-tang');
  });

  it('mutants sell for 8x, stacking with grade and stage', () => {
    const grown = { ...albino, growth: 1, grade: 2 as const };
    expect(adultPrice(grown)).toBe(55 * 5 * 8);
    expect(sellPrice(grown)).toBe(55 * 5 * 8);
    expect(sellPrice({ ...grown, growth: 0 })).toBe(Math.round(55 * 5 * 8 * 0.3));
  });

  it('saves round-trip the mutation and reject unknown ones', () => {
    const s = { ...adults('den-lam', 1), fish: [albino] };
    expect(importSave(JSON.stringify(worldFrom(s))).tanks[0].fish[0].mutation).toBe('bach-tang');
    expect(() => importSave(JSON.stringify(worldFrom({ ...s, fish: [{ ...albino, mutation: 'rainbow' as never }] })))).toThrow();
  });
});

describe('unlocks', () => {
  it('new game unlocks the free species only', () => {
    const s = newGame(T0);
    expect(s.unlocked).toEqual(FREE_SPECIES);
    expect(buyFish({ ...s, coins: 9999 }, 'mat-trang').ok).toBe(false);
  });

  it('paying unlocks a species for good', () => {
    const s = { ...newGame(T0), coins: 2500 };
    const r = unlockSpecies(s, 'mat-trang');
    expect(r.ok && r.state.coins).toBe(500);
    expect(buyFish(r.state, 'mat-trang').ok).toBe(true);
    expect(unlockSpecies(r.state, 'mat-trang').ok).toBe(false);
    expect(unlockSpecies(newGame(T0), 'mat-trang').ok).toBe(false);
  });

  it('unlock prices rise with the species value', () => {
    const paid = Object.values(SPECIES).filter((sp) => sp.unlockCost > 0).sort((a, b) => a.unlockCost - b.unlockCost);
    for (let i = 1; i < paid.length; i++) expect(paid[i].seedPrice).toBeGreaterThanOrEqual(paid[i - 1].seedPrice - 10);
  });
});

describe('save v1 → latest', () => {
  it('drops level, keeps fish, unlocks owned species', () => {
    const v1 = {
      version: 1,
      lastTick: T0,
      coins: 50,
      level: 1,
      food: 10,
      tank: { litres: 40, capacity: 8, cleanliness: 90, leftoverFood: 0, lastVacuumAt: 0 },
      fish: [{ id: 'f1', species: 'mat-trang', growth: 0.5, fullness: 50, health: 80, bornAt: T0 }],
      rngSeed: 1,
      nextFishId: 2,
    };
    const w = importSave(JSON.stringify(v1));
    const s = view(w);
    expect(w.version).toBe(5); // v1 -> ... -> v5
    expect(w.market.rep).toBe(0);
    expect(w.tanks).toHaveLength(1);
    expect(w.level).toBe(1);
    expect(w.xp).toBe(0);
    expect(s.tank.algae).toBe(0);
    expect(s.decor).toEqual([]);
    expect(s.coinDust).toBe(0);
    expect(s.unlocked).toContain('mat-trang');
    expect(s.unlocked).toContain('den-lam');
    expect(s.fish).toHaveLength(1);
  });
});

describe('why no fry', () => {
  it('names the reason a fish is not spawning', () => {
    const pair = adults('den-lam', 2);
    expect(breedBlocker(pair, pair.fish[0])).toBeNull();
    const lone = adults('den-lam', 1);
    expect(breedBlocker(lone, lone.fish[0])).toMatch(/bạn cùng loài/);
    expect(breedBlocker(pair, { ...pair.fish[0], growth: 0.4 })).toMatch(/trưởng thành/);
    expect(breedBlocker(pair, { ...pair.fish[0], sick: true })).toMatch(/bệnh/);
    expect(breedBlocker(pair, { ...pair.fish[0], fullness: 20 })).toMatch(/no/);
    expect(breedBlocker({ ...pair, tank: { ...pair.tank, cleanliness: 50 } }, pair.fish[0])).toMatch(/sạch/);
    expect(breedBlocker({ ...pair, tank: { ...pair.tank, capacity: 2 } }, pair.fish[0])).toMatch(/đầy/);
  });
});
