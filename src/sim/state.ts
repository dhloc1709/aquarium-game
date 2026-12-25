import { FREE_SPECIES, type SpeciesId } from './species';

export const SAVE_VERSION = 4;

/** Equipment that can be installed in a tank (unlocked by level, bought per tank). */
export type EquipKind = 'loc' | 'suc-khi' | 'cho-an' | 'uv' | 'suoi' | 'led';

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
  /** Sick fish don't grow or breed and sell for half until the tank is treated. Fish never die. */
  sick?: boolean;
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
  /** Installed equipment; missing = none. */
  equipment?: EquipKind[];
  /** Sim timestamp until which medicine keeps new disease out. */
  medicatedUntil?: number;
}

/** Everything shared by all tanks: time, wallet, unlocks, RNG. */
export interface Wallet {
  version: number;
  /** Real-time ms the simulation has been advanced to. */
  lastTick: number;
  coins: number;
  /** Fraction of a coin earned from feeding, carried until it adds up to a whole coin. */
  coinDust: number;
  unlocked: SpeciesId[];
  /** Feedings left in the food box. */
  food: number;
  /** Seed for the deterministic RNG (tail colours, ids). */
  rngSeed: number;
  nextFishId: number;
}

/** One tank's contents. */
export interface TankRoom {
  tank: Tank;
  fish: Fish[];
  decor: Decor[];
}

/**
 * One tank plus the shared wallet: what the simulation functions and the scene work on.
 * The save itself is a `World` holding several tanks.
 */
export interface GameState extends Wallet, TankRoom {}

/** The saved game: shared wallet, experience and up to 8 tanks. */
export interface World extends Wallet {
  xp: number;
  /** Last level whose rewards were handed out. */
  level: number;
  tanks: TankRoom[];
  /** Index of the tank on screen. */
  active: number;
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
