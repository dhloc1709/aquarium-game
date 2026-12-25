import { Container, Sprite, Texture } from 'pixi.js';
import { SPECIES, type SpeciesId } from '../sim/species';
import { sizeCm } from '../sim/sim';
import type { Fish } from '../sim/state';
import { floorY } from './envTextures';
import { PX_PER_CM } from './FishActor';
import { rgba } from './paint';
import { mutationFilter } from './mutationLook';

/** Shell drawing size in texture px; the hinge sits at the left end. */
const SW = 160;
const SH = 46;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** One valve, convex side up, hinge at (0, SH). Flip vertically for the lower valve. */
function valveCanvas(lower: boolean) {
  const [c, g] = canvas(SW, SH + 4);
  if (lower) {
    g.translate(0, SH + 4);
    g.scale(1, -1);
  }
  const path = () => {
    g.beginPath();
    g.moveTo(2, SH);
    g.bezierCurveTo(10, 6, 110, -4, SW - 4, SH - 6);
    g.quadraticCurveTo(SW, SH, SW - 10, SH + 2);
    g.closePath();
  };
  path();
  const gr = g.createLinearGradient(0, 0, 0, SH);
  gr.addColorStop(0, lower ? '#3a3020' : '#4a4028');
  gr.addColorStop(0.6, '#2a2418');
  gr.addColorStop(1, '#1a160e');
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  // growth rings radiating from the hinge
  for (let r = 30; r < 200; r += 14) {
    g.beginPath();
    g.ellipse(0, SH, r, r * 0.42, 0, -Math.PI / 2, 0);
    g.lineWidth = 2;
    g.strokeStyle = rgba(r % 28 ? '#8a7a4a' : '#1a140a', 0.35);
    g.stroke();
  }
  // glossy highlight
  const hl = g.createRadialGradient(SW * 0.55, SH * 0.3, 2, SW * 0.55, SH * 0.3, SW * 0.45);
  hl.addColorStop(0, 'rgba(255,255,230,0.35)');
  hl.addColorStop(1, 'rgba(255,255,230,0)');
  g.fillStyle = hl;
  g.fillRect(0, 0, SW, SH);
  g.restore();
  path();
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  g.stroke();
  return c;
}

/** Inside of the shell: iridescent nacre with a frilly mantle edge. */
function insideCanvas() {
  const [c, g] = canvas(SW, SH * 2);
  g.beginPath();
  g.ellipse(SW / 2, SH, SW / 2 - 6, SH * 0.8, 0, 0, Math.PI * 2);
  const gr = g.createLinearGradient(0, 0, SW, SH * 2);
  gr.addColorStop(0, '#f4e8f0');
  gr.addColorStop(0.35, '#cfe6f2');
  gr.addColorStop(0.65, '#f2dcc8');
  gr.addColorStop(1, '#e0d4f0');
  g.fillStyle = gr;
  g.fill();
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (Math.PI * 2 * i) / 40;
    const r = 1 + 0.06 * Math.sin(i * 3);
    g.lineTo(SW / 2 + Math.cos(a) * (SW / 2 - 14) * r, SH + Math.sin(a) * SH * 0.55 * r);
  }
  g.closePath();
  g.fillStyle = 'rgba(214,140,90,0.55)';
  g.fill();
  return c;
}

function pearlCanvas() {
  const [c, g] = canvas(48, 48);
  const gr = g.createRadialGradient(18, 16, 2, 24, 24, 22);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.4, '#f6eef4');
  gr.addColorStop(0.75, '#dcd2e6');
  gr.addColorStop(1, '#a89cb8');
  g.beginPath();
  g.arc(24, 24, 22, 0, Math.PI * 2);
  g.fillStyle = gr;
  g.fill();
  g.beginPath();
  g.arc(17, 15, 5, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fill();
  return c;
}

function glowCanvas() {
  const [c, g] = canvas(96, 96);
  const gr = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  gr.addColorStop(0, 'rgba(255,250,235,0.95)');
  gr.addColorStop(0.4, 'rgba(255,240,210,0.35)');
  gr.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 96, 96);
  return c;
}

let kit: { top: Texture; bottom: Texture; inside: Texture; pearl: Texture; glow: Texture } | null = null;
function musselKit() {
  kit ??= {
    top: Texture.from(valveCanvas(false)),
    bottom: Texture.from(valveCanvas(true)),
    inside: Texture.from(insideCanvas()),
    pearl: Texture.from(pearlCanvas()),
    glow: Texture.from(glowCanvas()),
  };
  return kit;
}

