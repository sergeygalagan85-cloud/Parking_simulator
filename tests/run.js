// Запуск: node tests/run.js
// Собирает игру во временную папку и проверяет физику, трафик, парковку и свободный режим.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const os = require('os');
const { loadGame } = require('./harness');

const outDir = path.join(os.tmpdir(), 'c5_parking_test_build');
execFileSync(process.execPath, [path.join(__dirname, '..', 'build', 'build.js'), outDir], { stdio: 'pipe' });
const game = loadGame(path.join(outDir, 'index.html'));
const { LEVELS, runtime, state, keys, CAR, PPM } = game;
const DT = 1 / 60;
function rectCornersOf(r) { return [[r.x - r.w/2, r.y - r.h/2], [r.x + r.w/2, r.y - r.h/2], [r.x + r.w/2, r.y + r.h/2], [r.x - r.w/2, r.y + r.h/2]].map(([x, y]) => { const c = Math.cos(r.angle), s = Math.sin(r.angle); const dx = x - r.x, dy = y - r.y; return [r.x + dx * c - dy * s, r.y + dx * s + dy * c]; }); }
function polygonsOverlap(a, b) {
  for (const poly of [a, b]) for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const axis = [-(q[1] - p[1]), q[0] - p[0]];
    const project = points => points.map(v => v[0] * axis[0] + v[1] * axis[1]);
    const pa = project(a), pb = project(b);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
  }
  return true;
}
function carCornersOf(st) { const hl = CAR.length/2, hw = CAR.width/2, c = Math.cos(st.angle), s = Math.sin(st.angle); return [[hl,hw],[hl,-hw],[-hl,-hw],[-hl,hw]].map(([x,y]) => [st.x + x*c - y*s, st.y + x*s + y*c]); }
let failed = 0;
function test(name, fn) {
  try { fn(); console.log('  ок   ', name); }
  catch (e) { failed++; console.log('  ОШИБКА', name, '\n         ', e.message); }
}
function simulate(seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) game.stepPhysics(DT); }
function distToPolyline(px, py, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dy = b[1] - a[1]; const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len2));
    best = Math.min(best, Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t));
  }
  return best;
}

console.log('Игра загружена, уровней:', LEVELS.length);

test('в сборке 7 обычных уровней и CAMPAIGN_COUNT совпадает', () => {
  assert.strictEqual(game.CAMPAIGN_COUNT, 7);
  assert.strictEqual(LEVELS.length, 7);
});

test('2D-рендер свободного города рисует только тайлы в пределах видимой области', () => {
  game.loadFreeMode();
  const original = { x: game.cam.x, y: game.cam.y, scale: game.cam.scale };
  for (const scale of [0.25, 0.6, 1, 2]) {
    game.cam.scale = scale;
    const tiles = game.visibleFreeTileOffsets2D();
    assert.ok(tiles.length > 0, 'видимая область не содержит ни одного тайла');
    assert.ok(tiles.length < 25, 'отрисовка по-прежнему перебирает все 25 тайлов');
    const centerX = Math.round(game.cam.x / 1280) * 1280;
    const centerY = Math.round(game.cam.y / 760) * 760;
    assert.ok(tiles.some(t => Math.abs(t.x-centerX)<=1280 && Math.abs(t.y-centerY)<=760),
      'рядом с камерой отсутствует копия города');
  }
  Object.assign(game.cam, original);
  game.leaveFreeModeIfNeeded();
});

test('прозрачность зданий одинакова по порогу и значению в 2D и 3D', () => {
  game.loadFreeMode();
  assert.strictEqual(game.freeBuildingCutawayAlpha(game.state.x,game.state.y),0.18,'рядом с игроком крыша должна быть прозрачной');
  assert.strictEqual(game.freeBuildingCutawayAlpha(game.state.x+260,game.state.y+260),1,'далеко от игрока здание должно быть непрозрачным');
  game.leaveFreeModeIfNeeded();
});

test('экранный hit-test корректно определяет точку внутри проекции парковочного места', () => {
  const polygon=[[10,10],[110,10],[110,60],[10,60]];
  assert.strictEqual(game.pointInScreenPolygon(50,30,polygon),true,'точка внутри полигона не распознана');
  assert.strictEqual(game.pointInScreenPolygon(150,30,polygon),false,'точка вне полигона ошибочно распознана');
});

test('свободный режим добавляет уровень и убирается обратно', () => {
  game.loadFreeMode();
  assert.strictEqual(LEVELS.length, 8);
  game.leaveFreeModeIfNeeded();
  assert.strictEqual(LEVELS.length, 7);
  assert.strictEqual(game.freeMode, false);
});

test('повторный вход в свободный режим не копит уровни', () => {
  game.leaveFreeModeIfNeeded(); game.loadFreeMode();
  game.leaveFreeModeIfNeeded(); game.loadFreeMode();
  game.leaveFreeModeIfNeeded();
  assert.strictEqual(LEVELS.length, 7);
});

test('у всех четырёх зебр есть тактильные понижения бордюра с обеих сторон', () => {
  game.loadFreeMode();
  const pads = game.freeCityRampPads();
  assert.strictEqual(pads.length, 8, 'ожидаются восемь подходов к четырём переходам');
  assert.strictEqual(pads.filter(p => p.axis === 'x').length, 4, 'четыре горизонтальных подхода');
  assert.strictEqual(pads.filter(p => p.axis === 'y').length, 4, 'четыре вертикальных подхода');
  for (const p of pads) {
    assert.ok(p.x2 > p.x1 && p.y2 > p.y1, 'площадка имеет положительный размер');
    assert.ok(p.axis === 'x' ? p.y2 - p.y1 === 18 : p.x2 - p.x1 === 18,
      'площадка должна занимать ширину тротуарного бордюра');
  }
  game.render();
  game.cycleView(); game.render();
  game.cycleView(); game.render();
  game.leaveFreeModeIfNeeded();
});

test('свободный город содержит здания, деревья и скамейки и рисуется в 2D/3D', () => {
  game.loadFreeMode();
  const types = game.freeCity.obstacles.reduce((acc, o) => {
    acc[o.type] = (acc[o.type] || 0) + 1;
    return acc;
  }, {});
  assert.ok(types.building >= 6, 'здания свободного города не найдены');
  assert.ok(types.tree >= 4, 'деревья свободного города не найдены');
  assert.strictEqual(types.bench, 4, 'ожидаются четыре скамейки во дворах');
  assert.ok(runtime[7].groups.filter(g => g.specs.some(p => p.color === '#bd8952')).length >= 4,
    '3D-модели скамеек не созданы');
  for (const want of [0, 1, 2]) {
    for (let k = 0; k < 3 && game.viewMode !== want; k++) game.cycleView();
    game.render();
  }
  game.leaveFreeModeIfNeeded();
});

test('парковка игрока переводит место из free в player, а после выезда — в bot', () => {
  game.loadFreeMode();
  const slot = game.freeCity.parkingSlots.find(s => s.status === 'free' && !s.occupied);
  assert.ok(slot, 'нет свободного парковочного места');
  assert.strictEqual(slot.w, 5.5 * PPM, 'длина места не соответствует белорусскому нормативному ориентиру 5,5 м');
  assert.strictEqual(slot.h, 2.5 * PPM, 'ширина места не соответствует белорусскому нормативу 2,5 м');
  assert.strictEqual(game.freeCity.parkingSlots.length, 6, 'ожидалось три учебных места в первом квартале и по одному в остальных');
  for (const s of game.freeCity.parkingSlots) {
    const c=Math.cos(s.angle||0),sn=Math.sin(s.angle||0),halfX=Math.abs(c)*s.w/2+Math.abs(sn)*s.h/2;
    if (s.x < 640) assert.ok(586 - (s.x + halfX) >= CAR.length / 2 - 1, 'парковочное место слева слишком близко к перекрёстку');
    else assert.ok((s.x - halfX) - 694 >= CAR.length / 2 - 1, 'парковочное место справа слишком близко к перекрёстку');
  }
  for (const [zone,expected] of [[0,3],[1,1],[2,1],[3,1]]) {
    const row=game.freeCity.parkingSlots.filter(s=>s.zone===zone);
    assert.strictEqual(row.length,expected,'неверное количество мест в квартале '+zone);
  }
  const prototype=game.freeCity.parkingSlots.filter(s=>s.zone===0);
  assert.strictEqual(Array.from(prototype, s => s.kind).sort().join(','),'parallel,parallel,perpendicular','в первом квартале должны быть разные типы парковки');
  const obstacles=game.freeCity.obstacles.filter(o=>(o.type==='building'||o.type==='bench')&&o.x<600&&o.y<400);
  for(const s of prototype){
    const c=Math.cos(s.angle||0),sn=Math.sin(s.angle||0),hx=Math.abs(c)*s.w/2+Math.abs(sn)*s.h/2,hy=Math.abs(sn)*s.w/2+Math.abs(c)*s.h/2;
    for(const o of obstacles){const ox=Math.abs(s.x-o.x),oy=Math.abs(s.y-o.y);assert.ok(ox>=hx+o.w/2||oy>=hy+o.h/2,'парковочное место пересекается с домом или скамейкой');}
  }
  Object.assign(state, { x: slot.x, y: slot.y, angle: slot.angle || 0, speed: 0 });
  for (let i = 0; i < 60; i++) game.stepPhysics(DT);
  assert.strictEqual(slot.status, 'player', 'место не перешло в состояние игрока');
  assert.strictEqual(slot.ownerName, 'Вы', 'результат не привязан к текущему игроку');
  assert.strictEqual(game.freeParkingResultShown, true, 'результат парковки не показан');
  assert.ok(Number.isFinite(slot.lastScore), 'оценка парковки не сохранена');
  const score = slot.lastScore;
  state.x = slot.x + 120; state.y = slot.y; state.speed = 0;
  game.stepPhysics(DT);
  assert.strictEqual(slot.status, 'player', 'бот появился до освобождения места кузовом');
  assert.strictEqual(slot.pendingBot, true, 'ожидание безопасного выезда не включено');
  state.x = slot.x + 190;
  game.stepPhysics(DT);
  assert.strictEqual(slot.status, 'bot', 'после полного выезда место не перешло к боту');
  assert.strictEqual(slot.occupied, true);
  assert.ok(slot.bot && slot.bot.parked, 'бот не создан на освобождённом месте');
  assert.ok(game.traffic().includes(slot.bot), 'бот не добавлен в городской трафик');
  assert.strictEqual(slot.lastScore, score, 'результат игрока потерялся после смены занятости');
  game.leaveFreeModeIfNeeded();
});

test('после результата городской парковки управление можно продолжить', () => {
  game.loadFreeMode();
  const slot = game.freeCity.parkingSlots.find(s => s.status === 'free' && !s.occupied);
  assert.ok(slot, 'нет свободного места');
  Object.assign(state, { x: slot.x, y: slot.y, angle: slot.angle || 0, speed: 0 });
  for (let i = 0; i < 60; i++) game.stepPhysics(DT);
  assert.strictEqual(game.freeParkingResultShown, true, 'результат парковки не показан');
  assert.strictEqual(state.won, false, 'городская парковка не должна завершать уровень');
  assert.strictEqual(game.resumeFreeParking(), true, 'не удалось закрыть результат и продолжить поездку');
  assert.strictEqual(game.freeParkingResultShown, false);
  keys.ArrowUp = true;
  simulate(1);
  keys.ArrowUp = false;
  assert.ok(Math.hypot(state.x-slot.x,state.y-slot.y)>8, 'машина осталась заблокированной после парковки');
  game.leaveFreeModeIfNeeded();
});

test('мультиплеер начисляет очки игроку один раз и синхронизирует счёт', () => {
  const online = game.online;
  Object.assign(online, {
    active: true, host: true, room: 'TESTROOM', id: 'host', winner: null,
    roundId: 7, scoreByPlayer: {}, scoreEvents: [], lastScoreEvent: null,
    players: { host: { name: 'Хозяин', won: false }, guest: { name: 'Алиса', won: false } }
  });
  const sent = [];
  const conn = { peer: 'guest', open: true, send: packet => sent.push(packet) };
  online.conns = [conn];
  const packet = { type: 'state', from: 'guest', state: { x: 10, y: 20, angle: 0, speed: 0, time: 12, won: true, score: 84 } };
  game.handleOnlinePacket(packet, conn);
  assert.strictEqual(online.scoreByPlayer.guest, 84, 'очки не начислены игроку');
  assert.strictEqual(online.lastScoreEvent.playerName, 'Алиса');
  assert.strictEqual(online.lastScoreEvent.score, 84);
  assert.ok(sent.some(p => p.type === 'snapshot' && p.scoreByPlayer.guest === 84), 'счёт не разослан участникам');
  game.handleOnlinePacket(packet, conn);
  assert.strictEqual(online.scoreByPlayer.guest, 84, 'повторный пакет начислил очки второй раз');
  online.active = false; online.host = false; online.conns = []; online.players = {};
});

