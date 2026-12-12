// Real-time 3D ALPHA character (Three.js). The physique morphs with training level
// (beginner → professional), muscles can be highlighted, and the model can be
// dragged to rotate or tapped to pick a muscle.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const LEVEL_MASS = { beginner: 0.3, intermediate: 0.9, advanced: 1.45, professional: 2 };
const BACK_SIDE = new Set(['back', 'triceps', 'glutes', 'hamstrings']);

const BASE = new THREE.Color('#303137');
const RED = new THREE.Color('#e10600');
const RED_DIM = new THREE.Color('#6e0c0c');
const HOVER = new THREE.Color('#ff3b3b');

// Realistic anatomical body (built from BodyParts3D by scripts/build-body.mjs).
const BODY_URL = '/models/alpha-body.glb';
let bodyPromise = null;
const loadBody = () => (bodyPromise ||= new GLTFLoader().loadAsync(BODY_URL).catch((e) => { bodyPromise = null; throw e; }));
// Realistic look: one natural skin tone over the whole body, black posing trunks,
// and only a soft red tint on the muscle you select.
const REAL = { skin: new THREE.Color('#b98264') };
const TRUNKS = { lo: 0.72, hi: 0.975, halfWidth: 0.2 }; // metres above the floor covered by the posing trunks
const inflateFor = (m) => 0.012 * (m - 0.3); // metres pushed along normals: lean beginner -> massive pro

