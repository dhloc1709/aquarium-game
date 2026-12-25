/** Per-tank equipment: unlocked by level, bought once per tank. */
import type { ActionResult } from './sim';
import type { EquipKind, GameState, Tank } from './state';

export interface EquipType {
  name: string;
  price: number;
  desc: string;
}

export const EQUIP: Record<EquipKind, EquipType> = {
  loc: { name: 'Máy lọc', price: 120, desc: 'Nước bẩn chậm hơn 40%.' },
  'suc-khi': { name: 'Máy sục khí', price: 90, desc: 'Cá khỏe nhanh hơn, ít bệnh hơn.' },
  'cho-an': { name: 'Máy cho ăn tự động', price: 350, desc: 'Tự rắc một lần thức ăn khi cá đói, cả lúc tắt máy.' },
  uv: { name: 'Đèn UV diệt khuẩn', price: 500, desc: 'Bệnh khó lây hơn nhiều, rêu hại mọc chậm.' },
  suoi: { name: 'Máy sưởi', price: 650, desc: 'Cá lớn nhanh hơn 20%, đẻ nhiều hơn.' },
  led: { name: 'Đèn LED thủy sinh', price: 800, desc: 'Rêu trang trí lớn nhanh gấp rưỡi, trai kết ngọc nhanh hơn 30%.' },
};

export const EQUIP_KINDS = Object.keys(EQUIP) as EquipKind[];

export const hasEquip = (tank: Tank, e: EquipKind) => !!tank.equipment?.includes(e);

/** Dirt rate multiplier with a filter. */
export const FILTER_DIRT = 0.6;
/** Growth speed with a heater, and how much more often pairs spawn. */
export const HEATER_GROWTH = 1.2;
export const HEATER_BREED = 1.3;
/** Health rise multiplier with an air pump. */
export const AIR_HEALTH = 1.5;
/** Moss growth and pearl growth under LED light. */
export const LED_MOSS = 1.5;
export const LED_PEARL = 1.3;
/** Algae growth under UV. */
export const UV_ALGAE = 0.5;
/** The auto feeder sprinkles when the hungriest-on-average fish drop below this. */
export const AUTO_FEED_BELOW = 35;

export function buyEquip(state: GameState, e: EquipKind): ActionResult {
  if (hasEquip(state.tank, e)) return { ok: false, error: 'Bể này đã lắp rồi.', state };
  const t = EQUIP[e];
  if (state.coins < t.price) return { ok: false, error: 'Không đủ xu.', state };
  return {
    ok: true,
    state: { ...state, coins: state.coins - t.price, tank: { ...state.tank, equipment: [...(state.tank.equipment ?? []), e] } },
  };
}
