import { Container, Sprite, Texture } from 'pixi.js';
import type { Decor, DecorKind } from '../sim/state';
import { rgba, rng } from './paint';

/** One frond, base at the bottom centre. */
function frondCanvas(kind: DecorKind) {
  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 64;
  const g = c.getContext('2d')!;
  if (kind === 'reu-java') {
    // Java moss: thin, irregular dark strands with tiny side leaves
    const r = rng(7);
    for (let s = 0; s < 3; s++) {
      let x = 14 + (s - 1) * 3;
      let y = 64;
      g.beginPath();
      g.moveTo(x, y);
      while (y > 6) {
        x += (r() - 0.5) * 5;
        y -= 5;
        g.lineTo(x, y);
        g.moveTo(x, y);
        g.lineTo(x + (r() > 0.5 ? 3 : -3), y - 2);
        g.moveTo(x, y);
      }
      g.lineWidth = 1.6;
      g.strokeStyle = s ? '#2f6a2a' : '#3f8a34';
      g.stroke();
    }
  } else {
    // Minifiss: dense bright green feathery fronds
    g.strokeStyle = '#5cbf4a';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(14, 64);
    g.quadraticCurveTo(12, 30, 14, 4);
    g.stroke();
    for (let y = 58; y > 8; y -= 4) {
      const w = 4 + ((y - 8) / 50) * 8;
      g.beginPath();
      g.moveTo(14, y);
      g.lineTo(14 - w, y - 5);
      g.moveTo(14, y);
      g.lineTo(14 + w, y - 5);
      g.lineWidth = 1.3;
      g.strokeStyle = rgba(y % 8 ? '#7ad864' : '#4aa83a', 0.95);
      g.stroke();
    }
  }
  return c;
}

const fronds = new Map<DecorKind, Texture>();
const frondFor = (k: DecorKind) => {
  if (!fronds.has(k)) fronds.set(k, Texture.from(frondCanvas(k)));
  return fronds.get(k)!;
};

export function mossThumbnail(kind: DecorKind): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 120;
  c.height = 70;
  const g = c.getContext('2d')!;
  const f = frondCanvas(kind);
  const r = rng(3);
  for (let i = 0; i < 22; i++) {
    const a = (r() - 0.5) * 1.8;
    g.save();
    g.translate(60 + Math.sin(a) * 30 + (r() - 0.5) * 20, 68);
    g.rotate(a);
    g.drawImage(f, -14, -64 * (0.6 + r() * 0.4), 28, 64 * (0.6 + r() * 0.4));
    g.restore();
  }
  return c;
}

/** A clump of moss: fronds fanned into a dome that sways and fills out as it grows. */
export class MossActor {
  readonly id: string;
  readonly kind: DecorKind;
  readonly root = new Container();
  private parts: { s: Sprite; base: number; ph: number }[] = [];
  private t = Math.random() * 10;
  growth = 0;

  constructor(d: Decor, x: number, y: number) {
    this.id = d.id;
    this.kind = d.kind;
    this.root.position.set(x, y);
    const tex = frondFor(d.kind);
    const r = rng(d.slot * 31 + 5);
    const n = d.kind === 'reu-java' ? 30 : 36;
    for (let i = 0; i < n; i++) {
      const s = new Sprite(tex);
      s.anchor.set(0.5, 1);
      const a = (r() - 0.5) * 2;
      s.position.set(Math.sin(a) * 34 + (r() - 0.5) * 16, 2 - r() * 4);
      s.scale.set(0.5 + r() * 0.35, 0.45 + r() * 0.55);
      this.parts.push({ s, base: a * 0.8, ph: r() * 10 });
      this.root.addChild(s);
    }
    this.sync(d);
  }

  sync(d: Decor) {
    this.growth = d.growth;
    const k = 0.35 + 0.65 * d.growth;
    this.root.scale.set(k * (0.9 + 0.2 * d.growth), k);
  }

  animate(dt: number) {
    this.t += dt;
    for (const p of this.parts) p.s.rotation = p.base + Math.sin(this.t * 0.8 + p.ph) * 0.07;
  }

  hit(px: number, py: number) {
    const k = this.root.scale.y;
    return Math.abs(px - this.root.x) < 50 * k && py < this.root.y + 6 && py > this.root.y - 60 * k;
  }

  destroy() {
    this.root.destroy({ children: true });
  }
}
