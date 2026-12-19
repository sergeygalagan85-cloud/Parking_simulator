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
