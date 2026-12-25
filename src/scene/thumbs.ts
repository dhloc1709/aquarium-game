import type { SpeciesId } from '../sim/species';
import { lookFor } from './looks';
import { musselThumbnail } from './MusselActor';
import { snailThumbnail } from './SnailActor';
import { mossThumbnail } from './MossActor';
import type { DecorKind } from '../sim/state';
import { paintLook, paintPec, TEX_W } from './paint';
import { drawAlong, seahorsePath } from './spine';

const cache = new Map<string, string>();

/** Still image of a species (body + pectoral fin) as a data URL for the shop and sell lists. */
export function thumbnail(species: SpeciesId, tailColour?: string): string {
  const key = `${species}|${tailColour ?? ''}`;
  let url = cache.get(key);
  if (!url && species.startsWith('oc-')) {
    url = snailThumbnail(species).toDataURL();
    cache.set(key, url);
  }
  if (!url && species === 'trai-ngoc') {
    url = musselThumbnail().toDataURL();
    cache.set(key, url);
  }
  if (!url) {
    const look = lookFor(species, tailColour);
    if (look.spine === 'seahorse') {
      // bend the straight texture into the upright, curled pose
      const { canvas: tex } = paintLook(look);
      const pts = seahorsePath(60, TEX_W);
      const c = document.createElement('canvas');
      c.width = 360;
      c.height = 360;
      const g = c.getContext('2d')!;
      g.translate(180, 180);
      drawAlong(g, tex, pts);
      url = c.toDataURL();
      cache.set(key, url);
      return url;
    }
    const { canvas } = paintLook(look);
    const g = canvas.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (look.pec) {
      const pec = paintPec(look.pec);
      g.save();
      g.translate(look.pec.x * TEX_W, canvas.height / 2 + look.pec.y * TEX_W);
      g.rotate(look.pec.angle ?? -0.25);
      g.drawImage(pec, -pec.width + 2, -pec.height / 2);
      g.restore();
    }
    url = canvas.toDataURL();
    cache.set(key, url);
  }
  return url;
}

const decorCache = new Map<DecorKind, string>();

/** Still image of a moss clump for the shop. */
export function decorThumbnail(kind: DecorKind): string {
  let url = decorCache.get(kind);
  if (!url) {
    url = mossThumbnail(kind).toDataURL();
    decorCache.set(kind, url);
  }
  return url;
}
