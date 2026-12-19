// 17b. ЭФФЕКТЫ: ИСКРЫ ПРИ КАСАНИИ
function spawnSparks(x, y, n = 14) {
for (let i = 0; i < n; i++) {
const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 140;
sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + Math.random() * 0.25, max: 0.7, color: Math.random() < 0.6 ? '#fbbf24' : '#f97316' });
}
if (sparks.length > 120) sparks.splice(0, sparks.length - 120);
}
function updateSparks(dt) {
for (const s of sparks) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.9; s.vy *= 0.9; }
sparks = sparks.filter(s => s.life > 0);
}
function drawSparks2D() {
for (const s of sparks) { ctx.globalAlpha = clamp(s.life / s.max, 0, 1); ctx.fillStyle = s.color; ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3); }
ctx.globalAlpha = 1;
}
function drawSparks3D() {
for (const s of sparks) {
const p = toCam([s.x, s.y, 8]); if (p[2] < NEAR) continue;
const sx = c3.cx + p[0] * c3.focal / p[2], sy = c3.cy - p[1] * c3.focal / p[2];
ctx.globalAlpha = clamp(s.life / s.max, 0, 1); ctx.fillStyle = s.color; ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
}
ctx.globalAlpha = 1;
}
