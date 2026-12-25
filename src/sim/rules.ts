/** All tunable numbers of the simulation live here. Rates are per hour unless noted. */
export const RULES = {
  /** Catch-up step on open (minutes). */
  catchUpStepMinutes: 1,
  /** Live tick interval while the page is open (ms). */
  liveTickMs: 10_000,
  /** Longest offline period that is simulated (hours). */
  maxCatchUpHours: 72,

  fullnessDropPerHour: 5,
  /** Fullness added to each fish by one feeding. Twice a day keeps fish above 30. */
  feedAmount: 60,

  /** Fish must be strictly above this to grow. */
  growFullnessMin: 30,
  /** Tank must be at least this clean for full growth speed. */
  growCleanMin: 70,
  /** Growth speed when fed but the water is dirty. Hungry fish don't grow at all. */
  dirtyGrowthFactor: 0.5,

  cleanDropBasePerHour: 0.1,
  cleanDropPerCapacityPerHour: 0.08,
  /** Extra dirt per serving of leftover food lying on the bottom. */
  cleanDropPerLeftoverPerHour: 20,
  /**
   * Leftover food rots away (servings per hour): one serving is gone in ~2 h.
   * Together with the dirt rate above, a serving still costs ~20 cleanliness in total.
   */
  leftoverDecayPerHour: 0.5,

  waterChangeCost: 5,
  waterChangeClean: 25,
  /** Fraction of leftover food removed by a water change. */
  waterChangeLeftoverRemoved: 0.3,
  vacuumClean: 15,
  vacuumCooldownMinutes: 60,

  healthRisePerHour: 2,
  schoolingBonus: 1.5,
  schoolingMinGroup: 5,
  healthDropPerHour: 1,

  foodBoxPrice: 15,
  foodBoxFeedings: 30,

  /** Displayed length as a fraction of adult size at growth 0. */
  frySizeFraction: 0.3,
} as const;
