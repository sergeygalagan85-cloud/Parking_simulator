
(() => {
 'use strict';
 // Полифилл roundRect (Safari < 16)
 if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
   if (typeof r === 'number') r = [r, r, r, r];
   else if (!Array.isArray(r)) r = [0, 0, 0, 0];
   const [tl, tr, br, bl] = r;
   this.moveTo(x + tl, y);
   this.lineTo(x + w - tr, y); this.quadraticCurveTo(x + w, y, x + w, y + tr);
   this.lineTo(x + w, y + h - br); this.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
   this.lineTo(x + bl, y + h); this.quadraticCurveTo(x, y + h, x, y + h - bl);
   this.lineTo(x, y + tl); this.quadraticCurveTo(x, y, x + tl, y);
   return this;
  };
 }
 // 1. КОНСТАНТЫ
 const VERSION = 'v86';
 const STORAGE_KEY = 'c5_parking_progress_v9';
 const OLD_STORAGE_KEY = 'c5_parking_progress_v8';
 const ACH_KEY = 'c5_parking_achievements_v1';
 const PPM = 24;
 const CAR = {
 length: 4.50 * PPM, width: 1.86 * PPM, mirrorSpan: 2.10 * PPM,
 wheelBase: 2.73 * PPM, trackWidth: 1.60 * PPM,
 maxWheelAngle: 0.52, maxWheelTurns: 1.45,
 maxSpeedFwd: 6 * PPM, maxSpeedRev: 6 * PPM,
 accelFwd: 2.0 * PPM, accelRev: 2.0 * PPM,
 brake: 11.0 * PPM, shiftBrake: 10.0 * PPM, rollingResistance: 0.5 * PPM
 };
 const LANE_W = 3.25 * PPM;
 const LANE_OFFSET = LANE_W / 2;
 const ROAD_HALF = LANE_W;
 const MIN_TURN_R = 165; // минимальный радиус осевой линии дороги; внутренняя полоса даёт R − 39 px, это должно быть больше радиуса поворота машины (~119 px)
 const KB_STEER_RATE = 3.2;
 const RECENTER_RATE = 12;
 const WORLD_W = 1280;
 const WORLD_H = 760;
 const WORLD_RECT = { x: WORLD_W / 2, y: WORLD_H / 2, w: WORLD_W, h: WORLD_H, angle: 0 };
 const SENSOR_MAX = 3.0 * PPM;
 const WIN_ANGLE_TOL = 0.24;
 const ZOOM_MIN = 0.25, ZOOM_MAX = 3;
 const NEAR = 6;
 const GROUND_Z = 0.3;
 const FRAME_MARGIN = 60;
 const STAGE_K = [1.4, 1.9, 2.5];      // 3D: множители масштаба по стадиям приближения
const STAGE_K_TOP = [1.0, 1.35, 1.8]; // 2D: стадия 0 вмещает машину и место, дальше укрупняется
 const STAGE_ENTER = [Infinity, 300, 130];
 const STAGE_EXIT = [Infinity, 380, 190];
 const TRAFFIC_SAFE_DIST = 18 * PPM;
const LAYER_K = 1.5, LAYER_PAD = 40; // разрешение и поле статичного слоя 2D
const TRAFFIC_STUCK_TIME = 3;     // сек. без движения, после которых машину переставляем
const TRAFFIC_STUCK_PLAYER = 8;   // то же, если её держит игрок (даём время уехать)
 const VIEW_MODES = ['chase', 'high', 'top'];
 const VIEW_LABELS = { chase: '3D', high: 'Сверху', top: '2D' };
 const CAM3 = { chase: { D: 540, H: 225 }, high: { D: 390, H: 500 } };
 const PAINTS = ['#0284c7', '#dc2626', '#16a34a', '#e2e8f0', '#f59e0b'];
 const ACHIEVEMENTS = [
 { id: 'first', name: 'Первая парковка', desc: 'Пройти уровень 1' },
 { id: 'idealist', name: 'Идеалист', desc: '0 касаний на 3 уровнях' },
 { id: 'parallel_master', name: 'Мастер параллельной', desc: 'Уровни 1 и 4 на S' },
 { id: 'fast', name: 'Быстрее 15 с', desc: 'Припарковаться за 15 с' },
 { id: 'center', name: 'Точно в центр', desc: 'Точность 100%' },
 { id: 'no_maneuvers', name: 'Без манёвров', desc: '0 манёвров D↔R' }
 ];
