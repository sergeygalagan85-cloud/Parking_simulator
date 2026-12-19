// 13. ЗАГРУЗКА УРОВНЯ
function loadLevel(idx) {
sparks = [];
levelIdx = (idx + LEVELS.length) % LEVELS.length;
const lvl = LEVELS[levelIdx]; const rt = runtime[levelIdx];
Object.assign(state, {
x: lvl.start.x, y: lvl.start.y, angle: lvl.start.angle,
speed: 0, gear: 'N', wheelAngle: 0, steer: 0,
wheelGrabbed: false, wheelPointerId: null, wheelMoved: false, recenter: false,
hits: 0, hitCooldown: 0, hitFlash: 0, shake: 0,
won: false, overlapPct: 0, trail: [], time: 0, timerRunning: false,
maneuvers: 0, jerk: 0, prevSpeed: 0, turnSignal: 0, distToTarget: 0
});
traffic = rt ? spawnTraffic(lvl, rt) : [];
zoomStage = 0; baseZoom = computeBaseZoom(); camSnap = true;
dom.winModal.classList.remove('show');
setText(dom.hudLevel, `${levelIdx + 1} / ${LEVELS.length}`);
lastStatusKey = ''; refreshLevelButtons(); updateZoomLabel();
setStatus('accent', 'Заедь в зелёную зону и остановись');
}
// Свободный режим: пустая площадка
function loadFreeMode() {
freeMode = true;
levelIdx = 0;
const lvl = LEVELS[0];
const rt = runtime[0];
Object.assign(state, {
x: 240, y: 380, angle: 0,
speed: 0, gear: 'N', wheelAngle: 0, steer: 0,
wheelGrabbed: false, wheelPointerId: null, wheelMoved: false, recenter: false,
hits: 0, hitCooldown: 0, hitFlash: 0, shake: 0,
won: false, overlapPct: 0, trail: [], time: 0, timerRunning: false,
maneuvers: 0, jerk: 0, prevSpeed: 0, turnSignal: 0, distToTarget: 0
});
traffic = [];
// для свободного режима рисуем без target и без препятствий
const freeLvl = { ...lvl, obstacles: [], target: { x: 0, y: 0, angle: 0, w: 0, h: 0 }, route: null, traffic: [] };
LEVELS.push(freeLvl);
runtime.push({ groups: [], center: null, lane: null, edgeIn: null, edgeOut: null });
levelIdx = LEVELS.length - 1;
zoomStage = 0; baseZoom = 1; camSnap = true;
dom.winModal.classList.remove('show');
setText(dom.hudLevel, '∞');
lastStatusKey = ''; refreshLevelButtons(); updateZoomLabel();
setStatus('accent', 'Свободная парковка — тренируйся');
}
// Выход из свободного режима (при выборе обычного уровня)
function leaveFreeModeIfNeeded() {
if (LEVELS.length > CAMPAIGN_COUNT) {
LEVELS.pop();
runtime.pop();
}
freeMode = false;
}

