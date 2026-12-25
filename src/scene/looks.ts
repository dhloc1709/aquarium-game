/**
 * Original procedural designs, one per species, modelled on the real animal each species is
 * named after. Coordinates: see paint.ts (x 0 = tail tip, 1 = snout; +y down).
 */
import type { SpeciesId } from '../sim/species';
import {
  band,
  blob,
  body,
  bodyFin,
  dot,
  fin,
  line,
  mottle,
  rgba,
  rng,
  tail,
  type Body,
  type BodyOpts,
  type Look,
  type Pt,
} from './paint';

const CLEAR = '#e6f0f4';

function neon(): Look {
  const b = body({ px: 0.2, ph: 0.03, top: 0.105, bot: 0.11, tm: 0.45, pb: 0.9, pf: 0.65, snoutY: 0.012 });
  return {
    body: b,
    base: ['#6f7d6c', '#eef1f0'],
    fins: [
      tail(b, 'fork', 0.2, 0.095, { color: CLEAR, alpha: 0.22, rays: 10 }),
      bodyFin(b, 'top', 0.6, 0.5, [[0.1, 0.06], [0.5, 0.07], [1.1, 0.02]], { color: CLEAR, alpha: 0.25, rays: 6 }),
      bodyFin(b, 'top', 0.29, 0.25, [[0.4, 0.025], [1.1, 0.0]], { color: '#8a9585', alpha: 0.4, rays: 1 }),
      bodyFin(b, 'bot', 0.5, 0.3, [[0.1, 0.045], [0.6, 0.04], [1.05, 0.015]], { color: CLEAR, alpha: 0.22, rays: 8 }),
      bodyFin(b, 'bot', 0.64, 0.57, [[0.5, 0.05], [1.2, 0.04]], { color: CLEAR, alpha: 0.25, rays: 4 }),
    ],
    pattern: (g) => {
      // red rear half of the belly
      blob(g, [[0.2, 0.005], [0.4, 0.01], [0.62, 0.012], [0.6, 0.12], [0.35, 0.12], [0.2, 0.06]], '#e2343f', 0.008);
      // iridescent line from the eye to the adipose fin
      line(g, [[0.3, -0.02], [0.55, -0.026], [0.8, -0.025], [0.88, -0.02]], 0.045, rgba('#3fe0ff', 0.45), 0.012);
      line(g, [[0.3, -0.02], [0.55, -0.026], [0.8, -0.025], [0.88, -0.02]], 0.022, '#25c8ff');
      line(g, [[0.32, -0.028], [0.6, -0.034], [0.8, -0.032]], 0.006, rgba('#d8fbff', 0.7));
    },
    eye: { x: 0.87, y: -0.012, r: 0.042, iris: '#8fd8f0' },
    scales: { size: 0.03, alpha: 0.08 },
    pec: { x: 0.8, y: 0.03, len: 0.1, w: 0.05, color: CLEAR, alpha: 0.25, rays: 6 },
    gill: { x: 0.81, h: 0.06 },
    mouth: [0.995, 0.012],
    motion: { amp: 0.32, stiff: 0.45, wave: 0.6, freq: 3.2, speed: 75 },
  };
}

function guppy(tailColour: string): Look {
  const b = body({ px: 0.45, ph: 0.032, top: 0.095, bot: 0.11, tm: 0.38, pb: 0.9, pf: 0.7, snoutY: 0.01 });
  const spots = (g: CanvasRenderingContext2D) => {
    const r = rng(9);
    for (let i = 0; i < 26; i++) dot(g, 0.04 + r() * 0.4, -0.2 + r() * 0.4, 0.008 + r() * 0.012, rgba('#1a1a2a', 0.45));
  };
  return {
    body: b,
    base: ['#86917f', '#f1ece1'],
    fins: [
      tail(b, 'fan', 0.44, 0.23, { color: tailColour, alpha: 0.7, rays: 18, rayColor: rgba('#ffffff', 0.3), pattern: spots }),
      bodyFin(b, 'top', 0.66, 0.5, [[0.05, 0.05], [0.6, 0.11], [1.5, 0.07], [1.35, 0.03]], { color: tailColour, alpha: 0.55, rays: 9 }),
      bodyFin(b, 'bot', 0.6, 0.5, [[0.5, 0.05], [1.3, 0.06]], { color: CLEAR, alpha: 0.3, rays: 5 }),
    ],
    pattern: (g) => {
      blob(g, [[0.45, -0.01], [0.55, -0.03], [0.6, 0.03], [0.5, 0.06]], rgba(tailColour, 0.7), 0.01);
      dot(g, 0.62, 0.005, 0.028, '#ff8a3d');
      dot(g, 0.55, -0.035, 0.022, rgba('#4fb0ff', 0.85));
      dot(g, 0.5, 0.035, 0.016, '#232326');
      dot(g, 0.72, -0.03, 0.015, rgba('#4fb0ff', 0.7));
    },
    eye: { x: 0.9, y: -0.01, r: 0.038, iris: '#c9c49b' },
    scales: { size: 0.03, alpha: 0.08 },
    pec: { x: 0.84, y: 0.03, len: 0.08, w: 0.045, color: CLEAR, alpha: 0.25 },
    gill: { x: 0.85, h: 0.055 },
    mouth: [0.995, 0.01],
    motion: { amp: 0.35, stiff: 0.55, wave: 0.55, freq: 3, speed: 60 },
  };
}

function mandarin(): Look {
  const b = body({ px: 0.2, ph: 0.04, top: 0.12, bot: 0.14, tm: 0.5, pb: 0.7, pf: 0.5, snoutY: 0.015 });
  const lines = (g: CanvasRenderingContext2D, seed: number, x0: number, x1: number) => {
    const r = rng(seed);
    for (let i = 0; i < 14; i++) {
      const x = x0 + r() * (x1 - x0);
      const pts: Pt[] = [];
      for (let k = 0; k <= 6; k++) pts.push([x + Math.sin(k * 1.3 + i) * 0.025 + (r() - 0.5) * 0.02, -0.18 + k * 0.06]);
      line(g, pts, 0.032, '#13303f');
      line(g, pts, 0.02, i % 3 ? '#2fb4d6' : '#3fc79a');
    }
  };
  return {
    body: b,
    base: ['#e8702a', '#f19a3e'],
    fins: [
      tail(b, 'round', 0.2, 0.12, { color: '#e2672b', alpha: 0.75, rayColor: rgba('#2fb4d6', 0.8), edge: '#2fb4d6' }),
      bodyFin(b, 'top', 0.68, 0.56, [[0.05, 0.12], [0.4, 0.14], [1, 0.05]], { color: '#e4672a', alpha: 0.8, rays: 4, edge: '#38b8e0', edgeWidth: 0.016 }),
      bodyFin(b, 'top', 0.52, 0.24, [[0, 0.07], [0.7, 0.09], [1.12, 0.03]], { color: '#2e8fb8', alpha: 0.6, edge: '#f08a3a', rays: 8 }),
      bodyFin(b, 'bot', 0.52, 0.24, [[0, 0.06], [0.7, 0.07], [1.1, 0.02]], { color: '#2e8fb8', alpha: 0.6, edge: '#f08a3a', rays: 8 }),
      bodyFin(b, 'bot', 0.74, 0.66, [[0.3, 0.07], [1.1, 0.06]], { color: '#f07a2e', alpha: 0.7, rays: 4, front: true }),
    ],
    pattern: (g) => lines(g, 4, 0.2, 0.98),
    eye: { x: 0.9, y: -0.045, r: 0.04, iris: '#ff9a3a' },
    scales: { size: 0.03, alpha: 0.03 },
    pec: { x: 0.8, y: 0.02, len: 0.11, w: 0.09, color: '#f08a3a', alpha: 0.5, edge: '#2fb4d6' },
    gill: { x: 0.8, h: 0.08 },
    mouth: [0.995, 0.015],
    motion: { amp: 0.18, stiff: 0.6, wave: 0.5, freq: 2.4, speed: 26 },
  };
}