test('детализированные модели машин отрисовывают сигналы без изменения габаритов', () => {
  const before = { length: CAR.length, width: CAR.width, wheelBase: CAR.wheelBase, trackWidth: CAR.trackWidth };
  game.drawCarBody2D(640, 380, CAR.length, CAR.width, 0, '#0284c7', true, 0.12, true, 1, true);
  game.drawCarBody2D(740, 380, CAR.length, CAR.width, Math.PI, '#dc2626', false, -0.1, true, -1, false);
  const model = game.makeCarGroup(640, 380, 0, '#0284c7', 0.1, true, 1, true);
  assert.ok(model.specs.length >= 15, '3D модель потеряла детали кузова/светотехники');
  assert.deepStrictEqual({ length: CAR.length, width: CAR.width, wheelBase: CAR.wheelBase, trackWidth: CAR.trackWidth }, before,
    'визуальные детали не должны менять физические габариты');
});

test('учебные парковочные места первого квартала имеют разные сценарии и не перекрывают друг друга', () => {
  game.loadFreeMode();
  const first = game.freeCity.parkingSlots.filter(s => s.zone === 0);
  assert.strictEqual(first.length, 3, 'в первом квартале должны быть три учебных места');
  assert.ok(first.some(s => s.kind === 'parallel'), 'нет параллельной парковки');
  assert.ok(first.some(s => s.kind === 'perpendicular'), 'нет перпендикулярной парковки');
  assert.ok(first.every(s => typeof s.instruction === 'string' && s.instruction.length > 35),
    'для каждого места нужна отдельная понятная инструкция');
  for (let i = 0; i < first.length; i++) for (let j = i + 1; j < first.length; j++) {
    assert.strictEqual(polygonsOverlap(rectCornersOf(first[i]), rectCornersOf(first[j])), false,
      'учебные парковочные места пересекаются: ' + i + ' и ' + j);
  }
  game.leaveFreeModeIfNeeded();
});

test('стыки прямых улиц сохраняют все границы полос, парковки, бордюров и тротуаров', () => {
  const first=game.makeFreeCityRoadSegment([0,0],[300,0]);
  const second=game.makeFreeCityRoadSegment([300,0],[700,0]);
  assert.strictEqual(first.startSection.length,second.startSection.length,'профиль поперечника должен иметь одинаковое число границ');
  assert.strictEqual(first.endSection.length,second.startSection.length);
  for(let i=0;i<first.endSection.length;i++){
    const a=first.endSection[i],b=second.startSection[i];
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<=1,'стык границы '+i+' разошёлся более чем на 1 px');
  }
  assert.strictEqual(first.sectionOffsets.length,first.startSection.length);
  assert.ok(first.sectionOffsets.every((v,i,arr)=>i===0||v>arr[i-1]),'границы поперечника должны быть уникальными и упорядоченными');
  assert.ok(Math.abs(first.startSection[0][1]+game.FREE_CITY_ROAD.fullWidth/2)<1e-6,'внешняя граница тротуара потеряна');
  assert.ok(Math.abs(first.startSection[first.startSection.length-1][1]-game.FREE_CITY_ROAD.fullWidth/2)<1e-6,'внешняя граница второго тротуара потеряна');
});
test('четырёхсторонний перекрёсток связывает четыре подхода и освобождает углы от парковки', () => {
  const center=[500,400],node=game.makeFreeCityIntersection(center,700,120,12);
  assert.strictEqual(node.roads.length,4,'должно быть четыре подхода');
  assert.strictEqual(node.corners.length,4,'должно быть четыре скруглённых угла');
  assert.strictEqual(node.crosswalks.length,4,'на каждом подходе должен быть переход');
  assert.strictEqual(node.parkingSetbacks.length,4,'на каждом подходе нужна зона запрета парковки');
  assert.strictEqual(node.carriagewayArms.length,2,'проезжая часть должна состоять из двух соединённых осевых направлений');
  for(const road of node.roads){
    assert.strictEqual(road.lanes.length,4,'на каждом подходе должно быть четыре полосы');
    assert.ok(Math.abs(road.length-700)<1e-6,'подход должен доходить до общей точки узла');
  }
  for(const corner of node.corners){
    assert.strictEqual(corner.arc.length,13,'угол должен быть непрерывно аппроксимирован');
    for(const p of corner.arc)assert.ok(Math.abs(Math.hypot(p[0]-corner.center[0],p[1]-corner.center[1])-120)<1e-6,'радиус бордюра не должен меняться');
  }
  assert.strictEqual(node.cornerProfiles.length,4,'нужны четыре комплекта угловых профилей');
  const offsets=[0,game.FREE_CITY_ROAD.parkingWidth,
    game.FREE_CITY_ROAD.parkingWidth+game.FREE_CITY_ROAD.curbWidth,
    game.FREE_CITY_ROAD.parkingWidth+game.FREE_CITY_ROAD.curbWidth+game.FREE_CITY_ROAD.sidewalkWidth];
  const halfTotal=game.FREE_CITY_ROAD.fullWidth/2;
  const endpointChecks=[
    (p,d)=>Math.abs(p[1]-(center[1]-node.carriagewayHalfWidth-d))<1e-6,
    (p,d)=>Math.abs(p[0]-(center[0]+node.carriagewayHalfWidth+d))<1e-6
  ];
  for(let i=0;i<node.cornerProfiles.length;i++){
    const profile=node.cornerProfiles[i];
    assert.strictEqual(profile.layers.length,4,profile.id+': не хватает слоёв угла');
    for(let j=0;j<profile.layers.length;j++){
      const layer=profile.layers[j],d=offsets[j];
      assert.strictEqual(layer.points.length,node.corners[i].arc.length,profile.id+': число точек дуги изменилось');
      for(const p of layer.points)
        assert.ok(Math.abs(Math.hypot(p[0]-layer.center[0],p[1]-layer.center[1] )-(120-d))<1e-6,
          profile.id+': радиус слоя должен уменьшаться на ширину профиля');
      const [startCheck,endCheck]=[
        i===0?endpointChecks[0]:i===1?(p=>Math.abs(p[0]-(center[0]-node.carriagewayHalfWidth-d))<1e-6):
        i===2?(p=>Math.abs(p[1]-(center[1]+node.carriagewayHalfWidth+d))<1e-6):
        (p=>Math.abs(p[0]-(center[0]+node.carriagewayHalfWidth+d))<1e-6),
        i===0?endpointChecks[1]:i===1?(p=>Math.abs(p[1]-(center[1]-node.carriagewayHalfWidth-d))<1e-6):
        i===2?(p=>Math.abs(p[0]-(center[0]-node.carriagewayHalfWidth-d))<1e-6):
        (p=>Math.abs(p[1]-(center[1]+node.carriagewayHalfWidth+d))<1e-6)
      ];
      assert.ok(startCheck(layer.start,d),profile.id+': начало угловой кромки не стыкуется с прямым подходом');
      assert.ok(endCheck(layer.end,d),profile.id+': конец угловой кромки не стыкуется с прямым подходом');
    }
  }
  assert.ok(Math.abs(offsets[3]-(halfTotal-node.carriagewayHalfWidth))<1e-6,
    'внешняя угловая кромка должна доходить до края тротуара');
  const half=node.carriagewayHalfWidth;
  const bounds=poly=>({minX:Math.min(...poly.map(p=>p[0])),maxX:Math.max(...poly.map(p=>p[0])),minY:Math.min(...poly.map(p=>p[1])),maxY:Math.max(...poly.map(p=>p[1]))});
  const zones=Object.fromEntries(node.parkingSetbacks.map(z=>[z.id,bounds(z.polygon)]));
  assert.ok(zones.north.maxY<center[1]-half,'северная запретная зона не должна заходить в перекрёсток');
  assert.ok(zones.east.minX>center[0]+half,'восточная запретная зона не должна заходить в перекрёсток');
  assert.ok(zones.south.minY>center[1]+half,'южная запретная зона не должна заходить в перекрёсток');
  assert.ok(zones.west.maxX<center[0]-half,'западная запретная зона не должна заходить в перекрёсток');
  assert.ok(node.crosswalks.every(w=>w.depth===48),'ширина переходов должна быть единой');
  assert.throws(()=>game.makeFreeCityIntersection(center,100,120),/Длина подхода/,'слишком короткий подход должен отклоняться');
});
test('каждая сторона четырёх улиц квартала получает параллельные места в парковочной полосе', () => {
 const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
 for(const road of quarter.roads){
  assert.strictEqual(road.parkingBays.length,road.id==='west'?7:8,road.id+': створ въезда должен резервировать одно место на западной стороне');
  if(road.id==='west')assert.strictEqual(road.parkingBays.filter(b=>b.side===-1).length,3,'на западной стороне улицы одно место уступает въезду');
  const g=road.geometry,ux=(g.end[0]-g.start[0])/g.length,uy=(g.end[1]-g.start[1])/g.length;
  const nx=-uy,ny=ux,half=game.FREE_CITY_ROAD.parkingWidth/2;
  for(const bay of road.parkingBays){
   assert.strictEqual(bay.kind,'parallel');
   const roadSide=bay.side>0?[bay.slot[0],bay.slot[1]]:[bay.slot[3],bay.slot[2]];
   assert.strictEqual(bay.entryEdge.length,2,road.id+': линия въезда должна иметь две точки');
   for(let p=0;p<2;p++)for(let axis=0;axis<2;axis++)assert.ok(Math.abs(bay.entryEdge[p][axis]-roadSide[p][axis])<1e-8,road.id+': въезд должен смотреть к проезжей части');
   assert.ok(bay.instruction.includes('Параллельно'));
   for(const p of bay.slot){
    const rel=[p[0]-g.start[0],p[1]-g.start[1]],along=rel[0]*ux+rel[1]*uy,across=rel[0]*nx+rel[1]*ny;
    assert.ok(along>0&&along<g.length,'место выступает за прямой участок '+bay.id);
    assert.ok(Math.abs(Math.abs(across)-(game.FREE_CITY_ROAD.carriagewayWidth/2+game.FREE_CITY_ROAD.parkingWidth/2))<=half+1e-5,
      'место не помещается в парковочной полосе '+bay.id);
   }
  }
 }
 const short={id:'short',start:[0,0],end:[100,0]};
 assert.throws(()=>game.makeFreeCityStreetParking(short,2),/слишком короткий/);
});
test('учебные парковочные карманы имеют разные габариты, въезд и манёвровую зону', () => {
  const scale=PPM;
  const cases=[
    ['parallel',0,5.5,2.5],
    ['perpendicular',0,2.5,5.5],
    ['angled',Math.PI/3,5.5,2.5]
  ];
  for(const [kind,angle,width,depth] of cases){
    const bay=game.makeFreeCityParkingBay([100,200],kind,angle);
    assert.strictEqual(bay.kind,kind);
    assert.strictEqual(bay.width,width*scale,kind+': неверная ширина места');
    assert.strictEqual(bay.depth,depth*scale,kind+': неверная глубина места');
    assert.strictEqual(bay.slot.length,4,kind+': место должно быть четырёхугольником');
    assert.strictEqual(bay.entryEdge.length,2,kind+': не определена сторона въезда');
    assert.strictEqual(bay.maneuverAisle.length,4,kind+': не определена зона манёвра');
    assert.ok(bay.instruction.length>30,kind+': отсутствует подсказка игроку');
    const area=poly=>Math.abs(poly.reduce((sum,p,i)=>sum+p[0]*poly[(i+1)%poly.length][1]-poly[(i+1)%poly.length][0]*p[1],0))/2;
    assert.ok(Math.abs(area(bay.slot)-width*depth*scale*scale)<1e-5,kind+': площадь места искажена поворотом');
    assert.ok(Math.abs(area(bay.maneuverAisle)-5.5*5.5*scale*scale)<1e-5,kind+': площадь манёвровой зоны неверна');
    assert.ok(bay.maneuverAisle.every(p=>p.every(Number.isFinite)),kind+': координаты манёвровой зоны некорректны');
  }
  assert.throws(()=>game.makeFreeCityParkingBay([0,0],'unknown',0),/Неизвестный тип/);
  assert.throws(()=>game.makeFreeCityParkingBay([0,0],'parallel',NaN),/Угол парковки/);
});
test('прототип одного квартала соединяет четыре перекрёстка непрерывными улицами', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  assert.strictEqual(quarter.nodes.length,4,'у квартала должны быть четыре угловых узла');
  assert.strictEqual(quarter.roads.length,4,'у квартала должны быть четыре соединяющих улицы');
  assert.strictEqual(quarter.joins.length,8,'каждый прямой участок должен соединяться с двумя узлами');
  assert.ok(quarter.block.width>1800&&quarter.block.height>1600,'внутренняя площадь квартала неожиданно мала');
  const key=p=>p.map(v=>Math.round(v*1e6)/1e6).join(',');
  for(const join of quarter.joins){
    assert.strictEqual(join.segmentSection.length,join.nodeSection.length,'разное число точек поперечника: '+join.road+'/'+join.node);
    const segment=join.segmentSection.map(key).sort().join('|');
    const node=join.nodeSection.map(key).sort().join('|');
    assert.strictEqual(segment,node,'стык улицы с перекрёстком имеет разрыв или смещение: '+join.road+'/'+join.node);
  }
  for(const road of quarter.roads){
    assert.strictEqual(road.geometry.lanes.length,4,road.id+': требуется две полосы в каждом направлении');
    assert.strictEqual(road.geometry.parkingStrips.length,2,road.id+': парковочные полосы должны быть с обеих сторон');
    assert.ok(road.geometry.length>=1000,road.id+': прямой участок слишком короткий для квартала');
  }
  for(const node of quarter.nodes){
    assert.strictEqual(node.geometry.roads.length,4,node.id+': перекрёсток должен иметь четыре подхода');
    assert.strictEqual(node.geometry.cornerProfiles.length,4,node.id+': не хватает профилей скругления');
  }
  assert.throws(()=>game.makeFreeCityQuarterPrototype([0,0],1000,1000,600,120),/Размер квартала/,
    'нельзя создавать квартал без места для прямых соединений');
});

