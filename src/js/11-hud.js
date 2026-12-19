// 11. HUD, КНОПКИ УРОВНЕЙ, ДАТЧИКИ
function buildLevelButtons() {
LEVELS.forEach((_, i) => {
const b = document.createElement('button');
b.addEventListener('click', () => { leaveFreeModeIfNeeded(); loadLevel(i); });
dom.levelBtns.appendChild(b);
});
refreshLevelButtons();
}
function refreshLevelButtons() {
Array.from(dom.levelBtns.children).forEach((b, i) => {
const stars = starsFor(i);
b.textContent = ''; b.append(LEVELS[i].name);
if (stars) { const s = document.createElement('span'); s.className = 'stars'; s.textContent = ' ' + stars; b.appendChild(s); }
b.classList.toggle('active', i === levelIdx && !freeMode);
});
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
setText(dom.hudSpeed, `${Math.round(Math.abs(state.speed) / PPM * 3.6)} км/ч`);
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
function toggleSound() { soundOn = !soundOn; dom.btnSound.textContent = `Звук: ${soundOn ? 'ВКЛ' : 'ВЫКЛ'}`; dom.btnSound.classList.toggle('toggle-on', soundOn); if (!soundOn && engineGain) engineGain.gain.value = 0; }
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
