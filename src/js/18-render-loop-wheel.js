// 18. ОБЩИЙ РЕНДЕР
function render() {
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
const lvl = LEVELS[levelIdx];
const k = state.shake * 6;
shakeX = state.shake > 0 ? (Math.random() - 0.5) * k : 0;
shakeY = state.shake > 0 ? (Math.random() - 0.5) * k : 0;
if (VIEW_MODES[viewMode] === 'top') render2D(lvl); else render3D(lvl);
drawParkGlow();
drawSteeringWheel();
for (const c of confetti) {
ctx.globalAlpha = clamp(c.life / 1.5, 0, 1);
ctx.fillStyle = c.color; ctx.fillRect(c.x - 4, c.y - 4, 8, 8);
}
ctx.globalAlpha = 1;
}
function drawSteeringWheel() {
const size = wheelCanvas.width; const cx = size / 2, cy = size / 2; const r = size * 0.41;
wctx.clearRect(0, 0, size, size);
wctx.save();
wctx.strokeStyle = state.wheelGrabbed ? 'rgba(56,189,248,0.65)' : 'rgba(148,163,184,0.25)';
wctx.lineWidth = 5; wctx.beginPath(); wctx.arc(cx, cy, r + 10, 0, Math.PI * 2); wctx.stroke();
wctx.translate(cx, cy); wctx.rotate(state.wheelAngle);
wctx.strokeStyle = state.wheelGrabbed ? '#38bdf8' : '#cbd5e1';
wctx.lineWidth = 30; wctx.beginPath(); wctx.arc(0, 0, r - 10, 0, Math.PI * 2); wctx.stroke();
wctx.fillStyle = '#f59e0b'; wctx.fillRect(-8, -(r + 5), 16, 30);
wctx.strokeStyle = '#64748b'; wctx.lineWidth = 20;
wctx.beginPath(); wctx.moveTo(-r + 20, 0); wctx.lineTo(r - 20, 0); wctx.moveTo(0, 0); wctx.lineTo(0, r - 16); wctx.stroke();
wctx.fillStyle = '#1e293b'; wctx.beginPath(); wctx.arc(0, 0, 44, 0, Math.PI * 2); wctx.fill();
wctx.strokeStyle = '#475569'; wctx.lineWidth = 5; wctx.stroke();
wctx.restore();
}
function getPointerAngle(e) {
const rect = wheelCanvas.getBoundingClientRect();
return Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2));
}
