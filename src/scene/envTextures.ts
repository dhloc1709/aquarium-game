/** Canvas-painted textures for the tank scenery. */
import { rgba, rng } from './paint';

export const W = 1200;
export const H = 720;
export const SURFACE = 36;

/** Height of the sand at x (world px). */
export function floorY(x: number) {
  return 640 + 9 * Math.sin(x * 0.0055 + 0.6) + 5 * Math.sin(x * 0.017 + 1.3);
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function waterCanvas() {
  const [c, g] = canvas(4, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#6fd8cf');
  gr.addColorStop(0.18, '#3fb6c0');
  gr.addColorStop(0.55, '#1f7fa6');
  gr.addColorStop(1, '#0b3560');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 512);
  return c;
}

export function beamCanvas() {
  const [c, g] = canvas(96, 512);
  const v = g.createLinearGradient(0, 0, 0, 512);
  v.addColorStop(0, 'rgba(255,255,240,1)');
  v.addColorStop(0.7, 'rgba(255,255,240,0.35)');
  v.addColorStop(1, 'rgba(255,255,240,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 96, 512);
  // soft horizontal falloff
  g.globalCompositeOperation = 'destination-in';
  const h = g.createLinearGradient(0, 0, 96, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.5, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, 96, 512);
  return c;
}

export function sandCanvas() {
  const top = 610;
  const [c, g] = canvas(W, H - top);
  g.translate(0, -top);
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) g.lineTo(x, floorY(x));
  g.lineTo(W, H);
  g.closePath();
  const gr = g.createLinearGradient(0, top, 0, H);
  gr.addColorStop(0, '#d9c49a');
  gr.addColorStop(0.35, '#bfa478');
  gr.addColorStop(1, '#7d6646');
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  const r = rng(77);
  // grain
  for (let i = 0; i < 5000; i++) {
    const x = r() * W;
    const y = floorY(x) + r() * (H - floorY(x));
    g.fillStyle = rgba(r() > 0.5 ? '#f4e6c4' : '#6a5436', 0.25 + r() * 0.3);
    g.fillRect(x, y, 1.4, 1.4);
  }
  // pebbles
  const cols = ['#b3a491', '#9a8d7c', '#c9bba2', '#857a6c', '#bfa27a', '#ddd0b6'];
  for (let i = 0; i < 420; i++) {
    const x = r() * W;
    const y = floorY(x) + 6 + Math.pow(r(), 0.8) * (H - floorY(x) - 6);
    const rx = 1.5 + r() * (2 + (y - top) * 0.035);
    const ry = rx * (0.55 + r() * 0.25);
    const col = cols[Math.floor(r() * cols.length)];
    g.beginPath();
    g.ellipse(x, y + ry * 0.4, rx * 1.05, ry * 0.9, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fill();
    const pg = g.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 0, x, y, rx * 1.1);
    pg.addColorStop(0, rgba('#ffffff', 0.5));
    pg.addColorStop(0.25, col);
    pg.addColorStop(1, rgba('#4a3f33', 0.85));
    g.beginPath();
    g.ellipse(x, y, rx, ry, (r() - 0.5) * 0.6, 0, Math.PI * 2);
    g.fillStyle = pg;
    g.fill();
  }
  g.restore();
  // top edge shading so the sand line reads softly
  g.beginPath();
  for (let x = 0; x <= W; x += 10) g.lineTo(x, floorY(x) + 1);
  g.strokeStyle = 'rgba(255,245,220,0.35)';
  g.lineWidth = 2;
  g.stroke();
  return { canvas: c, top };
}

export function rockCanvas(seed: number, w: number, h: number) {
  const [c, g] = canvas(w, h);
  const r = rng(seed);
  const pts: [number, number][] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (Math.PI * i) / (n - 1);
    const k = 0.75 + r() * 0.25;
    pts.push([w / 2 + Math.cos(a) * (w / 2 - 4) * k, h - 2 + Math.sin(a) * (h - 6) * k]);
  }
  g.beginPath();
  g.moveTo(pts[0][0], h);
  for (const p of pts) g.lineTo(p[0], p[1]);
  g.lineTo(pts[n - 1][0], h);
  g.closePath();
  const gr = g.createLinearGradient(w * 0.3, 0, w * 0.7, h);
  gr.addColorStop(0, '#9aa3a0');
  gr.addColorStop(0.5, '#6b7470');
  gr.addColorStop(1, '#353b3a');
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 120; i++) {
    g.fillStyle = rgba(r() > 0.5 ? '#c8d0cc' : '#2a302e', 0.15);
    g.beginPath();
    g.ellipse(r() * w, r() * h, 2 + r() * 8, 1 + r() * 4, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // moss on top
  for (let i = 0; i < 90; i++) {
    const x = r() * w;
    g.fillStyle = rgba(r() > 0.5 ? '#4f9a3a' : '#2f6e2a', 0.6);
    g.beginPath();
    g.arc(x, h * 0.15 + r() * h * 0.3 + Math.abs(x - w / 2) * 0.35, 2 + r() * 4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  return c;
}

/** Turn an upright plant canvas (base at the bottom) so its base is on the left, as MeshRope expects. */
function forRope(src: HTMLCanvasElement) {
  const [c, g] = canvas(src.height, src.width);
  g.setTransform(0, 1, -1, 0, src.height, 0);
  g.drawImage(src, 0, 0);
  return c;
}

/** One plant blade, base at the bottom. */
export function bladeCanvas(c0: string, c1: string, w = 18) {
  const [c, g] = canvas(w, 256);
  const gr = g.createLinearGradient(0, 256, 0, 0);
  gr.addColorStop(0, c0);
  gr.addColorStop(1, c1);
  g.beginPath();
  g.moveTo(w * 0.2, 256);
  g.quadraticCurveTo(0, 120, w / 2, 2);
  g.quadraticCurveTo(w, 120, w * 0.8, 256);
  g.closePath();
  g.fillStyle = gr;
  g.fill();
  // midrib + light edge
  g.beginPath();
  g.moveTo(w / 2, 256);
  g.lineTo(w / 2, 10);
  g.strokeStyle = 'rgba(255,255,220,0.25)';
  g.lineWidth = 1;
  g.stroke();
  const sh = g.createLinearGradient(0, 0, w, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.25)');
  sh.addColorStop(0.5, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(255,255,255,0.12)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = sh;
  g.fillRect(0, 0, w, 256);
  return forRope(c);
}

/** Broad sword-plant leaf, base at the bottom. */
export function leafCanvas(c0: string, c1: string) {
  const [c, g] = canvas(48, 200);
  const gr = g.createLinearGradient(0, 200, 0, 0);
  gr.addColorStop(0, c0);
  gr.addColorStop(1, c1);
  g.beginPath();
  g.moveTo(22, 200);
  g.bezierCurveTo(2, 140, 4, 50, 24, 2);
  g.bezierCurveTo(44, 50, 46, 140, 26, 200);
  g.closePath();
  g.fillStyle = gr;
  g.fill();
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = 'rgba(230,255,200,0.3)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(24, 200);
  g.lineTo(24, 6);
  g.stroke();
  for (let y = 30; y < 190; y += 18) {
    g.beginPath();
    g.moveTo(24, y + 10);
    g.quadraticCurveTo(14, y + 4, 8, y - 6);
    g.moveTo(24, y + 10);
    g.quadraticCurveTo(34, y + 4, 40, y - 6);
    g.strokeStyle = 'rgba(230,255,200,0.12)';
    g.stroke();
  }
  const sh = g.createLinearGradient(0, 0, 48, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.3)');
  sh.addColorStop(0.5, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.15)');
  g.fillStyle = sh;
  g.fillRect(0, 0, 48, 200);
  return forRope(c);
}

export function bubbleCanvas() {
  const [c, g] = canvas(32, 32);
  const gr = g.createRadialGradient(16, 16, 6, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,255,255,0.05)');
  gr.addColorStop(0.8, 'rgba(255,255,255,0.25)');
  gr.addColorStop(1, 'rgba(255,255,255,0.75)');
  g.beginPath();
  g.arc(16, 16, 15, 0, Math.PI * 2);
  g.fillStyle = gr;
  g.fill();
  g.beginPath();
  g.arc(11, 10, 4, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fill();
  return c;
}

export function pelletCanvas() {
  const [c, g] = canvas(16, 16);
  const gr = g.createRadialGradient(6, 6, 0, 8, 8, 8);
  gr.addColorStop(0, '#f6c27a');
  gr.addColorStop(0.5, '#c46a2a');
  gr.addColorStop(1, '#6a3414');
  g.beginPath();
  g.ellipse(8, 8, 7, 6, 0.3, 0, Math.PI * 2);
  g.fillStyle = gr;
  g.fill();
  return c;
}

export function moteCanvas() {
  const [c, g] = canvas(8, 8);
  const gr = g.createRadialGradient(4, 4, 0, 4, 4, 4);
  gr.addColorStop(0, 'rgba(255,255,240,0.9)');
  gr.addColorStop(1, 'rgba(255,255,240,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 8, 8);
  return c;
}

export function vignetteCanvas() {
  const [c, g] = canvas(600, 360);
  const gr = g.createRadialGradient(300, 150, 120, 300, 180, 420);
  gr.addColorStop(0, 'rgba(0,10,30,0)');
  gr.addColorStop(1, 'rgba(0,10,30,0.55)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 600, 360);
  return c;
}
