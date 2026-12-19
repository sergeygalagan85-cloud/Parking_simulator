let lastTapTime = 0, lastTapX = 0, lastTapY = 0;
wheelCanvas.addEventListener('pointerdown', (e) => {
e.preventDefault();
try { wheelCanvas.setPointerCapture(e.pointerId); } catch (err) {}
state.wheelGrabbed = true; state.wheelPointerId = e.pointerId;
state.lastPointerAngle = getPointerAngle(e);
state.wheelDownX = e.clientX; state.wheelDownY = e.clientY; state.wheelMoved = false;
});
wheelCanvas.addEventListener('pointermove', (e) => {
if (!state.wheelGrabbed || e.pointerId !== state.wheelPointerId) return;
e.preventDefault();
const cur = getPointerAngle(e);
let delta = cur - state.lastPointerAngle;
if (delta > Math.PI) delta -= Math.PI * 2; if (delta < -Math.PI) delta += Math.PI * 2;
state.lastPointerAngle = cur;
const maxRad = CAR.maxWheelTurns * Math.PI * 2;
const newAngle = clamp(state.wheelAngle + delta, -maxRad, maxRad);
if (Math.abs(newAngle - state.wheelAngle) > 0.05) state.wheelMoved = true;
state.wheelAngle = newAngle; state.recenter = false;
});
function releaseWheel(e) {
if (e && e.pointerId !== state.wheelPointerId) return;
if (e && e.type === 'pointerup') {
const now = performance.now();
const dx = e.clientX - lastTapX, dy = e.clientY - lastTapY;
if (now - lastTapTime < 320 && Math.hypot(dx, dy) < 40) {
state.recenter = true; beep(520, 0.05, 'sine', 0.05);
lastTapTime = 0; lastTapX = 0; lastTapY = 0;
} else {
lastTapTime = now; lastTapX = e.clientX; lastTapY = e.clientY;
}
}
state.wheelGrabbed = false; state.wheelPointerId = null; state.wheelMoved = false;
}
wheelCanvas.addEventListener('pointerup', releaseWheel);
wheelCanvas.addEventListener('pointercancel', releaseWheel);
wheelCanvas.addEventListener('lostpointercapture', releaseWheel);