test('аудит проверяет все восемь швов квартала и обнаруживает смещение любой границы', () => {
  for(const origin of [[100,200],[-850,-420]]){
    const quarter=game.makeFreeCityQuarterPrototype(origin,2400,2200,600,120);
    const audit=game.makeFreeCityQuarterJoinAudit(quarter);
    assert.strictEqual(audit.passed,true,'швы квартала не прошли геометрический аудит: '+JSON.stringify(audit.errors));
    assert.strictEqual(audit.checkedJoins,8,'должны проверяться все четыре угла с двух сторон');
    assert.ok(audit.joins.every(join=>join.profilePoints>=10&&join.maxError<=.01&&join.offsetError<=.01),
      'каждая граница профиля должна совпадать без щелей и ступенек');
  }
  const broken=game.makeFreeCityQuarterPrototype([0,0],2400,2200,600,120);
  broken.roads[0].geometry.startSection=broken.roads[0].geometry.startSection.map((p,i)=>i===0?[p[0]+2,p[1]]:p);
  const audit=game.makeFreeCityQuarterJoinAudit(broken);
  assert.strictEqual(audit.passed,false,'аудит должен выявить искусственно внесённый разрыв');
  assert.ok(audit.errors.length>0,'аудит должен вернуть понятный список проблемных швов');
});

test('внутренняя планировка квартала сохраняет здания вне пешеходных осей и площади', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  const plan=quarter.interior;
  assert.strictEqual(plan.buildings.length,4,'ожидаются четыре корпуса по периметру двора');
  assert.strictEqual(plan.pedestrianLoop.length,4,'пешеходное кольцо должно замыкаться четырьмя сторонами');
  assert.strictEqual(plan.pedestrianSpines.length,2,'нужны продольная и поперечная пешеходные оси');
  const rect=b=>[[b.x-b.w/2,b.y-b.h/2],[b.x+b.w/2,b.y-b.h/2],[b.x+b.w/2,b.y+b.h/2],[b.x-b.w/2,b.y+b.h/2]];
  const buildings=plan.buildings;
  for(let i=0;i<buildings.length;i++){
    const b=buildings[i],p=rect(b);
    assert.ok(p.every(([x,y])=>x>quarter.block.left&&x<quarter.block.right&&y>quarter.block.top&&y<quarter.block.bottom),
      b.id+': корпус выходит за границы квартала');
    assert.strictEqual(polygonsOverlap(p,rect(plan.publicSpace)),false,b.id+': корпус перекрывает центральную площадь');
    for(let j=i+1;j<buildings.length;j++)
      assert.strictEqual(polygonsOverlap(p,rect(buildings[j])),false,b.id+' пересекается с '+buildings[j].id);
  }
  for(const spine of plan.pedestrianSpines){
    for(const b of buildings){
      const p=rect(b),a=spine[0],z=spine[1];
      if(Math.abs(a[1]-z[1])<1e-6){
        assert.ok(a[1]<=p[1][1]||a[1]>=p[2][1],b.id+': горизонтальный проход пересекает корпус');
      }else{
        assert.ok(a[0]<=p[0][0]||a[0]>=p[1][0],b.id+': вертикальный проход пересекает корпус');
      }
    }
  }
  for(const [x,y] of plan.pedestrianLoop)
    assert.ok(x>quarter.block.left&&x<quarter.block.right&&y>quarter.block.top&&y<quarter.block.bottom,
      'пешеходное кольцо выходит за внутреннюю границу квартала');
  const cx=quarter.block.center[0],cy=quarter.block.center[1],clearance=24;
  for(const b of buildings){
    assert.ok(Math.abs(b.x-cx)-b.w/2>=clearance,b.id+': нет безопасного зазора до продольной пешеходной оси');
    assert.ok(Math.abs(b.y-cy)-b.h/2>=clearance,b.id+': нет безопасного зазора до поперечной пешеходной оси');
    const loopGap=Math.min(Math.abs(b.x-plan.pedestrianLoop[0][0])-b.w/2,Math.abs(b.x-plan.pedestrianLoop[1][0])-b.w/2,
      Math.abs(b.y-plan.pedestrianLoop[0][1])-b.h/2,Math.abs(b.y-plan.pedestrianLoop[2][1])-b.h/2);
    assert.ok(loopGap>=clearance,b.id+': корпус слишком близко к пешеходному кольцу');
    const squareGapX=Math.abs(b.x-plan.publicSpace.x)-(b.w+plan.publicSpace.w)/2;
    const squareGapY=Math.abs(b.y-plan.publicSpace.y)-(b.h+plan.publicSpace.h)/2;
    assert.ok(Math.max(squareGapX,squareGapY)>=clearance,b.id+': нет прохода между корпусом и площадью');
  }
});

 
test('дворовая перпендикулярная парковка имеет свободный манёвр и отдельный въезд через переход', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  const plan=quarter.interior, court=plan.parkingCourts[0];
  assert.ok(court,'должен быть создан первый учебный парковочный карман');
  assert.strictEqual(court.kind,'perpendicular');
  assert.strictEqual(court.bay.kind,'perpendicular');
  assert.strictEqual(court.bay.width,60);
  assert.strictEqual(court.bay.depth,132);
  const rect=b=>[[b.x-b.w/2,b.y-b.h/2],[b.x+b.w/2,b.y-b.h/2],[b.x+b.w/2,b.y+b.h/2],[b.x-b.w/2,b.y+b.h/2]];
  const obstacles=plan.buildings.map(rect).concat([rect(plan.publicSpace)]);
  for(const name of ['slot','maneuverAisle','accessPath','streetApron']){
    const polygon=name==='slot'?court.bay.slot:court[name];
    assert.strictEqual(polygon.length,4,name+': ожидается четырёхугольник');
    for(const obstacle of obstacles)
      assert.strictEqual(polygonsOverlap(polygon,obstacle),false,name+': пересечение с корпусом/площадью');
  }
  const crossing=court.pedestrianCrossing;
  assert.ok(crossing.kind==='raised-crossing','въезд должен иметь обозначенный приподнятый переход');
  assert.ok(crossing.width>=5.5*PPM,'переход должен перекрывать всю ширину въезда');
  const accessY=[...court.accessPath.map(p=>p[1])];
  assert.ok(crossing.center[1]>Math.min(...accessY)&&crossing.center[1]<Math.max(...accessY),
    'ось пешеходного перехода должна проходить внутри ширины въезда');
  assert.ok(Math.abs(crossing.center[0]-plan.pedestrianLoop[0][0])<1e-6,
    'переход должен пересекать пешеходное кольцо перпендикулярно въезду');
  assert.ok(Math.abs(crossing.width-(Math.max(...accessY)-Math.min(...accessY)))<1e-6,
    'ширина перехода должна совпадать с шириной въездного коридора');
  const access=court.accessPath;
  const minX=Math.min(...access.map(p=>p[0])),maxX=Math.max(...access.map(p=>p[0]));
  const loopX=plan.pedestrianLoop[0][0];
  assert.ok(minX<loopX&&maxX>loopX,'въезд должен явно пересекать западное пешеходное кольцо');
  const west=quarter.roads.find(r=>r.id==='west').geometry;
  assert.ok(crossing.center[1]>west.start[1]&&crossing.center[1]<west.end[1],
    'въезд должен выходить на прямой участок западной улицы, а не в перекрёсток');
  assert.ok(Math.abs(access[0][0]-quarter.block.left)<1e-6,
    'въезд должен начинаться от внутреннего края тротуара');
  const apron=court.streetApron;
  assert.ok(Math.abs(Math.max(...apron.map(p=>p[0]))-quarter.block.left)<1e-6,
    'уличный въезд должен стыковаться с внутренним въездным коридором');
  const westRoad=quarter.roads.find(r=>r.id==='west');
  const carriagewayEdge=Math.max(...westRoad.geometry.carriageway.map(p=>p[0]));
  assert.ok(Math.abs(Math.min(...apron.map(p=>p[0]))-carriagewayEdge)<1e-6,
    'апрон должен начинаться точно от края проезжей части без разрыва');
  for(const bay of westRoad.parkingBays)
    assert.strictEqual(polygonsOverlap(bay.slot,apron),false,'уличное парковочное место перекрывает въезд');
  const aisle=court.maneuverAisle;
  const aisleMinX=Math.min(...aisle.map(p=>p[0]));
  const aisleMinY=Math.min(...aisle.map(p=>p[1])),aisleMaxY=Math.max(...aisle.map(p=>p[1]));
  assert.ok(Math.abs(maxX-aisleMinX)<1e-6,'коридор должен стыковаться с боковой гранью манёвровой зоны');
  assert.ok(Math.abs(Math.min(...access.map(p=>p[1]))-aisleMinY)<1e-6&&
    Math.abs(Math.max(...access.map(p=>p[1]))-aisleMaxY)<1e-6,
    'ширина подъезда должна совпадать с шириной манёвровой зоны');
  assert.ok(court.instruction.includes('Перпендикулярно'),'нет инструкции для выбранного типа парковки');
});