function clown(): Look {
  const b = body({ px: 0.22, ph: 0.05, top: 0.165, bot: 0.16, tm: 0.45, pb: 0.8, pf: 0.6, snoutY: 0.02 });
  const o = { color: '#ff7a1a', alpha: 0.9, edge: '#151515', edgeWidth: 0.02, rayColor: rgba('#000000', 0.15) };
  return {
    body: b,
    base: ['#ff7414', '#ffa04a'],
    fins: [
      tail(b, 'round', 0.2, 0.14, { ...o, rays: 12 }),
      bodyFin(b, 'top', 0.72, 0.52, [[0.05, 0.06], [0.5, 0.07], [1, 0.05]], { ...o, rays: 7 }),
      bodyFin(b, 'top', 0.5, 0.27, [[0, 0.08], [0.5, 0.1], [1.05, 0.04]], { ...o, rays: 9 }),
      bodyFin(b, 'bot', 0.45, 0.28, [[0, 0.07], [0.6, 0.08], [1.05, 0.03]], { ...o, rays: 7 }),
      bodyFin(b, 'bot', 0.66, 0.58, [[0.3, 0.07], [1.1, 0.06]], { ...o, rays: 4, front: true }),
    ],
    pattern: (g) => {
      const bars: [number, number, number, number][] = [[0.83, 0.85, 0.075, -0.01], [0.56, 0.6, 0.085, 0.06], [0.27, 0.27, 0.045, 0]];
      for (const [t, bt, w, bu] of bars) band(g, t, bt, w + 0.028, '#141414', bu);
      for (const [t, bt, w, bu] of bars) band(g, t, bt, w, '#fbfbf7', bu);
    },
    eye: { x: 0.88, y: -0.03, r: 0.034, iris: '#ff8a2a' },
    pec: { x: 0.78, y: 0.03, len: 0.11, w: 0.08, color: '#ff8a2a', alpha: 0.75, edge: '#151515' },
    gill: { x: 0.79, h: 0.1 },
    mouth: [0.995, 0.02],
    motion: { amp: 0.28, stiff: 0.5, wave: 0.55, freq: 3.4, speed: 55 },
  };
}

function regalAngel(): Look {
  const b = body({ px: 0.25, ph: 0.06, top: 0.25, bot: 0.24, tm: 0.45, pb: 0.7, pf: 0.75, snoutY: 0.02 });
  const spots = (g: CanvasRenderingContext2D) => {
    const r = rng(3);
    for (let i = 0; i < 40; i++) dot(g, 0.2 + r() * 0.6, -0.5 + r() * 1, 0.008, rgba('#ffd84a', 0.8));
  };
  return {
    body: b,
    base: ['#f2a81a', '#f7c94e'],
    fins: [
      tail(b, 'round', 0.19, 0.2, { color: '#f5b31f', alpha: 0.85, rays: 14 }),
      bodyFin(b, 'top', 0.74, 0.26, [[0, 0.04], [0.3, 0.09], [0.8, 0.11], [1.06, 0.06]], { color: '#3a55b4', alpha: 0.85, rays: 14, pattern: spots, edge: '#f5c040' }),
      bodyFin(b, 'bot', 0.66, 0.27, [[0, 0.05], [0.5, 0.1], [1.06, 0.05]], { color: '#f0b030', alpha: 0.85, rays: 12, edge: '#3a55b4', edgeWidth: 0.025 }),
      bodyFin(b, 'bot', 0.66, 0.6, [[0.2, 0.08], [1.1, 0.07]], { color: '#f6c04a', alpha: 0.8, rays: 4, front: true }),
    ],
    pattern: (g) => {
      const xs = [0.4, 0.49, 0.58, 0.67, 0.76];
      for (const x of xs) {
        band(g, x + 0.02, x - 0.02, 0.05, '#f8f2e2');
        band(g, x + 0.02, x - 0.02, 0.034, '#2d4da8');
      }
      band(g, 0.86, 0.87, 0.03, '#2d4da8');
      blob(g, [[0.25, -0.3], [0.5, -0.3], [0.45, -0.12], [0.3, -0.06], [0.25, -0.05]], rgba('#3a55b4', 0.85), 0.01);
    },
    eye: { x: 0.86, y: -0.04, r: 0.03, iris: '#2b3d7a' },
    pec: { x: 0.78, y: 0.03, len: 0.1, w: 0.08, color: '#f6c04a', alpha: 0.4 },
    gill: { x: 0.8, h: 0.12 },
    mouth: [0.995, 0.02],
    motion: { amp: 0.2, stiff: 0.55, wave: 0.5, freq: 2.2, speed: 45 },
  };
}

function moorishIdol(): Look {
  const b = body({ px: 0.25, ph: 0.04, top: 0.26, bot: 0.26, tm: 0.4, pb: 0.8, pf: 0.95, snoutY: 0.03, tube: { t0: 0.82, h: 0.035 } });
  return {
    body: b,
    base: ['#f4efe0', '#fffdf6'],
    fins: [
      tail(b, 'fork', 0.17, 0.12, { color: '#141414', alpha: 0.85, edge: '#f2f2f2', edgeWidth: 0.02 }),
      bodyFin(b, 'top', 0.68, 0.45, [[0.05, 0.12], [0.4, 0.3], [1.3, 0.48], [1.6, 0.52], [1.55, 0.49], [0.9, 0.24], [1, 0.05]], {
        color: '#f8f8f2',
        alpha: 0.8,
        rays: 6,
        pattern: (g) => line(g, [[0.66, -0.3], [0.5, -0.45], [0.35, -0.6]], 0.05, rgba('#141414', 0.8)),
      }),
      bodyFin(b, 'bot', 0.6, 0.38, [[0.05, 0.12], [0.5, 0.2], [1.05, 0.08]], { color: '#141414', alpha: 0.85, edge: '#f8f8f2', edgeWidth: 0.02, rays: 6 }),
    ],
    pattern: (g) => {
      band(g, 0.72, 0.6, 0.16, '#151515', 0.02);
      band(g, 0.42, 0.37, 0.1, '#151515');
      blob(g, [[0.25, -0.1], [0.36, -0.2], [0.42, 0], [0.36, 0.2], [0.25, 0.1]], '#f4c430', 0.01);
      blob(g, [[0.83, -0.1], [0.9, -0.08], [0.88, -0.03], [0.82, -0.04]], '#f39a24', 0.008);
      line(g, [[0.86, 0.0], [0.97, 0.02]], 0.012, '#151515');
    },
    eye: { x: 0.8, y: -0.025, r: 0.028, iris: '#c9a74a' },
    pec: { x: 0.74, y: 0.06, len: 0.1, w: 0.07, color: CLEAR, alpha: 0.3 },
    gill: { x: 0.76, h: 0.12 },
    mouth: [0.995, 0.03],
    motion: { amp: 0.2, stiff: 0.55, wave: 0.5, freq: 2, speed: 50 },
  };
}

