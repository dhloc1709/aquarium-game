/**
 * Procedural fish painter. A look is described in "fish units": x runs from 0 (tail tip) to
 * 1 (snout), y is in the same units with +y down and 0 on the spine. The painter renders it to
 * a canvas laid out for a MeshRope: x maps to the rope, the spine sits on the vertical centre.
 */
export type Pt = [number, number];

export interface Body {
  outline: Pt[];
  top(x: number): number;
  bot(x: number): number;
  px: number;
  ph: number;
}

export interface BodyOpts {
  /** Peduncle (tail base) x and half-height. */
  px: number;
  ph: number;
  /** Max half-depth above and below the spine. */
  top: number;
  bot: number;
  /** Position of max depth (0 = peduncle, 1 = snout). */
  tm?: number;
  /** Exponents: <1 makes the back / head fuller and blunter. */
  pb?: number;
  pf?: number;
  /** Mouth sits this far below the spine. */
  snoutY?: number;
  /** Long tube snout starting at t0 with half-height h. */
  tube?: { t0: number; h: number };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function body(o: BodyOpts): Body {
  const tm = o.tm ?? 0.45;
  const pb = o.pb ?? 0.8;
  const pf = o.pf ?? 0.7;
  const shape = (t: number, H: number) => {
    if (t <= tm) return o.ph + (H - o.ph) * Math.pow(Math.sin((Math.PI / 2) * (t / tm)), pb);
    return H * Math.pow(Math.max(0, Math.cos((Math.PI / 2) * ((t - tm) / (1 - tm)))), pf);
  };
  const h = (t: number, H: number) => {
    const tube = o.tube;
    if (!tube) return shape(t, H);
    if (t < tube.t0) return Math.max(tube.h, shape(t / tube.t0, H));
    return tube.h * (1 - Math.pow((t - tube.t0) / (1 - tube.t0), 6));
  };
  const c = (t: number) => (o.snoutY ?? 0) * t * t * t;
  const xOf = (t: number) => o.px + t * (1 - o.px);
  const tOf = (x: number) => clamp((x - o.px) / (1 - o.px), 0, 1);

  const N = 28;
  const outline: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    outline.push([xOf(t), c(t) - h(t, o.top)]);
  }
  for (let i = N - 1; i >= 0; i--) {
    const t = i / N;
    outline.push([xOf(t), c(t) + h(t, o.bot)]);
  }
  return {
    outline,
    top: (x) => c(tOf(x)) - h(tOf(x), o.top),
    bot: (x) => c(tOf(x)) + h(tOf(x), o.bot),
    px: o.px,
    ph: o.ph,
  };
}

export interface Fin {
  pts: Pt[];
  /** Ray bases and tips. */
  rays: [Pt, Pt][];
  color: string;
  alpha: number;
  edge?: string;
  edgeWidth?: number;
  rayColor?: string;
  /** Spines thicker than the membrane, e.g. lionfish. */
  spiny?: boolean;
  front?: boolean;
  pattern?: (g: CanvasRenderingContext2D) => void;
}

export interface FinOpts {
  color: string;
  alpha?: number;
  rays?: number;
  edge?: string;
  edgeWidth?: number;
  rayColor?: string;
  spiny?: boolean;
  front?: boolean;
  pattern?: (g: CanvasRenderingContext2D) => void;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function alongPolyline(pts: Pt[], t: number): Pt {
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lens.push(l);
    total += l;
  }
  let d = t * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) return lerpPt(pts[i], pts[i + 1], lens[i] ? clamp(d / lens[i], 0, 1) : 0);
    d -= lens[i];
  }
  return pts[pts.length - 1];
}

/** A fin between base points b0 and b1, with its outer edge running from near b0 to near b1. */
export function fin(b0: Pt, b1: Pt, edge: Pt[], o: FinOpts): Fin {
  const n = o.rays ?? 8;
  const rays: [Pt, Pt][] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : 0.05 + (0.9 * i) / (n - 1);
    rays.push([lerpPt(b0, b1, t), alongPolyline(edge, t)]);
  }
  return {
    pts: [b0, ...edge, b1],
    rays,
    color: o.color,
    alpha: o.alpha ?? 0.4,
    edge: o.edge,
    edgeWidth: o.edgeWidth,
    rayColor: o.rayColor,
    spiny: o.spiny,
    front: o.front,
    pattern: o.pattern,
  };
}

