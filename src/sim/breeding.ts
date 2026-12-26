/**
 * Breeding, grades and species unlocks. Pure functions; randomness comes from `state.rngSeed`
 * so offline catch-up is deterministic.
 */
import { SICK_PRICE } from './disease';
import { hasEquip, HEATER_BREED } from './equipment';
import { capacityUsed, rand, stageOf, type ActionResult } from './sim';
import { SPECIES, TAIL_COLOURS, type SpeciesId } from './species';
import type { Fish, GameState, Grade, Mutation, Stage } from './state';

export const GRADE_NAME = ['Thường', 'Thuần chủng', 'Xịn'] as const;
/** Sell price multiplier per grade. */
export const GRADE_PRICE = [1, 2, 5] as const;
/** Young fish can be sold too, for part of the adult price. */
export const STAGE_PRICE: Record<Stage, number> = { fry: 0.3, juvenile: 0.6, adult: 1 };

/** Rare colour mutations a newborn can have. */
export const MUTATIONS: Mutation[] = ['bach-tang', 'vang-kim', 'den-huyen', 'lam-ngoc'];
export const MUTATION_NAME: Record<Mutation, string> = {
  'bach-tang': 'Bạch tạng',
  'vang-kim': 'Vàng kim',
  'den-huyen': 'Đen huyền',
  'lam-ngoc': 'Lam ngọc',
};
/** Sell price multiplier for a mutant. */
export const MUTATION_PRICE = 8;
/** Chance a newborn gets a random mutation. */
export const MUTATION_CHANCE = 0.01;
/** Chance to inherit a mutation from one mutant parent / from two parents with the same one. */
export const MUTATION_INHERIT_ONE = 0.25;
export const MUTATION_INHERIT_BOTH = 0.5;

/** Parents must be at least this full, and the water at least this clean. */
export const BREED_FULLNESS_MIN = 50;
export const BREED_CLEAN_MIN = 70;
/** Average wait between spawns for one eligible pair (minutes of game time). */
export const BREED_MEAN_MINUTES = 1.5 * 60;

/** Offspring grade odds [Thường, Thuần chủng, Xịn] by the better parent's grade. */
export const GRADE_ODDS: Record<Grade, [number, number, number]> = {
  0: [0.85, 0.12, 0.03],
  1: [0.6, 0.32, 0.08],
  2: [0.4, 0.4, 0.2],
};

export const gradeOf = (f: Fish): Grade => f.grade ?? 0;

/** Price at the fish's current stage (half while sick). */
export function sellPrice(f: Fish): number {
  return Math.round(adultPrice(f) * STAGE_PRICE[stageOf(f)] * (f.sick ? SICK_PRICE : 1));
}

/** Price once the fish is grown. */
export function adultPrice(f: Fish): number {
  return SPECIES[f.species].basePrice * GRADE_PRICE[gradeOf(f)] * (f.mutation ? MUTATION_PRICE : 1);
}

/**
 * Newborn's mutation from its parents and two random numbers: inherit a parent's mutation
 * first, otherwise a small chance of a brand-new one.
 */
export function rollMutation(a: Fish, b: Fish, r: number, pick: number): Mutation | undefined {
  if (a.mutation && a.mutation === b.mutation) {
    if (r < MUTATION_INHERIT_BOTH) return a.mutation;
  } else if (a.mutation || b.mutation) {
    if (r < MUTATION_INHERIT_ONE) return (a.mutation ?? b.mutation)!;
  }
  // otherwise a separate small roll for a brand-new mutation
  if (pick < MUTATION_CHANCE) return MUTATIONS[Math.floor((pick / MUTATION_CHANCE) * MUTATIONS.length)];
  return undefined;
}

export function rollGrade(best: Grade, r: number): Grade {
  const [p0, p1] = GRADE_ODDS[best];
  return r < p0 ? 0 : r < p0 + p1 ? 1 : 2;
}

