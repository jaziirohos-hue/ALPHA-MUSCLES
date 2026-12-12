// Builds client/public/models/alpha-body.glb from the free BodyParts3D anatomy database.
//
// Data: "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"
//   https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
//
// Usage:
//   1. Download and unzip isa_BP3D_4.0_obj_99.zip (+ FJ2810.obj "skin" from partof_BP3D_4.0_obj_99.zip)
//      into <dir>/obj, and put isa_element_parts.txt and partof_element_parts.txt in <dir>.
//   2. node scripts/build-body.mjs <dir>
//
// Output: one realistic skin mesh ("body") with
//   - a morph target that shrink-wraps the skin onto the muscles underneath (muscle definition),
//   - _GROUP: which app muscle group lies under each skin vertex (1-11, 0 = none),
//   - _GROW: how much the skin there grows with level (smoothly blended per muscle group).
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptSimplifier } from 'meshoptimizer';

const dir = process.argv[2];
if (!dir) { console.error('usage: node scripts/build-body.mjs <bodyparts3d dir>'); process.exit(1); }
const out = path.resolve('client/public/models/alpha-body.glb');

// ---------- concept names per element file
const concepts = new Map();
for (const f of ['isa_element_parts.txt', 'partof_element_parts.txt']) {
  const p = path.join(dir, f); if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split('\n').slice(1)) {
    const [, name, file] = line.split('\t'); if (!file) continue;
    const k = file.trim(); if (!concepts.has(k)) concepts.set(k, new Set());
    concepts.get(k).add(name.toLowerCase().replace(/^(left|right) /, ''));
  }
}

const GROUPS = [
  ['chest', /pectoralis (major|minor)/],
  ['shoulders', /deltoid|supraspinatus|infraspinatus|teres minor/],
  ['back', /trapezius|latissimus|rhomboid|teres major|iliocostalis|longissimus|spinalis|erector|levator scapulae|serratus posterior|quadratus lumborum/],
  ['biceps', /biceps brachii|brachialis\b|coracobrachialis/],
  ['triceps', /triceps brachii|anconeus/],
  ['forearms', /brachioradialis|carpi|palmaris|pronator|supinator|flexor digitorum superficialis|flexor digitorum profundus|extensor digitorum(?! longus| brevis)|flexor pollicis longus|abductor pollicis longus|extensor pollicis|extensor indicis|extensor digiti minimi/],
  ['abs', /rectus abdominis|oblique(?!.*capitis)|transversus abdominis|pyramidalis|serratus anterior/],
  ['glutes', /gluteus|piriformis/],
  ['quads', /rectus femoris|vastus|sartorius|tensor fasciae latae|adductor|gracilis|pectineus/],
  ['hamstrings', /biceps femoris|semitendinosus|semimembranosus/],
  ['calves', /gastrocnemius|soleus|plantaris|tibialis|fibularis|peroneus|extensor digitorum longus|extensor hallucis longus|flexor digitorum longus|flexor hallucis longus/],
];
const SKIP_MUSCLE = /muscle of (head|face|larynx|pharynx|tongue|orbit|soft palate|auditory)|extra-ocular|diaphragm|levator ani|coccygeus|sphincter|cremaster|muscle of (hand|foot)|lumbrical|interosseous|thenar|hypothenar|plantar|pharyngeal|laryngeal|uvula|palat/;
const SKIP_BONE = /skull|cranial|facial bone|mandible|maxilla|tooth|hyoid|ossicle|auditory|nasal|carpal|tarsal|phalanx|metacarpal|metatarsal|sesamoid|bone of (hand|foot)|cartilage/;

const has = (set, re) => [...set].some((n) => re.test(n));
const plan = new Map(); // element -> group
for (const [file, names] of concepts) {
  const muscle = names.has('muscle organ') || names.has('head of muscle organ') || names.has('zone of muscle organ');
  if (muscle) {
    if (has(names, SKIP_MUSCLE)) continue;
    const g = GROUPS.find(([, re]) => has(names, re));
    plan.set(file, g ? g[0] : 'muscle');
  } else if (names.has('bone organ') && !has(names, SKIP_BONE)) plan.set(file, 'bone');
}

