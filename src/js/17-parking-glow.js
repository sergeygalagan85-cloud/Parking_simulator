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
