import { breed, sellPrice } from './breeding';
import { growPearls, MUSSEL_FILTER_PER_HOUR } from './pearls';
import { ALGAE_GROWTH_FACTOR, ALGAE_SLOW_AT, growAlgaeAndMoss, WATER_CHANGE_ALGAE } from './algae';
import { spreadDisease } from './disease';
import { AIR_HEALTH, AUTO_FEED_BELOW, FILTER_DIRT, hasEquip, HEATER_GROWTH } from './equipment';
import { RULES } from './rules';
import { SPECIES, TAIL_COLOURS, type SpeciesId } from './species';
import type { Fish, GameState, Stage } from './state';

const MINUTE = 60_000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ---------- derived values ----------

/** Fry for the first third of the grow time, juvenile for the second, adult from 2/3 on (full size at 1). */
export function stageOf(fish: Fish): Stage {
  if (fish.growth < 1 / 3) return 'fry';
  if (fish.growth < 2 / 3) return 'juvenile';
  return 'adult';
}

export function sizeCm(fish: Fish): number {
  const adult = SPECIES[fish.species].sizeCm;
  return adult * (RULES.frySizeFraction + (1 - RULES.frySizeFraction) * fish.growth);
}

export function capacityUsed(state: GameState): number {
  return state.fish.reduce((sum, f) => sum + SPECIES[f.species].capacity, 0);
}

/** 1 = full speed, 0 = stopped. Sick fish don't grow. */
export function growthFactor(fish: Fish, cleanliness: number, algae = 0, heater = false): number {
  if (fish.sick || fish.fullness <= RULES.growFullnessMin) return 0;
  const algaeFactor = (algae > ALGAE_SLOW_AT ? ALGAE_GROWTH_FACTOR : 1) * (heater ? HEATER_GROWTH : 1);
  if (cleanliness < RULES.growCleanMin) return RULES.dirtyGrowthFactor * algaeFactor;
  return algaeFactor;
}

export function vacuumReadyAt(state: GameState): number {
  return state.tank.lastVacuumAt + RULES.vacuumCooldownMinutes * MINUTE;
}

// ---------- time ----------

/** Advance the simulation by `minutes` of game time (may be fractional). Pure. */
export function step(state: GameState, minutes: number): GameState {
  const h = minutes / 60;
  const tank = state.tank;

  const heater = hasEquip(tank, 'suoi');
  const air = hasEquip(tank, 'suc-khi');
  const counts = new Map<SpeciesId, number>();
  for (const f of state.fish) counts.set(f.species, (counts.get(f.species) ?? 0) + 1);

  // Fish react to the conditions at the start of the step.
  const fish = state.fish.map((f): Fish => {
    const sp = SPECIES[f.species];
    const gf = growthFactor(f, tank.cleanliness, tank.algae, heater);
    const growth = Math.min(1, f.growth + (gf * minutes) / sp.growMinutes);

    const good = !f.sick && f.fullness > RULES.growFullnessMin && tank.cleanliness >= RULES.growCleanMin;
    let dHealth: number;
    if (good) {
      const school = sp.schooling && (counts.get(f.species) ?? 0) >= RULES.schoolingMinGroup;
      dHealth = RULES.healthRisePerHour * (school ? RULES.schoolingBonus : 1) * (air ? AIR_HEALTH : 1) * h;
    } else {
      dHealth = -RULES.healthDropPerHour * h;
    }

    return {
      ...f,
      growth,
      // mussels filter-feed and never get hungry
      fullness: sp.kind === 'mussel' ? 100 : clamp(f.fullness - RULES.fullnessDropPerHour * h, 0, 100),
      // Fish never die: health floors at 10.
      health: clamp(f.health + dHealth, 10, 100),
    };
  });

  const dirt =
    (RULES.cleanDropBasePerHour +
      RULES.cleanDropPerCapacityPerHour * capacityUsed(state) +
      RULES.cleanDropPerLeftoverPerHour * tank.leftoverFood -
      MUSSEL_FILTER_PER_HOUR * state.fish.filter((f) => SPECIES[f.species].kind === 'mussel' && stageOf(f) === 'adult').length) *
    h *
    (hasEquip(tank, 'loc') ? FILTER_DIRT : 1);

  const next: GameState = {
    ...state,
    fish,
    tank: {
      ...tank,
      cleanliness: clamp(tank.cleanliness - dirt, 0, 100),
      leftoverFood: Math.max(0, tank.leftoverFood - RULES.leftoverDecayPerHour * h),
    },
    lastTick: state.lastTick + minutes * MINUTE,
  };
  return autoFeed(spreadDisease(growAlgaeAndMoss(growPearls(breed(next, minutes), minutes), minutes), minutes));
}

/** The auto feeder serves one feeding from the box when the fish are getting hungry. */
function autoFeed(state: GameState): GameState {
  if (!hasEquip(state.tank, 'cho-an') || state.food <= 0) return state;
  const eaters = state.fish.filter((f) => SPECIES[f.species].kind !== 'mussel');
  if (!eaters.length) return state;
  const avg = eaters.reduce((s, f) => s + f.fullness, 0) / eaters.length;
  if (avg >= AUTO_FEED_BELOW) return state;
  const r = feed(state);
  return r.state;
}