/**
 * Fin on the back ('top') or belly ('bot') from x=xa (front) to x=xb (back). `prof` is a list of
 * [t, h]: t=0 at xa, t=1 at xb (may overshoot to trail behind), h = height off the body.
 */
export function bodyFin(b: Body, side: 'top' | 'bot', xa: number, xb: number, prof: Pt[], o: FinOpts): Fin {
  const base = side === 'top' ? b.top : b.bot;
  const s = side === 'top' ? -1 : 1;
  const inset = 0.012;
  const edge: Pt[] = prof.map(([t, hh]) => {
    const x = xa + (xb - xa) * t;
    return [x, base(clamp(x, b.px, 1)) + s * hh];
  });
  return fin([xa, base(xa) - s * inset], [xb, base(xb) - s * inset], edge, o);
}

export type TailKind = 'fork' | 'lunate' | 'round' | 'fan' | 'truncate';

export function tail(b: Body, kind: TailKind, len: number, spread: number, o: FinOpts): Fin {
  const x0 = b.px + 0.015;
  const ph = b.ph;
  const xe = b.px - len;
  let edge: Pt[];
  switch (kind) {
    case 'fork':
      edge = [[xe + len * 0.15, -spread * 0.8], [xe, -spread], [b.px - len * 0.4, 0], [xe, spread], [xe + len * 0.15, spread * 0.8]];
      break;
    case 'lunate':
      edge = [[xe + len * 0.35, -spread * 0.7], [xe, -spread], [xe + len * 0.35, -spread * 0.35], [xe + len * 0.45, 0], [xe + len * 0.35, spread * 0.35], [xe, spread], [xe + len * 0.35, spread * 0.7]];
      break;
    case 'round':
      edge = Array.from({ length: 9 }, (_, i): Pt => {
        const a = -Math.PI / 2 + (Math.PI * i) / 8;
        return [b.px - len * 0.15 - (len * 0.85) * Math.cos(a), spread * Math.sin(a)];
      });
      break;
    case 'fan':
      edge = Array.from({ length: 11 }, (_, i): Pt => {
        const a = -Math.PI / 2 + (Math.PI * i) / 10;
        return [b.px - len * 0.35 - len * 0.65 * Math.pow(Math.cos(a), 0.6), spread * Math.sin(a) * (0.85 + 0.15 * Math.cos(a))];
      });
      break;
    case 'truncate':
      edge = [[xe + len * 0.1, -spread * 0.95], [xe, -spread * 0.8], [xe - len * 0.03, 0], [xe, spread * 0.8], [xe + len * 0.1, spread * 0.95]];
      break;
  }
  return fin([x0, -ph * 0.9], [x0, ph * 0.9], edge, { rays: 12, ...o });
}

export interface PecOpts {
  len: number;
  w: number;
  color: string;
  alpha?: number;
  rays?: number;
  edge?: string;
  rayColor?: string;
  /** Pattern of spots/bands drawn on the fin. */
  pattern?: (g: CanvasRenderingContext2D) => void;
}

export interface Motion {
  /** Max lateral bend angle (radians) at the tail. */
  amp: number;
  /** Front fraction of the body that stays stiff. */
  stiff: number;
  /** Waves along the body. */
  wave: number;
  /** Tail beats per second while cruising. */
  freq: number;
  /** Cruise speed, world px/s. */
  speed: number;
  /** How much of the bend shows as up/down movement in side view. */
  vfac?: number;
}

export interface Look {
  body: Body;
  base: [string, string];
  fins: Fin[];
  pattern?: (g: CanvasRenderingContext2D, b: Body) => void;
  over?: (g: CanvasRenderingContext2D, b: Body) => void;
  eye: { x: number; y: number; r: number; iris?: string };
  scales?: { size: number; color?: string; alpha?: number };
  pec?: PecOpts & { x: number; y: number; angle?: number };
  gill?: { x: number; h: number };
  mouth: Pt;
  motion: Motion;
  /** Extra fins that flutter fast (seahorse dorsal, shrimp swimmerets); same placement as `pec`. */
  flutter?: (PecOpts & { x: number; y: number; angle?: number })[];
  /** Spine shape: ordinary swimmer, or an upright seahorse with a curled tail. */
  spine?: 'fish' | 'seahorse';
  /** Texture length per cm of body size (seahorse spines are longer than their height). */
  lengthFactor?: number;
  /** Puffers inflate when startled. */
  puffer?: boolean;
}

