/**
 * The saved world: a shared wallet, experience/levels and up to 8 tanks. The per-tank
 * simulation (`step`, actions) works on a `GameState` view of one tank; these helpers
 * build that view and write it back.
 */
import { marketStep, newMarket } from './market';
import { RULES } from './rules';
import { capacityUsed, step, type ActionResult } from './sim';
import { SPECIES } from './species';
import { newGame, SAVE_VERSION, type GameState, type Tank, type TankRoom, type Wallet, type World } from './state';
import {
  capacityFor,
  LEVEL_REWARDS,
  levelCoins,
  levelOf,
  MAX_TANKS,
  maxLitresAt,
  maxTanksAt,
  NEW_TANK_PRICE,
  SIZE_PRICE,
  TANK_SIZES,
  XP_PER_BIRTH,
  type Reward,
} from './levels';

const MINUTE = 60_000;

export function newTank(litres = 40): Tank {
  return {
    litres,
    capacity: capacityFor(litres),
    cleanliness: 100,
    leftoverFood: 0,
    lastVacuumAt: 0,
    algae: 0,
    lastScrubAt: 0,
  };
}

function walletOf(w: World | GameState): Wallet {
  return {
    version: SAVE_VERSION,
    lastTick: w.lastTick,
    coins: w.coins,
    coinDust: w.coinDust,
    unlocked: w.unlocked,
    food: w.food,
    rngSeed: w.rngSeed,
    nextFishId: w.nextFishId,
  };
}

/** A world holding just this one tank (new games, old saves). */
export function worldFrom(s: GameState): World {
  return {
    ...walletOf(s),
    market: newMarket(s.rngSeed),
    xp: 0,
    level: 1,
    tanks: [{ tank: s.tank, fish: s.fish, decor: s.decor }],
    active: 0,
  };
}

export function newWorld(now: number, seed?: number): World {
  return worldFrom(newGame(now, seed));
}

/** The `GameState` view of tank `i`. */
export function view(w: World, i = w.active): GameState {
  const r = w.tanks[i];
  return { ...walletOf(w), tank: r.tank, fish: r.fish, decor: r.decor };
}

/**
 * Write a tank view back. Coins earned (not spent) count as experience, and every
 * newly born fry adds a little more.
 */
export function merge(w: World, i: number, s: GameState, extraXp = 0): World {
  const before = new Set(w.tanks[i].fish.map((f) => f.id));
  const births = s.fish.filter((f) => f.parents && !before.has(f.id)).length;
  const earned = Math.max(0, s.coins - w.coins);
  const tanks = w.tanks.slice();
  tanks[i] = { tank: s.tank, fish: s.fish, decor: s.decor };
  return applyLevelUps({
    ...w,
    ...walletOf(s),
    tanks,
    xp: w.xp + earned + births * XP_PER_BIRTH + extraXp,
  });
}

/** Run an action on the tank on screen. */
export function actOn(w: World, fn: (s: GameState) => ActionResult, extraXp = 0): { ok: boolean; error?: string; world: World } {
  const r = fn(view(w));
  if (!r.ok) return { ok: false, error: r.error, world: w };
  return { ok: true, world: merge(w, w.active, r.state, extraXp) };
}

/** Hand out rewards for every level reached since the last call. */
export function applyLevelUps(w: World): World {
  const lvl = levelOf(w.xp);
  if (lvl <= w.level) return w;
  let coins = w.coins;
  const unlocked = new Set(w.unlocked);
  for (let l = w.level + 1; l <= lvl; l++) {
    coins += levelCoins(l);
    for (const r of LEVEL_REWARDS[l]) if (r.kind === 'species') unlocked.add(r.id);
  }
  return { ...w, level: lvl, coins, unlocked: [...unlocked] };
}

/** Rewards between two levels, for the level-up message. */
export function rewardsBetween(from: number, to: number): Reward[] {
  return LEVEL_REWARDS.slice(from + 1, to + 1).flat();
}

// ---------- time ----------