/** Why this fish can't spawn right now, or null when it is ready (a pair spawns every ~1.5 h on average). */
export function breedBlocker(state: GameState, f: Fish): string | null {
  const sp = SPECIES[f.species];
  if (stageOf(f) !== 'adult') return 'chưa trưởng thành';
  if (f.sick) return 'đang bệnh';
  if (f.fullness < BREED_FULLNESS_MIN) return `cần no ≥ ${BREED_FULLNESS_MIN}`;
  if (state.tank.cleanliness < BREED_CLEAN_MIN) return `nước cần sạch ≥ ${BREED_CLEAN_MIN}`;
  if (capacityUsed(state) + sp.capacity > state.tank.capacity) return 'bể đã đầy';
  const partners = state.fish.filter((x) => x.id !== f.id && x.species === f.species && canBreed(x)).length;
  if (partners === 0) return 'chưa có bạn cùng loài đủ điều kiện';
  return null;
}

function canBreed(f: Fish) {
  return !f.sick && stageOf(f) === 'adult' && f.fullness >= BREED_FULLNESS_MIN;
}

/**
 * Each pair of well-fed adults of one species may spawn one fry during `minutes`
 * (probability minutes / BREED_MEAN_MINUTES), if the water is clean and the tank has room.
 * Higher-grade parents pair up first.
 */
export function breed(state: GameState, minutes: number): GameState {
  if (state.tank.cleanliness < BREED_CLEAN_MIN) return state;
  let s = state;
  const p = Math.min(1, (minutes / BREED_MEAN_MINUTES) * (hasEquip(state.tank, 'suoi') ? HEATER_BREED : 1));
  for (const id of Object.keys(SPECIES) as SpeciesId[]) {
    const sp = SPECIES[id];
    // mutants pair up first, then higher grades
    const rank = (f: Fish) => (f.mutation ? 10 : 0) + gradeOf(f);
    const adults = s.fish.filter((f) => f.species === id && canBreed(f)).sort((a, b) => rank(b) - rank(a));
    for (let i = 0; i + 1 < adults.length; i += 2) {
      if (capacityUsed(s) + sp.capacity > s.tank.capacity) return s;
      let seed = s.rngSeed;
      const [r, s1] = rand(seed);
      seed = s1;
      if (r >= p) {
        s = { ...s, rngSeed: seed };
        continue;
      }
      const [a, b] = [adults[i], adults[i + 1]];
      const [rg, s2] = rand(seed);
      const [rt, s3a] = rand(s2);
      const [rm, s3b] = rand(s3a);
      const [rp, s3] = rand(s3b);
      const grade = rollGrade(Math.max(gradeOf(a), gradeOf(b)) as Grade, rg);
      const mutation = rollMutation(a, b, rm, rp);
      let tailColour: string | undefined;
      if (sp.randomTail) {
        // mostly inherit a parent's tail colour, sometimes a new one
        const from = [a.tailColour, b.tailColour, TAIL_COLOURS[Math.floor(rt * TAIL_COLOURS.length)]];
        tailColour = from[Math.floor(rt * 1000) % 3] ?? from[2];
      }
      const fry: Fish = {
        id: `f${s.nextFishId}`,
        species: id,
        growth: 0,
        fullness: 60,
        health: 80,
        tailColour,
        bornAt: s.lastTick,
        grade,
        parents: [a.id, b.id],
        ...(mutation ? { mutation } : {}),
      };
      s = { ...s, fish: [...s.fish, fry], nextFishId: s.nextFishId + 1, rngSeed: s3 };
    }
  }
  return s;
}

export function unlockSpecies(state: GameState, id: SpeciesId): ActionResult {
  if (state.unlocked.includes(id)) return { ok: false, error: 'Loài này đã mở rồi.', state };
  const cost = SPECIES[id].unlockCost;
  if (state.coins < cost) return { ok: false, error: `Cần ${cost} xu để mở khóa.`, state };
  return { ok: true, state: { ...state, coins: state.coins - cost, unlocked: [...state.unlocked, id] } };
}