// ---------- canvas helpers (all in fish units once the transform is set) ----------

export function rgba(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export function smoothPath(g: CanvasRenderingContext2D, pts: Pt[], closed = true, k = 1) {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  g.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    g.bezierCurveTo(
      p1[0] + ((p2[0] - p0[0]) / 6) * k,
      p1[1] + ((p2[1] - p0[1]) / 6) * k,
      p2[0] - ((p3[0] - p1[0]) / 6) * k,
      p2[1] - ((p3[1] - p1[1]) / 6) * k,
      p2[0],
      p2[1],
    );
  }
  if (closed) g.closePath();
}

export function blob(g: CanvasRenderingContext2D, pts: Pt[], fill: string, blur = 0) {
  g.save();
  if (blur) g.filter = `blur(${blur * g.getTransform().a}px)`;
  g.beginPath();
  smoothPath(g, pts);
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

export function line(g: CanvasRenderingContext2D, pts: Pt[], w: number, color: string, blur = 0) {
  g.save();
  if (blur) g.filter = `blur(${blur * g.getTransform().a}px)`;
  g.beginPath();
  smoothPath(g, pts, false);
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.stroke();
  g.restore();
}

export function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient, ring?: string, ringW = r * 0.35) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  if (ring) {
    g.lineWidth = ringW;
    g.strokeStyle = ring;
    g.stroke();
  }
  g.fillStyle = fill;
  g.fill();
}

/** Vertical band from top to bottom of the body: centre x at the top and at the bottom. */
export function band(g: CanvasRenderingContext2D, xTop: number, xBot: number, w: number, fill: string, bulge = 0) {
  const mid = (xTop + xBot) / 2 + bulge;
  blob(g, [
    [xTop - w / 2, -0.6],
    [mid - w / 2, 0],
    [xBot - w / 2, 0.6],
    [xBot + w / 2, 0.6],
    [mid + w / 2, 0],
    [xTop + w / 2, -0.6],
  ], fill);
}

/** Deterministic PRNG so every fish of a species looks the same. */
export function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mottle(g: CanvasRenderingContext2D, b: Body, seed: number, n: number, r: [number, number], colors: string[], blur = 0) {
  const rand = rng(seed);
  g.save();
  if (blur) g.filter = `blur(${blur * g.getTransform().a}px)`;
  for (let i = 0; i < n; i++) {
    const x = b.px + rand() * (1 - b.px);
    const y = b.top(x) + rand() * (b.bot(x) - b.top(x));
    g.beginPath();
    g.ellipse(x, y, r[0] + rand() * (r[1] - r[0]), (r[0] + rand() * (r[1] - r[0])) * 0.8, rand() * 3, 0, Math.PI * 2);
    g.fillStyle = colors[i % colors.length];
    g.fill();
  }
  g.restore();
}

// ---------- rendering ----------

export const TEX_W = 640;

function bounds(look: Look) {
  let m = 0;
  for (const p of look.body.outline) m = Math.max(m, Math.abs(p[1]));
  for (const f of look.fins) for (const p of f.pts) m = Math.max(m, Math.abs(p[1]));
  return m + 0.03;
}

function drawFin(g: CanvasRenderingContext2D, f: Fin) {
  g.save();
  g.beginPath();
  smoothPath(g, f.pts, true, 0.7);
  const cx = f.rays.reduce((s, r) => s + r[0][0], 0) / f.rays.length;
  const cy = f.rays.reduce((s, r) => s + r[0][1], 0) / f.rays.length;
  const ex = f.rays.reduce((s, r) => s + r[1][0], 0) / f.rays.length;
  const ey = f.rays.reduce((s, r) => s + r[1][1], 0) / f.rays.length;
  const gr = g.createLinearGradient(cx, cy, ex, ey);
  gr.addColorStop(0, rgba(f.color, Math.min(1, f.alpha * 1.4)));
  gr.addColorStop(1, rgba(f.color, f.alpha * 0.55));
  g.fillStyle = gr;
  g.fill();
  g.clip();
  f.pattern?.(g);
  // rays
  for (const [a, b] of f.rays) {
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.05, (a[1] + b[1]) / 2, b[0], b[1]);
    g.lineWidth = f.spiny ? 0.009 : 0.0035;
    g.strokeStyle = f.rayColor ?? rgba('#ffffff', 0.35);
    g.stroke();
  }
  g.restore();
  if (f.edge) {
    g.save();
    g.beginPath();
    smoothPath(g, f.pts, true, 0.7);
    g.clip();
    g.beginPath();
    smoothPath(g, f.pts, true, 0.7);
    g.lineWidth = f.edgeWidth ?? 0.012;
    g.strokeStyle = f.edge;
    g.stroke();
    g.restore();
  }
}

