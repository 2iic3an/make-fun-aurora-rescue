// AURORA RESCUE instruments: compass tape with digital heading,
// airspeed and altitude tapes, artificial horizon, throttle/fuel/hull
// bars, crate count, target diamond and stall / terrain warnings.

import { CAMPS, compassName, terrainHeight } from './world.js';
import { targetCamp, headingDeg, windAt, clamp } from './flight.js';
import { project } from './render.js';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(5,12,26,${alpha})`;
  ctx.strokeStyle = 'rgba(140,190,240,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function tape(ctx, x, y, w, h, value, step, fmt, label, colour) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  const pxPer = h / (step * 4);
  const base = Math.round(value / step) * step;
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    const yy = y + h / 2 - (v - value) * pxPer;
    if (yy < y + 8 || yy > y + h - 8) continue;
    ctx.strokeStyle = 'rgba(210,232,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + w - 16, yy); ctx.lineTo(x + w - 5, yy); ctx.stroke();
    ctx.fillStyle = '#cfe4fa'; ctx.fillText(fmt(v), x + w / 2 - 8, yy + 4);
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x + w, y + h / 2); ctx.lineTo(x + w - 12, y + h / 2 - 8);
  ctx.lineTo(x + w - 12, y + h / 2 + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0a1626';
  ctx.beginPath(); ctx.roundRect(x + 5, y + h / 2 - 15, w - 16, 30, 6); ctx.fill();
  ctx.strokeStyle = colour; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '800 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(fmt(Math.round(value)), x + (w - 11) / 2, y + h / 2 + 7);
  ctx.fillStyle = '#9fc7e8'; ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y + 17);
}

function bar(ctx, x, y, w, label, frac, colour, text) {
  ctx.fillStyle = '#cfe4fa'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(20,38,62,0.9)';
  ctx.beginPath(); ctx.roundRect(x + 58, y - 9, w, 14, 7); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) {
    ctx.beginPath(); ctx.roundRect(x + 58, y - 9, Math.max(10, w * clamp(frac, 0, 1)), 14, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffffff'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(text, x + 64 + w, y + 4);
}

export function drawInstruments(ctx, w, h, s, cam, t) {
  const hdg = headingDeg(s);
  // Compass tape across the top with digital heading in the middle.
  panel(ctx, w / 2 - 230, 14, 460, 46);
  ctx.save();
  ctx.beginPath(); ctx.rect(w / 2 - 230, 14, 460, 46); ctx.clip();
  ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const x = w / 2 + (Math.round(hdg / 15) * 15 + d - hdg) * 3.4;
    ctx.fillStyle = deg % 90 === 0 ? '#ffe14d' : '#cfe4fa';
    ctx.fillText(deg % 45 === 0 ? compassName(deg) : String(deg), x, 36);
    ctx.strokeStyle = 'rgba(210,232,255,0.6)';
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, 54); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ff6a1a';
  ctx.beginPath(); ctx.moveTo(w / 2, 60); ctx.lineTo(w / 2 - 8, 46); ctx.lineTo(w / 2 + 8, 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}° ${compassName(hdg)}`, w / 2, 80);

  tape(ctx, 16, h * 0.30, 92, h * 0.34, s.speedKt, 20, v => String(Math.max(0, v)), 'KNOTS', '#7fe7c4');
  tape(ctx, w - 108, h * 0.30, 92, h * 0.34, s.y * 3.281, 200, v => String(Math.max(0, v)), 'ALT FT', '#9fc7ff');

  // Artificial horizon, bottom centre-left.
  const hx = 74, hy = h - 86, hr = 52;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-s.bank);
  ctx.fillStyle = '#2b5f9e'; ctx.fillRect(-hr * 1.4, -hr * 1.4 + s.pitch * 90, hr * 2.8, hr * 1.4);
  ctx.fillStyle = '#d7e5f2'; ctx.fillRect(-hr * 1.4, s.pitch * 90, hr * 2.8, hr * 1.4);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-hr * 1.4, s.pitch * 90); ctx.lineTo(hr * 1.4, s.pitch * 90); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#49617f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - 30, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 7);
  ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 30, hy); ctx.stroke();

  // Bars: throttle, fuel, hull, plus crate pips.
  panel(ctx, 148, h - 142, 330, 128);
  bar(ctx, 164, h - 112, 150, 'THR', s.throttle, '#7fe7c4', `${Math.round(s.throttle * 100)}%`);
  bar(ctx, 164, h - 82, 150, 'FUEL', s.fuel / 100, s.fuel < 18 ? '#ff5147' : '#ffb454', `${Math.round(s.fuel)}`);
  bar(ctx, 164, h - 52, 150, 'HULL', s.hull / 100, s.hull < 40 ? '#ff5147' : '#9fc7ff', `${Math.round(s.hull)}`);
  ctx.fillStyle = '#cfe4fa'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CRATES', 164, h - 22);
  for (let i = 0; i < s.mission.crates; i++) {
    ctx.fillStyle = i < s.crates ? '#ff9a3d' : 'rgba(120,140,165,0.35)';
    ctx.fillRect(228 + i * 22, h - 34, 16, 14);
    ctx.strokeStyle = 'rgba(10,20,36,0.8)'; ctx.strokeRect(228 + i * 22, h - 34, 16, 14);
  }

  drawMissionPanel(ctx, w, h, s);
  drawTargetDiamond(ctx, w, h, s, cam, t);
  drawWarnings(ctx, w, h, s, t);

  if (s.message && s.messageT > 0) {
    ctx.font = '700 19px system-ui, sans-serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(s.message).width;
    panel(ctx, w / 2 - tw / 2 - 18, h * 0.155, tw + 36, 38, 0.72);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(s.message, w / 2, h * 0.155 + 26);
  }
}

