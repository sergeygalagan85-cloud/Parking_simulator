// 10. КАМЕРА И МАСШТАБ
function computeBaseZoom() {
const lvl = LEVELS[levelIdx];
if (freeMode) return 1.0;
const pts = [[lvl.start.x, lvl.start.y]];
if (lvl.target && lvl.target.w > 0) {
pts.push(...toPts(getRectCorners(lvl.target.x, lvl.target.y, lvl.target.w, lvl.target.h, lvl.target.angle)));
}
if (lvl.route) { for (const c of lvl.route.corners) pts.push(c); }
const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
const sw = Math.max(...xs) - Math.min(...xs) + 2 * FRAME_MARGIN;
const sh = Math.max(...ys) - Math.min(...ys) + 2 * FRAME_MARGIN;
return clamp(Math.min(viewW / sw, viewH / sh), 0.55, 1.6);
}
// Масштаб для 2D, при котором в кадре помещаются машина и парковочное место
function fitScaleTop() {
const lvl = LEVELS[levelIdx];
const pts = [...toPts(carCorners(state.x, state.y, state.angle)), ...toPts(getRectCorners(lvl.target.x, lvl.target.y, lvl.target.w, lvl.target.h, lvl.target.angle))];
const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
const sw = Math.max(...xs) - Math.min(...xs) + 2 * FRAME_MARGIN;
const sh = Math.max(...ys) - Math.min(...ys) + 2 * FRAME_MARGIN;
return clamp(Math.min(viewW / sw, viewH / sh), 0.6, 2.2);
}
function updateCamera(dt) {
const lvl = LEVELS[levelIdx];
const hasTarget = lvl.target && lvl.target.w > 0;
const dist = (freeMode || !hasTarget) ? 0 : Math.hypot(lvl.target.x - state.x, lvl.target.y - state.y);
state.distToTarget = dist;
if (!freeMode && hasTarget) {
if (zoomStage < 2 && dist < STAGE_ENTER[zoomStage + 1]) zoomStage++;
else if (zoomStage > 0 && dist > STAGE_EXIT[zoomStage]) zoomStage--;
}
const k = autoZoom ? STAGE_K[zoomStage] : 1;
const snap = camSnap;
camSnap = false;
const aScale = snap ? 1 : 1 - Math.exp(-dt * 2.0);
const aPos = snap ? 1 : 1 - Math.exp(-dt * 6.0);
const aYaw = snap ? 1 : 1 - Math.exp(-dt * 4.0);
const isTop = VIEW_MODES[viewMode] === 'top';
// 2D: в кадре и машина, и место парковки; камера смотрит на середину между ними
const fitTop = isTop && !freeMode && hasTarget;
const kTop = autoZoom ? STAGE_K_TOP[zoomStage] : 1;
const wantScale = fitTop ? fitScaleTop() * zoomMul * kTop : baseZoom * zoomMul * k;
cam.scale += (wantScale - cam.scale) * aScale;
cam.dist += (1 / (zoomMul * k) - cam.dist) * aScale;
const focusX = fitTop ? (state.x + lvl.target.x) / 2 : state.x;
const focusY = fitTop ? (state.y + lvl.target.y) / 2 : state.y;
cam.x += (focusX - cam.x) * aPos;
cam.y += (focusY - cam.y) * aPos;
cam.targetYawOffset = state.steer * 0.4;
const targetYaw = state.angle + cam.targetYawOffset;
if (snap) cam.yaw = targetYaw;
else cam.yaw += angleDiff(cam.yaw, targetYaw) * aYaw;
}
function updateZoomLabel() {
setText(dom.zoomVal, Math.round(zoomMul * 100) + '%');
dom.btnZoomMode.textContent = autoZoom ? 'АВТО' : 'РУЧН';
dom.btnZoomMode.classList.toggle('toggle-on', autoZoom);
}
function zoomIn() { zoomMul = clamp(zoomMul * 1.25, ZOOM_MIN, ZOOM_MAX); updateZoomLabel(); }
function zoomOut() { zoomMul = clamp(zoomMul / 1.25, ZOOM_MIN, ZOOM_MAX); updateZoomLabel(); }
const pointers = new Map();
let pinchDist = 0;
function pinchSpan() { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
canvas.addEventListener('pointerdown', (e) => {
pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
if (pointers.size === 2) pinchDist = pinchSpan();
});
canvas.addEventListener('pointermove', (e) => {
if (!pointers.has(e.pointerId)) return;
pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
if (pointers.size === 2) {
const d = pinchSpan();
if (pinchDist > 0 && d > 0) { zoomMul = clamp(zoomMul * (d / pinchDist), ZOOM_MIN, ZOOM_MAX); pinchDist = d; updateZoomLabel(); }
}
});
const endPointer = (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinchDist = 0; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
function resizeView() {
const r = canvas.getBoundingClientRect();
dpr = window.devicePixelRatio || 1;
viewW = r.width || window.innerWidth;
viewH = r.height || window.innerHeight;
canvas.width = Math.round(viewW * dpr);
canvas.height = Math.round(viewH * dpr);
baseZoom = computeBaseZoom();
}
function cycleView() { viewMode = (viewMode + 1) % VIEW_MODES.length; dom.btnView.textContent = 'Вид: ' + VIEW_LABELS[VIEW_MODES[viewMode]]; camSnap = true; }

