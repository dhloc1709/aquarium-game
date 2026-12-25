import { describe, expect, it } from 'vitest';
import { RULES } from './rules';
import { exportSave, importSave } from './save';
import { worldFrom } from './world';
import {
  advanceTo,
  buyFish,
  buyFood,
  feed,
  sellFish,
  sizeCm,
  stageOf,
  step,
  vacuum,
  waterChange,
  type ActionResult,
} from './sim';
import { SPECIES, TAIL_COLOURS } from './species';
import { newGame, SAVE_VERSION, type GameState } from './state';

const T0 = Date.UTC(2026, 0, 1, 22, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;

function must(r: ActionResult): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function withFish(species: 'den-lam' | 'duoi-lua', n = 1, fullness = 100): GameState {
  let s = newGame(T0, 42);
  for (let i = 0; i < n; i++) s = must(buyFish(s, species));
  return { ...s, fish: s.fish.map((f) => ({ ...f, fullness })) };
}

describe('new game', () => {
  it('matches the spec', () => {
    const s = newGame(T0);
    expect(s.coins).toBe(200);
    expect(s.food).toBe(30);
    expect(s.tank.litres).toBe(40);
    expect(s.tank.capacity).toBe(8);
    expect(s.fish).toEqual([]);
  });
});

describe('overnight catch-up', () => {
  it('closing the laptop for 10 h: fish are hungrier and bigger exactly per the formulas', () => {
    const evening = withFish('den-lam', 1, 100);
    const morning = advanceTo(evening, T0 + 10 * HOUR);
    const f = morning.fish[0];

    expect(morning.lastTick).toBe(T0 + 10 * HOUR);
    // 5 points/hour
    expect(f.fullness).toBeCloseTo(100 - 5 * 10, 6);
    // full speed the whole night (fullness > 30, clean >= 70): 600 minutes is more than the
    // 3 h grow time, so the fish is fully grown
    expect(f.growth).toBe(1);
    expect(stageOf(f)).toBe('adult');
    expect(sizeCm(f)).toBeCloseTo(SPECIES['den-lam'].sizeCm, 6);
    // dirt: base + 1 capacity point, no leftover
    expect(morning.tank.cleanliness).toBeCloseTo(100 - (0.1 + 0.08) * 10, 6);
  });

  it('growth follows the formula partway through', () => {
    const s = advanceTo(withFish('den-lam', 1, 100), T0 + 1.5 * HOUR);
    expect(s.fish[0].growth).toBeCloseTo(90 / SPECIES['den-lam'].growMinutes, 6);
    expect(stageOf(s.fish[0])).toBe('juvenile');
  });

  it('growth stops once the fish gets too hungry', () => {
    const s = withFish('den-lam', 1, 40); // hits 30 after 2 h
    const later = advanceTo(s, T0 + 10 * HOUR);
    expect(later.fish[0].growth).toBeCloseTo(120 / SPECIES['den-lam'].growMinutes, 3);
    expect(later.fish[0].fullness).toBeCloseTo(0, 6);
  });

  it('dirty water halves growth', () => {
    let s = withFish('duoi-lua', 1, 100);
    s = { ...s, tank: { ...s.tank, cleanliness: 50 } };
    const later = advanceTo(s, T0 + 6 * HOUR);
    expect(later.fish[0].growth).toBeCloseTo((0.5 * 360) / SPECIES['duoi-lua'].growMinutes, 6);
  });

  it('caps offline catch-up at 72 hours', () => {
    const s = withFish('duoi-lua', 1, 100);
    const a = advanceTo(s, T0 + 72 * HOUR);
    const b = advanceTo(s, T0 + 200 * HOUR);
    expect(b.lastTick).toBe(T0 + 200 * HOUR);
    expect(b.fish[0]).toEqual(a.fish[0]);
    expect(b.tank).toEqual(a.tank);
  });

  it('live 10 s ticks give the same result as minute catch-up', () => {
    const s = withFish('den-lam', 3, 100);
    let live = s;
    for (let t = 10_000; t <= 2 * HOUR; t += RULES.liveTickMs) live = advanceTo(live, T0 + t);
    const caught = advanceTo(s, T0 + 2 * HOUR);
    expect(live.fish[0].fullness).toBeCloseTo(caught.fish[0].fullness, 6);
    expect(live.fish[0].growth).toBeCloseTo(caught.fish[0].growth, 6);
    expect(live.tank.cleanliness).toBeCloseTo(caught.tank.cleanliness, 6);
  });

  it('handles sub-minute remainders and no-op when time goes backwards', () => {
    const s = withFish('den-lam');
    const a = advanceTo(s, T0 + 90_000);
    expect(a.lastTick).toBe(T0 + 90_000);
    expect(advanceTo(a, T0)).toBe(a);
  });
});

describe('growth stages', () => {
  it('fry → juvenile → adult in thirds; full size at the grow time', () => {
    const s = withFish('den-lam', 1, 100);
    const f = s.fish[0];
    expect(stageOf({ ...f, growth: 0.2 })).toBe('fry');
    expect(stageOf({ ...f, growth: 0.5 })).toBe('juvenile');
    expect(stageOf({ ...f, growth: 0.7 })).toBe('adult');
    expect(sizeCm({ ...f, growth: 1 })).toBeCloseTo(3);
  });

  it('growth never exceeds 1', () => {
    const s = withFish('den-lam', 1, 100);
    const grown = step({ ...s, fish: [{ ...s.fish[0], growth: 0.999 }] }, 600);
    expect(grown.fish[0].growth).toBe(1);
  });
});

describe('feeding', () => {
  it('uses one feeding, fills fish, and wastes nothing when hungry', () => {
    const s = withFish('den-lam', 2, 20);
    const r = must(feed(s));
    expect(r.food).toBe(29);
    expect(r.fish.every((f) => f.fullness === 80)).toBe(true);
    expect(r.tank.leftoverFood).toBe(0);
  });

  it('overfeeding leaves food that dirties water faster', () => {
    const s = withFish('den-lam', 2, 100);
    const over = must(feed(s));
    expect(over.tank.leftoverFood).toBe(1);
    const a = advanceTo(s, T0 + 5 * HOUR);
    const b = advanceTo(over, T0 + 5 * HOUR);
    expect(b.tank.cleanliness).toBeLessThan(a.tank.cleanliness);
  });

  it('twice a day keeps fish growing at full speed', () => {
    let s = withFish('den-lam', 1, 100);
    for (let i = 1; i <= 4; i++) {
      s = advanceTo(s, T0 + i * 12 * HOUR);
      expect(s.fish[0].fullness).toBeGreaterThan(RULES.growFullnessMin);
      s = must(feed(s));
    }
    expect(s.fish[0].growth).toBe(1);
  });

  it('fails without food', () => {
    const s = { ...newGame(T0), food: 0 };
    expect(feed(s).ok).toBe(false);
  });
});

describe('cleaning', () => {
  it('water change costs 5 xu and adds 25', () => {
    let s = newGame(T0);
    s = { ...s, tank: { ...s.tank, cleanliness: 50 } };
    const r = must(waterChange(s));
    expect(r.coins).toBe(195);
    expect(r.tank.cleanliness).toBe(75);
  });

  it('gravel vacuum adds 15, removes leftovers, has a cooldown', () => {
    let s = newGame(T0);
    s = { ...s, tank: { ...s.tank, cleanliness: 50, leftoverFood: 2 } };
    const r = must(vacuum(s));
    expect(r.tank.cleanliness).toBe(65);
    expect(r.tank.leftoverFood).toBe(0);
    expect(vacuum(r).ok).toBe(false);
    expect(vacuum(advanceTo(r, T0 + HOUR)).ok).toBe(true);
  });

  it('caps at 100', () => {
    expect(must(waterChange(newGame(T0))).tank.cleanliness).toBe(100);
  });
});

describe('shop & market', () => {
  it('buys seed fish and food', () => {
    let s = newGame(T0, 7);
    s = must(buyFish(s, 'den-lam'));
    s = must(buyFish(s, 'duoi-lua'));
    s = must(buyFood(s));
    expect(s.coins).toBe(200 - 20 - 30 - 15);
    expect(s.food).toBe(60);
    expect(s.fish[0].tailColour).toBeUndefined();
    expect(TAIL_COLOURS).toContain(s.fish[1].tailColour);
  });

  it('respects the 8-point capacity', () => {
    let s = { ...newGame(T0), coins: 10_000 };
    for (let i = 0; i < 8; i++) s = must(buyFish(s, 'den-lam'));
    expect(buyFish(s, 'den-lam').ok).toBe(false);
  });

  it('refuses when broke', () => {
    expect(buyFish({ ...newGame(T0), coins: 10 }, 'den-lam').ok).toBe(false);
  });

  it('sells at any stage: fry 30%, juvenile 60%, adult full price', () => {
    const s = withFish('duoi-lua');
    const id = s.fish[0].id;
    const at = (growth: number) => must(sellFish({ ...s, fish: [{ ...s.fish[0], growth }] }, id));
    expect(at(0).coins).toBe(s.coins + 24);
    expect(at(0.5).coins).toBe(s.coins + 48);
    const r = at(1);
    expect(r.coins).toBe(s.coins + 80);
    expect(r.fish).toHaveLength(0);
  });
});

describe('health', () => {
  it('schooling fish recover faster in groups of 5+', () => {
    // fullness 49: fed enough to recover (> 30) but below the breeding threshold, so no fry
    // join the group and change the count during the test
    const lonely = withFish('den-lam', 4, 49);
    const school = withFish('den-lam', 5, 49);
    const a = advanceTo(lonely, T0 + 3 * HOUR).fish[0].health;
    const b = advanceTo(school, T0 + 3 * HOUR).fish[0].health;
    expect(a).toBeCloseTo(80 + 2 * 3);
    expect(b).toBeCloseTo(80 + 3 * 3);
  });

  it('neglected fish never die', () => {
    const s = advanceTo(withFish('den-lam', 1, 0), T0 + 72 * HOUR);
    expect(s.fish).toHaveLength(1);
    expect(s.fish[0].health).toBeGreaterThan(0);
  });
});

describe('save file', () => {
  it('round-trips through JSON with a version field', () => {
    const s = worldFrom(withFish('duoi-lua', 2));
    const json = exportSave(s);
    expect(JSON.parse(json).version).toBe(SAVE_VERSION);
    expect(importSave(json)).toEqual(s);
  });

  it('rejects bad input', () => {
    expect(() => importSave('nope')).toThrow();
    expect(() => importSave('{}')).toThrow(/version/);
    expect(() => importSave(JSON.stringify({ ...newGame(T0), version: 99 }))).toThrow(/mới hơn/);
    expect(() => importSave(JSON.stringify({ ...newGame(T0), coins: 'x' }))).toThrow();
  });
});
