/**
 * Seahorse spine: upright trunk, head bent forward, tail curled toward the belly. Built by
 * integrating a curvature profile from the tail tip (u=0) to the snout (u=1), then centred.
 * `curl` and `sway` let the caller make it breathe.
 */
export function seahorsePath(n: number, length: number, curl = 1, sway = 0): [number, number][] {
  const ds = length / (n - 1);
  // total turning: ~450 deg in the tail, a slight S in the trunk, 90 deg at the neck -> snout points +x
  const tailTurn = 7.85 * curl;
  // negative tail curvature makes the tail curl toward the belly side
  let th = tailTurn - Math.PI / 2 - sway;
  let x = 0;
  let y = 0;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    pts.push([x, y]);
    const u = i / (n - 1);
    let k: number;
    if (u < 0.38) k = (-tailTurn * 2 * (1 - u / 0.38)) / 0.38; // tight at the tip, opening up
    else if (u < 0.78) k = (sway * Math.sin(((u - 0.38) / 0.4) * Math.PI * 2)) / 0.4;
    else if (u < 0.88) k = (Math.PI / 2 + sway) / 0.1;
    else k = 0;
    th += k / (n - 1);
    x += ds * Math.cos(th);
    y += ds * Math.sin(th);
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [px, py] of pts) {
    x0 = Math.min(x0, px);
    x1 = Math.max(x1, px);
    y0 = Math.min(y0, py);
    y1 = Math.max(y1, py);
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return pts.map(([px, py]) => [px - cx, py - cy]);
}

/** Draw a straight rope texture bent along `pts` onto a 2D canvas (for still thumbnails). */
export function drawAlong(g: CanvasRenderingContext2D, tex: HTMLCanvasElement, pts: [number, number][]) {
  const n = pts.length;
  const sw = tex.width / (n - 1);
  for (let i = 0; i < n - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    g.save();
    g.translate(ax, ay);
    g.rotate(Math.atan2(by - ay, bx - ax));
    // slight overlap hides seams between slices
    g.drawImage(tex, i * sw, 0, sw + 1, tex.height, 0, -tex.height / 2, len + 1.5, tex.height);
    g.restore();
  }
}
