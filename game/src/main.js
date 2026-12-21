// AURORA RESCUE main: screens (title / flying / debrief), keyboard and
// mouse input, the fixed-step loop, and deterministic screenshot poses
// (?shot=start|play|cockpit|end) rendered by the game itself.

import { MISSIONS, CAMPS, terrainHeight } from './world.js';
import { newFlight, stepFlight, dropCrate, clamp } from './flight.js';
import { drawScene } from './render.js';
import { drawInstruments } from './instruments.js';
import { RescueAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = new RescueAudio();

let screen = 'title'; // title | fly | debrief
let missionIdx = 0;
let view = 'chase';
let state = newFlight(MISSIONS[0]);
let keys = new Set();
let mouse = { down: false, x: 0, y: 0 };
let lastTs = 0, simT = 0, stallBeepT = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

function startMission(idx) {
  missionIdx = idx;
  state = newFlight(MISSIONS[idx]);
  screen = 'fly'; view = 'chase';
  audio.ensure();
  announce(`${MISSIONS[idx].name}. ${MISSIONS[idx].brief}`);
}

function announce(text) { status.textContent = text; }

addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  audio.ensure();
  if (screen === 'title') {
    if (k === '1' || k === '2' || k === '3') startMission(Number(k) - 1);
    if (k === 'enter') startMission(missionIdx);
    if (k === 'arrowdown' || k === 's') missionIdx = (missionIdx + 1) % 3;
    if (k === 'arrowup' || k === 'w') missionIdx = (missionIdx + 2) % 3;
    return;
  }
  if (screen === 'debrief') {
    if (k === 'enter' || k === 'r') startMission(missionIdx);
    if (k === 'escape') { screen = 'title'; state = newFlight(MISSIONS[missionIdx]); }
    return;
  }
  if (k === ' ') { if (dropCrate(state)) audio.drop(); }
  if (k === 'f') state.flaps = !state.flaps;
  if (k === 'c') view = view === 'chase' ? 'cockpit' : 'chase';
  if (k === 'm') audio.toggleMute();
  if (k === 'r') startMission(missionIdx);
  if (k === 'escape') { screen = 'title'; state = newFlight(MISSIONS[missionIdx]); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', e => {
  audio.ensure();
  mouse = { down: true, x: e.clientX, y: e.clientY };
  if (screen === 'title') {
    const row = Math.floor((e.clientY / innerHeight - 0.52) / 0.105);
    if (row >= 0 && row < 3) startMission(row);
  } else if (screen === 'debrief') startMission(missionIdx);
});
addEventListener('pointerup', () => mouse.down = false);
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
addEventListener('wheel', e => {
  if (screen === 'fly') state.throttle = clamp(state.throttle - Math.sign(e.deltaY) * 0.07, 0, 1);
}, { passive: true });
canvas.addEventListener('dblclick', () => {
  if (screen === 'fly' && dropCrate(state)) audio.drop();
});

function readInput() {
  const input = { throttleDelta: 0, pitch: 0, bank: 0, brake: false };
  if (keys.has('w')) input.throttleDelta += 1;
  if (keys.has('s')) input.throttleDelta -= 1;
  if (keys.has('arrowup')) input.pitch += 1;
  if (keys.has('arrowdown')) input.pitch -= 1;
  if (keys.has('a') || keys.has('arrowleft')) input.bank -= 1;
  if (keys.has('d') || keys.has('arrowright')) input.bank += 1;
  if (keys.has('b') || keys.has('shift')) input.brake = true;
  if (mouse.down && screen === 'fly') {
    input.bank += clamp((mouse.x / innerWidth - 0.5) * 2.6, -1, 1);
    input.pitch += clamp((0.5 - mouse.y / innerHeight) * 2.6, -1, 1);
  }
  input.pitch = clamp(input.pitch, -1, 1);
  input.bank = clamp(input.bank, -1, 1);
  return input;
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'delivered') audio.delivered();
    if (ev.type === 'missed') audio.missed();
    if (ev.type === 'touchdown') audio.touchdown(ev.sink > 4.5);
    if (ev.type === 'hard') audio.touchdown(true);
    if (ev.type === 'crash') audio.crash();
  }
}