const GROUP_IDS = GROUPS.map(([id]) => id); // _GROUP = index + 1

// ---------- OBJ parsing
function readObj(file) {
  const txt = fs.readFileSync(file, 'utf8');
  const pos = []; const idx = [];
  for (const line of txt.split('\n')) {
    if (line.startsWith('v ')) { const [, x, y, z] = line.trim().split(/\s+/); pos.push(+x, +y, +z); }
    else if (line.startsWith('f ')) {
      const v = line.trim().split(/\s+/).slice(1).map((t) => parseInt(t, 10) - 1);
      for (let i = 1; i < v.length - 1; i++) idx.push(v[0], v[i], v[i + 1]);
    }
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

// BodyParts3D: x = left/right, y = back(+)/front(-), z = up, millimetres.
// Three.js: y up, facing +z, metres, feet on the floor.
const toThree = (p) => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { o[i] = p[i] / 1000; o[i + 1] = (p[i + 2] + 78.2) / 1000; o[i + 2] = -p[i + 1] / 1000; } return o; };

// Merge vertices closer than `tol` (same units as the data) so the surface has no seams.
const weld = (pos, idx, tol = 1e-5) => {
  const map = new Map(); const np = []; const remap = new Uint32Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const k = `${Math.round(pos[i * 3] / tol)},${Math.round(pos[i * 3 + 1] / tol)},${Math.round(pos[i * 3 + 2] / tol)}`;
    let j = map.get(k); if (j === undefined) { j = np.length / 3; map.set(k, j); np.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
    remap[i] = j;
  }
  return { pos: new Float32Array(np), idx: idx.map((i) => remap[i]) };
};

function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { n[v * 3] += nx; n[v * 3 + 1] += ny; n[v * 3 + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

const neighbours = (count, idx) => {
  const nb = Array.from({ length: count }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3]; nb[a].add(b); nb[b].add(a); }
  return nb.map((s) => [...s]);
};

// ---------- muscles: full-resolution surface points with their group, in a spatial grid
await MeshoptSimplifier.ready;
const CELL = 0.02; const REACH = 0.05; // metres
const grid = new Map(); const key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
let used = 0; let mpts = 0;
for (const [file, group] of plan) {
  if (group === 'bone') continue;
  const p = path.join(dir, 'obj', `${file}.obj`); if (!fs.existsSync(p)) continue;
  const m = weld(...Object.values(readObj(p)));
  const pos = toThree(m.pos); const nor = normals(pos, m.idx);
  const gi = GROUP_IDS.indexOf(group) + 1;
  for (let i = 0; i < pos.length; i += 3) {
    const k = key(pos[i], pos[i + 1], pos[i + 2]); let c = grid.get(k); if (!c) grid.set(k, (c = []));
    c.push(pos[i], pos[i + 1], pos[i + 2], nor[i], nor[i + 1], nor[i + 2], gi); mpts++;
  }
  used++;
}
console.log(`muscle elements: ${used}, surface points: ${mpts}`);

// ---------- skin
let skin = readObj(path.join(dir, 'obj', 'FJ2810.obj'));
skin = weld(skin.pos, skin.idx, 0.4); // 0.4 mm
{ const keep = []; for (let t = 0; t < skin.idx.length; t += 3) { const [a, b, c] = [skin.idx[t], skin.idx[t + 1], skin.idx[t + 2]]; if (a !== b && b !== c && a !== c) keep.push(a, b, c); } skin.idx = new Uint32Array(keep); }
{
  const target = Math.floor((skin.idx.length * 0.42) / 3) * 3;
  const [simp] = MeshoptSimplifier.simplify(skin.idx, skin.pos, 3, target, 0.01, []);
  const remap = new Map(); const np = []; const ni = [];
  for (const i of simp) { if (!remap.has(i)) { remap.set(i, remap.size); np.push(skin.pos[i * 3], skin.pos[i * 3 + 1], skin.pos[i * 3 + 2]); } ni.push(remap.get(i)); }
  skin = { pos: new Float32Array(np), idx: new Uint32Array(ni) };
}
const N = skin.pos.length / 3;
// Flatten the genital area into a smooth shape (covered by posing trunks in the app).
let flattened = 0;
for (let i = 0; i < N; i++) {
  const x = skin.pos[i * 3], z = skin.pos[i * 3 + 2];
  if (Math.abs(x) < 80 && z > 540 && z < 800) {
    const t = Math.min(1, (80 - Math.abs(x)) / 30) * Math.min(1, (z - 540) / 40, (800 - z) / 30);
    const flat = -150 - 18 * Math.sin(((z - 540) / 260) * Math.PI);
    if (skin.pos[i * 3 + 1] < flat) { skin.pos[i * 3 + 1] += (flat - skin.pos[i * 3 + 1]) * t; flattened++; }
  }
}
console.log(`flattened ${flattened} vertices`);
const pos = toThree(skin.pos); const idx = skin.idx;
// Some scanned triangles face inward: flip any triangle that disagrees with its neighbourhood.
let flipped = 0;
for (let pass = 0; pass < 3; pass++) {
  const vn = normals(pos, idx);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    let dot = 0; for (const v of [a, b, c]) dot += nx * vn[v * 3] + ny * vn[v * 3 + 1] + nz * vn[v * 3 + 2];
    if (dot < 0) { idx[t + 1] = c; idx[t + 2] = b; flipped++; }
  }
}
console.log(`flipped ${flipped} inward triangles`);
const nor = normals(pos, idx);
const nb = neighbours(N, idx);

// Head, hands and feet keep their scanned shape.
const keepAsIs = (x, z) => z > 1440 || (Math.abs(x) > 225 && z < 800) || z < 60;
// For each skin vertex, find the muscle surface beneath it.
const disp = new Float32Array(N * 3); const group = new Float32Array(N); const weight = new Float32Array(N);
const R = Math.ceil(REACH / CELL);
for (let i = 0; i < N; i++) {
  const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL);
  let best = Infinity, bi = null, bc = null;
  for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) {
    const cell = grid.get(`${cx + a},${cy + b},${cz + c}`); if (!cell) continue;
    for (let j = 0; j < cell.length; j += 7) {
      const d = (cell[j] - x) ** 2 + (cell[j + 1] - y) ** 2 + (cell[j + 2] - z) ** 2;
      if (d < best) { best = d; bi = j; bc = cell; }
    }
  }
  const d = Math.sqrt(best);
  if (!bc || d > REACH || keepAsIs(skin.pos[i * 3], skin.pos[i * 3 + 2])) continue;
  // stop 2.5 mm above the muscle surface
  const tx = bc[bi] + bc[bi + 3] * 0.0025, ty = bc[bi + 1] + bc[bi + 4] * 0.0025, tz = bc[bi + 2] + bc[bi + 5] * 0.0025;
  const w = Math.min(1, (REACH - d) / 0.015);
  disp[i * 3] = (tx - x) * w; disp[i * 3 + 1] = (ty - y) * w; disp[i * 3 + 2] = (tz - z) * w;
  group[i] = bc[bi + 6]; weight[i] = w;
}
// Smooth the displacement a little so the wrapped skin has no spikes.
for (let it = 0; it < 2; it++) {
  const nd = new Float32Array(disp); const nw = new Float32Array(weight);
  for (let i = 0; i < N; i++) {
    const n = nb[i]; if (!n.length) continue;
    let sx = 0, sy = 0, sz = 0, sw = 0;
    for (const j of n) { sx += disp[j * 3]; sy += disp[j * 3 + 1]; sz += disp[j * 3 + 2]; sw += weight[j]; }
    nd[i * 3] = disp[i * 3] * 0.5 + (sx / n.length) * 0.5; nd[i * 3 + 1] = disp[i * 3 + 1] * 0.5 + (sy / n.length) * 0.5; nd[i * 3 + 2] = disp[i * 3 + 2] * 0.5 + (sz / n.length) * 0.5;
    nw[i] = weight[i] * 0.5 + (sw / n.length) * 0.5;
  }
  disp.set(nd); weight.set(nw);
}
// How much each muscle group grows with level (wide shoulders, chest, arms, lats and quads; tight
// waist), blended smoothly across the skin so group borders never crack.
const GROWTH = { chest: 1.3, shoulders: 1.7, back: 1.5, biceps: 1.6, triceps: 1.6, forearms: 0.9, abs: 0.2, glutes: 0.9, quads: 1.3, hamstrings: 1.1, calves: 1.0 };
const smooth = (arr, iters) => {
  for (let it = 0; it < iters; it++) {
    const next = new Float32Array(arr);
    for (let i = 0; i < N; i++) { const n = nb[i]; if (!n.length) continue; let sum = 0; for (const j of n) sum += arr[j]; next[i] = arr[i] * 0.4 + (sum / n.length) * 0.6; }
    arr.set(next);
  }
  return arr;
};
// Mask: 0 on head, hands, feet and the groin (under the trunks), fading in smoothly.
const mask = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const x = skin.pos[i * 3], y = skin.pos[i * 3 + 1], z = skin.pos[i * 3 + 2];
  const groin = Math.abs(x) < 75 && z > 540 && z < 800 && y < -100;
  mask[i] = keepAsIs(x, z) || groin ? 0 : 1;
}
smooth(mask, 8);
const growth = new Float32Array(N);
for (let i = 0; i < N; i++) growth[i] = weight[i] * (group[i] ? GROWTH[GROUP_IDS[group[i] - 1]] ?? 1 : 0);
smooth(growth, 10);
for (let i = 0; i < N; i++) { growth[i] *= mask[i]; disp[i * 3] *= mask[i]; disp[i * 3 + 1] *= mask[i]; disp[i * 3 + 2] *= mask[i]; }
const wrapped = new Float32Array(pos.length); for (let i = 0; i < pos.length; i++) wrapped[i] = pos[i] + disp[i];
const wnor = normals(wrapped, idx); const dnor = new Float32Array(pos.length); for (let i = 0; i < pos.length; i++) dnor[i] = wnor[i] - nor[i];
const counts = {}; for (const g of group) counts[g ? GROUP_IDS[g - 1] : 'none'] = (counts[g ? GROUP_IDS[g - 1] : 'none'] || 0) + 1;