function bodyPath(g: CanvasRenderingContext2D, b: Body) {
  g.beginPath();
  smoothPath(g, b.outline);
}

function drawScales(g: CanvasRenderingContext2D, b: Body, s: NonNullable<Look['scales']>) {
  const size = s.size;
  const light = s.color ?? '#ffffff';
  const a = s.alpha ?? 0.1;
  g.lineWidth = size * 0.12;
  for (let row = 0, y = -0.5; y < 0.5; y += size * 0.6, row++) {
    for (let x = b.px + (row % 2) * size * 0.5; x < 0.84; x += size) {
      if (y < b.top(x) - size || y > b.bot(x) + size) continue;
      g.beginPath();
      g.arc(x, y, size * 0.55, -Math.PI / 2, Math.PI / 2);
      g.strokeStyle = rgba(light, a);
      g.stroke();
      g.beginPath();
      g.arc(x + size * 0.07, y, size * 0.55, -Math.PI / 2.5, Math.PI / 2.5);
      g.strokeStyle = rgba('#000000', a * 0.6);
      g.stroke();
    }
  }
}

function drawEye(g: CanvasRenderingContext2D, e: Look['eye']) {
  const { x, y, r } = e;
  dot(g, x, y, r * 1.15, 'rgba(0,0,0,0.25)');
  const ir = g.createRadialGradient(x - r * 0.2, y - r * 0.3, r * 0.1, x, y, r);
  ir.addColorStop(0, e.iris ?? '#d9c98a');
  ir.addColorStop(1, rgba('#000000', 0.6));
  dot(g, x, y, r, '#000');
  dot(g, x, y, r * 0.98, ir);
  dot(g, x + r * 0.05, y, r * 0.55, '#080808');
  // corneal highlight
  const hl = g.createRadialGradient(x + r * 0.25, y - r * 0.35, 0, x + r * 0.25, y - r * 0.35, r * 0.45);
  hl.addColorStop(0, 'rgba(255,255,255,0.95)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  dot(g, x + r * 0.25, y - r * 0.35, r * 0.45, hl);
  dot(g, x - r * 0.3, y + r * 0.35, r * 0.12, 'rgba(255,255,255,0.5)');
}

function shade(g: CanvasRenderingContext2D, look: Look) {
  const b = look.body;
  let topY = 0, botY = 0;
  for (const p of b.outline) {
    topY = Math.min(topY, p[1]);
    botY = Math.max(botY, p[1]);
  }
  // volume: dark back, soft lit flank, shaded belly
  const v = g.createLinearGradient(0, topY, 0, botY);
  v.addColorStop(0, 'rgba(0,0,0,0.38)');
  v.addColorStop(0.3, 'rgba(0,0,0,0.05)');
  v.addColorStop(0.5, 'rgba(255,255,255,0.10)');
  v.addColorStop(0.8, 'rgba(0,0,0,0.0)');
  v.addColorStop(1, 'rgba(0,0,0,0.30)');
  g.fillStyle = v;
  g.fillRect(0, topY, 1, botY - topY);
  // tail end a bit darker
  const hgr = g.createLinearGradient(b.px, 0, b.px + 0.35, 0);
  hgr.addColorStop(0, 'rgba(0,0,0,0.18)');
  hgr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hgr;
  g.fillRect(b.px - 0.02, topY, 0.4, botY - topY);
  // highlight on the upper flank
  const hx = b.px + (1 - b.px) * 0.62;
  const hy = topY * 0.45;
  const rad = (botY - topY) * 0.7;
  const hl = g.createRadialGradient(hx, hy, 0, hx, hy, rad);
  hl.addColorStop(0, 'rgba(255,255,255,0.28)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  g.fillRect(hx - rad, hy - rad, rad * 2, rad * 2);
  // rim shadow (inner stroke)
  bodyPath(g, b);
  g.lineWidth = 0.02;
  g.strokeStyle = 'rgba(0,0,0,0.28)';
  g.stroke();
  if (look.gill) {
    const { x, h } = look.gill;
    const cy = (b.top(x) + b.bot(x)) / 2;
    g.beginPath();
    g.ellipse(x - h * 0.35, cy, h * 0.45, h, 0, -Math.PI / 2.6, Math.PI / 2.6);
    g.lineWidth = 0.008;
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.stroke();
    g.beginPath();
    g.ellipse(x - h * 0.35 - 0.006, cy, h * 0.45, h, 0, -Math.PI / 3, Math.PI / 3);
    g.lineWidth = 0.004;
    g.strokeStyle = 'rgba(255,255,255,0.2)';
    g.stroke();
  }
}

export interface Painted {
  canvas: HTMLCanvasElement;
  /** Half-height in fish units (texture height = 2 * half * TEX_W). */
  half: number;
}

export function paintLook(look: Look, texW = TEX_W): Painted {
  const half = bounds(look);
  const c = document.createElement('canvas');
  c.width = texW;
  c.height = Math.ceil(half * 2 * texW);
  const g = c.getContext('2d')!;
  g.setTransform(texW, 0, 0, texW, 0, c.height / 2);

  for (const f of look.fins) if (!f.front) drawFin(g, f);

  const b = look.body;
  let topY = 0, botY = 0;
  for (const p of b.outline) {
    topY = Math.min(topY, p[1]);
    botY = Math.max(botY, p[1]);
  }
  g.save();
  bodyPath(g, b);
  g.clip();
  const base = g.createLinearGradient(0, topY, 0, botY);
  base.addColorStop(0, look.base[0]);
  base.addColorStop(1, look.base[1]);
  g.fillStyle = base;
  g.fillRect(0, topY, 1, botY - topY);
  look.pattern?.(g, b);
  drawScales(g, b, look.scales ?? { size: 0.035 });
  shade(g, look);
  g.restore();

  look.over?.(g, b);
  for (const f of look.fins) if (f.front) drawFin(g, f);
  drawEye(g, look.eye);
  return { canvas: c, half };
}

/** Pectoral fin canvas: pivot at the right-centre, fin sweeping back (to the left). */
export function paintPec(p: PecOpts, texW = TEX_W): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(p.len * texW) + 4;
  c.height = Math.ceil(p.w * texW) + 4;
  const g = c.getContext('2d')!;
  g.setTransform(texW, 0, 0, texW, c.width - 2, c.height / 2);
  const edge: Pt[] = Array.from({ length: 9 }, (_, i): Pt => {
    const a = -Math.PI / 2 + (Math.PI * i) / 8;
    return [-p.len * (0.55 + 0.45 * Math.cos(a)), (p.w / 2) * Math.sin(a) * 0.95];
  });
  const f = fin([0, -p.w * 0.08], [0, p.w * 0.08], edge, {
    color: p.color,
    alpha: p.alpha ?? 0.35,
    rays: p.rays ?? 8,
    edge: p.edge,
    rayColor: p.rayColor,
    pattern: p.pattern,
  });
  drawFin(g, f);
  return c;
}

export function paintMouth(lip: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d')!;
  g.beginPath();
  g.ellipse(16, 16, 11, 14, 0, 0, Math.PI * 2);
  g.fillStyle = lip;
  g.fill();
  g.beginPath();
  g.ellipse(17, 16, 7, 10, 0, 0, Math.PI * 2);
  g.fillStyle = '#2a0d0d';
  g.fill();
  return c;
}

/** Soft dark crescent laid over the gill cover; its pulsing reads as breathing. */
export function paintGill(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.filter = 'blur(2px)';
  g.beginPath();
  g.ellipse(6, 32, 8, 26, 0, -Math.PI / 2, Math.PI / 2);
  g.lineWidth = 5;
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.stroke();
  return c;
}
