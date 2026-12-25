/**
 * Experience and the 60 levels. Every level from 2 on unlocks something: a species, another
 * tank, a bigger tank size or a piece of equipment. Pure data + helpers.
 */
import { FREE_SPECIES, SPECIES, type SpeciesId } from './species';
import type { BuyerKind, EquipKind, StaffKind } from './state';

export const MAX_LEVEL = 60;
export const MAX_TANKS = 8;

/** XP needed to go from level n to n+1. Early levels come fast, level 60 takes a long while. */
export const xpToNext = (n: number) => Math.round(30 * n ** 1.6);

/** Total XP needed to reach level n. */
export function xpForLevel(n: number): number {
  let sum = 0;
  for (let i = 1; i < n; i++) sum += xpToNext(i);
  return sum;
}

export function levelOf(xp: number): number {
  let lvl = 1;
  let need = 0;
  while (lvl < MAX_LEVEL && xp >= need + xpToNext(lvl)) need += xpToNext(lvl++);
  return lvl;
}

/** Coins handed out on reaching a level. */
export const levelCoins = (n: number) => 50 + 25 * n;

/** XP for care work (on top of 1 XP per coin earned and XP for each fry born). */
export const XP_CARE = 3;
export const XP_PER_BIRTH = 5;

/** Tank sizes in litres; a tank holds one capacity point per 5 litres. */
export const TANK_SIZES = [40, 60, 100, 150, 200, 300, 400, 500] as const;
export const capacityFor = (litres: number) => Math.round(litres / 5);
/** Price of a new (empty, 40 L) tank by how many tanks you already own. */
export const NEW_TANK_PRICE = [0, 300, 800, 1600, 3000, 5000, 8000, 12000];
/** Price to upgrade a tank to this size. */
export const SIZE_PRICE: Record<number, number> = { 60: 150, 100: 400, 150: 900, 200: 1600, 300: 3000, 400: 5000, 500: 8000 };

export type Reward =
  | { kind: 'species'; id: SpeciesId }
  | { kind: 'tanks'; count: number }
  | { kind: 'size'; litres: number }
  | { kind: 'equip'; id: EquipKind }
  | { kind: 'buyer'; id: BuyerKind }
  | { kind: 'staff'; id: StaffKind };

/** Level at which you may own 2, 3, ... 8 tanks. */
const TANK_LEVELS = [5, 10, 17, 25, 33, 42, 52];
/** Level at which each bigger size (60 L ... 500 L) becomes available. */
const SIZE_LEVELS = [3, 8, 14, 20, 28, 38, 48];
const EQUIP_LEVELS: [number, EquipKind][] = [
  [4, 'loc'],
  [7, 'suc-khi'],
  [11, 'cho-an'],
  [16, 'uv'],
  [23, 'suoi'],
  [30, 'led'],
];
const BUYER_LEVELS: [number, BuyerKind][] = [
  [6, 'tiem'],
  [15, 'quay'],
  [24, 'suu-tam'],
  [35, 'xuat-khau'],
];
const STAFF_LEVELS: [number, StaffKind][] = [
  [9, 'cham-be'],
  [19, 'ban-hang'],
  [27, 'thu-y'],
];
/** Kept for features still to come: the breeding lab and its genes. */
export const RESERVED = [12, 22, 32, 40, 45];

function buildTable(): Reward[][] {
  const table: Reward[][] = Array.from({ length: MAX_LEVEL + 1 }, () => []);
  TANK_LEVELS.forEach((l, i) => table[l].push({ kind: 'tanks', count: i + 2 }));
  SIZE_LEVELS.forEach((l, i) => table[l].push({ kind: 'size', litres: TANK_SIZES[i + 1] }));
  for (const [l, id] of EQUIP_LEVELS) table[l].push({ kind: 'equip', id });
  for (const [l, id] of BUYER_LEVELS) table[l].push({ kind: 'buyer', id });
  for (const [l, id] of STAFF_LEVELS) table[l].push({ kind: 'staff', id });

  // species in order of their old unlock price, spread over the remaining levels up to 60
  const locked = (Object.keys(SPECIES) as SpeciesId[])
    .filter((id) => !FREE_SPECIES.includes(id))
    .sort((a, b) => SPECIES[a].unlockCost - SPECIES[b].unlockCost);
  const open: number[] = [];
  for (let l = 2; l <= MAX_LEVEL; l++) if (!table[l].length && !RESERVED.includes(l)) open.push(l);
  locked.forEach((id, i) => {
    const l = open[Math.round((i * (open.length - 1)) / Math.max(1, locked.length - 1))];
    table[l].push({ kind: 'species', id });
  });
  return table;
}

/** `LEVEL_REWARDS[n]` = what reaching level n unlocks. */
export const LEVEL_REWARDS: Reward[][] = buildTable();

export const speciesLevel = (id: SpeciesId): number =>
  LEVEL_REWARDS.findIndex((rs) => rs.some((r) => r.kind === 'species' && r.id === id));

export function maxTanksAt(level: number): number {
  return 1 + TANK_LEVELS.filter((l) => l <= level).length;
}

export function maxLitresAt(level: number): number {
  return TANK_SIZES[SIZE_LEVELS.filter((l) => l <= level).length];
}

export const equipLevel = (id: EquipKind) => EQUIP_LEVELS.find(([, e]) => e === id)![0];
export const buyerLevel = (id: BuyerKind) => (id === 'cho' ? 1 : BUYER_LEVELS.find(([, b]) => b === id)![0]);
export const staffLevel = (id: StaffKind) => STAFF_LEVELS.find(([, s]) => s === id)![0];
