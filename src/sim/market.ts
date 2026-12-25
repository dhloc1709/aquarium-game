/**
 * Fish trade: five buyers, prices that change every day, reputation and staff.
 * Works on the whole `World`; randomness comes from `rngSeed` or a fixed hash of the
 * day, so offline catch-up stays deterministic.
 */
import { scrubGlass, scrubReadyAt } from './algae';
import { gradeOf, sellPrice } from './breeding';
import { MEDICINE_PRICE, treatTank } from './disease';
import { buyerLevel, staffLevel } from './levels';
import { RULES } from './rules';
import { capacityUsed, rand, stageOf, vacuum, vacuumReadyAt, waterChange } from './sim';
import { SPECIES, type SpeciesId } from './species';
import type { BuyerKind, Contract, Fish, Market, StaffKind, World } from './state';
import { applyLevelUps, merge, view } from './world';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function newMarket(seed: number): Market {
  return { rep: 0, seed, stall: [], contractDay: -1, shopToday: [-1, 0], collectorToday: [-1, 0], staff: [], wageDust: 0 };
}

/** Day number in Vietnam time (a new day starts at local midnight). */
export const dayOf = (t: number) => Math.floor((t + 7 * HOUR) / DAY);

/** Deterministic 0..1 from a few integers. */
function hash(...xs: number[]): number {
  let h = 0x9e3779b9;
  for (const x of xs) {
    h = Math.imul(h ^ (x | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}

const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

/** Today's price swing for a species: 0.75 .. 1.35 of its normal price. */
export function priceFactor(m: Market, species: SpeciesId, day: number): number {
  return 0.75 + 0.6 * hash(m.seed, day, SPECIES_IDS.indexOf(species));
}

/** Reputation adds up to +20% at the pet shop, the collector, the stall and on contracts. */
export const repBonus = (rep: number) => 1 + rep / 500;

export interface BuyerType {
  name: string;
  desc: string;
}
export const BUYERS: Record<BuyerKind, BuyerType> = {
  cho: { name: 'Chợ cá', desc: 'Mua mọi con, trả theo giá chợ hôm nay.' },
  tiem: { name: 'Tiệm cá cảnh', desc: 'Chỉ mua cá trưởng thành khỏe, trả thêm 25%, vài con mỗi ngày.' },
  quay: { name: 'Quầy của bạn', desc: 'Tự đặt giá. Giá càng cao càng lâu có khách, bán cả lúc tắt máy.' },
  'suu-tam': { name: 'Nhà sưu tầm', desc: 'Chỉ mua cá Xịn hoặc đột biến, trả gấp đôi, 2 con mỗi ngày.' },
  'xuat-khau': { name: 'Hợp đồng xuất khẩu', desc: 'Giao đủ số cá trước hạn để nhận một khoản lớn.' },
};
export const BUYER_KINDS = Object.keys(BUYERS) as BuyerKind[];

export const SHOP_PER_DAY = 5;
export const SHOP_PER_DAY_STAFF = 8;
export const COLLECTOR_PER_DAY = 2;
export const SHOP_BONUS = 1.25;
export const COLLECTOR_BONUS = 2;
/** What a stall customer thinks a fish is worth, relative to the market price. */
export const STALL_FAIR = 1.3;
/** Chance per hour of selling a stall fish at exactly its fair price. */
export const STALL_RATE = 0.25;
export const STALL_SLOTS = 6;
export const CONTRACT_HOURS = 48;
export const CONTRACT_BONUS = 1.8;

export const REP_SHOP = 1;
export const REP_COLLECTOR = 3;
export const REP_STALL = 0.5;
export const REP_CONTRACT = 8;
export const REP_CONTRACT_FAIL = 10;

export interface StaffType {
  name: string;
  desc: string;
  /** Wage in coins per day. */
  wage: number;
}
export const STAFF: Record<StaffKind, StaffType> = {
  'cham-be': { name: 'Nhân viên chăm bể', desc: 'Hút sỏi, chà kính, thay nước cho mọi bể khi cần.', wage: 40 },
  'ban-hang': { name: 'Nhân viên bán hàng', desc: 'Quầy có khách nhanh gấp đôi, tiệm cá nhận thêm 3 con/ngày.', wage: 60 },
  'thu-y': { name: 'Bác sĩ thú y', desc: 'Thấy cá bệnh là chữa ngay (vẫn tốn tiền thuốc).', wage: 80 },
};
export const STAFF_KINDS = Object.keys(STAFF) as StaffKind[];

export const buyerOpen = (w: World, b: BuyerKind) => w.level >= buyerLevel(b);
const grownHealthy = (f: Fish) => stageOf(f) === 'adult' && !f.sick;
const eatsFood = (id: SpeciesId) => {
  const k = SPECIES[id].kind;
  return k !== 'snail' && k !== 'mussel';
};

/** Market price of a fish today. */
export function marketPrice(w: World, f: Fish): number {
  return Math.round(sellPrice(f) * priceFactor(w.market, f.species, dayOf(w.lastTick)));
}

export type Offer = { price: number } | { why: string };

/** What a buyer pays for this fish today, or why it won't buy. */
export function offer(w: World, f: Fish, b: BuyerKind): Offer {
  if (!buyerOpen(w, b)) return { why: `Mở ở cấp ${buyerLevel(b)}` };
  const day = dayOf(w.lastTick);
  const m = w.market;
  const rb = repBonus(m.rep);
  switch (b) {
    case 'cho':
      return { price: marketPrice(w, f) };
    case 'tiem': {
      if (!grownHealthy(f)) return { why: 'Chỉ mua cá lớn, khỏe' };
      const cap = m.staff.includes('ban-hang') ? SHOP_PER_DAY_STAFF : SHOP_PER_DAY;
      if (m.shopToday[0] === day && m.shopToday[1] >= cap) return { why: 'Hôm nay đủ hàng rồi' };
      return { price: Math.round(marketPrice(w, f) * SHOP_BONUS * rb) };
    }
    case 'suu-tam': {
      if (!grownHealthy(f) || (gradeOf(f) < 2 && !f.mutation)) return { why: 'Chỉ mua cá Xịn / đột biến' };
      if (m.collectorToday[0] === day && m.collectorToday[1] >= COLLECTOR_PER_DAY) return { why: 'Hôm nay đã mua đủ' };
      return { price: Math.round(marketPrice(w, f) * COLLECTOR_BONUS * rb) };
    }
    default:
      return { why: 'Không bán trực tiếp' };
  }
}

export type WorldResult = { ok: true; world: World; coins?: number } | { ok: false; error: string; world: World };

/** Earned coins also count as experience. */
function earn(w: World, coins: number, rep = 0): World {
  return applyLevelUps({
    ...w,
    coins: w.coins + coins,
    xp: w.xp + coins,
    market: { ...w.market, rep: Math.min(100, w.market.rep + rep) },
  });
}

function takeFish(w: World, fishId: string, tank = w.active): [World, Fish | undefined] {
  const room = w.tanks[tank];
  const f = room.fish.find((x) => x.id === fishId);
  if (!f) return [w, undefined];
  const tanks = w.tanks.slice();
  tanks[tank] = { ...room, fish: room.fish.filter((x) => x.id !== fishId) };
  return [{ ...w, tanks }, f];
}

const bump = (today: [number, number], day: number): [number, number] => [day, today[0] === day ? today[1] + 1 : 1];

/** Sell a fish from the tank on screen to the market, the pet shop or the collector. */
export function sellTo(w: World, fishId: string, b: BuyerKind): WorldResult {
  const [w1, f] = takeFish(w, fishId);
  if (!f) return { ok: false, error: 'Không tìm thấy cá.', world: w };
  const o = offer(w, f, b);
  if ('why' in o) return { ok: false, error: o.why, world: w };
  const day = dayOf(w.lastTick);
  let market = w1.market;
  let rep = 0;
  if (b === 'tiem') {
    market = { ...market, shopToday: bump(market.shopToday, day) };
    rep = REP_SHOP;
  } else if (b === 'suu-tam') {
    market = { ...market, collectorToday: bump(market.collectorToday, day) };
    rep = REP_COLLECTOR;
  }
  return { ok: true, coins: o.price, world: earn({ ...w1, market }, o.price, rep) };
}

// ---------- stall ----------

/** The price a stall customer considers fair for this fish. */
export const stallFair = (w: World, f: Fish) => Math.round(marketPrice(w, f) * STALL_FAIR * repBonus(w.market.rep));

/** Chance per hour that a stall fish sells at `price`. */
export function stallChancePerHour(w: World, f: Fish, price: number): number {
  const ratio = stallFair(w, f) / Math.max(1, price);
  const staff = w.market.staff.includes('ban-hang') ? 2 : 1;
  return Math.min(4, STALL_RATE * ratio ** 3 * staff * (0.5 + w.market.rep / 100));
}

export function listOnStall(w: World, fishId: string, price: number): WorldResult {
  if (!buyerOpen(w, 'quay')) return { ok: false, error: `Quầy mở ở cấp ${buyerLevel('quay')}.`, world: w };
  if (w.market.stall.length >= STALL_SLOTS) return { ok: false, error: `Quầy chỉ bày được ${STALL_SLOTS} con.`, world: w };
  if (!(price >= 1)) return { ok: false, error: 'Giá không hợp lệ.', world: w };
  const [w1, f] = takeFish(w, fishId);
  if (!f) return { ok: false, error: 'Không tìm thấy cá.', world: w };
  return {
    ok: true,
    world: { ...w1, market: { ...w1.market, stall: [...w1.market.stall, { fish: f, price: Math.round(price), from: w.active }] } },
  };
}

/** Take a fish off the stall, back into the tank it came from (or any tank with room). */
export function unlist(w: World, index: number): WorldResult {
  const item = w.market.stall[index];
  if (!item) return { ok: false, error: 'Không tìm thấy.', world: w };
  const order = [item.from, w.active, ...w.tanks.map((_, i) => i)];
  const to = order.find((i) => {
    if (!w.tanks[i]) return false;
    const s = view(w, i);
    return capacityUsed(s) + SPECIES[item.fish.species].capacity <= s.tank.capacity;
  });
  if (to === undefined) return { ok: false, error: 'Các bể đều đầy.', world: w };
  const tanks = w.tanks.slice();
  tanks[to] = { ...tanks[to], fish: [...tanks[to].fish, item.fish] };
  return { ok: true, world: { ...w, tanks, market: { ...w.market, stall: w.market.stall.filter((_, i) => i !== index) } } };
}

// ---------- export contracts ----------

export function makeContract(w: World, day: number): Contract {
  const pool = w.unlocked.filter(eatsFood);
  const id = pool[Math.floor(hash(w.market.seed, day, 7) * pool.length)];
  const count = 3 + Math.floor(hash(w.market.seed, day, 11) * 6);
  const reward = Math.round(count * SPECIES[id].basePrice * CONTRACT_BONUS * repBonus(w.market.rep));
  return { species: id, count, delivered: 0, reward, due: w.lastTick + CONTRACT_HOURS * HOUR };
}

/** Hand over matching grown, healthy fish from the tank on screen. */
export function deliver(w: World): WorldResult & { sent?: number; done?: boolean } {
  const c = w.market.contract;
  if (!c) return { ok: false, error: 'Chưa có hợp đồng.', world: w };
  const need = c.count - c.delivered;
  const picks = w.tanks[w.active].fish.filter((f) => f.species === c.species && grownHealthy(f)).slice(0, need);
  if (!picks.length) return { ok: false, error: `Bể này không có ${SPECIES[c.species].name} trưởng thành, khỏe.`, world: w };
  const gone = new Set(picks.map((f) => f.id));
  const tanks = w.tanks.slice();
  tanks[w.active] = { ...tanks[w.active], fish: tanks[w.active].fish.filter((f) => !gone.has(f.id)) };
  const delivered = c.delivered + picks.length;
  const w1 = { ...w, tanks };
  if (delivered < c.count) {
    return { ok: true, sent: picks.length, world: { ...w1, market: { ...w1.market, contract: { ...c, delivered } } } };
  }
  return {
    ok: true,
    sent: picks.length,
    done: true,
    coins: c.reward,
    world: earn({ ...w1, market: { ...w1.market, contract: undefined } }, c.reward, REP_CONTRACT),
  };
}

// ---------- staff ----------

export function hire(w: World, s: StaffKind): WorldResult {
  if (w.level < staffLevel(s)) return { ok: false, error: `Thuê được từ cấp ${staffLevel(s)}.`, world: w };
  if (w.market.staff.includes(s)) return { ok: false, error: 'Đã thuê rồi.', world: w };
  if (w.coins < STAFF[s].wage) return { ok: false, error: 'Cần đủ tiền trả một ngày lương.', world: w };
  return { ok: true, world: { ...w, market: { ...w.market, staff: [...w.market.staff, s] } } };
}

export function fire(w: World, s: StaffKind): WorldResult {
  return { ok: true, world: { ...w, market: { ...w.market, staff: w.market.staff.filter((x) => x !== s) } } };
}

/** Staff do their rounds in every tank. */
function staffWork(w: World): World {
  const staff = w.market.staff;
  if (!staff.includes('cham-be') && !staff.includes('thu-y')) return w;
  let out = w;
  for (let i = 0; i < out.tanks.length; i++) {
    let s = view(out, i);
    const before = s;
    if (staff.includes('cham-be')) {
      if (s.lastTick >= vacuumReadyAt(s) && (s.tank.leftoverFood > 0.3 || s.tank.cleanliness < 80)) s = vacuum(s).state;
      if (s.lastTick >= scrubReadyAt(s) && s.tank.algae > 25) s = scrubGlass(s).state;
      if (s.tank.cleanliness < 60 && s.coins >= RULES.waterChangeCost) s = waterChange(s).state;
    }
    if (staff.includes('thu-y') && s.fish.some((f) => f.sick) && s.coins >= MEDICINE_PRICE) s = treatTank(s).state;
    if (s !== before) out = merge(out, i, s);
  }
  return out;
}

// ---------- time ----------

/** One time step for the trade: staff rounds, wages, stall customers, export orders. */
export function marketStep(w: World, minutes: number): World {
  let out = staffWork(w);
  let m = out.market;

  // wages
  if (m.staff.length) {
    const owed = m.wageDust + (m.staff.reduce((s, k) => s + STAFF[k].wage, 0) * minutes) / (24 * 60);
    const pay = Math.floor(owed);
    if (pay > out.coins) m = { ...m, staff: [], wageDust: 0 }; // can't pay: everyone leaves
    else {
      out = { ...out, coins: out.coins - pay };
      m = { ...m, wageDust: owed - pay };
    }
  }

  // stall customers
  if (m.stall.length) {
    let seed = out.rngSeed;
    let earned = 0;
    let rep = 0;
    const priced = { ...out, market: m };
    const stall = m.stall.filter((item) => {
      const [r, next] = rand(seed);
      seed = next;
      if (r < stallChancePerHour(priced, item.fish, item.price) * (minutes / 60)) {
        earned += item.price;
        rep += REP_STALL;
        return false;
      }
      return true;
    });
    out = { ...out, rngSeed: seed, market: { ...m, stall } };
    if (earned) out = earn(out, earned, rep);
    m = out.market;
  }

  // export orders
  const day = dayOf(out.lastTick);
  if (m.contract && out.lastTick > m.contract.due) {
    m = { ...m, contract: undefined, rep: Math.max(0, m.rep - REP_CONTRACT_FAIL) };
  }
  if (!m.contract && buyerOpen(out, 'xuat-khau') && m.contractDay < day) {
    m = { ...m, contract: makeContract(out, day), contractDay: day };
  }
  return m === out.market ? out : { ...out, market: m };
}
