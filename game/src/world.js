// AURORA RESCUE world: the Kestrel Shelf, a polar-night rescue ground.
// Terrain is a sum of gaussian peaks over a snow shelf, with a frozen
// lake, a ploughed ice runway and three lit research camps. Everything
// is deterministic so screenshots and replays agree.

export const RUNWAY = { x: 0, z0: -700, z1: 700, width: 46, heading: 0 };

const PEAKS = [
  [-1500, 900, 420, 620], [1400, 1500, 520, 700], [-2100, 2600, 640, 900],
  [1900, 3300, 580, 820], [-900, 4200, 700, 950], [900, 5000, 760, 1000],
  [-2600, 800, 380, 700], [2700, 400, 340, 640], [-1700, -1400, 460, 780],
  [1800, -1700, 500, 840], [0, 6400, 900, 1200], [-3200, 4200, 800, 1100],
  [3300, 4600, 820, 1150], [2600, -600, 300, 560], [-2500, -500, 320, 600],
];

export const CAMPS = [
  { id: 'A', name: 'Camp Sleet', x: 620, z: 2100, colour: '#ffb454' },
  { id: 'B', name: 'Camp Vole', x: -980, z: 3400, colour: '#7fe7c4' },
  { id: 'C', name: 'Camp Nine', x: 420, z: 4700, colour: '#ff8fa3' },
  { id: 'D', name: 'Camp Brine', x: -1500, z: 1500, colour: '#9fc7ff' },
];

export const MISSIONS = [
  {
    id: 1, name: '1 · Aurora Drop',
    brief: 'Drop a supply crate to each of the three lit camps, then land on the ice strip.',
    camps: [0, 1, 2], crates: 6, fuel: 100, wind: 2.5, gust: 1.5,
    snow: 0.35, aurora: 1.0, dark: 0.0, par: 300,
  },
  {
    id: 2, name: '2 · Blizzard Relay',
    brief: 'Four camps, a hard crosswind and driving snow. Lead every drop into the wind.',
    camps: [3, 0, 1, 2], crates: 7, fuel: 88, wind: 7.5, gust: 5.0,
    snow: 1.0, aurora: 0.45, dark: 0.25, par: 360,
  },
  {
    id: 3, name: '3 · Whiteout Nine',
    brief: 'Deep night, thin fuel, five crates for three camps. Fly the beacon, trust the tapes.',
    camps: [2, 1, 0], crates: 5, fuel: 62, wind: 5.0, gust: 6.5,
    snow: 0.7, aurora: 0.8, dark: 0.55, par: 330,
  },
];

function gauss(x, z, px, pz, h, r) {
  const dx = x - px, dz = z - pz;
  return h * Math.exp(-(dx * dx + dz * dz) / (r * r));
}

export function terrainHeight(x, z) {
  let h = 6 + 4 * Math.sin(x * 0.0016 + z * 0.0009) + 3 * Math.cos(z * 0.0021 - x * 0.0007);
  for (const p of PEAKS) h += gauss(x, z, p[0], p[1], p[2], p[3]);
  // Frozen lake east of the strip: dead flat, glassy.
  const lake = ((x - 1250) / 780) ** 2 + ((z - 600) / 1150) ** 2;
  if (lake < 1) h = h * lake + 2 * (1 - lake);
  // Ploughed ice runway and its apron: flat.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z);
  if (rx < 130 && rz < 900) {
    const t = Math.max(rx / 130, rz / 900);
    h = h * t * t + 3 * (1 - t * t);
  }
  // Camp clearings are trampled flat so crates can land.
  for (const c of CAMPS) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < 260) { const t = d / 260; h = h * t + (10 + c.z * 0.004) * (1 - t); }
  }
  return h;
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 && z >= RUNWAY.z0 && z <= RUNWAY.z1;
}

export function surfaceKind(x, z, h) {
  if (onRunway(x, z)) return 'runway';
  const lake = ((x - 1250) / 780) ** 2 + ((z - 600) / 1150) ** 2;
  if (lake < 0.92) return 'lake';
  if (h > 300) return 'rock';
  if (h > 150) return 'slope';
  return 'snow';
}

// Deterministic scatter: pines on low slopes, ice shards on the shelf.
export function scatterNear(cx, cz) {
  const out = [];
  const cell = 170;
  const gx = Math.floor(cx / cell), gz = Math.floor(cz / cell);
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    const a = gx + i, b = gz + j;
    let s = (a * 374761393 + b * 668265263) >>> 0;
    s = ((s ^ (s >> 13)) * 1274126177) >>> 0;
    const r1 = ((s >> 8) & 1023) / 1023, r2 = ((s >> 18) & 1023) / 1023;
    if (r1 < 0.42) continue;
    const x = a * cell + r1 * cell, z = b * cell + r2 * cell;
    if (onRunway(x, z) || Math.abs(x) < 90 && Math.abs(z) < 950) continue;
    const h = terrainHeight(x, z);
    if (h > 240) continue;
    out.push({ x, z, h, kind: r2 > 0.72 ? 'shard' : 'pine', s: 0.7 + r1 * 0.9 });
  }
  return out;
}

export function compassName(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}
