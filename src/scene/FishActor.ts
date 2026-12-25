import { ColorMatrixFilter, Container, Geometry, Mesh, MeshRope, Point, Shader, Sprite, Texture } from 'pixi.js';
import { fishShader } from './fishShader';
import { SPECIES, type SpeciesId } from '../sim/species';
import type { Fish } from '../sim/state';
import { sizeCm } from '../sim/sim';
import { lookFor } from './looks';
import { seahorsePath } from './spine';
import { mutationFilter } from './mutationLook';
import { paintGill, paintLook, paintMouth, paintPec, TEX_W, type Look } from './paint';

export const PX_PER_CM = 34;

interface Kit {
  look: Look;
  body: Texture;
  half: number;
  pec?: Texture;
  gill: Texture;
  mouth: Texture;
  flutter: Texture[];
}

const kits = new Map<string, Kit>();

let glowTex: Texture | null = null;
let sparkTex: Texture | null = null;

/** Soft golden halo behind "Xịn" fish. */
function glowTexture() {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 32, 4, 64, 32, 64);
    gr.addColorStop(0, 'rgba(255,225,130,1)');
    gr.addColorStop(0.45, 'rgba(255,195,80,0.5)');
    gr.addColorStop(1, 'rgba(255,190,70,0)');
    g.setTransform(1, 0, 0, 0.5, 0, 16);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    glowTex = Texture.from(c);
  }
  return glowTex;
}

function sparkTexture() {
  if (!sparkTex) {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 24;
    const g = c.getContext('2d')!;
    g.translate(12, 12);
    g.fillStyle = 'rgba(255,248,210,1)';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 2 : 11;
      const a = (Math.PI * i) / 4;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    sparkTex = Texture.from(c);
  }
  return sparkTex;
}

export function kitFor(species: SpeciesId, tailColour?: string): Kit {
  const key = `${species}|${tailColour ?? ''}`;
  let k = kits.get(key);
  if (!k) {
    const look = lookFor(species, tailColour);
    const painted = paintLook(look);
    k = {
      look,
      body: Texture.from(painted.canvas),
      half: painted.half,
      pec: look.pec ? Texture.from(paintPec(look.pec)) : undefined,
      gill: Texture.from(paintGill()),
      mouth: Texture.from(paintMouth(look.base[1])),
      flutter: (look.flutter ?? []).map((f) => Texture.from(paintPec(f))),
    };
    kits.set(key, k);
  }
  return k;
}

export type Mode = 'wander' | 'rest' | 'chase' | 'peck';

/** How fast the head swings round when the fish turns (rad/s), and how quickly each body segment follows the one in front. */
const TURN_SPEED = 3.2;
const FOLLOW = 13;
/** Perspective: how much bigger a part of the body looks when it swings toward you. */
const PERSPECTIVE = 1 / (TEX_W * 2.4);
/** Vertices across the body at each spine point (top edge, upper body, spine, lower body, bottom edge). */
const ROWS = 5;

export class FishActor {
  readonly id: string;
  readonly species: SpeciesId;
  readonly root = new Container();
  readonly kit: Kit;
  /** Body drawing: a custom 3D-projected mesh, or a rope for the upright seahorse. */
  private body: Mesh<Geometry, Shader> | MeshRope;
  private geom?: Geometry;
  private pos?: Float32Array;
  /** Per-vertex brightness fed to the fish shader. */
  private shade?: Float32Array;
  /** Vertical position of each vertex row (texture px from the spine) and how far it bulges. */
  private rowY: number[] = [];
  private rowBulge: number[] = [];
  /** Projected spine, tail (0) to snout (n-1), in texture px. */
  private points: Point[];
  /** Depth of each spine point (+ = toward the viewer). */
  private depth: Float32Array;
  /** Heading of each segment in the horizontal plane: 0 = facing right, PI = facing left. */
  private yaw: Float32Array;
  private headYaw: number;
  /** Heading of each segment including the tail beat, used for shading. */
  private heading: Float32Array;
  private pec?: Sprite;
  private gill: Sprite;
  private mouth: Sprite;
  private segs: number;
  private gillSX = 1;
  private glow?: Sprite;
  private sparks: { s: Sprite; ph: number; ox: number; oy: number }[] = [];
  private flutter: Sprite[] = [];
  readonly grade: 0 | 1 | 2;
  /** Puffers: 0 = normal, 1 = fully inflated. */
  puff = 0;
  private puffUntil = 0;
  private clock = 0;