test('граф перекрёстка создаёт допустимые траектории по правостороннему движению', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  const node=quarter.nodes[0];
  const graph=game.makeFreeCityIntersectionTrafficGraph(node);
  assert.strictEqual(graph.routes.length,16,'четыре подхода по четыре допустимых маршрута');
  assert.ok(graph.conflictPairs.length>0,'не найдены конфликтные пары траекторий');
  assert.ok(graph.crosswalkConflicts.length>0,'не найдены конфликты с пешеходными переходами');
  const phaseRoutes=graph.phases.flat();
  assert.strictEqual(phaseRoutes.length,graph.routes.length,'фазы должны покрывать все маршруты');
  assert.strictEqual(new Set(phaseRoutes).size,graph.routes.length,'маршрут не должен дублироваться между фазами');
  for(const phase of graph.phases){
    for(let i=0;i<phase.length;i++)for(let j=i+1;j<phase.length;j++){
      const pair=[phase[i],phase[j]].sort().join('|');
      assert.ok(!graph.conflictPairs.some(c=>c.id===pair),'конфликтующие маршруты попали в одну фазу');
    }
  }
  assert.strictEqual(graph.pedestrianPhase.vehicleRouteIds.length,0,
    'пешеходная фаза должна блокировать все автомобильные маршруты');
  assert.strictEqual(graph.pedestrianPhase.crossingIds.length,4,
    'пешеходная фаза должна включать все четыре перехода');
  assert.strictEqual(new Set(graph.conflictPairs.map(p=>p.id)).size,graph.conflictPairs.length,
    'конфликты должны быть уникальными');
  for(const conflict of graph.conflictPairs){
    assert.ok(graph.routes.some(r=>r.id===conflict.routeA),'первый маршрут конфликта не существует');
    assert.ok(graph.routes.some(r=>r.id===conflict.routeB),'второй маршрут конфликта не существует');
    assert.ok(conflict.distance<graph.conflictDistance,'конфликт превышает заданный порог');
  }
  for(const approach of ['north','east','south','west'])for(const lane of ['inner','outer']){
    const sameLane=graph.routes.filter(r=>r.fromApproach===approach&&r.lane===lane);
    const pairId=[sameLane[0].id,sameLane[1].id].sort().join('|');
    assert.ok(graph.conflictPairs.some(p=>p.id===pairId),
      'две траектории из одной входящей полосы должны конфликтовать');
  }
  const expected={
    north:{right:'west',left:'east',straight:'south'},
    east:{right:'north',left:'south',straight:'west'},
    south:{right:'east',left:'west',straight:'north'},
    west:{right:'south',left:'north',straight:'east'}
  };
  for(const approach of Object.keys(expected)){
    const routes=graph.routes.filter(r=>r.fromApproach===approach);
    assert.strictEqual(routes.length,4,'у каждого подхода должно быть четыре маршрута');
    assert.strictEqual(routes.filter(r=>r.lane==='inner').map(r=>r.movement).sort().join(','),'left,straight');
    assert.strictEqual(routes.filter(r=>r.lane==='outer').map(r=>r.movement).sort().join(','),'right,straight');
    for(const route of routes){
      assert.strictEqual(route.toApproach,expected[approach][route.movement],
        'траектория должна выходить на правильную улицу');
      const routeCrossingRecords=graph.crosswalkConflicts.filter(c=>c.routeId===route.id);
      const routeCrossings=routeCrossingRecords.map(c=>c.crossingId);
      assert.ok(routeCrossingRecords.every(c=>c.clearance<=route.vehicleEnvelope.radius+1e-6),
        'пешеходный конфликт должен учитывать ширину кузова, а не только центральную линию');
      assert.ok(routeCrossings.includes(node.id+'-'+approach),
        'маршрут не учитывает пешеходный переход на входе');
      assert.ok(routeCrossings.includes(node.id+'-'+route.toApproach),
        'маршрут не учитывает пешеходный переход на выходе');
      const incoming=approach==='north'?[0,1]:approach==='south'?[0,-1]:
        approach==='east'?[-1,0]:[1,0];
      const inRight=[-incoming[1],incoming[0]];
      const outgoing=route.toApproach==='north'?[0,-1]:route.toApproach==='south'?[0,1]:
        route.toApproach==='east'?[1,0]:[-1,0];
      const outRight=[-outgoing[1],outgoing[0]];
      const startOffset=(route.points[0][0]-node.center[0])*inRight[0]+
        (route.points[0][1]-node.center[1])*inRight[1];
      const endOffset=(route.points[route.points.length-1][0]-node.center[0])*outRight[0]+
        (route.points[route.points.length-1][1]-node.center[1])*outRight[1];
      assert.ok(Math.abs(startOffset-route.incomingOffset)<1e-6,'старт не лежит на оси входящей полосы');
      assert.ok(Math.abs(endOffset-route.outgoingOffset)<1e-6,'выход не лежит на оси нужной полосы');
      assert.ok(route.points.length>=2,'у маршрута должны быть точки');
      assert.ok(route.points.every(p=>p.every(Number.isFinite)),'маршрут содержит нечисловую координату');
      assert.ok(route.vehicleEnvelope,'для маршрута должна быть рассчитана огибающая автомобиля');
      assert.ok(Math.abs(route.vehicleEnvelope.width-2.4*PPM)<1e-6,
        'огибающая должна включать ширину кузова и боковой запас');
      assert.ok(route.vehicleEnvelope.width>=game.CAR.width+.5*PPM,
        'огибающая должна быть шире кузова минимум на 0,5 м для бокового запаса');
      assert.strictEqual(route.vehicleEnvelope.joints.length,route.points.length,
        'каждая точка маршрута должна иметь закруглённую зону огибающей');
      assert.ok(route.vehicleEnvelope.segments.length>=1,'огибающая не содержит сегментов');
      for(const segment of route.vehicleEnvelope.segments){
        assert.strictEqual(segment.polygon.length,4,'огибающая сегмента должна быть четырёхугольником');
        assert.ok(segment.polygon.every(p=>p.every(Number.isFinite)),'огибающая содержит нечисловую координату');
      }
      for(let i=0;i<route.points.length;i++){
        const joint=route.vehicleEnvelope.joints[i];
        assert.strictEqual(joint.center,route.points[i],'стык огибающей должен ссылаться на точку маршрута');
        assert.ok(Math.abs(joint.radius-1.2*PPM)<1e-6,'неверный радиус огибающей кузова');
      }
      if(route.movement==='straight'){
        assert.strictEqual(route.turnRadius,0,'прямой маршрут не должен иметь радиус поворота');
        assert.strictEqual(route.arcPoints.length,0,'прямой маршрут не должен содержать дугу');
      }else{
        assert.strictEqual(route.arcPoints.length,9,'дуга должна иметь девять контрольных точек');
        assert.ok(route.turnRadius>=game.MIN_TURN_R,'радиус поворота меньше минимума, заложенного в физику автомобиля');
        for(const p of route.arcPoints){
          const radius=Math.hypot(p[0]-route.turnCenter[0],p[1]-route.turnCenter[1]);
          assert.ok(Math.abs(radius-route.turnRadius)<1e-5,'дуга не сохраняет постоянный радиус');
        }
        const first=route.arcPoints[1],start=route.arcPoints[0];
        const last=route.arcPoints[8],before=route.arcPoints[7];
        assert.ok((first[0]-start[0])*incoming[0]+(first[1]-start[1])*incoming[1]>0,
          'дуга должна начинаться по касательной входящей полосы');
        assert.ok((last[0]-before[0])*outgoing[0]+(last[1]-before[1])*outgoing[1]>0,
          'дуга должна завершаться по касательной выходящей полосы');
        const connectorIn=[start[0]-route.points[0][0],start[1]-route.points[0][1]];
        const connectorOut=[route.points[route.points.length-1][0]-last[0],
          route.points[route.points.length-1][1]-last[1]];
        assert.ok(Math.abs(connectorIn[0]*incoming[1]-connectorIn[1]*incoming[0])<1e-5,
          'подвод к дуге должен оставаться на оси входящей полосы');
        assert.ok(Math.abs(connectorOut[0]*outgoing[1]-connectorOut[1]*outgoing[0])<1e-5,
          'выход с дуги должен оставаться на оси исходящей полосы');
        const startRadius=Math.hypot(start[0]-route.turnCenter[0],start[1]-route.turnCenter[1]);
        const endRadius=Math.hypot(last[0]-route.turnCenter[0],last[1]-route.turnCenter[1]);
        assert.ok(Math.abs(startRadius-route.turnRadius)<1e-5&&Math.abs(endRadius-route.turnRadius)<1e-5,
          'касательные точки должны лежать на окружности радиуса поворота');
      }
    }
  }
});

test('польский taryfikator: превышение скорости возвращает правильный штраф и punkty karne',()=>{
 const cases=[[50,50,null],[51,50,50],[60,50,50],[61,50,100],[65,50,100],[66,50,200],[70,50,200],[71,50,300],[75,50,300],[76,50,400],[80,50,400],[81,50,800],[90,50,800],[91,50,1000],[100,50,1000],[101,50,1500],[110,50,1500],[111,50,2000],[120,50,2000],[121,50,2500]];
 for(const [speed,limit,fine] of cases){const result=game.getPolishSpeedingFine(speed,limit);assert.strictEqual(result?result.finePLN:null,fine,'speed='+speed);}
 assert.strictEqual(game.getPolishSpeedingFine(61,50).points,2);assert.strictEqual(game.getPolishSpeedingFine(121,50).points,15);
 assert.strictEqual(game.getPolishSpeedingFine(30,50),null);assert.strictEqual(game.getPolishSpeedingFine(NaN,50),null);
 const pedestrianFine=game.getPolishPedestrianCollisionFine();assert.strictEqual(pedestrianFine.finePLN,1500);assert.strictEqual(pedestrianFine.points,15);
 assert.strictEqual(game.getPolishSpeedingFine(90,50).points,9);
 let episode=null;
 let result=game.updatePolishSpeedingEpisode(episode,61,50);episode=result.episode;
 assert.strictEqual(result.ticket,null);assert.strictEqual(episode.points,2);
 result=game.updatePolishSpeedingEpisode(episode,82,50);episode=result.episode;
 assert.strictEqual(result.ticket,null);assert.strictEqual(episode.points,9);
 result=game.updatePolishSpeedingEpisode(episode,50,50);
 assert.strictEqual(result.episode,null);assert.strictEqual(result.ticket.points,9);
 result=game.updatePolishSpeedingEpisode(null,50,50);
 assert.strictEqual(result.ticket,null);
});

test('полицейский патруль вызывается один раз, получает цель и завершает арест со сбросом штрафных баллов',()=>{
 game.loadFreeMode();
 const bots=game.traffic();
 assert.ok(bots.length>0,'в свободном городе должны быть машины для патруля');
 assert.strictEqual(game.dispatchPolice('тестовый вызов'),true,'первый вызов должен отправить патруль');
 assert.strictEqual(game.policeDispatch.active,true);
 assert.ok(game.policeDispatch.target&&game.policeDispatch.target.police,'целевая машина должна получить полицейскую раскраску');
 assert.strictEqual(game.dispatchPolice('повторный вызов'),false,'повторный вызов не должен создавать второй патруль');
 game.progress.cityPenaltyPoints=12;
 game.finishPoliceArrest();
 assert.strictEqual(game.policeDispatch.active,false,'после ареста погоня должна завершиться');
 assert.strictEqual(game.progress.cityPenaltyPoints,0,'после ареста серия штрафных баллов должна сбрасываться');
 game.leaveFreeModeIfNeeded();
});
test('головки светофоров имеют четыре отдельных въезда и обращены к встречному потоку',()=>{
 const heads=game.freeCitySignalHeadLayout();
 assert.strictEqual(heads.length,4,'нужна отдельная головка для каждого въезда');
 assert.deepStrictEqual(Array.from(heads,h=>h.id),['west-entry','east-entry','north-entry','south-entry']);
 assert.strictEqual(new Set(heads.map(h=>h.id)).size,4,'идентификаторы въездов должны быть уникальными');
 for(const h of heads){
  assert.ok(Math.hypot(h.faceX,h.faceY)===1,'лицевая сторона должна иметь единичную нормаль');
  assert.ok(Math.hypot(h.arrowX,h.arrowY)===1,'стрелка должна иметь единичное направление');
  assert.strictEqual(h.faceX*h.arrowX+h.faceY*h.arrowY,-1,'лицевая сторона должна смотреть навстречу потоку');
  assert.ok(['horizontal','vertical'].includes(h.axis),'головка должна быть привязана к своей фазе');
 }
 const expected={ 'west-entry':[1,0], 'east-entry':[-1,0], 'north-entry':[0,1], 'south-entry':[0,-1] };
 for(const h of heads)assert.deepStrictEqual([h.arrowX,h.arrowY],expected[h.id],'стрелка не соответствует направлению въезда '+h.id);
});
test('лицевая панель светофора формируется в вертикальной плоскости перед водителем',()=>{
 const h=game.freeCitySignalHeadLayout()[0],p=game.freeCitySignalFacePolygon(h,65.5,5.9,17.5,4.5);
 assert.strictEqual(p.length,4);
 assert.ok(p.every(v=>v.length===3&&v.every(Number.isFinite)));
 assert.ok(p.every(v=>v[2]>=48&&v[2]<=83),'панель должна совпадать по высоте с корпусом светофора');
 for(const lampZ of [56,66,76])assert.ok(lampZ>=Math.min(...p.map(v=>v[2]))&&lampZ<=Math.max(...p.map(v=>v[2])),'панель должна закрывать линзу на высоте '+lampZ);
 const center=p.reduce((a,v)=>[a[0]+v[0]/4,a[1]+v[1]/4],[0,0]);
 assert.ok((center[0]-h.x)*h.faceX+(center[1]-h.y)*h.faceY>0,'панель должна быть вынесена на лицевую сторону');
});
test('светофоры действующего свободного города чередуют оси, жёлтый, all-red и пешеходную фазу',()=>{
 const c=game.makeActiveFreeCitySignalController();
 assert.strictEqual(c.cycleSeconds,32,'цикл включает две автофазы и 10-секундную пешеходную фазу');
 assert.deepStrictEqual(Array.from(c.phases,p=>p.axis),['horizontal','vertical']);
 assert.strictEqual(game.getActiveFreeCitySignalState(c,0).mode,'green');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,0).axis,'horizontal');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,8).mode,'yellow');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,10).mode,'all-red');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,11).mode,'green');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,11).axis,'vertical');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,19).mode,'yellow');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,21).mode,'all-red');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,22).mode,'pedestrian');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,22).mode,'pedestrian','после двух автофаз начинается пешеходная фаза');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,31).remainingSeconds,1,'пешеходная фаза длится 10 секунд');
 assert.strictEqual(game.getActiveFreeCitySignalState(c,32).axis,'horizontal','после 32 секунд цикл должен повторяться');
 assert.throws(()=>game.getActiveFreeCitySignalState(c,-1),/Некорректный/);
});
test('контроль красного сигнала срабатывает по переднему бамперу только в своей полосе',()=>{
 const detect=game.detectActiveFreeCityRedLightViolation;
 const red={mode:'all-red',axis:null};
 const eastPrev={x:460,y:380,angle:0},eastNext={x:480,y:380,angle:0};
 const crossing=detect(eastPrev,eastNext,red); assert.ok(crossing,'пересечение стоп-линии должно обнаруживаться'); assert.strictEqual(crossing.lineId,'west-entry'); assert.strictEqual(crossing.axis,'horizontal'); assert.strictEqual(crossing.direction,1);
 assert.strictEqual(detect({x:460,y:300,angle:0},{x:480,y:300,angle:0},red),null,'пересечение вне полосы не должно штрафоваться');
 assert.strictEqual(detect(eastPrev,{x:465,y:380,angle:0},red),null,'приближение без пересечения бампером не должно штрафоваться');
 assert.strictEqual(detect({x:1270,y:380,angle:0},{x:0,y:380,angle:0},red),null,'телепортация при зацикливании карты не должна считаться проездом');
 assert.strictEqual(detect({x:820,y:380,angle:Math.PI},{x:790,y:380,angle:Math.PI},red).lineId,'east-entry','встречное направление должно проверять свою стоп-линию');
 assert.strictEqual(detect({x:640,y:550,angle:-Math.PI/2},{x:640,y:530,angle:-Math.PI/2},red).lineId,'north-entry');
 assert.strictEqual(detect({x:640,y:210,angle:Math.PI/2},{x:640,y:230,angle:Math.PI/2},red).lineId,'south-entry');
 assert.strictEqual(detect(eastPrev,eastNext,{mode:'green',axis:'horizontal'}),null,'зелёный по направлению разрешает проезд');
 assert.strictEqual(detect(eastPrev,eastNext,{mode:'red',axis:null}).lineId,'west-entry','красный должен запрещать въезд');
 assert.strictEqual(detect(eastPrev,eastNext,{mode:'pedestrian',axis:null}).lineId,'west-entry','пешеходная фаза запрещает автомобильный въезд');
 assert.strictEqual(detect(eastPrev,eastNext,{mode:'yellow',axis:'horizontal'}),null,'жёлтый пока не штрафуется, чтобы избежать спорных случаев');
 assert.strictEqual(detect(eastPrev,eastNext,{mode:'green',axis:'vertical'}).axis,'horizontal','зелёный для пересекающего потока означает красный для горизонтального');
});