function panel(x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(4,10,24,${alpha})`;
  ctx.strokeStyle = 'rgba(140,190,240,0.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

function drawTitle(w, h) {
  // Title pose: parked on the ice under the aurora, camps ahead.
  state.heading = 0.12; state.pitch = 0; state.bank = 0;
  state.x = 0; state.z = -560; state.y = terrainHeight(0, -560) + 2;
  state.speedKt = 0; state.throttle = 0;
  drawScene(ctx, w, h, state, 'chase', simT);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3,8,20,0.45)';
  ctx.fillRect(0, h * 0.045, w, h * 0.30);
  ctx.fillStyle = '#7dffd4';
  ctx.font = `900 ${Math.min(84, w * 0.085)}px system-ui, sans-serif`;
  ctx.fillText('AURORA RESCUE', w / 2, h * 0.155);
  ctx.fillStyle = '#ffd97a';
  ctx.font = `700 ${Math.min(25, w * 0.026)}px system-ui, sans-serif`;
  ctx.fillText('polar-night supply drops over the Kestrel Shelf', w / 2, h * 0.215);
  ctx.fillStyle = '#dbe9f7';
  ctx.font = `600 ${Math.min(19, w * 0.02)}px system-ui, sans-serif`;
  ctx.fillText('Fly the ski-plane, parachute crates to the lit camps, land back on the ice.', w / 2, h * 0.265);
  ctx.fillText('Lead every drop: the yellow marker is where your crate will land.', w / 2, h * 0.305);

  MISSIONS.forEach((m, i) => {
    const y = h * (0.52 + i * 0.105), bw = Math.min(760, w * 0.86), x = w / 2 - bw / 2;
    panel(x, y, bw, h * 0.092, i === missionIdx ? 0.88 : 0.66);
    if (i === missionIdx) { ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === missionIdx ? '#ffe14d' : '#ffffff';
    ctx.font = `800 ${Math.min(24, w * 0.025)}px system-ui, sans-serif`;
    ctx.fillText(m.name, x + 22, y + h * 0.04);
    ctx.fillStyle = '#b9d2ec';
    ctx.font = `600 ${Math.min(16.5, w * 0.0175)}px system-ui, sans-serif`;
    ctx.fillText(m.brief, x + 22, y + h * 0.072);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7fe7c4';
    ctx.fillText(`${m.camps.length} camps · ${m.crates} crates`, x + bw - 22, y + h * 0.04);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3,8,20,0.62)';
  ctx.fillRect(0, h * 0.855, w, h * 0.115);
  ctx.fillStyle = '#eaf3ff';
  ctx.font = `700 ${Math.min(18, w * 0.019)}px system-ui, sans-serif`;
  ctx.fillText('Press 1–3 or click a sortie    W/S throttle · ↑/↓ pitch · A/D bank · SPACE drop crate', w / 2, h * 0.895);
  ctx.fillStyle = '#9fc7e8';
  ctx.font = `600 ${Math.min(16, w * 0.017)}px system-ui, sans-serif`;
  ctx.fillText('F flaps · B brake · C cockpit · mouse steer · wheel throttle · M mute · R restart', w / 2, h * 0.935);
}

function drawDebrief(w, h) {
  drawScene(ctx, w, h, state, 'chase', simT);
  const bw = Math.min(680, w * 0.9), bh = Math.min(560, h * 0.84);
  const x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(x, y, bw, bh, 0.88);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.crashed ? '#ff8a7a' : '#7dffd4';
  ctx.font = `900 ${Math.min(46, w * 0.05)}px system-ui, sans-serif`;
  ctx.fillText(state.crashed ? 'DOWN ON THE SHELF' : 'SORTIE COMPLETE', w / 2, y + 62);
  ctx.fillStyle = '#dbe9f7';
  ctx.font = `700 ${Math.min(21, w * 0.022)}px system-ui, sans-serif`;
  ctx.fillText(state.mission.name, w / 2, y + 96);
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.min(19, w * 0.02)}px system-ui, sans-serif`;
  let ly = y + 140;
  state.mission.camps.forEach((ci, i) => {
    const d = state.delivered[i];
    ctx.fillStyle = d !== null ? '#5dff9d' : '#8fa8c4';
    ctx.fillText(`${d !== null ? '✓' : '✗'} ${CAMPS[ci].name}${d !== null ? ` — crate ${d} m from the tents` : ' — not supplied'}`, x + 44, ly);
    ly += 34;
  });
  const mins = Math.floor(state.time / 60), secs = Math.floor(state.time % 60);
  const rows = [
    ['Flight time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Fuel remaining', `${Math.round(state.fuel)}`],
    ['Hull', `${Math.round(state.hull)}%`],
    ['Crates left', `${state.crates}`],
    ['Touchdown', state.touchdown
      ? `${state.touchdown.speedKt} kt, sink ${state.touchdown.sink} m/s${state.touchdown.onStrip ? ', on the ice strip' : ', rough field'}`
      : '—'],
  ];
  for (const [k, v] of rows) {
    ctx.fillStyle = '#9fc7e8'; ctx.fillText(k, x + 44, ly);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'right'; ctx.fillText(v, x + bw - 44, ly);
    ctx.textAlign = 'left'; ly += 34;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = `900 ${Math.min(40, w * 0.042)}px system-ui, sans-serif`;
  ctx.fillText(`SCORE ${state.score}   GRADE ${state.grade}`, w / 2, ly + 22);
  ctx.fillStyle = '#eaf3ff';
  ctx.font = `700 ${Math.min(18, w * 0.019)}px system-ui, sans-serif`;
  ctx.fillText('Enter — fly it again · Esc — choose another sortie', w / 2, y + bh - 28);
}

function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts; simT += dt;
  const w = canvas.width, h = canvas.height;
  if (screen === 'title') { state.mission = MISSIONS[missionIdx]; drawTitle(w, h); return; }
  if (screen === 'debrief') { drawDebrief(w, h); return; }
  // Fixed substeps keep the stall and crate physics stable.
  let remaining = dt;
  while (remaining > 0) {
    const step = Math.min(remaining, 1 / 120);
    handleEvents(stepFlight(state, readInput(), step));
    remaining -= step;
  }
  const cam = drawScene(ctx, w, h, state, view, simT);
  drawInstruments(ctx, w, h, state, cam, simT);
  audio.update(state);
  stallBeepT -= dt;
  if (state.airborne && state.speedKt < 58 && stallBeepT <= 0) { audio.stallHorn(); stallBeepT = 0.55; }
  if (state.finished) {
    screen = 'debrief';
    announce(`Sortie complete. Score ${state.score}, grade ${state.grade}.`);
  }
}

