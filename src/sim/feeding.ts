/**
 * Pellet-by-pellet feeding used by the animated tank. Built on the same numbers as `feed()`:
 * one pinch uses one feeding from the box and carries `RULES.feedAmount` fullness per fish,
 * split into pellets. Fish gain fullness only when they actually catch a pellet; pellets that
 * reach the gravel become leftover food (in the same "serving" units `feed()` uses).
 */
import { RULES } from './rules';
import { SPECIES } from './species';
import type { ActionResult } from './sim';
import type { GameState } from './state';

export const PELLETS_PER_FISH = 2;
export const MIN_PELLETS = 4;
/** Fullness a bottom fish gets from eating one whole serving of leftover food. */
export const LEFTOVER_FULLNESS_PER_SERVING = RULES.feedAmount;
/** Feeding pays: 1 coin for every 30 fullness the fish actually eat. */
export const COINS_PER_FULLNESS = 1 / 30;

export interface Pinch {
  pellets: number;
  /** Fullness one pellet gives the fish that eats it. */
  pelletFullness: number;
  /** Leftover servings one pellet adds if it reaches the bottom. */
  pelletServings: number;
}

/** How a pinch splits into pellets for a tank with `fishCount` fish. */
export function pinchFor(fishCount: number): Pinch {
  const n = Math.max(1, fishCount);
  const pellets = Math.max(MIN_PELLETS, PELLETS_PER_FISH * n);
  return { pellets, pelletFullness: (RULES.feedAmount * n) / pellets, pelletServings: 1 / pellets };
}

export function sprinkle(state: GameState): ActionResult & { pinch?: Pinch } {
  if (state.food <= 0) return { ok: false, error: 'Hết thức ăn — mua thêm ở cửa hàng.', state };
  // mussels filter-feed, so they don't count when sizing a pinch
  const eaters = state.fish.filter((f) => SPECIES[f.species].kind !== 'mussel').length;
  return { ok: true, state: { ...state, food: state.food - 1 }, pinch: pinchFor(eaters) };
}

/** A fish caught a pellet. Fullness is capped at 100; the player earns coins for what was eaten. */
export function eatPellet(state: GameState, fishId: string, fullness: number): GameState {
  let gained = 0;
  const fish = state.fish.map((f) => {
    if (f.id !== fishId) return f;
    gained = Math.max(0, Math.min(fullness, 100 - f.fullness));
    return { ...f, fullness: f.fullness + gained };
  });
  const dust = state.coinDust + gained * COINS_PER_FULLNESS;
  const whole = Math.floor(dust + 1e-9);
  return { ...state, fish, coins: state.coins + whole, coinDust: Math.max(0, dust - whole) };
}

/** A pellet reached the bottom uneaten. */
export function settlePellet(state: GameState, servings: number): GameState {
  return { ...state, tank: { ...state.tank, leftoverFood: state.tank.leftoverFood + servings } };
}

/** A bottom dweller picks leftover food off the gravel. Other species can't. */
export function peckLeftover(state: GameState, fishId: string, servings: number): GameState {
  const f = state.fish.find((x) => x.id === fishId);
  if (!f || !SPECIES[f.species].bottom) return state;
  const eaten = Math.min(servings, state.tank.leftoverFood);
  if (eaten <= 0) return state;
  return eatPellet(
    { ...state, tank: { ...state.tank, leftoverFood: state.tank.leftoverFood - eaten } },
    fishId,
    eaten * LEFTOVER_FULLNESS_PER_SERVING,
  );
}
