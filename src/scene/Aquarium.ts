import { Application, Container, Graphics, MeshRope, Point, Sprite, Texture } from 'pixi.js';
import { pinchFor, type Pinch } from '../sim/feeding';
import type { GameState } from '../sim/state';
import {
  beamCanvas,
  bladeCanvas,
  bubbleCanvas,
  floorY,
  H,
  leafCanvas,
  moteCanvas,
  pelletCanvas,
  rockCanvas,
  sandCanvas,
  SURFACE,
  vignetteCanvas,
  W,
  waterCanvas,
} from './envTextures';
import { FishActor } from './FishActor';
import { MusselActor } from './MusselActor';
import { MossActor } from './MossActor';
import { SnailActor } from './SnailActor';
import { SPECIES } from '../sim/species';
import { rng } from './paint';

export interface SceneEvents {
  /** Player clicked the water while feeding mode is on. Return the pinch to drop, or null. */
  onSprinkle(x: number): Pinch | null;
  onEat(fishId: string, fullness: number): void;
  onSettle(servings: number): void;
  onPeck(fishId: string, servings: number): void;
  onHover(fishId: string | null, clientX: number, clientY: number): void;
  /** Player clicked an animal (outside feeding mode). */
  onTap(fishId: string): void;
}

interface Pellet {
  sprite: Sprite;
  x: number;
  y: number;
  float: number;
  sink: number;
  phase: number;
  fullness: number;
  servings: number;
}

interface Plant {
  rope: MeshRope;
  points: Point[];
  base: [number, number];
  height: number;
  phase: number;
  sway: number;
  lean: number;
}

interface Bubble {
  sprite: Sprite;
  vy: number;
  phase: number;
}

const HUNGRY = 90;

export class Aquarium {
  private app = new Application();
  private world = new Container();
  private layers = {
    water: new Container(),
    rays: new Container(),
    algae: new Container(),
    back: new Container(),
    sand: new Container(),
    moss: new Container(),
    crawl: new Container(),
    mid: new Container(),
    settled: new Container(),
    food: new Container(),
    fish: new Container(),
    front: new Container(),
    fx: new Container(),
  };
  private dirt = new Graphics();
  private surface = new Graphics();
  private beams: Sprite[] = [];
  private plants: Plant[] = [];
  private bubbles: Bubble[] = [];
  private motes: { s: Sprite; vx: number; vy: number; ph: number }[] = [];
  private actors = new Map<string, FishActor>();
  private mussels = new Map<string, MusselActor>();
  private snails = new Map<string, SnailActor>();
  private moss = new Map<string, MossActor>();
  /** Algae patch sprites on the glass, in the order they appear as algae thickens. */
  private patches: Sprite[] = [];
  private patchesShown = 0;
  private falling: Pellet[] = [];
  private settled: Sprite[] = [];
  private fading: Sprite[] = [];
  private tex!: { pellet: Texture; bubble: Texture; mote: Texture };
  private t = 0;
  private bubbleTimer = 0;
  private cleanliness = 100;
  private pelletUnit = 0.25;
  private hovered: string | null = null;
  private destroyed = false;
  private ready = false;
  private synced = false;
  feedMode = false;

  constructor(private host: HTMLElement, private ev: SceneEvents) {}

  async init() {
    await this.app.init({
      resizeTo: this.host,
      antialias: true,
      // the fish body shader is written for WebGL
      preference: 'webgl',
      backgroundColor: 0x061420,
      resolution: Math.min(2, window.devicePixelRatio || 1),
      autoDensity: true,
    });
    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }
    this.host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    for (const l of Object.values(this.layers)) this.world.addChild(l);
    this.tex = {
      pellet: Texture.from(pelletCanvas()),
      bubble: Texture.from(bubbleCanvas()),
      mote: Texture.from(moteCanvas()),
    };
    this.buildScenery();
    this.layout();
    this.app.renderer.on('resize', () => this.layout());