test('светофорный контроллер последовательно открывает безопасные автофазы и пешеходную фазу',()=>{
 const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
 const graph=game.makeFreeCityIntersectionTrafficGraph(quarter.nodes[0]);
 const controller=game.makeFreeCitySignalController(graph,8,6);
 assert.strictEqual(controller.cycleSeconds,graph.phases.length*8+6);
 const seen=[];
 graph.phases.forEach((phase,index)=>{
  const at=game.getFreeCitySignalState(controller,index*8);
  assert.strictEqual(at.mode,'vehicle');
  assert.strictEqual(at.phaseIndex,index);
  assert.deepStrictEqual(Array.from(at.allowedRouteIds),Array.from(phase));
  for(const conflict of graph.conflictPairs){
   assert.ok(!(at.allowedRouteIds.includes(conflict.routeA)&&at.allowedRouteIds.includes(conflict.routeB)),
    'в одной зелёной фазе не должны одновременно открываться конфликтующие маршруты');
  }
  assert.strictEqual(at.crossingIds.length,0,'пешеходы не должны получать зелёный одновременно с автомобилями');
  assert.strictEqual(game.getFreeCitySignalState(controller,index*8+4).remainingSeconds,4);
  seen.push(...at.allowedRouteIds);
 });
 assert.deepStrictEqual(seen.slice().sort(),Array.from(graph.routes,r=>r.id).sort(),
  'за цикл каждый автомобильный маршрут должен получить ровно одну фазу');
 const pedestrianAt=graph.phases.length*8;
 const pedestrian=game.getFreeCitySignalState(controller,pedestrianAt);
 assert.strictEqual(pedestrian.mode,'pedestrian');
 assert.strictEqual(pedestrian.phaseIndex,null);
 assert.deepStrictEqual(Array.from(pedestrian.allowedRouteIds),[]);
 assert.deepStrictEqual(Array.from(pedestrian.crossingIds),Array.from(graph.pedestrianPhase.crossingIds));
 assert.strictEqual(pedestrian.remainingSeconds,6);
 const wrapped=game.getFreeCitySignalState(controller,controller.cycleSeconds+0.5);
 assert.strictEqual(wrapped.mode,'vehicle');
 assert.strictEqual(wrapped.phaseIndex,0,'цикл должен повторяться без скачка');
 assert.ok(Math.abs(wrapped.remainingSeconds-7.5)<1e-9);
 assert.throws(()=>game.makeFreeCitySignalController(graph,0,6),/Длительность/);
 assert.throws(()=>game.getFreeCitySignalState(controller,-1),/Некорректный/);
});
test('все четыре перекрёстка квартала сохраняют касательные дуги для каждого направления', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  const vectors={north:[0,1],east:[-1,0],south:[0,-1],west:[1,0]};
  const exits={north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]};
  for(const node of quarter.nodes){
    const graph=game.makeFreeCityIntersectionTrafficGraph(node);
    assert.strictEqual(graph.routes.length,16,'каждый перекрёсток должен иметь 16 маршрутов');
    for(const route of graph.routes.filter(r=>r.movement!=='straight')){
      const incoming=vectors[route.fromApproach],outgoing=exits[route.toApproach];
      const arcStart=route.arcPoints[0],arcEnd=route.arcPoints[route.arcPoints.length-1];
      const startConnector=[arcStart[0]-route.points[0][0],arcStart[1]-route.points[0][1]];
      const endConnector=[route.points[route.points.length-1][0]-arcEnd[0],
        route.points[route.points.length-1][1]-arcEnd[1]];
      assert.ok(Math.abs(startConnector[0]*incoming[1]-startConnector[1]*incoming[0])<1e-5,
        node.id+': входной подвод не лежит на оси полосы');
      assert.ok(Math.abs(endConnector[0]*outgoing[1]-endConnector[1]*outgoing[0])<1e-5,
        node.id+': выходной отвод не лежит на оси полосы');
      for(const p of [arcStart,arcEnd]){
        assert.ok(Math.abs(Math.hypot(p[0]-route.turnCenter[0],p[1]-route.turnCenter[1])-route.turnRadius)<1e-5,
          node.id+': касательная точка ушла с окружности');
      }
    }
  }
});

test('preview двух соседних кварталов объединяет общую улицу и узлы без дубликатов', () => {
 const a=game.makeFreeCityQuarterPrototype([0,0],2400,2200,600,120);
 const b=game.makeFreeCityQuarterPrototype([2400,0],2400,2200,600,120);
 const world=game.makeFreeCityQuarterPreviewWorld([a,b]);
 assert.strictEqual(world.quarterCount,2);
 assert.strictEqual(world.sharedRoadCount,1,'общая граница должна содержать одну улицу, а не две копии');
 assert.strictEqual(world.sharedNodeCount,2,'два угловых узла общей границы должны объединиться');
 assert.strictEqual(world.roads.length,7,'две соседние сетки должны иметь семь уникальных участков улиц');
 assert.strictEqual(world.nodes.length,6,'две соседние сетки должны иметь шесть уникальных узлов');
 assert.strictEqual(world.trafficRoutes.length,96,'нужно убрать дублирующие маршруты узлов, но сохранить встречные направления');
 const roadKeys=world.roads.map(r=>{
  const p=[r.geometry.start,r.geometry.end].map(v=>v.map(n=>Math.round(n*1e4)/1e4).join(','));
  return p.sort().join('|');
 });
 assert.strictEqual(new Set(roadKeys).size,world.roads.length,'в preview остались дублирующиеся дороги');
 const nodeKeys=world.nodes.map(n=>n.center.map(v=>Math.round(v*1e4)/1e4).join(','));
 assert.strictEqual(new Set(nodeKeys).size,world.nodes.length,'в preview остались дублирующиеся узлы');
 assert.ok(world.surfaces.length>0&&world.markings.length>0&&world.crossings.length>0);
 assert.ok(world.bounds.right>world.bounds.left&&world.bounds.bottom>world.bounds.top);
});
test('2D preview рисует runtime квартала без изменения действующей карты', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  const world=game.makeFreeCityQuarterRuntime(quarter);
  let fills=0,strokes=0;
  const moves=[];
  const ctx={
    beginPath(){},moveTo(x,y){moves.push([x,y]);},lineTo(){},closePath(){},
    fill(){fills++;},stroke(){strokes++;}
  };
  const fit=game.makeFreeCityQuarterPreviewTransform(world,480,320,12);
  const fitLeft=fit.x+world.bounds.left*fit.scale,fitRight=fit.x+world.bounds.right*fit.scale;
  const fitTop=fit.y+world.bounds.top*fit.scale,fitBottom=fit.y+world.bounds.bottom*fit.scale;
  assert.ok(fitLeft>=12-1e-6&&fitTop>=12-1e-6&&fitRight<=468+1e-6&&fitBottom<=308+1e-6,
    'fit transform должен помещать весь квартал в viewport с заданным отступом');
  assert.ok(fit.scale>0&&fit.scale<=Math.min(456/(world.bounds.right-world.bounds.left),
    296/(world.bounds.bottom-world.bounds.top))+1e-6,'fit transform нарушает aspect ratio');
  assert.throws(()=>game.makeFreeCityQuarterPreviewTransform(world,100,100,50),/viewport/i,
    'fit transform должен отклонять невозможные отступы');
  const result=game.drawFreeCityQuarterPreview(ctx,world,{scale:.5,x:10,y:20,showTraffic:true,showVehicleEnvelopes:true});
  assert.strictEqual(result.surfaces,world.surfaces.length);
  assert.strictEqual(result.crossings,17);
  assert.strictEqual(result.buildings,4);
  assert.strictEqual(result.parkingSlots,32);
  assert.strictEqual(result.trafficRoutes,64,'debug preview должен показывать все траектории движения');
  assert.ok(fills>=world.surfaces.length+world.buildings.length,
    'не все поверхности и здания отрисованы');
  assert.ok(strokes>=world.markings.length+world.pedestrianRoutes.length+world.parkingSlots.length,
    'не вся разметка, пешеходные оси и парковочные контуры отрисованы');
  const first=world.surfaces[0].polygon[0];
  assert.ok(Math.abs(moves[0][0]-(10+first[0]*.5))<1e-6&&
    Math.abs(moves[0][1]-(20+first[1]*.5))<1e-6,
    'preview не применяет масштаб и смещение камеры');
  assert.throws(()=>game.drawFreeCityQuarterPreview(null,world),/preview/i,
    'renderer должен отклонять некорректный canvas-контекст');
});

test('3D adapter строит поверхности и здания из тех же полигонов runtime', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  const world=game.makeFreeCityQuarterRuntime(quarter);
  const scene=game.makeFreeCityQuarter3DGroups(world);
  assert.strictEqual(scene.surfaceCount,world.surfaces.length);
  assert.strictEqual(scene.buildingCount,world.buildings.length);
  assert.strictEqual(scene.groups.length,world.surfaces.length+world.buildings.length+
    world.markings.length+world.pedestrianRoutes.length+world.crossings.length,
    '3D-сцена должна включать поверхности, здания, разметку, пешеходные оси и зебры');
  assert.strictEqual(scene.markingCount,world.markings.length);
  assert.strictEqual(scene.pedestrianRouteCount,world.pedestrianRoutes.length);
  assert.ok(scene.crossingStripeCount>0,'в 3D не созданы белые полосы переходов');
  assert.strictEqual(scene.groups.filter(g=>g.id.startsWith('marking-')).length,world.markings.length);
  assert.strictEqual(scene.groups.filter(g=>g.id.startsWith('pedestrian-route-')).length,world.pedestrianRoutes.length);
  assert.strictEqual(scene.groups.filter(g=>g.id.startsWith('crossing-stripes-')).length,world.crossings.length);
  for(const group of scene.groups.filter(g=>g.kind==='marking'||g.kind==='pedestrian-route'||g.kind==='crossing-stripes')){
    assert.ok(group.specs.length>0,'3D-разметка не содержит геометрии');
    assert.ok(group.specs.every(spec=>spec.base.length===4),'3D-линия должна быть полигоном');
  }
  for(const surface of world.surfaces){
    const group=scene.groups.find(g=>g.id==='surface-'+surface.id);
    assert.ok(group,'3D-группа поверхности не создана: '+surface.id);
    const spec=group.specs[0];
    assert.strictEqual(spec.base.length,surface.polygon.length,'3D-полигон потерял вершины');
    for(let i=0;i<surface.polygon.length;i++){
      assert.ok(Math.abs(group.x+spec.base[i][0]-surface.polygon[i][0])<1e-6&&
        Math.abs(group.y+spec.base[i][1]-surface.polygon[i][1])<1e-6,
        '3D-адаптер изменил координаты поверхности '+surface.id);
    }
  }
  for(const building of world.buildings){
    const group=scene.groups.find(g=>g.id==='building-'+building.id);
    assert.ok(group,'3D-группа здания не создана');
    assert.strictEqual(group.specs.length,2,'здание должно иметь стены и отдельную крышу');
    assert.strictEqual(group.specs[1].roof,true,'крыша не помечена для cutaway-прозрачности');
    assert.ok(group.specs[1].z0>group.specs[0].z0,'крыша должна находиться выше основания');
  }
  const raised=world.crossings.find(c=>c.kind==='raised-crossing');
  const raisedGroup=scene.groups.find(g=>g.id==='crossing-stripes-'+raised.id);
  assert.ok(raisedGroup&&raisedGroup.specs.every(spec=>spec.z0>3),
    'полосы дворового перехода должны лежать выше приподнятой поверхности');
  const street=world.crossings.find(c=>c.kind==='street-crossing');
  const streetGroup=scene.groups.find(g=>g.id==='crossing-stripes-'+street.id);
  assert.ok(streetGroup&&streetGroup.specs.every(spec=>spec.z0>0),
    'уличные зебры должны быть приподняты над покрытием');
  const sharedStripes=game.makeFreeCityCrossingStripePolygons(street.polygon);
  assert.strictEqual(streetGroup.specs.length,sharedStripes.length,
    '2D и 3D должны создавать одинаковое количество полос зебры');
  for(let i=0;i<sharedStripes.length;i++)for(let j=0;j<4;j++){
    const point=streetGroup.specs[i].base[j];
    assert.ok(Math.abs(streetGroup.x+point[0]-sharedStripes[i][j][0])<1e-6&&
      Math.abs(streetGroup.y+point[1]-sharedStripes[i][j][1])<1e-6,
      '3D-адаптер изменил общую геометрию полосы перехода');
  }
  assert.strictEqual(scene.source,world,'3D-адаптер должен ссылаться на исходный runtime');
});

