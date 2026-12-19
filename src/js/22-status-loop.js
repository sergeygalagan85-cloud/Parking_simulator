function setStatus(kind, text) {
const key = kind + '|' + text;
if (key === lastStatusKey) return;
lastStatusKey = key;
const colors = { ok: 'var(--ok)', warn: 'var(--warn)', err: 'var(--err)', accent: 'var(--accent)' };
dom.statusDot.style.background = colors[kind] || colors.accent;
setText(dom.statusText, text);
}

// 21. ИГРОВОЙ ЦИКЛ
let lastTime = performance.now();
let acc = 0;
const FIXED_DT = 1 / 60;
function frame(now) {
const dt = Math.min(0.1, (now - lastTime) / 1000);
lastTime = now;
acc += dt;
let steps = 0;
while (acc >= FIXED_DT && steps < 4) {
stepPhysics(FIXED_DT);
updateCamera(FIXED_DT);
acc -= FIXED_DT;
steps++;
}
if (steps === 4) acc = 0;
updateSparks(dt);
render();
requestAnimationFrame(frame);
}