// Body parts: muscle id (null = structure), shape, and position/scale as a function of mass m.
// The figure faces +z, feet at y = 0, ~1.8 units tall.
function parts() {
  const P = [];
  const add = (muscle, shape, pos, scale, rot = () => [0, 0, 0]) => P.push({ muscle, shape, pos, scale, rot });
  const arm = (s, t, m) => { // point along an arm hanging slightly out from the shoulder
    const a = 0.16 + 0.05 * m; const sx = s * (0.2 + 0.05 * m);
    return [sx + s * Math.sin(a) * t, 1.43 - Math.cos(a) * t];
  };
  // Ellipsoid stretched between two joints (keeps limbs continuous).
  const seg = (muscle, a, b, r) => add(muscle, 'sphere',
    (m) => { const A = a(m), B = b(m); return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]; },
    (m) => { const A = a(m), B = b(m); const len = Math.hypot(B[0] - A[0], B[1] - A[1]); const rr = r(m); return [rr, len / 2 + rr * 0.55, rr * 1.04]; },
    (m) => { const A = a(m), B = b(m); return [0, 0, Math.atan2(-(B[0] - A[0]), B[1] - A[1])]; });
  // Head & neck
  add(null, 'sphere', () => [0, 1.69, 0.01], () => [0.095, 0.115, 0.105]);
  add(null, 'sphere', (m) => [0, 1.56, 0], (m) => [0.055 + 0.015 * m, 0.08, 0.06 + 0.01 * m]);
  // Torso core, pelvis
  add(null, 'sphere', (m) => [0, 1.33, -0.005], (m) => [0.14 + 0.06 * m, 0.17, 0.1 + 0.025 * m]); // ribcage (V-taper)
  add(null, 'sphere', (m) => [0, 1.12, 0], (m) => [0.12 + 0.012 * m, 0.17, 0.088 + 0.008 * m]); // waist
  add(null, 'sphere', () => [0, 0.95, 0], () => [0.15, 0.11, 0.1]);
  // Traps
  for (const s of [-1, 1]) add('back', 'sphere', (m) => [s * (0.07 + 0.02 * m), 1.5, -0.025], (m) => [0.075 + 0.03 * m, 0.04 + 0.015 * m, 0.05 + 0.01 * m], () => [0, 0, s * -0.35]);
  // Chest
  for (const s of [-1, 1]) add('chest', 'sphere', (m) => [s * (0.065 + 0.012 * m), 1.34, 0.06 + 0.02 * m], (m) => [0.07 + 0.025 * m, 0.055 + 0.018 * m, 0.035 + 0.02 * m], () => [0, 0, s * -0.12]);
  // Abs (6-pack) + obliques
  for (const s of [-1, 1]) for (const [i, y] of [1.2, 1.12, 1.04].entries()) {
    add('abs', 'sphere', (m) => [s * 0.036, y, 0.072 + 0.008 * m], (m) => [0.031 + 0.004 * m, 0.036 - i * 0.002, 0.026 + 0.006 * m]);
  }
  for (const s of [-1, 1]) add('abs', 'sphere', (m) => [s * (0.1 + 0.012 * m), 1.08, 0.035], (m) => [0.035 + 0.008 * m, 0.09, 0.055]);
  // Lats (V-taper) and lower back
  for (const s of [-1, 1]) add('back', 'sphere', (m) => [s * (0.095 + 0.04 * m), 1.27, -0.045], (m) => [0.06 + 0.035 * m, 0.15, 0.05 + 0.015 * m], () => [0, 0, s * 0.18]);
  for (const s of [-1, 1]) add('back', 'sphere', () => [s * 0.04, 1.06, -0.075], (m) => [0.035, 0.09, 0.025 + 0.008 * m]);
  // Glutes
  for (const s of [-1, 1]) add('glutes', 'sphere', (m) => [s * 0.07, 0.92, -0.07], (m) => [0.07 + 0.012 * m, 0.08 + 0.01 * m, 0.055 + 0.015 * m]);
  // Arms
  for (const s of [-1, 1]) {
    const tilt = (m) => [0, 0, s * (0.16 + 0.05 * m)];
    const J = (t) => (m) => { const [x, y] = arm(s, t, m); return [x, y, 0]; };
    seg(null, J(0.02), J(0.29), (m) => 0.038 + 0.012 * m); // upper arm
    seg(null, J(0.29), J(0.5), (m) => 0.031 + 0.007 * m); // forearm
    add('shoulders', 'sphere', (m) => [s * (0.205 + 0.05 * m), 1.44, 0], (m) => [0.055 + 0.03 * m, 0.06 + 0.025 * m, 0.058 + 0.028 * m]);
    add('biceps', 'sphere', (m) => { const [x, y] = arm(s, 0.15, m); return [x, y, 0.028]; }, (m) => [0.034 + 0.016 * m, 0.095, 0.036 + 0.02 * m], tilt);
    add('triceps', 'sphere', (m) => { const [x, y] = arm(s, 0.155, m); return [x + s * 0.004, y, -0.03]; }, (m) => [0.038 + 0.016 * m, 0.11, 0.038 + 0.016 * m], tilt);
    add(null, 'sphere', (m) => { const [x, y] = arm(s, 0.275, m); return [x, y, 0]; }, () => [0.034, 0.04, 0.034]);
    add('forearms', 'sphere', (m) => { const [x, y] = arm(s, 0.39, m); return [x, y, 0.005]; }, (m) => [0.03 + 0.012 * m, 0.11, 0.032 + 0.012 * m], tilt);
    add(null, 'sphere', (m) => { const [x, y] = arm(s, 0.53, m); return [x, y, 0.01]; }, () => [0.03, 0.045, 0.022], tilt);
  }
  // Legs
  for (const s of [-1, 1]) {
    const lx = (m) => s * (0.085 + 0.01 * m);
    seg(null, (m) => [lx(m), 0.9, 0], (m) => [lx(m) - s * 0.008, 0.47, 0.005], (m) => 0.066 + 0.014 * m); // thigh
    seg(null, (m) => [lx(m) - s * 0.008, 0.47, 0.005], (m) => [lx(m) - s * 0.012, 0.075, 0.005], (m) => 0.036 + 0.005 * m); // shin
    add('quads', 'sphere', (m) => [lx(m) + s * 0.006, 0.7, 0.025], (m) => [0.06 + 0.022 * m, 0.2, 0.06 + 0.02 * m], () => [0, 0, s * 0.03]);
    add('hamstrings', 'sphere', (m) => [lx(m), 0.69, -0.035], (m) => [0.055 + 0.016 * m, 0.19, 0.05 + 0.016 * m], () => [0, 0, s * 0.03]);
    add(null, 'sphere', (m) => [lx(m) - s * 0.008, 0.47, 0.012], () => [0.042, 0.045, 0.044]);
    add('calves', 'sphere', (m) => [lx(m) - s * 0.01, 0.33, -0.022], (m) => [0.042 + 0.016 * m, 0.12, 0.044 + 0.016 * m]);
    add(null, 'sphere', (m) => [lx(m) - s * 0.012, 0.035, 0.05], () => [0.04, 0.032, 0.1]);
  }
  return P;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grd.addColorStop(0, 'rgba(225,6,0,0.85)'); grd.addColorStop(0.35, 'rgba(225,6,0,0.28)'); grd.addColorStop(1, 'rgba(225,6,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

export default function Character3D({ level = 'intermediate', highlight = [], secondary = [], onSelect, autoRotate = true, height = 360, label, fallback = null }) {
  const host = useRef(null);
  const api = useRef(null);
  const [ok] = useState(() => webglAvailable());

  // Build the scene once.
  useEffect(() => {
    if (!ok || !host.current) return undefined;
    const el = host.current;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'pan-y';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 1.12, 5.1);
    camera.lookAt(0, 1.0, 0);

    scene.add(new THREE.HemisphereLight('#ffffff', '#220000', 0.55));
    const key = new THREE.DirectionalLight('#ffffff', 2.1); key.position.set(2, 3, 3); scene.add(key);
    const rim = new THREE.DirectionalLight('#ff1a1a', 3.2); rim.position.set(-3, 2, -2.5); scene.add(rim);
    const rim2 = new THREE.DirectionalLight('#ff3030', 1.6); rim2.position.set(3, 1, -3); scene.add(rim2);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.001; scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.54, 64), new THREE.MeshBasicMaterial({ color: '#e10600', transparent: true, opacity: 0.7 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);

    const body = new THREE.Group(); scene.add(body);
    const sphere = new THREE.SphereGeometry(1, 40, 28);
    let meshes = []; let real = false;
    const inflate = { value: 0 };
    const buildProcedural = () => {
      meshes = parts().map((d) => {
        const mat = new THREE.MeshPhysicalMaterial({ color: BASE.clone(), roughness: 0.42, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.35, emissive: new THREE.Color('#000000') });
        const mesh = new THREE.Mesh(sphere, mat); mesh.userData = d; body.add(mesh); return mesh;
      });
    };
    // Realistic body: one skin mesh. A morph target wraps the skin onto the muscles (definition),
    // _grow says how much the skin grows with level, _group which muscle group.
    const gs = { value: new Array(12).fill(0) };
    let groupIds = [];
    const buildReal = (gltf) => {
      const src = gltf.scene.clone(true); const list = [];
      const found = []; src.traverse((o) => { if (o.isMesh) found.push(o); });
      found.forEach((o) => {
        groupIds = o.geometry.userData?.groups || gltf.parser.json.meshes[0]?.extras?.groups || [];
        const mat = new THREE.MeshPhysicalMaterial({
          color: REAL.skin.clone(), roughness: 0.5, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.5,
          sheen: 0.55, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb08a'),
        });
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uInflate = inflate; sh.uniforms.uGS = gs;
          sh.vertexShader = 'uniform float uInflate;\nuniform float uGS[12];\nattribute float _group;\nattribute float _grow;\nvarying vec2 vBody;\nvarying float vState;\n'
            + sh.vertexShader.replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
              transformed += objectNormal * uInflate * _grow;
              vBody = vec2(abs(position.x), position.y);
              vState = uGS[int(_group + 0.5)];`);
          sh.fragmentShader = 'varying vec2 vBody;\nvarying float vState;\n' + sh.fragmentShader
            .replace('#include <color_fragment>', `#include <color_fragment>
              float trunks = step(${TRUNKS.lo.toFixed(3)}, vBody.y) * step(vBody.y, ${TRUNKS.hi.toFixed(3)}) * step(vBody.x, ${TRUNKS.halfWidth.toFixed(3)});
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.10, 0.06), clamp(vState, 0.0, 1.0) * 0.8 * (1.0 - trunks));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025, 0.025, 0.03), trunks);`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              totalEmissiveRadiance += vec3(0.35, 0.02, 0.0) * clamp(vState, 0.0, 1.0);`);
        };
        o.material = mat; o.userData = { real: true }; list.push(o);
      });
      body.add(src); meshes = list; real = true;
      // natural studio light for the realistic body: warm key, soft fill, subtle red rims
      key.intensity = 2.6; key.color.set('#fff3e8'); rim.intensity = 1.4; rim2.intensity = 0.7;
      const fill = new THREE.DirectionalLight('#dfe8ff', 0.9); fill.position.set(-2.5, 1.5, 2.5); scene.add(fill);
      camera.position.set(0, 1.1, 5.0); camera.lookAt(0, 1.05, 0);
    };
    const groupAt = (hit) => {
      const g = hit.object.geometry.attributes._group; if (!g || !hit.face) return null;
      const v = Math.round(g.getX(hit.face.a)); return v > 0 ? groupIds[v - 1] || null : null;
    };

    const state = { m: LEVEL_MASS[level] ?? 1, target: LEVEL_MASS[level] ?? 1, rotY: 0, targetRot: null, vel: 0, auto: autoRotate && !reduced, hover: null, highlight: new Set(highlight), secondary: new Set(secondary), onSelect, dirty: true, visible: true, ready: false };
    const applyShape = () => {
      if (real) {
        const t = Math.max(0, (state.m - 0.1) / 1.45); // beginner ~0.15 -> pro ~1.3 (deeper definition)
        for (const mesh of meshes) if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = t;
        inflate.value = inflateFor(state.m); body.scale.set(0.97 + 0.02 * state.m, 1, 0.98 + 0.015 * state.m); return;
      }
      for (const mesh of meshes) {
        const d = mesh.userData;
        mesh.position.set(...d.pos(state.m)); mesh.scale.set(...d.scale(state.m)); mesh.rotation.set(...d.rot(state.m));
      }
    };
    const applyColors = () => {
      for (const mesh of meshes) {
        const { muscle: id } = mesh.userData; const mat = mesh.material;
        const hl = id && state.highlight.has(id); const sec = id && state.secondary.has(id); const hv = id && state.hover === id && state.onSelect;
        if (real) {
          gs.value = [0, ...groupIds.map((g) => (state.highlight.has(g) ? 1 : state.hover === g && state.onSelect ? 0.6 : state.secondary.has(g) ? 0.4 : 0))];
          while (gs.value.length < 12) gs.value.push(0);
          continue;
        }
        mat.color.copy(hv ? HOVER : hl ? RED : sec ? RED_DIM : BASE);
        mat.emissive.set(hl ? '#5a0000' : hv ? '#4a0000' : sec ? '#1a0000' : '#000000');
      }
    };
    let disposed = false;
    loadBody().then((gltf) => { if (disposed) return; buildReal(gltf); applyShape(); applyColors(); state.ready = true; el.classList.remove('loading'); })
      .catch(() => { if (disposed) return; buildProcedural(); applyShape(); applyColors(); state.ready = true; el.classList.remove('loading'); });
    el.classList.add('loading');

    const resize = () => {
      const w = el.clientWidth || 300; const h = el.clientHeight || height;
      renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);

    // Interaction: drag to rotate, tap to select.
    const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2();
    const pick = (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      const hit = ray.intersectObjects(meshes, false)[0];
      return hit ? (real ? groupAt(hit) : hit.object.userData.muscle || null) : null;
    };
    let drag = null;
    const down = (e) => { drag = { x: e.clientX, y: e.clientY, rot: state.rotY, moved: false, t: performance.now() }; state.targetRot = null; };
    const move = (e) => {
      if (drag) {
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 4) drag.moved = true;
        if (drag.moved) { state.rotY = drag.rot + dx * 0.012; state.pauseUntil = performance.now() + 2500; }
      } else if (state.onSelect && e.pointerType === 'mouse') {
        const h = pick(e); if (h !== state.hover) { state.hover = h; applyColors(); renderer.domElement.style.cursor = h ? 'pointer' : 'grab'; }
      }
    };
    const up = (e) => {
      if (drag && !drag.moved && state.onSelect) { const h = pick(e); if (h) state.onSelect(h); }
      drag = null;
    };
    const leave = () => { drag = null; if (state.hover) { state.hover = null; applyColors(); } };
    const c = renderer.domElement;
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); window.addEventListener('pointerup', up); c.addEventListener('pointerleave', leave);
    c.style.cursor = 'grab';

    const io = new IntersectionObserver(([e]) => { state.visible = e.isIntersecting; }, { threshold: 0.01 });
    io.observe(el);

    let raf = 0; let last = performance.now();
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!state.visible || document.hidden) return;
      if (Math.abs(state.m - state.target) > 0.002) { state.m += (state.target - state.m) * Math.min(1, dt * 4); applyShape(); }
      if (state.targetRot != null) {
        let diff = state.targetRot - state.rotY; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        state.rotY += diff * Math.min(1, dt * 4); if (Math.abs(diff) < 0.002) state.targetRot = null;
      } else if (state.auto && !drag && !(state.pauseUntil > now)) state.rotY += dt * 0.45;
      body.rotation.y = state.rotY;
      ring.material.opacity = 0.45 + Math.sin(now / 600) * 0.2;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    api.current = { state, applyColors };
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointerup', up);
      disposed = true; sphere.dispose(); meshes.forEach((m) => m.material.dispose());
      floor.geometry.dispose(); floor.material.map.dispose(); floor.material.dispose(); ring.geometry.dispose(); ring.material.dispose();
      renderer.dispose(); renderer.forceContextLoss?.(); c.remove(); api.current = null;
    };
  }, [ok]); // eslint-disable-line react-hooks/exhaustive-deps

  // React to prop changes without rebuilding the scene.
  useEffect(() => { const a = api.current; if (a) a.state.target = LEVEL_MASS[level] ?? 1; }, [level]);
  useEffect(() => { const a = api.current; if (a) { a.state.onSelect = onSelect; a.state.auto = autoRotate && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } }, [onSelect, autoRotate]);
  const hKey = [].concat(highlight).join(','); const sKey = [].concat(secondary).join(',');
  useEffect(() => {
    const a = api.current; if (!a) return;
    a.state.highlight = new Set([].concat(highlight)); a.state.secondary = new Set([].concat(secondary)); a.applyColors();
    const first = [].concat(highlight)[0];
    if (first && !autoRotate) a.state.targetRot = BACK_SIDE.has(first) ? Math.PI : 0;
  }, [hKey, sKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ok) return fallback;
  return <div ref={host} className="char3d" style={{ height }} role="img" aria-label={label || `3D ${level} physique${[].concat(highlight).length ? `, highlighting ${[].concat(highlight).join(', ')}` : ''}. Drag to rotate.`} />;
}