/** Advance every tank and the fish trade by `minutes`. */
export function worldStep(w: World, minutes: number): World {
  let out = w;
  for (let i = 0; i < w.tanks.length; i++) {
    const s = step({ ...view(out, i), lastTick: w.lastTick }, minutes);
    out = merge(out, i, s);
  }
  return marketStep({ ...out, lastTick: w.lastTick + minutes * MINUTE }, minutes);
}

/** `advanceTo()` for the whole world: 1-minute steps, at most 72 h of offline time. */
export function advanceWorld(w: World, now: number): World {
  let elapsed = now - w.lastTick;
  if (elapsed <= 0) return w;
  const maxMs = RULES.maxCatchUpHours * 60 * MINUTE;
  let s = w;
  if (elapsed > maxMs) {
    s = { ...s, lastTick: now - maxMs };
    elapsed = maxMs;
  }
  const stepMs = RULES.catchUpStepMinutes * MINUTE;
  const whole = Math.floor(elapsed / stepMs);
  for (let i = 0; i < whole; i++) s = worldStep(s, RULES.catchUpStepMinutes);
  const rest = now - s.lastTick;
  if (rest > 0) s = worldStep(s, rest / MINUTE);
  return { ...s, lastTick: now };
}

// ---------- tanks ----------

type WorldResult = { ok: true; world: World } | { ok: false; error: string; world: World };

export function buyTank(w: World): WorldResult {
  const n = w.tanks.length;
  if (n >= MAX_TANKS) return { ok: false, error: `Đã có đủ ${MAX_TANKS} bể.`, world: w };
  if (n >= maxTanksAt(w.level)) return { ok: false, error: 'Cần lên cấp để mua thêm bể.', world: w };
  const price = NEW_TANK_PRICE[n];
  if (w.coins < price) return { ok: false, error: 'Không đủ xu.', world: w };
  const room: TankRoom = { tank: newTank(40), fish: [], decor: [] };
  return { ok: true, world: { ...w, coins: w.coins - price, tanks: [...w.tanks, room], active: n } };
}

/** The next size up for tank `i`, or null when it is already the biggest. */
export function nextSize(w: World, i = w.active): number | null {
  const cur = w.tanks[i].tank.litres;
  return TANK_SIZES.find((l) => l > cur) ?? null;
}

export function upgradeTank(w: World, i = w.active): WorldResult {
  const to = nextSize(w, i);
  if (!to) return { ok: false, error: 'Bể đã lớn nhất.', world: w };
  if (to > maxLitresAt(w.level)) return { ok: false, error: 'Cần lên cấp để nâng bể.', world: w };
  const price = SIZE_PRICE[to];
  if (w.coins < price) return { ok: false, error: 'Không đủ xu.', world: w };
  const tanks = w.tanks.slice();
  const t = tanks[i].tank;
  tanks[i] = { ...tanks[i], tank: { ...t, litres: to, capacity: capacityFor(to) } };
  return { ok: true, world: { ...w, coins: w.coins - price, tanks } };
}

/** Move a fish (or snail, mussel...) from the tank on screen to tank `to`. */
export function moveFish(w: World, fishId: string, to: number): WorldResult {
  const from = w.active;
  const f = w.tanks[from].fish.find((x) => x.id === fishId);
  if (!f || to === from || !w.tanks[to]) return { ok: false, error: 'Không chuyển được.', world: w };
  const dest = view(w, to);
  if (capacityUsed(dest) + SPECIES[f.species].capacity > dest.tank.capacity) return { ok: false, error: 'Bể kia đã đầy.', world: w };
  const tanks = w.tanks.slice();
  tanks[from] = { ...tanks[from], fish: tanks[from].fish.filter((x) => x.id !== fishId) };
  // a fresh bornAt would make the scene drop it in from the surface; keep the real one
  tanks[to] = { ...tanks[to], fish: [...tanks[to].fish, f] };
  return { ok: true, world: { ...w, tanks } };
}

export function tankName(i: number) {
  return `Bể ${i + 1}`;
}