  x: number;
  y: number;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  /** cos of the head's heading: 1 facing right, -1 facing left, ~0 mid-turn. */
  face = 1;
  pitch = 0;
  phase = Math.random() * 10;
  breath = Math.random() * 10;
  pecPhase = Math.random() * 10;
  /** 0 = closed, counts down from 1 while biting. */
  chomp = 0;
  /** Nose-down tilt while pecking the gravel. */
  dip = 0;
  mode: Mode = 'wander';
  tx: number;
  ty: number;
  modeUntil = 0;
  fullness = 100;
  /** Sick fish look pale and dull and swim sluggishly. */
  sick = false;
  private sickLook: ColorMatrixFilter | null = null;
  scale = 0.1;
  growth = 0;

  constructor(fish: Fish, x: number, y: number) {
    this.id = fish.id;
    this.species = fish.species;
    this.kit = kitFor(fish.species, fish.tailColour);
    this.x = this.tx = x;
    this.y = this.ty = y;
    this.facing = Math.random() < 0.5 ? 1 : -1;
    this.face = this.facing;

    const seahorse = this.kit.look.spine === 'seahorse';
    const n = (this.segs = fish.species === 'luon-ruy-bang' || seahorse ? 40 : 18);
    this.points = Array.from({ length: n }, (_, i) => new Point((i / (n - 1) - 0.5) * TEX_W, 0));
    this.depth = new Float32Array(n);
    this.headYaw = this.facing > 0 ? 0 : Math.PI;
    this.yaw = new Float32Array(n).fill(this.headYaw);
    this.heading = new Float32Array(n).fill(this.headYaw);
    if (seahorse) {
      this.body = new MeshRope({ texture: this.kit.body, points: this.points });
    } else {
      // ROWS vertices per spine point, from the top edge of the texture to the bottom; the middle
      // rows sit on the round body and bulge sideways when that slice is seen at an angle
      const half = this.kit.body.height / 2;
      const hb = this.bodyHalf();
      this.rowY = [-half, -hb * 0.7, 0, hb * 0.7, half];
      this.rowBulge = this.rowY.map((y) => Math.sqrt(Math.max(0, 1 - (y / hb) ** 2)));
      const R = ROWS;
      this.pos = new Float32Array(n * R * 2);
      const uvs = new Float32Array(n * R * 2);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        for (let r = 0; r < R; r++) uvs.set([u, (this.rowY[r] + half) / (2 * half)], (i * R + r) * 2);
      }
      const idx = new Uint32Array((n - 1) * (R - 1) * 6);
      let q = 0;
      for (let i = 0; i < n - 1; i++) {
        for (let r = 0; r < R - 1; r++) {
          const a = i * R + r;
          const b = a + R;
          idx.set([a, a + 1, b, a + 1, b + 1, b], q);
          q += 6;
        }
      }
      this.shade = new Float32Array(n * R).fill(1);
      this.geom = new Geometry({
        attributes: {
          aPosition: { buffer: this.pos, format: 'float32x2' },
          aUV: { buffer: uvs, format: 'float32x2' },
          aShade: { buffer: this.shade, format: 'float32' },
        },
        indexBuffer: idx,
      });
      this.body = new Mesh({ geometry: this.geom, shader: fishShader(this.kit.body), texture: this.kit.body });
    }

