// 14. РАЗМЕТКА
function gPoly(pts, color) { activeGPoly(pts, color); }
function gPoly2D(pts, color) {
ctx.beginPath();
pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function gPoly3D(pts, color) {
const scr = projectPoly(pts.map(p => toCam([p[0], p[1], GROUND_Z])));
if (scr) fillScreen(scr, color, null);
}
function dashify(a, b, on, off) {
const out = []; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1e-6) return out;
const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
let t = 0;
while (t < len) {
const t2 = Math.min(len, t + on);
out.push([[a[0] + ux * t, a[1] + uy * t], [a[0] + ux * t2, a[1] + uy * t2]]);
t = t2 + off;
}
return out;
}
function gLine(pts, width, color, dash) {
const hw = width / 2;
for (let i = 0; i < pts.length - 1; i++) {
const a = pts[i], b = pts[i + 1];
const segs = dash ? dashify(a, b, dash[0], dash[1]) : [[a, b]];
for (const [p, q] of segs) {
const dx = q[0] - p[0], dy = q[1] - p[1]; const len = Math.hypot(dx, dy);
if (len < 1e-6) continue;
const nx = -dy / len * hw, ny = dx / len * hw;
gPoly([[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]], color);
}
}
}
const closed = (pts) => (pts ? [...pts, pts[0]] : null);

function predictedTracks() {
const half = CAR.wheelBase / 2;
const dir = (touch.rev || state.gear === 'R') ? -1 : 1;
const steps = 22, stepLen = 8 * dir;
let a = state.angle;
let rx = state.x - Math.cos(a) * half; let ry = state.y - Math.sin(a) * half;
const left = [], right = [], rearLeft = [], rearRight = [], frontLeft = [], frontRight = [];
const halfW = CAR.width / 2, halfTrack = CAR.trackWidth / 2;
for (let i = 0; i < steps; i++) {
const dA = (stepLen / CAR.wheelBase) * Math.tan(state.steer);
rx += Math.cos(a + dA / 2) * stepLen; ry += Math.sin(a + dA / 2) * stepLen; a += dA;
const cx = rx + Math.cos(a) * half; const cy = ry + Math.sin(a) * half;
const c = Math.cos(a), sn = Math.sin(a), nx = -sn, ny = c;
left.push([cx + nx * halfW, cy + ny * halfW]); right.push([cx - nx * halfW, cy - ny * halfW]);
rearLeft.push([rx + nx * halfTrack, ry + ny * halfTrack]); rearRight.push([rx - nx * halfTrack, ry - ny * halfTrack]);
frontLeft.push([rx + c * CAR.wheelBase + nx * halfTrack, ry + sn * CAR.wheelBase + ny * halfTrack]);
frontRight.push([rx + c * CAR.wheelBase - nx * halfTrack, ry + sn * CAR.wheelBase - ny * halfTrack]);
}
return { left, right, rearLeft, rearRight, frontLeft, frontRight, dir };
}

function drawGround(lvl) {
const rt = runtime[levelIdx];
const PAD = 400;
gPoly([[-PAD, -PAD], [WORLD_W + PAD, -PAD], [WORLD_W + PAD, WORLD_H + PAD], [-PAD, WORLD_H + PAD]], '#1a2230');
gPoly([[0, 0], [WORLD_W, 0], [WORLD_W, WORLD_H], [0, WORLD_H]], nightMode ? '#0a0e14' : '#242e3c');
gLine([[0, 0], [WORLD_W, 0], [WORLD_W, WORLD_H], [0, WORLD_H], [0, 0]], 4, '#3b4b61', null);
if (rt && rt.center) {
gLine(closed(rt.edgeIn), 3, '#e2e8f0', null);
gLine(closed(rt.edgeOut), 3, '#e2e8f0', null);
gLine(closed(rt.center), 2.5, 'rgba(226,232,240,0.7)', [16, 12]);
for (let i = 20; i < rt.center.length - 2; i += 40) {
const a = rt.center[i], b = rt.center[(i + 1) % rt.center.length];
const dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy) || 1;
const ux = dx / len, uy = dy / len; const nx = -uy, ny = ux;
const tip = [a[0] + ux * 12, a[1] + uy * 12];
const base1 = [a[0] - ux * 4 + nx * 6, a[1] - uy * 4 + ny * 6];
const base2 = [a[0] - ux * 4 - nx * 6, a[1] - uy * 4 - ny * 6];
gPoly([tip, base1, base2], 'rgba(226,232,240,0.5)');
}
}
const footprints = lvl.obstacles.filter(o => o.type === 'car');
for (const t of traffic) footprints.push({ x: t.x, y: t.y, w: CAR.length, h: CAR.width, angle: t.angle });
footprints.push({ x: state.x, y: state.y, w: CAR.length, h: CAR.width, angle: state.angle });
for (const f of footprints) gPoly(toPts(getRectCorners(f.x, f.y, f.w + 6, f.h + 6, f.angle || 0)), 'rgba(0,0,0,0.28)');
for (const o of lvl.obstacles) {
if (o.type !== 'car') continue;
const c = toPts(getRectCorners(o.x, o.y, CAR.length + 20, CAR.width + 20, o.angle || 0));
gLine([c[0], c[1], c[2], c[3], c[0]], 2.5, 'rgba(241,245,249,0.85)', null);
}
if (!freeMode && lvl.target && lvl.target.w > 0) {
const ok = state.overlapPct === 100;
const tz = toPts(getRectCorners(lvl.target.x, lvl.target.y, lvl.target.w, lvl.target.h, lvl.target.angle));
gPoly(tz, ok ? 'rgba(34,197,94,0.5)' : 'rgba(34,197,94,0.3)');
gLine([tz[0], tz[1], tz[2], tz[3], tz[0]], 3.5, ok ? '#4ade80' : '#22c55e', [10, 6]);
const pSize = Math.min(lvl.target.w, lvl.target.h) * 0.4;
if (viewMode === 2) {
ctx.save(); ctx.translate(lvl.target.x, lvl.target.y); ctx.rotate(lvl.target.angle);
ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = `bold ${pSize}px sans-serif`;
ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', 0, 0); ctx.restore();
}
}
if (state.trail.length > 1) {
const halfTrack = CAR.trackWidth / 2;
for (let side of [-1, 1]) {
const path = [];
for (let i = 0; i < state.trail.length; i++) {
const p = state.trail[i]; const q = state.trail[Math.min(i + 1, state.trail.length - 1)];
const dx = q.x - p.x, dy = q.y - p.y; const len = Math.hypot(dx, dy) || 1;
const nx = -dy / len, ny = dx / len;
path.push([p.x + nx * halfTrack * side, p.y + ny * halfTrack * side]);
}
const alpha = Math.min(0.35, state.trail.length / 100 * 0.35);
gLine(path, 3, `rgba(20,20,20,${alpha})`, null);
}
}
if (showGuides) {
const tr = predictedTracks();
const col = tr.dir < 0 ? 'rgba(245,158,11,0.7)' : 'rgba(56,189,248,0.7)';
gLine(tr.left, 2.2, col, null); gLine(tr.right, 2.2, col, null);
gLine(tr.rearLeft, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
gLine(tr.rearRight, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
gLine(tr.frontLeft, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
gLine(tr.frontRight, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
}
}