function blueTang(): Look {
  const b = body({ px: 0.22, ph: 0.05, top: 0.25, bot: 0.24, tm: 0.5, pb: 0.7, pf: 0.65, snoutY: 0.035 });
  return {
    body: b,
    base: ['#1c5ed8', '#3484ee'],
    fins: [
      tail(b, 'lunate', 0.2, 0.17, { color: '#ffd21f', alpha: 0.9, edge: '#111833', edgeWidth: 0.025, rays: 12 }),
      bodyFin(b, 'top', 0.78, 0.24, [[0, 0.03], [0.3, 0.06], [0.85, 0.07], [1.06, 0.03]], { color: '#1d5bd0', alpha: 0.9, edge: '#0d1430', edgeWidth: 0.02, rays: 18 }),
      bodyFin(b, 'bot', 0.62, 0.24, [[0, 0.03], [0.6, 0.06], [1.06, 0.03]], { color: '#1d5bd0', alpha: 0.9, edge: '#0d1430', edgeWidth: 0.02, rays: 14 }),
    ],
    pattern: (g) => {
      line(g, [[0.88, -0.06], [0.7, -0.14], [0.45, -0.12], [0.3, -0.03], [0.26, 0.02]], 0.05, '#0e1224');
      blob(g, [[0.68, -0.12], [0.5, -0.05], [0.42, 0.04], [0.55, 0.07], [0.7, -0.02]], '#0e1224');
      blob(g, [[0.64, -0.07], [0.54, -0.02], [0.5, 0.03], [0.6, 0.03]], '#2a74e4');
      blob(g, [[0.29, -0.04], [0.34, -0.02], [0.34, 0.03], [0.28, 0.04]], '#f7cc22', 0.005);
    },
    eye: { x: 0.86, y: -0.045, r: 0.032, iris: '#1c2a5a' },
    pec: { x: 0.79, y: 0.04, len: 0.12, w: 0.07, color: '#ffd21f', alpha: 0.75 },
    gill: { x: 0.81, h: 0.12 },
    mouth: [0.995, 0.035],
    motion: { amp: 0.22, stiff: 0.55, wave: 0.5, freq: 2.6, speed: 60 },
  };
}

function longnose(): Look {
  const b = body({ px: 0.25, ph: 0.05, top: 0.24, bot: 0.22, tm: 0.4, pb: 0.8, pf: 0.85, tube: { t0: 0.78, h: 0.018 } });
  return {
    body: b,
    base: ['#ffd11c', '#ffe24a'],
    fins: [
      tail(b, 'truncate', 0.15, 0.13, { color: CLEAR, alpha: 0.35, rays: 12 }),
      bodyFin(b, 'top', 0.7, 0.27, [[0, 0.05], [0.4, 0.08], [0.9, 0.08], [1.06, 0.04]], { color: '#ffd11c', alpha: 0.9, rays: 14, edge: rgba('#222222', 0.6), spiny: true }),
      bodyFin(b, 'bot', 0.6, 0.28, [[0, 0.05], [0.6, 0.09], [1.06, 0.04]], {
        color: '#ffd11c',
        alpha: 0.9,
        rays: 10,
        pattern: (g) => dot(g, 0.32, 0.27, 0.025, '#111', rgba('#e8f0ff', 0.7), 0.01),
      }),
    ],
    pattern: (g) => {
      blob(g, [[0.98, -0.02], [0.86, -0.12], [0.76, -0.26], [0.68, -0.22], [0.72, -0.02], [0.84, -0.01]], '#141414');
      blob(g, [[0.98, 0.0], [0.86, 0.0], [0.74, 0.0], [0.7, 0.2], [0.84, 0.05]], '#f8f8f4');
    },
    eye: { x: 0.8, y: -0.045, r: 0.028, iris: '#3a3a3a' },
    pec: { x: 0.72, y: 0.04, len: 0.1, w: 0.07, color: CLEAR, alpha: 0.3 },
    gill: { x: 0.74, h: 0.12 },
    mouth: [0.998, 0.0],
    motion: { amp: 0.2, stiff: 0.55, wave: 0.5, freq: 2.2, speed: 45 },
  };
}

function flameAngel(): Look {
  const b = body({ px: 0.25, ph: 0.05, top: 0.22, bot: 0.21, tm: 0.45, pb: 0.75, pf: 0.7, snoutY: 0.02 });
  const o = { color: '#f2361c', alpha: 0.9, edge: '#2a3fd8', edgeWidth: 0.03, rayColor: rgba('#000000', 0.2) };
  return {
    body: b,
    base: ['#e3231a', '#ff7a1c'],
    fins: [
      tail(b, 'round', 0.18, 0.15, { color: '#f04a1c', alpha: 0.85, rays: 12 }),
      bodyFin(b, 'top', 0.74, 0.27, [[0, 0.04], [0.5, 0.08], [1.06, 0.05]], { ...o, rays: 14 }),
      bodyFin(b, 'bot', 0.6, 0.28, [[0, 0.05], [0.5, 0.08], [1.06, 0.04]], { ...o, rays: 10 }),
      bodyFin(b, 'bot', 0.68, 0.62, [[0.3, 0.08], [1.1, 0.07]], { ...o, rays: 4, front: true }),
    ],
    pattern: (g) => {
      const c = g.createRadialGradient(0.58, 0.02, 0, 0.58, 0.02, 0.2);
      c.addColorStop(0, 'rgba(255,190,40,0.85)');
      c.addColorStop(1, 'rgba(255,190,40,0)');
      g.fillStyle = c;
      g.fillRect(0.3, -0.3, 0.6, 0.6);
      for (const [x, w] of [[0.44, 0.014], [0.52, 0.02], [0.6, 0.016], [0.68, 0.018], [0.76, 0.012]] as const) band(g, x + 0.01, x - 0.01, w, '#16131c');
    },
    eye: { x: 0.86, y: -0.04, r: 0.03, iris: '#3a1d1d' },
    pec: { x: 0.79, y: 0.03, len: 0.1, w: 0.07, color: '#ff8a3a', alpha: 0.4 },
    gill: { x: 0.81, h: 0.11 },
    mouth: [0.995, 0.02],
    motion: { amp: 0.22, stiff: 0.55, wave: 0.5, freq: 2.6, speed: 50 },
  };
}

function lionfish(): Look {
  const b = body({ px: 0.25, ph: 0.04, top: 0.15, bot: 0.14, tm: 0.5, pb: 0.8, pf: 0.65, snoutY: 0.02 });
  const stripes = (g: CanvasRenderingContext2D, x0: number, x1: number, step: number) => {
    for (let x = x0; x < x1; x += step) band(g, x + 0.015, x - 0.015, step * 0.45, rgba('#6a1a12', 0.9));
  };
  const dots = (g: CanvasRenderingContext2D) => {
    const r = rng(11);
    for (let i = 0; i < 50; i++) dot(g, r() * 0.6, -0.5 + r(), 0.006, rgba('#5a1a12', 0.8));
  };
  return {
    body: b,
    base: ['#d65a3a', '#f6e4d6'],
    fins: [
      tail(b, 'round', 0.22, 0.13, { color: CLEAR, alpha: 0.25, rays: 12, pattern: dots }),
      bodyFin(b, 'top', 0.8, 0.5, [[0, 0.24], [0.2, 0.3], [0.45, 0.3], [0.7, 0.25], [0.95, 0.15], [1, 0.05]], {
        color: '#f3d3c6',
        alpha: 0.18,
        rays: 11,
        spiny: true,
        rayColor: '#a3301e',
      }),
      bodyFin(b, 'top', 0.48, 0.27, [[0, 0.09], [0.6, 0.1], [1.05, 0.04]], { color: CLEAR, alpha: 0.25, rays: 9, pattern: dots }),
      bodyFin(b, 'bot', 0.45, 0.28, [[0, 0.09], [0.6, 0.1], [1.05, 0.04]], { color: CLEAR, alpha: 0.25, rays: 7, pattern: dots }),
      bodyFin(b, 'bot', 0.66, 0.56, [[0.3, 0.12], [1.2, 0.1]], { color: '#c84a32', alpha: 0.5, rays: 4, front: true }),
    ],
    pattern: (g) => stripes(g, 0.28, 0.98, 0.045),
    over: (g) => {
      // little tentacles over the eye
      line(g, [[0.87, -0.07], [0.86, -0.13], [0.83, -0.16]], 0.008, '#c44a30');
      line(g, [[0.93, -0.03], [0.96, -0.07]], 0.006, '#c44a30');
    },
    eye: { x: 0.87, y: -0.035, r: 0.032, iris: '#b83a2a' },
    pec: {
      x: 0.78,
      y: 0.03,
      len: 0.38,
      w: 0.34,
      color: '#e8a08a',
      alpha: 0.35,
      rays: 14,
      rayColor: '#a3301e',
      pattern: (g) => {
        for (let r = 0.06; r < 0.4; r += 0.05) {
          g.beginPath();
          g.arc(0, 0, r, Math.PI * 0.6, Math.PI * 1.4);
          g.lineWidth = 0.012;
          g.strokeStyle = rgba('#8a2a1a', 0.5);
          g.stroke();
        }
      },
    },
    gill: { x: 0.79, h: 0.09 },
    mouth: [0.995, 0.02],
    motion: { amp: 0.12, stiff: 0.6, wave: 0.5, freq: 1.4, speed: 24 },
  };
}