test('runtime квартала собирает поверхности, парковки и маршруты из единой геометрии', () => {
  const quarter=game.makeFreeCityQuarterPrototype([100,200],2400,2200,600,120);
  const world=game.makeFreeCityQuarterRuntime(quarter);
  assert.strictEqual(world.roads.length,4,'runtime должен содержать четыре прямые улицы');
  assert.strictEqual(world.nodes.length,4,'runtime должен содержать четыре перекрёстка');
  assert.ok(world.bounds.left<world.blockBounds.left&&world.bounds.top<world.blockBounds.top&&
    world.bounds.right>world.blockBounds.right&&world.bounds.bottom>world.blockBounds.bottom,
    'границы runtime должны включать дороги, бордюры и внешние тротуары');
  for(const surface of world.surfaces)for(const point of surface.polygon){
    assert.ok(point[0]>=world.bounds.left-1e-6&&point[0]<=world.bounds.right+1e-6&&
      point[1]>=world.bounds.top-1e-6&&point[1]<=world.bounds.bottom+1e-6,
      'поверхность выходит за границы мира');
  }
  assert.strictEqual(world.trafficGraphs.length,4,'для каждого перекрёстка должен быть создан граф движения');
  assert.strictEqual(world.trafficRoutes.length,64,'четыре перекрёстка должны иметь по 16 допустимых траекторий');
  assert.ok(world.trafficConflicts.length>0,'runtime потерял конфликтные пары движения');
  assert.strictEqual(world.trafficPhases.length,world.trafficGraphs.reduce((n,g)=>n+g.phases.length,0),
    'runtime потерял фазы управления перекрёстками');
  assert.strictEqual(world.pedestrianPhases.length,4,'у каждого перекрёстка должна быть отдельная пешеходная фаза');
  assert.strictEqual(world.signalControllers.length,4,'у каждого перекрёстка должен быть свой светофорный цикл');
  assert.ok(world.signalControllers.every(c=>c.cycleSeconds>0),'runtime потерял длительность циклов светофоров');
  assert.ok(world.trafficCrosswalkConflicts.length>=128,'runtime потерял конфликты с пешеходными переходами');
  assert.strictEqual(new Set(world.trafficRoutes.map(r=>r.id)).size,64,'идентификаторы маршрутов должны быть уникальными');
  assert.strictEqual(world.parkingSlots.length,32,'31 уличное место и один дворовый слот');
  assert.strictEqual(world.crossings.length,17,'по четыре перехода у каждого из четырёх перекрёстков и один дворовый');
  assert.strictEqual(world.crossings.filter(c=>c.kind==='street-crossing').length,16,'переходы всех подходов четырёх перекрёстков должны сохраниться');
  assert.strictEqual(world.crossings.filter(c=>c.kind==='raised-crossing').length,1,'должен сохраниться дворовый приподнятый переход');
  assert.strictEqual(world.noParkingZones.length,16,'четыре запретные зоны на каждом перекрёстке');
  assert.strictEqual(world.pedestrianRoutes.length,3,'кольцо и две внутренние пешеходные оси');
  assert.strictEqual(world.buildings.length,4,'все корпуса должны попасть в runtime');
  assert.ok(world.surfaces.length>70,'не сформированы поверхности улиц и углов');
  assert.ok(world.surfaces.some(s=>s.id==='courtyard-ground'),'не создано основание двора');
  assert.ok(world.surfaces.some(s=>s.id==='central-square'),'центральная общественная площадь потеряна');
  assert.ok(world.markings.length>=50,'не сформированы границы полос и парковочные контуры');
  assert.ok(world.drivablePolygons.length>=15,'не собраны проезжие поверхности и подъездные коридоры');
  const court=quarter.interior.parkingCourts[0];
  const courtSlot=world.parkingSlots.find(p=>p.zone==='courtyard');
  assert.ok(courtSlot,'дворовый слот потерян при преобразовании');
  assert.strictEqual(courtSlot.polygon,court.bay.slot,'runtime должен использовать исходный полигон слота без пересчёта');
  assert.strictEqual(courtSlot.maneuverAisle,court.maneuverAisle,'манёвровая зона должна быть общей для модели и runtime');
  assert.strictEqual(courtSlot.w,court.bay.width,'игровая ширина слота должна совпадать с моделью');
  assert.strictEqual(courtSlot.h,court.bay.depth,'игровая глубина слота должна совпадать с моделью');
  assert.strictEqual(courtSlot.status,'free','новый слот должен начинаться свободным');
  assert.strictEqual(courtSlot.occupied,false,'новый слот не должен считаться занятым');
  assert.strictEqual(world.obstacles.length,world.buildings.length,'корпуса должны быть доступны системе препятствий');
  assert.ok(quarter.nodes.every(n=>world.drivablePolygons.some(p=>p===n.geometry.carriagewayArms[0])),
    'проезжая часть перекрёстков должна входить в разрешённую автомобильную область');
  assert.ok(world.drivablePolygons.includes(court.streetApron),'апрон не включён в автомобильную область');
  assert.ok(world.drivablePolygons.includes(court.accessPath),'въездной коридор не включён в автомобильную область');
  assert.ok(world.drivablePolygons.includes(court.maneuverAisle),'манёвровая зона не включена в автомобильную область');
  const crossing=world.crossings.find(c=>c.id===court.pedestrianCrossing.id);
  assert.ok(crossing,'дворовый переход не преобразован');
  assert.strictEqual(crossing.polygon.length,4,'дворовый переход должен быть четырёхугольником');
  assert.ok(world.surfaces.every(s=>Array.isArray(s.polygon)&&s.polygon.length>=4),
    'поверхность без корректного полигона попала в runtime');
  assert.strictEqual(new Set(world.surfaces.map(s=>s.id)).size,world.surfaces.length,
    'идентификаторы поверхностей должны быть уникальными');
});

test('четыре подхода перекрёстка сохраняют полный поперечный профиль и совпадают попарно', () => {
  const area=poly=>Math.abs(poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
  const center=[500,400],node=game.makeFreeCityIntersection(center,700,120,12);
  const roads=Object.fromEntries(node.roads.map(r=>[r.id,r]));
  for(const id of ['north','east','south','west']){
    const road=roads[id];
    assert.strictEqual(road.lanes.length,4,id+': должно быть четыре полосы');
    assert.strictEqual(road.laneBoundaries.length,5,id+': должно быть пять границ полос');
    assert.strictEqual(road.parkingStrips.length,2,id+': нужны две парковочные полосы');
    assert.strictEqual(road.curbs.length,2,id+': нужны два бордюра');
    assert.strictEqual(road.sidewalks.length,2,id+': нужны два тротуара');
    assert.strictEqual(road.startSection.length,road.endSection.length,id+': поперечники должны иметь одинаковый профиль');
    for(const band of [...road.parkingStrips,...road.curbs,...road.sidewalks]){
      assert.strictEqual(band.length,4,id+': полоса должна быть замкнутым четырёхугольником');
      assert.ok(area(band)>0,id+': полоса не должна быть вырожденной');
    }
    for(let i=1;i<road.laneBoundaries.length;i++){
      const a=road.laneBoundaries[i-1],b=road.laneBoundaries[i];
      const width=Math.hypot(a[0][0]-b[0][0],a[0][1]-b[0][1]);
      assert.ok(Math.abs(width-game.FREE_CITY_ROAD.laneWidth)<1e-6,id+': ширина полосы изменилась');
    }
  }
  const pairs=[['north','south'],['east','west']];
  for(const [aId,bId] of pairs){
    const a=roads[aId].endSection,b=roads[bId].endSection;
    assert.strictEqual(a.length,b.length,'противоположные подходы должны иметь одинаковый поперечник');
    for(let i=0;i<a.length;i++){
      const p=a[i],q=b[b.length-1-i];
      assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6,
        aId+' и '+bId+': профиль перекрёстка расходится на границе '+i);
    }
  }
});
test('разметка перекрёстка останавливается перед зебрами и не проходит поперёк другой дороги', () => {
  const center=[500,400],node=game.makeFreeCityIntersection(center,700,120,16);
  const markings=game.makeFreeCityIntersectionMarkings(node);
  const lane=markings.filter(m=>m.kind==='lane-boundary');
  const stops=markings.filter(m=>m.kind==='stop-line');
  assert.strictEqual(lane.length,20,'на четырёх подходах должны быть по пять продольных границ');
  assert.strictEqual(stops.length,4,'у каждого подхода должна быть своя стоп-линия');
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const intersects=(a,b,c,d)=>{
    const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
    const x1=cross(a,b,c),x2=cross(a,b,d),x3=cross(c,d,a),x4=cross(c,d,b);
    return ((x1>1e-7&&x2< -1e-7)||(x1< -1e-7&&x2>1e-7))&&
      ((x3>1e-7&&x4< -1e-7)||(x3< -1e-7&&x4>1e-7));
  };
  const inPolygon=(p,poly)=>{
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const a=poly[i],b=poly[j];
      if(((a[1]>p[1])!==(b[1]>p[1]))&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  };
  for(const marking of lane){
    const road=node.roads.find(r=>r.id===marking.approach);
    const ux=(road.end[0]-road.start[0])/road.length,uy=(road.end[1]-road.start[1])/road.length;
    const startAlong=(marking.points[0][0]-road.start[0])*ux+(marking.points[0][1]-road.start[1])*uy;
    assert.ok(Math.abs(startAlong)<1e-6,'линия должна начинаться на внешнем поперечнике подхода');
    const startLateral=(marking.points[0][0]-road.start[0])*(-uy)+(marking.points[0][1]-road.start[1])*ux;
    assert.ok(Math.abs(startLateral)<=node.carriagewayHalfWidth+1e-6,
      'граница полосы должна находиться внутри ширины проезжей части');
    assert.ok(distance(marking.points[1],road.end)>node.carriagewayHalfWidth,
      'продольная линия не должна доходить до центра перекрёстка');
    for(const crossing of node.crosswalks){
      const polygon=game.makeFreeCityCrosswalkPolygon(crossing);
      assert.ok(!inPolygon(marking.points[1],polygon),'конец линии попал на зебру');
      for(let i=0;i<polygon.length;i++)
        assert.ok(!intersects(marking.points[0],marking.points[1],polygon[i],polygon[(i+1)%polygon.length]),
          'продольная разметка пересекает зебру или поперечный подход');
    }
  }
  for(const stop of stops){
    const road=node.roads.find(r=>r.id===stop.approach);
    const crosswalk=node.crosswalks.find(c=>c.id===stop.approach);
    assert.ok(crosswalk,'для стоп-линии нет соответствующей зебры');
    assert.strictEqual(stop.points.length,2);
    assert.ok(stop.points.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])));
    const midpoint=[(stop.points[0][0]+stop.points[1][0])/2,(stop.points[0][1]+stop.points[1][1])/2];
    const c=game.makeFreeCityCrosswalkPolygon(crosswalk);
    assert.ok(!inPolygon(midpoint,c),'стоп-линия должна находиться перед зеброй');
    assert.ok(Math.abs(distance(stop.points[0],stop.points[1])-2*node.carriagewayHalfWidth)<1e-6,
      'стоп-линия должна перекрывать только ширину проезжей части');
    for(const other of stops.filter(m=>m!==stop)){
      assert.ok(!intersects(stop.points[0],stop.points[1],other.points[0],other.points[1]),
        'стоп-линии разных подходов не должны пересекаться в центре узла');
    }
  }
});
test('скругление угла улицы сохраняет радиус и касательность на всех четырёх поворотах', () => {
  const cases=[
    [[0,0],[1000,0],[1000,1000]],
    [[1000,0],[0,0],[0,1000]],
    [[0,1000],[0,0],[1000,0]],
    [[1000,1000],[0,1000],[0,0]]
  ];
  const radius=48, distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(const [a,b,c] of cases){
    const corner=game.makeFreeCityCorner(a,b,c,radius,16);
    assert.strictEqual(corner.arc.length,17,'дуга должна содержать 17 точек');
    assert.ok(Math.abs(distance(corner.center,corner.start)-radius)<1e-6,'начало дуги не на заданном радиусе');
    assert.ok(Math.abs(distance(corner.center,corner.end)-radius)<1e-6,'конец дуги не на заданном радиусе');
    assert.ok(distance(corner.arc[0],corner.start)<1e-6,'дуга должна начинаться в касательной точке');
    assert.ok(distance(corner.arc[corner.arc.length-1],corner.end)<1e-6,'дуга должна заканчиваться в касательной точке');
    assert.ok(Math.abs(distance(a,b)-corner.tangentDistance)>0,'входной сегмент должен иметь длину');
    assert.ok(corner.tangentDistance<distance(a,b)&&corner.tangentDistance<distance(b,c),'касательные точки должны помещаться на обоих сегментах');
    for(const p of corner.arc)assert.ok(Math.abs(distance(corner.center,p)-radius)<1e-6,'радиус дуги должен быть постоянным');
  }
  assert.throws(()=>game.makeFreeCityCorner([0,0],[1,0],[2,0],48),/не требует/,'прямой угол не должен скругляться');
  assert.throws(()=>game.makeFreeCityCorner([0,0],[10,0],[10,10],48),/не помещается/,'слишком большой радиус должен отклоняться');
});
test('параметрический сегмент улицы сохраняет поперечник на горизонтальном, вертикальном и диагональном участках', () => {
  const cases=[[[0,0],[1000,0]],[[20,30],[20,1030]],[[-50,70],[650,570]]];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-6,label+': '+actual+' != '+expected);
  for(const [a,b] of cases){
    const road=game.makeFreeCityRoadSegment(a,b);
    assert.strictEqual(road.lanes.length,4,'должно быть четыре полосы движения');
    assert.strictEqual(road.lanes.filter(l=>l.direction==='forward').length,2,'должно быть две полосы по ходу сегмента');
    assert.strictEqual(road.lanes.filter(l=>l.direction==='reverse').length,2,'должно быть две встречные полосы');
    for(const lane of road.lanes){
      const cross=(b[0]-a[0])*(lane.points[0][1]-a[1])-(b[1]-a[1])*(lane.points[0][0]-a[0]);
      assert.ok(lane.direction==='forward'?cross>0:cross<0,
        'поток должен идти по правой стороне относительно направления сегмента');
    }
    assert.strictEqual(road.laneBoundaries.length,5,'должно быть пять границ полос');
    assert.strictEqual(road.parkingStrips.length,2,'парковочные полосы должны быть с обеих сторон');
    assert.strictEqual(road.sidewalks.length,2,'тротуары должны быть с обеих сторон');
    close(distance(road.carriageway[0],road.carriageway[3]),13*game.PPM,'ширина проезжей части');
    close(distance(road.parkingStrips[0][0],road.parkingStrips[0][3]),2.5*game.PPM,'ширина парковки');
    close(distance(road.sidewalks[0][0],road.sidewalks[0][3]),2*game.PPM,'ширина тротуара');
    close(distance(road.outerEdges[0][0],road.outerEdges[1][0]),22.3*game.PPM,'полный поперечник');
    close(distance(road.lanes[0].points[0],road.lanes[1].points[0]),3.25*game.PPM,'шаг соседних полос');
    close(distance(road.start,road.end),road.length,'длина сегмента');
  }
  assert.throws(()=>game.makeFreeCityRoadSegment([1,1],[1,1]),/больше нуля/,'нулевой сегмент должен быть отклонён');
});