    const stage = this.app.stage;
    stage.eventMode = 'static';
    stage.hitArea = this.app.screen;
    stage.on('pointermove', (e) => this.pointer(e.global.x, e.global.y, e.clientX, e.clientY));
    stage.on('pointerleave', () => this.setHover(null, 0, 0));
    stage.on('pointertap', (e) => {
      const [x, y] = this.toWorld(e.global.x, e.global.y);
      if (x < 0 || x > W || y < 0 || y > H) return;
      if (!this.feedMode) {
        const id = this.pick(x, y);
        if (!id) return;
        this.actors.get(id)?.startle();
        this.mussels.get(id)?.gape();
        this.ev.onTap(id);
        return;
      }
      const pinch = this.ev.onSprinkle(x);
      if (pinch) this.dropPellets(x, pinch);
    });
    this.app.ticker.add((tk) => this.update(Math.min(0.05, tk.deltaMS / 1000)));
    this.ready = true;
    if (import.meta.env.DEV) (window as unknown as { __aquarium: Aquarium }).__aquarium = this;
  }

  /** Debug/inspection: fish positions in screen pixels. */
  fishScreenBoxes() {
    const s = this.world.scale.x;
    return [...this.actors.values()].map((a) => ({
      id: a.id,
      species: a.species,
      x: this.world.x + a.x * s,
      y: this.world.y + a.y * s,
      len: a.length * s,
      mode: a.mode,
      chomp: a.chomp,
      puff: a.puff,
    })).concat(
      [...this.snails.values()].map((m) => ({
        id: m.id,
        species: m.species,
        x: this.world.x + m.x * s,
        y: this.world.y + (m.y - 10 * m.scale) * s,
        len: 120 * m.scale * s,
        mode: m.mode as 'wander',
        chomp: 0,
        puff: 0,
      })),
      [...this.mussels.values()].map((m) => ({
        id: m.id,
        species: m.species,
        x: this.world.x + m.x * s,
        y: this.world.y + (m.y - 12 * m.scale) * s,
        len: 160 * m.scale * s,
        mode: 'wander' as const,
        chomp: 0,
        puff: 0,
      })),
    );
  }

  debugCounts() {
    return { falling: this.falling.length, settled: this.settled.length, algaePatches: this.patchesShown, moss: this.moss.size };
  }

  destroy() {
    this.destroyed = true;
    if (this.ready) this.app.destroy(true, { children: true });
  }

  private layout() {
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;
    const s = Math.min(sw / W, sh / H);
    this.world.scale.set(s);
    this.world.position.set((sw - W * s) / 2, (sh - H * s) / 2);
    this.app.stage.hitArea = this.app.screen;
  }

  private toWorld(gx: number, gy: number): [number, number] {
    const s = this.world.scale.x;
    return [(gx - this.world.x) / s, (gy - this.world.y) / s];
  }

  // ---------- scenery ----------

  private buildScenery() {
    const L = this.layers;
    const water = new Sprite(Texture.from(waterCanvas()));
    water.width = W;
    water.height = H;
    L.water.addChild(water);
    this.dirt.rect(0, 0, W, H).fill({ color: 0x5d6b2c });
    this.dirt.alpha = 0;
    L.water.addChild(this.dirt);

    const beam = Texture.from(beamCanvas());
    for (let i = 0; i < 6; i++) {
      const b = new Sprite(beam);
      b.anchor.set(0.5, 0);
      b.position.set(120 + i * 190, -40);
      b.width = 70 + (i % 3) * 40;
      b.height = 900;
      b.rotation = 0.38;
      b.blendMode = 'add';
      b.alpha = 0.08;
      this.beams.push(b);
      L.rays.addChild(b);
    }

    const r = rng(5);
    // far rocks
    const rocks: [number, number, number, number][] = [[230, 150, 90, 1], [820, 200, 120, 2], [1010, 110, 70, 3]];
    for (const [x, w, h, seed] of rocks) {
      const s = new Sprite(Texture.from(rockCanvas(seed, w, h)));
      s.anchor.set(0.5, 1);
      s.position.set(x, floorY(x) + 14);
      L.back.addChild(s);
    }

    const blades = [
      Texture.from(bladeCanvas('#1d5a30', '#4fae5a')),
      Texture.from(bladeCanvas('#26703a', '#7cc86a', 14)),
      Texture.from(bladeCanvas('#2a5a24', '#9ad06a', 12)),
    ];
    const leaves = [Texture.from(leafCanvas('#2a6a2c', '#6ac25a')), Texture.from(leafCanvas('#386a22', '#a0d070'))];

    // background grass: tall, darker, slow
    for (let i = 0; i < 46; i++) {
      const x = 20 + r() * (W - 40);
      if (x > 420 && x < 760 && r() < 0.7) continue; // keep an open swimming area
      this.addPlant(L.back, blades[i % 2], x, 220 + r() * 300, 0.55, r, 10);
    }
    // sword plants mid-ground
    for (const cx of [110, 1110, 640]) {
      const n = cx === 640 ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const leaf = this.addPlant(L.mid, leaves[i % 2], cx + (r() - 0.5) * 50, 110 + r() * 130, 0.9, r, 8);
        leaf.lean = (i - n / 2) * 0.12;
      }
    }
    // foreground grass on the edges
    for (let i = 0; i < 22; i++) {
      const x = i < 11 ? r() * 170 : W - r() * 170;
      this.addPlant(L.front, blades[2], x, 80 + r() * 140, 1, r, 8);
    }

    // algae patches: fixed spots on the back glass, shown as algae builds up
    const patchTex = Texture.from(algaeCanvas());
    const pr = rng(9);
    for (let i = 0; i < 40; i++) {
      const p = new Sprite(patchTex);
      p.anchor.set(0.5);
      p.position.set(50 + pr() * (W - 100), SURFACE + 50 + pr() * 520);
      p.scale.set(0.5 + pr() * 0.9, 0.4 + pr() * 0.7);
      p.rotation = pr() * Math.PI;
      p.alpha = 0;
      this.patches.push(p);
      L.algae.addChild(p);
    }

    const sand = sandCanvas();
    const sandSprite = new Sprite(Texture.from(sand.canvas));
    sandSprite.position.set(0, sand.top);
    L.sand.addChild(sandSprite);

    // floating motes give the water depth
    for (let i = 0; i < 40; i++) {
      const s = new Sprite(this.tex.mote);
      s.anchor.set(0.5);
      s.position.set(r() * W, SURFACE + r() * (600 - SURFACE));
      s.scale.set(0.3 + r() * 0.6);
      s.alpha = 0.15 + r() * 0.3;
      this.motes.push({ s, vx: (r() - 0.5) * 4, vy: (r() - 0.5) * 3, ph: r() * 10 });
      L.fx.addChild(s);
    }
    L.fx.addChild(this.surface);

    const vig = new Sprite(Texture.from(vignetteCanvas()));
    vig.width = W;
    vig.height = H;
    L.fx.addChild(vig);
  }

  private addPlant(layer: Container, tex: Texture, x: number, height: number, tint: number, r: () => number, n: number): Plant {
    const points = Array.from({ length: n }, () => new Point());
    const rope = new MeshRope({ texture: tex, points });
    const c = Math.round(255 * tint);
    rope.tint = (c << 16) | (c << 8) | c;
    const p: Plant = { rope, points, base: [x, floorY(x) + 10], height, phase: r() * 10, sway: 8 + r() * 14, lean: (r() - 0.5) * 0.4 };
    layer.addChild(rope);
    this.plants.push(p);
    return p;
  }

  private updatePlants() {
    for (const p of this.plants) {
      const n = p.points.length;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const sway = Math.sin(this.t * 0.7 + p.phase + u * 1.6) * p.sway * Math.pow(u, 1.4);
        p.points[i].set(p.base[0] + p.lean * p.height * u * u + sway, p.base[1] - p.height * u);
      }
    }
  }

  // ---------- state sync ----------

  sync(state: GameState) {
    if (!this.ready) return;
    this.cleanliness = state.tank.cleanliness;
    this.pelletUnit = pinchFor(state.fish.filter((f) => SPECIES[f.species].kind !== 'mussel').length).pelletServings;

    const ids = new Set(state.fish.map((f) => f.id));
    for (const map of [this.actors, this.mussels] as Map<string, { destroy(): void }>[]) {
      for (const [id, a] of map) {
        if (!ids.has(id)) {
          a.destroy();
          map.delete(id);
        }
      }
    }
    for (const [id, m] of this.snails) {
      if (!ids.has(id)) {
        m.destroy();
        this.snails.delete(id);
      }
    }
    const decorIds = new Set(state.decor.map((d) => d.id));
    for (const [id, m] of this.moss) {
      if (!decorIds.has(id)) {
        m.destroy();
        this.moss.delete(id);
      }
    }
    for (const d of state.decor) {
      let m = this.moss.get(d.id);
      if (!m) {
        const [x, y] = decorSlot(d.slot);
        m = new MossActor(d, x, y);
        this.layers.moss.addChild(m.root);
        this.moss.set(d.id, m);
      }
      m.sync(d);
    }
    this.patchesShown = Math.round((state.tank.algae / 100) * this.patches.length);

    for (const f of state.fish) {
      if (SPECIES[f.species].kind === 'snail') {
        let s = this.snails.get(f.id);
        if (!s) {
          const x = 150 + Math.random() * (W - 300);
          s = new SnailActor(f, x, floorY(x) - 2);
          this.layers.crawl.addChild(s.root);
          this.snails.set(f.id, s);
        }
        s.sync(f);
        continue;
      }
      if (SPECIES[f.species].kind === 'mussel') {
        let m = this.mussels.get(f.id);
        if (!m) {
          m = new MusselActor(f, W);
          this.layers.fish.addChild(m.root);
          this.mussels.set(f.id, m);
        }
        m.sync(f);
        continue;
      }
      let a = this.actors.get(f.id);
      if (!a) {
        // newly bought fish drop in from the surface; fish from a save start anywhere
        const fresh = this.synced && state.lastTick - f.bornAt < 5000;
        a = new FishActor(f, 200 + Math.random() * (W - 400), fresh ? SURFACE + 30 : 150 + Math.random() * 350);
        this.pickTarget(a);
        this.layers.fish.addChild(a.root);
        this.actors.set(f.id, a);
      }
      a.sync(f);
    }
    this.synced = true;
    // big fish behind small ones
    this.layers.fish.children.sort((p, q) => q.scale.y - p.scale.y);

    // settled pellets follow the leftover food in the save
    const want = Math.min(50, Math.round(state.tank.leftoverFood / this.pelletUnit));
    // rotted / cleaned-up food fades away, oldest first
    while (this.settled.length > want) this.fading.push(this.settled.shift()!);
    while (this.settled.length < want) this.addSettled(120 + Math.random() * (W - 240));
  }

  private addSettled(x: number) {
    const s = new Sprite(this.tex.pellet);
    s.anchor.set(0.5);
    s.scale.set(0.3);
    s.tint = 0xb8a088;
    s.position.set(x, floorY(x) + 2 + Math.random() * 4);
    s.rotation = Math.random() * 3;
    this.layers.settled.addChild(s);
    this.settled.push(s);
  }

  // ---------- food ----------

  dropPellets(x: number, pinch: Pinch) {
    for (let i = 0; i < pinch.pellets; i++) {
      const s = new Sprite(this.tex.pellet);
      s.anchor.set(0.5);
      s.scale.set(0.3 + Math.random() * 0.08);
      const p: Pellet = {
        sprite: s,
        x: x + (Math.random() - 0.5) * 50,
        y: SURFACE + Math.random() * 4,
        float: 1 + Math.random() * 2,
        sink: 16 + Math.random() * 12,
        phase: Math.random() * 10,
        fullness: pinch.pelletFullness,
        servings: pinch.pelletServings,
      };
      this.layers.food.addChild(s);
      this.falling.push(p);
    }
  }

  private updatePellets(dt: number) {
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const s = this.fading[i];
      s.alpha -= dt / 1.5;
      s.scale.set(s.scale.x * (1 - dt * 0.3));
      if (s.alpha <= 0) {
        s.destroy();
        this.fading.splice(i, 1);
      }
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const p = this.falling[i];
      if (p.float > 0) {
        p.float -= dt;
        p.y = SURFACE + 2 + Math.sin(this.t * 3 + p.phase) * 1.5;
        p.x += Math.sin(this.t * 0.8 + p.phase) * 4 * dt;
      } else {
        p.sink = Math.min(p.sink + dt * 4, 30);
        p.y += p.sink * dt;
        p.x += Math.sin(this.t * 1.6 + p.phase) * 10 * dt;
      }
      p.sprite.position.set(p.x, p.y);
      p.sprite.rotation = Math.sin(this.t * 2 + p.phase) * 0.6;
      if (p.y >= floorY(p.x)) {
        p.sprite.destroy();
        this.falling.splice(i, 1);
        this.addSettled(p.x);
        this.ev.onSettle(p.servings);
      }
    }
  }

  // ---------- fish behaviour ----------

  private zone(a: FishActor): [number, number] {
    if (a.sp.bottom) return [600, 625];
    if (a.sp.kind === 'seahorse') return [260, 540];
    return [SURFACE + 40, 560];
  }

  private pickTarget(a: FishActor) {
    const [y0, y1] = this.zone(a);
    const m = 40 + a.length / 2;
    if (a.sp.schooling) {
      // follow the school: aim near the first fish of the same species
      const leader = [...this.actors.values()].find((o) => o.species === a.species && o !== a);
      if (leader && Math.random() < 0.8) {
        a.tx = Math.max(m, Math.min(W - m, leader.tx + (Math.random() - 0.5) * 140));
        a.ty = Math.max(y0, Math.min(y1, leader.ty + (Math.random() - 0.5) * 80));
        a.modeUntil = this.t + 3 + Math.random() * 3;
        return;
      }
    }
    a.tx = m + Math.random() * (W - 2 * m);
    a.ty = y0 + Math.random() * (y1 - y0);
    a.modeUntil = this.t + 4 + Math.random() * 6;
  }

  private nearestFalling(a: FishActor, maxDist: number, minY = 0) {
    const [mx, my] = a.mouthWorld();
    let best: Pellet | null = null;
    let bd = maxDist;
    for (const p of this.falling) {
      if (p.y < SURFACE + 3 || p.y < minY) continue;
      const d = Math.hypot(p.x - mx, p.y - my);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  private nearestSettled(a: FishActor) {
    const [mx, my] = a.mouthWorld();
    let best = -1;
    let bd = Infinity;
    this.settled.forEach((s, i) => {
      const d = Math.hypot(s.x - mx, s.y - my);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  private think(a: FishActor) {
    const hungry = a.fullness < HUNGRY;
    const reach = Math.max(9, a.length * 0.12);
    const m = a.kit.look.motion;
    let speed = m.speed;
    let accel = 1.6;

    if (hungry) {
      const food = a.sp.bottom ? this.nearestFalling(a, 160, 470) : this.nearestFalling(a, 420);
      if (food) {
        a.mode = 'chase';
        const [mx, my] = a.mouthWorld();
        a.tx = food.x - (mx - a.x);
        a.ty = food.y - (my - a.y);
        speed = Math.max(70, m.speed * 2.4);
        accel = 4;
        if (Math.hypot(food.x - mx, food.y - my) < reach) {
          a.chomp = 1;
          food.sprite.destroy();
          this.falling.splice(this.falling.indexOf(food), 1);
          this.ev.onEat(a.id, food.fullness);
        }
        return { speed, accel };
      }
      if (a.sp.bottom && this.settled.length) {
        const i = this.nearestSettled(a);
        const s = this.settled[i];
        const [mx, my] = a.mouthWorld();
        a.tx = s.x - (mx - a.x);
        a.ty = s.y - 4 - (my - a.y);
        const d = Math.hypot(s.x - mx, s.y - my);
        if (d < reach + 6) {
          a.mode = 'peck';
          if (a.chomp === 0 && this.t > a.modeUntil) {
            a.chomp = 1;
            a.modeUntil = this.t + 0.7;
            s.destroy();
            this.settled.splice(i, 1);
            this.ev.onPeck(a.id, this.pelletUnit);
          }
          return { speed: 6, accel: 3 };
        }
        a.mode = 'chase';
        return { speed: m.speed * 1.6, accel: 2.5 };
      }
    }

    if (a.mode === 'chase' || a.mode === 'peck') {
      a.mode = 'wander';
      this.pickTarget(a);
    }
    const dist = Math.hypot(a.tx - a.x, a.ty - a.y);
    if (a.mode === 'rest') {
      speed = 0;
      if (this.t > a.modeUntil) {
        a.mode = 'wander';
        this.pickTarget(a);
      }
    } else if (dist < 15 || this.t > a.modeUntil) {
      if (Math.random() < (a.sick ? 0.65 : 0.3)) {
        a.mode = 'rest';
        a.modeUntil = this.t + 1.5 + Math.random() * 3;
      } else this.pickTarget(a);
    }
    // ease in near the target; sick fish drag themselves along
    speed *= Math.min(1, dist / 60) * 0.8 + 0.2;
    if (a.sick) speed *= 0.5;
    return { speed, accel };
  }

  private updateFish(dt: number) {
    for (const a of this.actors.values()) {
      const { speed, accel } = this.think(a);
      const dx = a.tx - a.x;
      const dy = a.ty - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, dt * accel);
      a.vx += ((dx / d) * speed - a.vx) * k;
      a.vy += ((dy / d) * speed * 0.7 - a.vy) * k;
      // fish can't swim backwards: turning around happens through the flip
      if (Math.abs(a.vx) > 6 && Math.sign(a.vx) !== a.facing) a.facing = a.vx > 0 ? 1 : -1;
      else if (a.mode === 'chase' && Math.abs(dx) > 4 && Math.sign(dx) !== a.facing) a.facing = dx > 0 ? 1 : -1;
      if (Math.abs(a.face) < 0.95) {
        a.vx *= 1 - Math.min(1, dt * 3); // slow down while turning
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      const [y0, y1] = this.zone(a);
      a.y = Math.max(y0 - 30, Math.min(Math.max(y1, floorY(a.x) - 12), a.y));
      a.x = Math.max(10, Math.min(W - 10, a.x));
      a.animate(dt);
    }
    for (const m of this.mussels.values()) m.animate(dt);
    for (const m of this.moss.values()) m.animate(dt);
    this.updateSnails(dt);
    // algae patches fade in/out to match the sim
    this.patches.forEach((p, i) => {
      const want = i < this.patchesShown ? 0.55 : 0;
      p.alpha += (want - p.alpha) * Math.min(1, dt * 0.8);
    });
  }

  // ---------- snails ----------

  private snailTarget(s: SnailActor) {
    s.mode = 'wander';
    s.target = -1;
    s.until = this.t + 20;
    if (s.fullness < HUNGRY && this.settled.length) {
      const [mx, my] = s.mouthWorld();
      let best = 0;
      this.settled.forEach((p, i) => {
        if (Math.hypot(p.x - mx, p.y - my) < Math.hypot(this.settled[best].x - mx, this.settled[best].y - my)) best = i;
      });
      s.mode = 'eat';
      s.target = best;
      s.tx = this.settled[best].x;
      s.ty = this.settled[best].y;
      return;
    }
    const visible = this.patches.slice(0, this.patchesShown);
    if (visible.length && Math.random() < 0.85) {
      const near = [...visible].sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)).slice(0, 3);
      const p = near[Math.floor(Math.random() * near.length)];
      s.mode = 'graze';
      s.target = this.patches.indexOf(p);
      s.tx = p.x;
      s.ty = p.y;
      return;
    }
    // otherwise roam: along the gravel or up the glass
    s.tx = 100 + Math.random() * (W - 200);
    s.ty = Math.random() < 0.5 ? floorY(s.tx) - 2 : 180 + Math.random() * 400;
  }

  private updateSnails(dt: number) {
    for (const s of this.snails.values()) {
      if (s.target === -1 && s.mode === 'wander' && (this.t > s.until || Math.hypot(s.tx - s.x, s.ty - s.y) < 3)) this.snailTarget(s);
      const arrived = s.crawl(dt);
      if (arrived && s.mode === 'eat') {
        const p = this.settled[s.target];
        if (p && Math.hypot(p.x - s.x, p.y - s.y) < 12) {
          p.destroy();
          this.settled.splice(s.target, 1);
          this.ev.onPeck(s.id, this.pelletUnit);
        }
        s.mode = 'wander';
        s.target = -1;
        s.until = this.t + 2; // pause to chew
        s.tx = s.x;
        s.ty = s.y;
      } else if (arrived && s.mode === 'graze') {
        // sit and rasp for a while, then move on
        if (s.until > this.t + 8) s.until = this.t + 4 + Math.random() * 4;
        if (this.t > s.until) {
          s.mode = 'wander';
          s.target = -1;
        }
      } else if (s.mode !== 'wander' && this.t > s.until) {
        s.mode = 'wander';
        s.target = -1;
      }
      s.animate(dt);
    }
  }

  // ---------- ambience ----------

  private updateAmbience(dt: number) {
    const t = this.t;
    this.beams.forEach((b, i) => {
      b.alpha = (0.05 + 0.05 * Math.sin(t * 0.25 + i * 1.7)) * (0.4 + (0.6 * this.cleanliness) / 100);
      b.x = 120 + i * 190 + Math.sin(t * 0.1 + i) * 30;
    });
    this.dirt.alpha = Math.min(0.5, ((100 - this.cleanliness) / 100) * 0.55);

    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0) {
      this.bubbleTimer = 0.12 + Math.random() * 0.25;
      const fromStone = Math.random() < 0.75;
      const x = fromStone ? 1040 + Math.random() * 14 : 100 + Math.random() * (W - 200);
      const s = new Sprite(this.tex.bubble);
      s.anchor.set(0.5);
      const size = fromStone ? 0.15 + Math.random() * 0.25 : 0.1 + Math.random() * 0.12;
      s.scale.set(size);
      s.position.set(x, floorY(x) - 4);
      s.alpha = 0.8;
      this.layers.fx.addChildAt(s, 0);
      this.bubbles.push({ sprite: s, vy: 40 + size * 140, phase: Math.random() * 10 });
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.sprite.y -= b.vy * dt;
      b.sprite.x += Math.sin(t * 5 + b.phase) * 18 * dt;
      b.sprite.scale.set(b.sprite.scale.x * (1 + dt * 0.08));
      if (b.sprite.y < SURFACE + 2) {
        b.sprite.destroy();
        this.bubbles.splice(i, 1);
      }
    }

    for (const m of this.motes) {
      m.s.x += (m.vx + Math.sin(t * 0.3 + m.ph) * 3) * dt;
      m.s.y += (m.vy + Math.cos(t * 0.25 + m.ph) * 2) * dt;
      if (m.s.x < 0) m.s.x = W;
      if (m.s.x > W) m.s.x = 0;
      if (m.s.y < SURFACE) m.s.y = 600;
      if (m.s.y > 600) m.s.y = SURFACE;
    }

    // surface: bright band with a moving wave line
    const g = this.surface;
    g.clear();
    g.moveTo(0, 0);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, SURFACE + Math.sin(x * 0.02 + t * 1.4) * 2.5 + Math.sin(x * 0.051 - t) * 1.5);
    g.lineTo(W, 0).closePath().fill({ color: 0xdffaff, alpha: 0.18 });
    g.moveTo(0, SURFACE);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, SURFACE + Math.sin(x * 0.02 + t * 1.4) * 2.5 + Math.sin(x * 0.051 - t) * 1.5);
    g.stroke({ width: 2, color: 0xffffff, alpha: 0.45 });
  }

  private update(dt: number) {
    this.t += dt;
    this.updatePlants();
    this.updatePellets(dt);
    this.updateFish(dt);
    this.updateAmbience(dt);
    const h = this.hovered;
    if (h && !this.actors.has(h) && !this.mussels.has(h) && !this.snails.has(h) && !this.moss.has(h)) this.setHover(null, 0, 0);
  }

  // ---------- hover ----------

  /** Topmost animal under world point (x, y). */
  private pick(x: number, y: number): string | null {
    const list = this.layers.fish.children;
    const all = [...this.actors.values(), ...this.mussels.values()];
    for (let i = list.length - 1; i >= 0; i--) {
      for (const a of all) if (a.root === list[i] && a.hit(x, y)) return a.id;
    }
    for (const s of this.snails.values()) if (s.hit(x, y)) return s.id;
    for (const m of this.moss.values()) if (m.hit(x, y)) return m.id;
    return null;
  }

  private pointer(gx: number, gy: number, cx: number, cy: number) {
    const [x, y] = this.toWorld(gx, gy);
    this.setHover(this.pick(x, y), cx, cy);
  }

  private setHover(id: string | null, cx: number, cy: number) {
    this.hovered = id;
    this.host.style.cursor = this.feedMode ? 'crosshair' : id ? 'pointer' : 'default';
    this.ev.onHover(id, cx, cy);
  }
}

/** Where decor slot `i` sits: on top of the three rocks, then on open gravel. */
export function decorSlot(i: number): [number, number] {
  const rocks: [number, number][] = [[230, 90], [820, 120], [1010, 70]];
  if (i < rocks.length) {
    const [x, h] = rocks[i];
    return [x, floorY(x) + 14 - h * 0.82];
  }
  const x = [420, 580, 940][(i - rocks.length) % 3];
  return [x, floorY(x) + 4];
}

/** A soft, blotchy patch of green algae. */
function algaeCanvas() {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d')!;
  const r = rng(13);
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.pow(r(), 0.6) * 38;
    const gr = g.createRadialGradient(48 + Math.cos(a) * d, 48 + Math.sin(a) * d, 0, 48 + Math.cos(a) * d, 48 + Math.sin(a) * d, 8 + r() * 10);
    const col = r() > 0.4 ? '74,140,58' : '110,150,60';
    gr.addColorStop(0, `rgba(${col},0.55)`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 96);
  }
  return c;
}