function banggai(): Look {
  const b = body({ px: 0.25, ph: 0.05, top: 0.19, bot: 0.21, tm: 0.45, pb: 0.8, pf: 0.7, snoutY: 0.03 });
  const white = (seed: number) => (g: CanvasRenderingContext2D) => {
    const r = rng(seed);
    for (let i = 0; i < 40; i++) dot(g, r(), -0.6 + r() * 1.2, 0.007 + r() * 0.005, rgba('#ffffff', 0.9));
  };
  const blk = { color: '#121212', alpha: 0.85, rays: 6, rayColor: rgba('#ffffff', 0.15) };
  return {
    body: b,
    base: ['#cfd0c8', '#f6f4ee'],
    fins: [
      tail(b, 'fork', 0.24, 0.17, { color: CLEAR, alpha: 0.4, edge: '#121212', edgeWidth: 0.03, rays: 12 }),
      bodyFin(b, 'top', 0.7, 0.6, [[0.1, 0.2], [0.5, 0.2], [1, 0.05]], blk),
      bodyFin(b, 'top', 0.52, 0.38, [[0.05, 0.24], [0.7, 0.2], [1.2, 0.05]], { ...blk, pattern: white(5) }),
      bodyFin(b, 'bot', 0.52, 0.36, [[0.05, 0.22], [0.7, 0.18], [1.15, 0.04]], { ...blk, pattern: white(6) }),
      bodyFin(b, 'bot', 0.68, 0.6, [[0.2, 0.2], [0.8, 0.22], [1.1, 0.08]], { ...blk, front: true, pattern: white(7) }),
    ],
    pattern: (g) => {
      band(g, 0.86, 0.87, 0.05, '#131313');
      band(g, 0.66, 0.66, 0.1, '#131313');
      band(g, 0.45, 0.4, 0.09, '#131313');
      white(8)(g);
    },
    eye: { x: 0.87, y: -0.03, r: 0.04, iris: '#d6c06a' },
    pec: { x: 0.78, y: 0.04, len: 0.11, w: 0.07, color: CLEAR, alpha: 0.3 },
    gill: { x: 0.8, h: 0.11 },
    mouth: [0.995, 0.03],
    motion: { amp: 0.15, stiff: 0.55, wave: 0.5, freq: 1.8, speed: 30 },
  };
}

function dragonet(): Look {
  const b = body({ px: 0.2, ph: 0.03, top: 0.09, bot: 0.08, tm: 0.62, pb: 0.6, pf: 0.55, snoutY: 0.02 });
  return {
    body: b,
    base: ['#8a5236', '#ead6b8'],
    fins: [
      tail(b, 'round', 0.2, 0.1, { color: '#c8643a', alpha: 0.55, rays: 10, rayColor: rgba('#3fb6e6', 0.6) }),
      bodyFin(b, 'top', 0.66, 0.55, [[0, 0.06], [0.2, 0.22], [0.5, 0.25], [1, 0.04]], {
        color: '#d4502a',
        alpha: 0.75,
        rays: 4,
        edge: '#3fb6e6',
        pattern: (g) => {
          dot(g, 0.6, -0.2, 0.02, '#111', '#3fb6e6', 0.008);
          dot(g, 0.62, -0.13, 0.015, '#111', '#3fb6e6', 0.006);
        },
      }),
      bodyFin(b, 'top', 0.5, 0.24, [[0, 0.07], [0.8, 0.08], [1.1, 0.03]], { color: '#6a8a3a', alpha: 0.5, rays: 9, edge: '#3fb6e6' }),
      bodyFin(b, 'bot', 0.5, 0.24, [[0, 0.05], [0.8, 0.06], [1.1, 0.02]], { color: '#c8643a', alpha: 0.5, rays: 9 }),
    ],
    pattern: (g, bb) => {
      mottle(g, bb, 21, 40, [0.01, 0.03], [rgba('#3d5a2a', 0.7), rgba('#b23a24', 0.7), rgba('#f2e6cc', 0.8)], 0.003);
      mottle(g, bb, 22, 24, [0.005, 0.009], ['#55c8f0'], 0);
    },
    eye: { x: 0.88, y: -0.06, r: 0.034, iris: '#c9b068' },
    pec: { x: 0.79, y: 0.02, len: 0.11, w: 0.1, color: '#e6803a', alpha: 0.5 },
    gill: { x: 0.8, h: 0.06 },
    mouth: [0.995, 0.02],
    motion: { amp: 0.15, stiff: 0.6, wave: 0.5, freq: 2, speed: 22 },
  };
}

function tuskfish(): Look {
  const b = body({ px: 0.22, ph: 0.05, top: 0.2, bot: 0.19, tm: 0.45, pb: 0.8, pf: 0.65, snoutY: 0.03 });
  const o = { color: '#f07a2a', alpha: 0.9, edge: '#2b8cd6', edgeWidth: 0.03 };
  return {
    body: b,
    base: ['#e66a1e', '#f7a85a'],
    fins: [
      tail(b, 'round', 0.18, 0.15, { ...o, rays: 12 }),
      bodyFin(b, 'top', 0.76, 0.26, [[0, 0.04], [0.5, 0.07], [1.06, 0.04]], { ...o, rays: 14 }),
      bodyFin(b, 'bot', 0.58, 0.27, [[0, 0.04], [0.5, 0.07], [1.06, 0.03]], { ...o, rays: 10 }),
    ],
    pattern: (g) => {
      const r = rng(31);
      for (let x = 0.3; x < 0.84; x += 0.065) {
        const w = 0.025 + r() * 0.012;
        band(g, x + 0.02, x - 0.02, w + 0.012, '#0f2a4a');
        band(g, x + 0.02, x - 0.02, w, '#2b8cd6');
      }
      line(g, [[0.98, 0.02], [0.9, -0.03], [0.86, -0.08]], 0.018, '#2b8cd6');
      line(g, [[0.97, 0.05], [0.9, 0.06], [0.82, 0.08]], 0.018, '#2b8cd6');
    },
    over: (g) => {
      line(g, [[0.985, 0.025], [1.0, 0.01], [0.995, -0.005]], 0.012, '#2a7ad6');
      line(g, [[0.985, 0.04], [1.0, 0.05], [0.995, 0.065]], 0.01, '#2a7ad6');
    },
    eye: { x: 0.87, y: -0.04, r: 0.03, iris: '#e6a040' },
    pec: { x: 0.79, y: 0.04, len: 0.11, w: 0.07, color: '#f07a2a', alpha: 0.55 },
    gill: { x: 0.8, h: 0.11 },
    mouth: [0.995, 0.03],
    motion: { amp: 0.22, stiff: 0.55, wave: 0.5, freq: 2.4, speed: 50 },
  };
}

