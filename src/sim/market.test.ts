import { describe, expect, it } from 'vitest';
import { sellPrice } from './breeding';
import { xpForLevel } from './levels';
import {
  COLLECTOR_PER_DAY,
  dayOf,
  deliver,
  hire,
  listOnStall,
  marketStep,
  offer,
  priceFactor,
  SHOP_PER_DAY,
  stallChancePerHour,
  stallFair,
  sellTo,
  unlist,
} from './market';
import { exportSave, importSave } from './save';
import { buyFish, type ActionResult } from './sim';
import { SPECIES, type SpeciesId } from './species';
import { newGame, type Fish, type GameState, type World } from './state';
import { advanceWorld, view, worldFrom } from './world';

const T0 = Date.UTC(2026, 0, 1, 3);
const HOUR = 3_600_000;

function must(r: ActionResult): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** A world at `level` with `n` grown fish of a species in the tank. */
function shop(level: number, species: SpeciesId = 'ca-he', n = 3, extra: Partial<Fish> = {}): World {
  let s: GameState = { ...newGame(T0, 3), coins: 100_000, unlocked: Object.keys(SPECIES) as SpeciesId[] };
  for (let i = 0; i < n; i++) s = must(buyFish(s, species));
  s = { ...s, fish: s.fish.map((f) => ({ ...f, growth: 1, fullness: 80, ...extra })) };
  return { ...worldFrom(s), xp: xpForLevel(level), level };
}

describe('daily prices', () => {
  it('stay within 0.75..1.35, are fixed for a day and change between days', () => {
    const w = shop(1);
    const d = dayOf(T0);
    const seen = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const f = priceFactor(w.market, 'ca-he', d + i);
      expect(f).toBeGreaterThanOrEqual(0.75);
      expect(f).toBeLessThanOrEqual(1.35);
      seen.add(Math.round(f * 100));
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(priceFactor(w.market, 'ca-he', d)).toBe(priceFactor(w.market, 'ca-he', d));
  });
});

describe('buyers', () => {
  it('the market buys anything; selling pays coins and XP', () => {
    const w = shop(1);
    const f = view(w).fish[0];
    const o = offer(w, f, 'cho');
    if (!('price' in o)) throw new Error(o.why);
    const r = sellTo(w, f.id, 'cho');
    expect(r.ok && r.world.coins).toBeGreaterThanOrEqual(w.coins + o.price);
    expect(r.ok && r.world.xp).toBe(w.xp + o.price);
    expect(r.ok && view(r.world).fish).toHaveLength(2);
  });

  it('the pet shop pays more, wants grown healthy fish and only a few a day', () => {
    expect('why' in offer(shop(5), view(shop(5)).fish[0], 'tiem')).toBe(true); // locked
    let w = shop(6, 'ca-he', SHOP_PER_DAY + 1);
    const f = view(w).fish[0];
    const cho = offer(w, f, 'cho') as { price: number };
    const tiem = offer(w, f, 'tiem') as { price: number };
    expect(tiem.price).toBeGreaterThan(cho.price);
    expect('why' in offer(w, { ...f, sick: true }, 'tiem')).toBe(true);
    expect('why' in offer(w, { ...f, growth: 0.3 }, 'tiem')).toBe(true);
    for (let i = 0; i < SHOP_PER_DAY; i++) {
      const r = sellTo(w, view(w).fish[0].id, 'tiem');
      if (!r.ok) throw new Error(r.error);
      w = r.world;
    }
    expect(w.market.rep).toBeGreaterThan(0);
    expect(sellTo(w, view(w).fish[0].id, 'tiem').ok).toBe(false);
  });

  it('the collector only buys top-grade or mutant fish, twice a day', () => {
    let w = shop(24, 'ca-he', 3, { grade: 2 });
    expect('why' in offer(w, { ...view(w).fish[0], grade: 0 }, 'suu-tam')).toBe(true);
    for (let i = 0; i < COLLECTOR_PER_DAY; i++) {
      const r = sellTo(w, view(w).fish[0].id, 'suu-tam');
      if (!r.ok) throw new Error(r.error);
      w = r.world;
    }
    expect(sellTo(w, view(w).fish[0].id, 'suu-tam').ok).toBe(false);
    // a new day, a new appetite
    const tomorrow = { ...w, lastTick: w.lastTick + 24 * HOUR };
    expect('price' in offer(tomorrow, view(tomorrow).fish[0], 'suu-tam')).toBe(true);
  });
});

