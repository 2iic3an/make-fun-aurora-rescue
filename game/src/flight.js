// AURORA RESCUE flight model: a ski-equipped rescue plane with honest
// energy trades, a stall, gusting polar wind, parachute supply drops
// that drift, and ice landings that bill the hull when they are hard.

import { CAMPS, RUNWAY, terrainHeight, onRunway } from './world.js';

export const KT = 0.514444; // knots to metres per second

export function newFlight(mission) {
  return {
    mission,
    x: RUNWAY.x, z: RUNWAY.z0 + 120, y: terrainHeight(RUNWAY.x, RUNWAY.z0 + 120) + 2,
    heading: 0, pitch: 0, bank: 0,
    speedKt: 0, throttle: 0, vspeed: 0, // m/s vertical
    fuel: mission.fuel, hull: 100, crates: mission.crates,
    delivered: mission.camps.map(() => null), // accuracy metres per camp
    targetIdx: 0, falling: [], landedCrates: [],
    time: 0, airborne: false, finished: false, crashed: false,
    flaps: false, brake: false, message: '', messageT: 0,
    dropCooldown: 0, touchdown: null, gustPhase: Math.random() * 9,
    score: 0, grade: '',
  };
}

export function targetCamp(s) {
  if (s.targetIdx >= s.mission.camps.length) return null;
  return CAMPS[s.mission.camps[s.targetIdx]];
}

export function windAt(s) {
  // Polar wind blows from the west, gusting; returns m/s vector.
  const g = Math.sin(s.time * 0.7 + s.gustPhase) + 0.6 * Math.sin(s.time * 1.9);
  const mag = s.mission.wind + s.mission.gust * 0.5 * g;
  return { x: mag, z: mag * 0.22 * Math.sin(s.time * 0.31), mag };
}

// Where a crate released now would touch down, parachute drift included.
// The HUD draws this as the drop marker, so leading the camp is a skill.
export function predictDrop(s) {
  let x = s.x, z = s.z, y = s.y;
  let vx = Math.sin(s.heading) * s.speedKt * KT;
  let vz = Math.cos(s.heading) * s.speedKt * KT;
  let vy = s.vspeed;
  const wind = windAt(s);
  for (let t = 0; t < 90; t += 0.25) {
    const chute = t > 0.9;
    vy += ((chute ? -6.2 : -22) - vy) * (chute ? 0.10 : 0.22);
    const drag = chute ? 0.045 : 0.004;
    vx += (wind.x - vx) * drag; vz += (wind.z - vz) * drag;
    x += vx * 0.25; z += vz * 0.25; y += vy * 0.25;
    if (y <= terrainHeight(x, z) + 1) break;
  }
  return { x, z };
}

export function dropCrate(s) {
  if (!s.airborne || s.crates <= 0 || s.dropCooldown > 0 || s.finished) return false;
  s.crates--; s.dropCooldown = 1.2;
  s.falling.push({
    x: s.x, z: s.z, y: s.y - 3,
    vx: Math.sin(s.heading) * s.speedKt * KT,
    vz: Math.cos(s.heading) * s.speedKt * KT,
    vy: s.vspeed, age: 0, chute: false,
  });
  say(s, s.crates > 0 ? `Crate away — ${s.crates} left in the hold` : 'Last crate away');
  return true;
}

function say(s, text) { s.message = text; s.messageT = 4.5; }

function stepCrates(s, dt, events) {
  const wind = windAt(s);
  for (const c of s.falling) {
    c.age += dt;
    if (c.age > 0.9) c.chute = true;
    const targetVy = c.chute ? -6.2 : -34;
    c.vy += (targetVy - c.vy) * Math.min(1, dt * (c.chute ? 1.6 : 0.9));
    const drag = c.chute ? 0.16 : 0.015;
    c.vx += (wind.x - c.vx) * drag * dt * 3;
    c.vz += (wind.z - c.vz) * drag * dt * 3;
    c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    const ground = terrainHeight(c.x, c.z);
    if (c.y <= ground + 1) {
      c.y = ground + 1; c.landed = true;
      s.landedCrates.push(c);
      const camp = targetCamp(s);
      if (camp) {
        const d = Math.hypot(c.x - camp.x, c.z - camp.z);
        if (d <= 150) {
          s.delivered[s.targetIdx] = Math.round(d);
          events.push({ type: 'delivered', camp, dist: Math.round(d) });
          say(s, `${camp.name} supplied — ${Math.round(d)} m from the tents`);
          s.targetIdx++;
          if (!targetCamp(s)) say(s, 'All camps supplied — bring her home to the ice strip');
        } else {
          events.push({ type: 'missed', dist: Math.round(d) });
          say(s, `Crate down ${Math.round(d)} m from ${camp.name} — ${s.crates} left`);
        }
      }
    }
  }
  s.falling = s.falling.filter(c => !c.landed);
}

