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
// Output: one mesh per app muscle group (chest, back, shoulders, biceps, triceps, forearms, abs,
// quads, hamstrings, glutes, calves) plus "muscle" (other muscles), "bone" and "skin" (head, hands, feet).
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
plan.set('FJ2810', 'skin');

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
const toThree = (x, y, z) => [x / 1000, (z + 78.2) / 1000, -y / 1000];

// Skin: keep only the head/neck, hands and feet (muscles show everywhere else).
const keepSkin = (x, y, z) => z > 1415 || (Math.abs(x) > 215 && z < 790) || z < 25;

const groups = new Map();
const weld = (pos, idx) => {
  const map = new Map(); const np = []; const remap = new Uint32Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const k = `${pos[i * 3].toFixed(2)},${pos[i * 3 + 1].toFixed(2)},${pos[i * 3 + 2].toFixed(2)}`;
    let j = map.get(k); if (j === undefined) { j = np.length / 3; map.set(k, j); np.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
    remap[i] = j;
  }
  return { pos: new Float32Array(np), idx: idx.map((i) => remap[i]) };
};

await MeshoptSimplifier.ready;
const RATIO = { skin: 0.12, bone: 0.03, muscle: 0.045, named: 0.07 };
let used = 0;
for (const [file, group] of plan) {
  const p = path.join(dir, 'obj', `${file}.obj`); if (!fs.existsSync(p)) continue;
  let { pos, idx } = readObj(p);
  if (group === 'skin') {
    const keep = [];
    for (let t = 0; t < idx.length; t += 3) {
      const c = [0, 1, 2].map((a) => (pos[idx[t] * 3 + a] + pos[idx[t + 1] * 3 + a] + pos[idx[t + 2] * 3 + a]) / 3);
      if (keepSkin(...c)) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    idx = new Uint32Array(keep);
  }
  ({ pos, idx } = weld(pos, idx));
  const ratio = RATIO[group] ?? RATIO.named;
  const target = Math.max(60, Math.floor((idx.length * ratio) / 3) * 3);
  const [simp] = MeshoptSimplifier.simplify(idx, pos, 3, target, 0.02, ['LockBorder']);
  const g = groups.get(group) || { pos: [], idx: [] };
  const base = g.pos.length / 3;
  // compact: only vertices referenced
  const remap = new Map();
  for (const i of simp) {
    if (!remap.has(i)) { remap.set(i, base + remap.size); g.pos.push(...toThree(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); }
    g.idx.push(remap.get(i));
  }
  groups.set(group, g); used++;
}

// ---------- smooth normals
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

// ---------- minimal GLB writer
const bufs = []; const views = []; const accessors = []; const meshes = []; const nodes = [];
let offset = 0;
const pushView = (arr, target) => {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (b.length % 4)) % 4;
  bufs.push(b, Buffer.alloc(pad)); views.push({ buffer: 0, byteOffset: offset, byteLength: b.length, target }); offset += b.length + pad;
  return views.length - 1;
};
const summary = {};
for (const [name, g] of groups) {
  const pos = new Float32Array(g.pos); const idx = new Uint32Array(g.idx); const nor = normals(pos, idx);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], pos[i + a]); max[a] = Math.max(max[a], pos[i + a]); }
  accessors.push({ bufferView: pushView(pos, 34962), componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max });
  accessors.push({ bufferView: pushView(nor, 34962), componentType: 5126, count: nor.length / 3, type: 'VEC3' });
  accessors.push({ bufferView: pushView(idx, 34963), componentType: 5125, count: idx.length, type: 'SCALAR' });
  const a = accessors.length;
  meshes.push({ name, primitives: [{ attributes: { POSITION: a - 3, NORMAL: a - 2 }, indices: a - 1 }] });
  nodes.push({ name, mesh: meshes.length - 1 });
  summary[name] = idx.length / 3;
}
const bin = Buffer.concat(bufs);
const json = {
  asset: { version: '2.0', generator: 'alpha-muscles build-body', copyright: 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International' },
  scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }],
};
let jb = Buffer.from(JSON.stringify(json)); jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jb.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([header, ch(jb.length, 0x4e4f534a), jb, ch(bin.length, 0x004e4942), bin]));
console.log(`elements used: ${used}`); console.log('triangles per group:', summary);
console.log(`wrote ${out} (${(fs.statSync(out).size / 1e6).toFixed(2)} MB)`);