/**
 * Bring the simulation up to real time `now`: whole 1-minute steps, then the
 * sub-minute remainder as one fractional step. Offline time beyond 72 h is skipped.
 */
export function advanceTo(state: GameState, now: number): GameState {
  let elapsed = now - state.lastTick;
  if (elapsed <= 0) return state;

  const maxMs = RULES.maxCatchUpHours * 60 * MINUTE;
  let s = state;
  if (elapsed > maxMs) {
    // Drop the excess so the simulated window ends exactly at `now`.
    s = { ...s, lastTick: now - maxMs };
    elapsed = maxMs;
  }

  const stepMs = RULES.catchUpStepMinutes * MINUTE;
  const whole = Math.floor(elapsed / stepMs);
  for (let i = 0; i < whole; i++) s = step(s, RULES.catchUpStepMinutes);

  const rest = now - s.lastTick;
  if (rest > 0) s = step(s, rest / MINUTE);
  return { ...s, lastTick: now };
}

// ---------- actions ----------

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string; state: GameState };

const fail = (state: GameState, error: string): ActionResult => ({ ok: false, error, state });
const ok = (state: GameState): ActionResult => ({ ok: true, state });

/** mulberry32: returns [value in 0..1, next seed]. */
export function rand(seed: number): [number, number] {
  let t = (seed + 0x6d2b79f5) | 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function feed(state: GameState): ActionResult {
  if (state.food <= 0) return fail(state, 'Hết thức ăn — mua thêm ở cửa hàng.');
  let eaten = 0;
  const fish = state.fish.map((f) => {
    const gain = Math.min(RULES.feedAmount, 100 - f.fullness);
    eaten += gain;
    return { ...f, fullness: f.fullness + gain };
  });
  // One serving feeds the whole tank; whatever wasn't eaten sinks.
  const offered = RULES.feedAmount * Math.max(1, state.fish.length);
  const wasted = 1 - eaten / offered;
  return ok({
    ...state,
    food: state.food - 1,
    fish,
    tank: { ...state.tank, leftoverFood: state.tank.leftoverFood + wasted },
  });
}

export function waterChange(state: GameState): ActionResult {
  if (state.coins < RULES.waterChangeCost) return fail(state, 'Không đủ xu.');
  const t = state.tank;
  return ok({
    ...state,
    coins: state.coins - RULES.waterChangeCost,
    tank: {
      ...t,
      cleanliness: Math.min(100, t.cleanliness + RULES.waterChangeClean),
      leftoverFood: t.leftoverFood * (1 - RULES.waterChangeLeftoverRemoved),
      algae: Math.max(0, t.algae - WATER_CHANGE_ALGAE),
    },
  });
}

export function vacuum(state: GameState): ActionResult {
  if (state.lastTick < vacuumReadyAt(state)) return fail(state, 'Vừa hút sỏi xong, đợi một lát.');
  const t = state.tank;
  return ok({
    ...state,
    tank: {
      ...t,
      cleanliness: Math.min(100, t.cleanliness + RULES.vacuumClean),
      leftoverFood: 0,
      lastVacuumAt: state.lastTick,
    },
  });
}

export function buyFish(state: GameState, speciesId: SpeciesId): ActionResult {
  const sp = SPECIES[speciesId];
  if (!state.unlocked.includes(speciesId)) return fail(state, 'Loài này chưa mở khóa.');
  if (state.coins < sp.seedPrice) return fail(state, 'Không đủ xu.');
  if (capacityUsed(state) + sp.capacity > state.tank.capacity) return fail(state, 'Bể đã đầy.');

  let seed = state.rngSeed;
  let tailColour: string | undefined;
  if (sp.randomTail) {
    const [r, next] = rand(seed);
    seed = next;
    tailColour = TAIL_COLOURS[Math.floor(r * TAIL_COLOURS.length)];
  }
  const fish: Fish = {
    id: `f${state.nextFishId}`,
    species: speciesId,
    growth: 0,
    fullness: 50,
    health: 80,
    tailColour,
    bornAt: state.lastTick,
  };
  return ok({
    ...state,
    coins: state.coins - sp.seedPrice,
    fish: [...state.fish, fish],
    rngSeed: seed,
    nextFishId: state.nextFishId + 1,
  });
}

export function sellFish(state: GameState, fishId: string): ActionResult {
  const f = state.fish.find((x) => x.id === fishId);
  if (!f) return fail(state, 'Không tìm thấy cá.');
  return ok({
    ...state,
    coins: state.coins + sellPrice(f),
    fish: state.fish.filter((x) => x.id !== fishId),
  });
}

export function buyFood(state: GameState): ActionResult {
  if (state.coins < RULES.foodBoxPrice) return fail(state, 'Không đủ xu.');
  return ok({ ...state, coins: state.coins - RULES.foodBoxPrice, food: state.food + RULES.foodBoxFeedings });
}