function parrotfish(): Look {
  const b = body({ px: 0.22, ph: 0.05, top: 0.18, bot: 0.17, tm: 0.45, pb: 0.8, pf: 0.6, snoutY: 0.025 });
  return {
    body: b,
    base: ['#1f9c84', '#5fd2b2'],
    fins: [
      tail(b, 'lunate', 0.2, 0.16, { color: '#2fae94', alpha: 0.85, edge: '#f08aa0', edgeWidth: 0.025 }),
      bodyFin(b, 'top', 0.76, 0.26, [[0, 0.04], [0.5, 0.06], [1.06, 0.04]], { color: '#2fae94', alpha: 0.85, rays: 14, edge: '#f08aa0' }),
      bodyFin(b, 'bot', 0.56, 0.27, [[0, 0.04], [0.5, 0.06], [1.06, 0.03]], { color: '#2fae94', alpha: 0.85, rays: 10, edge: '#f08aa0' }),
      bodyFin(b, 'bot', 0.68, 0.6, [[0.3, 0.07], [1.1, 0.06]], { color: '#f08aa0', alpha: 0.7, rays: 4, front: true }),
    ],
    pattern: (g) => {
      line(g, [[0.98, 0.0], [0.9, -0.04], [0.84, -0.04]], 0.016, '#f08aa0');
      line(g, [[0.97, 0.05], [0.88, 0.07], [0.8, 0.09]], 0.016, '#f08aa0');
      line(g, [[0.86, -0.1], [0.84, -0.06]], 0.014, '#f08aa0');
    },
    over: (g) => blob(g, [[0.965, 0.0], [1.0, 0.012], [1.0, 0.04], [0.965, 0.05]], '#ece6d2'),
    eye: { x: 0.87, y: -0.04, r: 0.028, iris: '#f0c040' },
    scales: { size: 0.055, color: '#f08aa0', alpha: 0.55 },
    pec: { x: 0.79, y: 0.03, len: 0.12, w: 0.07, color: '#2fae94', alpha: 0.6, edge: '#f08aa0' },
    gill: { x: 0.8, h: 0.1 },
    mouth: [0.998, 0.026],
    motion: { amp: 0.22, stiff: 0.55, wave: 0.5, freq: 2.2, speed: 55 },
  };
}

function boxfish(): Look {
  const b = body({ px: 0.25, ph: 0.05, top: 0.16, bot: 0.16, tm: 0.5, pb: 0.3, pf: 0.32, snoutY: 0.03 });
  return {
    body: b,
    base: ['#f9cb12', '#ffe25a'],
    fins: [
      tail(b, 'round', 0.22, 0.1, { color: '#ffd21a', alpha: 0.55, rays: 10 }),
      bodyFin(b, 'top', 0.36, 0.28, [[0.2, 0.07], [0.8, 0.07], [1.1, 0.02]], { color: '#ffd21a', alpha: 0.5, rays: 6 }),
      bodyFin(b, 'bot', 0.36, 0.28, [[0.2, 0.06], [0.8, 0.06], [1.1, 0.02]], { color: '#ffd21a', alpha: 0.5, rays: 6 }),
    ],
    pattern: (g, bb) => {
      for (let x = 0.32; x < 0.94; x += 0.07) {
        for (let y = -0.14; y < 0.15; y += 0.07) {
          const yy = y + ((Math.round(x * 100) % 2) * 0.035);
          if (yy < bb.top(x) + 0.02 || yy > bb.bot(x) - 0.02) continue;
          dot(g, x, yy, 0.014, '#fbfbf4', '#121212', 0.008);
        }
      }
    },
    eye: { x: 0.82, y: -0.06, r: 0.04, iris: '#3a3520' },
    scales: { size: 0.06, color: '#b88a00', alpha: 0.3 },
    pec: { x: 0.76, y: 0.04, len: 0.08, w: 0.07, color: '#ffd21a', alpha: 0.45 },
    gill: { x: 0.76, h: 0.06 },
    mouth: [0.995, 0.03],
    motion: { amp: 0.1, stiff: 0.78, wave: 0.4, freq: 4.5, speed: 30 },
  };
}

function ribbonEel(): Look {
  const b = body({ px: 0.0, ph: 0.004, top: 0.034, bot: 0.034, tm: 0.55, pb: 0.5, pf: 0.4, snoutY: 0.005 });
  return {
    body: b,
    base: ['#1747d8', '#2f72f2'],
    fins: [
      bodyFin(b, 'top', 0.93, 0.02, [[0, 0.01], [0.3, 0.016], [0.9, 0.014], [1.01, 0.003]], { color: '#ffd21a', alpha: 0.9, rays: 40, rayColor: rgba('#c99a00', 0.5) }),
      bodyFin(b, 'bot', 0.6, 0.02, [[0, 0.008], [0.5, 0.013], [1.01, 0.003]], { color: '#ffd21a', alpha: 0.85, rays: 24, rayColor: rgba('#c99a00', 0.5) }),
    ],
    pattern: (g) => {
      blob(g, [[0.94, 0.0], [1.0, 0.004], [1.0, 0.03], [0.93, 0.03]], '#ffd21a', 0.002);
    },
    over: (g) => {
      blob(g, [[0.985, -0.01], [0.995, -0.03], [1.0, -0.035], [0.997, -0.012]], '#ffd21a');
    },
    eye: { x: 0.968, y: -0.008, r: 0.007, iris: '#ffd21a' },
    scales: { size: 0.02, alpha: 0 },
    gill: { x: 0.94, h: 0.02 },
    mouth: [0.998, 0.006],
    motion: { amp: 0.5, stiff: 0.04, wave: 1.8, freq: 1.3, speed: 34, vfac: 1 },
  };
}

function wroughtIron(): Look {
  const b = body({ px: 0.25, ph: 0.05, top: 0.25, bot: 0.23, tm: 0.42, pb: 0.8, pf: 0.8, snoutY: 0.03 });
  const yellowRear = (g: CanvasRenderingContext2D) => {
    const c = g.createLinearGradient(0.45, 0, 0.25, 0);
    c.addColorStop(0, 'rgba(255,210,58,0)');
    c.addColorStop(1, 'rgba(255,210,58,0.95)');
    g.fillStyle = c;
    g.fillRect(0, -0.6, 0.6, 1.2);
  };
  return {
    body: b,
    base: ['#cfd2d6', '#f4f4f2'],
    fins: [
      tail(b, 'truncate', 0.15, 0.14, { color: '#ffd23a', alpha: 0.85, edge: '#181818', edgeWidth: 0.012 }),
      bodyFin(b, 'top', 0.72, 0.26, [[0, 0.05], [0.4, 0.08], [0.9, 0.08], [1.06, 0.04]], { color: '#c8ccd2', alpha: 0.9, rays: 14, pattern: yellowRear, edge: '#181818', edgeWidth: 0.01 }),
      bodyFin(b, 'bot', 0.58, 0.27, [[0, 0.05], [0.6, 0.08], [1.06, 0.04]], { color: '#c8ccd2', alpha: 0.9, rays: 10, pattern: yellowRear, edge: '#181818', edgeWidth: 0.01 }),
    ],
    pattern: (g) => band(g, 0.85, 0.86, 0.05, rgba('#262626', 0.9)),
    eye: { x: 0.85, y: -0.04, r: 0.028, iris: '#4a4a4a' },
    scales: { size: 0.045, color: '#1a1a1a', alpha: 0.55 },
    pec: { x: 0.76, y: 0.04, len: 0.1, w: 0.07, color: CLEAR, alpha: 0.3 },
    gill: { x: 0.78, h: 0.12 },
    mouth: [0.995, 0.03],
    motion: { amp: 0.2, stiff: 0.55, wave: 0.5, freq: 2, speed: 45 },
  };
}

