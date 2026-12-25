import { Container, Sprite, Texture } from 'pixi.js';
import { SPECIES, type SpeciesId } from '../sim/species';
import { sizeCm } from '../sim/sim';
import type { Fish } from '../sim/state';
import { PX_PER_CM } from './FishActor';
import { mutationFilter } from './mutationLook';
import { rgba, rng } from './paint';

/** Drawing size of one snail (texture px); the foot sits on the bottom edge, head to the right. */
const SW = 120;
const SH = 90;

interface ShellStyle {
  base: string;
  dark: string;
  body: string;
  pattern: 'bands' | 'zebra' | 'horned';
  /** Shell size relative to the body. */
  shell: number;
}

const STYLE: Partial<Record<SpeciesId, ShellStyle>> = {
  'oc-tao-vang': { base: '#f2c034', dark: '#8a5a12', body: '#c8b48a', pattern: 'bands', shell: 1 },
  'oc-nerite': { base: '#d8a830', dark: '#1a1408', body: '#6a6458', pattern: 'zebra', shell: 0.85 },
  'oc-sung': { base: '#3a3a22', dark: '#e8c840', body: '#5a5648', pattern: 'horned', shell: 0.8 },
};

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Foot + head, drawn separately so the foot can stretch while crawling. */
function bodyCanvas(st: ShellStyle) {
  const [c, g] = canvas(SW, 40);
  g.beginPath();
  g.moveTo(6, 36);
  g.quadraticCurveTo(10, 18, 50, 16);
  g.quadraticCurveTo(100, 12, 112, 26);
  g.quadraticCurveTo(116, 36, 100, 37);
  g.closePath();
  const gr = g.createLinearGradient(0, 12, 0, 38);
  gr.addColorStop(0, st.body);
  gr.addColorStop(1, rgba('#000000', 0.5));
  g.fillStyle = gr;
  g.fill();
  // speckles
  const r = rng(SW);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = rgba(r() > 0.5 ? '#ffffff' : '#000000', 0.15);
    g.beginPath();
    g.arc(10 + r() * 100, 18 + r() * 16, 1 + r() * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // eye at the base of the tentacle
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(100, 20, 2.2, 0, Math.PI * 2);
  g.fill();
  return c;
}

function tentacleCanvas(st: ShellStyle) {
  const [c, g] = canvas(40, 8);
  g.beginPath();
  g.moveTo(0, 2);
  g.lineTo(38, 3.5);
  g.lineTo(0, 6);
  g.closePath();
  g.fillStyle = st.body;
  g.fill();
  return c;
}

/** Spiral shell seen from the side. */
function shellCanvas(st: ShellStyle) {
  const [c, g] = canvas(SW, SH);
  const cx = 52;
  const cy = 50;
  const R = 38 * st.shell;
  // body whorl
  g.beginPath();
  g.ellipse(cx, cy, R, R * 0.92, 0, 0, Math.PI * 2);
  const gr = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  gr.addColorStop(0, rgba('#ffffff', 0.9));
  gr.addColorStop(0.25, st.base);
  gr.addColorStop(1, rgba(st.dark, 0.95));
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  if (st.pattern === 'bands') {
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(cx, cy, R * (0.95 - i * 0.2), R * (0.85 - i * 0.18), -0.3, 0, Math.PI * 2);
      g.lineWidth = 3;
      g.strokeStyle = rgba(st.dark, 0.45);
      g.stroke();
    }
  } else if (st.pattern === 'zebra') {
    for (let a = 0; a < Math.PI * 2; a += 0.32) {
      g.beginPath();
      g.moveTo(cx, cy);
      for (let t = 0; t <= 1; t += 0.1) {
        const rr = R * 1.1 * t;
        g.lineTo(cx + Math.cos(a + t * 1.4) * rr, cy + Math.sin(a + t * 1.4) * rr);
      }
      g.lineWidth = 5;
      g.strokeStyle = rgba(st.dark, 0.85);
      g.stroke();
    }
  } else {
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(cx, cy, R * (0.9 - i * 0.25), R * (0.8 - i * 0.22), -0.2, 0, Math.PI * 2);
      g.lineWidth = 2.5;
      g.strokeStyle = rgba(st.dark, 0.8);
      g.stroke();
    }
  }
  // inner whorls of the spiral
  g.beginPath();
  for (let t = 0; t < 14; t += 0.1) {
    const rr = R * 0.85 * Math.exp(-t * 0.18);
    const x = cx - R * 0.15 + Math.cos(t) * rr;
    const y = cy - R * 0.1 + Math.sin(t) * rr * 0.9;
    if (t === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.lineWidth = 2;
  g.strokeStyle = rgba('#000000', 0.3);
  g.stroke();
  g.restore();
  if (st.pattern === 'horned') {
    // short spikes on the shoulder of the shell
    for (let a = -2.6; a < -0.4; a += 0.45) {
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R * 0.92;
      g.beginPath();
      g.moveTo(x - 3, y + 2);
      g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      g.lineTo(x + 3, y + 2);
      g.fillStyle = st.base;
      g.fill();
    }
  }
  g.beginPath();
  g.ellipse(cx, cy, R, R * 0.92, 0, 0, Math.PI * 2);
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.stroke();
  return c;
}

interface SnailKit {
  shell: Texture;
  body: Texture;
  tentacle: Texture;
}
const kits = new Map<SpeciesId, SnailKit>();
function kitFor(sp: SpeciesId): SnailKit {
  let k = kits.get(sp);
  if (!k) {
    const st = STYLE[sp]!;
    k = { shell: Texture.from(shellCanvas(st)), body: Texture.from(bodyCanvas(st)), tentacle: Texture.from(tentacleCanvas(st)) };
    kits.set(sp, k);
  }
  return k;
}

export function snailThumbnail(sp: SpeciesId): HTMLCanvasElement {
  const st = STYLE[sp]!;
  const [c, g] = canvas(SW + 30, SH + 10);
  g.drawImage(bodyCanvas(st), 4, SH - 34);
  g.save();
  g.translate(SW - 20, SH - 22);
  g.rotate(-0.6);
  g.drawImage(tentacleCanvas(st), 0, -4);
  g.restore();
  g.drawImage(shellCanvas(st), 0, -8);
  return c;
}

export type SnailMode = 'wander' | 'graze' | 'eat';

export class SnailActor {
  readonly id: string;
  readonly species: SpeciesId;
  readonly root = new Container();
  private body: Sprite;
  private shell: Sprite;
  private tentacles: Sprite[] = [];
  x: number;
  y: number;
  tx: number;
  ty: number;
  mode: SnailMode = 'wander';
  /** Index of the algae patch / settled pellet being worked on. */
  target = -1;
  until = 0;
  fullness = 100;
  scale = 0.2;
  private t = Math.random() * 10;
  private angle = 0;
  private dir: 1 | -1 = 1;

  constructor(fish: Fish, x: number, y: number) {
    this.id = fish.id;
    this.species = fish.species;
    const k = kitFor(fish.species);
    this.x = this.tx = x;
    this.y = this.ty = y;
    this.body = new Sprite(k.body);
    this.body.anchor.set(0.5, 1);
    for (const a of [-0.5, -0.9]) {
      const s = new Sprite(k.tentacle);
      s.anchor.set(0, 0.5);
      s.position.set(SW * 0.38, -18);
      s.rotation = a;
      this.tentacles.push(s);
    }
    this.shell = new Sprite(k.shell);
    this.shell.anchor.set(0.5, 1);
    this.shell.position.set(-12, -6);
    this.root.addChild(this.body, ...this.tentacles, this.shell);
    if (fish.mutation) this.root.filters = [mutationFilter(fish.mutation)];
    this.sync(fish);
  }

  get sp() {
    return SPECIES[this.species];
  }

  sync(f: Fish) {
    this.fullness = f.fullness;
    this.scale = (sizeCm(f) * PX_PER_CM * 0.95) / SW;
  }

  /** Mouth (front of the foot) in world space. */
  mouthWorld(): [number, number] {
    const d = SW * 0.45 * this.scale;
    return [this.x + Math.cos(this.angle) * d * this.dir, this.y + Math.sin(this.angle) * d * this.dir];
  }

  /** Crawl toward (tx, ty) at a snail's pace; returns true when there. */
  crawl(dt: number): boolean {
    const dx = this.tx - this.x;
    const dy = this.ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) return true;
    const speed = 7 + 10 * this.scale;
    const step = Math.min(d, speed * dt * (0.7 + 0.3 * Math.sin(this.t * 2.4))); // gliding in pulses
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    // face the way it's going; flip instead of crawling upside down
    if (Math.abs(dx) > 1) this.dir = dx > 0 ? 1 : -1;
    const want = this.dir > 0 ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx);
    this.angle += (want - this.angle) * Math.min(1, dt * 2);
    return false;
  }

  animate(dt: number) {
    this.t += dt;
    const busy = this.mode !== 'wander' || Math.hypot(this.tx - this.x, this.ty - this.y) > 3;
    // foot stretches as it glides; head bobs while rasping algae
    this.body.scale.x = 1 + (busy ? 0.06 * Math.sin(this.t * 2.4) : 0);
    const rasp = this.mode === 'graze' || this.mode === 'eat' ? Math.sin(this.t * 6) * 2 : 0;
    this.tentacles.forEach((s, i) => {
      s.rotation = (i ? -0.9 : -0.5) + Math.sin(this.t * 1.7 + i) * 0.18;
      s.y = -18 + rasp;
    });
    this.shell.rotation = Math.sin(this.t * 1.2) * 0.03;
    this.root.position.set(this.x, this.y);
    this.root.rotation = this.angle;
    this.root.scale.set(this.scale * this.dir, this.scale);
  }

  hit(px: number, py: number) {
    const dx = (px - this.x) / this.scale;
    const dy = (py - this.y) / this.scale;
    return Math.abs(dx) < SW * 0.55 && dy < 8 && dy > -SH;
  }

  destroy() {
    this.root.destroy({ children: true });
  }
}
