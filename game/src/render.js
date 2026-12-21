// AURORA RESCUE renderer: painter-sorted polar terrain under an aurora
// sky, a ski-plane in chase or cockpit view, lit camps with beacon
// beams, parachute crates and driving snow. No assets, canvas only.

import { CAMPS, terrainHeight, surfaceKind, scatterNear, onRunway } from './world.js';
import { targetCamp, predictDrop, clamp } from './flight.js';

const SNOW = ['#b9cde4', '#a7bedb', '#93aed2', '#7f9cc4', '#6c8ab6'];
const SLOPE = ['#718db2', '#5f7ca2', '#4e6a90'];
const ROCK = ['#46566e', '#38475e', '#2c3a4e'];

function parseColour(c) {
  if (c.startsWith('rgb')) return c.match(/\d+/g).slice(0, 3).map(Number);
  return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
}
function mix(a, b, t) {
  const pa = parseColour(a);
  const pb = parseColour(b);
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

export function makeCamera(s, view, w, h) {
  const back = view === 'cockpit' ? 0 : 46;
  const up = view === 'cockpit' ? 3.2 : 15;
  return {
    x: s.x - Math.sin(s.heading) * back,
    z: s.z - Math.cos(s.heading) * back,
    y: s.y + up,
    heading: s.heading, pitch: s.pitch * 0.72,
    f: h * 1.05, cx: w / 2, horizon: h * (view === 'cockpit' ? 0.44 : 0.40),
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const fwd = dx * sin + dz * cos;
  const right = dx * cos - dz * sin;
  if (fwd < 6) return null;
  const up = (y - cam.y) + fwd * Math.tan(cam.pitch);
  return { x: cam.cx + right / fwd * cam.f, y: cam.horizon - up / fwd * cam.f, fwd, scale: cam.f / fwd };
}

function drawSky(ctx, w, h, s, t) {
  const m = s.mission;
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, mix('#060b26', '#02040f', m.dark));
  g.addColorStop(0.55, mix('#10224d', '#07122e', m.dark));
  g.addColorStop(1, mix('#2b4a7a', '#16294d', m.dark));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Stars, deterministic per screen cell.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 170; i++) {
    const x = (i * 613.7) % w, y = (i * 271.3) % (h * 0.5);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.globalAlpha = tw * (1 - m.snow * 0.55);
    ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;
  // Moon with halo, fixed bearing so turns read against it.
  const moonBearing = ((0.7 - s.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  if (Math.abs(moonBearing) < 1.1) {
    const mx = w / 2 + Math.tan(moonBearing) * h * 1.05, my = h * 0.14;
    const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
    halo.addColorStop(0, 'rgba(220,235,255,0.5)'); halo.addColorStop(1, 'rgba(220,235,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, 90, 0, 7); ctx.fill();
    ctx.fillStyle = '#eef4ff'; ctx.beginPath(); ctx.arc(mx, my, 21, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(160,180,210,0.55)';
    ctx.beginPath(); ctx.arc(mx - 7, my + 4, 4.5, 0, 7); ctx.arc(mx + 8, my - 6, 3.2, 0, 7); ctx.fill();
  }
  drawAurora(ctx, w, h, s, t);
}

function drawAurora(ctx, w, h, s, t) {
  const strength = s.mission.aurora;
  if (strength <= 0.03) return;
  for (let band = 0; band < 3; band++) {
    const baseY = h * (0.10 + band * 0.075);
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 26) {
      const y = baseY + Math.sin(x * 0.004 + t * 0.35 + band * 1.7) * h * 0.045
        + Math.sin(x * 0.011 - t * 0.22) * h * 0.02;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = w + 40; x >= -40; x -= 26) {
      const y = baseY + h * (0.13 + band * 0.03)
        + Math.sin(x * 0.004 + t * 0.35 + band * 1.7) * h * 0.045;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, baseY, 0, baseY + h * 0.2);
    const cols = ['rgba(84,255,190,', 'rgba(64,220,255,', 'rgba(170,120,255,'];
    g.addColorStop(0, cols[band] + (0.30 * strength) + ')');
    g.addColorStop(1, cols[band] + '0)');
    ctx.fillStyle = g; ctx.fill();
  }
  // Vertical rays shimmering through the main band.
  ctx.strokeStyle = `rgba(140,255,215,${0.09 * strength})`;
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const x = (i / 25) * w + Math.sin(t * 0.5 + i * 2.1) * 14;
    const top = h * 0.09 + Math.sin(x * 0.004 + t * 0.35) * h * 0.045;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 9, top + h * 0.17); ctx.stroke();
  }
}

function terrainColour(kind, hgt, shade, dark) {
  let base;
  if (kind === 'runway') base = '#c9d9ec';
  else if (kind === 'lake') base = '#9fc6e8';
  else if (kind === 'rock') base = ROCK[clamp(Math.floor(hgt / 260), 0, 2)];
  else if (kind === 'slope') base = SLOPE[clamp(Math.floor(hgt / 110), 0, 2)];
  else base = SNOW[clamp(Math.floor(hgt / 42), 0, 4)];
  return mix(base, shade > 0 ? '#ffffff' : '#33507c', Math.abs(shade) * 0.34 + dark * 0.22);
}

function drawTerrain(ctx, w, h, s, cam) {
  const rows = [];
  for (let i = 0; i <= 34; i++) rows.push(24 * Math.pow(1.215, i));
  const cols = [];
  for (let i = -20; i <= 20; i++) cols.push(i * 0.095);
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const grid = rows.map(d => cols.map(a => {
    const wx = cam.x + sin * d + cos * a * d;
    const wz = cam.z + cos * d - sin * a * d;
    const wy = terrainHeight(wx, wz);
    return { wx, wz, wy, p: project(cam, wx, wy, wz) };
  }));
  for (let i = rows.length - 2; i >= 0; i--) {
    for (let j = 0; j < cols.length - 1; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d = grid[i + 1][j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const shade = clamp((b.wy - a.wy) / 60, -1, 1);
      const fog = clamp((rows[i] - 800) / 5200, 0, 0.58);
      ctx.fillStyle = mix(terrainColour(surfaceKind(a.wx, a.wz, a.wy), a.wy, shade, s.mission.dark), '#22345a', fog);
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  drawRunwayLights(ctx, s, cam);
}

function drawRunwayLights(ctx, s, cam) {
  // Sequenced edge lights and threshold bars on the ice strip.
  for (let z = -700; z <= 700; z += 100) {
    for (const x of [-26, 26]) {
      const p = project(cam, x, terrainHeight(x, z) + 2, z);
      if (!p || p.fwd > 4200) continue;
      const r = clamp(p.scale * 1.5, 1, 6);
      ctx.fillStyle = 'rgba(120,220,255,0.35)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#bdefff';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
  }
  for (let i = -2; i <= 2; i++) {
    const p = project(cam, i * 9, terrainHeight(i * 9, -690) + 1, -690);
    if (p) { ctx.fillStyle = '#5dff9d'; ctx.fillRect(p.x - 3, p.y - 2, 6, 4); }
  }
}

function drawScatter(ctx, s, cam) {
  const items = scatterNear(s.x, s.z)
    .map(o => ({ ...o, p: project(cam, o.x, o.h, o.z) }))
    .filter(o => o.p && o.p.fwd < 2600)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const o of items) {
    const size = o.s * o.p.scale * 13;
    if (size < 2) continue;
    if (o.kind === 'pine') {
      ctx.fillStyle = mix('#173d33', '#0b201c', s.mission.dark);
      for (let k = 0; k < 3; k++) {
        const ww = size * (0.62 - k * 0.16), yy = o.p.y - size * k * 0.42;
        ctx.beginPath();
        ctx.moveTo(o.p.x - ww / 2, yy); ctx.lineTo(o.p.x + ww / 2, yy);
        ctx.lineTo(o.p.x, yy - size * 0.62); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(230,242,255,0.75)';
      ctx.beginPath(); ctx.arc(o.p.x, o.p.y - size * 1.42, size * 0.09, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(170,215,245,0.85)';
      ctx.beginPath();
      ctx.moveTo(o.p.x - size * 0.22, o.p.y); ctx.lineTo(o.p.x + size * 0.05, o.p.y - size * 0.95);
      ctx.lineTo(o.p.x + size * 0.26, o.p.y); ctx.closePath(); ctx.fill();
    }
  }
}

function drawCamp(ctx, s, cam, camp, isTarget, t) {
  const ground = terrainHeight(camp.x, camp.z);
  const p = project(cam, camp.x, ground, camp.z);
  if (!p || p.fwd > 9000) return;
  // Target ring on the snow, pulsing when this camp is next.
  ctx.strokeStyle = isTarget ? camp.colour : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = isTarget ? 3.5 : 2;
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.28) {
    const rx = camp.x + Math.cos(a) * 130, rz = camp.z + Math.sin(a) * 130;
    const q = project(cam, rx, terrainHeight(rx, rz) + 2, rz);
    if (!q) continue;
    a === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
  // Beacon beam so the camp can be found in whiteout.
  if (isTarget) {
    const top = project(cam, camp.x, ground + 520, camp.z);
    if (top) {
      const g = ctx.createLinearGradient(p.x, p.y, top.x, top.y);
      g.addColorStop(0, camp.colour + 'cc'); g.addColorStop(1, camp.colour + '00');
      ctx.strokeStyle = g; ctx.lineWidth = clamp(p.scale * 7, 2, 16);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    }
  }
  // Tents with lit doors, a mast and a red windsock.
  const sc = clamp(p.scale, 0.02, 2.4);
  for (let i = 0; i < 4; i++) {
    const tx = camp.x + (i - 1.5) * 34, tz = camp.z + (i % 2) * 26 - 12;
    const q = project(cam, tx, terrainHeight(tx, tz), tz);
    if (!q) continue;
    const tw = 17 * sc, th = 11 * sc;
    ctx.fillStyle = i % 2 ? '#e8641e' : '#f2f4f6';
    ctx.beginPath();
    ctx.moveTo(q.x - tw, q.y); ctx.lineTo(q.x, q.y - th); ctx.lineTo(q.x + tw, q.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.moveTo(q.x - tw * 0.22, q.y); ctx.lineTo(q.x, q.y - th * 0.62);
    ctx.lineTo(q.x + tw * 0.22, q.y); ctx.closePath(); ctx.fill();
  }
  const glow = ctx.createRadialGradient(p.x, p.y - 6 * sc, 2, p.x, p.y - 6 * sc, 90 * sc + 14);
  glow.addColorStop(0, 'rgba(255,190,90,0.5)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y - 6 * sc, 90 * sc + 14, 0, 7); ctx.fill();
  if (p.fwd < (isTarget ? 5200 : 2400)) {
    ctx.font = `700 ${clamp(13 * sc + 6, 11, 22)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,10,24,0.55)';
    const label = `${camp.name}${isTarget ? ' — DROP HERE' : ''}`;
    const twd = ctx.measureText(label).width;
    ctx.fillRect(p.x - twd / 2 - 8, p.y - 58 * sc - 24, twd + 16, 24);
    ctx.fillStyle = camp.colour;
    ctx.fillText(label, p.x, p.y - 58 * sc - 7);
  }
}

function drawCrates(ctx, s, cam, t) {
  for (const c of [...s.falling, ...s.landedCrates]) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p) continue;
    const sc = clamp(p.scale, 0.05, 3);
    if (c.chute && !c.landed) {
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath(); ctx.arc(p.x, p.y - 15 * sc, 15 * sc, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3e2';
      ctx.beginPath(); ctx.arc(p.x, p.y - 15 * sc, 15 * sc, Math.PI * 1.32, Math.PI * 1.68); ctx.lineTo(p.x, p.y - 15 * sc); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath(); ctx.moveTo(p.x + dx * sc, p.y - 15 * sc); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
    }
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(p.x - 6 * sc, p.y - 5 * sc, 12 * sc, 10 * sc);
    ctx.strokeStyle = '#5d3c17'; ctx.lineWidth = 1.4;
    ctx.strokeRect(p.x - 6 * sc, p.y - 5 * sc, 12 * sc, 10 * sc);
    ctx.beginPath();
    ctx.moveTo(p.x - 6 * sc, p.y); ctx.lineTo(p.x + 6 * sc, p.y); ctx.stroke();
  }
  // Drop prediction marker: where the next crate would land.
  if (s.airborne && s.crates > 0 && targetCamp(s)) {
    const pred = predictDrop(s);
    const p = project(cam, pred.x, terrainHeight(pred.x, pred.z) + 2, pred.z);
    if (p) {
      const pulse = 12 + Math.sin(t * 6) * 3;
      ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - pulse - 7, p.y); ctx.lineTo(p.x - 4, p.y);
      ctx.moveTo(p.x + 4, p.y); ctx.lineTo(p.x + pulse + 7, p.y);
      ctx.moveTo(p.x, p.y - pulse - 7); ctx.lineTo(p.x, p.y - 4);
      ctx.moveTo(p.x, p.y + 4); ctx.lineTo(p.x, p.y + pulse + 7);
      ctx.stroke();
    }
  }
}

export function drawPlane(ctx, w, h, s, t) {
  const cx = w / 2, cy = h * 0.60 - s.pitch * h * 0.10;
  const size = Math.min(w, h) * 0.235;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(s.bank * 0.82);
  // Wing with orange rescue tips and flap deflection.
  const flap = s.flaps ? size * 0.045 : 0;
  ctx.fillStyle = '#eef2f6';
  ctx.beginPath();
  ctx.moveTo(-size * 0.98, -size * 0.05 + flap); ctx.lineTo(-size * 0.16, -size * 0.17);
  ctx.lineTo(size * 0.16, -size * 0.17); ctx.lineTo(size * 0.98, -size * 0.05 + flap);
  ctx.lineTo(size * 0.92, size * 0.055 + flap); ctx.lineTo(-size * 0.92, size * 0.055 + flap);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff6a1a';
  ctx.fillRect(-size * 0.98, -size * 0.05 + flap, size * 0.17, size * 0.105);
  ctx.fillRect(size * 0.81, -size * 0.05 + flap, size * 0.17, size * 0.105);
  // Tailplane and fin.
  ctx.fillStyle = '#dfe7ef';
  ctx.beginPath();
  ctx.moveTo(-size * 0.34, size * 0.30); ctx.lineTo(size * 0.34, size * 0.30);
  ctx.lineTo(size * 0.27, size * 0.38); ctx.lineTo(-size * 0.27, size * 0.38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff6a1a';
  ctx.beginPath();
  ctx.moveTo(-size * 0.035, size * 0.34); ctx.lineTo(0, size * 0.02);
  ctx.lineTo(size * 0.035, size * 0.34); ctx.closePath(); ctx.fill();
  // Fuselage, cabin glass, rescue stripe.
  const body = ctx.createLinearGradient(0, -size * 0.2, 0, size * 0.42);
  body.addColorStop(0, '#ffffff'); body.addColorStop(1, '#c4d2e0');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, size * 0.10, size * 0.145, size * 0.30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff6a1a';
  ctx.fillRect(-size * 0.145, size * 0.16, size * 0.29, size * 0.055);
  ctx.fillStyle = '#17324e';
  ctx.beginPath(); ctx.ellipse(0, -size * 0.055, size * 0.105, size * 0.115, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(170,225,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-size * 0.035, -size * 0.085, size * 0.04, size * 0.06, -0.4, 0, 7); ctx.fill();
  // Skis and struts.
  ctx.strokeStyle = '#33465e'; ctx.lineWidth = size * 0.022;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * size * 0.10, size * 0.26);
    ctx.lineTo(side * size * 0.20, size * 0.44); ctx.stroke();
    ctx.strokeStyle = '#22344a'; ctx.lineWidth = size * 0.035;
    ctx.beginPath(); ctx.moveTo(side * size * 0.20, size * 0.40);
    ctx.lineTo(side * size * 0.20, size * 0.50); ctx.stroke();
    ctx.strokeStyle = '#33465e'; ctx.lineWidth = size * 0.022;
  }
  // Prop blur disc ahead of the nose and blinking nav lights.
  ctx.fillStyle = 'rgba(210,230,250,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -size * 0.10, size * 0.30, size * 0.30, 0, 0, 7); ctx.fill();
  const blink = Math.sin(t * 5.2) > 0.55;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(-size * 0.97, 0, size * 0.022, 0, 7); ctx.fill();
  ctx.fillStyle = '#30ff88';
  ctx.beginPath(); ctx.arc(size * 0.97, 0, size * 0.022, 0, 7); ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, size * 0.36, size * 0.028, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawCockpit(ctx, w, h, s, t) {
  const dashY = h * 0.76;
  ctx.fillStyle = '#101826';
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, dashY + h * 0.06);
  ctx.quadraticCurveTo(w / 2, dashY - h * 0.07, w, dashY + h * 0.06);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2b3d57'; ctx.lineWidth = 3; ctx.stroke();
  // Windshield pillars.
  ctx.strokeStyle = '#0b1220'; ctx.lineWidth = w * 0.018;
  ctx.beginPath(); ctx.moveTo(w * 0.06, h); ctx.lineTo(w * 0.20, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.94, h); ctx.lineTo(w * 0.80, 0); ctx.stroke();
  // Lit round gauges: airspeed, altimeter, artificial horizon, fuel.
  const gauges = [
    { x: 0.43, label: 'KT', frac: s.speedKt / 160, colour: '#7fe7c4' },
    { x: 0.54, label: 'ALT', frac: (s.y % 1000) / 1000, colour: '#9fc7ff' },
    { x: 0.76, label: 'FUEL', frac: s.fuel / 100, colour: '#ffb454' },
    { x: 0.87, label: 'HULL', frac: s.hull / 100, colour: '#ff8fa3' },
  ];
  for (const gdef of gauges) {
    const gx = w * gdef.x, gy = h * 0.885, r = Math.min(w, h) * 0.062;
    ctx.fillStyle = '#060c16'; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#49617f'; ctx.lineWidth = 3; ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
      ctx.strokeStyle = '#cfe2f5'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.lineTo(gx + Math.cos(a) * r * 0.92, gy + Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + clamp(gdef.frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = gdef.colour; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * r * 0.8, gy + Math.sin(na) * r * 0.8); ctx.stroke();
    ctx.fillStyle = '#dbe9f7'; ctx.font = `700 ${r * 0.34}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(gdef.label, gx, gy + r * 0.52);
  }
  // Yoke that follows bank and pitch.
  ctx.save();
  ctx.translate(w * 0.65, h * 0.93); ctx.rotate(s.bank * 0.8);
  ctx.strokeStyle = '#31465f'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(0, 0, Math.min(w, h) * 0.085, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h * 0.07); ctx.stroke();
  ctx.restore();
}

function drawSnowfall(ctx, w, h, s, t) {
  const n = Math.floor(240 * s.mission.snow);
  ctx.strokeStyle = 'rgba(240,248,255,0.75)';
  ctx.lineWidth = 2;
  const drift = -s.bank * 260;
  for (let i = 0; i < n; i++) {
    const speed = 130 + (i % 9) * 34 + s.speedKt * 1.5;
    const x = ((i * 389.3 + t * (drift - 60)) % (w + 80) + w + 80) % (w + 80) - 40;
    const y = ((i * 197.7 + t * speed) % (h + 40) + h + 40) % (h + 40) - 20;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5 - drift * 0.02, y + 11); ctx.stroke();
  }
}

export function drawScene(ctx, w, h, s, view, t) {
  drawSky(ctx, w, h, s, t);
  const cam = makeCamera(s, view, w, h);
  drawTerrain(ctx, w, h, s, cam);
  drawScatter(ctx, s, cam);
  const target = targetCamp(s);
  for (const camp of CAMPS) drawCamp(ctx, s, cam, camp, camp === target, t);
  drawCrates(ctx, s, cam, t);
  if (view === 'cockpit') drawCockpit(ctx, w, h, s, t);
  else drawPlane(ctx, w, h, s, t);
  drawSnowfall(ctx, w, h, s, t);
  // Polar-night vignette keeps the instruments readable.
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  v.addColorStop(0, 'rgba(2,6,18,0)'); v.addColorStop(1, 'rgba(2,6,18,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  return cam;
}

export { onRunway };
