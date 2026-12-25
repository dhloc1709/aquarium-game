import { EQUIP_KINDS } from './equipment';
import { MAX_TANKS } from './levels';
import { newMarket } from './market';
import { FREE_SPECIES, SPECIES } from './species';
import { SAVE_VERSION, type World } from './state';

export function exportSave(world: World): string {
  return JSON.stringify({ ...world, version: SAVE_VERSION }, null, 2);
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const MUTATIONS = ['bach-tang', 'vang-kim', 'den-huyen', 'lam-ngoc'];

/** Parse and validate a save file. Throws with a readable message on bad input. */
export function importSave(json: string): World {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('File không phải JSON hợp lệ.');
  }
  const d = migrate(data as Record<string, unknown>);

  if (
    !isNum(d.lastTick) ||
    !isNum(d.coins) ||
    !isNum(d.coinDust) ||
    !isNum(d.xp) ||
    !isNum(d.level) ||
    !Array.isArray(d.unlocked) ||
    !(d.unlocked as unknown[]).every((u) => typeof u === 'string' && u in SPECIES) ||
    !isNum(d.food) ||
    !isNum(d.rngSeed) ||
    !isNum(d.nextFishId) ||
    !Array.isArray(d.tanks) ||
    d.tanks.length < 1 ||
    d.tanks.length > MAX_TANKS ||
    !isNum(d.active) ||
    !d.tanks[d.active as number]
  ) {
    throw new Error('Save thiếu trường hoặc sai kiểu.');
  }
  for (const room of d.tanks as Record<string, unknown>[]) checkRoom(room);
  const m = d.market as Record<string, unknown> | undefined;
  if (
    !m ||
    !isNum(m.rep) ||
    !isNum(m.seed) ||
    !isNum(m.contractDay) ||
    !isNum(m.wageDust) ||
    !Array.isArray(m.stall) ||
    !Array.isArray(m.staff) ||
    !Array.isArray(m.shopToday) ||
    !Array.isArray(m.collectorToday)
  ) {
    throw new Error('Save thiếu dữ liệu buôn bán.');
  }
  for (const item of m.stall as Record<string, unknown>[]) {
    if (!isNum(item.price) || !isNum(item.from)) throw new Error('Save thiếu dữ liệu buôn bán.');
    checkFish(item.fish as Record<string, unknown>);
  }
  return d as unknown as World;
}

function checkRoom(room: Record<string, unknown>) {
  const t = room?.tank as Record<string, unknown> | undefined;
  if (
    !t ||
    !isNum(t.litres) ||
    !isNum(t.capacity) ||
    !isNum(t.cleanliness) ||
    !isNum(t.leftoverFood) ||
    !isNum(t.lastVacuumAt) ||
    !isNum(t.algae) ||
    !isNum(t.lastScrubAt) ||
    (t.medicatedUntil !== undefined && !isNum(t.medicatedUntil)) ||
    (t.equipment !== undefined &&
      !(Array.isArray(t.equipment) && t.equipment.every((e) => EQUIP_KINDS.includes(e)))) ||
    !Array.isArray(room.decor) ||
    !(room.decor as Record<string, unknown>[]).every(
      (x) => typeof x.id === 'string' && (x.kind === 'reu-java' || x.kind === 'reu-minifiss') && isNum(x.slot) && isNum(x.growth),
    ) ||
    !Array.isArray(room.fish)
  ) {
    throw new Error('Save thiếu trường hoặc sai kiểu.');
  }
  for (const f of room.fish as Record<string, unknown>[]) checkFish(f);
}

function checkFish(f: Record<string, unknown>) {
  if (
    !f ||
    typeof f.id !== 'string' ||
    typeof f.species !== 'string' ||
    !(f.species in SPECIES) ||
    !isNum(f.growth) ||
    !isNum(f.fullness) ||
    !isNum(f.health) ||
    !isNum(f.bornAt) ||
    (f.grade !== undefined && f.grade !== 0 && f.grade !== 1 && f.grade !== 2) ||
    (f.pearl !== undefined && !isNum(f.pearl)) ||
    (f.sick !== undefined && typeof f.sick !== 'boolean') ||
    (f.mutation !== undefined && !MUTATIONS.includes(f.mutation as string))
  ) {
    throw new Error('Dữ liệu cá không hợp lệ.');
  }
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
  if (d.version === 3) {
    // v4: several tanks, experience and levels (species bought earlier stay unlocked)
    const { tank, fish, decor, ...rest } = d;
    d = { ...rest, version: 4, xp: 0, level: 1, tanks: [{ tank, fish, decor }], active: 0 };
  }
  if (d.version === 4) {
    // v5: fish trade (buyers, reputation, stall, staff)
    d = { ...d, version: 5, market: newMarket(isNum(d.rngSeed) ? d.rngSeed : 1) };
  }
  return d;
}