// ---------- minimal GLB writer
const bufs = []; const views = []; const accessors = [];
let offset = 0;
const view = (arr, target) => {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (b.length % 4)) % 4;
  bufs.push(b, Buffer.alloc(pad)); views.push({ buffer: 0, byteOffset: offset, byteLength: b.length, ...(target ? { target } : {}) }); offset += b.length + pad;
  return views.length - 1;
};
const acc = (arr, type, componentType, target, extra = {}) => { accessors.push({ bufferView: view(arr, target), componentType, count: arr.length / (type === 'VEC3' ? 3 : 1), type, ...extra }); return accessors.length - 1; };
const bounds = (p) => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], p[i + a]); max[a] = Math.max(max[a], p[i + a]); } return { min, max }; };
const prim = {
  attributes: {
    POSITION: acc(pos, 'VEC3', 5126, 34962, bounds(pos)), NORMAL: acc(nor, 'VEC3', 5126, 34962),
    _GROUP: acc(group, 'SCALAR', 5126, 34962), _GROW: acc(growth, 'SCALAR', 5126, 34962),
  },
  indices: acc(idx, 'SCALAR', 5125, 34963),
  targets: [{ POSITION: acc(disp, 'VEC3', 5126, 34962, bounds(disp)), NORMAL: acc(dnor, 'VEC3', 5126, 34962) }],
};
const bin = Buffer.concat(bufs);
const json = {
  asset: { version: '2.0', generator: 'alpha-muscles build-body', copyright: 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International' },
  scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'body', mesh: 0 }],
  meshes: [{ name: 'body', primitives: [prim], weights: [0], extras: { targetNames: ['muscle'], groups: GROUP_IDS } }],
  accessors, bufferViews: views, buffers: [{ byteLength: bin.length }],
};
let jb = Buffer.from(JSON.stringify(json)); jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jb.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([header, ch(jb.length, 0x4e4f534a), jb, ch(bin.length, 0x004e4942), bin]));
console.log(`skin: ${N} vertices, ${idx.length / 3} triangles; vertices per group:`, counts);
console.log(`wrote ${out} (${(fs.statSync(out).size / 1e6).toFixed(2)} MB)`);
