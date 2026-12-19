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
if (brake) { state.speed = approachZero(state.speed, CAR.brake * dt); if (Math.abs(state.speed) < 0.05) state.speed = 0; }
else if (gas) {
if (state.speed < 0) state.speed = approachZero(state.speed, CAR.shiftBrake * dt);
else state.speed = clamp(state.speed + CAR.accelFwd * dt, 0, CAR.maxSpeedFwd);
} else if (rev) {
if (state.speed > 0) state.speed = approachZero(state.speed, CAR.shiftBrake * dt);
else state.speed = clamp(state.speed - CAR.accelRev * dt, -CAR.maxSpeedRev, 0);
} else {
state.speed = approachZero(state.speed, CAR.rollingResistance * dt);
if (Math.abs(state.speed) < 0.05) state.speed = 0;
}
state.speed = clamp(state.speed, -CAR.maxSpeedRev, CAR.maxSpeedFwd);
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
if (collides(lvl)) {
state.x = prev.x; state.y = prev.y; state.angle = prev.angle;
state.speed = -state.speed * 0.25; if (Math.abs(state.speed) < 6) state.speed = 0;
registerHit(); break;
}
}
const half2 = CAR.wheelBase / 2;
pushTrail(state.x - Math.cos(state.angle) * half2, state.y - Math.sin(state.angle) * half2);
state.timerRunning = true;
}
