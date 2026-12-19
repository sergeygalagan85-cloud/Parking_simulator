// 19. ВВОД
function resetInput() {
for (const k in keys) keys[k] = false;
touch.gas = touch.rev = touch.brake = false;
dom.btnGas.classList.remove('pressed'); dom.btnRev.classList.remove('pressed'); dom.btnBrake.classList.remove('pressed');
}
const BLOCKED_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];
window.addEventListener('keydown', (e) => {
if (BLOCKED_KEYS.includes(e.code)) e.preventDefault();
keys[e.code] = true; if (e.repeat) return;
if (e.code === 'KeyR') loadLevel(levelIdx);
else if (e.code === 'KeyG') toggleGuides();
else if (e.code === 'KeyC') cycleView();
else if (e.code === 'KeyM') toggleSound();
else if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomIn();
else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomOut();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) { resetInput(); if (engineGain) engineGain.gain.value = 0; } });
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });
function bindPedal(btn, key) {
const on = (e) => { e.preventDefault(); touch[key] = true; btn.classList.add('pressed'); try { btn.setPointerCapture(e.pointerId); } catch (err) {} };
const off = (e) => { e.preventDefault(); touch[key] = false; btn.classList.remove('pressed'); };
btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off);
btn.addEventListener('pointercancel', off); btn.addEventListener('lostpointercapture', off);
}
bindPedal(dom.btnGas, 'gas'); bindPedal(dom.btnRev, 'rev'); bindPedal(dom.btnBrake, 'brake');