function sunfish(): Look {
  const b = body({ px: 0.12, ph: 0.15, top: 0.28, bot: 0.28, tm: 0.38, pb: 0.35, pf: 0.8, snoutY: 0.02 });
  const clavus: Pt[] = Array.from({ length: 9 }, (_, i): Pt => {
    const t = i / 8;
    return [0.06 + (i % 2) * 0.025 + Math.sin(t * Math.PI) * 0.02, -0.16 + t * 0.32];
  });
  return {
    body: b,
    base: ['#7f8d99', '#e2e6e8'],
    fins: [
      fin([0.135, -0.15], [0.135, 0.15], clavus, { color: '#9aa6b0', alpha: 0.85, rays: 9, rayColor: rgba('#ffffff', 0.2) }),
      bodyFin(b, 'top', 0.4, 0.27, [[0.1, 0.06], [0.6, 0.42], [1, 0.4], [1.15, 0.05]], { color: '#8a97a2', alpha: 0.9, rays: 6 }),
      bodyFin(b, 'bot', 0.4, 0.27, [[0.1, 0.06], [0.6, 0.42], [1, 0.4], [1.15, 0.05]], { color: '#8a97a2', alpha: 0.9, rays: 6 }),
    ],
    pattern: (g, bb) => mottle(g, bb, 41, 30, [0.015, 0.04], [rgba('#ffffff', 0.25), rgba('#4a5864', 0.2)], 0.008),
    eye: { x: 0.86, y: -0.04, r: 0.03, iris: '#5a6670' },
    scales: { size: 0.03, alpha: 0.04 },
    pec: { x: 0.76, y: 0.02, len: 0.08, w: 0.08, color: '#8a97a2', alpha: 0.6 },
    gill: { x: 0.78, h: 0.06 },
    mouth: [0.995, 0.02],
    motion: { amp: 0.12, stiff: 0.65, wave: 0.4, freq: 1, speed: 24 },
  };
}

function gurnard(): Look {
  const b = body({ px: 0.2, ph: 0.03, top: 0.12, bot: 0.1, tm: 0.7, pb: 0.8, pf: 0.45, snoutY: 0.025 });
  return {
    body: b,
    base: ['#8a6a48', '#e8d8ba'],
    fins: [
      tail(b, 'truncate', 0.16, 0.08, { color: '#b49a78', alpha: 0.5, rays: 10 }),
      bodyFin(b, 'top', 0.8, 0.7, [[0, 0.16], [0.3, 0.12], [1, 0.03]], { color: '#c8b088', alpha: 0.6, rays: 3 }),
      bodyFin(b, 'top', 0.6, 0.25, [[0, 0.05], [0.6, 0.06], [1.05, 0.02]], { color: '#c8b088', alpha: 0.45, rays: 10 }),
      bodyFin(b, 'bot', 0.55, 0.25, [[0, 0.04], [0.6, 0.05], [1.05, 0.02]], { color: '#c8b088', alpha: 0.45, rays: 10 }),
    ],
    pattern: (g, bb) => mottle(g, bb, 51, 45, [0.008, 0.02], [rgba('#4a3220', 0.6), rgba('#f8eedc', 0.6), rgba('#c06a3a', 0.4)], 0.002),
    eye: { x: 0.85, y: -0.06, r: 0.034, iris: '#c8a050' },
    pec: {
      x: 0.74,
      y: 0.04,
      len: 0.42,
      w: 0.38,
      color: '#3a78c8',
      alpha: 0.5,
      rays: 14,
      edge: '#6fd0ff',
      pattern: (g) => {
        const r = rng(52);
        for (let i = 0; i < 60; i++) dot(g, -r() * 0.42, (r() - 0.5) * 0.36, 0.006, rgba('#9fe6ff', 0.85));
      },
    },
    gill: { x: 0.75, h: 0.08 },
    mouth: [0.995, 0.025],
    motion: { amp: 0.12, stiff: 0.6, wave: 0.5, freq: 1.5, speed: 20 },
  };
}

function cuttlefish(): Look {
  const b = body({ px: 0.05, ph: 0.025, top: 0.14, bot: 0.12, tm: 0.45, pb: 0.55, pf: 0.55, snoutY: 0.02 });
  const skirt: Pt[] = Array.from({ length: 14 }, (_, i): Pt => [(i + 0.5) / 14, 0.022 + 0.006 * Math.sin(i * 2.1)]);
  const skirtPattern = (g: CanvasRenderingContext2D) => {
    const c = g.createLinearGradient(0, -0.3, 0, 0.3);
    c.addColorStop(0, 'rgba(255,225,74,0.9)');
    c.addColorStop(0.5, 'rgba(160,60,200,0.3)');
    c.addColorStop(1, 'rgba(255,225,74,0.9)');
    g.fillStyle = c;
    g.fillRect(0, -0.6, 1, 1.2);
  };
  return {
    body: b,
    base: ['#3a1e22', '#6e4232'],
    fins: [
      bodyFin(b, 'top', 0.78, 0.07, skirt, { color: '#b04acb', alpha: 0.75, rays: 22, edge: '#ffe14a', edgeWidth: 0.01, pattern: skirtPattern }),
      bodyFin(b, 'bot', 0.78, 0.07, skirt, { color: '#b04acb', alpha: 0.75, rays: 22, edge: '#ffe14a', edgeWidth: 0.01, pattern: skirtPattern }),
    ],
    pattern: (g, bb) => {
      mottle(g, bb, 61, 18, [0.02, 0.045], [rgba('#f6efe2', 0.85), rgba('#e070a0', 0.7), rgba('#2a1214', 0.8)], 0.006);
      line(g, [[0.2, -0.06], [0.45, -0.1], [0.7, -0.08]], 0.014, rgba('#ffe14a', 0.8));
    },
    over: (g) => {
      // arms
      const r = rng(62);
      for (let i = 0; i < 7; i++) {
        const y0 = -0.03 + i * 0.012 + 0.02;
        const pts: Pt[] = [[0.86, y0], [0.92, y0 + (r() - 0.4) * 0.04], [0.99, y0 + (r() - 0.3) * 0.07]];
        line(g, pts, 0.022 - i * 0.0012, i % 2 ? '#d85a90' : '#7a3a5a');
        line(g, pts, 0.006, rgba('#ffe14a', 0.6));
      }
    },
    eye: { x: 0.8, y: -0.05, r: 0.036, iris: '#e8d090' },
    scales: { size: 0.02, alpha: 0 },
    mouth: [0.98, 0.03],
    motion: { amp: 0.04, stiff: 0.85, wave: 0.6, freq: 2.4, speed: 16 },
  };
}

function cowfish(): Look {
  const b = body({ px: 0.32, ph: 0.03, top: 0.15, bot: 0.15, tm: 0.55, pb: 0.35, pf: 0.35, snoutY: 0.04 });
  return {
    body: b,
    base: ['#d8c22a', '#f2e478'],
    fins: [
      tail(b, 'round', 0.3, 0.1, { color: '#e0c840', alpha: 0.55, rays: 10 }),
      bodyFin(b, 'top', 0.42, 0.35, [[0.2, 0.06], [0.8, 0.06], [1.1, 0.02]], { color: '#e0c840', alpha: 0.5, rays: 6 }),
      bodyFin(b, 'bot', 0.42, 0.35, [[0.2, 0.05], [0.8, 0.05], [1.1, 0.02]], { color: '#e0c840', alpha: 0.5, rays: 6 }),
    ],
    pattern: (g, bb) => mottle(g, bb, 71, 40, [0.007, 0.012], ['#3aa0e0', '#f4fbff'], 0),
    over: (g) => {
      blob(g, [[0.9, -0.13], [0.99, -0.21], [1.0, -0.2], [0.93, -0.11]], '#e8d040');
      blob(g, [[0.38, 0.13], [0.3, 0.2], [0.31, 0.21], [0.41, 0.14]], '#e8d040');
    },
    eye: { x: 0.83, y: -0.07, r: 0.038, iris: '#4a4020' },
    scales: { size: 0.06, color: '#7a6a10', alpha: 0.3 },
    pec: { x: 0.77, y: 0.04, len: 0.08, w: 0.07, color: '#e0c840', alpha: 0.45 },
    gill: { x: 0.77, h: 0.06 },
    mouth: [0.995, 0.04],
    motion: { amp: 0.1, stiff: 0.75, wave: 0.4, freq: 4.2, speed: 26 },
  };
}