function drawMissionPanel(ctx, w, h, s) {
  const pw = 300, px = w - pw - 16, py = 14;
  panel(ctx, px, py, pw, 92 + s.mission.camps.length * 19);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe14d'; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(s.mission.name.toUpperCase(), px + 14, py + 26);
  ctx.font = '600 14px system-ui, sans-serif';
  s.mission.camps.forEach((ci, i) => {
    const camp = CAMPS[ci], yy = py + 52 + i * 19;
    const done = s.delivered[i] !== null, next = i === s.targetIdx;
    ctx.fillStyle = done ? '#5dff9d' : next ? camp.colour : '#8fa8c4';
    ctx.fillText(`${done ? '✓' : next ? '▸' : '·'} ${camp.name}${done ? ` — ${s.delivered[i]} m` : ''}`, px + 14, yy);
  });
  const wind = windAt(s);
  const mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60);
  ctx.fillStyle = '#cfe4fa'; ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`WIND ${Math.round(wind.mag * 1.94)} kt W   ${mins}:${String(secs).padStart(2, '0')}`, px + 14, py + 78 + s.mission.camps.length * 19);
}

function drawTargetDiamond(ctx, w, h, s, cam, t) {
  const camp = targetCamp(s);
  const goal = camp ?? { x: 0, z: 0, name: 'ICE STRIP', colour: '#5dff9d' };
  const gy = camp ? terrainHeight(goal.x, goal.z) + 60 : 40;
  const p = project(cam, goal.x, gy, goal.z);
  const dist = Math.hypot(s.x - goal.x, s.z - goal.z);
  let x, y;
  if (p && p.x > 40 && p.x < w - 40 && p.y > 90 && p.y < h - 60) { x = p.x; y = p.y; }
  else {
    const bearing = Math.atan2(goal.x - s.x, goal.z - s.z);
    let rel = bearing - s.heading;
    rel = ((rel + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    x = clamp(w / 2 + Math.tan(clamp(rel, -1.2, 1.2)) * h, 60, w - 60);
    y = h * 0.30;
  }
  const r = 15 + Math.sin(t * 5) * 2.5;
  ctx.strokeStyle = goal.colour; ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = goal.colour;
  ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill();
  ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,10,24,0.6)';
  const label = `${goal.name} ${(dist / 1000).toFixed(1)} km`;
  ctx.fillRect(x - ctx.measureText(label).width / 2 - 7, y + r + 4, ctx.measureText(label).width + 14, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x, y + r + 20);
}

function drawWarnings(ctx, w, h, s, t) {
  const warnings = [];
  if (s.airborne && s.speedKt < (s.flaps ? 50 : 60)) warnings.push(['STALL', '#ff5147']);
  const agl = s.y - terrainHeight(s.x, s.z);
  if (s.airborne && agl < 55 && s.vspeed < -4) warnings.push(['TERRAIN — PULL UP', '#ff5147']);
  if (s.fuel < 15) warnings.push(['LOW FUEL', '#ffb454']);
  if (s.crates === 0 && targetCamp(s)) warnings.push(['NO CRATES LEFT', '#ffb454']);
  warnings.forEach(([text, colour], i) => {
    if (Math.sin(t * 7) < -0.35 && colour === '#ff5147') return;
    ctx.font = '900 22px system-ui, sans-serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(60,6,6,0.78)';
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 16, h * 0.225 + i * 40, tw + 32, 34, 8); ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = colour;
    ctx.fillText(text, w / 2, h * 0.225 + i * 40 + 24);
  });
}