    this.grade = fish.grade ?? 0;
    if (this.grade >= 1) {
      // purebreds: richer, brighter colours
      const cm = new ColorMatrixFilter();
      cm.saturate(this.grade === 2 ? 0.55 : 0.35, false);
      cm.brightness(this.grade === 2 ? 1.12 : 1.06, true);
      this.body.filters = [cm];
    }
    if (this.grade === 2) {
      this.glow = new Sprite(glowTexture());
      this.glow.anchor.set(0.5);
      this.glow.blendMode = 'add';
      this.glow.width = TEX_W * 1.25;
      this.glow.height = Math.max(this.kit.half * 2.6, 0.3) * TEX_W;
      this.root.addChild(this.glow);
    }
    this.root.addChild(this.body);
    if (this.grade === 2) {
      for (let i = 0; i < 5; i++) {
        const s = new Sprite(sparkTexture());
        s.anchor.set(0.5);
        s.blendMode = 'add';
        this.sparks.push({ s, ph: Math.random() * 10, ox: (Math.random() - 0.5) * TEX_W * 0.9, oy: (Math.random() - 0.5) * this.kit.half * 2.2 * TEX_W });
        this.root.addChild(s);
      }
    }

    const look = this.kit.look;
    this.gill = new Sprite(this.kit.gill);
    if (look.gill) {
      this.gill.anchor.set(0.3, 0.5);
      this.gill.height = look.gill.h * 2 * TEX_W;
      this.gill.width = look.gill.h * 0.7 * TEX_W;
      this.gillSX = this.gill.scale.x;
      this.root.addChild(this.gill);
    }
    this.mouth = new Sprite(this.kit.mouth);
    this.mouth.anchor.set(0.5);
    this.mouth.scale.set(0);
    this.root.addChild(this.mouth);
    if (this.kit.pec && look.pec) {
      this.pec = new Sprite(this.kit.pec);
      this.pec.anchor.set(1, 0.5);
      this.root.addChild(this.pec);
    }
    for (const t of this.kit.flutter) {
      const s = new Sprite(t);
      s.anchor.set(1, 0.5);
      this.flutter.push(s);
      this.root.addChild(s);
    }
    if (fish.mutation) {
      // mutant colours on the body and the separate fin sprites
      const mf = mutationFilter(fish.mutation);
      this.body.filters = [...(this.body.filters ?? []), mf];
      if (this.pec) this.pec.filters = [mf];
      for (const s of this.flutter) s.filters = [mf];
    }
    this.sync(fish);
  }

  get sp() {
    return SPECIES[this.species];
  }

  sync(f: Fish) {
    this.fullness = f.fullness;
    if (!!f.sick !== this.sick) {
      this.sick = !!f.sick;
      if (this.sick) {
        this.sickLook ??= sickFilter();
        this.root.filters = [this.sickLook];
      } else this.root.filters = null;
    }
    this.growth = f.growth;
    this.scale = (sizeCm(f) * PX_PER_CM * (this.kit.look.lengthFactor ?? 1)) / TEX_W;
  }

  /** Make a puffer inflate for a few seconds. */
  startle() {
    if (this.kit.look.puffer) this.puffUntil = this.clock + 3;
  }

  /** Half the body depth (without fins), in texture px. */
  private bodyHalf() {
    let top = 0, bot = 0;
    for (const p of this.kit.look.body.outline) {
      top = Math.min(top, p[1]);
      bot = Math.max(bot, p[1]);
    }
    return ((bot - top) / 2) * TEX_W;
  }

  private get seahorse() {
    return this.kit.look.spine === 'seahorse';
  }

  /**
   * Point on the spine at u (0 = tail tip, 1 = snout), `off` texture px toward the belly.
   * Also returns the local direction and whether that part of the body is seen mirrored
   * (turned past side-on, showing its other flank).
   */
  private along(u: number, off = 0): [number, number, number, 1 | -1] {
    const n = this.segs;
    const f = Math.min(n - 1.001, Math.max(0, u * (n - 1)));
    const i = Math.floor(f);
    const t = f - i;
    const a = this.points[i];
    const b = this.points[i + 1];
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (this.seahorse) {
      // rope: offsets are perpendicular to the curled spine; the whole body flips via scale
      const ang = Math.atan2(dy, dx);
      return [x - Math.sin(ang) * off, y + Math.cos(ang) * off, ang, 1];
    }
    // 3D body: cross-sections stay upright, so offsets are vertical
    const flip = Math.cos(this.yaw[i]) < 0 ? -1 : 1;
    return [x, y + off, flip > 0 ? Math.atan2(dy, dx) : Math.atan2(dy, -dx), flip];
  }

  /** Put a fin sprite on the body, mirrored when that part of the body faces the other way. */
  private place(s: Sprite, u: number, off: number, rot: number, sx: number, sy = 1) {
    const [x, y, a, flip] = this.along(u, off);
    s.position.set(x, y);
    s.rotation = flip * (a + rot);
    s.scale.set(flip * sx, sy);
  }

  private toWorld(lx: number, ly: number): [number, number] {
    const sx = lx * this.root.scale.x;
    const sy = ly * this.root.scale.y;
    const r = this.root.rotation;
    return [this.x + sx * Math.cos(r) - sy * Math.sin(r), this.y + sx * Math.sin(r) + sy * Math.cos(r)];
  }

  /** World-space length of the fish. */
  get length() {
    return this.scale * TEX_W;
  }

  /** Mouth position in world space. */
  mouthWorld(): [number, number] {
    const [x, y] = this.along(1, this.kit.look.mouth[1] * TEX_W);
    return this.toWorld(x, y);
  }

  /** True if world point (px, py) is on the fish (spine bounding box plus body thickness). */
  hit(px: number, py: number) {
    const dx = px - this.x;
    const dy = py - this.y;
    const r = -this.root.rotation;
    const lx = (dx * Math.cos(r) - dy * Math.sin(r)) / this.root.scale.x;
    const ly = (dx * Math.sin(r) + dy * Math.cos(r)) / this.root.scale.y;
    const pad = Math.max(this.kit.half * TEX_W * 0.6, 18 / this.scale);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of this.points) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    const padX = this.seahorse ? pad : pad * 0.3;
    return lx >= x0 - padX && lx <= x1 + padX && ly >= y0 - pad && ly <= y1 + pad;
  }

  animate(dt: number) {
    const m = this.kit.look.motion;
    const speed = Math.hypot(this.vx, this.vy);
    const effort = Math.min(2.5, speed / Math.max(10, m.speed));
    this.phase += dt * Math.PI * 2 * m.freq * (0.35 + 0.75 * effort);
    this.breath += dt * (this.chomp > 0 ? 9 : 4.2);
    this.pecPhase += dt * (3 + effort * 3);
    this.clock += dt;
    const puffing = this.clock < this.puffUntil;
    this.puff += ((puffing ? 1 : 0) - this.puff) * Math.min(1, dt * (puffing ? 7 : 1.5));
    const breathe = 1 + 0.012 * Math.sin(this.breath);
    const px = 1 + 0.15 * this.puff;
    const py = 1 + 0.65 * this.puff;

    if (this.seahorse) {
      // seahorses pivot on the spot
      this.face += Math.sign(this.facing - this.face) * Math.min(Math.abs(this.facing - this.face), dt * 3);
      const f = Math.abs(this.face) < 0.08 ? 0.08 * Math.sign(this.face || 1) : this.face;
      this.root.rotation = 0;
      this.root.position.set(this.x, this.y);
      this.root.scale.set(this.scale * px * f, this.scale * py * breathe);
      this.seahorseSpine();
      this.attachments(dt, effort);
      return;
    }

    // Turning: the head swings round toward the viewer, each segment following the one in
    // front of it, so the body bends into a C and unrolls the other way.
    const n = this.segs;
    const target = this.facing > 0 ? 0 : Math.PI;
    this.headYaw += Math.sign(target - this.headYaw) * Math.min(Math.abs(target - this.headYaw), dt * TURN_SPEED);
    this.yaw[n - 1] = this.headYaw;
    const k = Math.min(1, dt * FOLLOW);
    let turning = 0;
    for (let i = n - 2; i >= 0; i--) {
      this.yaw[i] += (this.yaw[i + 1] - this.yaw[i]) * k;
      turning = Math.max(turning, Math.abs(Math.sin(this.yaw[i])));
    }
    turning = Math.max(turning, Math.abs(Math.sin(this.headYaw)));
    this.face = Math.cos(this.headYaw);

    // pitch toward the swimming direction (mirrored for left-facing fish), flattened mid-turn
    const want = speed > 4 ? Math.atan2(this.vy, Math.abs(this.vx) + 1) * this.facing : 0;
    this.pitch += (Math.max(-0.35, Math.min(0.35, want)) - this.pitch) * Math.min(1, dt * 3);
    this.dip += ((this.mode === 'peck' ? 0.5 : 0) - this.dip) * Math.min(1, dt * 6);
    this.root.rotation = (this.pitch + this.dip * this.facing) * (1 - turning);
    this.root.position.set(this.x, this.y - turning * this.length * 0.04);
    this.root.scale.set(this.scale * px, this.scale * py * breathe);

    // Spine in 3D, from the head back: each segment points along its heading plus the
    // swimming wave (a sideways tail beat), then is projected onto the screen.
    const ds = TEX_W / (n - 1);
    const vfac = m.vfac ?? 0.6;
    const amp = m.amp * 1.25 * (0.5 + 0.5 * Math.min(1.6, effort)) + turning * 0.15;
    let X = 0, Y = 0, Z = 0;
    for (let s = 0; s < n; s++) {
      const i = n - 1 - s;
      this.points[i].set(X, Y);
      this.depth[i] = Z;
      const u = s / (n - 1);
      const env = u <= m.stiff ? 0.06 * u : 0.06 * m.stiff + Math.pow((u - m.stiff) / (1 - m.stiff), 1.6);
      const wave = amp * env * Math.sin(this.phase - m.wave * Math.PI * 2 * u);
      const th = this.yaw[i] + wave;
      this.heading[i] = th;
      X -= ds * Math.cos(th);
      Z -= ds * Math.sin(th);
      Y -= ds * Math.sin(wave) * vfac; // side-view hint of the tail beat
    }
    let x0 = Infinity, x1 = -Infinity, zm = 0;
    for (let i = 0; i < n; i++) {
      x0 = Math.min(x0, this.points[i].x);
      x1 = Math.max(x1, this.points[i].x);
      zm += this.depth[i] / n;
    }
    const cx = (x0 + x1) / 2;
    const pos = this.pos!;
    const shade = this.shade!;
    // body thickness (half), in texture px: puffers are round, most fish are flat-sided
    const thick = this.bodyHalf() * (this.kit.look.puffer ? 0.85 : 0.45) * (1 + 0.6 * this.puff);
    const R = ROWS;
    for (let i = 0; i < n; i++) {
      const p = this.points[i];
      const z = this.depth[i] - zm;
      const persp = 1 + z * PERSPECTIVE;
      p.set((p.x - cx) * persp, p.y);
      const th = this.heading[i];
      const c = Math.cos(th);
      // Seen at an angle, the round cross-section shows as an ellipse: the visible flank spreads
      // sideways by thick*sin(th), toward the side facing us (smoothed through end-on).
      const spread = -thick * Math.sin(th) * Math.tanh(c * 5) * persp;
      // the flank faces the viewer when the slice is side-on (|cos| = 1) and turns away into
      // shadow as it points at or away from the viewer; far parts a bit darker
      const facing = Math.pow(Math.abs(c), 0.7);
      const base = (0.42 + 0.58 * facing) * (1 + z * PERSPECTIVE * 0.8);
      for (let r = 0; r < R; r++) {
        const v = (i * R + r) * 2;
        const b = this.rowBulge[r];
        pos[v] = p.x + spread * b;
        pos[v + 1] = p.y + this.rowY[r] * persp;
        // rounder look: rows near the top and bottom of the body fall off a little when turned
        shade[i * R + r] = Math.min(1, Math.max(0.28, base * (1 - (1 - b) * (1 - facing) * 0.35)));
      }
    }
    this.geom!.getBuffer('aPosition').update();
    this.geom!.getBuffer('aShade').update();
    this.attachments(dt, effort);
  }

  /** Seahorse: spine from the shared path; the tail curl and trunk breathe slowly. */
  private seahorseSpine() {
    const pts = seahorsePath(this.segs, TEX_W, 1 + 0.06 * Math.sin(this.phase * 0.6), 0.08 * Math.sin(this.phase * 0.4));
    pts.forEach(([x, y], i) => this.points[i].set(x, y));
  }

  /** Fins, gill cover, mouth and sparkles follow the spine. */
  private attachments(dt: number, effort: number) {
    const look = this.kit.look;
    if (this.pec && look.pec) {
      const big = look.pec.len > 0.3;
      const swing = big ? 0.12 : 0.4;
      this.place(
        this.pec,
        look.pec.x,
        look.pec.y * TEX_W,
        (look.pec.angle ?? -0.25) + Math.sin(this.pecPhase) * swing,
        big ? 0.85 + 0.15 * Math.sin(this.pecPhase * 0.5) : 0.55 + 0.45 * Math.abs(Math.sin(this.pecPhase)),
      );
    }
    // fast-beating fins: seahorse dorsal, shrimp swimmerets (in sequence)
    look.flutter?.forEach((f, i) => {
      const beat = Math.sin(this.clock * (12 + effort * 4) - i * 1.2);
      this.place(this.flutter[i], f.x, f.y * TEX_W, (f.angle ?? 0) + beat * 0.25, 0.55 + 0.45 * Math.abs(beat));
    });
    if (look.gill) {
      const g = 0.5 + 0.5 * Math.sin(this.breath);
      const mid = ((look.body.top(look.gill.x) + look.body.bot(look.gill.x)) / 2) * TEX_W;
      this.place(this.gill, look.gill.x, mid, 0, this.gillSX * (0.7 + 0.6 * g), this.gill.scale.y);
      this.gill.alpha = 0.25 + 0.45 * g;
    }
    const [mx, my, ma, mf] = this.along(look.mouth[0], look.mouth[1] * TEX_W);
    this.mouth.position.set(mx - 2 * mf * Math.cos(ma), my - 2 * Math.sin(ma));

    if (this.chomp > 0) this.chomp = Math.max(0, this.chomp - dt * 3.5);
    const open = this.chomp > 0 ? Math.sin(Math.PI * this.chomp) : 0.12 * Math.max(0, Math.sin(this.breath));
    const ms = (Math.max(this.kit.half, 0.06) * TEX_W * 0.42) / 32;
    this.mouth.scale.set(ms * open * 0.8, ms * open);
    this.mouth.alpha = open > 0.05 ? 1 : 0;

    if (this.glow) this.glow.alpha = 0.75 + 0.25 * Math.sin(this.breath * 0.5);
    for (const sp of this.sparks) {
      sp.ph += dt * 1.3;
      const tw = Math.max(0, Math.sin(sp.ph * 2.1));
      sp.s.alpha = tw;
      // keep sparkles a constant on-screen size regardless of fish size
      sp.s.scale.set((tw * 0.45) / Math.max(0.02, this.scale));
      if (tw === 0 && Math.random() < 0.02) {
        sp.ox = (Math.random() - 0.5) * TEX_W * 0.9;
        sp.oy = (Math.random() - 0.5) * this.kit.half * 2.2 * TEX_W;
      }
      sp.s.position.set(sp.ox, sp.oy);
    }
  }

  destroy() {
    this.root.destroy({ children: true });
  }
}

/** Washed-out, greyish-green colours for a sick fish. */
function sickFilter(): ColorMatrixFilter {
  const f = new ColorMatrixFilter();
  f.saturate(-0.55, false);
  f.brightness(0.88, true);
  f.tint(0xd8e6cf, true);
  return f;
}