test('геометрия новой улицы квартала предусматривает две полосы в каждом направлении и парковку у бордюра', () => {
  game.loadFreeMode();
  const road = game.FREE_CITY_ROAD;
  assert.strictEqual(road.lanesPerDirection, 2, 'в каждом направлении должно быть две полосы');
  assert.strictEqual(road.laneWidth, 3.25 * PPM, 'ширина полосы должна быть 3,25 м');
  assert.strictEqual(road.parkingWidth, 2.5 * PPM, 'парковочная полоса должна быть 2,5 м');
  assert.strictEqual(road.sidewalkWidth, 2 * PPM, 'тротуар должен быть не уже 2 м');
  assert.strictEqual(road.carriagewayWidth, 13 * PPM, 'четыре полосы движения должны занимать 13 м');
  assert.ok(road.fullWidth >= 22 * PPM, 'полный поперечник улицы не учитывает парковку/тротуары');
  assert.strictEqual(game.freeCity.parkingSlots[0].w, 5.5 * PPM, 'длина стандартного места должна быть 5,5 м');
  assert.strictEqual(game.freeCity.parkingSlots[0].h, road.parkingWidth, 'ширина места должна совпадать с парковочным карманом');
  game.leaveFreeModeIfNeeded();
});

test('городские стрелки разметки совпадают с направлением обеих полос', () => {
  game.loadFreeMode();
  const arrows = game.freeCityLaneArrows();
  assert.strictEqual(arrows.length, 8, 'должно быть по четыре стрелки на каждую полосу');
  for (const arrow of arrows) {
    const dot = arrow.direction[0] * (arrow.target[0] - arrow.x) +
      arrow.direction[1] * (arrow.target[1] - arrow.y);
    assert.ok(dot > 0, 'стрелка направлена против движения по своей полосе');
    assert.strictEqual(arrow.points.length, 3, 'у стрелки должна быть треугольная форма');
  }
  const lane0Top = arrows.find(a => a.laneIndex === 0 && a.y > 44);
  const lane1Top = arrows.find(a => a.laneIndex === 1 && a.y < 44);
  assert.ok(lane0Top && lane1Top, 'на верхней дороге нет стрелок двух встречных полос');
  assert.ok(lane0Top.direction[0] > 0, 'нижняя полоса верхней дороги должна идти вправо');
  assert.ok(lane1Top.direction[0] < 0, 'верхняя полоса верхней дороги должна идти влево');
  for (const want of [0,1,2]) {
    for (let k=0;k<3&&game.viewMode!==want;k++) game.cycleView();
    game.render();
  }
  game.leaveFreeModeIfNeeded();
});


test('крупный индикатор скорости присутствует в верхней панели и обновляется из текущей скорости', () => {
  const bodySource=fs.readFileSync(path.join(__dirname,'..','src','body.html'),'utf8');
  const appSource=fs.readFileSync(path.join(__dirname,'..','src','app.js'),'utf8');
  const styleSource=fs.readFileSync(path.join(__dirname,'..','src','style.css'),'utf8');
  assert.ok(bodySource.includes('class="top-speed"')&&bodySource.includes('id="hudSpeedTop"'),'верхний индикатор скорости отсутствует');
  assert.ok(appSource.includes("hudSpeedTop: $('hudSpeedTop')")&&appSource.includes('setText(dom.hudSpeedTop, String(speedKmh))'),'верхний индикатор не связан с текущей скоростью');
  assert.ok(styleSource.includes('.top-speed strong')&&styleSource.includes('.top-speed.speeding'),'крупное отображение и предупреждение о превышении должны иметь стили');
});

test('разметка действующего города не пересекает центральный узел, зебры вынесены на подходы', () => {
  const g=game.freeCityStaticMarkingGeometry();
  assert.strictEqual(g.dashedLane.length,8,'число внешних штриховых линий изменилось');
  assert.strictEqual(g.curbEdges.length,24,'неожиданное число краевых линий');
  assert.strictEqual(g.centerSeparators.length,4,'нужны четыре отдельные осевые линии подходов');
  assert.strictEqual(g.zebraStripes.length,32,'четыре перехода должны состоять из восьми полос каждый');
  const box={left:530,right:750,top:275,bottom:485};
  const overlaps=(a,b)=>Math.max(Math.min(a[0],b[0]),box.left)<Math.min(Math.max(a[0],b[0]),box.right)-1e-8 &&
    Math.max(Math.min(a[1],b[1]),box.top)<Math.min(Math.max(a[1],b[1]),box.bottom)-1e-8;
  for(const [group,segments] of [['штриховая разметка',g.dashedLane],['бордюры/края',g.curbEdges],['осевые линии',g.centerSeparators],['зебры',g.zebraStripes]]){
    for(const segment of segments){
      assert.strictEqual(segment.length,2,group+': сегмент должен иметь две точки');
      assert.ok(segment.flat().every(Number.isFinite),group+': координаты должны быть конечными');
      assert.ok(Math.hypot(segment[1][0]-segment[0][0],segment[1][1]-segment[0][1])>0,
        group+': нулевой сегмент');
      assert.ok(!overlaps(...segment),group+': сегмент заходит в центральную область перекрёстка');
    }
  }
  for(const stripe of g.zebraStripes){
    const dx=Math.abs(stripe[1][0]-stripe[0][0]),dy=Math.abs(stripe[1][1]-stripe[0][1]);
    assert.ok((Math.abs(dx-63)<1e-8&&dy===0)||(dx===0&&Math.abs(dy-63)<1e-8),
      'полоса зебры должна идти поперёк направления автомобильного потока');
  }
  // Проверяем реальные пересечения отрезков, включая касание и коллинеарное наложение.
  const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const onSegment=(a,b,p)=>Math.abs(orient(a,b,p))<1e-8&&
    p[0]>=Math.min(a[0],b[0])-1e-8&&p[0]<=Math.max(a[0],b[0])+1e-8&&
    p[1]>=Math.min(a[1],b[1])-1e-8&&p[1]<=Math.max(a[1],b[1])+1e-8;
  const intersects=(a,b,c,d)=>{
    const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
    if(((o1>1e-8&&o2< -1e-8)||(o1< -1e-8&&o2>1e-8))&&
       ((o3>1e-8&&o4< -1e-8)||(o3< -1e-8&&o4>1e-8)))return true;
    return onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
  };
  for(const center of g.centerSeparators)for(const stripe of g.zebraStripes){
    assert.ok(!intersects(center[0],center[1],stripe[0],stripe[1]),
      'центральная линия дороги пересекает разметку пешеходного перехода');
  }
});
test('свободный городской трафик не пересекается полными габаритами на поворотах', () => {
  game.loadFreeMode();
  const cars = game.traffic().filter(t => !t.parked);
  assert.ok(cars.length >= 1, 'в свободном городе нет первой движущейся машины');
  const lanes = runtime[7].lanes;
  let maxBlocked = 0, maxDeviation = 0, maxCornerDeviation = 0, maxHeadingError = 0, overlapFrames = 0;
  const frames = Math.round(120 / DT);
  for (let f = 0; f < frames; f++) {
    game.stepPhysics(DT);
    const all = game.traffic();
    for (const t of all) {
      if (t.parked) continue;
      maxBlocked = Math.max(maxBlocked, t.blockedT || 0);
      const deviation = Math.min(...lanes.map(lane => distToPolyline(t.x, t.y, lane)));
      maxDeviation = Math.max(maxDeviation, deviation);
      for (const corner of carCornersOf(t)) {
        const cornerDeviation = Math.min(...lanes.map(lane => distToPolyline(corner[0], corner[1], lane)));
        maxCornerDeviation = Math.max(maxCornerDeviation, cornerDeviation);
      }
      const next = t.path[t.wp];
      const routeHeading = Math.atan2(next[1] - t.y, next[0] - t.x);
      const headingError = Math.abs(Math.atan2(Math.sin(t.angle - routeHeading), Math.cos(t.angle - routeHeading)));
      maxHeadingError = Math.max(maxHeadingError, headingError);
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (polygonsOverlap(carCornersOf(a), carCornersOf(b))) overlapFrames++;
    }
  }
  assert.strictEqual(overlapFrames, 0, 'полные прямоугольные габариты машин пересеклись');
  assert.ok(maxBlocked <= 3.2, 'машина трафика застряла на ' + maxBlocked.toFixed(1) + ' с');
  assert.ok(maxDeviation <= 30, 'машина ушла из полосы на ' + maxDeviation.toFixed(1) + ' px');
  assert.ok(maxCornerDeviation <= 55, 'габарит кузова пересёк границу полосы: ' + maxCornerDeviation.toFixed(1) + ' px');
  assert.ok(maxHeadingError <= 1.15, 'машина развернулась не по направлению полосы: ' + maxHeadingError.toFixed(2) + ' rad');
  game.leaveFreeModeIfNeeded();
});


