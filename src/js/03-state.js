// 3. DOM И СОСТОЯНИЕ
const $ = (id) => document.getElementById(id);
const canvas = $('gameCanvas');
let ctx = canvas.getContext('2d');
let sparks = []; // искры при касании
const wheelCanvas = $('wheelCanvas');
const wctx = wheelCanvas.getContext('2d');
const dom = {
brandName: $('brandName'), trophies: $('trophies'), levelBtns: $('levelBtns'),
zoomVal: $('zoomVal'), btnZoomMode: $('btnZoomMode'), btnZoomIn: $('btnZoomIn'), btnZoomOut: $('btnZoomOut'),
btnView: $('btnView'), btnPaint: $('btnPaint'), paintSwatch: $('paintSwatch'),
btnGuides: $('btnGuides'), btnAutoCenter: $('btnAutoCenter'), btnSound: $('btnSound'),
btnNight: $('btnNight'), btnInvert: $('btnInvert'),
btnDiffEasy: $('btnDiffEasy'), btnDiffNormal: $('btnDiffNormal'), btnDiffHard: $('btnDiffHard'),
btnReset: $('btnReset'), btnRandom: $('btnRandom'), btnFree: $('btnFree'), btnTrophies: $('btnTrophies'),
btnSettings: $('btnSettings'), settingsMenu: $('settingsMenu'),
btnReplay: $('btnReplay'), btnNext: $('btnNext'), btnCloseTrophies: $('btnCloseTrophies'),
btnGas: $('btnGas'), btnRev: $('btnRev'), btnBrake: $('btnBrake'),
hudLevel: $('hudLevel'), hudGear: $('hudGear'), hudSpeed: $('hudSpeed'), hudWheel: $('hudWheel'),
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
