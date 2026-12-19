 // 1. КОНСТАНТЫ
 const VERSION = '__VERSION__';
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
 const ZOOM_MIN = 0.5, ZOOM_MAX = 3;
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
 const CAM3 = { chase: { D: 420, H: 240 }, high: { D: 340, H: 560 } };
 const PAINTS = ['#0284c7', '#dc2626', '#16a34a', '#e2e8f0', '#f59e0b'];
 const ACHIEVEMENTS = [
 { id: 'first', name: 'Первая парковка', desc: 'Пройти уровень 1' },
 { id: 'idealist', name: 'Идеалист', desc: '0 касаний на 3 уровнях' },
 { id: 'parallel_master', name: 'Мастер параллельной', desc: 'Уровни 1 и 4 на S' },
 { id: 'fast', name: 'Быстрее 15 с', desc: 'Припарковаться за 15 с' },
 { id: 'center', name: 'Точно в центр', desc: 'Точность 100%' },
 { id: 'no_maneuvers', name: 'Без манёвров', desc: '0 манёвров D↔R' }
 ];