function achilles(): Look {
  const b = body({ px: 0.22, ph: 0.05, top: 0.24, bot: 0.23, tm: 0.5, pb: 0.7, pf: 0.65, snoutY: 0.035 });
  const finO = {
    color: '#1a1c22',
    alpha: 0.95,
    edge: '#f4f4f4',
    edgeWidth: 0.02,
  };
  return {
    body: b,
    base: ['#16181e', '#2a2c34'],
    fins: [
      tail(b, 'lunate', 0.2, 0.17, {
        color: '#1a1c22',
        alpha: 0.95,
        edge: '#f4f4f4',
        edgeWidth: 0.02,
        pattern: (g) => blob(g, [[0.2, -0.06], [0.12, -0.12], [0.06, -0.12], [0.1, 0], [0.06, 0.12], [0.12, 0.12], [0.2, 0.06]], '#ff6a1a', 0.006),
      }),
      bodyFin(b, 'top', 0.78, 0.24, [[0, 0.03], [0.3, 0.07], [0.85, 0.08], [1.06, 0.03]], { ...finO, rays: 18 }),
      bodyFin(b, 'bot', 0.62, 0.24, [[0, 0.03], [0.6, 0.07], [1.06, 0.03]], { ...finO, rays: 14 }),
    ],
    pattern: (g, bb) => {
      blob(g, [[0.25, 0], [0.32, -0.07], [0.42, -0.06], [0.44, 0], [0.42, 0.06], [0.32, 0.07]], '#ff6a1a', 0.01);
      const top: Pt[] = [];
      const bot: Pt[] = [];
      for (let x = 0.3; x <= 0.8; x += 0.05) top.push([x, bb.top(x) + 0.012]);
      for (let x = 0.3; x <= 0.64; x += 0.04) bot.push([x, bb.bot(x) - 0.012]);
      line(g, top, 0.012, '#ff7a2a');
      line(g, bot, 0.012, '#ff7a2a');
      blob(g, [[0.82, 0.02], [0.9, 0.04], [0.94, 0.08], [0.82, 0.12]], rgba('#e8e8ee', 0.85), 0.01);
    },
    eye: { x: 0.86, y: -0.05, r: 0.032, iris: '#3a3a44' },
    scales: { size: 0.03, alpha: 0.04 },
    pec: { x: 0.79, y: 0.04, len: 0.12, w: 0.07, color: '#2a2c34', alpha: 0.7, edge: '#ff7a2a' },
    gill: { x: 0.81, h: 0.12 },
    mouth: [0.995, 0.035],
    motion: { amp: 0.22, stiff: 0.55, wave: 0.5, freq: 2.6, speed: 60 },
  };
}

// ---------- shrimp ----------

function shrimp(base: [string, string], bands: (g: CanvasRenderingContext2D, b: Body) => void, leg: string): Look {
  const b = body({ px: 0.14, ph: 0.022, top: 0.075, bot: 0.058, tm: 0.62, pb: 0.9, pf: 0.55, snoutY: -0.012 });
  const swimmeret = (x: number) => ({ x, y: 0.045, len: 0.06, w: 0.035, color: leg, alpha: 0.5, rays: 5, angle: -1.35 });
  return {
    body: b,
    base,
    fins: [tail(b, 'fan', 0.14, 0.07, { color: leg, alpha: 0.55, rays: 10, rayColor: rgba('#ffffff', 0.35) })],
    pattern: (g, bb) => {
      bands(g, bb);
      // abdomen segments and the carapace edge
      for (let x = 0.2; x < 0.58; x += 0.068) {
        g.beginPath();
        g.moveTo(x, bb.top(x) - 0.01);
        g.quadraticCurveTo(x + 0.025, 0, x, bb.bot(x) + 0.01);
        g.lineWidth = 0.006;
        g.strokeStyle = 'rgba(0,0,0,0.22)';
        g.stroke();
      }
      line(g, [[0.6, -0.08], [0.63, -0.02], [0.6, 0.06]], 0.006, 'rgba(255,255,255,0.35)');
    },
    over: (g, bb) => {
      // rostrum and antennae sweeping back over the body
      line(g, [[0.93, -0.03], [1.0, -0.045]], 0.008, leg);
      line(g, [[0.95, -0.025], [0.75, -0.2], [0.45, -0.25], [0.12, -0.2]], 0.005, rgba(leg, 0.9));
      line(g, [[0.95, -0.02], [0.8, -0.16], [0.6, -0.22], [0.35, -0.24]], 0.004, rgba(leg, 0.8));
      line(g, [[0.96, -0.02], [0.99, -0.07], [0.97, -0.1]], 0.004, rgba(leg, 0.8));
      // walking legs under the carapace
      for (let i = 0; i < 5; i++) {
        const x = 0.64 + i * 0.055;
        const y = bb.bot(x) - 0.005;
        line(g, [[x, y], [x + 0.02, y + 0.05], [x - 0.01, y + 0.09]], 0.006, rgba(leg, 0.85));
      }
    },
    eye: { x: 0.9, y: -0.035, r: 0.022, iris: '#2a1a1a' },
    scales: { size: 0.02, alpha: 0 },
    flutter: [swimmeret(0.46), swimmeret(0.38), swimmeret(0.3)],
    mouth: [0.995, 0.01],
    motion: { amp: 0.12, stiff: 0.35, wave: 0.4, freq: 3, speed: 16 },
  };
}

const cherryShrimp = () =>
  shrimp(['#c81e24', '#ff6a58'], (g, b) => mottle(g, b, 81, 30, [0.006, 0.014], [rgba('#7a0a10', 0.5), rgba('#ffb0a0', 0.4)]), '#e0393a');

const crystalShrimp = () =>
  shrimp(
    ['#f2f0ec', '#ffffff'],
    (g) => {
      band(g, 0.8, 0.82, 0.12, '#d01e2a');
      band(g, 0.47, 0.49, 0.1, '#d01e2a');
      band(g, 0.22, 0.2, 0.06, '#d01e2a');
    },
    '#e8e4e0',
  );

// ---------- puffers ----------

function puffer(o: BodyOpts, base: [string, string], extra: (b: Body) => Partial<Look>): Look {
  const b = body(o);
  return {
    body: b,
    base,
    fins: [],
    eye: { x: 0.84, y: -0.05, r: 0.045, iris: '#3fd0a0' },
    scales: { size: 0.025, alpha: 0.03 },
    gill: { x: 0.74, h: 0.07 },
    mouth: [0.995, o.snoutY ?? 0.03],
    motion: { amp: 0.06, stiff: 0.7, wave: 0.4, freq: 4.5, speed: 24 },
    puffer: true,
    ...extra(b),
  };
}

const smallFins = (b: Body, color: string, alpha: number) => [
  bodyFin(b, 'top', 0.38, 0.28, [[0.3, 0.07], [1.1, 0.04]], { color, alpha, rays: 5 }),
  bodyFin(b, 'bot', 0.38, 0.28, [[0.3, 0.06], [1.1, 0.03]], { color, alpha, rays: 5 }),
];

const peaPuffer = () =>
  puffer({ px: 0.25, ph: 0.04, top: 0.17, bot: 0.19, tm: 0.55, pb: 0.55, pf: 0.45, snoutY: 0.03 }, ['#9aae34', '#f6f2cc'], (b) => ({
    fins: [tail(b, 'round', 0.22, 0.1, { color: '#d8d070', alpha: 0.45, rays: 9 }), ...smallFins(b, '#c8c060', 0.45)],
    pattern: (g, bb) => {
      mottle(g, bb, 91, 22, [0.02, 0.04], [rgba('#3a4a18', 0.65), rgba('#5a6a20', 0.5)], 0.006);
      blob(g, [[0.2, 0.06], [0.95, 0.06], [0.95, 0.3], [0.2, 0.3]], rgba('#fbf6d8', 0.85), 0.01);
      dot(g, 0.5, 0.11, 0.03, rgba('#2a3010', 0.6));
    },
    eye: { x: 0.84, y: -0.05, r: 0.05, iris: '#3fd0a0' },
    pec: { x: 0.74, y: 0.02, len: 0.07, w: 0.06, color: '#e0e0a0', alpha: 0.4 },
  }));

