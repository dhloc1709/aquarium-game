import { buyFish } from './sim';
import type { SpeciesId } from './species';
import { newGame, type GameState, type World } from './state';
import { worldFrom } from './world';

/** Free fish a new player finds in the tank, with a head start on growth so they're visible. */
export const STARTER_FISH: { species: SpeciesId; growth: number }[] = [
  { species: 'den-lam', growth: 0.6 },
  { species: 'den-lam', growth: 0.55 },
  { species: 'den-lam', growth: 0.5 },
  { species: 'duoi-lua', growth: 0.55 },
  { species: 'trang-nguyen', growth: 0.5 },
];

/** `newGame()` plus the starter fish. Coins and food stay as in `newGame()`. */
export function starterTank(now: number, seed?: number): GameState {
  const base = newGame(now, seed);
  let s: GameState = { ...base, coins: Number.MAX_SAFE_INTEGER };
  for (const { species, growth } of STARTER_FISH) {
    const r = buyFish(s, species);
    if (!r.ok) throw new Error(r.error);
    s = { ...r.state, fish: r.state.fish.map((f, i, all) => (i === all.length - 1 ? { ...f, growth, fullness: 60 } : f)) };
  }
  return { ...s, coins: base.coins };
}

/** A new world: one 40 L tank with the starter fish. */
export function starterGame(now: number, seed?: number): World {
  return worldFrom(starterTank(now, seed));
}
