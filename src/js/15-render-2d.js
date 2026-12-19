// 15. РЕНДЕР 2D
function computeBraking() {
const gas = keys.ArrowUp || keys.KeyW || touch.gas;
const rev = keys.ArrowDown || keys.KeyS || touch.rev;
return !!(touch.brake || keys.Space || keys.ArrowDown || keys.KeyS || (touch.rev && state.speed > 5) || (state.speed > 20 && !gas && !rev));
}
function drawCarBody2D(x, y, w, h, angle, color, isPlayer = false, steer = 0, brake = false, signal = 0) {
ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
ctx.fillStyle = isPlayer ? '#0369a1' : '#334155';
ctx.fillRect(w * 0.14, -CAR.mirrorSpan / 2, 9, 6); ctx.fillRect(w * 0.14, CAR.mirrorSpan / 2 - 6, 9, 6);
const wheelL = 18, wheelW = 7;
const frontX = isPlayer ? CAR.wheelBase / 2 : w / 2 - 18;
const rearX = isPlayer ? -CAR.wheelBase / 2 : -w / 2 + 18;
const wheelY = CAR.trackWidth / 2;
const steerLeft = ackermannAngle(steer, -wheelY); const steerRight = ackermannAngle(steer, wheelY);
const drawWheel = (wx, wy, wa) => { ctx.save(); ctx.translate(wx, wy); ctx.rotate(wa); ctx.fillStyle = '#0d1117'; ctx.beginPath(); ctx.roundRect(-wheelL / 2, -wheelW / 2, wheelL, wheelW, 2); ctx.fill(); ctx.restore(); };
drawWheel(rearX, -wheelY, 0); drawWheel(rearX, wheelY, 0);
drawWheel(frontX, -wheelY, steerLeft); drawWheel(frontX, wheelY, steerRight);
ctx.fillStyle = isPlayer && state.hitFlash > 0 ? '#ef4444' : color;
ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 9); ctx.fill();
ctx.lineWidth = 1.6; ctx.strokeStyle = isPlayer ? '#7dd3fc' : 'rgba(255,255,255,0.2)'; ctx.stroke();
ctx.fillStyle = '#0c1624';
ctx.beginPath(); ctx.roundRect(w / 2 - 32, -h / 2 + 4, 15, h - 8, 3); ctx.fill();
ctx.beginPath(); ctx.roundRect(-w / 2 + 12, -h / 2 + 5, 11, h - 10, 2); ctx.fill();
ctx.fillStyle = isPlayer ? '#fef08a' : '#cbd5e1';
ctx.fillRect(w / 2 - 3, -h / 2 + 4, 3, 8); ctx.fillRect(w / 2 - 3, h / 2 - 12, 3, 8);
const braking = isPlayer ? computeBraking() : brake;
if (braking) {
const g = ctx.createRadialGradient(-w / 2 - 2, 0, 4, -w / 2 - 2, 0, 18);
g.addColorStop(0, 'rgba(255,60,60,0.55)'); g.addColorStop(1, 'rgba(255,60,60,0)');
ctx.fillStyle = g; ctx.fillRect(-w / 2 - 20, -h / 2 - 6, 36, h + 12);
}
ctx.fillStyle = braking ? '#ff2222' : '#7f1d1d';
ctx.fillRect(-w / 2 - 2, -h / 2 + 3, 4, 10); ctx.fillRect(-w / 2 - 2, h / 2 - 13, 4, 10);
const sgn = isPlayer ? state.turnSignal : signal;
if (sgn !== 0) {
const blink = Math.floor(performance.now() / 300) % 2 === 0;
if (blink) {
ctx.fillStyle = '#fb923c';
ctx.fillRect(w / 2 - 6, sgn * (h / 2 - 10) - 3, 6, 6);
ctx.fillRect(-w / 2, sgn * (h / 2 - 10) - 3, 6, 6);
}
}
ctx.restore();
}
function drawObstacles2D(lvl) {
for (const obs of lvl.obstacles) {
if (obs.type === 'car') drawCarBody2D(obs.x, obs.y, obs.w, obs.h, obs.angle || 0, obs.color || '#475569', false, 0);
else {
ctx.save(); ctx.translate(obs.x, obs.y); ctx.rotate(obs.angle || 0);
if (obs.type === 'curb') {
const stripes = 8; const sw = obs.w / stripes, sh = obs.h / stripes;
for (let i = 0; i < stripes; i++) for (let j = 0; j < stripes; j++) {
ctx.fillStyle = (i + j) % 2 === 0 ? '#f59e0b' : '#1f2937';
ctx.fillRect(-obs.w / 2 + i * sw, -obs.h / 2 + j * sh, sw, sh);
}
} else {
ctx.fillStyle = '#334155'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
ctx.fillRect(-obs.w / 2, -obs.h / 2, obs.w, obs.h); ctx.strokeRect(-obs.w / 2, -obs.h / 2, obs.w, obs.h);
}
ctx.restore();
}
}
}
// Статичный слой поля (поверхность, дорога, разметка, припаркованные машины) рисуется один раз
// и потом копируется одной операцией. Пересобирается только при смене уровня или ночного режима.
let staticLayer = null, staticLvl = null, staticNight = null;
function ensureStaticLayer(lvl) {
if (staticLayer && staticLvl === lvl && staticNight === nightMode) return staticLayer;
const W = Math.round((WORLD_W + 2 * LAYER_PAD) * LAYER_K), H = Math.round((WORLD_H + 2 * LAYER_PAD) * LAYER_K);
const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
const lc = cv.getContext('2d');
lc.setTransform(LAYER_K, 0, 0, LAYER_K, LAYER_PAD * LAYER_K, LAYER_PAD * LAYER_K);
const mainCtx = ctx, prevPoly = activeGPoly;
ctx = lc; activeGPoly = gPoly2D;
try { drawGroundStatic(lvl); drawObstacles2D(lvl); }
finally { ctx = mainCtx; activeGPoly = prevPoly; }
staticLayer = cv; staticLvl = lvl; staticNight = nightMode;
return cv;
}
function render2D(lvl) {
if (nightMode) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, viewW, viewH); }
else { ctx.fillStyle = '#0b0f15'; ctx.fillRect(0, 0, viewW, viewH); }
const s = cam.scale; const cx = cam.x; const cy = cam.y;
ctx.save(); ctx.translate(viewW / 2 + shakeX, viewH / 2 + shakeY); ctx.scale(s, s); ctx.translate(-cx, -cy);
activeGPoly = gPoly2D;
drawGroundOuter();
const layer = ensureStaticLayer(lvl);
ctx.drawImage(layer, -LAYER_PAD, -LAYER_PAD, WORLD_W + 2 * LAYER_PAD, WORLD_H + 2 * LAYER_PAD);
drawGroundDynamic(lvl);
if (nightMode) {
const c = Math.cos(state.angle), sn = Math.sin(state.angle);
const hl = CAR.length / 2, hw = CAR.width / 2; const lightLen = 220;
for (const side of [-1, 1]) {
const fx = state.x + c * (hl - 2) - sn * (side * hw * 0.6);
const fy = state.y + sn * (hl - 2) + c * (side * hw * 0.6);
const g = ctx.createRadialGradient(fx, fy, 5, fx + c * lightLen * 0.5, fy + sn * lightLen * 0.5, lightLen);
g.addColorStop(0, 'rgba(255,250,200,0.35)'); g.addColorStop(1, 'rgba(255,250,200,0)');
ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx, fy);
const a1 = state.angle - 0.35, a2 = state.angle + 0.35;
ctx.lineTo(fx + Math.cos(a1) * lightLen, fy + Math.sin(a1) * lightLen);
ctx.lineTo(fx + Math.cos(a2) * lightLen, fy + Math.sin(a2) * lightLen);
ctx.closePath(); ctx.fill();
}
}
for (const t of traffic) {
drawCarBody2D(t.x, t.y, CAR.length, CAR.width, t.angle, t.color, false, t.steer, !!t.braking, Math.abs(t.steer) > 0.15 ? Math.sign(t.steer) : 0);
}
drawCarBody2D(state.x, state.y, CAR.length, CAR.width, state.angle, playerPaint(), true, state.steer);
drawSparks2D();
ctx.restore();
if (nightMode) {
const g = ctx.createRadialGradient(viewW / 2, viewH / 2, 80, viewW / 2, viewH / 2, 400);
g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0.95)');
ctx.fillStyle = g; ctx.fillRect(0, 0, viewW, viewH);
}
}
