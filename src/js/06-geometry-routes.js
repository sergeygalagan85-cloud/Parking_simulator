// 6. ГЕОМЕТРИЯ И КОЛЛИЗИИ
function getRectCorners(cx, cy, w, h, angle = 0) {
const cos = Math.cos(angle), sin = Math.sin(angle); const hw = w / 2, hh = h / 2;
return [
{ x: cx - hw * cos + hh * sin, y: cy - hw * sin - hh * cos },
{ x: cx + hw * cos + hh * sin, y: cy + hw * sin - hh * cos },
{ x: cx + hw * cos - hh * sin, y: cy + hw * sin + hh * cos },
{ x: cx - hw * cos - hh * sin, y: cy - hw * sin + hh * cos }
];
}
function getAxes(c) {
return [0, 1].map(i => { const dx = c[i + 1].x - c[i].x, dy = c[i + 1].y - c[i].y; const len = Math.hypot(dx, dy) || 1; return { x: -dy / len, y: dx / len }; });
}
function project(c, axis) {
let min = Infinity, max = -Infinity;
for (const p of c) { const d = p.x * axis.x + p.y * axis.y; if (d < min) min = d; if (d > max) max = d; }
return { min, max };
}
function polygonsCollide(c1, c2) {
for (const axis of [...getAxes(c1), ...getAxes(c2)]) {
const p1 = project(c1, axis), p2 = project(c2, axis);
if (p1.max < p2.min || p2.max < p1.min) return false;
}
return true;
}
function pointInRect(px, py, rect) {
const dx = px - rect.x, dy = py - rect.y; const cos = Math.cos(-rect.angle), sin = Math.sin(-rect.angle);
return Math.abs(dx * cos - dy * sin) <= rect.w / 2 && Math.abs(dx * sin + dy * cos) <= rect.h / 2;
}
function carCorners(x, y, angle) { return getRectCorners(x, y, CAR.length, CAR.width, angle); }


function rayRectDist(ox, oy, dx, dy, r) {
const c = Math.cos(-r.angle), s = Math.sin(-r.angle);
const lox = (ox - r.x) * c - (oy - r.y) * s; const loy = (ox - r.x) * s + (oy - r.y) * c;
const ldx = dx * c - dy * s; const ldy = dx * s + dy * c;
const hw = r.w / 2, hh = r.h / 2;
let tmin = -Infinity, tmax = Infinity;
if (Math.abs(ldx) < 1e-9) { if (lox < -hw || lox > hw) return null; }
else { let t1 = (-hw - lox) / ldx, t2 = (hw - lox) / ldx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
if (Math.abs(ldy) < 1e-9) { if (loy < -hh || loy > hh) return null; }
else { let t1 = (-hh - loy) / ldy, t2 = (hh - loy) / ldy; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
if (tmin > tmax || tmax < 0) return null;
return tmin >= 0 ? tmin : tmax;
}
function sensorDistance(ox, oy, dx, dy, lvl) {
let best = SENSOR_MAX;
const world = rayRectDist(ox, oy, dx, dy, WORLD_RECT); if (world !== null && world < best) best = world;
for (const obs of lvl.obstacles) { const d = rayRectDist(ox, oy, dx, dy, { x: obs.x, y: obs.y, w: obs.w, h: obs.h, angle: obs.angle || 0 }); if (d !== null && d >= 0 && d < best) best = d; }
for (const t of traffic) { const d = rayRectDist(ox, oy, dx, dy, { x: t.x, y: t.y, w: CAR.length, h: CAR.width, angle: t.angle }); if (d !== null && d >= 0 && d < best) best = d; }
return best;
}
function collides(lvl) {
const corners = carCorners(state.x, state.y, state.angle);
if (corners.some(p => p.x < 10 || p.x > WORLD_W - 10 || p.y < 10 || p.y > WORLD_H - 10)) return true;
for (const obs of lvl.obstacles) { if (polygonsCollide(corners, getRectCorners(obs.x, obs.y, obs.w, obs.h, obs.angle || 0))) return true; }
for (const t of traffic) { if (polygonsCollide(corners, carCorners(t.x, t.y, t.angle))) return true; }
return false;
}
function registerHit() {
if (state.hitCooldown > 0) return;
state.hits++; state.hitCooldown = 0.45; state.hitFlash = 0.35; state.shake = 1;
beep(140, 0.12, 'sawtooth', 0.12); vibrate(30);
spawnSparks(state.x + Math.cos(state.angle) * CAR.length / 2, state.y + Math.sin(state.angle) * CAR.length / 2);
}
function pushTrail(x, y) {
const last = state.trail[state.trail.length - 1];
if (!last || Math.hypot(x - last.x, y - last.y) > 9) { state.trail.push({ x, y }); if (state.trail.length > 100) state.trail.shift(); }
}

// 7. ГЕОМЕТРИЯ МАРШРУТОВ
function roundedRoute(corners, R) {
const n = corners.length; const out = [];
for (let i = 0; i < n; i++) {
const P = corners[i], A = corners[(i - 1 + n) % n], B = corners[(i + 1) % n];
const u1 = v2norm(v2sub(A, P)), u2 = v2norm(v2sub(B, P));
const theta = Math.acos(clamp(v2dot(u1, u2), -1, 1));
const t = R / Math.tan(theta / 2);
const T1 = [P[0] + u1[0] * t, P[1] + u1[1] * t]; const T2 = [P[0] + u2[0] * t, P[1] + u2[1] * t];
const bis = v2norm([u1[0] + u2[0], u1[1] + u2[1]]); const dC = R / Math.sin(theta / 2);
const C = [P[0] + bis[0] * dC, P[1] + bis[1] * dC];
const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); const a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]);
let da = a2 - a1; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
for (let k = 0; k <= 8; k++) { const a = a1 + da * k / 8; out.push([C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]); }
}
return out;
}
function offsetClosed(pts, d) {
const n = pts.length;
return pts.map((p, i) => {
const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
const t1 = v2norm(v2sub(p, a)), t2 = v2norm(v2sub(b, p));
const n1 = [-t1[1], t1[0]], n2 = [-t2[1], t2[0]];
const m = v2norm([n1[0] + n2[0], n1[1] + n2[1]]);
const k = d / Math.max(0.3, v2dot(m, n1));
return [p[0] + m[0] * k, p[1] + m[1] * k];
});
}
function resampleClosed(pts, step) {
const out = []; const n = pts.length;
for (let i = 0; i < n; i++) {
const a = pts[i], b = pts[(i + 1) % n];
const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
const k = Math.max(1, Math.round(len / step));
for (let j = 0; j < k; j++) { const t = j / k; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
}
return out;
}
