/**
 * Disease. Fish never die: a sick fish stops growing, can't breed and sells for half until
 * the tank is treated. Dirty water, hunger, poor health and other sick fish raise the odds.
 * Randomness comes from `state.rngSeed`, so offline catch-up stays deterministic.
 */
import { AIR_HEALTH, hasEquip } from './equipment';
import { rand, type ActionResult } from './sim';
import { SPECIES } from './species';
import type { Fish, GameState } from './state';

/** Chance per hour for a healthy fish in good conditions. */
export const SICK_BASE_PER_HOUR = 0.002;
/** Extra chance per hour at cleanliness 0 (scales linearly from SICK_CLEAN_FROM down). */
export const SICK_DIRTY_PER_HOUR = 0.04;
export const SICK_CLEAN_FROM = 60;
export const SICK_HUNGRY_PER_HOUR = 0.006;
export const SICK_WEAK_PER_HOUR = 0.01;
export const SICK_WEAK_BELOW = 40;
/** Extra chance per hour for each sick tank mate. */
export const SICK_CONTAGION_PER_HOUR = 0.008;
/** Odds multiplier with a UV steriliser / an air pump. */
export const UV_SICK = 0.35;
export const AIR_SICK = 1 / AIR_HEALTH;

export const MEDICINE_PRICE = 30;
/** Hours of protection after treating the tank. */
export const MEDICINE_HOURS = 12;
/** Sick fish sell for this fraction. */
export const SICK_PRICE = 0.5;

/** Snails and mussels don't catch fish diseases. */
export const canGetSick = (f: Fish) => {
  const k = SPECIES[f.species].kind;
  return k !== 'snail' && k !== 'mussel';
};

export function sickChancePerHour(state: GameState, f: Fish, sickMates: number): number {
  const t = state.tank;
  let p = SICK_BASE_PER_HOUR;
  if (t.cleanliness < SICK_CLEAN_FROM) p += (SICK_DIRTY_PER_HOUR * (SICK_CLEAN_FROM - t.cleanliness)) / SICK_CLEAN_FROM;
  if (f.fullness <= 30) p += SICK_HUNGRY_PER_HOUR;
  if (f.health < SICK_WEAK_BELOW) p += SICK_WEAK_PER_HOUR;
  p += SICK_CONTAGION_PER_HOUR * sickMates;
  if (hasEquip(t, 'uv')) p *= UV_SICK;
  if (hasEquip(t, 'suc-khi')) p *= AIR_SICK;
  return p;
}

/** One time step: healthy fish may fall ill. Called from `step()`. */
export function spreadDisease(state: GameState, minutes: number): GameState {
  if ((state.tank.medicatedUntil ?? 0) > state.lastTick) return state;
  const sickCount = state.fish.filter((f) => f.sick).length;
  let seed = state.rngSeed;
  let changed = false;
  const fish = state.fish.map((f) => {
    if (f.sick || !canGetSick(f)) return f;
    const [r, next] = rand(seed);
    seed = next;
    if (r < sickChancePerHour(state, f, sickCount) * (minutes / 60)) {
      changed = true;
      return { ...f, sick: true };
    }
    return f;
  });
  return { ...state, rngSeed: seed, ...(changed ? { fish } : {}) };
}

/** Treat the whole tank: every sick fish is cured and new disease is kept out for a while. */
export function treatTank(state: GameState): ActionResult & { cured?: number } {
  if (state.coins < MEDICINE_PRICE) return { ok: false, error: 'Không đủ xu.', state };
  const cured = state.fish.filter((f) => f.sick).length;
  return {
    ok: true,
    cured,
    state: {
      ...state,
      coins: state.coins - MEDICINE_PRICE,
      fish: state.fish.map((f) => (f.sick ? { ...f, sick: false } : f)),
      tank: { ...state.tank, medicatedUntil: state.lastTick + MEDICINE_HOURS * 3_600_000 },
    },
  };
}