// input: {throttleDelta, pitch, bank, brake} each -1..1-ish, dt seconds.
export function stepFlight(s, input, dt) {
  const events = [];
  if (s.finished) return events;
  s.time += dt;
  s.messageT = Math.max(0, s.messageT - dt);
  s.dropCooldown = Math.max(0, s.dropCooldown - dt);
  s.throttle = clamp(s.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (s.fuel <= 0) s.throttle = Math.max(0, s.throttle - dt * 0.4);
  s.fuel = Math.max(0, s.fuel - s.throttle * dt * 0.34);

  const ground = terrainHeight(s.x, s.z);
  const agl = s.y - ground;
  const stallKt = s.flaps ? 46 : 56;

  if (!s.airborne) {
    // Ground roll on skis: sluggish, brake bites, rotate at 62 kt.
    const accel = s.throttle * 15 - s.speedKt * 0.055 - (input.brake ? 16 : 0);
    s.speedKt = Math.max(0, s.speedKt + accel * dt);
    s.pitch += (input.pitch * 0.16 - s.pitch) * Math.min(1, dt * 4);
    s.bank *= Math.max(0, 1 - dt * 5);
    s.heading += input.bank * dt * 0.12 * Math.min(1, s.speedKt / 40);
    s.x += Math.sin(s.heading) * s.speedKt * KT * dt;
    s.z += Math.cos(s.heading) * s.speedKt * KT * dt;
    s.y = terrainHeight(s.x, s.z) + 2;
    s.vspeed = 0;
    if (s.speedKt > 62 && input.pitch > 0.25) {
      s.airborne = true; events.push({ type: 'liftoff' });
      say(s, 'Airborne — climb to the first beacon');
    }
    stepCrates(s, dt, events);
    return events;
  }

  // Airborne: bank turns, pitch trades speed for height, wing stalls.
  const authority = clamp(s.speedKt / 85, 0.35, 1.15);
  s.bank += (input.bank * 0.95 - s.bank) * Math.min(1, dt * 3.2);
  s.pitch += (input.pitch * 0.42 - s.pitch) * Math.min(1, dt * 2.6);
  const stalled = s.speedKt < stallKt;
  if (stalled) s.pitch -= dt * 0.55;
  s.heading += Math.tan(s.bank) * 9.81 / Math.max(18, s.speedKt * KT) * dt * authority;

  const thrust = s.throttle * 26;
  const drag = 0.0016 * s.speedKt * s.speedKt * (s.flaps ? 1.7 : 1) + (input.brake ? 7 : 0);
  const gravityTrade = -Math.sin(s.pitch) * 21;
  s.speedKt = clamp(s.speedKt + (thrust - drag + gravityTrade) * dt, 24, 168);

  const wind = windAt(s);
  const liftSink = stalled ? -9 : 0;
  s.vspeed = Math.sin(s.pitch) * s.speedKt * KT * 0.82 + liftSink;
  s.x += (Math.sin(s.heading) * s.speedKt * KT + wind.x * 0.55) * dt;
  s.z += (Math.cos(s.heading) * s.speedKt * KT + wind.z * 0.55) * dt;
  s.y += s.vspeed * dt;
  // Soft world edge: a headwind wall turns you back toward the shelf.
  const range = Math.hypot(s.x, s.z - 2200);
  if (range > 6200) { s.heading += dt * 0.25; say(s, 'Edge of the chart — turning back'); }

  const newGround = terrainHeight(s.x, s.z);
  if (s.y <= newGround + 2) {
    s.y = newGround + 2;
    const sink = -s.vspeed;
    const onStrip = onRunway(s.x, s.z);
    const aligned = Math.abs(Math.sin(s.heading)) < 0.35;
    if (sink > 9 || (s.speedKt > 105 && !onStrip) || Math.abs(s.bank) > 0.85) {
      s.hull = Math.max(0, s.hull - (sink > 9 ? 55 : 38));
      events.push({ type: 'crash' });
      finish(s, true);
    } else {
      if (sink > 4.5) { s.hull = Math.max(0, s.hull - (sink - 4.5) * 6); events.push({ type: 'hard' }); }
      if (!onStrip) { s.hull = Math.max(0, s.hull - 9); say(s, 'Rough-field landing on the snow — hull billed'); }
      else if (!aligned) { s.hull = Math.max(0, s.hull - 6); say(s, 'Sideways on the ice — skis screaming'); }
      s.touchdown = { sink: Math.round(sink * 10) / 10, speedKt: Math.round(s.speedKt), onStrip };
      s.airborne = false;
      events.push({ type: 'touchdown', ...s.touchdown });
      if (s.speedKt < 38) finish(s, false);
    }
  }
  if (s.hull <= 0 && !s.finished) finish(s, true);
  stepCrates(s, dt, events);
  return events;
}

function finish(s, crashed) {
  s.finished = true; s.crashed = crashed || s.hull <= 0;
  const got = s.delivered.filter(d => d !== null);
  let score = got.length * 1000;
  for (const d of got) score += Math.max(0, 500 - d * 3);
  score += Math.round(s.fuel * 4 + s.hull * 5 + s.crates * 60);
  score += Math.max(0, Math.round((s.mission.par - s.time) * 2));
  if (s.touchdown?.onStrip && !s.crashed) score += 600;
  if (s.crashed) score = Math.round(score * 0.35);
  s.score = Math.max(0, score);
  const all = got.length === s.mission.camps.length;
  s.grade = s.crashed ? 'D' : all && s.score > 5200 ? 'S' : all && s.score > 4200 ? 'A'
    : got.length >= 2 ? 'B' : got.length === 1 ? 'C' : 'D';
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function headingDeg(s) {
  return ((s.heading * 180 / Math.PI) % 360 + 360) % 360;
}