describe('stall', () => {
  it('cheaper fish sell faster; listed fish sell while offline', () => {
    const w = shop(15);
    const f = view(w).fish[0];
    const fair = stallFair(w, f);
    expect(stallChancePerHour(w, f, fair / 2)).toBeGreaterThan(stallChancePerHour(w, f, fair));
    expect(stallChancePerHour(w, f, fair * 2)).toBeLessThan(stallChancePerHour(w, f, fair));
    const r = listOnStall(w, f.id, Math.round(fair * 0.6));
    if (!r.ok) throw new Error(r.error);
    expect(view(r.world).fish).toHaveLength(2);
    const later = advanceWorld(r.world, T0 + 48 * HOUR);
    expect(later.market.stall).toHaveLength(0);
    expect(later.coins).toBeGreaterThan(r.world.coins);
  });

  it('fish can be taken back off the stall', () => {
    const w = shop(15);
    const f = view(w).fish[0];
    const r = listOnStall(w, f.id, 99_999);
    if (!r.ok) throw new Error(r.error);
    const back = unlist(r.world, 0);
    expect(back.ok && view(back.world).fish.map((x) => x.id)).toContain(f.id);
    expect(back.ok && back.world.market.stall).toHaveLength(0);
  });
});

describe('export contracts', () => {
  it('appear from level 35, pay on full delivery and cost reputation when late', () => {
    const w = marketStep(shop(35), 1);
    const c = w.market.contract!;
    expect(c).toBeDefined();
    // fill the tank with exactly what the order asks for
    let t: GameState = { ...view(w), tank: { ...view(w).tank, capacity: 999 } };
    for (let i = 0; i < c.count; i++) t = must(buyFish(t, c.species));
    t = { ...t, fish: t.fish.map((f) => ({ ...f, growth: 1, fullness: 80 })) };
    const full: World = { ...w, coins: t.coins, tanks: [{ tank: t.tank, fish: t.fish, decor: t.decor }] };
    const r = deliver(full);
    expect(r.ok && r.done).toBe(true);
    expect(r.ok && r.world.coins).toBeGreaterThanOrEqual(full.coins + c.reward);
    expect(r.ok && r.world.market.rep).toBeGreaterThan(0);

    const late = marketStep({ ...w, market: { ...w.market, rep: 50 }, lastTick: c.due + 1 }, 1);
    expect(late.market.rep).toBeLessThan(50);
  });
});

describe('staff', () => {
  it('cost wages, clean tanks and treat disease; they quit when unpaid', () => {
    let w = shop(27);
    for (const k of ['cham-be', 'thu-y'] as const) {
      const r = hire(w, k);
      if (!r.ok) throw new Error(r.error);
      w = r.world;
    }
    const room = w.tanks[0];
    w = {
      ...w,
      tanks: [{ ...room, tank: { ...room.tank, cleanliness: 40, leftoverFood: 1 }, fish: room.fish.map((f) => ({ ...f, sick: true })) }],
    };
    const later = advanceWorld(w, T0 + 24 * HOUR);
    expect(view(later).tank.cleanliness).toBeGreaterThan(60);
    expect(view(later).fish.every((f) => !f.sick)).toBe(true);
    expect(later.coins).toBeLessThan(w.coins);

    const broke = advanceWorld({ ...w, coins: 0 }, T0 + 2 * HOUR);
    expect(broke.market.staff).toHaveLength(0);
  });
});

describe('save', () => {
  it('round-trips the market, including stall fish', () => {
    const w = shop(15);
    const r = listOnStall(w, view(w).fish[0].id, 500);
    if (!r.ok) throw new Error(r.error);
    expect(importSave(exportSave(r.world))).toEqual(r.world);
    expect(sellPrice(r.world.market.stall[0].fish)).toBeGreaterThan(0);
  });
});
