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
