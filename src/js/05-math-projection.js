// 5. ВЕКТОРНАЯ МАТЕМАТИКА
const v3sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const v3dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const v3cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const v3norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const v2sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const v2dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const v2norm = (a) => { const l = Math.hypot(a[0], a[1]); return l < 1e-9 ? [0, 0] : [a[0] / l, a[1] / l]; };
const centroid = (pts) => { let x = 0, y = 0, z = 0; for (const p of pts) { x += p[0]; y += p[1]; z += p[2]; } const n = pts.length; return [x / n, y / n, z / n]; };
const LIGHT = v3norm([-0.35, -0.5, 0.8]);

function toCam(p) {
const dx = p[0] - c3.P[0], dy = p[1] - c3.P[1], dz = p[2] - c3.P[2];
const R = c3.R, U = c3.U, F = c3.F;
return [ dx * R[0] + dy * R[1] + dz * R[2], dx * U[0] + dy * U[1] + dz * U[2], dx * F[0] + dy * F[1] + dz * F[2] ];
}
function projectPoly(camPts) {
const out = [];
for (let i = 0; i < camPts.length; i++) {
const a = camPts[i], b = camPts[(i + 1) % camPts.length];
const ain = a[2] >= NEAR, bin = b[2] >= NEAR;
if (ain) out.push(a);
if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
}
if (out.length < 3) return null;
return out.map(p => [c3.cx + p[0] * c3.focal / p[2], c3.cy - p[1] * c3.focal / p[2]]);
}
function fillScreen(scr, fill, stroke) {
ctx.beginPath(); ctx.moveTo(scr[0][0], scr[0][1]);
for (let i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]);
ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.8; ctx.stroke(); }
}
