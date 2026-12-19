// 16. РЕНДЕР 3D
function buildCamera3D(mode) {
const yaw = cam.yaw; const base = CAM3[mode]; const D = base.D; const H = base.H;
const P = [cam.x - Math.cos(yaw) * D, cam.y - Math.sin(yaw) * D, H];
const Q = [cam.x + Math.cos(yaw) * 30, cam.y + Math.sin(yaw) * 30, 14];
const F = v3norm(v3sub(Q, P)); const R = v3norm(v3cross([0, 0, 1], F)); const U = v3cross(F, R);
const focal = viewH * 0.95 * clamp(cam.scale, 0.4, 2.0);
c3 = { P, F, R, U, focal, cx: viewW / 2 + shakeX, cy: viewH / 2 + shakeY };
}
// Контактная тень под машиной: мягкий широкий слой и тёмное ядро под колёсами
function drawCarShadow3D(x, y, ang, length, width) {
const c = Math.cos(ang), s = Math.sin(ang);
for (const [k, fill] of [[1.12, 'rgba(0,0,0,0.16)'], [0.92, 'rgba(0,0,0,0.3)']]) {
const rx = length / 2 * k, ry = width / 2 * k;
const pts = [];
for (let i = 0; i < 16; i++) {
const a = i / 16 * Math.PI * 2; const lx = rx * Math.cos(a), ly = ry * Math.sin(a);
pts.push([x + lx * c - ly * s, y + lx * s + ly * c, 0.35]);
}
const scr = projectPoly(pts.map(toCam)); if (scr) fillScreen(scr, fill, null);
}
}
function drawHeadlights3D() {
const c = Math.cos(state.angle), sn = Math.sin(state.angle);
const hl = CAR.length / 2, hw = CAR.width / 2; const lightLen = 220;
for (const side of [-1, 1]) {
const fx = state.x + c * (hl - 2) - sn * (side * hw * 0.6);
const fy = state.y + sn * (hl - 2) + c * (side * hw * 0.6);
const a1 = state.angle - 0.35, a2 = state.angle + 0.35;
const p1 = toCam([fx, fy, 10]); const p2 = toCam([fx + Math.cos(a1) * lightLen, fy + Math.sin(a1) * lightLen, 0.35]);
const p3 = toCam([fx + Math.cos(a2) * lightLen, fy + Math.sin(a2) * lightLen, 0.35]);
if (p1[2] < NEAR || p2[2] < NEAR || p3[2] < NEAR) continue;
const s1 = [c3.cx + p1[0] * c3.focal / p1[2], c3.cy - p1[1] * c3.focal / p1[2]];
const s2 = [c3.cx + p2[0] * c3.focal / p2[2], c3.cy - p2[1] * c3.focal / p2[2]];
const s3 = [c3.cx + p3[0] * c3.focal / p3[2], c3.cy - p3[1] * c3.focal / p3[2]];
const grd = ctx.createLinearGradient(s1[0], s1[1], (s2[0] + s3[0]) / 2, (s2[1] + s3[1]) / 2);
grd.addColorStop(0, 'rgba(255,250,200,0.4)'); grd.addColorStop(1, 'rgba(255,250,200,0)');
ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(s1[0], s1[1]); ctx.lineTo(s2[0], s2[1]); ctx.lineTo(s3[0], s3[1]); ctx.closePath(); ctx.fill();
}
}
function render3D(lvl) {
const g = ctx.createLinearGradient(0, 0, 0, viewH);
if (nightMode) { g.addColorStop(0, '#050810'); g.addColorStop(0.5, '#02040a'); g.addColorStop(1, '#000000'); }
else { g.addColorStop(0, '#1a2536'); g.addColorStop(0.5, '#0c121b'); g.addColorStop(1, '#0b0f15'); }
ctx.fillStyle = g; ctx.fillRect(0, 0, viewW, viewH);
if (!nightMode) {
// солнечное свечение в небе
const sg = ctx.createRadialGradient(viewW * 0.78, viewH * 0.1, 10, viewW * 0.78, viewH * 0.1, viewH * 0.7);
sg.addColorStop(0, 'rgba(255,214,160,0.2)'); sg.addColorStop(1, 'rgba(255,214,160,0)');
ctx.fillStyle = sg; ctx.fillRect(0, 0, viewW, viewH);
}
buildCamera3D(VIEW_MODES[viewMode]);
activeGPoly = gPoly3D;
drawGround(lvl);
if (nightMode) drawHeadlights3D();
const rt = runtime[levelIdx];
const groups = rt ? rt.groups.slice() : [];
if (rt) for (const p of rt.props) groups.push(p);
const sigOf = (steer) => (Math.abs(steer) > 0.15 ? Math.sign(steer) : 0);
for (const t of traffic) groups.push(makeCarGroup(t.x, t.y, t.angle, t.color, t.steer, !!t.braking, sigOf(t.steer)));
const braking = computeBraking();
groups.push(makeCarGroup(state.x, state.y, state.angle, state.hitFlash > 0 ? '#ef4444' : playerPaint(), state.steer, braking, state.turnSignal));
const eye = c3.P;
for (const grp of groups) grp.dist = Math.hypot(grp.x - eye[0], grp.y - eye[1], 20 - eye[2]);
groups.sort((a, b) => b.dist - a.dist);
for (const grp of groups) {
if (grp.specs.length > 8) drawCarShadow3D(grp.x, grp.y, grp.ang || 0, CAR.length, CAR.width);
for (const sp of grp.specs) drawPrism3D(sp);
}
drawSparks3D();
if (braking) {
const c = Math.cos(state.angle), sn = Math.sin(state.angle);
const hl = CAR.length / 2;
const rx = state.x - c * (hl + 4), ry = state.y - sn * (hl + 4);
const p = toCam([rx, ry, 12]);
if (p[2] >= NEAR) {
const sx = c3.cx + p[0] * c3.focal / p[2]; const sy = c3.cy - p[1] * c3.focal / p[2];
const grd = ctx.createRadialGradient(sx, sy, 2, sx, sy, 28);
grd.addColorStop(0, 'rgba(255,60,60,0.55)'); grd.addColorStop(1, 'rgba(255,60,60,0)');
ctx.fillStyle = grd; ctx.fillRect(sx - 28, sy - 28, 56, 56);
}
}
if (nightMode) {
const vg = ctx.createRadialGradient(viewW / 2, viewH / 2, 100, viewW / 2, viewH / 2, 400);
vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.7, 'rgba(0,0,0,0.7)'); vg.addColorStop(1, 'rgba(0,0,0,0.95)');
ctx.fillStyle = vg; ctx.fillRect(0, 0, viewW, viewH);
}
}
