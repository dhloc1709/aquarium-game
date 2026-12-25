import { FREE_SPECIES, type SpeciesId } from './species';

export const SAVE_VERSION = 3;

export type Stage = 'fry' | 'juvenile' | 'adult';

export type DecorKind = 'reu-java' | 'reu-minifiss';

/** A clump of decorative moss placed in one of the tank's decor slots. */
export interface Decor {
  id: string;
  kind: DecorKind;
  slot: number;
  /** 0..1; 1 = full size, can be trimmed. */
  growth: number;
}

/** 0 = Thường, 1 = Thuần chủng, 2 = Xịn. */
export type Grade = 0 | 1 | 2;

/** Rare colour mutations: albino, golden, melanistic, sapphire. */
export type Mutation = 'bach-tang' | 'vang-kim' | 'den-huyen' | 'lam-ngoc';

export interface Fish {
  id: string;
  species: SpeciesId;
  /** 0..1 of the species' grow time. */
  growth: number;
  /** 0..100 */
  fullness: number;
  /** 0..100, cosmetic for now. */
  health: number;
  tailColour?: string;
  bornAt: number;
  /** Missing = 0 (shop fish and v1 saves). */
  grade?: Grade;
  /** Set on fish born in the tank. */
  parents?: [string, string];
  /** Mussels only: pearl progress 0..1 (1 = ready to harvest). */
  pearl?: number;
  /** Rare colour mutation, only from breeding. */
  mutation?: Mutation;
}

export interface Tank {
  litres: number;
  capacity: number;
  /** 0..100 */
  cleanliness: number;
  /** Uneaten food on the bottom, in servings. */
  leftoverFood: number;
  /** Sim timestamp (ms) of the last gravel vacuum. */
  lastVacuumAt: number;
  /** Nuisance algae on the glass and rocks, 0..100. */
  algae: number;
  lastScrubAt: number;
}

export interface GameState {
  version: number;
  /** Real-time ms the simulation has been advanced to. */
  lastTick: number;
  coins: number;
  /** Fraction of a coin earned from feeding, carried until it adds up to a whole coin. */
  coinDust: number;
  unlocked: SpeciesId[];
  /** Feedings left in the food box. */
  food: number;
  tank: Tank;
  fish: Fish[];
  /** Seed for the deterministic RNG (tail colours, ids). */
  rngSeed: number;
  nextFishId: number;
  decor: Decor[];
}

export function newGame(now: number, seed = Math.floor(Math.random() * 2 ** 31)): GameState {
  return {
    version: SAVE_VERSION,
    lastTick: now,
    coins: 200,
    coinDust: 0,
    unlocked: [...FREE_SPECIES],
    food: 30,
    tank: {
      litres: 40,
      capacity: 8,
      cleanliness: 100,
      leftoverFood: 0,
      lastVacuumAt: 0,
      algae: 0,
      lastScrubAt: 0,
    },
    fish: [],
    rngSeed: seed,
    nextFishId: 1,
    decor: [],
  };
}
