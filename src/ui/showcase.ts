import { SPECIES, TAIL_COLOURS, type SpeciesId } from '../sim/species';
import { newGame, type GameState, type Grade, type Mutation } from '../sim/state';

/**
 * A throwaway tank for looking at species, filled by the player one fish at a time.
 * It ignores capacity and unlocks and is never saved; the real game keeps running underneath.
 */
export function emptyShowcase(now: number): GameState {
  const base = newGame(now, 1);
  return { ...base, food: Infinity, tank: { ...base.tank, capacity: Infinity } };
}

/** Drop one adult of `species` into the showcase tank. */
export function addShowcaseFish(state: GameState, species: SpeciesId, grade: Grade, mutation: Mutation | null, now: number): GameState {
  const sp = SPECIES[species];
  const n = state.nextFishId;
  return {
    ...state,
    lastTick: now,
    nextFishId: n + 1,
    fish: [
      ...state.fish,
      {
        id: `xem-${n}`,
        species,
        growth: 1,
        fullness: 55,
        health: 100,
        tailColour: sp.randomTail ? TAIL_COLOURS[n % TAIL_COLOURS.length] : undefined,
        // just born -> the scene drops it in from the surface
        bornAt: now,
        grade,
        // show mussels with a ready pearl
        ...(sp.kind === 'mussel' ? { pearl: 1 } : {}),
        ...(mutation ? { mutation } : {}),
      },
    ],
  };
}

export const SHOWCASE_MAX = 12;