// Deterministic screenshot poses, rendered by the game itself.
function applyShot(name) {
  if (name === 'start') { screen = 'title'; missionIdx = 0; state = newFlight(MISSIONS[0]); return; }
  if (name === 'play') {
    screen = 'fly'; view = 'chase';
    state = newFlight(MISSIONS[0]);
    Object.assign(state, {
      x: 40, z: 1180, y: 395, heading: 0.55, pitch: 0.04, bank: -0.30,
      speedKt: 96, throttle: 0.72, fuel: 78, hull: 100, crates: 4,
      airborne: true, time: 96,
    });
    state.falling.push({ x: 285, z: 1560, y: 330, vx: 8, vz: 38, vy: -7, age: 2.4, chute: true });
    state.message = 'Crate away — lead Camp Sleet into the wind'; state.messageT = 99;
    return;
  }
  if (name === 'cockpit') {
    screen = 'fly'; view = 'cockpit';
    state = newFlight(MISSIONS[1]);
    Object.assign(state, {
      x: -420, z: 2650, y: 390, heading: -0.5, pitch: 0.02, bank: 0.28,
      speedKt: 88, throttle: 0.8, fuel: 54, hull: 91, crates: 3,
      airborne: true, time: 210, delivered: [38, 54, null, null], targetIdx: 2,
    });
    state.message = 'Blizzard Relay — Camp Vole beacon ahead, crosswind building'; state.messageT = 99;
    return;
  }
  if (name === 'end') {
    screen = 'debrief';
    state = newFlight(MISSIONS[0]);
    Object.assign(state, {
      x: 0, z: 180, y: terrainHeight(0, 180) + 2, heading: 0.03, pitch: 0, bank: 0,
      speedKt: 0, throttle: 0, fuel: 41, hull: 96, crates: 2, airborne: false,
      time: 274, delivered: [24, 61, 88], targetIdx: 3, finished: true,
      touchdown: { sink: 1.8, speedKt: 58, onStrip: true }, score: 5480, grade: 'S',
    });
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);
requestAnimationFrame(frame);
