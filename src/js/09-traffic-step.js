// 9. ТРАФИК
function trafficBlocked(t, lvl) {
const cs = carCorners(t.x, t.y, t.angle);
if (cs.some(p => p.x < 10 || p.x > WORLD_W - 10 || p.y < 10 || p.y > WORLD_H - 10)) return true;
for (const obs of lvl.obstacles) { if (polygonsCollide(cs, getRectCorners(obs.x, obs.y, obs.w, obs.h, obs.angle || 0))) return true; }
if (lvl.target && lvl.target.w > 0 && cs.some(p => pointInRect(p.x, p.y, lvl.target))) return true;
if (polygonsCollide(cs, carCorners(state.x, state.y, state.angle))) return true;
for (const o of traffic) { if (o !== t && polygonsCollide(cs, carCorners(o.x, o.y, o.angle))) return true; }
return false;
}
function aheadDistance(t, lvl) {
const c = Math.cos(t.angle), s = Math.sin(t.angle), half = CAR.length / 2;
const ox = t.x + c * half, oy = t.y + s * half;
let best = SENSOR_MAX * 2;
const consider = (rect) => { const d = rayRectDist(ox, oy, c, s, rect); if (d !== null && d >= 0 && d < best) best = d; };
for (const obs of lvl.obstacles) consider({ x: obs.x, y: obs.y, w: obs.w, h: obs.h, angle: obs.angle || 0 });
for (const o of traffic) if (o !== t) consider({ x: o.x, y: o.y, w: CAR.length, h: CAR.width, angle: o.angle });
consider({ x: state.x, y: state.y, w: CAR.length, h: CAR.width, angle: state.angle });
return best;
}
function updateTraffic(dt) {
const lvl = LEVELS[levelIdx];
for (const t of traffic) {
const ahead = aheadDistance(t, lvl);
let target = t.base;
if (ahead < 40) target = 0; else if (ahead < 120) target = t.base * 0.5;
t.braking = target < t.v - 0.5 || t.v < 0.5; // стоп-сигналы трафика
const accel = target < t.v ? 140 : 45;
t.v += clamp(target - t.v, -accel * dt, accel * dt);
const n = t.path.length; let tgt = t.path[t.wp];
if (Math.hypot(tgt[0] - t.x, tgt[1] - t.y) < 40) { t.wp = (t.wp + 1) % n; tgt = t.path[t.wp]; }
const desired = Math.atan2(tgt[1] - t.y, tgt[0] - t.x);
const err = angleDiff(t.angle, desired);
const wantSteer = clamp(err * 1.6, -CAR.maxWheelAngle * 0.9, CAR.maxWheelAngle * 0.9);
t.steer += (wantSteer - t.steer) * Math.min(1, dt * 3);
const half = CAR.wheelBase / 2; const SUB = 2, h = dt / SUB;
let blockedNow = false;
for (let i = 0; i < SUB; i++) {
const prev = { x: t.x, y: t.y, angle: t.angle };
const a0 = t.angle;
const rearX0 = t.x - Math.cos(a0) * half; const rearY0 = t.y - Math.sin(a0) * half;
const d = Math.max(0, t.v) * h;
const dA = (d / CAR.wheelBase) * Math.tan(t.steer);
const rx = rearX0 + Math.cos(a0 + dA / 2) * d; const ry = rearY0 + Math.sin(a0 + dA / 2) * d;
t.angle = a0 + dA;
t.x = rx + Math.cos(t.angle) * half; t.y = ry + Math.sin(t.angle) * half;
if (trafficBlocked(t, lvl)) { t.x = prev.x; t.y = prev.y; t.angle = prev.angle; t.v = 0; blockedNow = true; break; }
}
// Если машина долго не может ехать, переставляем её вперёд по маршруту (иначе она упирается навсегда)
t.blockedT = blockedNow ? (t.blockedT || 0) + dt : 0;
const limit = playerTouches(t) ? TRAFFIC_STUCK_PLAYER : TRAFFIC_STUCK_TIME;
if (t.blockedT > limit) respawnTraffic(t, lvl);
}
}
function playerTouches(t) {
return polygonsCollide(carCorners(t.x, t.y, t.angle), carCorners(state.x, state.y, state.angle));
}
function respawnTraffic(t, lvl) {
const n = t.path.length;
for (let k = 1; k < n; k++) {
const idx = (t.wp + k) % n;
const p = t.path[idx], q = t.path[(idx + 1) % n];
const probe = { x: p[0], y: p[1], angle: Math.atan2(q[1] - p[1], q[0] - p[0]), steer: 0, color: t.color, base: t.base, v: 0 };
if (!trafficBlocked(probe, lvl)) {
t.x = probe.x; t.y = probe.y; t.angle = probe.angle;
t.wp = (idx + 1) % n; t.steer = 0; t.v = t.base * 0.5; t.blockedT = 0;
return;
}
}
t.blockedT = 0; // свободного места нет: попробуем снова позже
}
function spawnTraffic(lvl, rt) {
if (!rt || !rt.lane) return [];
const path = rt.lane; const n = path.length;
if (n === 0) return [];
return lvl.traffic.map(cfg => {
let i = Math.floor(cfg.at * n) % n;
for (let k = 0; k < n; k++) {
const p = path[i];
const tooCloseStart = Math.hypot(p[0] - lvl.start.x, p[1] - lvl.start.y) < TRAFFIC_SAFE_DIST;
const tooCloseTarget = lvl.target && lvl.target.w > 0 && pointInRect(p[0], p[1], lvl.target);
if (!tooCloseStart && !tooCloseTarget) break;
i = (i + 1) % n;
}
const p = path[i], q = path[(i + 1) % n];
return { x: p[0], y: p[1], angle: Math.atan2(q[1] - p[1], q[0] - p[0]), color: cfg.color, base: cfg.v * (0.9 + Math.random() * 0.2), v: cfg.v * 0.6, steer: 0, wp: (i + 1) % n, path };
});
}
function stepPhysics(dt) {
const lvl = LEVELS[levelIdx];
if (state.hitCooldown > 0) state.hitCooldown -= dt;
if (state.hitFlash > 0) state.hitFlash -= dt;
if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
if (state.timerRunning && !state.won && !freeMode) state.time += dt;
if (!state.won) { updateTraffic(dt); updateSteering(dt); updateSpeed(dt); moveCar(dt, lvl); }
updateSensors(lvl);
if (!state.won) evaluateParking(lvl);
updateHud();
updateEngineSound();
for (let i = confetti.length - 1; i >= 0; i--) {
const c = confetti[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 400 * dt; c.life -= dt;
if (c.life <= 0) confetti.splice(i, 1);
}
const minDist = Math.min(state.sensF, state.sensR) / PPM;
if (minDist < 0.8 && Math.abs(state.speed) > 5) {
beepTimer -= dt;
if (beepTimer <= 0) { const freq = 600 + (0.8 - minDist) * 1200; beep(freq, 0.06, 'sine', 0.06); beepTimer = 0.12 + minDist * 0.4; }
} else beepTimer = 0;
}
