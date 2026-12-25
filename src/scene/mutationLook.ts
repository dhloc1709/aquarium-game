import { ColorMatrixFilter } from 'pixi.js';
import type { Mutation } from '../sim/state';

/** Colour filter that turns a fish's normal colours into its mutant version. */
export function mutationFilter(m: Mutation): ColorMatrixFilter {
  const f = new ColorMatrixFilter();
  switch (m) {
    case 'bach-tang': // albino: pale, washed out with a pink cast
      f.desaturate();
      f.brightness(1.35, true);
      f.tint(0xffd6dc, true);
      break;
    case 'vang-kim': // golden
      f.sepia(false);
      f.saturate(0.8, true);
      f.brightness(1.2, true);
      f.tint(0xffd860, true);
      break;
    case 'den-huyen': // melanistic: near-black with a blue sheen
      f.desaturate();
      f.brightness(0.42, true);
      f.tint(0x9aa8d8, true);
      break;
    case 'lam-ngoc': // sapphire
      f.hue(170, false);
      f.saturate(0.4, true);
      break;
  }
  return f;
}

/** CSS approximation for thumbnails in the UI. */
export const MUTATION_CSS: Record<Mutation, string> = {
  'bach-tang': 'grayscale(1) brightness(1.35) sepia(0.25) hue-rotate(-30deg)',
  'vang-kim': 'sepia(1) saturate(2.2) brightness(1.15) hue-rotate(-8deg)',
  'den-huyen': 'grayscale(1) brightness(0.45) sepia(0.3) hue-rotate(190deg)',
  'lam-ngoc': 'hue-rotate(170deg) saturate(1.4)',
};
