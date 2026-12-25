import { FREE_SPECIES, SPECIES } from './species';
import { SAVE_VERSION, type GameState } from './state';

export function exportSave(state: GameState): string {
  return JSON.stringify({ ...state, version: SAVE_VERSION }, null, 2);
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Parse and validate a save file. Throws with a readable message on bad input. */
export function importSave(json: string): GameState {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('File không phải JSON hợp lệ.');
  }
  const d = migrate(data as Record<string, unknown>);

  const t = d.tank as Record<string, unknown> | undefined;
  if (
    !isNum(d.lastTick) ||
    !isNum(d.coins) ||
    !isNum(d.coinDust) ||
    !Array.isArray(d.unlocked) ||
    !(d.unlocked as unknown[]).every((u) => typeof u === 'string' && u in SPECIES) ||
    !isNum(d.food) ||
    !isNum(d.rngSeed) ||
    !isNum(d.nextFishId) ||
    !t ||
    !isNum(t.litres) ||
    !isNum(t.capacity) ||
    !isNum(t.cleanliness) ||
    !isNum(t.leftoverFood) ||
    !isNum(t.lastVacuumAt) ||
    !isNum(t.algae) ||
    !isNum(t.lastScrubAt) ||
    !Array.isArray(d.decor) ||
    !(d.decor as Record<string, unknown>[]).every(
      (x) => typeof x.id === 'string' && (x.kind === 'reu-java' || x.kind === 'reu-minifiss') && isNum(x.slot) && isNum(x.growth),
    ) ||
    !Array.isArray(d.fish)
  ) {
    throw new Error('Save thiếu trường hoặc sai kiểu.');
  }
  for (const f of d.fish as Record<string, unknown>[]) {
    if (
      typeof f.id !== 'string' ||
      typeof f.species !== 'string' ||
      !(f.species in SPECIES) ||
      !isNum(f.growth) ||
      !isNum(f.fullness) ||
      !isNum(f.health) ||
      !isNum(f.bornAt) ||
      (f.grade !== undefined && f.grade !== 0 && f.grade !== 1 && f.grade !== 2) ||
      (f.pearl !== undefined && !isNum(f.pearl)) ||
      (f.mutation !== undefined && !['bach-tang', 'vang-kim', 'den-huyen', 'lam-ngoc'].includes(f.mutation as string))
    ) {
      throw new Error('Dữ liệu cá không hợp lệ.');
    }
  }
  return d as unknown as GameState;
}

/** Upgrade older save versions step by step. */
function migrate(d: Record<string, unknown>): Record<string, unknown> {
  if (!d || typeof d !== 'object') throw new Error('Save rỗng.');
  if (!isNum(d.version)) throw new Error('Save thiếu trường version.');
  if (d.version > SAVE_VERSION) throw new Error(`Save version ${d.version} mới hơn game (v${SAVE_VERSION}).`);
  if (d.version === 1) {
    // v2: levels replaced by paid unlocks; feeding earns fractional coins.
    const owned = Array.isArray(d.fish) ? (d.fish as { species?: string }[]).map((f) => f.species) : [];
    const { level: _level, ...rest } = d;
    void _level;
    d = {
      ...rest,
      version: 2,
      coinDust: 0,
      unlocked: [...new Set([...FREE_SPECIES, ...owned.filter((s): s is string => typeof s === 'string' && s in SPECIES)])],
    };
  }
  if (d.version === 2) {
    // v3: algae on the glass and decorative moss
    const tank = (d.tank ?? {}) as Record<string, unknown>;
    d = { ...d, version: 3, decor: [], tank: { ...tank, algae: 0, lastScrubAt: 0 } };
  }
  return d;
}
