// 12. 3D-ГЕОМЕТРИЯ
function roundedLocal(hx, hy, r, seg) {
const pts = [];
const corners = [[hx - r, -hy + r, -Math.PI / 2], [hx - r, hy - r, 0], [-hx + r, hy - r, Math.PI / 2], [-hx + r, -hy + r, Math.PI]];
for (const [cx, cy, a0] of corners) { for (let i = 0; i <= seg; i++) { const a = a0 + (Math.PI / 2) * i / seg; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } }
return pts;
}
function rectLocal(hx, hy) { return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]]; }
function drawPrism3D(s) {
const c = Math.cos(s.ang), sn = Math.sin(s.ang);
const W = (lx, ly, z) => [s.x + lx * c - ly * sn, s.y + lx * sn + ly * c, z];
const n = s.base.length;
const B = s.base.map(p => W(p[0], p[1], s.z0)); const T = (s.top || s.base).map(p => W(p[0], p[1], s.z1));
const body = [s.x, s.y, (s.z0 + s.z1) / 2];
const faces = [{ pts: T, n: [0, 0, 1] }];
for (let i = 0; i < n; i++) {
const j = (i + 1) % n;
const e = v3sub(B[j], B[i]); const up = v3sub(T[i], B[i]);
let nn = v3cross(e, up); const len = Math.hypot(nn[0], nn[1], nn[2]);
if (len < 1e-6) continue;
nn = [nn[0] / len, nn[1] / len, nn[2] / len];
const quad = [B[i], B[j], T[j], T[i]];
if (v3dot(nn, v3sub(centroid(quad), body)) < 0) nn = [-nn[0], -nn[1], -nn[2]];
faces.push({ pts: quad, n: nn });
}
for (const f of faces) {
const fc = centroid(f.pts); if (v3dot(f.n, v3sub(c3.P, fc)) <= 0) continue;
const lit = Math.max(0, v3dot(f.n, LIGHT)); const k = 0.45 + 0.55 * lit;
const scr = projectPoly(f.pts.map(toCam));
if (scr) fillScreen(scr, shade(s.color, k), shade(s.color, k * 0.7));
}
}
function makeCarGroup(x, y, ang, paint, steer = 0, braking = false, turnSignal = 0) {
const c = Math.cos(ang), s = Math.sin(ang);
const at = (lx, ly) => [x + lx * c - ly * s, y + lx * s + ly * c];
const hl = CAR.length / 2, hw = CAR.width / 2, wb = CAR.wheelBase / 2;
const sp = [];
const add = (lx, ly, a, base, top, z0, z1, color) => { const [px, py] = at(lx, ly); sp.push({ x: px, y: py, ang: a, base, top, z0, z1, color }); };
const wheel = roundedLocal(7.8, 3.2, 2.5, 1);
const halfTrack = CAR.trackWidth / 2;
const steerLeft = ackermannAngle(steer, -halfTrack); const steerRight = ackermannAngle(steer, halfTrack);
add(wb, -halfTrack, ang + steerLeft, wheel, null, 0, 15, '#111827');
add(wb, halfTrack, ang + steerRight, wheel, null, 0, 15, '#111827');
add(-wb, -halfTrack, ang, wheel, null, 0, 15, '#111827');
add(-wb, halfTrack, ang, wheel, null, 0, 15, '#111827');
add(hl + 0.5, -hw + 5, ang, rectLocal(1.5, 3.5), null, 11, 15, '#fde68a');
add(hl + 0.5, hw - 5, ang, rectLocal(1.5, 3.5), null, 11, 15, '#fde68a');
const tail = braking ? '#ff2222' : '#7f1d1d';
add(-hl - 0.5, -hw + 5, ang, rectLocal(2, 5), null, 10, 16, tail);
add(-hl - 0.5, hw - 5, ang, rectLocal(2, 5), null, 10, 16, tail);
add(14, -hw - 1.5, ang, rectLocal(2.5, 1.8), null, 19, 23, paint);
add(14, hw + 1.5, ang, rectLocal(2.5, 1.8), null, 19, 23, paint);
add(0, 0, ang, roundedLocal(hl, hw, 9, 2), null, 4, 20, paint);
add(-6, 0, ang, roundedLocal(27, 18.5, 8, 2), roundedLocal(21, 15, 6, 2), 20, 35, '#14213a');
add(-6, 0, ang, roundedLocal(21, 15, 6, 2), null, 35, 36.5, paint);
for (let i = -2; i <= 2; i++) add(hl - 1, i * 2.5, ang, rectLocal(0.6, 0.8), null, 8, 12, '#1f2937');
add(-hl - 0.2, 0, ang, rectLocal(0.4, 6), null, 8, 12, '#f1f5f9');
if (turnSignal !== 0) {
const sgn = turnSignal; const blinkOn = Math.floor(performance.now() / 300) % 2 === 0;
if (blinkOn) {
add(hl + 0.5, sgn * (hw - 3), ang, rectLocal(1.5, 1.5), null, 14, 17, '#fb923c');
add(-hl - 0.5, sgn * (hw - 3), ang, rectLocal(1.5, 1.5), null, 14, 17, '#fb923c');
}
}
return { x, y, ang, specs: sp };
}
function splitBox(obs) {
const ang = obs.angle || 0;
const h = obs.type === 'curb' ? 5 : 30; const color = obs.type === 'curb' ? '#64748b' : '#475569';
const alongX = obs.w >= obs.h; const L = alongX ? obs.w : obs.h; const T = alongX ? obs.h : obs.w;
const n = Math.max(1, Math.ceil(L / 110)); const seg = L / n;
const out = [];
for (let i = 0; i < n; i++) {
const off = -L / 2 + (i + 0.5) * seg;
const lx = alongX ? off : 0, ly = alongX ? 0 : off;
const cx = obs.x + lx * Math.cos(ang) - ly * Math.sin(ang);
const cy = obs.y + lx * Math.sin(ang) + ly * Math.cos(ang);
const hx = alongX ? seg / 2 : T / 2; const hy = alongX ? T / 2 : seg / 2;
out.push({ x: cx, y: cy, specs: [{ x: cx, y: cy, ang, base: rectLocal(hx, hy), top: null, z0: 0, z1: h, color }] });
}
return out;
}
function buildRuntime(lvl) {
const groups = [];
for (const obs of lvl.obstacles) {
if (obs.type === 'car') groups.push(makeCarGroup(obs.x, obs.y, obs.angle || 0, obs.color || '#475569', 0));
else groups.push(...splitBox(obs));
}
const rt = { groups, center: null, lane: null, edgeIn: null, edgeOut: null };
if (lvl.route) {
rt.center = roundedRoute(lvl.route.corners, lvl.route.r);
rt.lane = resampleClosed(offsetClosed(rt.center, LANE_OFFSET), 60);
rt.edgeIn = offsetClosed(rt.center, ROAD_HALF);
rt.edgeOut = offsetClosed(rt.center, -ROAD_HALF);
}
return rt;
}
const runtime = LEVELS.map(buildRuntime);

