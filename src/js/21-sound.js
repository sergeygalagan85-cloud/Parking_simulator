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
engineOsc.type = 'sawtooth';
engineOsc2.type = 'triangle';
engineOsc.frequency.value = 60;
engineOsc2.frequency.value = 90;
engineGain.gain.value = 0;
const filter = audioCtx.createBiquadFilter();
filter.type = 'lowpass'; filter.frequency.value = 420;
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
if (!soundOn || !engineGain || !engineOsc || !engineOsc2) return;
const spd = Math.abs(state.speed) / CAR.maxSpeedFwd;
const targetGain = 0.015 + spd * 0.055;
const targetFreq = 55 + spd * 180;
try {
engineGain.gain.value += (targetGain - engineGain.gain.value) * 0.1;
engineOsc.frequency.value += (targetFreq - engineOsc.frequency.value) * 0.15;
engineOsc2.frequency.value += (targetFreq * 1.5 - engineOsc2.frequency.value) * 0.15;
} catch (e) {}
}