/** Still picture of a closed-ish mussel with a pearl, for shop thumbnails. */
export function musselThumbnail(): HTMLCanvasElement {
  const [c, g] = canvas(SW + 20, SH * 2 + 30);
  g.translate(10, 30);
  g.drawImage(insideCanvas(), 0, SH * 0.2, SW, SH * 1.6);
  g.drawImage(pearlCanvas(), SW * 0.55, SH * 0.55, 26, 26);
  g.drawImage(valveCanvas(true), 0, SH - 2);
  g.save();
  g.translate(4, SH);
  g.rotate(-0.32);
  g.drawImage(valveCanvas(false), -4, -SH);
  g.restore();
  return c;
}

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};

export class MusselActor {
  readonly id: string;
  readonly species: SpeciesId;
  readonly root = new Container();
  private shell = new Container();
  private top: Sprite;
  private inside: Sprite;
  private pearl: Sprite;
  private glow: Sprite;
  x: number;
  y: number;
  scale = 0.3;
  pearlProgress = 0;
  private t = Math.random() * 10;
  private open = 0.1;
  /** Short wide-open moment right after a harvest or a click. */
  private gapeUntil = 0;

  constructor(fish: Fish, worldW: number) {
    this.id = fish.id;
    this.species = fish.species;
    const k = musselKit();
    // a fixed spot on the gravel per mussel
    this.x = 160 + hash(fish.id) * (worldW - 320);
    this.y = floorY(this.x) + 6;
    this.root.position.set(this.x, this.y);

    this.inside = new Sprite(k.inside);
    this.inside.anchor.set(0, 0.5);
    this.inside.position.set(4, -SH * 0.15);
    this.inside.height = SH * 1.1;
    this.glow = new Sprite(k.glow);
    this.glow.anchor.set(0.5);
    this.glow.blendMode = 'add';
    this.glow.position.set(SW * 0.62, -SH * 0.12);
    this.pearl = new Sprite(k.pearl);
    this.pearl.anchor.set(0.5);
    this.pearl.position.set(SW * 0.62, -SH * 0.12);
    const bottom = new Sprite(k.bottom);
    bottom.position.set(0, -2);
    this.top = new Sprite(k.top);
    this.top.pivot.set(2, SH); // hinge
    this.top.position.set(2, 0);
    this.shell.addChild(this.inside, this.glow, this.pearl, bottom, this.top);
    this.shell.position.set(-SW / 2, 0);
    this.root.addChild(this.shell);
    if (fish.mutation) this.shell.filters = [mutationFilter(fish.mutation)];
    this.sync(fish);
  }

  get sp() {
    return SPECIES[this.species];
  }

  get ready() {
    return this.pearlProgress >= 1;
  }

  sync(f: Fish) {
    this.pearlProgress = f.pearl ?? 0;
    this.scale = (sizeCm(f) * PX_PER_CM) / SW;
    this.root.scale.set(this.scale);
  }

  gape() {
    this.gapeUntil = this.t + 1.5;
  }

  animate(dt: number) {
    this.t += dt;
    // slow breathing; a ready pearl makes the shell open wider every few seconds to show it off
    let want = 0.08 + 0.05 * Math.max(0, Math.sin(this.t * 0.7));
    if (this.ready) want = 0.18 + 0.2 * Math.max(0, Math.sin(this.t * 0.9));
    if (this.t < this.gapeUntil) want = 0.45;
    this.open += (want - this.open) * Math.min(1, dt * 3);
    this.top.rotation = -this.open;
    this.inside.alpha = Math.min(1, this.open * 6);

    const size = 6 + 16 * Math.min(1, this.pearlProgress);
    this.pearl.width = this.pearl.height = size;
    this.pearl.visible = this.pearlProgress > 0.05;
    this.glow.visible = this.ready;
    this.glow.width = this.glow.height = 70 + 10 * Math.sin(this.t * 3);
    this.glow.alpha = 0.6 + 0.3 * Math.sin(this.t * 3);
  }

  hit(px: number, py: number) {
    const dx = (px - this.x) / this.scale;
    const dy = (py - this.y) / this.scale;
    return Math.abs(dx) < SW / 2 + 6 && dy > -SH * 1.4 && dy < SH * 0.4;
  }

  destroy() {
    this.root.destroy({ children: true });
  }
}
