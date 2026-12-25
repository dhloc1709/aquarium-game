import { describe, expect, it } from 'vitest';
import {
  ALGAE_BASE_PER_HOUR,
  buyDecor,
  DECOR,
  DECOR_SLOTS,
  GRAZE_PER_HOUR,
  scrubGlass,
  SCRUB_ALGAE,
  TRIM_TO,
  trimMoss,
} from './algae';
import { advanceTo, buyFish, growthFactor, waterChange } from './sim';
import { SPECIES, type SpeciesId } from './species';
import { newGame, type GameState } from './state';

const T0 = Date.UTC(2026, 0, 1, 8, 0);
const HOUR = 3_600_000;

function tank(list: SpeciesId[] = [], extra: Partial<GameState['tank']> = {}): GameState {
  let s = { ...newGame(T0, 4), coins: 10_000, unlocked: Object.keys(SPECIES) as SpeciesId[] };
  for (const sp of list) {
    const r = buyFish(s, sp);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  // grown, fed but below the breeding threshold so no fry change the counts
  return { ...s, fish: s.fish.map((f) => ({ ...f, growth: 1, fullness: 45 })), tank: { ...s.tank, ...extra } };
}

describe('algae', () => {
  it('creeps in slowly in clean water', () => {
    const s = advanceTo(tank(), T0 + 4 * HOUR);
    expect(s.tank.algae).toBeCloseTo(ALGAE_BASE_PER_HOUR * 4, 3);
  });

  it('grows much faster in dirty water', () => {
    const clean = advanceTo(tank([], { cleanliness: 95 }), T0 + 4 * HOUR).tank.algae;
    const dirty = advanceTo(tank([], { cleanliness: 30 }), T0 + 4 * HOUR).tank.algae;
    expect(dirty).toBeGreaterThan(clean * 3);
  });

  it('slows fish growth when thick', () => {
    const f = tank(['den-lam']).fish[0];
    expect(growthFactor({ ...f, fullness: 80 }, 90, 30)).toBe(1);
    expect(growthFactor({ ...f, fullness: 80 }, 90, 80)).toBe(0.75);
  });

  it('snails graze it and get fed by it', () => {
    const s = tank(['oc-nerite'], { algae: 20 });
    const later = advanceTo(s, T0 + 2 * HOUR);
    // 2 h of base growth minus what the nerite eats
    expect(later.tank.algae).toBeCloseTo(20 + ALGAE_BASE_PER_HOUR * 2 - GRAZE_PER_HOUR['oc-nerite']! * 2, 1);
    expect(later.fish[0].fullness).toBeGreaterThan(45 - 5 * 2);
  });

  it('never goes below zero, even with many grazers', () => {
    const s = advanceTo(tank(['oc-nerite', 'oc-nerite', 'oc-sung', 'oc-tao-vang'], { algae: 1 }), T0 + 3 * HOUR);
    expect(s.tank.algae).toBe(0);
  });

  it('scrubbing the glass clears a lot, with a cooldown', () => {
    const s = tank([], { algae: 70 });
    const r = scrubGlass(s);
    expect(r.ok && r.state.tank.algae).toBe(70 - SCRUB_ALGAE);
    expect(scrubGlass(r.state).ok).toBe(false);
    expect(scrubGlass(advanceTo(r.state, T0 + HOUR)).ok).toBe(true);
    expect(scrubGlass(tank()).ok).toBe(false); // nothing to scrub
  });

  it('a water change removes some too', () => {
    const r = waterChange(tank([], { algae: 30 }));
    expect(r.state.tank.algae).toBe(20);
  });
});

describe('decorative moss', () => {
  it('is bought into free slots, up to the limit', () => {
    let s = tank();
    for (let i = 0; i < DECOR_SLOTS; i++) {
      const r = buyDecor(s, 'reu-java');
      expect(r.ok).toBe(true);
      s = r.state;
    }
    expect(new Set(s.decor.map((d) => d.slot)).size).toBe(DECOR_SLOTS);
    expect(buyDecor(s, 'reu-java').ok).toBe(false);
    expect(s.coins).toBe(10_000 - DECOR_SLOTS * DECOR['reu-java'].price);
  });

  it('grows in clean water, then can be trimmed for coins', () => {
    const s = buyDecor(tank(), 'reu-minifiss').state;
    const id = s.decor[0].id;
    expect(trimMoss(s, id).ok).toBe(false);
    const grown = advanceTo(s, T0 + (DECOR['reu-minifiss'].growMinutes / 60) * HOUR);
    expect(grown.decor[0].growth).toBe(1);
    const r = trimMoss(grown, id);
    expect(r.ok && r.state.coins).toBe(grown.coins + DECOR['reu-minifiss'].trimCoins);
    expect(r.state.decor[0].growth).toBe(TRIM_TO);
  });

  it('does not grow in dirty water', () => {
    const s = buyDecor(tank([], { cleanliness: 40 }), 'reu-java').state;
    expect(advanceTo(s, T0 + 2 * HOUR).decor[0].growth).toBe(0.15);
  });
});
