// 4. ПРОГРЕСС, УТИЛИТЫ
function loadProgress() {
try {
let raw = localStorage.getItem(STORAGE_KEY);
if (!raw) {
const old = localStorage.getItem(OLD_STORAGE_KEY);
if (old) {
const data = JSON.parse(old);
if (data && typeof data === 'object' && data.best) {
const migrated = { best: {}, paint: data.paint || 0 };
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
if (data && typeof data === 'object' && data.best) return data;
} catch (e) {}
return { best: {}, paint: 0 };
}
function saveProgress() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) {} }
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
