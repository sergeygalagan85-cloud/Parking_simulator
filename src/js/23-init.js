// 22. ИНИЦИАЛИЗАЦИЯ
dom.btnZoomMode.addEventListener('click', () => { autoZoom = !autoZoom; updateZoomLabel(); });
dom.btnZoomOut.addEventListener('click', zoomOut); dom.btnZoomIn.addEventListener('click', zoomIn);
dom.btnView.addEventListener('click', cycleView); dom.btnPaint.addEventListener('click', cyclePaint);
dom.btnGuides.addEventListener('click', toggleGuides); dom.btnSound.addEventListener('click', toggleSound);
dom.btnAutoCenter.addEventListener('click', toggleAutoCenter); dom.btnNight.addEventListener('click', toggleNight);
dom.btnInvert.addEventListener('click', toggleInvert);
dom.btnDiffEasy.addEventListener('click', () => setDifficulty('easy'));
dom.btnDiffNormal.addEventListener('click', () => setDifficulty('normal'));
dom.btnDiffHard.addEventListener('click', () => setDifficulty('hard'));
dom.btnReset.addEventListener('click', () => loadLevel(levelIdx));
dom.btnReplay.addEventListener('click', () => { dom.winModal.classList.remove('show'); loadLevel(levelIdx); });
dom.btnNext.addEventListener('click', () => { dom.winModal.classList.remove('show'); const wasFree = freeMode; leaveFreeModeIfNeeded(); loadLevel(wasFree ? 0 : levelIdx + 1); });
dom.btnRandom.addEventListener('click', () => { leaveFreeModeIfNeeded(); loadLevel(Math.floor(Math.random() * CAMPAIGN_COUNT)); });
dom.btnFree.addEventListener('click', () => { leaveFreeModeIfNeeded(); loadFreeMode(); });
dom.btnTrophies.addEventListener('click', showTrophies);
dom.btnCloseTrophies.addEventListener('click', () => dom.trophiesModal.classList.remove('show'));
dom.btnSettings.addEventListener('click', (e) => { e.stopPropagation(); dom.settingsMenu.classList.toggle('show'); });
document.addEventListener('click', (e) => {
if (!dom.settingsMenu.contains(e.target) && e.target !== dom.btnSettings) dom.settingsMenu.classList.remove('show');
});
window.addEventListener('resize', resizeView);
window.addEventListener('orientationchange', () => setTimeout(resizeView, 150));

dom.brandName.textContent = 'C5 Aircross ' + VERSION;
updatePaintButton();
updateTrophiesDisplay();
buildLevelButtons();
setDifficulty('normal');
resizeView();
loadLevel(0);
requestAnimationFrame(frame);

// Разблокировка звука по первому взаимодействию
const unlockAudio = () => { ensureAudio(); window.removeEventListener('pointerdown', unlockAudio); window.removeEventListener('keydown', unlockAudio); };
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);
// Тестовый доступ к внутренностям игры: работает только если тест задал window.__C5_TEST__
if (typeof window !== 'undefined' && window.__C5_TEST__) {
window.__C5_TEST__.api = {
LEVELS, runtime, state, keys, CAR, PPM, CAMPAIGN_COUNT,
traffic: () => traffic,
get levelIdx() { return levelIdx; },
get freeMode() { return freeMode; },
loadLevel, loadFreeMode, leaveFreeModeIfNeeded, stepPhysics, updateCamera, render, cam, cycleView,
get viewW() { return viewW; }, get viewH() { return viewH; }, get viewMode() { return viewMode; }
};
}