const valentini = () =>
  puffer({ px: 0.25, ph: 0.04, top: 0.17, bot: 0.17, tm: 0.45, pb: 0.6, pf: 0.7, snoutY: 0.03 }, ['#eeebe2', '#fbfaf4'], (b) => ({
    fins: [tail(b, 'round', 0.2, 0.11, { color: '#f2c23a', alpha: 0.85, rays: 9, edge: '#3a2a10' }), ...smallFins(b, '#f0d070', 0.5)],
    pattern: (g, bb) => {
      for (const [x, w] of [[0.8, 0.07], [0.62, 0.09], [0.45, 0.08], [0.3, 0.05]] as const)
        blob(g, [[x - w / 2, -0.3], [x + w / 2, -0.3], [x + w / 3, 0.04], [x - w / 3, 0.04]], '#1a1a1e', 0.004);
      mottle(g, bb, 92, 40, [0.006, 0.01], [rgba('#d0782a', 0.8)]);
      for (const a of [-0.6, -0.2, 0.3, 0.8])
        line(g, [[0.84, -0.05], [0.84 + Math.cos(a) * 0.12, -0.05 + Math.sin(a) * 0.1]], 0.006, rgba('#3ab8c8', 0.7));
    },
    eye: { x: 0.84, y: -0.05, r: 0.04, iris: '#3ab890' },
    pec: { x: 0.72, y: 0.02, len: 0.07, w: 0.06, color: '#f0e0a0', alpha: 0.45 },
  }));

const starPuffer = () =>
  puffer({ px: 0.25, ph: 0.045, top: 0.18, bot: 0.19, tm: 0.5, pb: 0.55, pf: 0.5, snoutY: 0.03 }, ['#1c2026', '#2e323a'], (b) => ({
    fins: [
      tail(b, 'round', 0.2, 0.11, { color: '#22262c', alpha: 0.85, rays: 9, pattern: (g) => mottle(g, b, 94, 40, [0.004, 0.007], ['#f4f4f0']) }),
      ...smallFins(b, '#22262c', 0.8),
    ],
    pattern: (g, bb) => {
      mottle(g, bb, 93, 160, [0.006, 0.011], ['#f6f6f2']);
      line(g, [[0.97, 0.02], [0.99, 0.04]], 0.02, '#e8c860');
    },
    eye: { x: 0.84, y: -0.05, r: 0.035, iris: '#c8a040' },
    pec: { x: 0.73, y: 0.02, len: 0.07, w: 0.06, color: '#30343c', alpha: 0.6 },
  }));

// ---------- seahorses ----------

/** Seahorse texture laid out straight along its spine: tail tip (x=0) to snout (x=1); top = back. */
function seahorseBody(): Body {
  const ring = (x: number, belly: number) => {
    if (x < 0.38) return 0.006 + 0.026 * Math.pow(x / 0.38, 0.8);
    if (x < 0.74) return 0.032 + belly * Math.sin(((x - 0.38) / 0.36) * Math.PI);
    if (x < 0.8) return 0.03;
    return -1;
  };
  const topH = (x: number) => {
    const r = ring(x, 0.026);
    if (r >= 0) return r;
    if (x < 0.93) return 0.045 + 0.03 * Math.exp(-Math.pow((x - 0.86) / 0.02, 2)); // coronet
    return 0.016;
  };
  const botH = (x: number) => {
    const r = ring(x, 0.055); // belly / pouch
    if (r >= 0) return r;
    return x < 0.93 ? 0.04 : 0.016;
  };
  const outline: Pt[] = [];
  const N = 60;
  for (let i = 0; i <= N; i++) outline.push([i / N, -topH(i / N)]);
  for (let i = N; i >= 0; i--) outline.push([i / N, botH(i / N)]);
  return { outline, top: (x) => -topH(x), bot: (x) => botH(x), px: 0, ph: 0.006 };
}

function seahorse(base: [string, string], spiny: boolean, accent: string): Look {
  return {
    body: seahorseBody(),
    base,
    fins: [],
    pattern: (g, bb) => {
      mottle(g, bb, spiny ? 101 : 102, 70, [0.004, 0.012], [rgba(accent, 0.5), rgba('#ffffff', 0.35)]);
      // bony rings
      for (let x = 0.03; x < 0.78; x += 0.024) {
        g.beginPath();
        g.moveTo(x, bb.top(x) - 0.01);
        g.lineTo(x, bb.bot(x) + 0.01);
        g.lineWidth = 0.004;
        g.strokeStyle = rgba('#3a2208', 0.3);
        g.stroke();
      }
    },
    over: (g, bb) => {
      // knobs (or spines) along the back
      for (let x = 0.06; x < 0.92; x += spiny ? 0.035 : 0.048) {
        const y = bb.top(x);
        if (spiny) line(g, [[x, y + 0.004], [x - 0.006, y - 0.022]], 0.005, accent);
        else dot(g, x, y + 0.003, 0.005, rgba(accent, 0.8));
      }
      line(g, [[0.83, 0.015], [0.95, 0.008]], 0.006, rgba(accent, 0.6));
    },
    eye: { x: 0.875, y: -0.005, r: 0.017, iris: '#c89a3a' },
    scales: { size: 0.02, alpha: 0 },
    gill: { x: 0.81, h: 0.03 },
    pec: { x: 0.84, y: 0.02, len: 0.035, w: 0.03, color: CLEAR, alpha: 0.45, rays: 6, angle: -0.3 },
    flutter: [{ x: 0.52, y: -0.045, len: 0.07, w: 0.09, color: CLEAR, alpha: 0.5, rays: 10, angle: 1.45 }],
    mouth: [1, 0],
    motion: { amp: 0.04, stiff: 0.5, wave: 0.3, freq: 1, speed: 10 },
    spine: 'seahorse',
    lengthFactor: 1.6,
  };
}

const yellowSeahorse = () => seahorse(['#e29a1a', '#f8d060'], false, '#6a3a08');
const spinySeahorse = () => seahorse(['#dcbc84', '#f6e4bc'], true, '#7a4a20');

/** Species drawn by their own actors instead of a fish look. */
type NotFish = 'duoi-lua' | 'trai-ngoc' | 'oc-tao-vang' | 'oc-nerite' | 'oc-sung';

const MAKERS: Record<Exclude<SpeciesId, NotFish>, () => Look> = {
  'den-lam': neon,
  'trang-nguyen': mandarin,
  'ca-he': clown,
  'thien-than-hoang-gia': regalAngel,
  'than-tien-moorish': moorishIdol,
  'duoi-gai-xanh': blueTang,
  'buom-mo-dai': longnose,
  'thien-than-lua': flameAngel,
  'mao-tien': lionfish,
  'hong-y-banggai': banggai,
  'rong-bien-nho': dragonet,
  'moi-tre-harlequin': tuskfish,
  'ca-mo': parrotfish,
  'bo-hom-vang': boxfish,
  'luon-ruy-bang': ribbonEel,
  'buom-sat': wroughtIron,
  'mat-trang': sunfish,
  'chuon-gurnard': gurnard,
  'muc-nang': cuttlefish,
  'bo-sung': cowfish,
  'duoi-gai-achilles': achilles,
  'tom-anh-dao': cherryShrimp,
  'tom-ong': crystalShrimp,
  'noc-lun': peaPuffer,
  'noc-valentini': valentini,
  'noc-cham-sao': starPuffer,
  'ngua-vang': yellowSeahorse,
  'ngua-gai': spinySeahorse,
};

export function lookFor(species: SpeciesId, tailColour?: string): Look {
  if (species === 'duoi-lua') return guppy(tailColour ?? '#e8505b');
  if (species === 'trai-ngoc' || species.startsWith('oc-')) throw new Error(`${species} has its own actor, not a fish look.`);
  return MAKERS[species as Exclude<SpeciesId, NotFish>]();
}
