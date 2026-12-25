/**
 * Nuisance algae (grows on the glass and rocks, grazed by snails) and decorative moss
 * (bought, grows, can be trimmed for coins). Pure functions.
 */
import { hasEquip, LED_MOSS, UV_ALGAE } from './equipment';
import { stageOf, type ActionResult } from './sim';
import { SPECIES, type SpeciesId } from './species';
import type { DecorKind, GameState } from './state';

/** Algae always creeps in a little (light), much faster in dirty water. Per hour, 0..100 scale. */
export const ALGAE_BASE_PER_HOUR = 0.5;
export const ALGAE_DIRTY_PER_HOUR = 4;
export const ALGAE_CLEAN_THRESHOLD = 70;
/** Above this much algae, fish grow at ALGAE_GROWTH_FACTOR of their normal speed. */
export const ALGAE_SLOW_AT = 60;
export const ALGAE_GROWTH_FACTOR = 0.75;
/** Algae an adult grazer removes per hour (young ones eat half). */
export const GRAZE_PER_HOUR: Partial<Record<SpeciesId, number>> = {
  'oc-tao-vang': 1.5,
  'oc-nerite': 3,
  'oc-sung': 2,
  'tom-anh-dao': 0.3,
  'tom-ong': 0.3,
};
/** Fullness a snail gets per point of algae it eats. */
export const GRAZE_FULLNESS = 2;

export const SCRUB_ALGAE = 40;
export const SCRUB_COOLDOWN_MINUTES = 30;
export const WATER_CHANGE_ALGAE = 10;

export interface DecorType {
  name: string;
  price: number;
  /** Game minutes to grow from a fresh clump to full size. */
  growMinutes: number;
  /** Coins for trimming a fully grown clump. */
  trimCoins: number;
}
export const DECOR: Record<DecorKind, DecorType> = {
  'reu-java': { name: 'Rêu Java', price: 40, growMinutes: 4 * 60, trimCoins: 12 },
  'reu-minifiss': { name: 'Rêu Minifiss', price: 60, growMinutes: 6 * 60, trimCoins: 20 },
};
/** Where moss can be placed (index into the scene's slots). */
export const DECOR_SLOTS = 6;
/** Moss grows only in clean water, and each grown clump filters a little. */
export const MOSS_CLEAN_MIN = 70;
export const MOSS_FILTER_PER_HOUR = 0.1;
/** A trimmed clump is cut back to this size. */
export const TRIM_TO = 0.4;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** One time step for algae, grazers and moss. Called from `step()`. */
export function growAlgaeAndMoss(state: GameState, minutes: number): GameState {
  const h = minutes / 60;
  const clean = state.tank.cleanliness;
  const dirty = clean < ALGAE_CLEAN_THRESHOLD ? (ALGAE_CLEAN_THRESHOLD - clean) / ALGAE_CLEAN_THRESHOLD : 0;
  const uv = hasEquip(state.tank, 'uv') ? UV_ALGAE : 1;
  let algae = state.tank.algae + (ALGAE_BASE_PER_HOUR + ALGAE_DIRTY_PER_HOUR * dirty) * h * uv;

  // grazers share what there is
  let fish = state.fish;
  const grazers = fish.filter((f) => GRAZE_PER_HOUR[f.species]);
  if (grazers.length && algae > 0) {
    const want = grazers.map((f) => GRAZE_PER_HOUR[f.species]! * (stageOf(f) === 'adult' ? 1 : 0.5) * h);
    const total = want.reduce((a, b) => a + b, 0);
    const k = Math.min(1, algae / total);
    algae -= total * k;
    const ate = new Map(grazers.map((f, i) => [f.id, want[i] * k]));
    fish = fish.map((f) =>
      ate.has(f.id) && SPECIES[f.species].kind === 'snail'
        ? { ...f, fullness: Math.min(100, f.fullness + ate.get(f.id)! * GRAZE_FULLNESS) }
        : f,
    );
  }

  const light = hasEquip(state.tank, 'led') ? LED_MOSS : 1;
  const decor = state.decor.map((d) =>
    clean >= MOSS_CLEAN_MIN ? { ...d, growth: Math.min(1, d.growth + (minutes * light) / DECOR[d.kind].growMinutes) } : d,
  );
  const filter = MOSS_FILTER_PER_HOUR * decor.filter((d) => d.growth >= 1).length * h;
  return {
    ...state,
    fish,
    decor,
    tank: { ...state.tank, algae: clamp(algae, 0, 100), cleanliness: clamp(state.tank.cleanliness + filter, 0, 100) },
  };
}

export const scrubReadyAt = (s: GameState) => s.tank.lastScrubAt + SCRUB_COOLDOWN_MINUTES * 60_000;

export function scrubGlass(state: GameState): ActionResult {
  if (state.lastTick < scrubReadyAt(state)) return { ok: false, error: 'Vừa chà kính xong, đợi một lát.', state };
  if (state.tank.algae < 1) return { ok: false, error: 'Kính đang sạch.', state };
  return {
    ok: true,
    state: { ...state, tank: { ...state.tank, algae: Math.max(0, state.tank.algae - SCRUB_ALGAE), lastScrubAt: state.lastTick } },
  };
}

export function buyDecor(state: GameState, kind: DecorKind): ActionResult {
  const t = DECOR[kind];
  if (state.coins < t.price) return { ok: false, error: 'Không đủ xu.', state };
  const used = new Set(state.decor.map((d) => d.slot));
  let slot = 0;
  while (used.has(slot)) slot++;
  if (slot >= DECOR_SLOTS) return { ok: false, error: `Đã đủ ${DECOR_SLOTS} khóm rêu.`, state };
  return {
    ok: true,
    state: {
      ...state,
      coins: state.coins - t.price,
      nextFishId: state.nextFishId + 1,
      decor: [...state.decor, { id: `d${state.nextFishId}`, kind, slot, growth: 0.15 }],
    },
  };
}

export function trimMoss(state: GameState, id: string): ActionResult & { coins?: number } {
  const d = state.decor.find((x) => x.id === id);
  if (!d) return { ok: false, error: 'Không tìm thấy khóm rêu.', state };
  if (d.growth < 1) return { ok: false, error: `Rêu chưa đủ dày để tỉa (${Math.floor(d.growth * 100)}%).`, state };
  const coins = DECOR[d.kind].trimCoins;
  return {
    ok: true,
    coins,
    state: {
      ...state,
      coins: state.coins + coins,
      decor: state.decor.map((x) => (x.id === id ? { ...x, growth: TRIM_TO } : x)),
    },
  };
}

export function removeDecor(state: GameState, id: string): GameState {
  return { ...state, decor: state.decor.filter((d) => d.id !== id) };
}