test('полиция не создаёт дубликаты и после ареста возвращает патруль в обычный трафик', () => {
  game.loadFreeMode();
  const cars=game.traffic().filter(t=>!t.parked);
  assert.ok(cars.length>0,'для вызова полиции нужна обычная машина трафика');
  assert.strictEqual(game.dispatchPolice('test'),true,'первый вызов полиции должен назначить патруль');
  const patrol=game.policeDispatch.target;
  assert.ok(patrol&&patrol.police,'патруль не получил статус полиции');
  assert.strictEqual(game.dispatchPolice('повторное нарушение'),false,'повторный вызов не должен создавать второй патруль');
  assert.strictEqual(game.traffic().filter(t=>t.police).length,1,'одновременно допускается только один патруль');
  game.finishPoliceArrest();
  assert.strictEqual(game.policeDispatch.active,false,'диспетчер не очищен после ареста');
  assert.strictEqual(game.policeDispatch.target,null,'ссылка на патруль не очищена');
  assert.strictEqual(patrol.police,false,'патруль остался полицейским после завершения');
  assert.strictEqual(game.traffic().filter(t=>t.police).length,0,'полицейские машины накопились в трафике');
  game.leaveFreeModeIfNeeded();
});

test('пешеходы свободного города ходят по своим тротуарам без циклического пересечения дорог', () => {
  game.loadFreeMode();
  assert.strictEqual(game.pedestrians.length, 3, 'не более трёх пешеходов одновременно');
  const courtyardPedestrians=game.pedestrians.filter(p=>p.cityRoute);
  const speeds=courtyardPedestrians.map(p=>p.citySpeed);
  assert.strictEqual(courtyardPedestrians.length,2,'должно быть два пешехода во дворах');
  assert.strictEqual(new Set(speeds).size,2,'скорости пешеходов должны различаться');
  const routes=courtyardPedestrians.map(p=>p.cityRoute);
  assert.strictEqual(new Set(routes).size,2,'дворовые пешеходы должны иметь независимые маршруты');
  for(const route of routes)for(let i=0;i<route.length-1;i++){
    const a=route[i],b=route[i+1];
    const crossesCentralRoad=(Math.min(a[0],b[0])<586&&Math.max(a[0],b[0])>694)||(Math.min(a[1],b[1])<326&&Math.max(a[1],b[1])>434);
    assert.ok(!crossesCentralRoad,'пешеходский маршрут пересекает проезжую часть вне зебры');
  }
  game.leaveFreeModeIfNeeded();
});

test('пешеходы свободного города ходят по тротуарам и переходят только по зебрам', () => {
  game.loadFreeMode();
  assert.strictEqual(game.pedestrians.length, 3, 'в компактной сцене не более трёх пешеходов');
  assert.ok(game.pedestrians.filter(p=>p.cityRoute).every(p=>p.citySpeed>=4&&p.citySpeed<=8), 'скорость дворовых пешеходов вне разумного диапазона');
  assert.strictEqual(game.traffic().filter(t=>!t.parked).length, 1, 'первая машина должна появляться сразу, остальные позже');
  game.stepPhysics(9);
  assert.strictEqual(game.traffic().filter(t=>!t.parked).length, 2, 'вторая машина должна появиться с задержкой');
  assert.ok(586-511>=CAR.length/2&&768-694>=CAR.length/2, 'горизонтальные зебры расположены слишком близко к перекрёстку');
  assert.ok(326-251>=CAR.length/2&&508-434>=CAR.length/2, 'вертикальные зебры расположены слишком близко к перекрёстку');
  const markingGeometry=game.freeCityStaticMarkingGeometry();
  const horizontalCrossings=markingGeometry.zebraStripes.filter(s=>Math.abs(s[1][0]-s[0][0])===63&&s[1][1]===s[0][1]);
  const verticalCrossings=markingGeometry.zebraStripes.filter(s=>s[1][0]===s[0][0]&&Math.abs(s[1][1]-s[0][1])===63);
  assert.strictEqual(horizontalCrossings.length,16,'две горизонтальные зебры должны содержать по восемь полос');
  assert.strictEqual(verticalCrossings.length,16,'две вертикальные зебры должны содержать по восемь полос');
  const buildings = game.freeCity.obstacles.filter(o => o.type === 'building');
  for (let i = 0; i < Math.round(60 / DT); i++) game.stepPhysics(DT);
  for (const p of game.pedestrians.filter(p=>p.cityRoute)) {
    assert.ok(distToPolyline(p.x, p.y, p.cityRoute) < 0.8, 'дворовый пешеход сошёл с тротуара');
    assert.ok(!buildings.some(o => Math.abs(p.x - o.x) < o.w / 2 + 8 && Math.abs(p.y - o.y) < o.h / 2 + 8), 'пешеход пересёк здание');
    assert.strictEqual(game.pedestrianHit(p.x, p.y, 0), true, 'контакт пешехода с машиной не определяется');
  }
  const crossingPedestrians=game.pedestrians.filter(p=>p.signalCrossing);
  assert.strictEqual(crossingPedestrians.length,1,'должен быть один редкий пешеходный переход через уличную зебру');
  assert.ok(crossingPedestrians.every(p=>p.signalCrossing.completed),'за 60 секунд пешеход должен завершить безопасный переход');
  assert.ok(crossingPedestrians.every(p=>Math.abs(p.y-p.signalCrossing.end[1])<1e-6),'пешеход не дошёл до противоположного тротуара');
  for (const want of [0, 1, 2]) {
    for (let k = 0; k < 3 && game.viewMode !== want; k++) game.cycleView();
    game.render();
  }
  game.leaveFreeModeIfNeeded();
});


test('пешеход начинает переход только в пешеходную фазу и только если успевает завершить его', () => {
  const p={x:10,y:0,waiting:false,signalCrossing:{start:[10,0],end:[10,100],speed:15,delay:0,progress:0,started:false,completed:false}};
  game.updateSignalCrossingPedestrian(p,1,{mode:'green',remainingSeconds:8},1);
  assert.strictEqual(p.y,0,'пешеход двинулся при автомобильном зелёном');
  game.updateSignalCrossingPedestrian(p,1,{mode:'pedestrian',remainingSeconds:6},2);
  assert.strictEqual(p.y,0,'пешеход начал переход, которому не хватает времени фазы');
  game.updateSignalCrossingPedestrian(p,1,{mode:'pedestrian',remainingSeconds:10},3);
  assert.ok(p.y>0&&p.y<100,'пешеход не начал разрешённый переход');
  for(let i=0;i<6;i++)game.updateSignalCrossingPedestrian(p,1,{mode:'pedestrian',remainingSeconds:9-i},4+i);
  assert.strictEqual(p.signalCrossing.completed,true,'переход не завершён в пределах пешеходной фазы');
  assert.strictEqual(p.y,100,'пешеход не достиг противоположного тротуара');
  const stopped=p.y;
  game.updateSignalCrossingPedestrian(p,1,{mode:'green',remainingSeconds:8},12);
  assert.strictEqual(p.y,stopped,'завершивший переход пешеход продолжил движение по проезжей части');
});

test('парковка засчитывается, когда машина стоит в зоне по углу', () => {
  game.loadLevel(0);
  const t = LEVELS[0].target;
  Object.assign(state, { x: t.x, y: t.y, angle: t.angle, speed: 0 });
  game.stepPhysics(DT);
  assert.strictEqual(state.won, true);
});

test('после аварии машина возвращается на дорогу и сбрасывает скорость', () => {
  game.loadLevel(0);
  const start = { ...LEVELS[0].start };
  const obs = LEVELS[0].obstacles[0];
  Object.assign(state, { x: obs.x - 130, y: obs.y, angle: 0, speed: 140 });
  game.moveCar(1, LEVELS[0]);
  assert.strictEqual(state.x, start.x, 'после аварии машина не вернулась на стартовую дорогу');
  assert.strictEqual(state.y, start.y);
  assert.strictEqual(state.angle, start.angle);
  assert.strictEqual(state.speed, 0, 'скорость не сброшена');
  assert.ok(state.hits >= 1, 'касание не засчитано');
});

// Трафик: на каждом уровне 120 секунд, игрок стоит на старте. Проверяем застревание и уход с полосы.
console.log('\nТрафик (120 с на уровень, игрок стоит на старте):');
const report = [];
for (let i = 0; i < LEVELS.length; i++) {
  game.loadLevel(i);
  const lane = runtime[i].lane;
  const cars = game.traffic();
  const m = cars.map(() => ({ maxBlocked: 0, respawns: 0, maxDev: 0, prevX: null, prevY: null }));
  const frames = Math.round(120 / DT);
  for (let f = 0; f < frames; f++) {
    game.stepPhysics(DT);
    cars.forEach((t, k) => {
      const mm = m[k] || (m[k] = { maxBlocked: 0, respawns: 0, maxDev: 0, prevX: null, prevY: null });
      mm.maxBlocked = Math.max(mm.maxBlocked, t.blockedT || 0);
      if (mm.prevX !== null && Math.hypot(t.x - mm.prevX, t.y - mm.prevY) > 15) mm.respawns++;
      mm.prevX = t.x; mm.prevY = t.y;
      if (f > 5 * 60 && lane) mm.maxDev = Math.max(mm.maxDev, distToPolyline(t.x, t.y, lane));
    });
  }
  const maxBlocked = Math.max(...m.map(x => x.maxBlocked), 0);
  const respawns = m.reduce((s, x) => s + x.respawns, 0);
  const maxDev = Math.max(...m.map(x => x.maxDev), 0);
  report.push({ level: i + 1, cars: cars.length, maxBlocked: maxBlocked.toFixed(1), respawns, maxDevPx: maxDev.toFixed(1) });
}
console.table(report);

test('ни одна машина трафика не стоит дольше порога (застревание снято)', () => {
  for (const r of report) assert.ok(Number(r.maxBlocked) <= 3.2, `уровень ${r.level}: застревание ${r.maxBlocked} с`);
});

test('трафик остаётся около своей полосы (отклонение не больше 30 px)', () => {
  for (const r of report) assert.ok(Number(r.maxDevPx) <= 30, `уровень ${r.level}: отклонение ${r.maxDevPx} px`);
});


test('в 2D машина и место парковки помещаются в кадр на каждом уровне с парковкой', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    if (!LEVELS[i].target || LEVELS[i].target.w === 0) continue;
    game.loadLevel(i);
    if (game.viewMode !== 2) game.cycleView();
    if (game.viewMode !== 2) game.cycleView();
    for (let f = 0; f < 4 * 60; f++) game.updateCamera(DT);
    const t = LEVELS[i].target;
    const corners = [...carCornersOf(state), ...rectCornersOf(t)];
    for (const [x, y] of corners) {
      const sx = game.viewW / 2 + (x - game.cam.x) * game.cam.scale;
      const sy = game.viewH / 2 + (y - game.cam.y) * game.cam.scale;
      assert.ok(sx >= 0 && sx <= game.viewW && sy >= 0 && sy <= game.viewH, 'уровень ' + (i + 1) + ': точка вне кадра (' + sx.toFixed(0) + ',' + sy.toFixed(0) + ')');
    }
  }
});

test('отрисовка во всех трёх видах работает на каждом уровне без ошибок', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    game.loadLevel(i);
    for (const want of [0, 1, 2]) {
      for (let k = 0; k < 3 && game.viewMode !== want; k++) game.cycleView();
      for (let f = 0; f < 3; f++) { game.stepPhysics(DT); game.render(); }
    }
  }
});

test('на каждом уровне есть декорации за пределами поля (деревья и здания)', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    assert.ok(runtime[i].props.length >= 10, 'уровень ' + (i + 1) + ': декораций ' + runtime[i].props.length);
    for (const p of runtime[i].props) {
      const inside = p.x > 0 && p.x < 1280 && p.y > 0 && p.y < 760;
      assert.ok(!inside, 'декорация внутри поля на уровне ' + (i + 1));
    }
  }
});

test('очки городской парковки сохраняются и одно событие не начисляется повторно', () => {
  const before = Number(game.progress.cityParkingScore) || 0;
  const first = game.recordCityParkingScore(73, 'local', 'test-event-unique');
  assert.strictEqual(first.awarded, true, 'первое событие должно начислить очки');
  assert.strictEqual(first.total, before + 73);
  const duplicate = game.recordCityParkingScore(73, 'local', 'test-event-unique');
  assert.strictEqual(duplicate.awarded, false, 'повторное событие не должно начисляться');
  assert.strictEqual(duplicate.total, before + 73);
  const other = game.recordCityParkingScore(50, 'another-player', 'test-event-other');
  assert.strictEqual(other.awarded, false, 'очки другого игрока не должны попадать в локальный счёт');
  assert.strictEqual(game.progress.cityParkingScore, before + 73);
});

console.log(failed ? `\nПровалено тестов: ${failed}` : '\nВсе тесты прошли');
process.exitCode = failed ? 1 : 0;

