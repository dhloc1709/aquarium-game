/** Pearl mussels: they filter the water and slowly grow a pearl the player can harvest. */
import { gradeOf } from './breeding';
import { hasEquip, LED_PEARL } from './equipment';
import { rand, stageOf, type ActionResult } from './sim';
import { SPECIES } from './species';
import type { Fish, GameState, Grade } from './state';

/** Game minutes for an adult mussel in clean water to grow one pearl. */
export const PEARL_MINUTES = 6 * 60;
export const PEARL_CLEAN_MIN = 70;
/** Cleanliness each adult mussel restores per hour by filtering. */
export const MUSSEL_FILTER_PER_HOUR = 0.3;

export const PEARL_NAME = ['Thường', 'Đẹp', 'Hoàn hảo'] as const;
export const PEARL_PRICE = [40, 120, 400] as const;
/** Pearl quality odds by the mussel's grade. */
export const PEARL_ODDS: Record<Grade, [number, number, number]> = {
  0: [0.75, 0.2, 0.05],
  1: [0.5, 0.38, 0.12],
  2: [0.25, 0.45, 0.3],
};

export const isMussel = (f: Fish) => SPECIES[f.species].kind === 'mussel';
export const pearlReady = (f: Fish) => isMussel(f) && (f.pearl ?? 0) >= 1;

/** Add progress, snapping to 1 so float error from many small steps can't leave it at 0.99999. */
function addProgress(p: number, d: number) {
  const n = p + d;
  return n >= 1 - 1e-9 ? 1 : n;
}

/** Grow pearls in adult mussels while the water is clean. */
export function growPearls(state: GameState, minutes: number): GameState {
  if (state.tank.cleanliness < PEARL_CLEAN_MIN || !state.fish.some(isMussel)) return state;
  const rate = (minutes / PEARL_MINUTES) * (hasEquip(state.tank, 'led') ? LED_PEARL : 1);
  return {
    ...state,
    fish: state.fish.map((f) =>
      isMussel(f) && stageOf(f) === 'adult' ? { ...f, pearl: addProgress(f.pearl ?? 0, rate) } : f,
    ),
  };
}

export type HarvestResult = ActionResult & { quality?: Grade; coins?: number };

export function harvestPearl(state: GameState, fishId: string): HarvestResult {
  const f = state.fish.find((x) => x.id === fishId);
  if (!f || !isMussel(f)) return { ok: false, error: 'Đây không phải trai.', state };
  if (!pearlReady(f)) return { ok: false, error: `Ngọc chưa kết xong (${Math.floor((f.pearl ?? 0) * 100)}%).`, state };
  const [r, seed] = rand(state.rngSeed);
  const [p0, p1] = PEARL_ODDS[gradeOf(f)];
  const quality: Grade = r < p0 ? 0 : r < p0 + p1 ? 1 : 2;
  const coins = PEARL_PRICE[quality];
  return {
    ok: true,
    quality,
    coins,
    state: {
      ...state,
      rngSeed: seed,
      coins: state.coins + coins,
      fish: state.fish.map((x) => (x.id === fishId ? { ...x, pearl: 0 } : x)),
    },
  };
}