// 2. УРОВНИ
const LEVELS = [
{ name: '1. Параллельная', start: { x: 240, y: 149, angle: 0 }, target: { x: 788, y: 542, angle: 0, w: 144, h: 66 },
obstacles: [
{ x: 356, y: 542, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#475569' },
{ x: 500, y: 542, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#64748b' },
{ x: 644, y: 542, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#526071' },
{ x: 932, y: 542, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#4a5568' }
],
route: { corners: [[95, 110], [1185, 110], [1185, 650], [95, 650]], r: MIN_TURN_R },
traffic: [ { at: 0.30, v: 40, color: '#b45309' }, { at: 0.75, v: 36, color: '#0f766e' } ] },
{ name: '2. Перпендикулярно', start: { x: 240, y: 339, angle: 0 }, target: { x: 640, y: 162, angle: Math.PI / 2, w: 130, h: 66 },
obstacles: [
{ x: 520, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#526071' },
{ x: 580, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#3b4d63' },
{ x: 700, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#6b4f4f' },
{ x: 760, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#4a5568' },
{ x: 820, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#475569' },
{ x: 880, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#3d5a52' },
{ x: 940, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#5c4d63' }
],
route: { corners: [[95, 300], [1185, 300], [1185, 640], [95, 640]], r: MIN_TURN_R },
traffic: [ { at: 0.45, v: 36, color: '#b45309' }, { at: 0.85, v: 34, color: '#7c3aed' } ] },
{ name: '3. Задом в гараж', start: { x: 240, y: 179, angle: 0 }, target: { x: 610, y: 658, angle: Math.PI / 2, w: 130, h: 66 },
obstacles: [
{ x: 400, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#475569' },
{ x: 460, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#3d5a52' },
{ x: 520, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#526071' },
{ x: 700, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#5c4d63' },
{ x: 760, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#6b4f4f' },
{ x: 820, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#4a5568' },
{ x: 880, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#3b4d63' }
],
route: { corners: [[95, 140], [1185, 140], [1185, 520], [95, 520]], r: MIN_TURN_R },
traffic: [ { at: 0.55, v: 32, color: '#b45309' }, { at: 0.10, v: 30, color: '#0f766e' } ] },
{ name: '4. Параллельная', start: { x: 240, y: 179, angle: 0 }, target: { x: 588, y: 588, angle: 0, w: 144, h: 66 },
obstacles: [
{ x: 300, y: 588, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#64748b' },
{ x: 444, y: 588, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#704e4e' },
{ x: 732, y: 588, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#4b5563' },
{ x: 876, y: 588, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#475569' },
{ x: 1020, y: 588, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#526071' }
],
route: { corners: [[95, 140], [1180, 140], [1180, 480], [95, 480]], r: MIN_TURN_R },
traffic: [ { at: 0.35, v: 26, color: '#b45309' }, { at: 0.80, v: 24, color: '#7c3aed' } ] },
{ name: '5. Двор / Змейка', start: { x: 240, y: 159, angle: 0 }, target: { x: 1000, y: 300, angle: 0, w: 144, h: 66 },
obstacles: [
{ x: 856, y: 300, w: CAR.length, h: CAR.width, angle: 0, type: 'car', color: '#5b4c42' },
{ x: 520, y: 460, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#475569' },
{ x: 372, y: 335, w: 24, h: 190, type: 'curb' }, { x: 650, y: 410, w: 24, h: 220, type: 'curb' }
],
route: { corners: [[95, 120], [1185, 120], [1185, 640], [95, 640]], r: MIN_TURN_R },
traffic: [ { at: 0.40, v: 28, color: '#b45309' } ] },
{ name: '6. Выезд с парковки', start: { x: 640, y: 162, angle: Math.PI / 2 }, target: { x: 640, y: 580, angle: 0, w: 144, h: 66 },
obstacles: [
{ x: 520, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#526071' },
{ x: 580, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#3b4d63' },
{ x: 700, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#6b4f4f' },
{ x: 760, y: 162, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#4a5568' }
],
route: { corners: [[95, 300], [1185, 300], [1185, 660], [95, 660]], r: MIN_TURN_R },
traffic: [] },
{ name: '7. Заезд передом', start: { x: 240, y: 179, angle: 0 }, target: { x: 610, y: 658, angle: -Math.PI / 2, w: 130, h: 66 },
obstacles: [
{ x: 400, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#475569' },
{ x: 460, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#3d5a52' },
{ x: 520, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#526071' },
{ x: 700, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#5c4d63' },
{ x: 760, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#6b4f4f' },
{ x: 820, y: 658, w: CAR.length, h: CAR.width, angle: Math.PI / 2, type: 'car', color: '#4a5568' }
],
route: { corners: [[95, 140], [1185, 140], [1185, 520], [95, 520]], r: MIN_TURN_R },
traffic: [ { at: 0.60, v: 32, color: '#b45309' } ] }
];
const CAMPAIGN_COUNT = LEVELS.length; // число обычных уровней (без свободного режима)
// 3. DOM И СОСТОЯНИЕ
const $ = (id) => document.getElementById(id);
const canvas = $('gameCanvas');
let ctx = canvas.getContext('2d');
let sparks = []; // искры при касании
let online = { active:false, host:false, peer:null, conns:[], room:'', id:'', players:{}, started:false, startAt:0, lastSend:0, lastBroadcast:0, scoreByPlayer:{}, scoreEvents:[], roundId:0, lastScoreEvent:null };
const wheelCanvas = $('wheelCanvas');
const wctx = wheelCanvas.getContext('2d');
const dom = {
onlineModal: $('onlineModal'), btnOnline: $('btnOnline'), btnCreateRoom: $('btnCreateRoom'), btnJoinRoom: $('btnJoinRoom'), roomCodeInput: $('roomCodeInput'), roomCodeDisplay: $('roomCodeDisplay'), onlineStatus: $('onlineStatus'), onlinePlayers: $('onlinePlayers'), btnStartOnline: $('btnStartOnline'), btnLeaveOnline: $('btnLeaveOnline'),
brandName: $('brandName'), trophies: $('trophies'), levelSelect: $('levelSelect'),
zoomVal: $('zoomVal'), btnZoomMode: $('btnZoomMode'), btnZoomIn: $('btnZoomIn'), btnZoomOut: $('btnZoomOut'),
btnView: $('btnView'), btnPaint: $('btnPaint'), paintSwatch: $('paintSwatch'),
btnGuides: $('btnGuides'), btnAutoCenter: $('btnAutoCenter'), btnSound: $('btnSound'), btnSoundQuick: $('btnSoundQuick'),
btnNight: $('btnNight'), btnInvert: $('btnInvert'),
btnDiffEasy: $('btnDiffEasy'), btnDiffNormal: $('btnDiffNormal'), btnDiffHard: $('btnDiffHard'),
btnReset: $('btnReset'), btnRandom: $('btnRandom'), btnFree: $('btnFree'), btnTrophies: $('btnTrophies'),
btnSettings: $('btnSettings'), settingsMenu: $('settingsMenu'),
btnReplay: $('btnReplay'), btnNext: $('btnNext'), btnCloseTrophies: $('btnCloseTrophies'),
btnGas: $('btnGas'), btnRev: $('btnRev'), btnBrake: $('btnBrake'),
hudLevel: $('hudLevel'), hudGear: $('hudGear'), hudSpeed: $('hudSpeed'), hudSpeedTop: $('hudSpeedTop'), hudPenaltyPoints: $('hudPenaltyPoints'), hudWheel: $('hudWheel'),
hudTime: $('hudTime'), hudHits: $('hudHits'), hudManeuvers: $('hudManeuvers'), hudOverlap: $('hudOverlap'),
hudStraight: $('hudStraight'), hudWheelBar: $('hudWheelBar'), hudDist: $('hudDist'), hudDistBar: $('hudDistBar'),
sensF: $('sensF'), sensR: $('sensR'), statusDot: $('statusDot'), statusText: $('statusText'),
wheelCaption: $('wheelCaption'), winModal: $('winModal'), winTitle: $('winTitle'),
gradeBadge: $('gradeBadge'), winDesc: $('winDesc'), bonusList: $('bonusList'), achList: $('achList'),
trophiesModal: $('trophiesModal'), trophiesList: $('trophiesList')
};
let levelIdx = 0;
let showGuides = true, autoCenter = true, soundOn = true, nightMode = false, invertControl = false;
let difficulty = 'normal', autoZoom = true, zoomMul = 1, zoomStage = 0, baseZoom = 1;
let viewMode = 0, viewW = 800, viewH = 500, dpr = 1;
let shakeX = 0, shakeY = 0, camSnap = true, c3 = null, activeGPoly = null;
let traffic = [], beepTimer = 0, confetti = [], freeMode = false;
const policeDispatch={active:false,pending:false,target:null,arrested:false,arrestTimer:0,sirenTimer:0,lastReason:''};
let lastStatusKey = '';
const keys = Object.create(null);
const touch = { gas: false, rev: false, brake: false };
const progress = loadProgress();
const achievements = loadAchievements();
let paintIdx = Number.isInteger(progress.paint) ? progress.paint % PAINTS.length : 0;
const cam = { x: 0, y: 0, yaw: 0, scale: 1, dist: 1, targetYawOffset: 0 };
const state = {
x: 0, y: 0, angle: 0, speed: 0, gear: 'N',
wheelAngle: 0, steer: 0,
wheelGrabbed: false, wheelPointerId: null, lastPointerAngle: 0,
wheelDownX: 0, wheelDownY: 0, wheelMoved: false, recenter: false,
hits: 0, hitCooldown: 0, hitFlash: 0, shake: 0,
won: false, overlapPct: 0, trail: [], time: 0, timerRunning: false,
maneuvers: 0, jerk: 0, prevSpeed: 0,
sensF: SENSOR_MAX, sensR: SENSOR_MAX, sensSR: SENSOR_MAX, sensSL: SENSOR_MAX,
turnSignal: 0, distToTarget: 0
};
// 4. ПРОГРЕСС, УТИЛИТЫ
function loadProgress() {
try {
let raw = localStorage.getItem(STORAGE_KEY);
if (!raw) {
const old = localStorage.getItem(OLD_STORAGE_KEY);
if (old) {
const data = JSON.parse(old);
if (data && typeof data === 'object' && data.best) {
const migrated = { best: {}, paint: data.paint || 0, cityParkingScore:0, cityParkingEvents:[], cityPenaltyPoints:0 };
for (const k in data.best) {
const b = data.best[k];
migrated.best[k] = { hits: b.hits || 0, time: b.time || 0, maneuvers: b.maneuvers || 0, smoothness: b.smoothness || 0 };
}
try { localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch (e) {}
return migrated;
}
}
return { best: {}, paint: 0 };
}
const data = JSON.parse(raw);
if (data && typeof data === 'object' && data.best) {
 if(!Number.isFinite(data.cityParkingScore))data.cityParkingScore=0;
 if(!Array.isArray(data.cityParkingEvents))data.cityParkingEvents=[];
 if(!Number.isFinite(data.cityPenaltyPoints))data.cityPenaltyPoints=0;
 data.cityPenaltyPoints=clamp(Math.round(data.cityPenaltyPoints),0,24);
 return data;
}
} catch (e) {}
return { best: {}, paint: 0 };
}
function saveProgress() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) {} }
const MAX_POLISH_PENALTY_POINTS=24;
function recordPolishPenaltyPoints(points){
 if(!Number.isFinite(points)||points<=0)return Number(progress.cityPenaltyPoints)||0;
 progress.cityPenaltyPoints=clamp((Number(progress.cityPenaltyPoints)||0)+Math.round(points),0,MAX_POLISH_PENALTY_POINTS);
 saveProgress();
 if(freeMode&&progress.cityPenaltyPoints>=6)dispatchPolice('накоплены штрафные баллы');
 return progress.cityPenaltyPoints;
}
function recordCityParkingScore(score, ownerId, eventId) {
 if(!Number.isFinite(score)||score<0||!eventId)return {awarded:false,total:Number(progress.cityParkingScore)||0};
 const localId=online.active?online.id:'local';
 if(ownerId!==localId)return {awarded:false,total:Number(progress.cityParkingScore)||0};
 if(!Array.isArray(progress.cityParkingEvents))progress.cityParkingEvents=[];
 if(progress.cityParkingEvents.includes(eventId))return {awarded:false,total:Number(progress.cityParkingScore)||0};
 progress.cityParkingEvents.push(eventId);
 if(progress.cityParkingEvents.length>500)progress.cityParkingEvents=progress.cityParkingEvents.slice(-500);
 progress.cityParkingScore=(Number(progress.cityParkingScore)||0)+Math.round(score);
 saveProgress();
 return {awarded:true,total:progress.cityParkingScore};
}
function loadAchievements() {
try { const raw = localStorage.getItem(ACH_KEY); if (raw) { const data = JSON.parse(raw); if (data && typeof data === 'object') return data; } } catch (e) {}
return {};
}
function saveAchievements() { try { localStorage.setItem(ACH_KEY, JSON.stringify(achievements)); } catch (e) {} }
function unlockAchievement(id) { if (achievements[id]) return false; achievements[id] = true; saveAchievements(); return true; }
function countUnlockedAchievements() { return ACHIEVEMENTS.filter(a => achievements[a.id]).length; }
function recordBest(idx, hits, time, maneuvers, smoothness) {
if (idx < 0 || idx >= LEVELS.length) return;
if (freeMode) return;
const prev = progress.best[idx];
const score = computeScore(hits, time, maneuvers, smoothness);
const prevScore = prev ? computeScore(prev.hits, prev.time, prev.maneuvers || 0, prev.smoothness || 0) : -1;
if (!prev || score > prevScore) {
progress.best[idx] = { hits, time: Math.round(time * 100) / 100, maneuvers, smoothness: Math.round(smoothness * 100) / 100 };
saveProgress();
}
}
function starsFor(idx) {
const b = progress.best[idx]; if (!b) return '';
const g = gradeFor(b);
if (g === 'S') return '★★★'; if (g === 'A' || g === 'B') return '★★☆'; return '★☆☆';
}
function gradeFor(b) {
const score = computeScore(b.hits, b.time, b.maneuvers || 0, b.smoothness || 0);
if (score >= 85) return 'S'; if (score >= 70) return 'A'; if (score >= 55) return 'B'; if (score >= 35) return 'C'; return 'D';
}
function computeScore(hits, time, maneuvers, smoothness) {
let score = 100; score -= hits * 12; score -= Math.max(0, maneuvers - 2) * 5;
score -= Math.min(20, smoothness * 4); score -= Math.min(10, Math.max(0, time - 25) * 0.3);
return Math.max(0, Math.round(score));
}
function scoreBreakdown(hits, time, maneuvers, smoothness) {
return { hits: -hits * 12, maneuvers: -Math.max(0, maneuvers - 2) * 5, smoothness: -Math.round(Math.min(20, smoothness * 4)), time: -Math.round(Math.min(10, Math.max(0, time - 25) * 0.3)) };
}
function playerPaint() { return PAINTS[paintIdx]; }
function updatePaintButton() { dom.paintSwatch.style.background = playerPaint(); }
function cyclePaint() { paintIdx = (paintIdx + 1) % PAINTS.length; progress.paint = paintIdx; saveProgress(); updatePaintButton(); }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function setText(node, value) { const s = String(value); if (node.textContent !== s) node.textContent = s; }
function formatTime(t) { const m = Math.floor(t / 60); const s = (t - m * 60).toFixed(1).padStart(4, '0'); return `${m}:${s}`; }
function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const r = Math.min(255, Math.round(((n >> 16) & 255) * f)); const g = Math.min(255, Math.round(((n >> 8) & 255) * f)); const b = Math.min(255, Math.round((n & 255) * f)); return `rgb(${r},${g},${b})`; }
function angleDiff(from, to) { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
const toPts = (corners) => corners.map(p => [p.x, p.y]);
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
// 6. ГЕОМЕТРИЯ И КОЛЛИЗИИ
function getRectCorners(cx, cy, w, h, angle = 0) {
const cos = Math.cos(angle), sin = Math.sin(angle); const hw = w / 2, hh = h / 2;
return [
{ x: cx - hw * cos + hh * sin, y: cy - hw * sin - hh * cos },
{ x: cx + hw * cos + hh * sin, y: cy + hw * sin - hh * cos },
{ x: cx + hw * cos - hh * sin, y: cy + hw * sin + hh * cos },
{ x: cx - hw * cos - hh * sin, y: cy - hw * sin + hh * cos }
];
}
function getAxes(c) {
return [0, 1].map(i => { const dx = c[i + 1].x - c[i].x, dy = c[i + 1].y - c[i].y; const len = Math.hypot(dx, dy) || 1; return { x: -dy / len, y: dx / len }; });
}
function project(c, axis) {
let min = Infinity, max = -Infinity;
for (const p of c) { const d = p.x * axis.x + p.y * axis.y; if (d < min) min = d; if (d > max) max = d; }
return { min, max };
}
function polygonsCollide(c1, c2) {
for (const axis of [...getAxes(c1), ...getAxes(c2)]) {
const p1 = project(c1, axis), p2 = project(c2, axis);
if (p1.max < p2.min || p2.max < p1.min) return false;
}
return true;
}
function pointInRect(px, py, rect) {
const dx = px - rect.x, dy = py - rect.y; const cos = Math.cos(-rect.angle), sin = Math.sin(-rect.angle);
return Math.abs(dx * cos - dy * sin) <= rect.w / 2 && Math.abs(dx * sin + dy * cos) <= rect.h / 2;
}
function carCorners(x, y, angle) { return getRectCorners(x, y, CAR.length, CAR.width, angle); }


function rayRectDist(ox, oy, dx, dy, r) {
const c = Math.cos(-r.angle), s = Math.sin(-r.angle);
const lox = (ox - r.x) * c - (oy - r.y) * s; const loy = (ox - r.x) * s + (oy - r.y) * c;
const ldx = dx * c - dy * s; const ldy = dx * s + dy * c;
const hw = r.w / 2, hh = r.h / 2;
let tmin = -Infinity, tmax = Infinity;
if (Math.abs(ldx) < 1e-9) { if (lox < -hw || lox > hw) return null; }
else { let t1 = (-hw - lox) / ldx, t2 = (hw - lox) / ldx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
if (Math.abs(ldy) < 1e-9) { if (loy < -hh || loy > hh) return null; }
else { let t1 = (-hh - loy) / ldy, t2 = (hh - loy) / ldy; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
if (tmin > tmax || tmax < 0) return null;
return tmin >= 0 ? tmin : tmax;
}
function sensorDistance(ox, oy, dx, dy, lvl) {
let best = SENSOR_MAX;
const world=freeMode?null:rayRectDist(ox,oy,dx,dy,WORLD_RECT);if(world!==null&&world<best)best=world;
const sensorObs=freeMode?freeObstacleCopies(ox,oy):lvl.obstacles;
 for(const obs of sensorObs){const d=rayRectDist(ox,oy,dx,dy,{x:obs.x,y:obs.y,w:obs.w,h:obs.h,angle:obs.angle||0});if(d!==null&&d>=0&&d<best)best=d;}
for(const t of traffic){const tx=freeMode?nearestFreeCopy(t.x,ox,FREE_W):t.x,ty=freeMode?nearestFreeCopy(t.y,oy,FREE_H):t.y;const d=rayRectDist(ox,oy,dx,dy,{x:tx,y:ty,w:CAR.length,h:CAR.width,angle:t.angle});if(d!==null&&d>=0&&d<best)best=d;}
return best;
}
function inParkingZone(x,y,angle,lvl) { if (!lvl.target || !lvl.target.w) return false; return carCorners(x,y,angle).some(p => pointInRect(p.x,p.y,lvl.target)); }
function inPlayerOverlapZone(x,y,angle,lvl) {
if (!lvl.target || !lvl.target.w) return false;
const margin = CAR.length * 1.5;
const zone = {x:lvl.target.x-margin,y:lvl.target.y-margin,w:lvl.target.w+margin*2,h:lvl.target.h+margin*2};
return carCorners(x,y,angle).some(p => pointInRect(p.x,p.y,zone));
}
function collides(lvl) {
const corners = carCorners(state.x, state.y, state.angle);
if (!freeMode && corners.some(p => p.x < 10 || p.x > WORLD_W - 10 || p.y < 10 || p.y > WORLD_H - 10)) return true;
const obsList=freeMode?freeObstacleCopies(state.x,state.y):lvl.obstacles;
 for(const obs of obsList){if(polygonsCollide(corners,getRectCorners(obs.x,obs.y,obs.w,obs.h,obs.angle||0)))return true;}
for(const t of traffic){const tx=freeMode?nearestFreeCopy(t.x,state.x,FREE_W):t.x,ty=freeMode?nearestFreeCopy(t.y,state.y,FREE_H):t.y;if(polygonsCollide(corners,carCorners(tx,ty,t.angle)))return true;}
if (pedestrianHit(state.x,state.y,state.angle)) return true;
if (online.active) for (const [id,p] of Object.entries(online.players)) { if (id===online.id || !p || p.won) continue; const overlap=polygonsCollide(corners,carCorners(p.x,p.y,p.angle)); if (overlap && !inPlayerOverlapZone(state.x,state.y,state.angle,lvl) && !inPlayerOverlapZone(p.x,p.y,p.angle,lvl)) return true; }
return false;
}
function registerHit() {
if (state.hitCooldown > 0) return;
state.hits++; state.hitCooldown = 0.45; state.hitFlash = 0.35; state.shake = 1;
beep(140, 0.12, 'sawtooth', 0.12); vibrate(30);
spawnSparks(state.x + Math.cos(state.angle) * CAR.length / 2, state.y + Math.sin(state.angle) * CAR.length / 2);
}
function pushTrail(x, y) {
const last = state.trail[state.trail.length - 1];
if (!last || Math.hypot(x - last.x, y - last.y) > 9) { state.trail.push({ x, y }); if (state.trail.length > 100) state.trail.shift(); }
}

// 7. ГЕОМЕТРИЯ МАРШРУТОВ
function roundedRoute(corners, R) {
const n = corners.length; const out = [];
for (let i = 0; i < n; i++) {
const P = corners[i], A = corners[(i - 1 + n) % n], B = corners[(i + 1) % n];
const u1 = v2norm(v2sub(A, P)), u2 = v2norm(v2sub(B, P));
const theta = Math.acos(clamp(v2dot(u1, u2), -1, 1));
const t = R / Math.tan(theta / 2);
const T1 = [P[0] + u1[0] * t, P[1] + u1[1] * t]; const T2 = [P[0] + u2[0] * t, P[1] + u2[1] * t];
const bis = v2norm([u1[0] + u2[0], u1[1] + u2[1]]); const dC = R / Math.sin(theta / 2);
const C = [P[0] + bis[0] * dC, P[1] + bis[1] * dC];
const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); const a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]);
let da = a2 - a1; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
for (let k = 0; k <= 8; k++) { const a = a1 + da * k / 8; out.push([C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]); }
}
return out;
}
function offsetClosed(pts, d) {
const n = pts.length;
return pts.map((p, i) => {
const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
const t1 = v2norm(v2sub(p, a)), t2 = v2norm(v2sub(b, p));
const n1 = [-t1[1], t1[0]], n2 = [-t2[1], t2[0]];
const m = v2norm([n1[0] + n2[0], n1[1] + n2[1]]);
const k = d / Math.max(0.3, v2dot(m, n1));
return [p[0] + m[0] * k, p[1] + m[1] * k];
});
}
function resampleClosed(pts, step) {
const out = []; const n = pts.length;
for (let i = 0; i < n; i++) {
const a = pts[i], b = pts[(i + 1) % n];
const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
const k = Math.max(1, Math.round(len / step));
for (let j = 0; j < k; j++) { const t = j / k; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
}
return out;
}
// 8. ФИЗИКА ИГРОКА
function ackermannAngle(steer, sideY) {
if (Math.abs(steer) < 0.001) return steer;
const radius = CAR.wheelBase / Math.tan(steer);
return Math.atan(CAR.wheelBase / (radius - sideY));
}
function updateSteering(dt) {
const maxRad = CAR.maxWheelTurns * Math.PI * 2;
if (state.recenter) {
const step = RECENTER_RATE * dt;
if (Math.abs(state.wheelAngle) <= step) { state.wheelAngle = 0; state.recenter = false; }
else state.wheelAngle -= Math.sign(state.wheelAngle) * step;
} else if (state.wheelGrabbed) {
// держит палец
} else {
const left = keys.ArrowLeft || keys.KeyA; const right = keys.ArrowRight || keys.KeyD;
if (left && !right) state.wheelAngle = Math.max(-maxRad, state.wheelAngle - KB_STEER_RATE * dt);
else if (right && !left) state.wheelAngle = Math.min(maxRad, state.wheelAngle + KB_STEER_RATE * dt);
else if (autoCenter && Math.abs(state.speed) > 6) {
const speedFactor = Math.min(1.6, Math.abs(state.speed) / (1.8 * PPM));
const rate = 4.6 * speedFactor * dt;
if (Math.abs(state.wheelAngle) <= rate) state.wheelAngle = 0;
else state.wheelAngle -= Math.sign(state.wheelAngle) * rate;
}
}
state.steer = (state.wheelAngle / maxRad) * CAR.maxWheelAngle;
const steerNorm = Math.abs(state.steer) / CAR.maxWheelAngle;
if (steerNorm > 0.3) state.turnSignal = state.steer > 0 ? 1 : -1;
else if (steerNorm < 0.15) state.turnSignal = 0;
}
function approachZero(value, amount) { return Math.abs(value) <= amount ? 0 : value - Math.sign(value) * amount; }
function updateSpeed(dt) {
let gas = keys.ArrowUp || keys.KeyW || touch.gas;
let rev = keys.ArrowDown || keys.KeyS || touch.rev;
if (invertControl) { [gas, rev] = [rev, gas]; }
const brake = keys.Space || touch.brake;
const forwardSpeedLimit = (freeMode ? 25 : 6) * PPM; // свободный город: до 90 км/ч, парковочные уровни: 21,6 км/ч
if (brake) { state.speed = approachZero(state.speed, CAR.brake * dt); if (Math.abs(state.speed) < 0.05) state.speed = 0; }
else if (gas) {
if (state.speed < 0) state.speed = approachZero(state.speed, CAR.shiftBrake * dt);
else state.speed = clamp(state.speed + CAR.accelFwd * dt, 0, forwardSpeedLimit);
} else if (rev) {
if (state.speed > 0) state.speed = approachZero(state.speed, CAR.shiftBrake * dt);
else state.speed = clamp(state.speed - CAR.accelRev * dt, -CAR.maxSpeedRev, 0);
} else {
state.speed = approachZero(state.speed, CAR.rollingResistance * dt);
if (Math.abs(state.speed) < 0.05) state.speed = 0;
}
state.speed = clamp(state.speed, -CAR.maxSpeedRev, forwardSpeedLimit);
let newGear;
if (rev) newGear = 'R'; else if (gas) newGear = 'D';
else newGear = state.speed > 5 ? 'D' : (state.speed < -5 ? 'R' : 'N');
if (newGear !== state.gear) {
if ((state.gear === 'D' && newGear === 'R') || (state.gear === 'R' && newGear === 'D')) state.maneuvers++;
state.gear = newGear;
}
const dv = Math.abs(state.speed - state.prevSpeed) / dt;
state.jerk += Math.max(0, dv - 2.5 * PPM) * dt;
state.prevSpeed = state.speed;
}
function moveCar(dt, lvl) {
if (Math.abs(state.speed) <= 0.1) return;
const SUB = 4; const h = dt / SUB; const half = CAR.wheelBase / 2;
for (let i = 0; i < SUB; i++) {
const prev = { x: state.x, y: state.y, angle: state.angle, speed: state.speed };
const a0 = state.angle;
const rearX0 = state.x - Math.cos(a0) * half; const rearY0 = state.y - Math.sin(a0) * half;
const d = state.speed * h;
const dA = (d / CAR.wheelBase) * Math.tan(state.steer);
const aMid = a0 + dA / 2;
const rx = rearX0 + Math.cos(aMid) * d; const ry = rearY0 + Math.sin(aMid) * d;
state.angle = a0 + dA;
state.x = rx + Math.cos(state.angle) * half; state.y = ry + Math.sin(state.angle) * half;
if(freeMode){const rawX=state.x,rawY=state.y,nx=freeWrap(rawX,FREE_W),ny=freeWrap(rawY,FREE_H);if(Math.abs(nx-rawX)>FREE_W/2||Math.abs(ny-rawY)>FREE_H/2)state.trail=[];state.x=nx;state.y=ny;}
if(freeMode){
 // Один штраф на въезд в перекрёсток: не повторяем его во время манёвра.
 const insideIntersection=state.x>=500&&state.x<=780&&state.y>=245&&state.y<=515;
 if(freeCitySignalViolationLock&&!insideIntersection)freeCitySignalViolationLock=false;
 if(!freeCitySignalViolationLock){
  const violation=detectActiveFreeCityRedLightViolation(prev,state,getActiveFreeCitySignalState(activeFreeCitySignalController,freeCitySignalElapsed));
  if(violation){
   freeCitySignalViolationLock=true;
   const fine={offence:'Проезд на запрещающий сигнал светофора',summary:'Пересечена стоп-линия при красном сигнале.',finePLN:500,points:15,legalBasis:'Art. 92 § 1 k.w. · taryfikator: 500 zł'};
   recordPolishPenaltyPoints(fine.points);showTrafficFineNotice(fine);
  }
 }
}
 if (collides(lvl)) {
 const pedestrianCollision=freeMode&&pedestrianHit(state.x,state.y,state.angle);
 // После аварии возвращаем автомобиль на безопасную дорогу.
 const respawns=freeMode?[
  {x:lvl.start.x,y:lvl.start.y,angle:lvl.start.angle},
  {x:280,y:380,angle:0},{x:1000,y:380,angle:Math.PI},
  {x:640,y:600,angle:Math.PI/2}
 ]:[lvl.start];
 let placed=false;
 for(const spot of respawns){
  state.x=spot.x;state.y=spot.y;state.angle=spot.angle;
  state.speed=0;state.steer=0;state.wheelAngle=0;state.wheelGrabbed=false;state.wheelPointerId=null;state.recenter=false;
  clearTrafficAroundPlayer(lvl);
  if(!collides(lvl)){placed=true;break;}
 }
 if(!placed){state.x=lvl.start.x;state.y=lvl.start.y;state.angle=lvl.start.angle;}
 state.speed=0;state.steer=0;state.wheelAngle=0;state.trail=[];
 registerHit();
 if(pedestrianCollision){const fine=getPolishPedestrianCollisionFine();recordPolishPenaltyPoints(fine.points);showTrafficFineNotice(fine);dispatchPolice('наезд на пешехода');}
 if (online.active) sendOnline({type:'crash',target:'all'}); break;
}
}
const half2 = CAR.wheelBase / 2;
pushTrail(state.x - Math.cos(state.angle) * half2, state.y - Math.sin(state.angle) * half2);
state.timerRunning = true;
}
function evaluateParking(lvl) {
if (freeMode || state.won) return;
if (!lvl.target || lvl.target.w === 0) return;
const corners = carCorners(state.x, state.y, state.angle);
const inside = corners.every(p => pointInRect(p.x, p.y, lvl.target));
const cos = Math.cos(state.angle), sin = Math.sin(state.angle);
let n = 0, total = 0;
for (const lx of [-CAR.length / 2 + 5, 0, CAR.length / 2 - 5]) {
for (const ly of [-CAR.width / 2 + 4, 0, CAR.width / 2 - 4]) {
total++;
if (pointInRect(state.x + lx * cos - ly * sin, state.y + lx * sin + ly * cos, lvl.target)) n++;
}
}
state.overlapPct = Math.round((n / total) * 100);
let diff = Math.abs(((state.angle - lvl.target.angle) % Math.PI + Math.PI) % Math.PI);
if (diff > Math.PI / 2) diff = Math.PI - diff;
const aligned = diff < WIN_ANGLE_TOL;
const stopped = Math.abs(state.speed) < 5;
if (inside && aligned && stopped) { onWin(lvl); return; }
if (state.hitFlash > 0) setStatus('err', 'Касание препятствия!');
else if (inside && aligned) setStatus('warn', 'Остановись полностью (СТОП)');
else if (inside) setStatus('warn', 'Выровняй машину по разметке');
else setStatus('accent', 'Заедь в зелёную зону и остановись');
}
function onWin(lvl) {
if (state.won) return;
if (online.active) { state.won=true; state.timerRunning=false; const smoothness=Math.min(1,state.jerk/(3*PPM));const score=computeScore(state.hits,state.time,state.maneuvers,smoothness);sendOnline({type:'state',state:{x:state.x,y:state.y,angle:state.angle,speed:0,won:true,score,name:online.host?'Хозяин':'Игрок',color:playerPaint(),time:state.time}}); dom.onlineStatus.textContent='Вы припарковались за '+formatTime(state.time)+'!'; return; }
state.won = true; state.timerRunning = false;
const smoothness = Math.min(1, state.jerk / (3 * PPM));
recordBest(levelIdx, state.hits, state.time, state.maneuvers, smoothness);
refreshLevelButtons(); setStatus('ok', 'Припарковано!');
for (let i = 0; i < 30; i++) {
confetti.push({ x: viewW / 2 + (Math.random() - 0.5) * 200, y: viewH / 2, vx: (Math.random() - 0.5) * 300, vy: -200 - Math.random() * 300, life: 1.5, color: ['#fbbf24', '#22c55e', '#38bdf8', '#ef4444', '#a855f7'][Math.floor(Math.random() * 5)] });
}
const isLast = levelIdx === LEVELS.length - 1;
dom.winTitle.textContent = state.hits === 0 ? 'Идеальная парковка! 🏆' : 'Припарковано!';
const score = computeScore(state.hits, state.time, state.maneuvers, smoothness);
const grade = score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D';
dom.gradeBadge.textContent = grade; dom.gradeBadge.className = 'grade-badge grade-' + grade;
const bonuses = [];
if (smoothness < 0.5) bonuses.push('Плавная парковка (+10)');
if (state.maneuvers === 0) bonuses.push('Без манёвров (+15)');
if (state.overlapPct === 100) bonuses.push('Точно в центр (+10)');
dom.bonusList.innerHTML = bonuses.map(b => `<li>✓ ${b}</li>`).join('');
const unlocked = [];
if (levelIdx === 0 && unlockAchievement('first')) unlocked.push('Первая парковка');
if (state.hits === 0) { const idealCount = Object.values(progress.best).filter(b => b.hits === 0).length; if (idealCount >= 3 && unlockAchievement('idealist')) unlocked.push('Идеалист'); }
if ((levelIdx === 0 || levelIdx === 3) && grade === 'S') {
const b1 = progress.best[0], b4 = progress.best[3];
if (b1 && b4 && gradeFor(b1) === 'S' && gradeFor(b4) === 'S') { if (unlockAchievement('parallel_master')) unlocked.push('Мастер параллельной'); }
}
if (state.time < 15 && unlockAchievement('fast')) unlocked.push('Быстрее 15 с');
if (state.overlapPct === 100 && unlockAchievement('center')) unlocked.push('Точно в центр');
if (state.maneuvers === 0 && unlockAchievement('no_maneuvers')) unlocked.push('Без манёвров');
dom.achList.innerHTML = unlocked.map(a => `<li class="unlocked">🏆 ${a}</li>`).join('');
updateTrophiesDisplay();
const bd = scoreBreakdown(state.hits, state.time, state.maneuvers, smoothness);
let desc = `Уровень «${lvl.name}»\n`;
desc += `Время: ${formatTime(state.time)} · касаний: ${state.hits}\n`;
desc += `Манёвров D↔R: ${state.maneuvers} · точность: ${state.overlapPct}%\n`;
desc += `\nШтрафы:\n`;
desc += `• касания: ${bd.hits}\n• манёвры: ${bd.maneuvers}\n• резкость: ${bd.smoothness}\n• время: ${bd.time}\n`;
desc += `\nОценка: ${score} / 100`;
if (isLast) {
const done = Object.keys(progress.best).length;
const totalHits = Object.values(progress.best).reduce((s, b) => s + b.hits, 0);
desc += `\n\nПройдено уровней: ${done} из ${LEVELS.length}\nВсего касаний в лучших прохождениях: ${totalHits}`;
}
dom.winDesc.textContent = desc;
dom.btnNext.textContent = isLast ? 'В начало' : 'Следующий';
dom.winModal.classList.add('show');
beep(660, 0.15, 'sine', 0.1);
setTimeout(() => beep(880, 0.2, 'sine', 0.1), 150);
vibrate([40, 60, 40]);
}
function updateSensors(lvl) {
const c = Math.cos(state.angle), s = Math.sin(state.angle);
const half = CAR.length / 2; const hw = CAR.width / 2; const off = hw * 0.66;
const rx = -s, ry = c;
let f = SENSOR_MAX, r = SENSOR_MAX, sr = SENSOR_MAX, sl = SENSOR_MAX;
for (const o of [-off, 0, off]) {
const ox = state.x + rx * o, oy = state.y + ry * o;
f = Math.min(f, sensorDistance(ox + c * half, oy + s * half, c, s, lvl));
r = Math.min(r, sensorDistance(ox - c * half, oy - s * half, -c, -s, lvl));
}
for (const o of [-half * 0.6, 0, half * 0.6]) {
const bx = state.x + c * o, by = state.y + s * o;
sr = Math.min(sr, sensorDistance(bx + rx * hw, by + ry * hw, rx, ry, lvl));
sl = Math.min(sl, sensorDistance(bx - rx * hw, by - ry * hw, -rx, -ry, lvl));
}
state.sensF = f; state.sensR = r; state.sensSR = sr; state.sensSL = sl;
}
// 9. ТРАФИК
function trafficPathDistance(x,y,path) {
let best=Infinity;
for(let i=0;i<path.length;i++){
const a=path[i],b=path[(i+1)%path.length],dx=b[0]-a[0],dy=b[1]-a[1];
const len2=dx*dx+dy*dy||1;
const u=clamp(((x-a[0])*dx+(y-a[1])*dy)/len2,0,1);
best=Math.min(best,Math.hypot(x-a[0]-dx*u,y-a[1]-dy*u));
}
return best;
}
// Не допускаем, чтобы кузов бота срезал поворот и выезжал на соседнюю полосу.
function trafficWithinLane(t,corners) {
if(!t.path||t.path.length<2||t.parked)return true;
const limit=LANE_W*0.7;
return corners.every(p=>trafficPathDistance(p.x,p.y,t.path)<=limit);
}
function trafficBlocked(t, lvl) {
const cs = carCorners(t.x, t.y, t.angle);
if(!trafficWithinLane(t,cs))return true;
if(!freeMode&&cs.some(p=>p.x<10||p.x>WORLD_W-10||p.y<10||p.y>WORLD_H-10))return true;
const blockObs=freeMode?freeObstacleCopies(t.x,t.y):lvl.obstacles;
 for(const obs of blockObs){if(polygonsCollide(cs,getRectCorners(obs.x,obs.y,obs.w,obs.h,obs.angle||0)))return true;}
if (lvl.target && lvl.target.w > 0 && cs.some(p => pointInRect(p.x, p.y, lvl.target))) return true;
if (polygonsCollide(cs, carCorners(state.x, state.y, state.angle))) return true;
for (const o of traffic) { if (o !== t && polygonsCollide(cs, carCorners(o.x, o.y, o.angle))) return true; }
return false;
}
function aheadDistance(t, lvl) {
const c = Math.cos(t.angle), s = Math.sin(t.angle), half = CAR.length / 2;
const ox = t.x + c * half, oy = t.y + s * half;
let best = SENSOR_MAX * 2;
const consider = (rect) => { const d = rayRectDist(ox, oy, c, s, rect); if (d !== null && d >= 0 && d < best) best = d; };
const blockObs=freeMode?freeObstacleCopies(t.x,t.y):lvl.obstacles;
 for(const obs of blockObs)consider({x:obs.x,y:obs.y,w:obs.w,h:obs.h,angle:obs.angle||0});
for (const o of traffic) if (o !== t) consider({ x: o.x, y: o.y, w: CAR.length, h: CAR.width, angle: o.angle });
consider({ x: state.x, y: state.y, w: CAR.length, h: CAR.width, angle: state.angle });
return best;
}
// Точка упреждения на замкнутом маршруте: бот поворачивает по дуге, а не дёргается к ближайшему узлу.
function trafficLookahead(t, distance) {
const path=t.path,n=path.length;
let x=t.x,y=t.y,left=distance;
for(let step=0;step<n;step++){
const p=path[(t.wp+step)%n],dx=p[0]-x,dy=p[1]-y,len=Math.hypot(dx,dy);
if(len>=left&&len>0)return [x+dx*(left/len),y+dy*(left/len)];
left-=len;x=p[0];y=p[1];
}
return path[t.wp];
}
function dispatchPolice(reason='нарушение ПДД'){
 if(!freeMode||policeDispatch.active||policeDispatch.arrested)return false;
 let patrol=traffic.filter(t=>!t.parked).sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y))[0];
 if(!patrol){policeDispatch.pending=true;policeDispatch.lastReason=reason;return false;}
 patrol.policeOriginalColor=patrol.color;patrol.policeOriginalBase=patrol.base;patrol.police=true;patrol.color='#f4f6f8';patrol.v=Math.max(patrol.v||0,4*PPM);patrol.base=Math.max(patrol.base||0,13*PPM);
 policeDispatch.active=true;policeDispatch.pending=false;policeDispatch.target=patrol;policeDispatch.lastReason=reason;policeDispatch.sirenTimer=0;
 return true;
}
function showPoliceArrest(){
 if(policeDispatch.arrested)return;
 policeDispatch.arrested=true;policeDispatch.arrestTimer=3.8;state.speed=0;state.steer=0;state.wheelAngle=0;state.trail=[];
 const old=document.getElementById('police-arrest-overlay');if(old)old.remove();
 const overlay=document.createElement('div');overlay.id='police-arrest-overlay';
 overlay.style.cssText='position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(circle at center,rgba(18,30,48,.84),rgba(0,0,0,.96));color:white;text-align:center;font-family:system-ui,sans-serif;backdrop-filter:blur(5px)';
 overlay.innerHTML='<div style="max-width:420px;border:2px solid #60a5fa;border-radius:20px;padding:26px 24px;background:linear-gradient(145deg,#17263b,#080d16);box-shadow:0 0 45px rgba(37,99,235,.45)"><div style="font-size:42px;letter-spacing:8px">🔴 🔵</div><div style="font-size:28px;font-weight:900;margin:12px 0">POLICJA</div><div style="font-size:22px;font-weight:800;color:#fca5a5">АРЕСТ!</div><div style="font-size:15px;line-height:1.5;margin-top:10px">Патруль настиг ваш автомобиль. Нарушения зафиксированы, движение остановлено.</div><div style="margin-top:18px;font-size:12px;letter-spacing:2px;color:#93c5fd">ПРОВЕРКА ДОКУМЕНТОВ…</div></div>';
 document.body.appendChild(overlay);beep(220,0.28,'sawtooth',0.15);vibrate(180);
}
function finishPoliceArrest(){
 policeDispatch.arrested=false;policeDispatch.arrestTimer=0;policeDispatch.active=false;policeDispatch.pending=false;
 const patrol=policeDispatch.target;if(patrol){patrol.police=false;if(patrol.policeOriginalColor)patrol.color=patrol.policeOriginalColor;if(Number.isFinite(patrol.policeOriginalBase))patrol.base=patrol.policeOriginalBase;delete patrol.policeOriginalColor;delete patrol.policeOriginalBase;patrol.v=Math.max(0,patrol.base||0);patrol.steer=0;}
 policeDispatch.target=null;progress.cityPenaltyPoints=0;saveProgress();
 const overlay=document.getElementById('police-arrest-overlay');if(overlay)overlay.remove();
 state.speed=0;state.steer=0;state.wheelAngle=0;clearTrafficAroundPlayer(LEVELS[levelIdx]);
}
function updatePolicePursuit(t,dt,lvl){
 const dx=state.x-t.x,dy=state.y-t.y,distance=Math.hypot(dx,dy);
 if(distance<CAR.length+CAR.width*0.7){showPoliceArrest();return;}
 // Патруль следует по своему дорожному маршруту, а не срезает путь к игроку через квартал.
 const routeTarget=trafficLookahead(t,Math.max(75,t.v*1.6));
 const desired=Math.atan2(routeTarget[1]-t.y,routeTarget[0]-t.x),err=angleDiff(t.angle,desired);
 t.steer+=(clamp(err*1.7,-CAR.maxWheelAngle*.85,CAR.maxWheelAngle*.85)-t.steer)*Math.min(1,dt*2.8);
 const target=clamp(12*PPM,8*PPM,16*PPM);t.v+=clamp(target-t.v,-110*dt,55*dt);t.braking=false;
 const half=CAR.wheelBase/2,SUB=2,h=dt/SUB;
 for(let i=0;i<SUB;i++){
  const prev={x:t.x,y:t.y,angle:t.angle},a0=t.angle;
  const rearX=t.x-Math.cos(a0)*half,rearY=t.y-Math.sin(a0)*half;
  const d=t.v*h,dA=(d/CAR.wheelBase)*Math.tan(t.steer);
  t.angle=a0+dA;t.x=rearX+Math.cos(a0+dA/2)*d+Math.cos(t.angle)*half;
  t.y=rearY+Math.sin(a0+dA/2)*d+Math.sin(t.angle)*half;
  if(Math.hypot(state.x-t.x,state.y-t.y)<CAR.length+CAR.width*.7){showPoliceArrest();return;}
  const policeCorners=carCorners(t.x,t.y,t.angle);const policeObstacles=freeMode?freeObstacleCopies(t.x,t.y):lvl.obstacles;let policeBlocked=policeObstacles.some(o=>polygonsCollide(policeCorners,getRectCorners(o.x,o.y,o.w,o.h,o.angle||0)));for(const other of traffic){if(other!==t&&!other.parked&&polygonsCollide(policeCorners,carCorners(other.x,other.y,other.angle))){policeBlocked=true;break;}}if(policeBlocked){t.x=prev.x;t.y=prev.y;t.angle=prev.angle;t.v=0;break;}
 }
 policeDispatch.sirenTimer-=dt;
 if(policeDispatch.sirenTimer<=0){beep(Math.floor(performance.now()/550)%2?740:560,.11,'sawtooth',.045);policeDispatch.sirenTimer=.32;}
}
function updateTraffic(dt) {
const lvl = LEVELS[levelIdx];
updateFreeParking(dt);
if(freeMode&&freeTrafficQueue.length){
 const entry=freeTrafficQueue[0];entry.wait-=dt;
 if(entry.wait<=0){
  const added=spawnTraffic({...lvl,traffic:[entry.cfg]},runtime[levelIdx]);
  if(added.length){traffic.push(...added);freeTrafficQueue.shift();if(policeDispatch.pending)dispatchPolice(policeDispatch.lastReason||'нарушение ПДД');}
  else entry.wait=2;
 }
}
for(const t of traffic){
if(t.parked)continue;
if(t.police&&policeDispatch.active&&policeDispatch.target===t){updatePolicePursuit(t,dt,lvl);continue;}
const ahead=aheadDistance(t,lvl);
let target=t.base;
if(ahead<40)target=0;else if(ahead<120)target=t.base*0.5;
const n=t.path.length;
let tgt=t.path[t.wp];
if(Math.hypot(tgt[0]-t.x,tgt[1]-t.y)<16){t.wp=(t.wp+1)%n;tgt=t.path[t.wp];}
const lookahead=clamp(38+t.v*0.55,42,66);
const aim=trafficLookahead(t,lookahead);
const desired=Math.atan2(aim[1]-t.y,aim[0]-t.x);
const err=angleDiff(t.angle,desired),turnErr=Math.abs(err);
if(turnErr>0.62)target=Math.min(target,t.base*0.42);
else if(turnErr>0.34)target=Math.min(target,t.base*0.72);
t.braking=target<t.v-0.5||t.v<0.5;
const accel=target<t.v?140:45;
t.v+=clamp(target-t.v,-accel*dt,accel*dt);
const wantSteer=clamp(err*1.75,-CAR.maxWheelAngle*0.9,CAR.maxWheelAngle*0.9);
t.steer+=(wantSteer-t.steer)*Math.min(1,dt*3.4);
const half=CAR.wheelBase/2,SUB=2,h=dt/SUB;
let blockedNow=false;
for(let i=0;i<SUB;i++){
const prev={x:t.x,y:t.y,angle:t.angle};
const a0=t.angle;
const rearX0=t.x-Math.cos(a0)*half,rearY0=t.y-Math.sin(a0)*half;
const d=Math.max(0,t.v)*h;
const dA=(d/CAR.wheelBase)*Math.tan(t.steer);
const rx=rearX0+Math.cos(a0+dA/2)*d,ry=rearY0+Math.sin(a0+dA/2)*d;
t.angle=a0+dA;
t.x=rx+Math.cos(t.angle)*half;t.y=ry+Math.sin(t.angle)*half;
if(trafficBlocked(t,lvl)){t.x=prev.x;t.y=prev.y;t.angle=prev.angle;t.v=0;blockedNow=true;break;}
}
t.blockedT=blockedNow?(t.blockedT||0)+dt:0;
const limit=playerTouches(t)?TRAFFIC_STUCK_PLAYER:TRAFFIC_STUCK_TIME;
if(t.blockedT>limit)respawnTraffic(t,lvl);
}
}
function playerTouches(t) {
return polygonsCollide(carCorners(t.x, t.y, t.angle), carCorners(state.x, state.y, state.angle));
}
function respawnTraffic(t, lvl) {
const n = t.path.length;
for (let k = 1; k < n; k++) {
const idx = (t.wp + k) % n;
const p = t.path[idx], q = t.path[(idx + 1) % n];
const probe = { x: p[0], y: p[1], angle: Math.atan2(q[1] - p[1], q[0] - p[0]), steer: 0, color: t.color, base: t.base, v: 0, path: t.path };
if (!trafficBlocked(probe, lvl)) {
t.x = probe.x; t.y = probe.y; t.angle = probe.angle;
t.wp = (idx + 1) % n; t.steer = 0; t.v = t.base * 0.5; t.blockedT = 0;
return;
}
}
t.blockedT = 0; // свободного места нет: попробуем снова позже
}
function spawnTraffic(lvl, rt) {
if(!rt||(!rt.lane&&!rt.lanes))return[];
 const spawned=[];
 for(const cfg of (lvl.traffic||[])){
  const path=rt.lanes?rt.lanes[(cfg.lane||0)%rt.lanes.length]:rt.lane;
  const n=path.length;if(!n)continue;
  const start=Math.floor(cfg.at*n)%n;let chosen=null;
 for(let k=0;k<n;k++){
  const i=(start+k)%n,p=path[i],q=path[(i+1)%n],angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
  const probe={x:p[0],y:p[1],angle,steer:0,color:cfg.color,base:cfg.v,v:0};
  if(Math.hypot(p[0]-lvl.start.x,p[1]-lvl.start.y)<TRAFFIC_SAFE_DIST)continue;
  if(lvl.target&&lvl.target.w>0&&pointInRect(p[0],p[1],lvl.target))continue;
  const obstacles=freeMode?freeObstacleCopies(p[0],p[1]):lvl.obstacles;
  if(obstacles.some(o=>polygonsCollide(carCorners(probe.x,probe.y,probe.angle),getRectCorners(o.x,o.y,o.w,o.h,o.angle||0))))continue;
  if([...traffic,...spawned].some(o=>Math.hypot(o.x-probe.x,o.y-probe.y)<CAR.length*1.7))continue;
  if(polygonsCollide(carCorners(probe.x,probe.y,probe.angle),carCorners(state.x,state.y,state.angle)))continue;
  const isPolice=freeMode&&spawned.length%4===0;
  chosen={...probe,color:isPolice?'#f4f6f8':cfg.color,police:isPolice,v:cfg.v*0.6,base:cfg.v*(0.9+Math.random()*0.2),wp:(i+1)%n,path};break;
 }
 if(chosen)spawned.push(chosen);
}
return spawned;
}
// Освобождаем зону появления игрока: боты переставляются дальше по своему маршруту.
function clearTrafficAroundPlayer(lvl) {
 if (!lvl || !traffic.length) return;
 const safeRadius = Math.max(TRAFFIC_SAFE_DIST, CAR.length * 3);
 for (const t of traffic) {
  if (Math.hypot(t.x - state.x, t.y - state.y) >= safeRadius) continue;
  const n = t.path && t.path.length;
  if (!n) continue;
  let moved = false;
  for (let step = 1; step < n; step++) {
   const idx = (t.wp + step) % n;
   const p = t.path[idx], q = t.path[(idx + 1) % n];
   const probe = { ...t, x: p[0], y: p[1], angle: Math.atan2(q[1] - p[1], q[0] - p[0]), wp: (idx + 1) % n, v: 0 };
   if (Math.hypot(probe.x - state.x, probe.y - state.y) < safeRadius) continue;
   if (trafficBlocked(probe, lvl)) continue;
   t.x = probe.x; t.y = probe.y; t.angle = probe.angle; t.wp = probe.wp;
   t.v = 0; t.steer = 0; t.blockedT = 0; moved = true; break;
  }
  if (!moved) { t.v = 0; t.blockedT = 0; }
 }
}
// Польский taryfikator mandatów: wykroczenie przekroczenia prędkości.
const POLISH_SPEEDING_TIERS=[
 {max:10,fine:50,points:1},{max:15,fine:100,points:2},{max:20,fine:200,points:3},
 {max:25,fine:300,points:5},{max:30,fine:400,points:7},{max:40,fine:800,points:9},
 {max:50,fine:1000,points:11},{max:60,fine:1500,points:13},{max:70,fine:2000,points:14},
 {max:Infinity,fine:2500,points:15}
];
function getPolishPedestrianCollisionFine(){
 return {id:'pedestrian-collision',offence:'Не уступил дорогу пешеходу',
  summary:'Столкновение с пешеходом',finePLN:1500,points:15,
  legalBasis:'Art. 86b §1 Kodeks wykroczeń; taryfikator Dz.U. 2021 poz. 2484; punkty Dz.U. 2026 poz. 724.'};
}
function getPolishSpeedingFine(speedKmh,limitKmh=50){
 if(!Number.isFinite(speedKmh)||!Number.isFinite(limitKmh)||limitKmh<0)return null;
 const excess=Math.floor(speedKmh-limitKmh+1e-9);if(excess<=0)return null;
 const tier=POLISH_SPEEDING_TIERS.find(item=>excess<=item.max);
 return {id:'speeding-'+tier.max,offence:'Przekroczenie dozwolonej prędkości',
 summary:'Przekroczenie limitu o '+excess+' km/h',finePLN:tier.fine,points:tier.points,
 legalBasis:'Taryfikator mandatów — Dz.U. 2021 poz. 2484 z późn. zm.'};
}
function updatePolishSpeedingEpisode(episode,speedKmh,limitKmh=50){
 const current=getPolishSpeedingFine(speedKmh,limitKmh);
 if(current)return {episode:!episode||current.points>episode.points?current:episode,ticket:null};
 return {episode:null,ticket:episode||null};
}
let speedingEpisode=null,trafficFineToast=null,trafficFineToastTimer=0;
function showTrafficFineNotice(fine){
 if(!fine||typeof document==='undefined')return;
 if(trafficFineToastTimer)clearTimeout(trafficFineToastTimer);
 if(!trafficFineToast){trafficFineToast=document.createElement('div');trafficFineToast.setAttribute('role','alert');
  trafficFineToast.style.cssText='position:fixed;z-index:10000;top:calc(env(safe-area-inset-top,0px) + 76px);left:50%;transform:translateX(-50%);width:min(340px,calc(100vw - 28px));box-sizing:border-box;padding:12px 15px;border-radius:14px;background:rgba(28,35,43,.96);color:#fff;border:1px solid rgba(255,255,255,.2);box-shadow:0 8px 28px rgba(0,0,0,.32);font:600 14px/1.4 system-ui,sans-serif;text-align:left;pointer-events:none;';document.body.appendChild(trafficFineToast);}
 trafficFineToast.textContent='';
 const add=(tag,txt,css)=>{const el=document.createElement(tag);el.textContent=txt;if(css)el.style.cssText=css;trafficFineToast.appendChild(el);};
 add('div','NARUSZENIE PRZEPISÓW','font-size:11px;letter-spacing:.08em;color:#ffcc70;margin-bottom:4px');
 add('div',fine.offence);add('div',fine.summary,'font-weight:400;margin-top:3px');
 add('div','Mandat: '+fine.finePLN+' zł · '+fine.points+' pkt','margin-top:7px;font-size:16px;color:#ffcc70');
 add('div','Punkty karne: '+(Number(progress.cityPenaltyPoints)||0)+' / '+MAX_POLISH_PENALTY_POINTS,'font-size:12px;margin-top:3px;color:#fff');
 add('div',fine.legalBasis,'font-size:10px;font-weight:400;opacity:.72;margin-top:4px');
 trafficFineToast.style.display='block';trafficFineToastTimer=setTimeout(()=>{if(trafficFineToast)trafficFineToast.style.display='none';trafficFineToastTimer=0;},4200);
}
function stepPhysics(dt) {
if(policeDispatch.arrested){policeDispatch.arrestTimer-=dt;if(policeDispatch.arrestTimer<=0)finishPoliceArrest();updateHud();return;}
const lvl = LEVELS[levelIdx];
if(freeMode)freeCitySignalElapsed+=Math.max(0,dt);
if (state.hitCooldown > 0) state.hitCooldown -= dt;
if (state.hitFlash > 0) state.hitFlash -= dt;
if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
if (state.timerRunning && !state.won && !freeMode) state.time += dt;
if (online.active && online.started && !state.timerRunning && !state.won && Date.now() >= online.startAt) state.timerRunning = true;
if (!state.won) { updateTraffic(dt); updatePedestrians(dt); updateSteering(dt); updateSpeed(dt);
 const speedingState=updatePolishSpeedingEpisode(speedingEpisode,freeMode?Math.abs(state.speed)/PPM*3.6:0,50);
 speedingEpisode=speedingState.episode;
 if(speedingState.ticket){
  // Один эпизод превышения = один штраф по самой высокой достигнутой категории.
  recordPolishPenaltyPoints(speedingState.ticket.points);
  showTrafficFineNotice(speedingState.ticket);
 }
 moveCar(dt, lvl);
 }
if (online.active) tickOnline(dt);
updateSensors(lvl);
if (!state.won) evaluateParking(lvl);
updateHud();
updateEngineSound();
for (let i = confetti.length - 1; i >= 0; i--) {
const c = confetti[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 400 * dt; c.life -= dt;
if (c.life <= 0) confetti.splice(i, 1);
}
const minDist = Math.min(state.sensF, state.sensR) / PPM;
if (minDist < 0.8 && Math.abs(state.speed) > 5) {
beepTimer -= dt;
if (beepTimer <= 0) { const freq = 600 + (0.8 - minDist) * 1200; beep(freq, 0.06, 'sine', 0.06); beepTimer = 0.12 + minDist * 0.4; }
} else beepTimer = 0;
}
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
const aPos = snap ? 1 : 1 - Math.exp(-dt * (freeMode?3.2:6.0));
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
const camDx=freeMode?freeDelta(focusX-freeWrap(cam.x,FREE_W),FREE_W):focusX-cam.x;
 cam.x += camDx*aPos;
const camDy=freeMode?freeDelta(focusY-freeWrap(cam.y,FREE_H),FREE_H):focusY-cam.y;
 cam.y += camDy*aPos;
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
function pointInScreenPolygon(px,py,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a[1]>py)!==(b[1]>py)&&px<(b[0]-a[0])*(py-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
canvas.addEventListener('click',(e)=>{
 if(!freeMode)return;
 const r=canvas.getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;
 let slot=null;
 if(VIEW_MODES[viewMode]==='top'){
  const wx=(sx-viewW/2-shakeX)/cam.scale+cam.x;
  const wy=(sy-viewH/2-shakeY)/cam.scale+cam.y;
  const x=nearestFreeCopy(wx,state.x,FREE_W),y=nearestFreeCopy(wy,state.y,FREE_H);
  slot=freeCity.parkingSlots.find(s=>{const dx=freeDelta(x-s.x,FREE_W),dy=freeDelta(y-s.y,FREE_H),c=Math.cos(s.angle||0),sn=Math.sin(s.angle||0),lx=dx*c+dy*sn,ly=-dx*sn+dy*c;return Math.abs(lx)<=s.w/2+10&&Math.abs(ly)<=s.h/2+10;});
 }else{
  for(const s of freeCity.parkingSlots){
   const ox=nearestFreeCopy(s.x,cam.x,FREE_W)-s.x,oy=nearestFreeCopy(s.y,cam.y,FREE_H)-s.y;
   const corners=getRectCorners(s.x+ox,s.y+oy,s.w,s.h,s.angle||0);
   const projected=projectPoly(corners.map(p=>toCam([p.x,p.y,2])));
   if(projected&&pointInScreenPolygon(sx,sy,projected)){slot=s;break;}
  }
 }
 if(slot){
  const title=slot.kind==='perpendicular'?'Перпендикулярная парковка':slot.kind==='angled'?'Косая парковка':'Параллельная парковка';
  setStatus('accent',title+' · '+(slot.instruction||'Заезжай медленно, ориентируясь по линиям места.'));
 }
});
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
function cycleView() { viewMode = (viewMode + 1) % VIEW_MODES.length; dom.btnView.textContent = '👁️ ' + VIEW_LABELS[VIEW_MODES[viewMode]]; camSnap = true; }

// 11. HUD, КНОПКИ УРОВНЕЙ, ДАТЧИКИ
function buildLevelButtons() {
const select=dom.levelSelect;select.replaceChildren();
const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='🎯 Парковка по уровням';select.appendChild(placeholder);
LEVELS.slice(0,CAMPAIGN_COUNT).forEach((lvl,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=lvl.name+(starsFor(i)?'  '+starsFor(i):'');select.appendChild(option);});
select.addEventListener('change',()=>{const idx=Number(select.value);if(select.value!==''&&Number.isInteger(idx)&&idx>=0&&idx<CAMPAIGN_COUNT){leaveFreeModeIfNeeded();loadLevel(idx);}});
refreshLevelButtons();
}
function refreshLevelButtons(){if(!dom.levelSelect)return;dom.levelSelect.value=freeMode?'':String(Math.min(levelIdx,CAMPAIGN_COUNT-1));
}
function setSensor(wrap, d) {
const valEl = wrap.querySelector('.sensor-head b'); const bar = wrap.querySelector('.bar i');
if (d >= SENSOR_MAX - 0.01) { setText(valEl, '—'); bar.style.width = '0%'; wrap.dataset.level = 'ok'; return; }
const m = d / PPM;
setText(valEl, Math.round(m * 100) + ' см');
bar.style.width = Math.round((1 - d / SENSOR_MAX) * 100) + '%';
wrap.dataset.level = m < 0.4 ? 'danger' : (m < 1.0 ? 'warn' : 'ok');
}
function updateHud() {
const speedKmh = Math.round(Math.abs(state.speed) / PPM * 3.6);
setText(dom.hudSpeed, `${speedKmh} км/ч`);
setText(dom.hudSpeedTop, String(speedKmh));
dom.hudSpeedTop.parentElement?.classList.toggle('speeding', speedKmh > 50);
setText(dom.hudPenaltyPoints, `⚠️ ${Number(progress.cityPenaltyPoints)||0} / ${MAX_POLISH_PENALTY_POINTS} pkt`);
dom.hudPenaltyPoints.classList.toggle('at-limit',(Number(progress.cityPenaltyPoints)||0)>=MAX_POLISH_PENALTY_POINTS);
setText(dom.hudGear, state.gear);
setText(dom.hudWheel, `${Math.round(state.wheelAngle * 180 / Math.PI)}°`);
setText(dom.hudTime, formatTime(state.time));
setText(dom.hudHits, state.hits);
setText(dom.hudManeuvers, state.maneuvers);
setText(dom.hudOverlap, `${state.overlapPct}%`);
setSensor(dom.sensF, state.sensF);
setSensor(dom.sensR, state.sensR);
const caption = state.recenter ? 'Руль возвращается...' : (state.wheelGrabbed ? 'Руль зафиксирован пальцем' : 'Крути пальцем · даблтап — прямо');
setText(dom.wheelCaption, caption);
dom.wheelCaption.classList.toggle('holding', state.wheelGrabbed);
const wa = Math.abs(state.wheelAngle);
const straightEl = dom.hudStraight; const barEl = dom.hudWheelBar.querySelector('i');
if (wa < 0.1) { setText(straightEl, '✓'); straightEl.style.color = 'var(--ok)'; barEl.style.background = 'var(--ok)'; barEl.style.width = '100%'; }
else if (wa < 0.5) { setText(straightEl, '~'); straightEl.style.color = 'var(--warn)'; barEl.style.background = 'var(--warn)'; barEl.style.width = Math.round((1 - wa / 0.5) * 100) + '%'; }
else { setText(straightEl, '↺'); straightEl.style.color = 'var(--err)'; barEl.style.background = 'var(--err)'; barEl.style.width = '10%'; }
if (!freeMode) {
const maxDist = 800;
setText(dom.hudDist, `${Math.round(state.distToTarget)} px`);
const pct = clamp(100 - (state.distToTarget / maxDist) * 100, 0, 100);
dom.hudDistBar.querySelector('i').style.width = pct + '%';
dom.hudDistBar.querySelector('i').style.background = pct > 90 ? 'var(--ok)' : (pct > 50 ? 'var(--warn)' : 'var(--accent)');
} else { setText(dom.hudDist, '—'); dom.hudDistBar.querySelector('i').style.width = '0%'; }
}
function toggleGuides() { showGuides = !showGuides; dom.btnGuides.textContent = `Линии: ${showGuides ? 'ВКЛ' : 'ВЫКЛ'}`; dom.btnGuides.classList.toggle('toggle-on', showGuides); }
function toggleSound() {
soundOn = !soundOn;
dom.btnSound.textContent = `Звук: ${soundOn ? 'ВКЛ' : 'ВЫКЛ'}`;
dom.btnSound.classList.toggle('toggle-on', soundOn);
dom.btnSoundQuick.textContent = soundOn ? '🔊' : '🔇';
dom.btnSoundQuick.title = soundOn ? 'Выключить звук (M)' : 'Включить звук (M)';
dom.btnSoundQuick.setAttribute('aria-label',dom.btnSoundQuick.title);
dom.btnSoundQuick.classList.toggle('toggle-on', soundOn);
if (soundOn) ensureAudio();
else if (engineGain) engineGain.gain.setTargetAtTime(0,audioCtx.currentTime,0.04);
}
function toggleAutoCenter() { autoCenter = !autoCenter; dom.btnAutoCenter.textContent = `Возврат: ${autoCenter ? 'ВКЛ' : 'ВЫКЛ'}`; dom.btnAutoCenter.classList.toggle('toggle-on', autoCenter); }
function toggleNight() { nightMode = !nightMode; dom.btnNight.textContent = `Ночь: ${nightMode ? 'ВКЛ' : 'ВЫКЛ'}`; dom.btnNight.classList.toggle('toggle-on', nightMode); }
function toggleInvert() { invertControl = !invertControl; dom.btnInvert.textContent = `Инверт: ${invertControl ? 'ВКЛ' : 'ВЫКЛ'}`; dom.btnInvert.classList.toggle('toggle-on', invertControl); }
function setDifficulty(d) {
difficulty = d;
dom.btnDiffEasy.classList.toggle('toggle-on', d === 'easy');
dom.btnDiffNormal.classList.toggle('toggle-on', d === 'normal');
dom.btnDiffHard.classList.toggle('toggle-on', d === 'hard');
if (d === 'easy') { CAR.maxSpeedFwd = 5 * PPM; CAR.maxSpeedRev = 5 * PPM; CAR.brake = 12 * PPM; }
else if (d === 'hard') { CAR.maxSpeedFwd = 8 * PPM; CAR.maxSpeedRev = 8 * PPM; CAR.brake = 9 * PPM; }
else { CAR.maxSpeedFwd = 6 * PPM; CAR.maxSpeedRev = 6 * PPM; CAR.brake = 11 * PPM; }
}
function updateTrophiesDisplay() { const unlocked = countUnlockedAchievements(); setText(dom.trophies, `🏆 ${unlocked}/${ACHIEVEMENTS.length}`); }
function showTrophies() {
const list = ACHIEVEMENTS.map(a => { const u = !!achievements[a.id]; return `<li class="${u ? 'unlocked' : 'locked'}">${u ? '🏆' : '🔒'} <b>${a.name}</b> — ${a.desc}</li>`; }).join('');
dom.trophiesList.innerHTML = list; dom.trophiesModal.classList.add('show');
}
// 12. 3D-ГЕОМЕТРИЯ
function roundedLocal(hx, hy, r, seg) {
const pts = [];
const corners = [[hx - r, -hy + r, -Math.PI / 2], [hx - r, hy - r, 0], [-hx + r, hy - r, Math.PI / 2], [-hx + r, -hy + r, Math.PI]];
for (const [cx, cy, a0] of corners) { for (let i = 0; i <= seg; i++) { const a = a0 + (Math.PI / 2) * i / seg; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } }
return pts;
}
function rectLocal(hx, hy) { return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]]; }
function drawPrism3D(s) {
const c = Math.cos(s.ang), sn = Math.sin(s.ang);
const W = (lx, ly, z) => [s.x + lx * c - ly * sn, s.y + lx * sn + ly * c, z];
const n = s.base.length;
const B = s.base.map(p => W(p[0], p[1], s.z0)); const T = (s.top || s.base).map(p => W(p[0], p[1], s.z1));
const body = [s.x, s.y, (s.z0 + s.z1) / 2];
const faces = [{ pts: T, n: [0, 0, 1] }];
for (let i = 0; i < n; i++) {
const j = (i + 1) % n;
const e = v3sub(B[j], B[i]); const up = v3sub(T[i], B[i]);
let nn = v3cross(e, up); const len = Math.hypot(nn[0], nn[1], nn[2]);
if (len < 1e-6) continue;
nn = [nn[0] / len, nn[1] / len, nn[2] / len];
const quad = [B[i], B[j], T[j], T[i]];
if (v3dot(nn, v3sub(centroid(quad), body)) < 0) nn = [-nn[0], -nn[1], -nn[2]];
faces.push({ pts: quad, n: nn });
}
for (const f of faces) {
const fc = centroid(f.pts); if (v3dot(f.n, v3sub(c3.P, fc)) <= 0) continue;
const lit = Math.max(0, v3dot(f.n, LIGHT)); const k = 0.45 + 0.55 * lit;
const scr = projectPoly(f.pts.map(toCam));
if (scr) { const dz = toCam(fc)[2]; const oldAlpha = ctx.globalAlpha; ctx.globalAlpha = oldAlpha * (Number.isFinite(s.alpha) ? clamp(s.alpha, 0.12, 1) : 1); fillScreen(scr, fogFill(shade(s.color, k), dz), fogFill(shade(s.color, k * 0.7), dz)); ctx.globalAlpha = oldAlpha; }
}
}
function makeCarGroup(x, y, ang, paint, steer = 0, braking = false, turnSignal = 0, reverse = false) {
const c = Math.cos(ang), s = Math.sin(ang);
const at = (lx, ly) => [x + lx * c - ly * s, y + lx * s + ly * c];
const hl = CAR.length / 2, hw = CAR.width / 2, wb = CAR.wheelBase / 2;
const sp = [];
const add = (lx, ly, a, base, top, z0, z1, color) => { const [px, py] = at(lx, ly); sp.push({ x: px, y: py, ang: a, base, top, z0, z1, color }); };
const wheel = roundedLocal(7.8, 3.2, 2.5, 1);
const halfTrack = CAR.trackWidth / 2;
const steerLeft = ackermannAngle(steer, -halfTrack); const steerRight = ackermannAngle(steer, halfTrack);
add(wb, -halfTrack, ang + steerLeft, wheel, null, 0, 15, '#111827');
add(wb, halfTrack, ang + steerRight, wheel, null, 0, 15, '#111827');
add(-wb, -halfTrack, ang, wheel, null, 0, 15, '#111827');
add(-wb, halfTrack, ang, wheel, null, 0, 15, '#111827');
add(hl + 0.5, -hw + 5, ang, rectLocal(1.5, 3.5), null, 11, 15, '#fde68a');
add(hl + 0.5, hw - 5, ang, rectLocal(1.5, 3.5), null, 11, 15, '#fde68a');
const tail = braking ? '#ff2020' : '#681f25';
add(-hl - 0.5, -hw + 5, ang, rectLocal(2, 5), null, 10, 16, tail);
add(-hl - 0.5, hw - 5, ang, rectLocal(2, 5), null, 10, 16, tail);
if (reverse) {
 add(-hl - 0.65, -hw + 5, ang, rectLocal(1.7, 2.5), null, 10, 15, '#f8fafc');
 add(-hl - 0.65, hw - 5, ang, rectLocal(1.7, 2.5), null, 10, 15, '#f8fafc');
}
add(14, -hw - 1.5, ang, rectLocal(2.5, 1.8), null, 19, 23, paint);
add(14, hw + 1.5, ang, rectLocal(2.5, 1.8), null, 19, 23, paint);
add(0, 0, ang, roundedLocal(hl, hw, 9, 2), null, 4, 20, paint);
add(-6, 0, ang, roundedLocal(27, 18.5, 8, 2), roundedLocal(21, 15, 6, 2), 20, 35, '#14213a');
add(-6, 0, ang, roundedLocal(21, 15, 6, 2), null, 35, 36.5, paint);
for (let i = -2; i <= 2; i++) add(hl - 1, i * 2.5, ang, rectLocal(0.6, 0.8), null, 8, 12, '#1f2937');
add(-hl - 0.2, 0, ang, rectLocal(0.4, 6), null, 8, 12, '#f1f5f9');
if (turnSignal !== 0) {
const sgn = turnSignal; const blinkOn = Math.floor(performance.now() / 300) % 2 === 0;
if (blinkOn) {
add(hl + 0.5, sgn * (hw - 3), ang, rectLocal(1.5, 1.5), null, 14, 17, '#fb923c');
add(-hl - 0.5, sgn * (hw - 3), ang, rectLocal(1.5, 1.5), null, 14, 17, '#fb923c');
}
}
return { x, y, ang, specs: sp };
}
function splitBox(obs) {
const ang = obs.angle || 0;
const h = obs.type === 'curb' ? 5 : 30; const color = obs.type === 'curb' ? '#64748b' : '#475569';
const alongX = obs.w >= obs.h; const L = alongX ? obs.w : obs.h; const T = alongX ? obs.h : obs.w;
const n = Math.max(1, Math.ceil(L / 110)); const seg = L / n;
const out = [];
for (let i = 0; i < n; i++) {
const off = -L / 2 + (i + 0.5) * seg;
const lx = alongX ? off : 0, ly = alongX ? 0 : off;
const cx = obs.x + lx * Math.cos(ang) - ly * Math.sin(ang);
const cy = obs.y + lx * Math.sin(ang) + ly * Math.cos(ang);
const hx = alongX ? seg / 2 : T / 2; const hy = alongX ? T / 2 : seg / 2;
out.push({ x: cx, y: cy, specs: [{ x: cx, y: cy, ang, base: rectLocal(hx, hy), top: null, z0: 0, z1: h, color }] });
}
return out;
}
// Деревья и здания за пределами поля: декорации для 3D (детерминированы по номеру уровня)
function makeTree(x, y, rnd) {
const r = 13 + rnd() * 8, h = 34 + rnd() * 20;
const trunk = { x, y, ang: 0, base: rectLocal(3, 3), top: null, z0: 0, z1: h * 0.45, color: '#5b4632' };
const crown = { x, y, ang: 0, base: roundedLocal(r, r, r * 0.45, 3), top: null, z0: h * 0.45, z1: h, color: rnd() < 0.5 ? '#2f6b3a' : '#3a7a44' };
return { x, y, ang: 0, specs: [trunk, crown] };
}
function makeBuilding(x, y, rnd) {
const hx = 45 + rnd() * 40, hy = 35 + rnd() * 35, h = 90 + rnd() * 150;
const wall = ['#6b7280', '#8b8478', '#4b5563', '#7c6f64'][Math.floor(rnd() * 4)];
const body = { x, y, ang: 0, base: rectLocal(hx, hy), top: null, z0: 0, z1: h, color: wall };
const roof = { x, y, ang: 0, base: rectLocal(hx - 6, hy - 6), top: null, z0: h, z1: h + 6, color: '#374151' };
return { x, y, ang: 0, specs: [body, roof] };
}
function buildProps(seed) {
let s = 1234567 + seed * 9973;
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const out = [];
let tries = 0;
while (out.length < 34 && tries++ < 400) {
const x = -300 + rnd() * (WORLD_W + 600), y = -300 + rnd() * (WORLD_H + 600);
if (x > -60 && x < WORLD_W + 60 && y > -60 && y < WORLD_H + 60) continue;
out.push(rnd() < 0.7 ? makeTree(x, y, rnd) : makeBuilding(x, y, rnd));
}
return out;
}
function buildRuntime(lvl, idx = 0) {
const groups = [];
for (const obs of lvl.obstacles) {
if (obs.type === 'car') groups.push(makeCarGroup(obs.x, obs.y, obs.angle || 0, obs.color || '#475569', 0));
else groups.push(...splitBox(obs));
}
const rt = { groups, props: buildProps(idx), center: null, lane: null, edgeIn: null, edgeOut: null };
if (lvl.route) {
rt.center = roundedRoute(lvl.route.corners, lvl.route.r);
rt.lane = resampleClosed(offsetClosed(rt.center, LANE_OFFSET), 16);
rt.edgeIn = offsetClosed(rt.center, ROAD_HALF);
rt.edgeOut = offsetClosed(rt.center, -ROAD_HALF);
}
return rt;
}
const runtime = LEVELS.map(buildRuntime);


// FREE CITY v36: four courtyards, parking rows and wrap helpers.
const FREE_W=WORLD_W, FREE_H=WORLD_H;
// Геометрический норматив для новой улицы вокруг учебного квартала.
// На каждой стороне: тротуар 2 м + парковочный карман 2,5 м +
// две полосы движения по 3,25 м. Противоположная сторона зеркальная.
const FREE_CITY_ROAD={
 laneWidth:3.25*PPM,
 parkingWidth:2.5*PPM,
 sidewalkWidth:2*PPM,
 curbWidth:0.15*PPM,
 lanesPerDirection:2
};
FREE_CITY_ROAD.carriagewayWidth=FREE_CITY_ROAD.laneWidth*FREE_CITY_ROAD.lanesPerDirection*2;
FREE_CITY_ROAD.fullWidth=2*(FREE_CITY_ROAD.sidewalkWidth+FREE_CITY_ROAD.parkingWidth+
 FREE_CITY_ROAD.curbWidth+FREE_CITY_ROAD.laneWidth*FREE_CITY_ROAD.lanesPerDirection);
const FREE_PARK_LENGTH=5.5*PPM; // СН 3.01.03-2020, п. 11.7.13: до 5,5 м для легкового места
const FREE_PARK_WIDTH=FREE_CITY_ROAD.parkingWidth;
// Единый параметрический поперечник прямого участка улицы.
// Нормаль задаёт стороны относительно направления от a к b:
// в экранных координатах положительная сторона — правая по ходу движения.
// Скругление угла ломаной: касательные точки и дуга постоянного радиуса.
function makeFreeCityCorner(a,b,c,radius,samples=12){
 if(!(radius>0)||!Number.isFinite(radius))throw new Error('Радиус скругления должен быть положительным');
 if(!Number.isInteger(samples)||samples<2)throw new Error('Для дуги нужно минимум два отрезка');
 const len=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
 const ab=len(a,b),bc=len(b,c);
 if(ab<1e-6||bc<1e-6)throw new Error('Стороны угла должны иметь ненулевую длину');
 const u=[(a[0]-b[0])/ab,(a[1]-b[1])/ab];
 const v=[(c[0]-b[0])/bc,(c[1]-b[1])/bc];
 const dot=Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1]));
 const angle=Math.acos(dot),cross=u[0]*v[1]-u[1]*v[0];
 if(angle<1e-4||Math.PI-angle<1e-4)throw new Error('Прямой или развёрнутый угол не требует такого скругления');
 const tangent=radius/Math.tan(angle/2);
 if(tangent>=ab||tangent>=bc)throw new Error('Радиус скругления не помещается на прилегающих сегментах');
 const bisector=[u[0]+v[0],u[1]+v[1]],bl=Math.hypot(bisector[0],bisector[1]);
 const centerDistance=radius/Math.sin(angle/2);
 const center=[b[0]+bisector[0]/bl*centerDistance,b[1]+bisector[1]/bl*centerDistance];
 const start=[b[0]+u[0]*tangent,b[1]+u[1]*tangent];
 const end=[b[0]+v[0]*tangent,b[1]+v[1]*tangent];
 const startAngle=Math.atan2(start[1]-center[1],start[0]-center[0]);
 const sweep=-Math.sign(cross)*(Math.PI-angle);
 const arc=[];
 for(let i=0;i<=samples;i++){
  const theta=startAngle+sweep*i/samples;
  arc.push([center[0]+radius*Math.cos(theta),center[1]+radius*Math.sin(theta)]);
 }
 return {vertex:b.slice(),radius,angle,turn:sweep>0?'left':'right',tangentDistance:tangent,center,start,end,arc};
}
// Геометрическая модель четырёхстороннего узла. Парковка заканчивается
// до переходов; центральная проезжая часть и четыре закруглённых бордюра общие.
function makeFreeCityIntersection(center,armLength=600,curbRadius=120,samples=12){
 if(!Array.isArray(center)||center.length!==2||!center.every(Number.isFinite))throw new Error('Центр перекрёстка задан некорректно');
 if(!(armLength>FREE_CITY_ROAD.fullWidth)||!Number.isFinite(armLength))throw new Error('Длина подхода должна быть больше ширины улицы');
 const half=FREE_CITY_ROAD.carriagewayWidth/2;
 const maxProfileOffset=FREE_CITY_ROAD.parkingWidth+FREE_CITY_ROAD.curbWidth+FREE_CITY_ROAD.sidewalkWidth;
 if(!(curbRadius>maxProfileOffset)||curbRadius>=half)throw new Error('Радиус угла должен превышать суммарный отступ профиля и быть меньше половины проезжей части');
 const [x,y]=center;
 const approaches=[
  {id:'north',from:[x,y-armLength],to:[x,y]},
  {id:'east',from:[x+armLength,y],to:[x,y]},
  {id:'south',from:[x,y+armLength],to:[x,y]},
  {id:'west',from:[x-armLength,y],to:[x,y]}
 ];
 const roads=approaches.map(p=>({id:p.id,...makeFreeCityRoadSegment(p.from,p.to)}));
 const reach=curbRadius*2;
 const corners=[
  makeFreeCityCorner([x+half+reach,y-half],[x+half,y-half],[x+half,y-half-reach],curbRadius,samples),
  makeFreeCityCorner([x-half,y-half-reach],[x-half,y-half],[x-half-reach,y-half],curbRadius,samples),
  makeFreeCityCorner([x-half-reach,y+half],[x-half,y+half],[x-half,y+half+reach],curbRadius,samples),
  makeFreeCityCorner([x+half,y+half+reach],[x+half,y+half],[x+half+reach,y+half],curbRadius,samples)
 ];
 const crosswalkOffset=half+24;
 const crosswalkHalfWidth=24;
 const crosswalks=[
  {id:'north',a:[x-half,y-crosswalkOffset],b:[x+half,y-crosswalkOffset],depth:crosswalkHalfWidth*2},
  {id:'east',a:[x+crosswalkOffset,y-half],b:[x+crosswalkOffset,y+half],depth:crosswalkHalfWidth*2},
  {id:'south',a:[x-half,y+crosswalkOffset],b:[x+half,y+crosswalkOffset],depth:crosswalkHalfWidth*2},
  {id:'west',a:[x-crosswalkOffset,y-half],b:[x-crosswalkOffset,y+half],depth:crosswalkHalfWidth*2}
 ];
 const setbackDepth=crosswalkOffset+crosswalkHalfWidth;
 const roadHalfWidth=FREE_CITY_ROAD.fullWidth/2;
 const parkingSetbacks=[
  {id:'north',polygon:[[x-roadHalfWidth,y-setbackDepth],[x+roadHalfWidth,y-setbackDepth],[x+roadHalfWidth,y-half-12],[x-roadHalfWidth,y-half-12]]},
  {id:'east',polygon:[[x+half+12,y-roadHalfWidth],[x+setbackDepth,y-roadHalfWidth],[x+setbackDepth,y+roadHalfWidth],[x+half+12,y+roadHalfWidth]]},
  {id:'south',polygon:[[x-roadHalfWidth,y+half+12],[x+roadHalfWidth,y+half+12],[x+roadHalfWidth,y+setbackDepth],[x-roadHalfWidth,y+setbackDepth]]},
  {id:'west',polygon:[[x-setbackDepth,y-roadHalfWidth],[x-half-12,y-roadHalfWidth],[x-half-12,y+roadHalfWidth],[x-setbackDepth,y+roadHalfWidth]]}
 ];
 const carriagewayArms=[
  [[x-half,y-armLength],[x+half,y-armLength],[x+half,y+armLength],[x-half,y+armLength]],
  [[x-armLength,y-half],[x+armLength,y-half],[x+armLength,y+half],[x-armLength,y+half]]
 ];
 // Концентрические угловые кромки продолжают поперечный профиль улицы.
 // Каждая следующая кромка смещается по нормали к дуге; радиус уменьшается
 // на ширину парковки, бордюра и тротуара. Это сохраняет постоянную ширину
 // полосы на всём повороте и касание прямых участков.
 const profileOffsets=[
  {id:'carriageway',offset:0},
  {id:'parkingOuter',offset:FREE_CITY_ROAD.parkingWidth},
  {id:'curbOuter',offset:FREE_CITY_ROAD.parkingWidth+FREE_CITY_ROAD.curbWidth},
  {id:'sidewalkOuter',offset:FREE_CITY_ROAD.parkingWidth+FREE_CITY_ROAD.curbWidth+FREE_CITY_ROAD.sidewalkWidth}
 ];
 const cornerProfiles=corners.map((corner,index)=>{
  const layers=profileOffsets.map(profile=>{
   const radius=corner.radius-profile.offset;
   const scale=radius/corner.radius;
   const points=corner.arc.map(p=>[
    corner.center[0]+(p[0]-corner.center[0])*scale,
    corner.center[1]+(p[1]-corner.center[1])*scale
   ]);
   return {...profile,center:corner.center.slice(),start:points[0],end:points[points.length-1],points,radius};
  });
  return {id:['northEast','northWest','southWest','southEast'][index],layers};
 });
 return {center:[x,y],armLength,carriagewayHalfWidth:half,roads,corners,cornerProfiles,crosswalks,parkingSetbacks,carriagewayArms};

}
// Разметка подходов к перекрёстку. Каждая продольная линия заканчивается
// перед зеброй; стоп-линия строится поперёк только своего подхода.
function makeFreeCityIntersectionMarkings(intersection){
 if(!intersection||!Array.isArray(intersection.roads)||!Array.isArray(intersection.crosswalks))
  throw new Error('Геометрия перекрёстка для разметки неполная');
 const half=intersection.carriagewayHalfWidth;
 const crosswalkHalf=intersection.crosswalks[0]?.depth/2;
 if(!(half>0)||!(crosswalkHalf>0))throw new Error('Ширина проезжей части или зебры некорректна');
 const stopDistance=half+2*crosswalkHalf+12;
 if(!(stopDistance<intersection.armLength))throw new Error('Недостаточная длина подхода для стоп-линии');
 const markings=[];
 for(const road of intersection.roads){
  const dx=road.end[0]-road.start[0],dy=road.end[1]-road.start[1];
  const length=Math.hypot(dx,dy);
  if(Math.abs(length-intersection.armLength)>1e-6)throw new Error('Длина подхода не совпадает с геометрией узла');
  const ux=dx/length,uy=dy/length,nx=-uy,ny=ux;
  const t=(length-stopDistance)/length;
  road.laneBoundaries.forEach((boundary,index)=>{
   const a=boundary[0],b=boundary[1];
   const end=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
   markings.push({id:road.id+'-approach-lane-'+index,kind:'lane-boundary',approach:road.id,points:[a.slice(),end]});
  });
  const stopCenter=[road.end[0]-ux*stopDistance,road.end[1]-uy*stopDistance];
  markings.push({id:road.id+'-stop-line',kind:'stop-line',approach:road.id,
   points:[[stopCenter[0]-nx*half,stopCenter[1]-ny*half],[stopCenter[0]+nx*half,stopCenter[1]+ny*half]]});
 }
 return markings;
}
// Разметка параллельных мест внутри двух уличных парковочных полос.
function makeFreeCityStreetParking(road,slotsPerSide=4){
 if(!road||!Array.isArray(road.start)||!Array.isArray(road.end)||!Number.isInteger(slotsPerSide)||slotsPerSide<1)throw new Error('Параметры уличной парковки заданы некорректно');
 const dx=road.end[0]-road.start[0],dy=road.end[1]-road.start[1],length=Math.hypot(dx,dy);
 if(length<=FREE_PARK_LENGTH+FREE_CITY_ROAD.laneWidth*2)throw new Error('Участок слишком короткий для парковочных мест');
 const ux=dx/length,uy=dy/length,nx=-uy,ny=ux;
 const offset=FREE_CITY_ROAD.carriagewayWidth/2+FREE_CITY_ROAD.parkingWidth/2;
 const margin=FREE_PARK_LENGTH/2+FREE_CITY_ROAD.laneWidth;
 const bays=[];
 for(const side of [-1,1]){
  for(let i=0;i<slotsPerSide;i++){
   const t=margin+(length-2*margin)*(i+.5)/slotsPerSide;
   const center=[road.start[0]+ux*t+nx*side*offset,road.start[1]+uy*t+ny*side*offset];
   const bay=makeFreeCityParkingBay(center,'parallel',Math.atan2(dy,dx));
   const roadFacingEdge=side>0?[bay.slot[0],bay.slot[1]]:[bay.slot[3],bay.slot[2]];
   bays.push({id:road.id+'-'+(side>0?'right':'left')+'-'+(i+1),side,center,slot:bay.slot,entryEdge:roadFacingEdge,
    kind:'parallel',instruction:bay.instruction});
  }
 }
 return bays;
}
function makeFreeCityRoadSegment(a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
 if(length<1e-6)throw new Error('Длина уличного сегмента должна быть больше нуля');
 const nx=-dy/length,ny=dx/length;
 const halfCarriageway=FREE_CITY_ROAD.carriagewayWidth/2;
 const parking=FREE_CITY_ROAD.parkingWidth,curb=FREE_CITY_ROAD.curbWidth,sidewalk=FREE_CITY_ROAD.sidewalkWidth;
 const halfTotal=halfCarriageway+parking+curb+sidewalk;
 const point=(p,offset)=>[p[0]+nx*offset,p[1]+ny*offset];
 const line=offset=>[point(a,offset),point(b,offset)];
 const band=(from,to)=>[point(a,from),point(b,from),point(b,to),point(a,to)];
 const lanes=[];
 const laneCount=FREE_CITY_ROAD.lanesPerDirection*2;
 // В экранных координатах Y растёт вниз: нормаль (-dy, dx) направлена
 // на визуально правую сторону движения. Положительные offset — правая полоса.
 for(let i=0;i<laneCount;i++){
  const offset=-halfCarriageway+(i+.5)*FREE_CITY_ROAD.laneWidth;
  lanes.push({offset,direction:offset>0?'forward':'reverse',points:line(offset)});
 }
 const laneBoundaries=[];
 for(let i=0;i<=laneCount;i++)laneBoundaries.push(line(-halfCarriageway+i*FREE_CITY_ROAD.laneWidth));
 const result={
  start:a.slice(),end:b.slice(),length,normal:[nx,ny],
  carriageway:band(-halfCarriageway,halfCarriageway),
  parkingStrips:[band(-halfCarriageway-parking,-halfCarriageway),band(halfCarriageway,halfCarriageway+parking)],
  curbs:[band(-halfCarriageway-parking-curb,-halfCarriageway-parking),band(halfCarriageway+parking,halfCarriageway+parking+curb)],
  sidewalks:[band(-halfTotal,-halfTotal+sidewalk),band(halfTotal-sidewalk,halfTotal)],
  lanes,laneBoundaries,
  outerEdges:[line(-halfTotal),line(halfTotal)],
  // Контрольные поперечники нужны для точного стыка соседних сегментов.
  // Порядок точек сохраняется слева направо относительно направления a → b.
  sectionOffsets:[
   -halfTotal,
   -halfTotal+sidewalk,
   -halfCarriageway-parking-curb,
   -halfCarriageway-parking,
   ...laneBoundaries.map((_,i)=>-halfCarriageway+i*FREE_CITY_ROAD.laneWidth),
   halfCarriageway+parking,
   halfCarriageway+parking+curb,
   halfTotal
  ],
  startSection:[],
  endSection:[]
 };
 const sectionOffsets=[...new Set(result.sectionOffsets.map(offset=>Math.round(offset*1e9)/1e9))].sort((x,y)=>x-y);
 result.sectionOffsets=sectionOffsets;
 result.startSection=sectionOffsets.map(offset=>point(a,offset));
 result.endSection=sectionOffsets.map(offset=>point(b,offset));
 return result;
}
// Изолированная геометрия одного квартала: четыре перекрёстка и четыре
// соединяющих их прямых улицы. Пока не подключена к игровому рендеру.
// Геометрия отдельного учебного парковочного кармана и пространства для манёвра.
function makeFreeCityParkingBay(center,kind='parallel',angle=0){
 if(!Array.isArray(center)||center.length!==2||!center.every(Number.isFinite))throw new Error('Центр парковки задан некорректно');
 if(!Number.isFinite(angle))throw new Error('Угол парковки задан некорректно');
 const dims={
  parallel:{width:FREE_PARK_LENGTH,depth:FREE_PARK_WIDTH,instruction:'Параллельно бордюру: включи правый поворотник, остановись рядом с местом, сдай назад с поворотом к бордюру и выровняй автомобиль между линиями.'},
  perpendicular:{width:FREE_PARK_WIDTH,depth:FREE_PARK_LENGTH,instruction:'Перпендикулярно: проедь немного дальше места, включи правый поворотник, поверни в карман и выровняй автомобиль по боковым линиям.'},
  angled:{width:FREE_PARK_LENGTH,depth:FREE_PARK_WIDTH,instruction:'Под углом: снизь скорость, включи правый поворотник, плавно заедь передним ходом по диагонали и выровняй автомобиль внутри разметки.'}
 };
 const spec=dims[kind];
 if(!spec)throw new Error('Неизвестный тип парковки');
 const [cx,cy]=center,c=Math.cos(angle),s=Math.sin(angle);
 const transform=([x,y])=>[cx+x*c-y*s,cy+x*s+y*c];
 const w=spec.width/2,h=spec.depth/2,aisleHalf=FREE_PARK_LENGTH/2,aisleDepth=FREE_PARK_LENGTH;
 const slot=[transform([-w,-h]),transform([w,-h]),transform([w,h]),transform([-w,h])];
 const maneuverAisle=[
  transform([-aisleHalf,h]),transform([aisleHalf,h]),
  transform([aisleHalf,h+aisleDepth]),transform([-aisleHalf,h+aisleDepth])
 ];
 return {kind,center:center.slice(),angle,width:spec.width,depth:spec.depth,slot,
  entryEdge:[slot[3],slot[2]],maneuverAisle,
  instruction:spec.instruction,aisleWidth:FREE_PARK_LENGTH,aisleDepth};
}
// План внутренней территории: здания не перекрывают пешеходное кольцо и две оси проходов.
function makeFreeCityQuarterInterior(block){
 const inset=48,cx=block.center[0],cy=block.center[1];
 const bx=block.width*.22,by=block.height*.20;
 const buildings=[
  {id:'northWest',x:cx-bx,y:cy-by,w:360,h:220,kind:'residential'},
  {id:'northEast',x:cx+bx,y:cy-by,w:360,h:220,kind:'residential'},
  {id:'southWest',x:cx-bx,y:cy+by,w:360,h:220,kind:'residential'},
  {id:'southEast',x:cx+bx,y:cy+by,w:360,h:220,kind:'public'}
 ];
 const pedestrianLoop=[
  [block.left+inset,block.top+inset],[block.right-inset,block.top+inset],
  [block.right-inset,block.bottom-inset],[block.left+inset,block.bottom-inset]
 ];
 const pedestrianSpines=[
  [[cx,block.top+inset],[cx,block.bottom-inset]],
  [[block.left+inset,cy],[block.right-inset,cy]]
 ];
 const publicSpace={id:'centralSquare',x:cx,y:cy,w:260,h:210,kind:'square'};
 // Северо-западный двор: въезд с западной прямой улицы, не из зоны перекрёстка.
 // Карман развёрнут к боковому подъезду; въезд пересекает пешеходное кольцо
 // в одной явно обозначенной точке и входит в манёвровую площадку сбоку.
 const parkingCenter=[cx-713,cy-420];
 const bay=makeFreeCityParkingBay(parkingCenter,'perpendicular',0);
 const accessHalf=FREE_PARK_LENGTH/2;
 const driveY=parkingCenter[1]+FREE_PARK_LENGTH;
 const aisleWest=parkingCenter[0]-accessHalf;
 const accessPath=[
  [block.left,driveY-accessHalf],[aisleWest,driveY-accessHalf],
  [aisleWest,driveY+accessHalf],[block.left,driveY+accessHalf]
 ];
 const crossingX=block.left+inset;
 const pedestrianCrossing={id:'westDrivewayCrossing',center:[crossingX,driveY],
  width:FREE_PARK_LENGTH,depth:48,kind:'raised-crossing'};
 const streetEdge=block.left-(FREE_CITY_ROAD.parkingWidth+FREE_CITY_ROAD.curbWidth+FREE_CITY_ROAD.sidewalkWidth);
 const streetApron=[
  [streetEdge,driveY-accessHalf],[block.left,driveY-accessHalf],
  [block.left,driveY+accessHalf],[streetEdge,driveY+accessHalf]
 ];
 const parkingCourts=[{id:'northWestPerpendicular',kind:'perpendicular',bay,
  maneuverAisle:bay.maneuverAisle,accessPath,streetApron,pedestrianCrossing,
  instruction:bay.instruction}];
 return {buildings,pedestrianLoop,pedestrianSpines,publicSpace,inset,parkingCourts};
}
function makeFreeCityQuarterPrototype(origin=[0,0],width=2400,height=2200,armLength=600,cornerRadius=120){
 if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite))throw new Error('Начало квартала задано некорректно');
 if(!(width>2*armLength)||!(height>2*armLength))throw new Error('Размер квартала должен оставлять прямые участки между перекрёстками');
 const [x,y]=origin;
 const centers={northWest:[x,y],northEast:[x+width,y],southEast:[x+width,y+height],southWest:[x,y+height]};
 const nodes=Object.entries(centers).map(([id,center])=>({id,center,geometry:makeFreeCityIntersection(center,armLength,cornerRadius,16)}));
 const nodeById=Object.fromEntries(nodes.map(n=>[n.id,n]));
 const roads=[
  {id:'north',fromNode:'northWest',fromApproach:'east',toNode:'northEast',toApproach:'west',geometry:makeFreeCityRoadSegment([x+armLength,y],[x+width-armLength,y])},
  {id:'east',fromNode:'northEast',fromApproach:'south',toNode:'southEast',toApproach:'north',geometry:makeFreeCityRoadSegment([x+width,y+armLength],[x+width,y+height-armLength])},
  {id:'south',fromNode:'southWest',fromApproach:'east',toNode:'southEast',toApproach:'west',geometry:makeFreeCityRoadSegment([x+armLength,y+height],[x+width-armLength,y+height])},
  {id:'west',fromNode:'northWest',fromApproach:'south',toNode:'southWest',toApproach:'north',geometry:makeFreeCityRoadSegment([x,y+armLength],[x,y+height-armLength])}
 ];
 const halfTotal=FREE_CITY_ROAD.fullWidth/2;
 const block={left:x+halfTotal,top:y+halfTotal,right:x+width-halfTotal,bottom:y+height-halfTotal};
 block.width=block.right-block.left;block.height=block.bottom-block.top;
 block.center=[(block.left+block.right)/2,(block.top+block.bottom)/2];
 const joins=[];
 for(const road of roads){
  const from=nodeById[road.fromNode].geometry.roads.find(r=>r.id===road.fromApproach);
  const to=nodeById[road.toNode].geometry.roads.find(r=>r.id===road.toApproach);
  joins.push({road:road.id,node:road.fromNode,approach:road.fromApproach,segmentEnd:'start',segmentSection:road.geometry.startSection,nodeSection:from.startSection});
  joins.push({road:road.id,node:road.toNode,approach:road.toApproach,segmentEnd:'end',segmentSection:road.geometry.endSection,nodeSection:to.startSection});
 }
 for(const road of roads)road.parkingBays=makeFreeCityStreetParking(road.geometry,4);
 const interior=makeFreeCityQuarterInterior(block);
 // Освобождаем полосу у западного тротуара под въезд: обычное место,
 // пересекающее створ въезда, удаляется только с этой стороны улицы.
 const westRoad=roads.find(road=>road.id==='west');
 const drivewayY=interior.parkingCourts[0].streetApron[0][1]+FREE_PARK_LENGTH/2;
 const westStart=westRoad.geometry.start,westEnd=westRoad.geometry.end;
 const westUx=(westEnd[0]-westStart[0])/westRoad.geometry.length;
 const westUy=(westEnd[1]-westStart[1])/westRoad.geometry.length;
 const drivewayT=(drivewayY-westStart[1])*westUy;
 westRoad.parkingBays=westRoad.parkingBays.filter(bay=>{
  if(bay.side!==-1)return true;
  const bayT=(bay.center[0]-westStart[0])*westUx+(bay.center[1]-westStart[1])*westUy;
  return Math.abs(bayT-drivewayT)>=FREE_PARK_LENGTH;
 });
 return {origin:origin.slice(),width,height,armLength,cornerRadius,nodes,roads,block,joins,interior};
}
// Проверка каждого шва квартала по всем границам профиля: асфальт,
// парковочная полоса, бордюр и тротуар. Проверяем симметричное ближайшее
// соответствие точек, а не только совпадение отсортированного набора координат.
function makeFreeCityQuarterJoinAudit(quarter,tolerance=0.01){
 if(!quarter||!Array.isArray(quarter.roads)||!Array.isArray(quarter.nodes)||
  !Array.isArray(quarter.joins)||!(tolerance>=0)||!Number.isFinite(tolerance))
  throw new Error('Для аудита швов нужна полная модель квартала и допустимая погрешность');
 const joins=quarter.joins.map(join=>{
  const road=quarter.roads.find(r=>r.id===join.road);
  const node=quarter.nodes.find(n=>n.id===join.node);
  const approach=node&&node.geometry.roads.find(r=>r.id===join.approach);
  if(!road||!node||!approach)return {id:join.road+'/'+join.node,passed:false,error:'Не найден участок или подход'};
  const segment=join.segmentEnd==='start'?road.geometry.startSection:road.geometry.endSection;
  const junction=approach.startSection;
  const offsetsA=road.geometry.sectionOffsets||[],offsetsB=approach.sectionOffsets||[];
  if(segment.length!==junction.length||offsetsA.length!==offsetsB.length)
   return {id:join.road+'/'+join.node,passed:false,error:'Разное число границ поперечного профиля'};
  const nearest=(points,targets)=>points.map(p=>Math.min(...targets.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))));
  const distances=[...nearest(segment,junction),...nearest(junction,segment)];
  const maxError=Math.max(0,...distances);
  const offsetError=Math.max(0,...offsetsA.map((v,i)=>Math.abs(v-offsetsB[i])));
  const passed=maxError<=tolerance&&offsetError<=tolerance;
  return {id:join.road+'/'+join.node,road:join.road,node:join.node,approach:join.approach,
   segmentEnd:join.segmentEnd,profilePoints:segment.length,maxError,offsetError,passed,
   error:passed?null:'Граница профиля имеет разрыв или смещение'};
 });
 return {passed:joins.length===8&&joins.every(join=>join.passed),tolerance,
  expectedJoins:8,checkedJoins:joins.length,joins,
  errors:joins.filter(join=>!join.passed).map(join=>join.id+': '+join.error)};
}
function makeFreeCityCrosswalkPolygon(crosswalk){
 const dx=crosswalk.b[0]-crosswalk.a[0],dy=crosswalk.b[1]-crosswalk.a[1],length=Math.hypot(dx,dy);
 if(length<1e-6||!(crosswalk.depth>0))throw new Error('Геометрия пешеходного перехода некорректна');
 const nx=-dy/length,ny=dx/length,half=crosswalk.depth/2;
 return [
  [crosswalk.a[0]+nx*half,crosswalk.a[1]+ny*half],
  [crosswalk.b[0]+nx*half,crosswalk.b[1]+ny*half],
  [crosswalk.b[0]-nx*half,crosswalk.b[1]-ny*half],
  [crosswalk.a[0]-nx*half,crosswalk.a[1]-ny*half]
 ];
}
function makeFreeCityCenteredRect(center,width,depth,angle=0){
 const ux=Math.cos(angle),uy=Math.sin(angle),nx=-uy,ny=ux,hw=width/2,hd=depth/2;
 return [
  [center[0]-ux*hw-nx*hd,center[1]-uy*hw-ny*hd],
  [center[0]+ux*hw-nx*hd,center[1]+uy*hw-ny*hd],
  [center[0]+ux*hw+nx*hd,center[1]+uy*hw+ny*hd],
  [center[0]-ux*hw+nx*hd,center[1]-uy*hw+ny*hd]
 ];
}
// Единый runtime-контракт для будущих 2D/3D-рендерера, коллизий и hit-test.
// Функция не меняет действующий компактный свободный город.
function freeCityPointSegmentDistance(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],length2=dx*dx+dy*dy;
 const t=length2?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length2)):0;
 return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t);
}
function freeCitySegmentsIntersect(a,b,c,d){
 const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const abC=cross(a,b,c),abD=cross(a,b,d),cdA=cross(c,d,a),cdB=cross(c,d,b),eps=1e-8;
 if(Math.abs(abC)<eps&&freeCityPointSegmentDistance(c,a,b)<eps)return true;
 if(Math.abs(abD)<eps&&freeCityPointSegmentDistance(d,a,b)<eps)return true;
 if(Math.abs(cdA)<eps&&freeCityPointSegmentDistance(a,c,d)<eps)return true;
 if(Math.abs(cdB)<eps&&freeCityPointSegmentDistance(b,c,d)<eps)return true;
 return ((abC>eps&&abD< -eps)||(abC< -eps&&abD>eps))&&
  ((cdA>eps&&cdB< -eps)||(cdA< -eps&&cdB>eps));
}
function freeCitySegmentDistance(a,b,c,d){
 if(freeCitySegmentsIntersect(a,b,c,d))return 0;
 return Math.min(freeCityPointSegmentDistance(a,c,d),freeCityPointSegmentDistance(b,c,d),
  freeCityPointSegmentDistance(c,a,b),freeCityPointSegmentDistance(d,a,b));
}
function freeCityPointInPolygon(point,polygon){
 let inside=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[i],b=polygon[j];
  if(((a[1]>point[1])!==(b[1]>point[1]))&&
   point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
function freeCityPolylineIntersectsPolygon(points,polygon){
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1];
  if(freeCityPointInPolygon(a,polygon)||freeCityPointInPolygon(b,polygon))return true;
  for(let j=0;j<polygon.length;j++)
   if(freeCitySegmentsIntersect(a,b,polygon[j],polygon[(j+1)%polygon.length]))return true;
 }
 return false;
}
function freeCityPolylineDistance(a,b){
 let best=Infinity;
 for(let i=0;i<a.length-1;i++)for(let j=0;j<b.length-1;j++){
  best=Math.min(best,freeCitySegmentDistance(a[i],a[i+1],b[j],b[j+1]));
  if(best===0)return 0;
 }
 return best;
}
function freeCityPolylineDistanceToPolygon(points,polygon){
 if(freeCityPolylineIntersectsPolygon(points,polygon))return 0;
 let best=Infinity;
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1];
  for(let j=0;j<polygon.length;j++){
   const c=polygon[j],d=polygon[(j+1)%polygon.length];
   best=Math.min(best,freeCitySegmentDistance(a,b,c,d));
   if(best===0)return 0;
  }
 }
 return best;
}
// Огибающая автомобиля вдоль ломаной: прямоугольники сегментов и
// круглые стыки закрывают внешние клинья на коротких дуговых отрезках.
function makeFreeCityPolylineEnvelope(points,width){
 if(!Array.isArray(points)||points.length<2||!(width>0))throw new Error('Для огибающей нужны точки маршрута и положительная ширина');
 const radius=width/2,segments=[],joints=[];
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(length<1e-6)continue;
  const nx=-dy/length*radius,ny=dx/length*radius;
  segments.push({a,b,polygon:[[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],
   [b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]]});
 }
 for(const p of points){
  const circle=Array.from({length:12},(_,i)=>{
   const angle=Math.PI*2*i/12;
   return [p[0]+Math.cos(angle)*radius,p[1]+Math.sin(angle)*radius];
  });
  joints.push({center:p,radius,polygon:circle});
 }
 return {width,radius,segments,joints};
}
// Граф поворотов одного перекрёстка. Все координаты рассчитаны по правостороннему
// движению и центрам полос; траектории общие для будущего трафика и игрока.
function makeFreeCityIntersectionTrafficGraph(node){
 if(!node||!node.geometry||!Array.isArray(node.center))throw new Error('Для графа движения нужен корректный перекрёсток');
 const dirs={north:[0,1],east:[-1,0],south:[0,-1],west:[1,0]};
 const exitDirs={north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]};
 const directionName=v=>Object.keys(exitDirs).find(k=>Math.abs(exitDirs[k][0]-v[0])<1e-8&&Math.abs(exitDirs[k][1]-v[1])<1e-8);
 const center=node.center,armLength=node.geometry.armLength;
 const laneWidth=FREE_CITY_ROAD.laneWidth;
 const turnRadius=Math.max(FREE_PARK_WIDTH,laneWidth*1.7,MIN_TURN_R);
 const routes=[];
 for(const fromApproach of Object.keys(dirs)){
  const inDir=dirs[fromApproach],inRight=[-inDir[1],inDir[0]];
  for(let laneIndex=0;laneIndex<2;laneIndex++){
   const lane=laneIndex===0?'inner':'outer';
   const offset=laneWidth*(laneIndex+.5);
   const movements=laneIndex===0?['straight','left']:['straight','right'];
   for(const movement of movements){
    const outDir=movement==='straight'?inDir:
     movement==='right'?inRight:[-inRight[0],-inRight[1]];
    const outApproach=directionName(outDir);
    const outRight=[-outDir[1],outDir[0]];
    const outOffset=laneWidth*(movement==='left'?.5:movement==='right'?1.5:laneIndex+.5);
    const start=[center[0]-inDir[0]*armLength+inRight[0]*offset,
     center[1]-inDir[1]*armLength+inRight[1]*offset];
    const end=[center[0]+outDir[0]*armLength+outRight[0]*outOffset,
     center[1]+outDir[1]*armLength+outRight[1]*outOffset];
    let points=[start,end],arcPoints=[],turnCenter=null;
    if(movement!=='straight'){
     // Для правого поворота центр окружности лежит справа от обеих
     // касательных полос; для левого — слева от обеих полос.
     if(movement==='right'){
      turnCenter=[
       center[0]+inRight[0]*(offset+turnRadius)+outRight[0]*(outOffset+turnRadius),
       center[1]+inRight[1]*(offset+turnRadius)+outRight[1]*(outOffset+turnRadius)
      ];
     }else{
      // Левый поворот: центр находится слева от обеих касательных полос.
      turnCenter=[
       center[0]+inRight[0]*(offset-turnRadius)+outRight[0]*(outOffset-turnRadius),
       center[1]+inRight[1]*(offset-turnRadius)+outRight[1]*(outOffset-turnRadius)
      ];
     }
     const arcStart=movement==='right'?
      [turnCenter[0]-inRight[0]*turnRadius,turnCenter[1]-inRight[1]*turnRadius]:
      [turnCenter[0]+inRight[0]*turnRadius,turnCenter[1]+inRight[1]*turnRadius];
     const arcEnd=movement==='right'?
      [turnCenter[0]-outRight[0]*turnRadius,turnCenter[1]-outRight[1]*turnRadius]:
      [turnCenter[0]+outRight[0]*turnRadius,turnCenter[1]+outRight[1]*turnRadius];
     const startAngle=Math.atan2(arcStart[1]-turnCenter[1],arcStart[0]-turnCenter[0]);
     const sweep=movement==='right'?Math.PI/2:-Math.PI/2;
     arcPoints=Array.from({length:9},(_,i)=>{
      const angle=startAngle+sweep*i/8;
      return [turnCenter[0]+Math.cos(angle)*turnRadius,turnCenter[1]+Math.sin(angle)*turnRadius];
     });
     const arcLast=arcPoints[arcPoints.length-1];
     if(Math.hypot(arcLast[0]-arcEnd[0],arcLast[1]-arcEnd[1])>1e-5)
      throw new Error('Дуга поворота не совпадает с выходной полосой');
     points=[start,...arcPoints,end];
    }
    const vehicleEnvelope=makeFreeCityPolylineEnvelope(points,2.4*PPM);
    routes.push({id:node.id+'-'+fromApproach+'-'+lane+'-'+movement,nodeId:node.id,
     fromApproach,toApproach:outApproach,movement,lane,laneIndex,
     incomingOffset:offset,outgoingOffset:outOffset,laneWidth,turnRadius:movement==='straight'?0:turnRadius,
     turnCenter,arcPoints,points,width:laneWidth,vehicleEnvelope});
   }
  }
 }
 const conflictPairs=[];
 const crosswalkConflicts=[];
 const crosswalks=node.geometry.crosswalks.map(c=>({id:node.id+'-'+c.id,
  polygon:makeFreeCityCrosswalkPolygon(c)}));
 for(const route of routes)for(const crossing of crosswalks){
  const clearance=freeCityPolylineDistanceToPolygon(route.points,crossing.polygon);
  if(clearance<=route.vehicleEnvelope.radius)
   crosswalkConflicts.push({routeId:route.id,crossingId:crossing.id,clearance,
    reason:clearance<1e-6?'centerline-crossing':'vehicle-envelope'});
 }
 // Два кузова не должны сближаться менее чем на 2,4 м по центрам;
 // порог шире 3/4 полосы, чтобы учитывать габарит и небольшой боковой запас.
 const conflictDistance=Math.max(2.4*PPM,laneWidth*.75);
 for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++){
  const a=routes[i],b=routes[j];
  const distance=freeCityPolylineDistance(a.points,b.points);
  if(distance<conflictDistance){
   const pair=[a.id,b.id].sort();
   conflictPairs.push({id:pair.join('|'),routeA:pair[0],routeB:pair[1],distance,
    reason:distance<1e-6?'crossing':'clearance'});
  }
 }
 // Жадная раскраска графа конфликтов: в одной фазе не бывает двух
 // маршрутов, чьи траектории пересекаются или имеют малый интервал.
 const adjacent=new Map(routes.map(r=>[r.id,new Set()]));
 for(const pair of conflictPairs){adjacent.get(pair.routeA).add(pair.routeB);adjacent.get(pair.routeB).add(pair.routeA);}
 const ordered=routes.slice().sort((a,b)=>adjacent.get(b.id).size-adjacent.get(a.id).size||a.id.localeCompare(b.id));
 const phaseByRoute=new Map();
 for(const route of ordered){
  const used=new Set([...adjacent.get(route.id)].map(id=>phaseByRoute.get(id)).filter(v=>v!==undefined));
  let phase=0;while(used.has(phase))phase++;
  phaseByRoute.set(route.id,phase);
 }
 const phases=[];
 for(const route of routes){
  const phase=phaseByRoute.get(route.id);
  if(!phases[phase])phases[phase]=[];
  phases[phase].push(route.id);
 }
 const pedestrianPhase={crossingIds:crosswalks.map(c=>c.id),vehicleRouteIds:[]};
 return {nodeId:node.id,routes,conflictPairs,crosswalkConflicts,conflictDistance,phases,pedestrianPhase};
}
function makeFreeCitySignalController(graph,vehicleGreenSeconds=8,pedestrianGreenSeconds=6){
 if(!graph||!Array.isArray(graph.phases)||!graph.phases.length||
  !graph.pedestrianPhase||!Array.isArray(graph.pedestrianPhase.crossingIds))
  throw new Error('Для светофорного цикла нужен полный граф перекрёстка');
 if(!Number.isFinite(vehicleGreenSeconds)||vehicleGreenSeconds<=0||
  !Number.isFinite(pedestrianGreenSeconds)||pedestrianGreenSeconds<=0)
  throw new Error('Длительность фаз должна быть положительной');
 const phases=graph.phases.map(ids=>ids.slice());
 if(phases.some(ids=>!ids.length))throw new Error('Пустая автомобильная фаза недопустима');
 return {nodeId:graph.nodeId,phases,pedestrianPhase:{
  crossingIds:graph.pedestrianPhase.crossingIds.slice(),
  vehicleRouteIds:graph.pedestrianPhase.vehicleRouteIds.slice()
 },vehicleGreenSeconds,pedestrianGreenSeconds,
 cycleSeconds:phases.length*vehicleGreenSeconds+pedestrianGreenSeconds};
}
function getFreeCitySignalState(controller,elapsedSeconds){
 if(!controller||!Array.isArray(controller.phases)||!controller.phases.length||
  !Number.isFinite(elapsedSeconds)||elapsedSeconds<0)
  throw new Error('Некорректный контроллер или время светофора');
 const cycle=controller.cycleSeconds;
 if(!Number.isFinite(cycle)||cycle<=0)throw new Error('Некорректная длительность цикла');
 const time=elapsedSeconds%cycle;
 const vehicleCycle=controller.phases.length*controller.vehicleGreenSeconds;
 if(time<vehicleCycle){
  const phaseIndex=Math.min(controller.phases.length-1,Math.floor(time/controller.vehicleGreenSeconds));
  const phaseElapsed=time-phaseIndex*controller.vehicleGreenSeconds;
  return {nodeId:controller.nodeId,mode:'vehicle',phaseIndex,
   allowedRouteIds:controller.phases[phaseIndex].slice(),crossingIds:[],
   remainingSeconds:controller.vehicleGreenSeconds-phaseElapsed,cyclePosition:time};
 }
 const pedestrianElapsed=time-vehicleCycle;
 return {nodeId:controller.nodeId,mode:'pedestrian',phaseIndex:null,
  allowedRouteIds:[],crossingIds:controller.pedestrianPhase.crossingIds.slice(),
  remainingSeconds:controller.pedestrianGreenSeconds-pedestrianElapsed,cyclePosition:time};
}
function makeFreeCityLineSegmentPolygons(points,width,closed=false){
 if(!Array.isArray(points)||points.length<2||!(width>0))return [];
 const segments=points.length-(closed?0:1),polygons=[];
 for(let i=0;i<segments;i++){
  const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(length<1e-6)continue;
  const nx=-dy/length*width/2,ny=dx/length*width/2;
  polygons.push([[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],
   [b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]]);
 }
 return polygons;
}
function makeFreeCityCrossingStripePolygons(polygon){
 if(!Array.isArray(polygon)||polygon.length!==4)return [];
 const p=polygon,u=[p[1][0]-p[0][0],p[1][1]-p[0][1]],
  v=[p[3][0]-p[0][0],p[3][1]-p[0][1]];
 const width=Math.hypot(u[0],u[1]),depth=Math.hypot(v[0],v[1]);
 if(width<1||depth<1)return [];
 const ux=u[0]/width,uy=u[1]/width,vx=v[0]/depth,vy=v[1]/depth;
 const stripeWidth=Math.min(14,width/8),step=stripeWidth*2;
 const count=Math.floor((width-stripeWidth)/step)+1,out=[];
 for(let i=0;i<count;i++){
  const start=(width-(count-1)*step-stripeWidth)/2+i*step;
  const a=[p[0][0]+ux*start,p[0][1]+uy*start];
  const b=[a[0]+ux*stripeWidth,a[1]+uy*stripeWidth];
  const c=[b[0]+vx*depth,b[1]+vy*depth];
  const d=[a[0]+vx*depth,a[1]+vy*depth];
  out.push([a,b,c,d]);
 }
 return out;
}
// Изолированный 2D-preview квартала: не меняет активную карту и использует
// исключительно канонические полигоны runtime.
// Собирает preview соседних кварталов как единую уличную сеть.
// Совпадающие граничные улицы/узлы и их геометрия учитываются один раз.
function makeFreeCityQuarterPreviewWorld(quarters){
 if(!Array.isArray(quarters)||quarters.length<2)throw new Error('Для preview нужны минимум два соседних квартала');
 const worlds=quarters.map(makeFreeCityQuarterRuntime);
 const pointKey=p=>p.map(v=>Math.round(v*1e4)/1e4).join(',');
 const polygonKey=poly=>poly.map(pointKey).sort().join('|');
 const lineKey=points=>{
  const a=points.map(pointKey).join('|'),b=points.slice().reverse().map(pointKey).join('|');
  return a<b?a:b;
 };
 const unique=(items,keyOf,prefix)=>{
  const seen=new Set(),out=[];
  for(let wi=0;wi<items.length;wi++)for(const item of items[wi]){
   const key=keyOf(item);
   if(seen.has(key))continue;
   seen.add(key);out.push({...item,id:prefix+'-'+out.length+'-'+item.id});
  }
  return out;
 };
 const roads=unique(worlds.map(w=>w.roads),r=>lineKey([r.geometry.start,r.geometry.end]),'road');
 const nodes=unique(worlds.map(w=>w.nodes),n=>pointKey(n.center),'node');
 const surfaces=unique(worlds.map(w=>w.surfaces),s=>polygonKey(s.polygon),'surface');
 const markings=unique(worlds.map(w=>w.markings),m=>lineKey(m.points),'marking');
 const crossings=unique(worlds.map(w=>w.crossings),c=>polygonKey(c.polygon),'crossing');
 const parkingSlots=unique(worlds.map(w=>w.parkingSlots),p=>polygonKey(p.polygon),'slot');
 const buildings=worlds.flatMap((w,i)=>w.buildings.map(b=>({...b,id:'q'+i+'-'+b.id})));
 const pedestrianRoutes=unique(worlds.map(w=>w.pedestrianRoutes),r=>lineKey(r.points),'pedestrian');
 const trafficRoutes=unique(worlds.map(w=>w.trafficRoutes),r=>r.points.map(pointKey).join('|'),'traffic');
 const allPoints=[...surfaces.flatMap(s=>s.polygon),...buildings.flatMap(b=>b.polygon)];
 const bounds={left:Math.min(...allPoints.map(p=>p[0])),top:Math.min(...allPoints.map(p=>p[1])),
  right:Math.max(...allPoints.map(p=>p[0])),bottom:Math.max(...allPoints.map(p=>p[1]))};
 return {bounds,roads,nodes,surfaces,markings,crossings,parkingSlots,buildings,
  pedestrianRoutes,trafficRoutes,quarterCount:quarters.length,
  sharedRoadCount:worlds.reduce((n,w)=>n+w.roads.length,0)-roads.length,
  sharedNodeCount:worlds.reduce((n,w)=>n+w.nodes.length,0)-nodes.length,
  sourceQuarters:quarters};
}
function makeFreeCityQuarterPreviewTransform(world,width,height,padding=20){
 if(!world||!world.bounds||!(width>0)||!(height>0)||padding<0||padding*2>=Math.min(width,height))
  throw new Error('Для масштабирования preview нужны границы мира и размер viewport');
 const bounds=world.bounds,bw=bounds.right-bounds.left,bh=bounds.bottom-bounds.top;
 if(!(bw>0)||!(bh>0))throw new Error('Размеры квартала должны быть положительными');
 const scale=Math.min((width-padding*2)/bw,(height-padding*2)/bh);
 return {scale,x:(width-bw*scale)/2-bounds.left*scale,
  y:(height-bh*scale)/2-bounds.top*scale,width,height,padding};
}
function drawFreeCityQuarterPreview(ctx,world,transform={}){
 if(!ctx||!world||!Array.isArray(world.surfaces))throw new Error('Для preview нужны canvas-контекст и runtime квартала');
 const scale=Number.isFinite(transform.scale)&&transform.scale>0?transform.scale:1;
 const offsetX=Number.isFinite(transform.x)?transform.x:0;
 const offsetY=Number.isFinite(transform.y)?transform.y:0;
 const project=p=>[offsetX+p[0]*scale,offsetY+p[1]*scale];
 const colors={
  carriageway:'#55585b','intersection-carriageway':'#55585b',
  'parking-strip':'#686b6e',curb:'#c7c5bd',sidewalk:'#c9c4b8',
  'parking-corner':'#686b6e','curb-corner':'#c7c5bd','sidewalk-corner':'#c9c4b8',
  crossing:'#56595c','raised-crossing':'#b9b5aa',
  'courtyard-ground':'#829c75','public-space':'#b7aa91',
  'driveway-apron':'#777a7b',driveway:'#777a7b','maneuver-aisle':'#777a7b',
  'parking-slot':'#829c75'
 };
 const polygon=(points,fill,stroke='#454545',lineWidth=1)=>{
  if(!Array.isArray(points)||points.length<3)return;
  ctx.beginPath();
  const first=project(points[0]);ctx.moveTo(first[0],first[1]);
  for(let i=1;i<points.length;i++){const p=project(points[i]);ctx.lineTo(p[0],p[1]);}
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth*scale;ctx.stroke();}
 };
 const line=(points,color,width=1,closed=false)=>{
  if(!Array.isArray(points)||points.length<2)return;
  ctx.beginPath();const first=project(points[0]);ctx.moveTo(first[0],first[1]);
  for(let i=1;i<points.length;i++){const p=project(points[i]);ctx.lineTo(p[0],p[1]);}
  if(closed)ctx.closePath();
  ctx.strokeStyle=color;ctx.lineWidth=width*scale;ctx.stroke();
 };
 for(const surface of world.surfaces)polygon(surface.polygon,colors[surface.kind]||'#aaa');
 // Переходы рисуются как отдельная база с поперечными полосами, ориентированными
 // по ширине перехода; ориентация берётся из его четырёхугольника.
 for(const crossing of world.crossings){
  for(const stripe of makeFreeCityCrossingStripePolygons(crossing.polygon))
   polygon(stripe,'#f4f2e9',null);
 }
 for(const marking of world.markings)
  line(marking.points,marking.kind==='parking-outline'?'#f4f0dc':'#e8e4d8',
   marking.kind==='parking-outline'?2:1,marking.kind==='parking-outline');
 for(const route of world.pedestrianRoutes)line(route.points,'#e7d6a5',1.5,false);
 let trafficRouteCount=0;
 if(transform.showTraffic){
  for(const route of world.trafficRoutes||[]){
   const color=route.movement==='left'?'#f0a34a':route.movement==='right'?'#6dc8e8':'#f4f2e9';
   line(route.points,color,2,false);trafficRouteCount++;
  }
 }
 if(transform.showVehicleEnvelopes){
  for(const route of world.trafficRoutes||[]){
   for(const segment of route.vehicleEnvelope.segments)
    polygon(segment.polygon,'rgba(235,185,90,0.12)','#e7b65a',.6);
  }
 }
 for(const building of world.buildings){
  polygon(building.polygon,building.kind==='public'?'#a99d8d':'#b7aa98','#655f56',1.5);
 }
 for(const slot of world.parkingSlots)
  line(slot.polygon,slot.status==='free'?'#d8e6a8':slot.status==='player'?'#55d88a':'#e5c46b',2,true);
 return {surfaces:world.surfaces.length,markings:world.markings.length,
  crossings:world.crossings.length,buildings:world.buildings.length,
  parkingSlots:world.parkingSlots.length,pedestrianRoutes:world.pedestrianRoutes.length,
  trafficRoutes:trafficRouteCount};
}
// Преобразование тех же канонических полигонов в группы существующего 3D-рендерера.
function makeFreeCityQuarter3DGroups(world){
 if(!world||!Array.isArray(world.surfaces)||!Array.isArray(world.buildings))
  throw new Error('Для 3D-групп нужен полный runtime квартала');
 const surfaceColors={
  carriageway:'#55585b','intersection-carriageway':'#55585b',
  'parking-strip':'#686b6e',curb:'#8e9698',sidewalk:'#c9c4b8',
  'parking-corner':'#686b6e','curb-corner':'#8e9698','sidewalk-corner':'#c9c4b8',
  crossing:'#56595c','raised-crossing':'#b9b5aa',
  'courtyard-ground':'#829c75','public-space':'#b7aa91',
  'driveway-apron':'#777a7b',driveway:'#777a7b','maneuver-aisle':'#777a7b',
  'parking-slot':'#829c75'
 };
 const groups=[];
 for(const surface of world.surfaces){
  const points=surface.polygon;
  if(!Array.isArray(points)||points.length<3)throw new Error('Поверхность без полигона не может попасть в 3D');
  const x=points.reduce((n,p)=>n+p[0],0)/points.length;
  const y=points.reduce((n,p)=>n+p[1],0)/points.length;
  const height=surface.kind==='curb'||surface.kind==='curb-corner'?4:
   surface.kind==='raised-crossing'?3:0;
  groups.push({id:'surface-'+surface.id,x,y,ang:0,kind:surface.kind,
   specs:[{x,y,ang:0,base:points.map(p=>[p[0]-x,p[1]-y]),top:null,
    z0:0,z1:height,color:surfaceColors[surface.kind]||'#aaa',surfaceId:surface.id}]});
 }
 const addFlatPolygons=(id,kind,polygons,color,z0=1,z1=1.4)=>{
  if(!polygons.length)return;
  const all=polygons.flat(),x=all.reduce((n,p)=>n+p[0],0)/all.length,
   y=all.reduce((n,p)=>n+p[1],0)/all.length;
  const specs=polygons.map(points=>({x,y,ang:0,base:points.map(p=>[p[0]-x,p[1]-y]),
   top:null,z0,z1,color,kind}));
  groups.push({id,x,y,ang:0,kind,specs});
 };
 for(const marking of world.markings){
  const width=marking.kind==='parking-outline'?2:1.6;
  addFlatPolygons('marking-'+marking.id,'marking',
   makeFreeCityLineSegmentPolygons(marking.points,width,marking.kind==='parking-outline'),
   '#f1eee2',1,1.35);
 }
 for(const route of world.pedestrianRoutes){
  addFlatPolygons('pedestrian-route-'+route.id,'pedestrian-route',
   makeFreeCityLineSegmentPolygons(route.points,2.4,route.closed),
   '#e7d6a5',1.2,1.6);
 }
 let crossingStripeCount=0;
 for(const crossing of world.crossings){
  const stripes=makeFreeCityCrossingStripePolygons(crossing.polygon);
  if(stripes.length){
   const z0=crossing.kind==='raised-crossing'?3.2:1.5;
   addFlatPolygons('crossing-stripes-'+crossing.id,'crossing-stripes',stripes,'#f4f2e9',z0,z0+.3);
   crossingStripeCount+=stripes.length;
  }
 }
 for(const building of world.buildings){
  const height=building.kind==='public'?108:132;
  const body={x:building.x,y:building.y,ang:0,base:rectLocal(building.w/2,building.h/2),
   top:null,z0:0,z1:height,color:building.kind==='public'?'#a99d8d':'#b7aa98',buildingId:building.id};
  const roof={x:building.x,y:building.y,ang:0,base:rectLocal(building.w/2-8,building.h/2-8),
   top:null,z0:height,z1:height+6,color:'#655f56',roof:true,buildingId:building.id};
  groups.push({id:'building-'+building.id,x:building.x,y:building.y,ang:0,
   kind:'building',specs:[body,roof]});
 }
 return {groups,surfaceCount:world.surfaces.length,buildingCount:world.buildings.length,
  markingCount:world.markings.length,pedestrianRouteCount:world.pedestrianRoutes.length,
  crossingStripeCount,bounds:world.bounds,source:world};
}
function makeFreeCityQuarterRuntime(quarter){
 if(!quarter||!Array.isArray(quarter.roads)||!Array.isArray(quarter.nodes)||!quarter.interior)
  throw new Error('Модель квартала не полная');
 const surfaces=[],markings=[],crossings=[],noParkingZones=[],parkingSlots=[],drivablePolygons=[];
 const addSurface=(id,kind,polygon)=>surfaces.push({id,kind,polygon});
 for(const road of quarter.roads){
  const g=road.geometry;
  addSurface(road.id+'-carriageway','carriageway',g.carriageway);
  drivablePolygons.push(g.carriageway);
  g.parkingStrips.forEach((polygon,i)=>{
   addSurface(road.id+'-parking-strip-'+i,'parking-strip',polygon);
   drivablePolygons.push(polygon);
  });
  g.curbs.forEach((polygon,i)=>addSurface(road.id+'-curb-'+i,'curb',polygon));
  g.sidewalks.forEach((polygon,i)=>addSurface(road.id+'-sidewalk-'+i,'sidewalk',polygon));
  g.laneBoundaries.forEach((line,i)=>markings.push({id:road.id+'-lane-'+i,kind:'lane-boundary',points:line}));
  for(const bay of road.parkingBays){
   const angle=Math.atan2(g.end[1]-g.start[1],g.end[0]-g.start[0]);
   parkingSlots.push({id:bay.id,kind:bay.kind,center:bay.center.slice(),x:bay.center[0],y:bay.center[1],angle,
    width:FREE_PARK_LENGTH,depth:FREE_PARK_WIDTH,w:FREE_PARK_LENGTH,h:FREE_PARK_WIDTH,
    polygon:bay.slot,entryEdge:bay.entryEdge,instruction:bay.instruction,zone:road.id,
    status:'free',occupied:false,bot:null,playerInside:false,pendingBot:false,pendingBotAt:0,
    lastScore:null,ownerId:null,ownerName:null});
   markings.push({id:bay.id+'-outline',kind:'parking-outline',points:bay.slot});
  }
 }
 for(const node of quarter.nodes){
  const g=node.geometry;
  g.carriagewayArms.forEach((polygon,i)=>{addSurface(node.id+'-intersection-arm-'+i,'intersection-carriageway',polygon);drivablePolygons.push(polygon);});
  for(const profile of g.cornerProfiles){
   const [roadEdge,parkingEdge,curbEdge,sidewalkEdge]=profile.layers;
   addSurface(node.id+'-'+profile.id+'-parking-corner','parking-corner',
    [...roadEdge.points,...parkingEdge.points.slice().reverse()]);
   addSurface(node.id+'-'+profile.id+'-curb-corner','curb-corner',
    [...parkingEdge.points,...curbEdge.points.slice().reverse()]);
   addSurface(node.id+'-'+profile.id+'-sidewalk-corner','sidewalk-corner',
    [...curbEdge.points,...sidewalkEdge.points.slice().reverse()]);
  }
  g.crosswalks.forEach(c=>{
   const polygon=makeFreeCityCrosswalkPolygon(c);
   crossings.push({id:node.id+'-'+c.id,kind:'street-crossing',polygon,depth:c.depth});
   addSurface(node.id+'-'+c.id+'-crossing','crossing',polygon);
  });
  markings.push(...makeFreeCityIntersectionMarkings(g).map(marking=>({
   ...marking,id:node.id+'-'+marking.id
  })));
  noParkingZones.push(...g.parkingSetbacks.map(z=>({id:node.id+'-'+z.id,polygon:z.polygon})));
 }
 const interior=quarter.interior;
 const block=quarter.block;
 const trafficGraphs=quarter.nodes.map(makeFreeCityIntersectionTrafficGraph);
 const trafficRoutes=trafficGraphs.flatMap(g=>g.routes);
 const trafficConflicts=trafficGraphs.flatMap(g=>g.conflictPairs);
 const trafficCrosswalkConflicts=trafficGraphs.flatMap(g=>g.crosswalkConflicts);
 const trafficPhases=trafficGraphs.flatMap(g=>g.phases.map((routeIds,phaseIndex)=>({nodeId:g.nodeId,phaseIndex,routeIds})));
  const signalControllers=trafficGraphs.map(g=>makeFreeCitySignalController(g));
 const pedestrianPhases=trafficGraphs.map(g=>({nodeId:g.nodeId,...g.pedestrianPhase}));
 addSurface('courtyard-ground','courtyard-ground',[
  [block.left,block.top],[block.right,block.top],[block.right,block.bottom],[block.left,block.bottom]
 ]);
 const square=interior.publicSpace;
 addSurface('central-square','public-space',[
  [square.x-square.w/2,square.y-square.h/2],[square.x+square.w/2,square.y-square.h/2],
  [square.x+square.w/2,square.y+square.h/2],[square.x-square.w/2,square.y+square.h/2]
 ]);
 const buildings=interior.buildings.map(b=>({...b,polygon:[
  [b.x-b.w/2,b.y-b.h/2],[b.x+b.w/2,b.y-b.h/2],
  [b.x+b.w/2,b.y+b.h/2],[b.x-b.w/2,b.y+b.h/2]
 ]}));
 const pedestrianRoutes=[
  {id:'perimeter',closed:true,points:[...interior.pedestrianLoop,interior.pedestrianLoop[0]]},
  ...interior.pedestrianSpines.map((points,i)=>({id:'spine-'+i,closed:false,points}))
 ];
 const court=interior.parkingCourts[0];
 for(const [id,kind,polygon] of [
  ['court-street-apron','driveway-apron',court.streetApron],
  ['court-access-path','driveway',court.accessPath],
  ['court-maneuver-aisle','maneuver-aisle',court.maneuverAisle],
  ['court-parking-slot','parking-slot',court.bay.slot]
 ]){
  addSurface(id,kind,polygon);
 }
 drivablePolygons.push(court.streetApron,court.accessPath,court.maneuverAisle);
 const courtCrossingPolygon=makeFreeCityCenteredRect(court.pedestrianCrossing.center,
  court.pedestrianCrossing.width,court.pedestrianCrossing.depth,court.pedestrianCrossing.angle||Math.PI/2);
 crossings.push({id:court.pedestrianCrossing.id,kind:court.pedestrianCrossing.kind,
  polygon:courtCrossingPolygon,depth:court.pedestrianCrossing.depth});
 addSurface(court.pedestrianCrossing.id,'raised-crossing',courtCrossingPolygon);
 parkingSlots.push({id:court.id+'-slot',kind:court.kind,center:court.bay.center.slice(),
  x:court.bay.center[0],y:court.bay.center[1],angle:court.bay.angle,
  width:court.bay.width,depth:court.bay.depth,w:court.bay.width,h:court.bay.depth,
  polygon:court.bay.slot,entryEdge:court.bay.entryEdge,maneuverAisle:court.maneuverAisle,
  instruction:court.instruction,zone:'courtyard',status:'free',occupied:false,bot:null,
  playerInside:false,pendingBot:false,pendingBotAt:0,lastScore:null,ownerId:null,ownerName:null});
 markings.push({id:court.id+'-slot-outline',kind:'parking-outline',points:court.bay.slot});
 const obstacles=buildings.map(b=>({...b,type:'building'}));
 const boundsPoints=[...surfaces.flatMap(surface=>surface.polygon),...buildings.flatMap(building=>building.polygon)];
 const bounds={left:Math.min(...boundsPoints.map(p=>p[0])),top:Math.min(...boundsPoints.map(p=>p[1])),
  right:Math.max(...boundsPoints.map(p=>p[0])),bottom:Math.max(...boundsPoints.map(p=>p[1]))};
 return {bounds,blockBounds:{left:quarter.block.left,top:quarter.block.top,
  right:quarter.block.right,bottom:quarter.block.bottom},
  roads:quarter.roads,nodes:quarter.nodes,surfaces,markings,crossings,noParkingZones,parkingSlots,
  buildings,obstacles,pedestrianRoutes,drivablePolygons,trafficGraphs,trafficRoutes,trafficConflicts,trafficCrosswalkConflicts,trafficPhases,pedestrianPhases,signalControllers,publicSpace:interior.publicSpace,source:quarter};
}

// Действующий центральный перекрёсток компактного свободного города.
// Фазы разделяют пересекающиеся потоки по осям; между зелёными — жёлтый
// и короткий all-red, затем отдельная пешеходная фаза.
const ACTIVE_FREE_CITY_SIGNAL_PLAN=[
 {axis:'horizontal',green:8,yellow:2,allRed:1},
 {axis:'vertical',green:8,yellow:2,allRed:1}
];
const ACTIVE_FREE_CITY_PEDESTRIAN_SECONDS=10;
let freeCitySignalElapsed=0;
let freeCitySignalViolationLock=false;
function makeActiveFreeCitySignalController(){
 const cycleSeconds=ACTIVE_FREE_CITY_SIGNAL_PLAN.reduce((sum,p)=>sum+p.green+p.yellow+p.allRed,0)+ACTIVE_FREE_CITY_PEDESTRIAN_SECONDS;
 return {phases:ACTIVE_FREE_CITY_SIGNAL_PLAN.map(p=>({...p})),pedestrianSeconds:ACTIVE_FREE_CITY_PEDESTRIAN_SECONDS,cycleSeconds};
}
function getActiveFreeCitySignalState(controller,elapsedSeconds){
 if(!controller||!Array.isArray(controller.phases)||!controller.phases.length||
  !Number.isFinite(elapsedSeconds)||elapsedSeconds<0||!Number.isFinite(controller.cycleSeconds)||controller.cycleSeconds<=0)
  throw new Error('Некорректный контроллер действующего перекрёстка');
 let time=elapsedSeconds%controller.cycleSeconds;
 for(let i=0;i<controller.phases.length;i++){
  const p=controller.phases[i];
  if(time<p.green)return {mode:'green',axis:p.axis,phaseIndex:i,remainingSeconds:p.green-time};
  time-=p.green;
  if(time<p.yellow)return {mode:'yellow',axis:p.axis,phaseIndex:i,remainingSeconds:p.yellow-time};
  time-=p.yellow;
  if(time<p.allRed)return {mode:'all-red',axis:null,phaseIndex:i,remainingSeconds:p.allRed-time};
  time-=p.allRed;
 }
 return {mode:'pedestrian',axis:null,phaseIndex:null,remainingSeconds:controller.pedestrianSeconds-time};
}
function detectActiveFreeCityRedLightViolation(prev,next,signal){
 if(!prev||!next||!signal||!['red','green','all-red','pedestrian'].includes(signal.mode))return null;
 // Телепортация при зацикливании карты не является пересечением стоп-линии.
 if(Math.abs(next.x-prev.x)>100||Math.abs(next.y-prev.y)>100)return null;
 const cross=(a,b,line)=>((a<line&&b>=line)||(a>line&&b<=line));
 const interpolate=(a,b,line)=>a+(b-a)*((line-a)/(b-a));
 const candidates=[
  {id:'west-entry',axis:'horizontal',line:526,from:'x',span:'y',direction:1,min:326,max:434},
  {id:'east-entry',axis:'horizontal',line:754,from:'x',span:'y',direction:-1,min:326,max:434},
  {id:'north-entry',axis:'vertical',line:489,from:'y',span:'x',direction:-1,min:586,max:694},
  {id:'south-entry',axis:'vertical',line:271,from:'y',span:'x',direction:1,min:586,max:694}
 ];
 for(const c of candidates){
  const projection=c.from==='x'?Math.abs(Math.cos(Number.isFinite(prev.angle)?prev.angle:0)):Math.abs(Math.sin(Number.isFinite(prev.angle)?prev.angle:0));
  const leadOffset=(CAR.length/2)*projection*c.direction;
  const a=prev[c.from]+leadOffset,b=next[c.from]+leadOffset,delta=b-a;
  if(!cross(a,b,c.line)||Math.sign(delta)!==c.direction)continue;
  const fraction=(c.line-a)/(b-a);
  const lateral=prev[c.span]+(next[c.span]-prev[c.span])*fraction;
  if(lateral<c.min||lateral>c.max)continue;
  if(signal.mode==='green'&&signal.axis===c.axis)return null;
  return {lineId:c.id,axis:c.axis,direction:c.direction};
 }
 return null;
}
const activeFreeCitySignalController=makeActiveFreeCitySignalController();
function freeCitySignalHeadLayout(){
 // Каждая головка стоит у своего въезда; faceX/faceY направлены к водителю,
 // а arrowX/arrowY показывают направление разрешённого движения.
 return [
  {id:'west-entry',x:548,y:300,axis:'horizontal',faceX:-1,faceY:0,arrowX:1,arrowY:0,label:'→'},
  {id:'east-entry',x:732,y:460,axis:'horizontal',faceX:1,faceY:0,arrowX:-1,arrowY:0,label:'←'},
  {id:'north-entry',x:732,y:300,axis:'vertical',faceX:0,faceY:-1,arrowX:0,arrowY:1,label:'↓'},
  {id:'south-entry',x:548,y:460,axis:'vertical',faceX:0,faceY:1,arrowX:0,arrowY:-1,label:'↑'}
 ];
}
function freeCitySignalFacePolygon(head,z,halfWidth,halfHeight,offset=4.5){
 const lx=-head.faceY,ly=head.faceX,cx=head.x+head.faceX*offset,cy=head.y+head.faceY*offset;
 return [[cx-lx*halfWidth,cy-ly*halfWidth,z-halfHeight],
  [cx+lx*halfWidth,cy+ly*halfWidth,z-halfHeight],
  [cx+lx*halfWidth,cy+ly*halfWidth,z+halfHeight],
  [cx-lx*halfWidth,cy-ly*halfWidth,z+halfHeight]];
}
function drawFreeCitySignalFace3D(head,z,color){
 const pts=freeCitySignalFacePolygon(head,z,2.25,2.25);
 const cam=pts.map(toCam),scr=projectPoly(cam);if(!scr)return;
 const depth=cam.reduce((sum,p)=>sum+p[2],0)/cam.length;
 fillScreen(scr,fogFill(color,depth),null);
}
function drawFreeCitySignals(is3D){
 const line=is3D?gLine3D:gLine,poly=is3D?gPoly3DLevel:gPoly;
 const signal=getActiveFreeCitySignalState(activeFreeCitySignalController,freeCitySignalElapsed);
 const active=axis=>signal.mode==='pedestrian'?'red':signal.axis===axis?(signal.mode==='yellow'?'yellow':signal.mode==='green'?'green':'red'):'red';
 const colors={red:'#ef4444',yellow:'#facc15',green:'#22c55e'};
 const dim={red:'#652d34',yellow:'#665525',green:'#24553a'};
 const heads=freeCitySignalHeadLayout();
 const offset=worldDrawOffset||{x:0,y:0};
 for(const h of heads){
  const c=Math.cos(Math.atan2(h.faceX,-h.faceY)),s=Math.sin(Math.atan2(h.faceX,-h.faceY));
  const local=(lx,ly)=>[h.x+offset.x+lx*c-ly*s,h.y+offset.y+lx*s+ly*c];
  if(is3D){
   // Настоящая вертикальная стойка и объёмный корпус, а не плоский знак на асфальте.
   const x=h.x+offset.x,y=h.y+offset.y,angle=Math.atan2(h.faceX,-h.faceY);
   drawPrism3D({x,y,ang:angle,base:rectLocal(1.7,1.7),top:null,z0:0,z1:55,color:'#59636d'});
   drawPrism3D({x,y,ang:angle,base:rectLocal(7.5,4.2),top:null,z0:48,z1:83,color:'#202a35'});
   const panel=freeCitySignalFacePolygon({...h,x:x,y:y},65.5,5.9,17.5,4.35);
   const panelCam=panel.map(toCam),panelScreen=projectPoly(panelCam);
   if(panelScreen){const depth=panelCam.reduce((sum,p)=>sum+p[2],0)/panelCam.length;fillScreen(panelScreen,fogFill('#111923',depth),null);}
   drawFreeCitySignalFace3D({...h,x,y},76,active(h.axis)==='red'?colors.red:dim.red);
   drawFreeCitySignalFace3D({...h,x,y},66,active(h.axis)==='yellow'?colors.yellow:dim.yellow);
   drawFreeCitySignalFace3D({...h,x,y},56,active(h.axis)==='green'?colors.green:dim.green);
   // Светлый козырёк и задний контур подчёркивают направление лицевой стороны.
   const hood=freeCitySignalFacePolygon({...h,x,y},82,7.3,1.4,4.6);
   const hoodCam=hood.map(toCam),hoodScreen=projectPoly(hoodCam);
   if(hoodScreen){const depth=hoodCam.reduce((sum,p)=>sum+p[2],0)/hoodCam.length;fillScreen(hoodScreen,fogFill('#64748b',depth),null);}
  }else{
   const groundX=h.x+offset.x,groundY=h.y+offset.y;
   // Тень, основание и корпус показаны сверху; три огня стоят поперёк потока.
   poly([[groundX-5,groundY-5],[groundX+5,groundY-5],[groundX+5,groundY+5],[groundX-5,groundY+5]],'rgba(0,0,0,.28)');
   const body=[local(-10,-5),local(10,-5),local(10,5),local(-10,5)];
   poly(body,'#202a35');
   const sideX=-h.faceY,sideY=h.faceX;
   const lampPositions=[-6,0,6];
   const names=['red','yellow','green'];
   for(let i=0;i<3;i++){
    const lx=lampPositions[i],x=groundX+sideX*lx,y=groundY+sideY*lx;
    const cc=names[i],shade=active(h.axis)===cc?colors[cc]:dim[cc];
    const circle=Array.from({length:12},(_,k)=>[x+Math.cos(k*Math.PI/6)*2.8,y+Math.sin(k*Math.PI/6)*2.8]);
    poly(circle,shade);
   }
   const tip=[groundX+h.arrowX*15,groundY+h.arrowY*15];
   const back=[groundX-h.arrowX*5,groundY-h.arrowY*5],side=[-h.arrowY*5,h.arrowX*5];
   poly([tip,[back[0]+side[0],back[1]+side[1]],[back[0]-side[0],back[1]-side[1]]],'#f8fafc');
  }
 }
 // Стоп-линии привязаны к тем же координатам, что и сигнальные головы.
 const stop=nightMode?'#f7f1d0':'#fffdf2';
 line([[526,326],[526,434]],4,stop);
 line([[754,326],[754,434]],4,stop);
 line([[586,271],[694,271]],4,stop);
 line([[586,489],[694,489]],4,stop);
}

const freeCity={obstacles:[],parkingSlots:[],built:false};
let freeTrafficQueue=[];
let freeParkingResultShown=false;
let freeCityRunId=0;
function buildFreeCity(){
 if(freeCity.built)return;
 const add=(x,y,w,h,type,extra={})=>freeCity.obstacles.push({x,y,w,h,type,...extra});
 // Кварталы отделены от проезжей части широкими тротуарами.
 const blocks=[{x:88,y:88},{x:694,y:88},{x:88,y:434},{x:694,y:434}];
 const layouts=[
  [{x:115,y:97,w:166,h:82,hz:88},{x:330,y:97,w:142,h:76,hz:82}],
  [{x:104,y:97,w:125,h:95,hz:96},{x:300,y:97,w:190,h:70,hz:76}],
  [{x:95,y:52,w:190,h:68,hz:72},{x:345,y:52,w:132,h:80,hz:82}],
  [{x:136,y:36,w:125,h:70,hz:74},{x:270,y:50,w:115,h:62,hz:66},{x:420,y:32,w:72,h:82,hz:84}]
 ];
 const walls=['#b8aa94','#9eabb5','#c1b6a4','#a7a29a'];
 blocks.forEach((b,k)=>{
  for(const spec of layouts[k]){
   const x=b.x+spec.x,y=b.y+spec.y;
   if(x-spec.w/2<96||x+spec.w/2>1184||y-spec.h/2<96||y+spec.h/2>624||
      (x+spec.w/2>584&&x-spec.w/2<696)||(y+spec.h/2>324&&y-spec.h/2<436))continue;
   add(x,y,spec.w,spec.h,'building',{color:walls[k],height:spec.hz,style:k});
  }
  // Одно отдельное параллельное машино-место на квартал: 5,5 × 2,5 м.
  // Текущая компактная сетка улиц не позволяет честно выдержать 15 м до
  // всех переходов; это ограничение вынесено в отдельную задачу перестройки карты.
  const dx=k%2===0?116:382;
  const x=b.x+dx,y=b.y+(k<2?187:130),halfL=FREE_PARK_LENGTH/2,halfW=FREE_PARK_WIDTH/2;
  if(x-halfL<96||x+halfL>1184||y-halfW<96||y+halfW>624||
     (x+halfL>584&&x-halfL<696)||(y+halfW>324&&y-halfW<436))return;
  freeCity.parkingSlots.push({x,y,w:FREE_PARK_LENGTH,h:FREE_PARK_WIDTH,angle:0,kind:'parallel',instruction:'Параллельно бордюру: включи правый поворотник, остановись рядом с местом, сдавай назад с поворотом к бордюру и выровняй автомобиль между линиями.',bot:null,playerInside:false,pendingBot:false,pendingBotAt:0,zone:k,status:'free',lastScore:null,ownerId:null,ownerName:null});
  // Первый квартал — учебный образец с тремя разными сценариями парковки.
  if(k===0){
   freeCity.parkingSlots.push(
    {x:350,y:275,w:FREE_PARK_LENGTH,h:FREE_PARK_WIDTH,angle:0,kind:'parallel',instruction:'Параллельно бордюру: включи правый поворотник, остановись рядом с местом, сдай назад с поворотом руля к бордюру, затем выровняй колёса.' ,bot:null,playerInside:false,pendingBot:false,status:'free',zone:k},
    {x:500,y:290,w:FREE_PARK_LENGTH,h:FREE_PARK_WIDTH,angle:Math.PI/2,kind:'perpendicular',instruction:'Перпендикулярно: проедь немного дальше места, включи правый поворотник, поверни в карман и выровняй автомобиль по боковым линиям.',bot:null,playerInside:false,pendingBot:false,status:'free',zone:k}
   );
  }
  // v52: по одному дереву в безопасных внутренних карманах четырёх дворов.
  // Координаты выбраны в промежутках между зданиями, вне тротуаров и парковочных рядов.
  const trees=[
   [[228,52]],
   [[162,52]],
   [[232,46]],
   [[356,46]]
  ][k];
  for(const [tx,ty] of trees){
   const x=b.x+tx,y=b.y+ty;
   if(x-18<96||x+18>1184||y-18<96||y+18>624||
      (x+18>584&&x-18<696)||(y+18>324&&y-18<436))continue;
   add(x,y,22,22,'tree',{variant:[0.18,0.42,0.68,0.9][k]});
  }
 });
 // Скамейки в тихих карманах дворов: вне проезжей части и парковочных прямоугольников.
 const benches=[
  {x:535,y:135,w:30,h:12},
  {x:1140,y:180,w:30,h:12},
  {x:550,y:500,w:30,h:12},
  {x:850,y:520,w:30,h:12}
 ];
 benches.forEach(o=>add(o.x,o.y,o.w,o.h,'bench'));
 freeCity.built=true;
}
function freeWrap(v,n){return ((v%n)+n)%n;}
function freeDelta(v,n){return ((v+n/2)%n+n)%n-n/2;}
function nearestFreeCopy(v,camV,n){return v+Math.round((camV-v)/n)*n;}
function freeBuildingCutawayAlpha(x,y){
 return Math.hypot(freeDelta(state.x-x,FREE_W),freeDelta(state.y-y,FREE_H))<190?0.18:1;
}
function freeObstacleCopies(x,y){
 return freeCity.obstacles.map(o=>({...o,x:nearestFreeCopy(o.x,x,FREE_W),y:nearestFreeCopy(o.y,y,FREE_H)}));
}
function freeTileOffsets(){
 const ix=Math.floor(cam.x/FREE_W),iy=Math.floor(cam.y/FREE_H),out=[];
 for(let tx=ix-2;tx<=ix+2;tx++)for(let ty=iy-2;ty<=iy+2;ty++)out.push({x:tx*FREE_W,y:ty*FREE_H});
 return out;
}
// Для 2D не рисуем копии города, которые целиком находятся за пределами кадра.
function visibleFreeTileOffsets2D(){
 const halfW=viewW/(2*Math.max(cam.scale,.05)),halfH=viewH/(2*Math.max(cam.scale,.05));
 const margin=120;
 const minX=Math.floor((cam.x-halfW-margin)/FREE_W),maxX=Math.floor((cam.x+halfW+margin)/FREE_W);
 const minY=Math.floor((cam.y-halfH-margin)/FREE_H),maxY=Math.floor((cam.y+halfH+margin)/FREE_H);
 const out=[];
 for(let tx=minX;tx<=maxX;tx++)for(let ty=minY;ty<=maxY;ty++)out.push({x:tx*FREE_W,y:ty*FREE_H});
 return out;
}
function is3DInView(x,y,z=40,margin=180){
 const p=toCam([x,y,z]),depth=p[2];
 if(depth < -100 || depth > FOG.far)return false;
 const halfWidth=Math.max(180,depth*viewW/(2*c3.focal)*1.4+margin);
 return Math.abs(p[0])<=halfWidth;
}
function drawFreeCityStatic(){
 const blocks=[{x:88,y:88},{x:694,y:88},{x:88,y:434},{x:694,y:434}];
 const night=nightMode;
 const grass=night?'#263f31':'#638653';
 const paving=night?'#3b4650':'#b8bec0';
 const pavingAlt=night?'#46515b':'#cbd0cf';
 const curb=night?'#9aa5ae':'#737f84';
 const roadGap=night?'#202a35':'#414b53';
 blocks.forEach((b,k)=>{
  const left=b.x+18,right=b.x+480,top=b.y+12,bottom=k<2?b.y+226:b.y+186;
  // Дворовой газон и широкие тротуары по всему периметру квартала.
  gPoly([[left,top],[right,top],[right,bottom],[left,bottom]],grass);
  gPoly([[left,top],[right,top],[right,top+18],[left,top+18]],paving);
  gPoly([[left,bottom-18],[right,bottom-18],[right,bottom],[left,bottom]],paving);
  gPoly([[left,top+18],[left+18,top+18],[left+18,bottom-18],[left,bottom-18]],paving);
  gPoly([[right-18,top+18],[right,top+18],[right,bottom-18],[right-18,bottom-18]],paving);
  // Швы плитки и бордюрные кромки подчёркивают ширину пешеходной зоны.
  for(let x=left+12;x<right;x+=18){
   gLine([[x,top+2],[x,top+16]],.8,pavingAlt);
   gLine([[x,bottom-16],[x,bottom-2]],.8,pavingAlt);
  }
  for(let y=top+30;y<bottom-18;y+=18){
   gLine([[left+2,y],[left+16,y]],.8,pavingAlt);
   gLine([[right-16,y],[right-2,y]],.8,pavingAlt);
  }
  gLine([[left,top],[right,top],[right,bottom],[left,bottom],[left,top]],3,curb);
  gLine([[left+18,top+18],[right-18,top+18],[right-18,bottom-18],[left+18,bottom-18],[left+18,top+18]],1.4,roadGap);
  // Внутренние дорожки и небольшие площадки различаются между дворами.
  if(k===0){
   gPoly([[left+22,top+82],[right-22,top+104],[right-22,top+126],[left+22,top+104]],night?'#4b5960':'#89999a');
   gPoly([[left+180,top+20],[left+204,top+20],[left+204,bottom-22],[left+180,bottom-22]],night?'#4b5960':'#89999a');
   gPoly([[left+28,bottom-82],[left+126,bottom-82],[left+126,bottom-28],[left+28,bottom-28]],night?'#31583a':'#789b60');
  }else if(k===1){
   gPoly([[left+22,top+104],[right-22,top+126],[right-22,top+148],[left+22,top+126]],night?'#4b5960':'#89999a');
   gPoly([[left+190,top+20],[left+214,top+20],[left+214,bottom-22],[left+190,bottom-22]],night?'#4b5960':'#89999a');
   gPoly([[right-140,bottom-82],[right-28,bottom-82],[right-28,bottom-28],[right-140,bottom-28]],night?'#31583a':'#789b60');
  }else if(k===2){
   gPoly([[left+22,top+94],[right-22,top+116],[right-22,top+138],[left+22,top+116]],night?'#4b5960':'#89999a');
   gPoly([[left+260,top+20],[left+284,top+20],[left+284,bottom-22],[left+260,bottom-22]],night?'#4b5960':'#89999a');
   gPoly([[left+28,bottom-78],[left+156,bottom-78],[left+156,bottom-28],[left+28,bottom-28]],night?'#31583a':'#789b60');
  }else{
   gPoly([[left+22,top+76],[right-22,top+98],[right-22,top+120],[left+22,top+98]],night?'#4b5960':'#89999a');
   gPoly([[left+218,top+116],[left+242,top+116],[left+242,bottom-22],[left+218,bottom-22]],night?'#4b5960':'#89999a');
   gPoly([[right-150,bottom-78],[right-28,bottom-78],[right-28,bottom-28],[right-150,bottom-28]],night?'#31583a':'#789b60');
  }
  // Небольшие декоративные клумбы во дворах.
  const beds=k===0?[[left+70,top+48,24,12],[right-80,bottom-52,28,12]]:
   k===1?[[left+72,bottom-52,28,12],[right-82,top+52,24,12]]:
   k===2?[[left+78,top+48,28,12],[right-82,bottom-52,26,12]]:
   [[left+82,bottom-52,28,12],[right-78,top+48,26,12]];
  for(const [x,y,w,h] of beds){
   gPoly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],night?'#31583a':'#789b60');
   gPoly([[x+4,y+3],[x+w-4,y+3],[x+w-4,y+h-3],[x+4,y+h-3]],night?'#497b4a':'#94b76b');
  }
 });
 if(activeGPoly===gPoly2D)drawFreeCityProps2D();
 drawFreeCityMarkings(activeGPoly!==gPoly2D);
}
function drawFreeCityProps2D(){
 const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
 const circle=(x,y,r,n=12)=>Array.from({length:n},(_,i)=>[x+Math.cos(i*Math.PI*2/n)*r,y+Math.sin(i*Math.PI*2/n)*r]);
 const night=nightMode;
 for(const o of freeCity.obstacles){
  if(o.type==='building'){
   const x=o.x,y=o.y,w=o.w,h=o.h;
   // В 2D крыша — верхняя проекция здания. При приближении игрока
   // делаем её полупрозрачной, как крышу в 3D cutaway-режиме.
   const cutawayAlpha=freeBuildingCutawayAlpha(x,y);
   ctx.save();if(cutawayAlpha<1)ctx.globalAlpha*=cutawayAlpha;
   gPoly(rect(x+5,y+7,w+8,h+8),'rgba(0,0,0,.24)');
   gPoly(rect(x,y,w,h),night?'#6c747c':o.color||'#a7a29a');
   gPoly(rect(x,y,w-12,h-12),night?'#424b55':'#69757c');
   gLine([ [x-w/2+6,y-h/2+6],[x+w/2-6,y-h/2+6],[x+w/2-6,y+h/2-6],[x-w/2+6,y+h/2-6],[x-w/2+6,y-h/2+6] ],2,night?'#aab4bd':'#d5d8d5');
   gLine([[x-w/2+12,y],[x+w/2-12,y]],2,night?'#9aa7b0':'#aeb9bd');
   const count=Math.max(1,Math.floor(w/62));
   for(let i=0;i<count;i++){
    const wx=x-w/2+22+i*((w-44)/Math.max(1,count-1));
    gPoly(rect(wx,y-h/2+15,12,8),night?'#6d94a6':'#a8cbd8');
    gPoly(rect(wx,y+h/2-15,12,8),night?'#6d94a6':'#a8cbd8');
   }
   gPoly(rect(x,y+h/2-7,10,5),night?'#8a6b4c':'#594638');
   ctx.restore();
  }else if(o.type==='tree'){
   gPoly(circle(o.x+3,o.y+5,18),'rgba(0,0,0,.22)');
   gPoly(circle(o.x,o.y,16),night?'#285637':'#356f3d');
   gPoly(circle(o.x-4,o.y-4,10),night?'#477b4c':'#6d9a58');
   gPoly(rect(o.x,o.y,5,5),'#70523a');
  }else if(o.type==='bench'){
   const w=o.w||30,h=o.h||12,x=o.x,y=o.y;
   gPoly(rect(x+2,y+3,w+4,h+4),'rgba(0,0,0,.22)');
   gPoly(rect(x,y,w,h),night?'#68482f':'#85552f');
   gPoly(rect(x,y,w-4,h-4),night?'#9a7049':'#bd8952');
   gLine([[x-w/2+5,y-2],[x+w/2-5,y-2]],1.5,'#5c3b25');
   gLine([[x-w/2+5,y+2],[x+w/2-5,y+2]],1.5,'#5c3b25');
  }
 }
}
function makeFreeCityRuntime(lvl){
  const groups=[];
  for(const o of lvl.obstacles){
   if(o.type==='car')groups.push(makeCarGroup(o.x,o.y,o.angle||0,o.color||'#64748b'));
   else if(o.type==='tree')groups.push(makeTree(o.x,o.y,()=>Number.isFinite(o.variant)?o.variant:.5));
   else if(o.type==='building'){
    const h=o.height||80,wall=o.color||'#a7a29a',hx=o.w/2,hy=o.h/2;
    const specs=[
     {x:o.x,y:o.y,ang:0,base:rectLocal(hx,hy),top:null,z0:0,z1:h,color:wall},
     {x:o.x,y:o.y,ang:0,base:rectLocal(hx+2,hy+2),top:null,z0:0,z1:5,color:'#77736b'},
     {x:o.x,y:o.y,ang:0,base:rectLocal(hx-5,hy-5),top:null,z0:h,z1:h+7,color:'#454d56'}
    ];
    const count=Math.max(2,Math.floor(o.w/42));
    for(let row=0;row<2;row++)for(let n=0;n<count;n++){
     const wx=o.x-hx+22+n*((o.w-44)/Math.max(1,count-1));
     specs.push({x:wx,y:o.y+hy+1.8,ang:0,base:rectLocal(7,1.8),top:null,z0:22+row*25,z1:38+row*25,color:row?'#6d9db4':'#8fc2d6'});
     specs.push({x:wx,y:o.y-hy-1.8,ang:0,base:rectLocal(7,1.8),top:null,z0:22+row*25,z1:38+row*25,color:row?'#6d9db4':'#8fc2d6'});
    }
    specs.push({x:o.x-hx+18,y:o.y+hy+2.2,ang:0,base:rectLocal(7,2.2),top:null,z0:0,z1:22,color:'#594638'});
    specs.push({x:o.x,y:o.y,ang:0,base:rectLocal(hx-11,hy-11),top:null,z0:h+7,z1:h+9,color:'#777f83',roof:true});
    groups.push({x:o.x,y:o.y,ang:0,specs});
   }else if(o.type==='bench'){
    const w=o.w||30,h=o.h||12;
    const specs=[
     {x:o.x,y:o.y,ang:0,base:rectLocal(w/2-1,h/2-1),top:null,z0:8,z1:11,color:'#bd8952'},
     {x:o.x,y:o.y+h/2-1.5,ang:0,base:rectLocal(w/2,1.5),top:null,z0:11,z1:27,color:'#85552f'},
     {x:o.x-w/2+3,y:o.y-h/2+2,ang:0,base:rectLocal(2,2),top:null,z0:0,z1:8,color:'#3f4146'},
     {x:o.x+w/2-3,y:o.y-h/2+2,ang:0,base:rectLocal(2,2),top:null,z0:0,z1:8,color:'#3f4146'},
     {x:o.x-w/2+3,y:o.y+h/2-2,ang:0,base:rectLocal(2,2),top:null,z0:0,z1:8,color:'#3f4146'},
     {x:o.x+w/2-3,y:o.y+h/2-2,ang:0,base:rectLocal(2,2),top:null,z0:0,z1:8,color:'#3f4146'}
    ];
    groups.push({x:o.x,y:o.y,ang:0,specs});
   }
  }
  const center=roundedRoute(lvl.route.corners,165);
  // Два встречных потока разведены на 52 px: ширина машины 44.6 px, остаётся зазор.
  const laneIn=resampleClosed(offsetClosed(center,26),16);
  const laneOut=resampleClosed(offsetClosed(center,-26),16).reverse();
  return {groups,props:[],center,lanes:[laneIn,laneOut],lane:laneIn,edgeIn:offsetClosed(center,52),edgeOut:offsetClosed(center,-52)};
}

function drawFreeCopies2D(draw){
 for(const offset of visibleFreeTileOffsets2D())draw(offset.x,offset.y);
}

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
traffic=[];traffic=rt?spawnTraffic(lvl,rt):[];
clearTrafficAroundPlayer(lvl);
zoomStage = 0; baseZoom = computeBaseZoom(); camSnap = true;
dom.winModal.classList.remove('show');
setText(dom.hudLevel, `${levelIdx + 1} / ${LEVELS.length}`);
lastStatusKey = ''; refreshLevelButtons(); updateZoomLabel();
setStatus('accent', 'Заедь в зелёную зону и остановись');
}
// Свободный режим v36: четыре жилых квартала и бесшовно повторяемый город.
function loadFreeMode(){
 if(freeMode)return;
 buildFreeCity();freeMode=true;levelIdx=0;
 freeCitySignalElapsed=0;freeCitySignalViolationLock=false;pedestrianClock=0;
 const lvl=LEVELS[0];
 Object.assign(state,{x:280,y:407,angle:0,speed:0,gear:'N',wheelAngle:0,steer:0,wheelGrabbed:false,wheelPointerId:null,wheelMoved:false,recenter:false,hits:0,hitCooldown:0,hitFlash:0,shake:0,won:false,overlapPct:0,trail:[],time:0,timerRunning:false,maneuvers:0,jerk:0,prevSpeed:0,turnSignal:0,distToTarget:0});
 const freeLvl={...lvl,start:{x:640,y:380,angle:0},obstacles:freeCity.obstacles,target:{x:0,y:0,angle:0,w:0,h:0},route:{corners:[[44,44],[1236,44],[1236,676],[44,676]],r:110},traffic:[
   {at:.13,v:24,color:'#b45309',lane:0},{at:.47,v:33,color:'#0f766e',lane:1},{at:.82,v:28,color:'#7c3aed',lane:0}
 ]};
 LEVELS.push(freeLvl);runtime.push(makeFreeCityRuntime(freeLvl));levelIdx=LEVELS.length-1;
 traffic=spawnTraffic({...freeLvl,traffic:[freeLvl.traffic[0]]},runtime[levelIdx]);
 freeTrafficQueue=[{cfg:freeLvl.traffic[1],wait:8},{cfg:freeLvl.traffic[2],wait:13}];
 freeCity.parkingSlots.forEach(slot=>{slot.bot=null;slot.occupied=false;slot.playerInside=false;slot.parkedByPlayer=false;slot.pendingBot=false;slot.parkHold=0;slot.status='free';slot.lastScore=null;slot.ownerId=null;slot.ownerName=null;});
 // Машины занимают только четверть мест: парковочные зоны остаются доступны для тренировки.
 freeCity.parkingSlots.forEach((slot,i)=>{if(i%4===3)addParkingBot(slot,i);});
 freeParkingResultShown=false;freeCityRunId=Date.now().toString(36)+'-'+(freeCityRunId+1);dom.btnNext.style.display='';dom.btnReplay.textContent='Ещё раз';
 clearTrafficAroundPlayer(freeLvl);
 zoomStage=0;baseZoom=1;camSnap=true;cam.x=state.x;cam.y=state.y;
 dom.winModal.classList.remove('show');setText(dom.hudLevel,'∞');lastStatusKey='';refreshLevelButtons();updateZoomLabel();
 setStatus('accent','Свободный город · правостороннее движение · парковки');
}
// Выход из свободного режима (при выборе обычного уровня)
function leaveFreeModeIfNeeded() {
if (LEVELS.length > CAMPAIGN_COUNT) {
LEVELS.pop();
runtime.pop();
}
freeMode = false;
freeTrafficQueue=[];
}

// 14. РАЗМЕТКА, ПОЛ, ТУМАН
let worldDrawOffset={x:0,y:0};
function gPoly(pts,color){activeGPoly(pts.map(p=>[p[0]+worldDrawOffset.x,p[1]+worldDrawOffset.y]),color);}
function gPoly2D(pts, color) {
ctx.beginPath();
pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function gPoly3D(pts, color) {
const camPts = pts.map(p => toCam([p[0], p[1], GROUND_Z]));
const scr = projectPoly(camPts);
if (!scr) return;
const depth = camPts.reduce((s, p) => s + p[2], 0) / camPts.length;
fillScreen(scr, fogFill(color, depth), null);
}
// Поверхностная разметка города: немного приподнята над плоскостью земли,
// чтобы тонкие полосы не терялись в перспективе 3D-камеры.
function gPoly3DLevel(pts,color,z=3.2){
 const camPts=pts.map(p=>toCam([p[0]+worldDrawOffset.x,p[1]+worldDrawOffset.y,z]));
 const scr=projectPoly(camPts);if(!scr)return;
 const depth=camPts.reduce((sum,p)=>sum+p[2],0)/camPts.length;
 fillScreen(scr,fogFill(color,depth),null);
}
function gLine3D(pts,width,color,dash=null){
 const half=width/2;
 for(let i=0;i<pts.length-1;i++){
  const a=pts[i],b=pts[i+1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(len<1e-6)continue;
  const ux=dx/len,uy=dy/len;
  const segs=dash?dashify(a,b,dash[0],dash[1]):[[a,b]];
  for(const [p,q] of segs){
   const nx=-(q[1]-p[1])/Math.hypot(q[0]-p[0],q[1]-p[1])*half;
   const ny=(q[0]-p[0])/Math.hypot(q[0]-p[0],q[1]-p[1])*half;
   gPoly3DLevel([[p[0]+nx,p[1]+ny],[q[0]+nx,q[1]+ny],[q[0]-nx,q[1]-ny],[p[0]-nx,p[1]-ny]],color);
  }
 }
}
// Тактильные понижения бордюра у всех четырёх зебр (по обе стороны дороги).
function freeCityRampPads(){
 return [
  {x1:448,y1:314,x2:511,y2:332,axis:'x'},
  {x1:448,y1:428,x2:511,y2:446,axis:'x'},
  {x1:768,y1:314,x2:831,y2:332,axis:'x'},
  {x1:768,y1:428,x2:831,y2:446,axis:'x'},
  {x1:568,y1:188,x2:586,y2:251,axis:'y'},
  {x1:694,y1:188,x2:712,y2:251,axis:'y'},
  {x1:568,y1:508,x2:586,y2:571,axis:'y'},
  {x1:694,y1:508,x2:712,y2:571,axis:'y'}
 ];
}
function drawFreeCityRampPads(is3D){
 const line=is3D?gLine3D:gLine;
 const pad=nightMode?'#747f83':'#aeb8b8';
 const groove=nightMode?'#c3cbd0':'#e0e4e2';
 for(const p of freeCityRampPads()){
  const c=[[p.x1,p.y1],[p.x2,p.y1],[p.x2,p.y2],[p.x1,p.y2]];
  gPoly(c,pad);
  line([...c,c[0]],1.5,nightMode?'#d1d8dc':'#7b898d');
  // Рельефные тактильные полосы, одинаково видимые в 2D и 3D.
  if(p.axis==='x'){
   for(let x=p.x1+8;x<p.x2-3;x+=9)line([[x,p.y1+4],[x,p.y2-4]],1.1,groove);
  }else{
   for(let y=p.y1+8;y<p.y2-3;y+=9)line([[p.x1+4,y],[p.x2-4,y]],1.1,groove);
  }
 }
}
function freeCityLaneArrows(){
 if(!freeMode)return[];
 const rt=runtime[levelIdx];
 if(!rt||!rt.lanes)return[];
 const fractions=[0.125,0.375,0.625,0.875],out=[];
 rt.lanes.forEach((lane,laneIndex)=>{
  for(const fraction of fractions){
   const i=Math.floor(lane.length*fraction)%lane.length,p=lane[i],q=lane[(i+2)%lane.length];
   const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
   out.push({laneIndex,x:p[0],y:p[1],target:[q[0],q[1]],points:[
    [p[0]+ux*17,p[1]+uy*17],
    [p[0]-ux*9+nx*7,p[1]-uy*9+ny*7],
    [p[0]-ux*9-nx*7,p[1]-uy*9-ny*7]
   ],direction:[ux,uy]});
  }
 });
 return out;
}
// Каноническая геометрия разметки действующего компактного города.
// Рендер и тесты используют один набор сегментов: ни одна линия не должна
// случайно продолжаться через центральную конфликтную область перекрёстка.
function freeCityStaticMarkingGeometry(){
 const dashedLane=[
  [[105,44],[540,44]],[[740,44],[1175,44]],[[105,676],[540,676]],[[740,676],[1175,676]],
  [[44,105],[44,275]],[[44,485],[44,655]],[[1236,105],[1236,275]],[[1236,485],[1236,655]]
 ];
 const curbEdges=[
  [[100,2],[540,2]],[[740,2],[1180,2]],[[100,86],[540,86]],[[740,86],[1180,86]],
  [[100,634],[540,634]],[[740,634],[1180,634]],[[100,718],[540,718]],[[740,718],[1180,718]],
  [[2,100],[2,275]],[[2,485],[2,660]],[[86,100],[86,275]],[[86,485],[86,660]],
  [[1194,100],[1194,275]],[[1194,485],[1194,660]],[[1278,100],[1278,275]],[[1278,485],[1278,660]],
  [[100,326],[530,326]],[[750,326],[1180,326]],[[100,434],[530,434]],[[750,434],[1180,434]],
  [[586,100],[586,275]],[[694,100],[694,275]],[[586,485],[586,660]],[[694,485],[694,660]]
 ];
 // Центральные разделители обрываются перед зебрами: ни одна осевая
 // линия не должна проходить под пешеходной разметкой.
 const centerSeparators=[
  [[100,380],[438,380]],[[842,380],[1180,380]],
  [[640,100],[640,178]],[[640,581],[640,660]]
 ];
 const zebraStripes=[];
 for(const x of [448,768])for(let i=0;i<8;i++){
  const y=332+i*12;zebraStripes.push([[x,y],[x+63,y]]);
 }
 for(const y of [188,508])for(let i=0;i<8;i++){
  const x=592+i*12;zebraStripes.push([[x,y],[x,y+63]]);
 }
 return {dashedLane,curbEdges,centerSeparators,zebraStripes};
}
function drawFreeCityMarkings(is3D){
  const line=is3D?gLine3D:gLine;
  const curb=nightMode?'#87919b':'#aab4bf';
  const white=nightMode?'rgba(255,255,255,.92)':'rgba(250,250,250,.98)';
  const dash=(a,b,w=2.8)=>line([a,b],w,white,[20,17]);
  const geometry=freeCityStaticMarkingGeometry();
  for(const [a,b] of geometry.dashedLane)dash(a,b,3.2);
  for(const segment of geometry.curbEdges)line(segment,2.2,curb);
  for(const [a,b] of geometry.centerSeparators)dash(a,b);
  // Стрелки показывают направление каждого потока и подчёркивают правостороннее движение.
  for(const arrow of freeCityLaneArrows())gPoly(arrow.points,nightMode?'rgba(226,232,240,.62)':'rgba(248,250,252,.72)');
  drawFreeCityRampPads(is3D);
  // Зебры строятся из того же набора сегментов, который проверяет CI.
  for(const stripe of geometry.zebraStripes)line(stripe,5.2,white);
  for(const slot of freeCity.parkingSlots){
   const corners=getRectCorners(slot.x,slot.y,slot.w,slot.h,slot.angle||0).map(p=>[p.x,p.y]);
   line([...corners,corners[0]],2.8,white);
   const c=Math.cos(slot.angle||0),sn=Math.sin(slot.angle||0),half=slot.w/2;
   const a=[slot.x+c*half-sn*slot.h/2,slot.y+sn*half+c*slot.h/2];
   const b=[slot.x+c*half+sn*slot.h/2,slot.y+sn*half-c*slot.h/2];
   line([a,b],2.8,white);
  }
  if(freeMode)drawFreeCitySignals(is3D);
}

// Туман: дальние объекты в 3D смешиваются с цветом горизонта
const FOG = { near: 650, far: 2450, max: 0.72 };
const rgbaCache = new Map();
function parseRGBA(str) {
let c = rgbaCache.get(str);
if (c !== undefined) return c;
c = null;
if (str[0] === '#') { const n = parseInt(str.slice(1), 16); c = [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; }
else {
const m = str.match(/rgba?\(([^)]+)\)/);
if (m) { const p = m[1].split(',').map(v => parseFloat(v)); c = [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
}
rgbaCache.set(str, c);
return c;
}
function fogFill(color, depth) {
const f = clamp((depth - FOG.near) / (FOG.far - FOG.near), 0, FOG.max);
if (f <= 0.001) return color;
const c = parseRGBA(color); if (!c) return color;
const fg = nightMode ? [2, 4, 10] : [19, 27, 38];
return `rgba(${Math.round(c[0] + (fg[0] - c[0]) * f)},${Math.round(c[1] + (fg[1] - c[1]) * f)},${Math.round(c[2] + (fg[2] - c[2]) * f)},${c[3]})`;
}

function dashify(a, b, on, off) {
const out = []; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1e-6) return out;
const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
let t = 0;
while (t < len) {
const t2 = Math.min(len, t + on);
out.push([[a[0] + ux * t, a[1] + uy * t], [a[0] + ux * t2, a[1] + uy * t2]]);
t = t2 + off;
}
return out;
}
function gLine(pts, width, color, dash) {
const hw = width / 2;
for (let i = 0; i < pts.length - 1; i++) {
const a = pts[i], b = pts[i + 1];
const segs = dash ? dashify(a, b, dash[0], dash[1]) : [[a, b]];
for (const [p, q] of segs) {
const dx = q[0] - p[0], dy = q[1] - p[1]; const len = Math.hypot(dx, dy);
if (len < 1e-6) continue;
const nx = -dy / len * hw, ny = dx / len * hw;
gPoly([[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]], color);
}
}
}
const closed = (pts) => (pts ? [...pts, pts[0]] : null);
function ringArea(pts) {
let a = 0;
for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
return Math.abs(a) / 2;
}

// Текстура асфальта: создаётся один раз
let asphaltPat = null;
function getAsphaltPattern() {
if (asphaltPat) return asphaltPat;
const c = document.createElement('canvas'); c.width = 128; c.height = 128;
const x = c.getContext('2d');
x.fillStyle = '#2b3547'; x.fillRect(0, 0, 128, 128);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 380; i++) {
const a = 0.05 + rnd() * 0.12;
x.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(0,0,0,${(a * 1.6).toFixed(3)})`;
x.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
}
asphaltPat = ctx.createPattern(c, 'repeat');
return asphaltPat;
}

// Мягкая тень: три наложенных контура разного размера вместо одного резкого
function softShadow(x, y, w, h, angle) {
gPoly(toPts(getRectCorners(x, y, w + 16, h + 16, angle)), 'rgba(0,0,0,0.10)');
gPoly(toPts(getRectCorners(x, y, w + 7, h + 7, angle)), 'rgba(0,0,0,0.18)');
gPoly(toPts(getRectCorners(x, y, w + 1, h + 1, angle)), 'rgba(0,0,0,0.22)');
}

function predictedTracks() {
const half = CAR.wheelBase / 2;
const dir = (touch.rev || state.gear === 'R') ? -1 : 1;
const steps = 22, stepLen = 8 * dir;
let a = state.angle;
let rx = state.x - Math.cos(a) * half; let ry = state.y - Math.sin(a) * half;
const left = [], right = [], rearLeft = [], rearRight = [], frontLeft = [], frontRight = [];
const halfW = CAR.width / 2, halfTrack = CAR.trackWidth / 2;
for (let i = 0; i < steps; i++) {
const dA = (stepLen / CAR.wheelBase) * Math.tan(state.steer);
rx += Math.cos(a + dA / 2) * stepLen; ry += Math.sin(a + dA / 2) * stepLen; a += dA;
const cx = rx + Math.cos(a) * half; const cy = ry + Math.sin(a) * half;
const c = Math.cos(a), sn = Math.sin(a), nx = -sn, ny = c;
left.push([cx + nx * halfW, cy + ny * halfW]); right.push([cx - nx * halfW, cy - ny * halfW]);
rearLeft.push([rx + nx * halfTrack, ry + ny * halfTrack]); rearRight.push([rx - nx * halfTrack, ry - ny * halfTrack]);
frontLeft.push([rx + c * CAR.wheelBase + nx * halfTrack, ry + sn * CAR.wheelBase + ny * halfTrack]);
frontRight.push([rx + c * CAR.wheelBase - nx * halfTrack, ry + sn * CAR.wheelBase - ny * halfTrack]);
}
return { left, right, rearLeft, rearRight, frontLeft, frontRight, dir };
}

// Внешняя территория за полем (рисуется каждый кадр, она большая и простая)
function drawGroundOuter() {
const P = 1600;
gPoly([[-P, -P], [WORLD_W + P, -P], [WORLD_W + P, WORLD_H + P], [-P, WORLD_H + P]], nightMode ? '#05080c' : '#18251f');
}

// Статичная часть поля: поверхность, дорога, бордюры, разметка. Для 2D кэшируется в картинку.
function drawGroundStatic(lvl) {
const rt = runtime[levelIdx];
const is2D = activeGPoly === gPoly2D;
const groundColor = nightMode ? '#0a0e14' : '#253040';
gPoly([[0, 0], [WORLD_W, 0], [WORLD_W, WORLD_H], [0, WORLD_H]], groundColor);
if (rt && rt.center) {
const roadColor = is2D ? getAsphaltPattern() : (nightMode ? '#151b25' : '#2b3547');
const outer = ringArea(rt.edgeOut) >= ringArea(rt.edgeIn) ? rt.edgeOut : rt.edgeIn;
const inner = outer === rt.edgeOut ? rt.edgeIn : rt.edgeOut;
gPoly(outer, roadColor);
gPoly(inner, groundColor);
gLine(closed(rt.edgeIn), 6, 'rgba(220,38,38,0.7)', [12, 12]);
gLine(closed(rt.edgeOut), 6, 'rgba(220,38,38,0.7)', [12, 12]);
gLine(closed(rt.edgeIn), 3, '#e2e8f0', null);
gLine(closed(rt.edgeOut), 3, '#e2e8f0', null);
gLine(closed(rt.center), 2.5, 'rgba(226,232,240,0.7)', [16, 12]);
for (let i = 20; i < rt.center.length - 2; i += 40) {
const a = rt.center[i], b = rt.center[(i + 1) % rt.center.length];
const dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy) || 1;
const ux = dx / len, uy = dy / len; const nx = -uy, ny = ux;
const tip = [a[0] + ux * 12, a[1] + uy * 12];
const base1 = [a[0] - ux * 4 + nx * 6, a[1] - uy * 4 + ny * 6];
const base2 = [a[0] - ux * 4 - nx * 6, a[1] - uy * 4 - ny * 6];
gPoly([tip, base1, base2], 'rgba(226,232,240,0.5)');
}
}
if(!freeMode)gLine([[0,0],[WORLD_W,0],[WORLD_W,WORLD_H],[0,WORLD_H],[0,0]],4,'#3b4b61',null);
 if(freeMode){drawFreeCityStatic();}
for (const o of lvl.obstacles) {
if (o.type !== 'car') continue;
if (is2D) softShadow(o.x, o.y, CAR.length, CAR.width, o.angle || 0);
const c = toPts(getRectCorners(o.x, o.y, CAR.length + 20, CAR.width + 20, o.angle || 0));
gLine([c[0], c[1], c[2], c[3], c[0]], 2.5, 'rgba(241,245,249,0.85)', null);
}
}

// Динамическая часть поля: зона парковки, след, подсказки, тени движущихся машин
function drawFreeParkingDynamic(){
 if(!freeMode||!freeCity.parkingSlots.length)return;
 const is3D=activeGPoly!==gPoly2D, line=is3D?gLine3D:gLine;
 const tiles=is3D?freeTileOffsets():[{x:worldDrawOffset.x,y:worldDrawOffset.y}];
 for(const slot of freeCity.parkingSlots){
  for(const tile of tiles){
   const ox=tile.x,oy=tile.y,cx=slot.x+ox,cy=slot.y+oy;
   if(is3D&&!is3DInView(cx,cy,2,80))continue;
   const c=toPts(getRectCorners(cx,cy,slot.w,slot.h,slot.angle||0));
   const status=slot.status||(slot.parkedByPlayer?'player':slot.occupied?'bot':'free');
   const color=status==='player'?'#facc15':status==='bot'?'#ef4444':'#22c55e';
   line([c[0],c[1],c[2],c[3],c[0]],3.4,color);
   if(!is3D&&slot.kind){
    const label=slot.kind==='parallel'?'ПАРАЛЛ.':slot.kind==='angled'?'КОСАЯ':'ПЕРПЕНД.';
    ctx.save();ctx.translate(cx,cy);ctx.rotate(slot.angle||0);
    ctx.fillStyle='rgba(15,23,42,.78)';ctx.fillRect(-slot.w/2+3,-8,slot.w-6,16);
    ctx.fillStyle='#fff';ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,0,0);ctx.restore();
   }
   if(!slot.occupied&&!slot.playerInside)line([c[0],c[1],c[2],c[3],c[0]],1.2,'rgba(34,197,94,.42)',[7,5]);
  }
 }
}
function addParkingBot(slot,index){
 if(slot.bot)return;
 const bot={x:slot.x,y:slot.y,angle:slot.angle||0,color:['#e2e8f0','#b91c1c','#0f766e','#7c3aed','#d97706'][index%5],v:0,base:0,steer:0,braking:false,parked:true,slotIndex:index};
 slot.bot=bot;slot.occupied=true;slot.pendingBot=false;slot.status='bot';traffic.push(bot);
}
function playerClearedParkingSlot(slot){
 const dx=freeDelta(state.x-slot.x,FREE_W),dy=freeDelta(state.y-slot.y,FREE_H);
 const c=Math.cos(slot.angle||0),sn=Math.sin(slot.angle||0);
 const along=dx*c+dy*sn,across=-dx*sn+dy*c;
 return Math.abs(along)>slot.w/2+CAR.length/2+12||Math.abs(across)>slot.h/2+CAR.width/2+12;
}
function parkingSlotFit(slot){
 const corners=carCorners(state.x,state.y,state.angle);
 const c=Math.cos(slot.angle||0),sn=Math.sin(slot.angle||0);
 const inside=corners.every(p=>{
  const dx=freeDelta(p.x-slot.x,FREE_W),dy=freeDelta(p.y-slot.y,FREE_H);
  const lx=dx*c+dy*sn,ly=-dx*sn+dy*c;
  return Math.abs(lx)<=slot.w/2&&Math.abs(ly)<=slot.h/2;
 });
 const angleError=Math.abs(angleDiff(state.angle,slot.angle||0));
 const centerError=Math.hypot(freeDelta(state.x-slot.x,FREE_W),freeDelta(state.y-slot.y,FREE_H));
 return {inside,angleError,centerError};
}
function finishFreeParking(slot,index,fit){
 // Городская парковка — пауза результата, а не завершение уровня.
 state.won=false;state.speed=0;state.steer=0;state.wheelAngle=0;state.timerRunning=true;freeParkingResultShown=true;
 slot.playerInside=true;slot.parkedByPlayer=true;slot.status='player';
 const owner=online.active?(online.players[online.id]?.name||(online.host?'Хозяин':'Вы')):'Вы';
 slot.ownerId=online.active?online.id:'local';slot.ownerName=owner;
 const anglePenalty=Math.min(35,Math.round(fit.angleError/0.24*35));
 const positionPenalty=Math.min(35,Math.round(fit.centerError/24*12));
 const score=Math.max(0,100-anglePenalty-positionPenalty-state.hits*10);
 const grade=score>=90?'S':score>=80?'A':score>=65?'B':score>=50?'C':'D';
 slot.lastScore=score;
 const award=recordCityParkingScore(score,slot.ownerId,freeCityRunId+':'+index);
 dom.winTitle.textContent=score>=90?'Отличная парковка! 🏆':'Парковка завершена!';
 dom.gradeBadge.textContent=grade;dom.gradeBadge.className='grade-badge grade-'+grade;
 dom.winDesc.textContent='Городская парковка · игрок: '+owner+'\n'+
  'Точность размещения: '+Math.max(0,100-Math.round(fit.centerError/24*100))+'%\n'+
  'Отклонение угла: '+(fit.angleError*180/Math.PI).toFixed(1)+'°\n'+
  'Смещение от центра: '+Math.round(fit.centerError)+' px\n'+
  'Касания: '+state.hits+'\n\nИтоговая оценка: '+score+' / 100 ('+grade+')';
 dom.winDesc.textContent+='\\n'+(award.awarded?'Начислено игроку: +'+score+' очков\\n':'')+'Всего очков городской парковки: '+award.total;
 dom.bonusList.innerHTML=score>=90?'<li>✓ Машина ровно в пределах места</li><li>✓ Отличное выравнивание</li>':'<li>Результат показан для этой парковки</li>';
 dom.achList.innerHTML='';
 dom.btnReplay.textContent='Продолжить движение';
 dom.btnNext.style.display='none';
 dom.winModal.classList.add('show');
 // Результат виден короткое время, но не блокирует дальнейшее вождение.
 setTimeout(()=>{if(freeMode&&freeParkingResultShown)resumeFreeParking();},2400);
 setStatus('ok','Парковка выполнена · оценка '+grade);
 beep(660,.15,'sine',.1);vibrate([40,60,40]);
}
function resumeFreeParking(){
 if(!freeMode||!freeParkingResultShown)return false;
 freeParkingResultShown=false;
 state.won=false;
 state.timerRunning=true;
 dom.winModal.classList.remove('show');
 dom.btnReplay.textContent='Ещё раз';
 dom.btnNext.style.display='none';
 setStatus('ok','Продолжай движение — парковка засчитана');
 return true;
}
function updateFreeParking(dt){
 if(!freeMode)return;
 freeCity.parkingSlots.forEach((slot,i)=>{
  if(slot.pendingBot){if(playerClearedParkingSlot(slot))addParkingBot(slot,i);return;}
  if(slot.occupied)return;
  const fit=parkingSlotFit(slot);
  const stopped=Math.abs(state.speed)<5;
  const aligned=fit.angleError<0.24;
  const candidate=fit.inside&&aligned&&stopped;
  if(candidate){
   slot.parkHold=(slot.parkHold||0)+dt;
   slot.playerInside=true;
   if(slot.parkHold>=0.65&&!slot.parkedByPlayer)finishFreeParking(slot,i,fit);
  }else{
   slot.parkHold=0;
   if(slot.playerInside&&slot.parkedByPlayer&&!fit.inside){
    // Не ставим бота прямо под выезжающую машину: ждём, пока весь кузов
    // освободит парковочное место и безопасный зазор вокруг него.
    slot.playerInside=false;slot.parkedByPlayer=false;slot.pendingBot=true;slot.status='player';
    state.won=false;freeParkingResultShown=false;
    dom.winModal.classList.remove('show');
    dom.btnNext.style.display='';
    dom.btnReplay.textContent='Ещё раз';
    setStatus('warn','Место занято: сюда припаркован автомобиль');
   }else if(!slot.parkedByPlayer)slot.playerInside=false;
  }
 });
}
function drawGroundDynamic(lvl) {
const is2D = activeGPoly === gPoly2D;
drawFreeParkingDynamic();
if (!freeMode && lvl.target && lvl.target.w > 0) {
const ok = state.overlapPct === 100;
const p = clamp(state.overlapPct / 100, 0, 1);
const alpha = ok ? 0.5 + 0.12 * Math.sin(performance.now() / 180) : 0.12 + 0.3 * p;
const tz = toPts(getRectCorners(lvl.target.x, lvl.target.y, lvl.target.w, lvl.target.h, lvl.target.angle));
gPoly(tz, `rgba(34,197,94,${alpha.toFixed(2)})`);
gLine([tz[0], tz[1], tz[2], tz[3], tz[0]], 3.5, ok ? '#4ade80' : '#22c55e', [10, 6]);
const pSize = Math.min(lvl.target.w, lvl.target.h) * 0.4;
if (viewMode === 2) {
ctx.save(); ctx.translate(lvl.target.x, lvl.target.y); ctx.rotate(lvl.target.angle);
ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = `bold ${pSize}px sans-serif`;
ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', 0, 0); ctx.restore();
}
}
if (state.trail.length > 1) {
const halfTrack = CAR.trackWidth / 2;
for (let side of [-1, 1]) {
const path = [];
for (let i = 0; i < state.trail.length; i++) {
const p = state.trail[i]; const q = state.trail[Math.min(i + 1, state.trail.length - 1)];
const dx = q.x - p.x, dy = q.y - p.y; const len = Math.hypot(dx, dy) || 1;
const nx = -dy / len, ny = dx / len;
path.push([p.x + nx * halfTrack * side, p.y + ny * halfTrack * side]);
}
const alpha = Math.min(0.35, state.trail.length / 100 * 0.35);
gLine(path, 3, `rgba(20,20,20,${alpha})`, null);
}
}
if (is2D) {
for (const t of traffic) softShadow(t.x, t.y, CAR.length, CAR.width, t.angle);
softShadow(state.x, state.y, CAR.length, CAR.width, state.angle);
}
if (showGuides) {
const tr = predictedTracks();
const col = tr.dir < 0 ? 'rgba(245,158,11,0.7)' : 'rgba(56,189,248,0.7)';
gLine(tr.left, 2.2, col, null); gLine(tr.right, 2.2, col, null);
gLine(tr.rearLeft, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
gLine(tr.rearRight, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
gLine(tr.frontLeft, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
gLine(tr.frontRight, 1.2, 'rgba(226,232,240,0.42)', [5, 5]);
}
}

// Для 3D: всё поле целиком, как раньше
function drawGround(lvl){
 // Внешний фон рисуем один раз: если повторять его для каждого тайла,
 // следующий большой полигон перекрывает дороги и разметку предыдущего.
 worldDrawOffset={x:0,y:0};
 drawGroundOuter();
 if(freeMode){
  const ix=Math.floor(cam.x/FREE_W),iy=Math.floor(cam.y/FREE_H);
  for(let x=ix-2;x<=ix+2;x++)for(let y=iy-2;y<=iy+2;y++){
   worldDrawOffset={x:x*FREE_W,y:y*FREE_H};
   drawGroundStatic(lvl);
  }
  worldDrawOffset={x:nearestFreeCopy(state.x,cam.x,FREE_W)-state.x,y:nearestFreeCopy(state.y,cam.y,FREE_H)-state.y};
  drawGroundDynamic(lvl);
  worldDrawOffset={x:0,y:0};
  return;
 }
 drawGroundStatic(lvl);
 drawGroundDynamic(lvl);
}
// 15. РЕНДЕР 2D
function computeBraking() {
const gas = keys.ArrowUp || keys.KeyW || touch.gas;
const rev = keys.ArrowDown || keys.KeyS || touch.rev;
return !!(touch.brake || keys.Space);
}
function drawPoliceCarOverlay2D(x,y,angle){
 const pulse=Math.floor(performance.now()/180)%2===0;ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.fillStyle='#1d4ed8';ctx.fillRect(-18,-5,CAR.length*.72,10);ctx.fillStyle='#f8fafc';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillText('POLICJA',-2,3);
 ctx.fillStyle='#111827';ctx.fillRect(-7,-CAR.width/2-2,19,4);
 ctx.fillStyle=pulse?'#2563eb':'#dc2626';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=12;ctx.fillRect(-5,-CAR.width/2-4,8,5);
 ctx.fillStyle=pulse?'#dc2626':'#2563eb';ctx.shadowColor=ctx.fillStyle;ctx.fillRect(4,-CAR.width/2-4,8,5);ctx.restore();
}
function drawCarBody2D(x, y, w, h, angle, color, isPlayer = false, steer = 0, brake = false, signal = 0, reverse = false) {
ctx.save();ctx.translate(x,y);ctx.rotate(angle);
const hl=w/2,hw=h/2;
ctx.fillStyle=isPlayer?'#0369a1':'#334155';
ctx.fillRect(w*0.14,-CAR.mirrorSpan/2,9,6);ctx.fillRect(w*0.14,CAR.mirrorSpan/2-6,9,6);
const wheelL=18,wheelW=7,frontX=isPlayer?CAR.wheelBase/2:w/2-18,rearX=isPlayer?-CAR.wheelBase/2:-w/2+18,wheelY=CAR.trackWidth/2;
const steerLeft=ackermannAngle(steer,-wheelY),steerRight=ackermannAngle(steer,wheelY);
const drawWheel=(wx,wy,wa)=>{ctx.save();ctx.translate(wx,wy);ctx.rotate(wa);ctx.fillStyle='#0d1117';ctx.beginPath();ctx.roundRect(-wheelL/2,-wheelW/2,wheelL,wheelW,2);ctx.fill();ctx.strokeStyle='rgba(148,163,184,.45)';ctx.lineWidth=1;ctx.stroke();ctx.restore();};
drawWheel(rearX,-wheelY,0);drawWheel(rearX,wheelY,0);drawWheel(frontX,-wheelY,steerLeft);drawWheel(frontX,wheelY,steerRight);
// Мягкая тень и основной кузов с выраженными плечами C5 Aircross.
ctx.fillStyle='rgba(0,0,0,.24)';ctx.beginPath();ctx.roundRect(-hl+4,-hw+4,w,h,11);ctx.fill();
ctx.fillStyle=isPlayer&&state.hitFlash>0?'#ef4444':color;
ctx.beginPath();ctx.roundRect(-hl,-hw,w,h,10);ctx.fill();
ctx.lineWidth=1.6;ctx.strokeStyle=isPlayer?'#7dd3fc':'rgba(255,255,255,.28)';ctx.stroke();
// Капот, крыша и панорамное остекление.
ctx.fillStyle='rgba(255,255,255,.12)';ctx.beginPath();ctx.roundRect(hl-35,-hw+4,25,h-8,5);ctx.fill();
ctx.fillStyle='#0c1624';ctx.beginPath();ctx.roundRect(hl-38,-hw+5,24,h-10,5);ctx.fill();
ctx.fillStyle='#173047';ctx.beginPath();ctx.roundRect(-hl+13,-hw+6,16,h-12,4);ctx.fill();
ctx.fillStyle='rgba(125,190,220,.22)';ctx.beginPath();ctx.roundRect(-hl+35,-hw+5,hl*0.72,h-10,5);ctx.fill();
ctx.fillStyle='rgba(8,20,34,.72)';ctx.beginPath();ctx.roundRect(-hl+34,-hw+5,hl*0.72,h-10,5);ctx.fill();
// Центральная стойка и продольные рейлинги крыши.
ctx.fillStyle='#64748b';ctx.fillRect(-hl+31,-hw+5,3,h-10);
ctx.strokeStyle='rgba(226,232,240,.62)';ctx.lineWidth=1.4;
ctx.beginPath();ctx.moveTo(-hl+25,-hw+3);ctx.lineTo(hl-43,-hw+3);ctx.moveTo(-hl+25,hw-3);ctx.lineTo(hl-43,hw-3);ctx.stroke();
// Боковые линии кузова, хромированная решётка и двойной шеврон.
ctx.strokeStyle='rgba(226,232,240,.42)';ctx.lineWidth=1;
ctx.beginPath();ctx.moveTo(-hl+8,-hw+4);ctx.lineTo(hl-42,-hw+4);ctx.moveTo(-hl+8,hw-4);ctx.lineTo(hl-42,hw-4);ctx.stroke();
ctx.fillStyle='#1e293b';ctx.fillRect(hl-5,-7,4,14);
ctx.strokeStyle='#e2e8f0';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(hl-7,-5);ctx.lineTo(hl-2,0);ctx.lineTo(hl-7,5);ctx.moveTo(hl-3,-5);ctx.lineTo(hl+1,0);ctx.lineTo(hl-3,5);ctx.stroke();
// Передние LED-фары и задние фонари.
ctx.fillStyle=isPlayer?'#fef9c3':'#e2e8f0';
ctx.beginPath();ctx.roundRect(hl-5,-hw+4,5,8,2);ctx.roundRect(hl-5,hw-12,5,8,2);ctx.fill();
const braking=isPlayer?computeBraking():brake;
if(braking){
 const g=ctx.createRadialGradient(-hl-3,0,3,-hl-3,0,20);
 g.addColorStop(0,'rgba(255,45,45,.58)');g.addColorStop(1,'rgba(255,45,45,0)');
 ctx.fillStyle=g;ctx.fillRect(-hl-23,-hw-7,40,h+14);
}
ctx.fillStyle=braking?'#ff2020':'#681f25';
ctx.beginPath();ctx.roundRect(-hl-2,-hw+3,5,10,2);ctx.roundRect(-hl-2,hw-13,5,10,2);ctx.fill();
if(isPlayer&&reverse){ctx.fillStyle='#f8fafc';ctx.fillRect(-hl-2,-hw+15,4,7);ctx.fillRect(-hl-2,hw-22,4,7);}
const sgn=isPlayer?state.turnSignal:signal;
if(sgn!==0&&Math.floor(performance.now()/300)%2===0){ctx.fillStyle='#fb923c';ctx.beginPath();ctx.arc(hl-2,sgn*(hw-8),3.2,0,Math.PI*2);ctx.arc(-hl+1,sgn*(hw-8),3.2,0,Math.PI*2);ctx.fill();}
if(nightMode){
 for(const side of [-1,1]){
  const fx=hl-2,fy=side*(hw-8),g=ctx.createRadialGradient(fx,fy,1,fx+20,fy,38);
  g.addColorStop(0,'rgba(255,245,190,.28)');g.addColorStop(1,'rgba(255,245,190,0)');
  ctx.fillStyle=g;ctx.fillRect(fx-2,fy-20,42,40);
 }
}
ctx.restore();
}
function drawObstacles2D(lvl) {
for (const obs of lvl.obstacles) {
if(obs.type==='car')drawCarBody2D(obs.x,obs.y,obs.w,obs.h,obs.angle||0,obs.color||'#475569',false,0);
else if(obs.type==='tree'){
 ctx.save();ctx.translate(obs.x,obs.y);
 const variant=Number.isFinite(obs.variant)?obs.variant:.5,crown=13+variant*7;
 ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(4,7,crown*1.18,crown*.72,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=nightMode?(variant>.55?'#2c6540':'#245234'):(variant>.55?'#4b9b57':'#3d8b50');
 ctx.beginPath();ctx.arc(0,0,crown,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#6b4b32';ctx.fillRect(-3,-3,6,9);
 ctx.fillStyle=nightMode?'rgba(147,197,157,.16)':'rgba(220,252,231,.24)';ctx.beginPath();ctx.arc(-crown*.28,-crown*.3,crown*.34,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
else if(obs.type==='building'){
 ctx.save();ctx.translate(obs.x,obs.y);
 const w=obs.w,h=obs.h,roof=obs.color||'#b8aa94';
 // Тень, цоколь и плоская крыша с парапетом.
 ctx.fillStyle='rgba(0,0,0,.30)';ctx.fillRect(-w/2+9,-h/2+11,w,h);
 ctx.fillStyle='#555d62';ctx.fillRect(-w/2-2,-h/2-2,w+4,h+4);
 ctx.fillStyle=roof;ctx.fillRect(-w/2,-h/2,w,h);
 ctx.fillStyle=nightMode?'#59636a':'#858d8d';ctx.fillRect(-w/2+6,-h/2+6,w-12,h-12);
 ctx.fillStyle=nightMode?'#747d80':'#a9aaa0';ctx.fillRect(-w/2+10,-h/2+10,w-20,h-20);
 // Световой участок крыши, вентиляционные короба и техническая надстройка.
 ctx.fillStyle=nightMode?'#4a555d':'#777f80';
 ctx.fillRect(-w/2+15,-h/2+15,Math.max(22,w*.28),Math.max(12,h*.22));
 ctx.fillStyle=nightMode?'#899399':'#c0c5c2';
 ctx.fillRect(w/2-29,-h/2+15,17,10);ctx.fillRect(w/2-29,-h/2+29,17,6);
 ctx.strokeStyle=nightMode?'#aab4ba':'#d6d8d3';ctx.lineWidth=2;
 ctx.strokeRect(-w/2+3,-h/2+3,w-6,h-6);
 // Фасадная сторона: окна с рамами, отражением и подоконниками.
 const cols=Math.max(2,Math.floor(w/42));
 for(let row=0;row<2;row++)for(let n=0;n<cols;n++){
  const wx=-w/2+20+n*((w-40)/Math.max(1,cols-1)),wy=h/2-10-row*24;
  ctx.fillStyle='#263e50';ctx.fillRect(wx-8,wy-9,16,18);
  ctx.fillStyle=nightMode?'#d8b979':'#9bc7d7';ctx.fillRect(wx-6,wy-7,12,14);
  ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(wx-5,wy-6,3,11);
  ctx.strokeStyle='#e0ded4';ctx.lineWidth=1.5;ctx.strokeRect(wx-8,wy-9,16,18);
  ctx.fillStyle='#747a78';ctx.fillRect(wx-9,wy+9,18,2);
 }
 // Входная группа с козырьком и ступенькой.
 ctx.fillStyle='#594638';ctx.fillRect(-w/2+12,h/2-29,16,29);
 ctx.fillStyle='#c9c1ae';ctx.fillRect(-w/2+8,h/2-31,24,4);
 ctx.fillStyle='#777f80';ctx.fillRect(-w/2+6,h/2-2,28,4);
 ctx.strokeStyle='#3d454b';ctx.lineWidth=2;ctx.strokeRect(-w/2,-h/2,w,h);
 ctx.restore();
} else {
ctx.save(); ctx.translate(obs.x, obs.y); ctx.rotate(obs.angle || 0);
if (obs.type === 'curb') {
const stripes = 8; const sw = obs.w / stripes, sh = obs.h / stripes;
for (let i = 0; i < stripes; i++) for (let j = 0; j < stripes; j++) {
ctx.fillStyle = (i + j) % 2 === 0 ? '#f59e0b' : '#1f2937';
ctx.fillRect(-obs.w / 2 + i * sw, -obs.h / 2 + j * sh, sw, sh);
}
} else {
ctx.fillStyle = '#334155'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
ctx.fillRect(-obs.w / 2, -obs.h / 2, obs.w, obs.h); ctx.strokeRect(-obs.w / 2, -obs.h / 2, obs.w, obs.h);
}
ctx.restore();
}
}
}
// Статичный слой поля (поверхность, дорога, разметка, припаркованные машины) рисуется один раз
// и потом копируется одной операцией. Пересобирается только при смене уровня или ночного режима.
let staticLayer = null, staticLvl = null, staticNight = null;
function ensureStaticLayer(lvl) {
if (staticLayer && staticLvl === lvl && staticNight === nightMode) return staticLayer;
const W = Math.round((WORLD_W + 2 * LAYER_PAD) * LAYER_K), H = Math.round((WORLD_H + 2 * LAYER_PAD) * LAYER_K);
const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
const lc = cv.getContext('2d');
lc.setTransform(LAYER_K, 0, 0, LAYER_K, LAYER_PAD * LAYER_K, LAYER_PAD * LAYER_K);
const mainCtx = ctx, prevPoly = activeGPoly;
ctx = lc; activeGPoly = gPoly2D;
try { drawGroundStatic(lvl); drawObstacles2D(lvl); }
finally { ctx = mainCtx; activeGPoly = prevPoly; }
staticLayer = cv; staticLvl = lvl; staticNight = nightMode;
return cv;
}
function render2D(lvl) {
if (nightMode) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, viewW, viewH); }
else { ctx.fillStyle = '#0b0f15'; ctx.fillRect(0, 0, viewW, viewH); }
const s = cam.scale; const cx = cam.x; const cy = cam.y;
ctx.save(); ctx.translate(viewW / 2 + shakeX, viewH / 2 + shakeY); ctx.scale(s, s); ctx.translate(-cx, -cy);
activeGPoly = gPoly2D;
drawGroundOuter();
const layer=ensureStaticLayer(lvl);
if(freeMode)for(const tile of visibleFreeTileOffsets2D())ctx.drawImage(layer,tile.x-LAYER_PAD,tile.y-LAYER_PAD,WORLD_W+2*LAYER_PAD,WORLD_H+2*LAYER_PAD);else ctx.drawImage(layer,-LAYER_PAD,-LAYER_PAD,WORLD_W+2*LAYER_PAD,WORLD_H+2*LAYER_PAD);
if(freeMode)worldDrawOffset={x:nearestFreeCopy(state.x,cam.x,FREE_W)-state.x,y:nearestFreeCopy(state.y,cam.y,FREE_H)-state.y};drawGroundDynamic(lvl);worldDrawOffset={x:0,y:0};
if (nightMode) {
const c = Math.cos(state.angle), sn = Math.sin(state.angle);
const hl = CAR.length / 2, hw = CAR.width / 2; const lightLen = 220;
for (const side of [-1, 1]) {
const fx = state.x + c * (hl - 2) - sn * (side * hw * 0.6);
const fy = state.y + sn * (hl - 2) + c * (side * hw * 0.6);
const g = ctx.createRadialGradient(fx, fy, 5, fx + c * lightLen * 0.5, fy + sn * lightLen * 0.5, lightLen);
g.addColorStop(0, 'rgba(255,250,200,0.35)'); g.addColorStop(1, 'rgba(255,250,200,0)');
ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx, fy);
const a1 = state.angle - 0.35, a2 = state.angle + 0.35;
ctx.lineTo(fx + Math.cos(a1) * lightLen, fy + Math.sin(a1) * lightLen);
ctx.lineTo(fx + Math.cos(a2) * lightLen, fy + Math.sin(a2) * lightLen);
ctx.closePath(); ctx.fill();
}
}
for(const t of traffic){const drawAt=(ox,oy)=>{drawCarBody2D(t.x+ox,t.y+oy,CAR.length,CAR.width,t.angle,t.color,false,t.steer,!!t.braking,Math.abs(t.steer)>.15?Math.sign(t.steer):0);if(t.police)drawPoliceCarOverlay2D(t.x+ox,t.y+oy,t.angle);};if(freeMode)drawFreeCopies2D(drawAt);else drawAt(0,0);}
const px=freeMode?nearestFreeCopy(state.x,cam.x,FREE_W):state.x,py=freeMode?nearestFreeCopy(state.y,cam.y,FREE_H):state.y;drawCarBody2D(px,py,CAR.length,CAR.width,state.angle,playerPaint(),true,state.steer,computeBraking(),0,state.gear==='R');
for (const [pid,p] of Object.entries(online.players)) if (pid!==online.id && p) { drawCarBody2D(p.x,p.y,CAR.length,CAR.width,p.angle,p.color||'#e879f9',false,0); ctx.save();ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(p.name||'Игрок',p.x,p.y-CAR.width);ctx.restore(); }
drawPedestrians2D();
drawSparks2D();
ctx.restore();
if (nightMode) {
const g = ctx.createRadialGradient(viewW / 2, viewH / 2, 80, viewW / 2, viewH / 2, 400);
g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0.95)');
ctx.fillStyle = g; ctx.fillRect(0, 0, viewW, viewH);
}
}
// 16. РЕНДЕР 3D
function buildCamera3D(mode) {
const yaw = cam.yaw; const base = CAM3[mode]; const D = base.D; const H = base.H;
const P = [cam.x - Math.cos(yaw) * D, cam.y - Math.sin(yaw) * D, H];
const Q = [cam.x + Math.cos(yaw) * 85, cam.y + Math.sin(yaw) * 85, 10];
const F = v3norm(v3sub(Q, P)); const R = v3norm(v3cross([0, 0, 1], F)); const U = v3cross(F, R);
const focal = viewH * 0.95 * clamp(cam.scale, 0.2, 2.0);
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
const playerX=freeMode?nearestFreeCopy(state.x,cam.x,FREE_W):state.x,playerY=freeMode?nearestFreeCopy(state.y,cam.y,FREE_H):state.y;
const groups=[];
if(rt){if(freeMode){for(const g0 of rt.groups){for(const tile of freeTileOffsets()){const x=g0.x+tile.x,y=g0.y+tile.y;if(!is3DInView(x,y,45,220))continue;const ox=tile.x,oy=tile.y;groups.push({...g0,x,y,specs:g0.specs.map(sp=>{const sx=sp.x+ox,sy=sp.y+oy;const cutawayAlpha=freeBuildingCutawayAlpha(sx,sy);return {...sp,x:sx,y:sy,...(sp.roof&&cutawayAlpha<1?{alpha:cutawayAlpha}:{})};})});}}}else{groups.push(...rt.groups);for(const p of rt.props)groups.push(p);}}
const sigOf = (steer) => (Math.abs(steer) > 0.15 ? Math.sign(steer) : 0);
for(const t of traffic){const addPoliceGroup=(x,y)=>{const g=makeCarGroup(x,y,t.angle,t.police?'#f4f6f8':t.color,t.steer,!!t.braking,sigOf(t.steer));if(t.police){const c=Math.cos(t.angle),s=Math.sin(t.angle),at=(lx,ly)=>[x+lx*c-ly*s,y+lx*s+ly*c];const add=(lx,ly,color)=>{const p=at(lx,ly);g.specs.push({x:p[0],y:p[1],ang:t.angle,base:rectLocal(5,2.8),top:null,z0:36,z1:42,color});};add(-3,-7,'#2563eb');add(-3,7,Math.floor(performance.now()/180)%2?'#dc2626':'#2563eb');g.specs.push({x:x-8*c,y:y-8*s,ang:t.angle,base:rectLocal(25,1.6),top:null,z0:21,z1:23,color:'#1d4ed8'});}groups.push(g);};if(freeMode){for(const tile of freeTileOffsets()){const x=t.x+tile.x,y=t.y+tile.y;if(is3DInView(x,y,20,90))addPoliceGroup(x,y);}}else addPoliceGroup(t.x,t.y);}
for(const [pid,p] of Object.entries(online.players))if(pid!==online.id&&p){const x=freeMode?nearestFreeCopy(p.x,cam.x,FREE_W):p.x,y=freeMode?nearestFreeCopy(p.y,cam.y,FREE_H):p.y;groups.push(makeCarGroup(x,y,p.angle,p.color||'#e879f9',0,false,0));}

const braking = computeBraking();
groups.push(makeCarGroup(playerX,playerY,state.angle,state.hitFlash>0?'#ef4444':playerPaint(),state.steer,braking,state.turnSignal,state.gear==='R'));
const eye = c3.P;
for (const grp of groups) grp.dist = Math.hypot(grp.x - eye[0], grp.y - eye[1], 20 - eye[2]);
groups.sort((a, b) => b.dist - a.dist);
for (const grp of groups) {
if (grp.specs.length > 8) drawCarShadow3D(grp.x, grp.y, grp.ang || 0, CAR.length, CAR.width);
for (const sp of grp.specs) drawPrism3D(sp);
}
for(const ped of pedestrians){const tiles=freeMode?freeTileOffsets():[{x:0,y:0}];for(const tile of tiles){const pedX=ped.x+tile.x,pedY=ped.y+tile.y;if(!is3DInView(pedX,pedY,24,30))continue;const q=toCam([pedX,pedY,24]);if(q[2]>=NEAR){const px=c3.cx+q[0]*c3.focal/q[2],py=c3.cy-q[1]*c3.focal/q[2],z=clamp(c3.focal/q[2],0.25,2.2);ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(px,py+8*z,5*z,2.5*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=ped.waiting?'#f97316':'#fbbf24';ctx.beginPath();ctx.arc(px,py-9*z,4*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2563eb';ctx.fillRect(px-3*z,py-5*z,6*z,13*z);ctx.strokeStyle='#dbeafe';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.moveTo(px-3*z,py-2*z);ctx.lineTo(px-6*z,py+4*z);ctx.moveTo(px+3*z,py-2*z);ctx.lineTo(px+6*z,py+4*z);ctx.moveTo(px-1.5*z,py+8*z);ctx.lineTo(px-4*z,py+13*z);ctx.moveTo(px+1.5*z,py+8*z);ctx.lineTo(px+4*z,py+13*z);ctx.stroke();}}}
drawSparks3D();
if (braking) {
const c = Math.cos(state.angle), sn = Math.sin(state.angle);
const hl = CAR.length / 2;
const px=freeMode?nearestFreeCopy(state.x,cam.x,FREE_W):state.x,py=freeMode?nearestFreeCopy(state.y,cam.y,FREE_H):state.y;
 const rx=px-c*(hl+4),ry=py-sn*(hl+4);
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
// 17. ПАРКТРОНИК — ПОДСВЕТКА КРАЁВ
function drawEdgeGlow(v, intensity, rgb) {
const band = Math.min(viewW, viewH) * 0.28;
const edges = [];
if (v[1] < -0.05) edges.push({ w: -v[1], side: 'top' });
if (v[1] > 0.05) edges.push({ w: v[1], side: 'bottom' });
if (v[0] < -0.05) edges.push({ w: -v[0], side: 'left' });
if (v[0] > 0.05) edges.push({ w: v[0], side: 'right' });
for (const e of edges) {
let g, x, y, w, h;
if (e.side === 'top') { g = ctx.createLinearGradient(0, 0, 0, band); x = 0; y = 0; w = viewW; h = band; }
else if (e.side === 'bottom') { g = ctx.createLinearGradient(0, viewH, 0, viewH - band); x = 0; y = viewH - band; w = viewW; h = band; }
else if (e.side === 'left') { g = ctx.createLinearGradient(0, 0, band, 0); x = 0; y = 0; w = band; h = viewH; }
else { g = ctx.createLinearGradient(viewW, 0, viewW - band, 0); x = viewW - band; y = 0; w = band; h = viewH; }
const a = clamp(intensity * e.w, 0, 1) * 0.6;
g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
}
function drawParkGlow() {
const is2D = VIEW_MODES[viewMode] === 'top';
const c = Math.cos(state.angle), s = Math.sin(state.angle);
const rx = -s, ry = c;
const sides = [
{ d: state.sensF, v2: [c, s], v3: [0, -1] },
{ d: state.sensR, v2: [-c, -s], v3: [0, 1] },
{ d: state.sensSR, v2: [rx, ry], v3: [1, 0] },
{ d: state.sensSL, v2: [-rx, -ry], v3: [-1, 0] }
];
for (const sd of sides) {
const m = sd.d / PPM;
const intensity = clamp((2.0 - m) / 1.6, 0, 1);
if (intensity <= 0.01) continue;
const rgb = m < 0.4 ? '255,70,70' : (m < 1.0 ? '251,191,36' : '56,189,248');
drawEdgeGlow(is2D ? sd.v2 : sd.v3, intensity, rgb);
}
}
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
document.addEventListener('visibilitychange', () => { if (document.hidden) { resetInput(); if (engineGain) engineGain.gain.value = 0; lastTime=performance.now(); acc=0; lastRenderAt=0; } else { lastTime=performance.now(); acc=0; lastRenderAt=0; scheduleFrame(); } });
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });
function bindPedal(btn, key) {
const on = (e) => { e.preventDefault(); touch[key] = true; btn.classList.add('pressed'); try { btn.setPointerCapture(e.pointerId); } catch (err) {} };
const off = (e) => { e.preventDefault(); touch[key] = false; btn.classList.remove('pressed'); };
btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off);
btn.addEventListener('pointercancel', off); btn.addEventListener('lostpointercapture', off);
}
bindPedal(dom.btnGas, 'gas'); bindPedal(dom.btnRev, 'rev'); bindPedal(dom.btnBrake, 'brake');
// 20. ЗВУК
let audioCtx = null, engineGain = null, engineOsc = null, engineOsc2 = null;
function ensureAudio() {
if (!soundOn) return;
if (!audioCtx) {
try {
audioCtx = new (window.AudioContext || window.webkitAudioContext)();
} catch (e) { audioCtx = null; return; }
}
if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
if (!engineGain && audioCtx) {
try {
engineOsc = audioCtx.createOscillator();
engineOsc2 = audioCtx.createOscillator();
engineGain = audioCtx.createGain();
engineOsc.type = 'sine';
engineOsc2.type = 'triangle';
engineOsc.frequency.value = 38;
engineOsc2.frequency.value = 57;
engineGain.gain.value = 0;
const filter = audioCtx.createBiquadFilter();
filter.type = 'lowpass'; filter.frequency.value = 155;
engineOsc.connect(filter); engineOsc2.connect(filter);
filter.connect(engineGain); engineGain.connect(audioCtx.destination);
engineOsc.start(); engineOsc2.start();
} catch (e) {}
}
}
function beep(freq, dur, type = 'sine', vol = 0.1) {
if (!soundOn) return;
ensureAudio();
if (!audioCtx) return;
try {
const o = audioCtx.createOscillator();
const g = audioCtx.createGain();
o.type = type; o.frequency.value = freq;
g.gain.setValueAtTime(0, audioCtx.currentTime);
g.gain.linearRampToValueAtTime(vol, audioCtx.currentTime + 0.01);
g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
o.connect(g); g.connect(audioCtx.destination);
o.start(); o.stop(audioCtx.currentTime + dur + 0.02);
} catch (e) {}
}
function updateEngineSound() {
if (!soundOn) return;
ensureAudio();
if (!engineGain || !engineOsc || !engineOsc2 || !audioCtx) return;
const spd = Math.min(1,Math.abs(state.speed) / Math.max(1,CAR.maxSpeedFwd));
// Тихий низкочастотный дизельный гул: обороты растут плавно и без визга.
const targetGain = 0.006 + spd * 0.012;
const targetFreq = 34 + spd * 48;
try {
const t=audioCtx.currentTime;
engineGain.gain.setTargetAtTime(targetGain,t,0.18);
engineOsc.frequency.setTargetAtTime(targetFreq,t,0.16);
engineOsc2.frequency.setTargetAtTime(targetFreq*1.48,t,0.16);
} catch (e) {}
}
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
let frameRequestPending=false;
const FIXED_DT = 1 / 60;
function scheduleFrame(){if(!frameRequestPending&&!document.hidden){frameRequestPending=true;requestAnimationFrame(frame);}}
const MOBILE_RENDER_INTERVAL_MS = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 1000/30 : 0;
let lastRenderAt = 0;
function frame(now) {
frameRequestPending=false;
if(document.hidden)return;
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
if(!MOBILE_RENDER_INTERVAL_MS || now-lastRenderAt>=MOBILE_RENDER_INTERVAL_MS){render();lastRenderAt=now;}
scheduleFrame();
}

 // 21a. ПЕШЕХОДЫ И ОНЛАЙН-СОРЕВНОВАНИЕ
 const freePedRoutes=[
  [[120,112],[540,112],[558,130],[558,292],[540,304],[120,304],[108,292],[108,130],[120,112]],
  [[730,112],[1150,112],[1168,130],[1168,292],[1150,304],[730,304],[718,292],[718,130],[730,112]],
  [[120,452],[540,452],[558,470],[558,596],[540,608],[120,608],[108,596],[108,470],[120,452]],
  [[730,452],[1150,452],[1168,470],[1168,596],[1150,608],[730,608],[718,596],[718,470],[730,452]]
 ];
 const routeLength=route=>route.slice(0,-1).reduce((sum,a,i)=>sum+Math.hypot(route[i+1][0]-a[0],route[i+1][1]-a[1]),0);
 const pedestrians=[
  {x:120,y:112,angle:0,cityRoute:freePedRoutes[0],cityRouteLength:routeLength(freePedRoutes[0]),cityDistance:0,citySpeed:5.2,cityPause:0,cityPauseDuration:22},
  {x:558,y:540,angle:Math.PI/2,cityRoute:freePedRoutes[2],cityRouteLength:routeLength(freePedRoutes[2]),cityDistance:245,citySpeed:4.6,cityPause:12,cityPauseDuration:27},
  {x:479.5,y:319,angle:Math.PI/2,waiting:true,signalCrossing:{start:[479.5,319],end:[479.5,429],speed:15.5,delay:4,progress:0,started:false,completed:false}}
 ];
 let pedestrianClock=0;
 function updateSignalCrossingPedestrian(p,dt,signal,clock){
  if(!p||!p.signalCrossing||!Number.isFinite(dt)||dt<=0)return;
  const crossing=p.signalCrossing;
  if(crossing.completed){p.waiting=false;return;}
  if(clock<(crossing.delay||0)){p.waiting=true;return;}
  const distance=Math.hypot(crossing.end[0]-crossing.start[0],crossing.end[1]-crossing.start[1]);
  const duration=distance/Math.max(1,crossing.speed||15.5);
  if(!crossing.started){if(!signal||signal.mode!=='pedestrian'||signal.remainingSeconds<duration+0.2){p.waiting=true;return;}crossing.started=true;crossing.progress=0;}
  if(!signal||signal.mode!=='pedestrian'){p.waiting=true;return;}
  crossing.progress=Math.min(distance,crossing.progress+(crossing.speed||15.5)*dt);
  const t=distance?crossing.progress/distance:1;
  p.x=crossing.start[0]+(crossing.end[0]-crossing.start[0])*t;
  p.y=crossing.start[1]+(crossing.end[1]-crossing.start[1])*t;
  p.angle=Math.atan2(crossing.end[1]-crossing.start[1],crossing.end[0]-crossing.start[0]);p.waiting=false;
  if(crossing.progress>=distance-1e-6){crossing.completed=true;p.x=crossing.end[0];p.y=crossing.end[1];}
 }
 function updatePedestrians(dt){
  pedestrianClock+=dt;
  const activePedestrianSignal=getActiveFreeCitySignalState(activeFreeCitySignalController,freeCitySignalElapsed);
  for(const p of pedestrians){
   if(freeMode&&p.signalCrossing){updateSignalCrossingPedestrian(p,dt,activePedestrianSignal,pedestrianClock);continue;}
   if(freeMode&&p.cityRoute){
    const route=p.cityRoute,total=p.cityRouteLength||routeLength(route);
    const previous=((p.cityDistance||0)%total+total)%total;
    if((p.cityPause||0)>0){p.cityPause=Math.max(0,p.cityPause-dt);p.waiting=true;continue;}
    const advanced=previous+p.citySpeed*dt;
    const next=advanced%total;
    let d=next;
    if(advanced>=total)p.cityPause=p.cityPauseDuration||24;
    p.cityDistance=next;p.waiting=false;
    for(let i=0;i<route.length-1;i++){
     const from=route[i],to=route[i+1],len=Math.hypot(to[0]-from[0],to[1]-from[1]);
     if(d<=len||i===route.length-2){
      const t=len?clamp(d/len,0,1):0;
      p.x=from[0]+(to[0]-from[0])*t;p.y=from[1]+(to[1]-from[1])*t;
      p.angle=Math.atan2(to[1]-from[1],to[0]-from[0]);break;
     }
     d-=len;
    }
    continue;
   }
   const v=Math.sin(pedestrianClock*p.speed+p.phase)*p.range;
   const nx=p.baseX+(p.axis==='x'?v:0),ny=p.baseY+(p.axis==='y'?v:0);
   const blockers=LEVELS[levelIdx]?.obstacles||[];
   if(!blockers.some(o=>o.w&&o.h&&pointInRect(nx,ny,{x:o.x,y:o.y,w:o.w+14,h:o.h+14,angle:o.angle||0}))){p.x=nx;p.y=ny;p.angle=p.axis==='x'?(Math.cos(pedestrianClock*p.speed+p.phase)>=0?0:Math.PI):(Math.cos(pedestrianClock*p.speed+p.phase)>=0?Math.PI/2:-Math.PI/2);}
  }
 }
 function pedestrianHit(x,y,angle){
  const car={x,y,w:CAR.length+12,h:CAR.width+12,angle};
  for(const p of pedestrians){if(pointInRect(p.x,p.y,car))return true;}
  return false;
 }
 function drawPedestrians2D(){
  for(const p of pedestrians){const drawAt=(ox,oy)=>{ctx.save();ctx.translate(p.x+ox,p.y+oy);ctx.rotate(p.angle||0);ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(2,8,7,4,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.waiting?'#f97316':'#fbbf24';ctx.beginPath();ctx.arc(0,-7,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2563eb';ctx.fillRect(-4,-2,8,13);ctx.strokeStyle='#e5e7eb';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-4,1);ctx.lineTo(-8,7);ctx.moveTo(4,1);ctx.lineTo(8,7);ctx.moveTo(-2,10);ctx.lineTo(-5,17);ctx.moveTo(2,10);ctx.lineTo(5,17);ctx.stroke();ctx.restore();};if(freeMode)drawFreeCopies2D(drawAt);else drawAt(0,0);}
 }


 function updateOnlineUI(){
 if(!dom.onlinePlayers)return;
 const ids=Object.keys(online.players||{}).slice(0,3);
 dom.onlinePlayers.replaceChildren();
 if(online.active){
  const total=Object.values(online.scoreByPlayer||{}).reduce((sum,value)=>sum+(Number(value)||0),0);
  const heading=document.createElement('b');
  heading.textContent='Участники ('+ids.length+'/3) · всего очков: '+total;
  dom.onlinePlayers.appendChild(heading);
  ids.forEach((id,i)=>{
   const line=document.createElement('div');
   const name=typeof online.players[id]?.name==='string'?online.players[id].name.slice(0,24):'Игрок';
   const score=Math.max(0,Number(online.scoreByPlayer?.[id])||0);
   line.textContent=(i+1)+'. '+name+(id===online.id?' (вы)':'')+' — '+score+' очков';
   dom.onlinePlayers.appendChild(line);
  });
 }
 if(!online.active)dom.onlineStatus.textContent='Создай комнату или введи код друга.';
 else if(online.winner)dom.onlineStatus.textContent='🏆 Победил '+online.winner+'!';
 else if(online.lastScoreEvent)dom.onlineStatus.textContent='🏅 +'+online.lastScoreEvent.score+' очков: '+online.lastScoreEvent.playerName;
 else dom.onlineStatus.textContent=online.started?'Гонка началась!':'Комната '+String(online.room||'').slice(0,12)+' · ожидание игроков';
 dom.roomCodeDisplay.textContent=online.host?String(online.room||'').slice(0,12):'';
 dom.btnStartOnline.disabled=!(online.host&&ids.length>=2&&!online.started);
 }
 function onlinePeerId(code){return 'c5park35-'+code.toLowerCase();}
 function sendOnline(packet){if(!online.active)return;if(online.host){handleOnlinePacket({...packet,from:online.id},null);for(const c of online.conns)if(c.open)c.send(packet);}else{const c=online.conns[0];if(c&&c.open)c.send({...packet,from:online.id});}}
 function awardOnlineScore(playerId,playerName,score,level){
  if(!online.host||!playerId||!Number.isFinite(score)||score<0)return {awarded:false,total:Number(online.scoreByPlayer?.[playerId])||0};
  const points=Math.round(clamp(score,0,100)),eventId=String(online.room||'room')+':'+String(online.roundId||1)+':'+String(level)+':'+playerId;
  if(!Array.isArray(online.scoreEvents))online.scoreEvents=[];
  if(online.scoreEvents.includes(eventId))return {awarded:false,total:Number(online.scoreByPlayer?.[playerId])||0};
  online.scoreEvents.push(eventId);if(online.scoreEvents.length>500)online.scoreEvents=online.scoreEvents.slice(-500);
  if(!online.scoreByPlayer||typeof online.scoreByPlayer!=='object')online.scoreByPlayer={};
  online.scoreByPlayer[playerId]=(Number(online.scoreByPlayer[playerId])||0)+points;
  online.lastScoreEvent={eventId,playerId,playerName:String(playerName||'Игрок').slice(0,24),score:points,level};
  if(online.players[playerId])online.players[playerId].score=online.scoreByPlayer[playerId];
  broadcastOnline();
  return {awarded:true,total:online.scoreByPlayer[playerId]};
 }
 function broadcastOnline(){if(!online.host)return;const msg={type:'snapshot',players:online.players,started:online.started,startAt:online.startAt,winner:online.winner||null,scoreByPlayer:online.scoreByPlayer||{},roundId:online.roundId||1,lastScoreEvent:online.lastScoreEvent||null};for(const c of online.conns)if(c.open)c.send(msg);}
 function addOnlineConnection(conn){if(online.conns.some(c=>c.peer===conn.peer))return;conn.on('open',()=>{if(Object.keys(online.players).length>=3){conn.send({type:'full'});conn.close();return;}online.conns.push(conn);online.players[conn.peer]={name:'Игрок '+(Object.keys(online.players).length+1),x:LEVELS[levelIdx].start.x,y:LEVELS[levelIdx].start.y,angle:LEVELS[levelIdx].start.angle,speed:0,color:'#e879f9',won:false};conn.send({type:'welcome',id:conn.peer,room:online.room,players:online.players,level:levelIdx,scoreByPlayer:online.scoreByPlayer||{},roundId:online.roundId||1,lastScoreEvent:online.lastScoreEvent||null});broadcastOnline();updateOnlineUI();});conn.on('data',d=>handleOnlinePacket(d,conn));conn.on('close',()=>{delete online.players[conn.peer];online.conns=online.conns.filter(c=>c!==conn);broadcastOnline();updateOnlineUI();});conn.on('error',()=>{});}
 function handleOnlinePacket(d,conn){if(!d||typeof d!=='object'||Array.isArray(d)||typeof d.type!=='string')return;if(d.type==='full'){dom.onlineStatus.textContent='Комната уже заполнена: максимум 3 игрока.';return;}if(online.host){if(conn&&(!online.conns.includes(conn)||d.from!==conn.peer))return;if(!conn&&d.from!==online.id)return;if(d.type==='state'&&online.players[d.from]&&d.state&&typeof d.state==='object'&&!Array.isArray(d.state)){const prev=online.players[d.from];const next={...prev};for(const k of ['x','y','angle','speed','time']){const v=d.state[k];if(typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=(k==='x'||k==='y'?5000:k==='angle'?100000:k==='speed'?100:86400))next[k]=v;}if(typeof d.state.won==='boolean')next.won=d.state.won;if(typeof d.state.color==='string'&&/^#[0-9a-f]{6}$/i.test(d.state.color))next.color=d.state.color;next.name=prev.name;online.players[d.from]=next;if(next.won&&!prev.won)awardOnlineScore(d.from,prev.name,d.state.score,levelIdx);if(next.won&&!online.winner){online.winner=String(prev.name||'Игрок').slice(0,24);dom.onlineStatus.textContent='🏆 Победил '+online.winner+'!';broadcastOnline();}}if(d.type==='crash'){state.x=LEVELS[levelIdx].start.x;state.y=LEVELS[levelIdx].start.y;state.angle=LEVELS[levelIdx].start.angle;state.speed=0;clearTrafficAroundPlayer(LEVELS[levelIdx]);for(const c of online.conns)if(c.open)c.send({type:'crash'});}}else{if(d.type==='welcome'){if(!Number.isInteger(d.level)||d.level<0||d.level>=LEVELS.length||typeof d.id!=='string'||d.id.length>100||!d.players||typeof d.players!=='object'||Array.isArray(d.players))return;if(d.level!==levelIdx)loadLevel(d.level);online.id=d.id;online.players={};for(const [id,p] of Object.entries(d.players).slice(0,3)){if(!p||typeof p!=='object')continue;online.players[id]={name:typeof p.name==='string'?p.name.slice(0,24):'Игрок',x:Number.isFinite(p.x)?Math.max(-5000,Math.min(5000,p.x)):0,y:Number.isFinite(p.y)?Math.max(-5000,Math.min(5000,p.y)):0,angle:Number.isFinite(p.angle)?p.angle:0,speed:Number.isFinite(p.speed)?Math.max(-100,Math.min(100,p.speed)):0,color:typeof p.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#e879f9'};}online.players[online.id]={name:'Вы',x:state.x,y:state.y,angle:state.angle,speed:0,color:playerPaint()};online.room=typeof d.room==='string'?d.room.slice(0,12):'';online.scoreByPlayer={};if(d.scoreByPlayer&&typeof d.scoreByPlayer==='object'&&!Array.isArray(d.scoreByPlayer)){for(const [id,value] of Object.entries(d.scoreByPlayer).slice(0,3))if(typeof value==='number'&&Number.isFinite(value)&&value>=0)online.scoreByPlayer[id]=Math.min(100000,Math.round(value));}online.roundId=Number.isInteger(d.roundId)?d.roundId:1;if(d.lastScoreEvent&&typeof d.lastScoreEvent==='object'&&typeof d.lastScoreEvent.eventId==='string'&&typeof d.lastScoreEvent.playerId==='string'&&typeof d.lastScoreEvent.playerName==='string'&&Number.isFinite(d.lastScoreEvent.score))online.lastScoreEvent={eventId:d.lastScoreEvent.eventId.slice(0,160),playerId:d.lastScoreEvent.playerId.slice(0,100),playerName:d.lastScoreEvent.playerName.slice(0,24),score:Math.max(0,Math.min(100,Math.round(d.lastScoreEvent.score))),level:Number.isInteger(d.lastScoreEvent.level)?d.lastScoreEvent.level:0};updateOnlineUI();}if(d.type==='snapshot'){if(!d.players||typeof d.players!=='object'||Array.isArray(d.players))return;const safe={};for(const [id,p] of Object.entries(d.players).slice(0,3)){if(typeof id!=='string'||id.length>100||!p||typeof p!=='object')continue;safe[id]={name:typeof p.name==='string'?p.name.slice(0,24):'Игрок',x:Number.isFinite(p.x)?Math.max(-5000,Math.min(5000,p.x)):0,y:Number.isFinite(p.y)?Math.max(-5000,Math.min(5000,p.y)):0,angle:Number.isFinite(p.angle)?p.angle:0,speed:Number.isFinite(p.speed)?Math.max(-100,Math.min(100,p.speed)):0,color:typeof p.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#e879f9',won:p.won===true};}online.players=safe;online.started=d.started===true;online.startAt=Number.isFinite(d.startAt)?d.startAt:0;online.scoreByPlayer={};if(d.scoreByPlayer&&typeof d.scoreByPlayer==='object'&&!Array.isArray(d.scoreByPlayer)){for(const [id,value] of Object.entries(d.scoreByPlayer).slice(0,3))if(typeof value==='number'&&Number.isFinite(value)&&value>=0)online.scoreByPlayer[id]=Math.min(100000,Math.round(value));}online.roundId=Number.isInteger(d.roundId)?d.roundId:1;if(d.lastScoreEvent&&typeof d.lastScoreEvent==='object'&&typeof d.lastScoreEvent.eventId==='string'&&typeof d.lastScoreEvent.playerId==='string'&&typeof d.lastScoreEvent.playerName==='string'&&Number.isFinite(d.lastScoreEvent.score)){online.lastScoreEvent={eventId:d.lastScoreEvent.eventId.slice(0,160),playerId:d.lastScoreEvent.playerId.slice(0,100),playerName:d.lastScoreEvent.playerName.slice(0,24),score:Math.max(0,Math.min(100,Math.round(d.lastScoreEvent.score))),level:Number.isInteger(d.lastScoreEvent.level)?d.lastScoreEvent.level:0};}if(typeof d.winner==='string'){online.winner=d.winner.slice(0,24);dom.onlineStatus.textContent='🏆 Победил '+online.winner+'!';}updateOnlineUI();}if(d.type==='crash'){state.x=LEVELS[levelIdx].start.x;state.y=LEVELS[levelIdx].start.y;state.angle=LEVELS[levelIdx].start.angle;state.speed=0;state.steer=0;state.wheelAngle=0;clearTrafficAroundPlayer(LEVELS[levelIdx]);}if(d.type==='start'){online.started=true;online.startAt=Number.isFinite(d.startAt)?d.startAt:Date.now()+3500;}}updateOnlineUI();}
 function createOnlineRoom(){if(!window.Peer){dom.onlineStatus.textContent='PeerJS не загрузился. Обнови страницу и проверь интернет.';return;}leaveOnlineRoom();const code=Math.random().toString(36).slice(2,8).toUpperCase();online={active:true,host:true,peer:null,conns:[],room:code,id:onlinePeerId(code),players:{},started:false,startAt:0,lastSend:0,lastBroadcast:0,winner:null,scoreByPlayer:{},scoreEvents:[],roundId:0,lastScoreEvent:null};online.players[online.id]={name:'Хозяин',x:state.x,y:state.y,angle:state.angle,speed:0,color:playerPaint()};online.peer=new Peer(online.id);online.peer.on('open',()=>{dom.onlineStatus.textContent='Комната создана — передай код двум игрокам.';updateOnlineUI();});online.peer.on('connection',addOnlineConnection);online.peer.on('error',e=>{dom.onlineStatus.textContent='Ошибка связи: '+(e.type||'PeerJS');});updateOnlineUI();}
 function joinOnlineRoom(){const code=(dom.roomCodeInput.value||'').trim().toUpperCase();if(code.length<4){dom.onlineStatus.textContent='Введи код комнаты.';return;}if(!window.Peer){dom.onlineStatus.textContent='PeerJS не загрузился. Обнови страницу.';return;}leaveOnlineRoom();online={active:true,host:false,peer:new Peer(),conns:[],room:code,id:'',players:{},started:false,startAt:0,lastSend:0,lastBroadcast:0,winner:null,scoreByPlayer:{},scoreEvents:[],roundId:0,lastScoreEvent:null};online.peer.on('open',()=>{online.id=online.peer.id;const c=online.peer.connect(onlinePeerId(code),{reliable:true});online.conns=[c];c.on('data',d=>handleOnlinePacket(d,c));c.on('open',()=>{dom.onlineStatus.textContent='Подключено к комнате '+code+'.';});c.on('error',()=>{dom.onlineStatus.textContent='Не удалось подключиться. Проверь код и попробуй снова.';});});online.peer.on('error',e=>{dom.onlineStatus.textContent='Ошибка подключения: '+(e.type||'PeerJS');});updateOnlineUI();}
 function startOnlineRace(){if(!online.host||Object.keys(online.players).length<2)return;online.started=true;online.startAt=Date.now()+3500;online.winner=null;online.roundId=(online.roundId||0)+1;online.lastScoreEvent=null;state.time=0;state.timerRunning=false;state.won=false;for(const p of Object.values(online.players))p.won=false;broadcastOnline();dom.onlineStatus.textContent='Старт через 3… 2… 1…';updateOnlineUI();}
 function tickOnline(){if(!online.active||!online.started)return;const now=Date.now();if(now-online.lastSend>70){online.lastSend=now;const mine={x:state.x,y:state.y,angle:state.angle,speed:state.speed,won:state.won,time:state.time,name:online.host?'Хозяин':'Игрок',color:playerPaint()};if(online.host)online.players[online.id]={...(online.players[online.id]||{}),...mine};else sendOnline({type:'state',state:mine});}if(online.host&&now-online.lastBroadcast>120){online.lastBroadcast=now;broadcastOnline();}}
 function leaveOnlineRoom(){if(online.peer){try{online.peer.destroy();}catch(e){}}online={active:false,host:false,peer:null,conns:[],room:'',id:'',players:{},started:false,startAt:0,lastSend:0,lastBroadcast:0,winner:null,scoreByPlayer:{},scoreEvents:[],roundId:0,lastScoreEvent:null};if(dom.onlinePlayers)updateOnlineUI();}
 
// 22. ИНИЦИАЛИЗАЦИЯ
dom.btnOnline.addEventListener('click', () => { dom.onlineModal.classList.add('show'); updateOnlineUI(); });
dom.btnCreateRoom.addEventListener('click', createOnlineRoom);
dom.btnJoinRoom.addEventListener('click', joinOnlineRoom);
dom.btnStartOnline.addEventListener('click', startOnlineRace);
dom.btnLeaveOnline.addEventListener('click', leaveOnlineRoom);
dom.btnZoomMode.addEventListener('click', () => { autoZoom = !autoZoom; updateZoomLabel(); });
dom.btnZoomOut.addEventListener('click', zoomOut); dom.btnZoomIn.addEventListener('click', zoomIn);
dom.btnView.addEventListener('click', cycleView); dom.btnPaint.addEventListener('click', cyclePaint);
dom.btnGuides.addEventListener('click', toggleGuides); dom.btnSound.addEventListener('click', toggleSound);
dom.btnSoundQuick.addEventListener('click', toggleSound);
dom.btnAutoCenter.addEventListener('click', toggleAutoCenter); dom.btnNight.addEventListener('click', toggleNight);
dom.btnInvert.addEventListener('click', toggleInvert);
dom.btnDiffEasy.addEventListener('click', () => setDifficulty('easy'));
dom.btnDiffNormal.addEventListener('click', () => setDifficulty('normal'));
dom.btnDiffHard.addEventListener('click', () => setDifficulty('hard'));
dom.btnReset.addEventListener('click', () => loadLevel(levelIdx));
dom.btnReplay.addEventListener('click', () => { if(freeMode&&resumeFreeParking())return; dom.winModal.classList.remove('show'); loadLevel(levelIdx); });
dom.btnNext.addEventListener('click', () => { dom.winModal.classList.remove('show'); const wasFree = freeMode; leaveFreeModeIfNeeded(); loadLevel(wasFree ? 0 : levelIdx + 1); });
dom.btnRandom.addEventListener('click', () => { leaveFreeModeIfNeeded(); loadLevel(Math.floor(Math.random() * CAMPAIGN_COUNT)); });
dom.btnFree.addEventListener('click', () => {
if (freeMode) return;
dom.btnFree.disabled = true;
try { leaveFreeModeIfNeeded(); loadFreeMode(); }
finally { setTimeout(() => { dom.btnFree.disabled = false; }, 500); }
});
dom.btnTrophies.addEventListener('click', showTrophies);
dom.btnCloseTrophies.addEventListener('click', () => dom.trophiesModal.classList.remove('show'));
dom.btnSettings.addEventListener('click', (e) => { e.stopPropagation(); dom.settingsMenu.classList.toggle('show'); });
document.addEventListener('click', (e) => {
if (!dom.settingsMenu.contains(e.target) && e.target !== dom.btnSettings) dom.settingsMenu.classList.remove('show');
});
window.addEventListener('resize', resizeView);
window.addEventListener('orientationchange', () => setTimeout(resizeView, 150));

dom.brandName.textContent = 'C5 Aircross ' + VERSION;
dom.btnView.textContent = '👁️ ' + VIEW_LABELS[VIEW_MODES[viewMode]];
updatePaintButton();
updateTrophiesDisplay();
buildLevelButtons();
setDifficulty('normal');
resizeView();
loadLevel(0);
scheduleFrame();

// Разблокировка звука по первому взаимодействию
const unlockAudio = () => { ensureAudio(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {}); window.removeEventListener('pointerdown', unlockAudio); window.removeEventListener('keydown', unlockAudio); };
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);
// Тестовый доступ к внутренностям игры: работает только если тест задал window.__C5_TEST__
if (typeof window !== 'undefined' && window.__C5_TEST__) {
window.__C5_TEST__.api = {
LEVELS, runtime, state, keys, CAR, PPM, MIN_TURN_R, POLISH_SPEEDING_TIERS, getPolishSpeedingFine, updatePolishSpeedingEpisode, getPolishPedestrianCollisionFine, dispatchPolice, showPoliceArrest, finishPoliceArrest, updatePolicePursuit, policeDispatch, CAMPAIGN_COUNT, FREE_CITY_ROAD, makeFreeCitySignalController, getFreeCitySignalState, freeCitySignalHeadLayout, freeCitySignalFacePolygon, makeActiveFreeCitySignalController, getActiveFreeCitySignalState, updateSignalCrossingPedestrian, detectActiveFreeCityRedLightViolation, makeFreeCityRoadSegment, makeFreeCityCorner, makeFreeCityIntersection, makeFreeCityIntersectionMarkings, freeCityStaticMarkingGeometry, makeFreeCityCrosswalkPolygon, makeFreeCityQuarterPrototype, makeFreeCityQuarterJoinAudit, makeFreeCityQuarterInterior, makeFreeCityQuarterRuntime, makeFreeCityIntersectionTrafficGraph, makeFreeCityPolylineEnvelope, makeFreeCityLineSegmentPolygons, makeFreeCityCrossingStripePolygons, makeFreeCityQuarterPreviewTransform, makeFreeCityQuarterPreviewWorld, drawFreeCityQuarterPreview, makeFreeCityQuarter3DGroups, makeFreeCityParkingBay, makeFreeCityStreetParking, freeCity, pedestrians, pedestrianHit, updatePedestrians, freeCityRampPads, recordCityParkingScore, freeCityLaneArrows, drawCarBody2D, makeCarGroup, online, handleOnlinePacket, awardOnlineScore, progress,
get freeParkingResultShown() { return freeParkingResultShown; },
traffic: () => traffic,
get levelIdx() { return levelIdx; },
get freeMode() { return freeMode; },
loadLevel, loadFreeMode, leaveFreeModeIfNeeded, stepPhysics, updateCamera, render, cam, cycleView, resumeFreeParking, moveCar,
get viewW() { return viewW; }, get viewH() { return viewH; }, get viewMode() { return viewMode; }, pointInScreenPolygon, freeBuildingCutawayAlpha, visibleFreeTileOffsets2D
};
}
})();
