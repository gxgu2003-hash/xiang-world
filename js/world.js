// The cottage. Units are metres. Floor is y = 0.
// Plan axes: x runs east (west wall at x = 0), z runs south (entry wall at z = 0).
// House size follows the structural model; furniture follows the Berkeley room plan.
import * as THREE from 'three';
import { B, C, S, group, mat, glass, canvasTex, rng, shadows, bakeStatic } from './kit.js';

const T = 0.1;          // wall thickness
const H = 2.04;         // wall plate height
const RIDGE_X = 1.74;   // ridge beam line
const RIDGE_Y = 2.6;    // gable peak
const ROOM_W = 3.48, KITCHEN_Z = 4.41, ROOM_L = 6.46, BATH_E = 4.06;

const COL = {
  wall: '#8b6448', wallDark: '#6e4c36', beam: '#4a3326', floor: '#8a5a3b', wood: '#b9824f', woodLight: '#d2a676',
  white: '#f3f0e9', offwhite: '#e8e2d6', black: '#2b2a2d', metal: '#9aa1a8', pink: '#f2c4cf', yellow: '#f3c13a',
  grey: '#8f969c', denim: '#4f74ab', green: '#5f9c4a', leaf: '#6fae54', soil: '#5b4031', cream: '#efe6d2',
};

/* ---------------- textures ---------------- */
const boardTex = (base, w = 128, boards = 6, rot = false) => canvasTex(w, w, (g, W, Hh) => {
  const r = rng(3);
  const bw = W / boards;
  for (let i = 0; i < boards; i++) {
    const c = new THREE.Color(base).offsetHSL(0, 0, (r() - 0.5) * 0.06);
    g.fillStyle = '#' + c.getHexString();
    if (rot) g.fillRect(0, i * bw, W, bw); else g.fillRect(i * bw, 0, bw, Hh);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    if (rot) g.fillRect(0, i * bw, W, 1.5); else g.fillRect(i * bw, 0, 1.5, Hh);
  }
}, { repeat: [1, 1] });

const tileTex = (a, b) => canvasTex(64, 64, (g, W) => {
  g.fillStyle = a; g.fillRect(0, 0, W, W);
  g.fillStyle = b; g.fillRect(0, 0, W / 2, W / 2); g.fillRect(W / 2, W / 2, W / 2, W / 2);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.strokeRect(0, 0, W, W);
}, { repeat: [1, 1] });

/* ---------------- walls ---------------- */
// A wall from (x1,z1) to (x2,z2). top(u) gives height along the wall.
// openings: [{u0,u1,sill,head,kind}] measured along the wall from its start.
function wallMesh(len, topAt, openings, material) {
  const doors = openings.filter((o) => o.sill <= 0.001).sort((a, b) => a.u0 - b.u0);
  const wins = openings.filter((o) => o.sill > 0.001);
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (const d of doors) { s.lineTo(d.u0, 0); s.lineTo(d.u0, d.head); s.lineTo(d.u1, d.head); s.lineTo(d.u1, 0); }
  s.lineTo(len, 0);
  const steps = 16;
  for (let i = steps; i >= 0; i--) { const u = (len * i) / steps; s.lineTo(u, topAt(u)); }
  s.lineTo(0, 0);
  for (const w of wins) {
    const h = new THREE.Path();
    h.moveTo(w.u0, w.sill); h.lineTo(w.u1, w.sill); h.lineTo(w.u1, w.head); h.lineTo(w.u0, w.head); h.lineTo(w.u0, w.sill);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false });
  g.translate(0, 0, -T / 2);
  return new THREE.Mesh(g, material);
}

function stubMesh(len, h, openings, material) {
  const doors = openings.filter((o) => o.sill <= 0.001).sort((a, b) => a.u0 - b.u0);
  const g = new THREE.Group();
  let u = 0;
  for (const d of [...doors, { u0: len, u1: len }]) {
    if (d.u0 - u > 0.01) B(g, d.u0 - u, h, T + 0.002, material, (u + d.u0) / 2, 0, 0, 0.004);
    u = d.u1;
  }
  return g;
}

export function addWall(parent, walls, spec) {
  const { a, b, top = () => H, openings = [], center, cut = 0.22, interior = false, frame } = spec;
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const g = group(parent, a[0], 0, a[1], -Math.atan2(dz, dx));
  g.userData.noBake = true;
  const wallMat = interior ? mat(COL.wallDark) : spec.material;
  const full = wallMesh(len, top, openings, wallMat);
  const stub = stubMesh(len, cut, openings, wallMat);
  g.add(full); g.add(stub);
  // window glass + frames
  for (const o of openings) {
    const w = o.u1 - o.u0, h = o.head - o.sill, cx = (o.u0 + o.u1) / 2;
    const fr = group(full, 0, 0, 0);
    const frameCol = frame || (o.kind === 'door' ? COL.white : COL.offwhite);
    B(fr, w + 0.06, 0.04, T + 0.03, frameCol, cx, o.head, 0, 0.006);
    if (o.sill > 0) B(fr, w + 0.06, 0.04, T + 0.06, frameCol, cx, o.sill - 0.04, 0, 0.006);
    B(fr, 0.04, h, T + 0.03, frameCol, o.u0 - 0.02, o.sill, 0, 0.006);
    B(fr, 0.04, h, T + 0.03, frameCol, o.u1 + 0.02, o.sill, 0, 0.006);
    if (o.kind === 'door' && o.glass !== false) {
      const leaf = group(full, 0, 0, 0);
      B(leaf, w, 0.08, 0.04, COL.white, cx, 0, 0, 0.004);
      B(leaf, w, 0.06, 0.04, COL.white, cx, h - 0.06, 0, 0.004);
      B(leaf, 0.06, h, 0.04, COL.white, o.u0 + 0.03, 0, 0, 0.004);
      B(leaf, 0.06, h, 0.04, COL.white, o.u1 - 0.03, 0, 0, 0.004);
      const gl = B(leaf, w - 0.1, h - 0.14, 0.012, glass(), cx, 0.08, 0, 0);
      gl.userData.window = true;
      C(leaf, 0.015, 0.015, 0.1, COL.metal, o.u1 - 0.1, 1.0, 0.04, 6).rotation.x = Math.PI / 2;
      if (spec.onDoor) spec.onDoor(leaf, o);
    } else if (o.kind !== 'door') {
      const gl = B(full, w, h, 0.012, glass(), cx, o.sill, 0, 0);
      gl.userData.window = true;
      B(full, 0.025, h, 0.03, frame || COL.offwhite, cx, o.sill, 0, 0.004);
    }
  }
  const mid = new THREE.Vector3((a[0] + b[0]) / 2, 1, (a[1] + b[1]) / 2);
  let n = new THREE.Vector3(-dz, 0, dx).normalize();
  if (n.dot(mid.clone().sub(new THREE.Vector3(center[0], 1, center[1]))) < 0) n.negate();
  walls.push({ full, stub, mid, n, interior });
  return g;
}

/* ---------------- furniture ---------------- */
function desk(p, w, d, h, top = COL.wood, legs = COL.wood) {
  B(p, w, 0.035, d, top, 0, h - 0.035, 0, 0.008);
  for (const sx of [-1, 1]) B(p, 0.04, h - 0.035, d - 0.04, legs, sx * (w / 2 - 0.03), 0, 0, 0.006);
  B(p, w - 0.08, 0.08, 0.02, legs, 0, h - 0.12, -d / 2 + 0.03, 0.004);
}

function screenTex(kind) {
  return canvasTex(256, 160, (g, W, Hh) => {
    if (kind === 'laptop') {
      const gr = g.createLinearGradient(0, 0, W, Hh); gr.addColorStop(0, '#6b3fa0'); gr.addColorStop(1, '#e06ab0');
      g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
      for (let y = 10; y < Hh - 20; y += 18) for (let x = 8; x < 90; x += 18) { g.fillStyle = ['#ffd36b', '#8fd3ff', '#fff', '#ff9fb2'][(x + y) % 4]; g.fillRect(x, y, 10, 10); }
      g.fillStyle = '#2b1b3d'; g.fillRect(120, 40, 110, 70); g.fillStyle = '#ffcf5a'; g.fillRect(130, 50, 40, 6);
      g.fillStyle = '#1b1b24'; g.fillRect(0, Hh - 12, W, 12);
    } else {
      const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#9fd2f2'); gr.addColorStop(1, '#5fa6d8');
      g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
      // a tiny version of this very room
      g.fillStyle = '#8b6448'; g.beginPath(); g.moveTo(80, 110); g.lineTo(128, 135); g.lineTo(186, 104); g.lineTo(138, 80); g.closePath(); g.fill();
      g.fillStyle = '#c98f5a'; g.beginPath(); g.moveTo(86, 108); g.lineTo(128, 129); g.lineTo(178, 104); g.lineTo(136, 84); g.closePath(); g.fill();
      g.fillStyle = '#f3f0e9'; g.fillRect(112, 88, 18, 12); g.fillStyle = '#5b8bd6'; g.fillRect(140, 96, 14, 10);
      g.fillStyle = '#f19e4a'; g.fillRect(100, 100, 8, 14);
      g.fillStyle = '#1b1b24'; g.fillRect(0, Hh - 10, W, 10);
    }
  });
}

function monitor(p, x, z, w = 0.56, h = 0.33, kind = 'monitor') {
  const g = group(p, x, 0, z);
  B(g, 0.18, 0.012, 0.14, COL.black, 0, 0, 0, 0.004);
  B(g, 0.035, 0.16, 0.03, COL.black, 0, 0, -0.02, 0.004);
  B(g, w, h, 0.025, COL.black, 0, 0.12, 0, 0.006);
  const tex = screenTex(kind);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.025, h - 0.025),
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.4 }));
  scr.position.set(0, 0.12 + h / 2, 0.0135);
  scr.userData.screen = true;
  g.add(scr);
  return g;
}

function laptop(p, x, z) {
  const g = group(p, x, 0, z);
  // aluminium riser
  B(g, 0.26, 0.012, 0.22, COL.metal, 0, 0.09, 0, 0.004).rotation.x = -0.25;
  B(g, 0.02, 0.1, 0.02, COL.metal, -0.1, 0, 0.08, 0.004); B(g, 0.02, 0.1, 0.02, COL.metal, 0.1, 0, 0.08, 0.004);
  B(g, 0.34, 0.015, 0.23, '#3a3d44', 0, 0.115, 0, 0.006).rotation.x = -0.25;
  const lid = monitor(g, 0, -0.12, 0.33, 0.21, 'laptop');
  lid.children.slice(0, 2).forEach((c) => (c.visible = false));
  lid.position.y = 0.02; lid.rotation.x = -0.12;
  return g;
}

function keyboard(p, x, z, color = COL.pink) {
  const g = group(p, x, 0, z);
  B(g, 0.32, 0.02, 0.12, color, 0, 0, 0, 0.008);
  const key = '#fbf7f2';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) C(g, 0.009, 0.009, 0.01, key, -0.143 + c * 0.026, 0.02, -0.04 + r * 0.026, 8);
  return g;
}

function speaker(p, x, z) {
  const g = group(p, x, 0, z);
  B(g, 0.17, 0.09, 0.07, COL.yellow, 0, 0, 0, 0.03);
  B(g, 0.13, 0.06, 0.01, '#d9a520', 0, 0.015, 0.035, 0.004);
  B(g, 0.03, 0.012, 0.005, '#e8503a', 0, 0.065, 0.037, 0.002);
  return g;
}

function plant(p, x, y, z, size = 1, pot = '#c97a55') {
  const g = group(p, x, y, z);
  C(g, 0.05 * size, 0.04 * size, 0.08 * size, pot, 0, 0, 0, 8);
  const r = rng(Math.round(x * 100 + z * 10));
  for (let i = 0; i < 6; i++) {
    const l = S(g, 0.045 * size, r() > 0.5 ? COL.leaf : COL.green, (r() - 0.5) * 0.06 * size, 0.1 * size + r() * 0.06 * size, (r() - 0.5) * 0.06 * size, 0);
    l.scale.set(1, 0.6, 1);
  }
  return g;
}

function books(p, x0, y, z, len, depth = 0.18, seed = 1, rot = 0) {
  const g = group(p, x0, y, z, rot);
  const r = rng(seed);
  const pal = ['#c44d3a', '#3d6e8f', '#e3b34b', '#6c8f5a', '#efe6d2', '#8a6bbf', '#2b2a2d', '#d98c6a', '#5b8bd6'];
  let u = 0;
  while (u < len - 0.03) {
    const t = 0.02 + r() * 0.025, h = 0.16 + r() * 0.09;
    B(g, t, h, depth * (0.8 + r() * 0.2), pal[Math.floor(r() * pal.length)], u + t / 2, 0, 0, 0.003);
    u += t + 0.002;
  }
  return g;
}

function bed(p, w, l, h, duvet, extra) {
  B(p, w, 0.22, l, COL.wood, 0, 0, 0, 0.02);
  B(p, w - 0.04, h - 0.22, l - 0.06, '#f6f3ee', 0, 0.22, 0.01, 0.04);
  B(p, w + 0.04, 0.08, l * 0.72, duvet, 0, h - 0.02, l * 0.13, 0.04);
  B(p, w * 0.42, 0.09, 0.26, '#fbfaf6', -w * 0.22, h, -l / 2 + 0.2, 0.04);
  B(p, w * 0.42, 0.09, 0.26, '#fbfaf6', w * 0.22, h, -l / 2 + 0.2, 0.04);
  B(p, w, 0.4, 0.05, COL.wood, 0, 0, -l / 2 - 0.02, 0.01);
  if (extra) extra();
}

function chairRound(p) {
  C(p, 0.03, 0.22, 0.04, '#cfd2d6', 0, 0, 0, 5);
  C(p, 0.02, 0.02, 0.38, COL.metal, 0, 0.04, 0, 6);
  C(p, 0.22, 0.2, 0.08, COL.white, 0, 0.42, 0, 14);
  const back = B(p, 0.38, 0.3, 0.06, COL.white, 0, 0.5, 0.18, 0.03);
  back.rotation.x = 0.15;
}

function woodChair(p) {
  B(p, 0.42, 0.04, 0.42, COL.wood, 0, 0.42, 0, 0.01);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(p, 0.035, 0.42, 0.035, COL.wood, sx * 0.18, 0, sz * 0.18, 0.004);
  B(p, 0.42, 0.42, 0.035, COL.wood, 0, 0.46, 0.19, 0.01);
  C(p, 0.18, 0.16, 0.07, '#c9b9a6', 0, 0.46, -0.02, 12);
  C(p, 0.13, 0.13, 0.02, '#e9dccb', 0, 0.5, -0.02, 12);
}

function printer(p) {
  // Bed-slinger with a white frame and a cat-face toolhead (from the photo).
  const g = group(p, 0, 0, 0);
  B(g, 0.38, 0.07, 0.36, COL.white, 0, 0, 0, 0.02);
  B(g, 0.27, 0.01, 0.27, '#2c2e33', 0, 0.09, 0.02, 0.003);
  B(g, 0.25, 0.006, 0.25, '#d8dde3', 0, 0.1, 0.02, 0.002);
  B(g, 0.05, 0.42, 0.06, COL.metal, -0.19, 0.07, -0.12, 0.006);
  B(g, 0.34, 0.035, 0.04, COL.metal, -0.03, 0.37, -0.12, 0.006);
  const head = group(g, 0.05, 0.3, -0.08);
  B(head, 0.08, 0.1, 0.08, COL.white, 0, 0, 0, 0.015);
  B(head, 0.065, 0.06, 0.005, COL.black, 0, 0.025, 0.041, 0.006);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.02, 4), mat(COL.black));
    ear.position.set(sx * 0.022, 0.095, 0.041); head.add(ear);
    S(head, 0.006, '#f3f0e9', sx * 0.014, 0.06, 0.045, 0);
  }
  C(head, 0.006, 0.003, 0.02, '#c9a24a', 0, -0.02, 0, 6);
  // print in progress: a tiny house
  const job = group(g, 0.02, 0.1, 0.04);
  B(job, 0.07, 0.05, 0.06, COL.yellow, 0, 0, 0, 0.004);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.035, 4), mat('#e0894a'));
  roof.rotation.y = Math.PI / 4; roof.position.y = 0.068; job.add(roof);
  g.userData.head = head;
  head.userData.noBake = true;
  return g;
}

function spools(p, n = 6) {
  const g = group(p, 0, 0, 0);
  B(g, 0.42, 0.02, 0.2, COL.woodLight, 0, 0, 0, 0.004);
  const cols = ['#f3f0e9', '#f3f0e9', '#e3c04b', '#7b8c9b', '#f3f0e9', '#c4835a', '#3d3d40', '#9fc7a3'];
  // a row of spools on a rod, axis along the row, like the photo
  const rod = C(g, 0.008, 0.008, 0.46, COL.metal, 0, 0, 0, 6); rod.rotation.z = Math.PI / 2; rod.position.set(0, 0.11, 0);
  for (let i = 0; i < n; i++) {
    const s = group(g, -0.19 + i * 0.075, 0.11, 0, 0);
    for (const dx of [-0.027, 0.027]) { const fl = C(s, 0.09, 0.09, 0.006, '#c9a77a', 0, 0, 0, 16); fl.rotation.z = Math.PI / 2; fl.position.set(dx, 0, 0); }
    const f = C(s, 0.072, 0.072, 0.048, cols[i % cols.length], 0, 0, 0, 16); f.rotation.z = Math.PI / 2; f.position.set(0, 0, 0);
  }
  return g;
}

function turntable(p) {
  const g = group(p, 0, 0, 0);
  B(g, 0.42, 0.09, 0.33, '#c08a55', 0, 0, 0, 0.012);
  B(g, 0.4, 0.004, 0.31, '#d6a473', 0, 0.09, 0, 0.002);
  const platter = group(g, -0.05, 0.094, 0);
  C(platter, 0.135, 0.135, 0.012, '#26262a', 0, 0, 0, 24);
  C(platter, 0.045, 0.045, 0.002, '#d9534f', 0, 0.012, 0, 16);
  B(platter, 0.02, 0.003, 0.006, '#f3f0e9', 0.025, 0.013, 0, 0);
  C(g, 0.02, 0.02, 0.03, COL.metal, 0.15, 0.094, -0.1, 8);
  const arm = B(g, 0.012, 0.01, 0.2, COL.metal, 0.13, 0.12, -0.01, 0.003);
  arm.rotation.y = 0.35;
  for (const sx of [-1, 1]) C(g, 0.012, 0.012, 0.012, COL.black, sx * 0.17, 0.09, 0.13, 8);
  g.userData.platter = platter;
  platter.userData.noBake = true;
  return g;
}

function vinylCrate(p) {
  const g = group(p, 0, 0, 0);
  B(g, 0.34, 0.2, 0.2, '#a5734a', 0, 0, 0, 0.01);
  const cols = ['#e5b33b', '#d9534f', '#3d6e8f', '#2b2a2d', '#f2c4cf', '#6c8f5a'];
  cols.forEach((c, i) => B(g, 0.008, 0.3, 0.3, c, -0.13 + i * 0.05, 0.03, 0, 0.002).rotation.z = 0.1);
  return g;
}

function guitar(p) {
  const g = group(p, 0, 0, 0);
  const s = new THREE.Shape();
  s.moveTo(0, -0.24);
  s.bezierCurveTo(0.2, -0.24, 0.2, 0.0, 0.11, 0.04);
  s.bezierCurveTo(0.16, 0.1, 0.16, 0.24, 0, 0.24);
  s.bezierCurveTo(-0.16, 0.24, -0.16, 0.1, -0.11, 0.04);
  s.bezierCurveTo(-0.2, 0.0, -0.2, -0.24, 0, -0.24);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 10 }), mat('#d9a066'));
  body.position.set(0, 0.32, -0.045); g.add(body);
  const hole = C(g, 0.045, 0.045, 0.005, '#3a2418', 0, 0, 0, 16); hole.rotation.x = Math.PI / 2; hole.position.set(0, 0.36, 0.055);
  B(g, 0.11, 0.02, 0.012, '#3a2418', 0, 0.18, 0.05, 0.003);
  B(g, 0.05, 0.46, 0.03, '#7a3a1c', 0, 0.54, 0.02, 0.008);
  B(g, 0.07, 0.13, 0.025, '#3a2418', 0, 1.0, 0.02, 0.01);
  for (let i = 0; i < 6; i++) B(g, 0.002, 0.68, 0.002, '#e8e8e8', -0.015 + i * 0.006, 0.19, 0.056, 0);
  // stand
  const st = group(p, 0, 0, 0);
  B(st, 0.24, 0.03, 0.03, COL.black, 0, 0.02, 0.08, 0.006);
  B(st, 0.03, 0.62, 0.03, COL.black, 0, 0, -0.08, 0.006).rotation.x = -0.12;
  g.rotation.x = -0.14;
  return g;
}

function rack(p, w) {
  const g = group(p, 0, 0, 0);
  const pole = COL.black;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.025, 1.83, 0.025, pole, sx * (w / 2 - 0.02), 0, sz * 0.18, 0.004);
  B(g, w, 0.025, 0.4, pole, 0, 1.6, 0, 0.004);
  B(g, w, 0.02, 0.4, '#3a3a3e', 0, 0.1, 0, 0.004);
  C(g, 0.012, 0.012, w - 0.04, COL.metal, 0, 0, 0, 8).rotation.z = Math.PI / 2;
  g.children.at(-1).position.set(0, 1.5, 0);
  const cols = ['#e5b33b', '#4f74ab', '#efe6d2', '#b9a3d6', '#f2c4cf', '#2b2a2d', '#8f969c', '#c46b8f', '#6c8f5a', '#f3f0e9', '#d98c6a', '#3d6e8f'];
  const r = rng(11);
  const n = Math.floor((w - 0.12) / 0.085);
  for (let i = 0; i < n; i++) {
    const h = 0.55 + r() * 0.4;
    const gx = -w / 2 + 0.08 + i * 0.085;
    B(g, 0.004, 0.06, 0.3, COL.metal, gx, 1.43, 0, 0);
    const c = B(g, 0.06, h, 0.36, cols[i % cols.length], gx, 1.45 - h, 0, 0.02);
    c.rotation.z = (r() - 0.5) * 0.06;
  }
  // folded stuff + a box on top
  B(g, 0.4, 0.12, 0.3, '#e9dfc9', -w / 4, 1.625, 0, 0.03);
  B(g, 0.3, 0.1, 0.28, '#b9a3d6', w / 4, 1.625, 0, 0.03);
  // shoes under
  for (let i = 0; i < 4; i++) B(g, 0.1, 0.08, 0.24, ['#2b2a2d', '#8a5a3b', '#efe6d2', '#c44d3a'][i], -w / 2 + 0.2 + i * 0.25, 0.12, 0.02, 0.03);
  return g;
}

function fridge(p, magnets) {
  const g = group(p, 0, 0, 0);
  B(g, 0.57, 1.68, 0.55, '#f4f4f1', 0, 0, 0, 0.04);
  B(g, 0.55, 0.01, 0.01, '#d8d8d4', 0, 1.12, 0.277, 0);
  B(g, 0.02, 0.3, 0.03, COL.metal, -0.23, 1.2, 0.29, 0.006);
  B(g, 0.02, 0.3, 0.03, COL.metal, -0.23, 0.75, 0.29, 0.006);
  const cols = ['#f19e4a', '#5b8bd6', '#d9534f', '#6c8f5a', '#e5b33b', '#c46b8f', '#8a6bbf', '#4fa3a5'];
  for (let i = 0; i < Math.max(3, magnets); i++) {
    const x = -0.14 + (i % 3) * 0.13, y = 1.48 - Math.floor(i / 3) * 0.14;
    B(g, 0.07, 0.07, 0.012, cols[i % cols.length], x, y, 0.28, 0.01);
  }
  // little horse calendar on the side
  B(g, 0.005, 0.3, 0.22, '#f5ecd7', 0.29, 0.9, 0, 0.002);
  // jars on top
  C(g, 0.05, 0.05, 0.12, glass('#f3d9a5', 0.7), -0.12, 1.68, 0, 10);
  C(g, 0.04, 0.04, 0.1, glass('#cfe6c2', 0.7), 0.05, 1.68, -0.05, 10);
  return g;
}

function counter(p, w, d, top = '#e8e2d6', body = '#f3f0e9') {
  const g = group(p, 0, 0, 0);
  B(g, w, 0.86, d, body, 0, 0, 0, 0.01);
  B(g, w + 0.02, 0.04, d + 0.02, top, 0, 0.86, 0, 0.006);
  const n = Math.max(1, Math.round(w / 0.4));
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + (w / n) * (i + 0.5);
    B(g, w / n - 0.02, 0.76, 0.01, '#ebe6dc', cx, 0.05, d / 2 + 0.004, 0.004);
    B(g, 0.08, 0.015, 0.02, COL.metal, cx, 0.7, d / 2 + 0.015, 0.004);
  }
  return g;
}

function bowlOfNoodles(p, x, y, z) {
  const g = group(p, x, y, z);
  C(g, 0.12, 0.08, 0.08, '#e7b7ae', 0, 0, 0, 14);
  C(g, 0.11, 0.11, 0.005, '#e2b04e', 0, 0.075, 0, 14);
  for (let i = 0; i < 6; i++) S(g, 0.012, COL.leaf, -0.05 + i * 0.02, 0.085, (i % 2) * 0.02, 0);
  const ch = B(g, 0.006, 0.006, 0.26, '#c9a06a', 0.04, 0.1, 0, 0); ch.rotation.x = 0.4;
  return g;
}

function cat(p, look) {
  const g = group(p, 0, 0, 0);
  const body = group(g, 0, 0, 0);
  const bm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(look.base));
  bm.scale.set(0.9, 0.85, 1.6); bm.position.set(0, 0.13, 0); body.add(bm);
  for (const sp of look.spots) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 5), mat(sp.c));
    m.scale.set(...sp.s); m.position.set(...sp.p); body.add(m);
  }
  const head = group(body, 0, 0.21, 0.19);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mat(look.head || look.base));
  hm.scale.set(1.05, 0.92, 0.95); head.add(hm);
  if (look.mask) { const mk = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 5), mat(look.mask)); mk.scale.set(1, 0.7, 0.8); mk.position.set(0, -0.025, 0.045); head.add(mk); }
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), mat(look.ear || look.head || look.base));
    ear.position.set(sx * 0.045, 0.075, -0.005); ear.rotation.z = -sx * 0.25; head.add(ear);
    S(head, 0.011, look.eye || '#3d4a2a', sx * 0.03, 0.01, 0.075, 0);
  }
  S(head, 0.008, '#e89a9a', 0, -0.015, 0.085, 0);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    C(body, 0.022, 0.02, 0.1, look.paws || look.base, sx * 0.055, 0, sz * 0.11, 6);
  }
  const tail = group(body, 0, 0.17, -0.18);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.06, -0.08), new THREE.Vector3(0.04, 0.16, -0.12), new THREE.Vector3(0.06, 0.22, -0.08)]);
  tail.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.018, 5), mat(look.tail || look.base)));
  g.userData = { body, head, tail };
  return g;
}

function gardenBed(p, w, d, kind, seed) {
  const g = group(p, 0, 0, 0);
  B(g, w, 0.28, d, '#a5734a', 0, 0, 0, 0.01);
  B(g, w - 0.06, 0.02, d - 0.06, COL.soil, 0, 0.27, 0, 0.004);
  const r = rng(seed);
  const n = Math.floor(w / 0.22);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.12 + i * 0.22;
    for (const z of [-d / 4, d / 4]) {
      if (kind === 'lettuce') { const l = S(g, 0.07 + r() * 0.02, r() > 0.5 ? '#8cc56a' : '#6fae54', x, 0.33, z, 0); l.scale.y = 0.6; }
      if (kind === 'tomato') {
        B(g, 0.01, 0.5, 0.01, '#a5734a', x, 0.28, z, 0);
        S(g, 0.06, '#5f9c4a', x, 0.55, z, 0);
        for (let k = 0; k < 3; k++) S(g, 0.025, '#d9443a', x + (r() - 0.5) * 0.08, 0.42 + r() * 0.16, z + (r() - 0.5) * 0.08, 0);
      }
      if (kind === 'carrot') { for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.12, 4), mat('#6fae54')); c.position.set(x + (k - 1) * 0.02, 0.35, z); c.rotation.z = (k - 1) * 0.3; g.add(c); } S(g, 0.018, '#e8843a', x, 0.29, z, 0); }
    }
  }
  return g;
}

function tree(p, x, z, s = 1, seed = 1) {
  const g = group(p, x, -0.3, z);
  C(g, 0.06 * s, 0.09 * s, 0.7 * s, '#7a5640', 0, 0, 0, 6);
  const r = rng(seed);
  for (let i = 0; i < 3; i++) S(g, (0.4 + r() * 0.15) * s, i % 2 ? '#7fae6a' : '#6a9e5a', (r() - 0.5) * 0.3 * s, (0.9 + i * 0.25) * s, (r() - 0.5) * 0.3 * s, 0);
  return g;
}

/* ---------------- build ---------------- */
export function buildWorld(scene, { posts = [] } = {}) {
  const root = group(scene);
  const walls = [];
  const hotspots = [];
  const anim = [];
  const lamps = [];
  const windows = [];
  const hot = (id, g) => { g.userData.hotspot = id; hotspots.push({ id, group: g }); return g; };
  const count = (obj) => posts.filter((p) => p.object === obj).length;

  /* ground, foundation, floors */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(15, 48), mat('#a9bf98'));
  ground.rotation.x = -Math.PI / 2; ground.position.set(4.5, -0.3, 2.5); ground.receiveShadow = true; root.add(ground);
  B(root, 3.68, 0.3, 4.62, '#5a4636', ROOM_W / 2, -0.3, KITCHEN_Z / 2, 0.01);
  B(root, BATH_E + 0.2, 0.3, ROOM_L - KITCHEN_Z + 0.2, '#5a4636', (BATH_E) / 2, -0.3, (KITCHEN_Z + ROOM_L) / 2, 0.01);

  const planks = boardTex(COL.floor, 128, 8, false); planks.repeat.set(ROOM_W / 1.1, 1);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, KITCHEN_Z), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.85 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(ROOM_W / 2, 0.001, KITCHEN_Z / 2); fl.receiveShadow = true; root.add(fl);
  const kt = tileTex('#cf8f6a', '#c27f5c'); kt.repeat.set(1.74 / 0.3, (ROOM_L - KITCHEN_Z) / 0.3);
  const kf = new THREE.Mesh(new THREE.PlaneGeometry(RIDGE_X, ROOM_L - KITCHEN_Z), new THREE.MeshStandardMaterial({ map: kt, roughness: 0.7 }));
  kf.rotation.x = -Math.PI / 2; kf.position.set(RIDGE_X / 2, 0.001, (KITCHEN_Z + ROOM_L) / 2); kf.receiveShadow = true; root.add(kf);
  const bt = tileTex('#e9e4da', '#dcd5c8'); bt.repeat.set(8, 6);
  const bf = new THREE.Mesh(new THREE.PlaneGeometry(BATH_E - RIDGE_X, ROOM_L - KITCHEN_Z), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.6 }));
  bf.rotation.x = -Math.PI / 2; bf.position.set((BATH_E + RIDGE_X) / 2, 0.001, (KITCHEN_Z + ROOM_L) / 2); bf.receiveShadow = true; root.add(bf);

  /* walls */
  const wallTex = boardTex(COL.wall, 128, 6, false); wallTex.repeat.set(1 / 0.9, 1 / 2.6);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const gable = (start, len) => (u) => {
    const x = start + u;
    if (x <= RIDGE_X) return H + (RIDGE_Y - H) * Math.max(0, (x + 0.05) / (RIDGE_X + 0.05));
    if (x <= ROOM_W + 0.05) return H + (RIDGE_Y - H) * Math.max(0, (ROOM_W + 0.05 - x) / (ROOM_W + 0.05 - RIDGE_X));
    return H;
  };
  const C0 = [1.74, 3.0];
  const op = (u0, u1, sill, head, kind = 'window', extra = {}) => ({ u0, u1, sill, head, kind, ...extra });
  addWall(root, walls, { a: [-0.05, -0.05], b: [ROOM_W + 0.05, -0.05], center: C0, material: wallMat, top: gable(-0.05),
    openings: [op(0.84, 1.78, 0, 1.98, 'door')],
    onDoor: (leaf) => hot('door', leaf) });
  addWall(root, walls, { a: [-0.05, -0.05], b: [-0.05, ROOM_L + 0.05], center: C0, material: wallMat,
    openings: [op(0.84, 1.45, 0.78, 1.92), op(1.52, 3.48, 0.66, 1.92), op(4.47, 5.73, 1.0, 1.85)] });
  addWall(root, walls, { a: [-0.05, ROOM_L + 0.05], b: [BATH_E + 0.05, ROOM_L + 0.05], center: C0, material: wallMat, top: gable(-0.05),
    openings: [op(0.77, 1.59, 0, 1.98, 'door')] });
  addWall(root, walls, { a: [ROOM_W + 0.05, -0.05], b: [ROOM_W + 0.05, KITCHEN_Z - 0.05], center: C0, material: wallMat,
    openings: [op(0.25, 1.98, 1.5, 1.92), op(2.59, 3.15, 1.5, 1.92)] });
  addWall(root, walls, { a: [ROOM_W + 0.05, KITCHEN_Z - 0.05], b: [BATH_E + 0.05, KITCHEN_Z - 0.05], center: [3.0, 5.4], material: wallMat });
  addWall(root, walls, { a: [BATH_E + 0.05, KITCHEN_Z - 0.05], b: [BATH_E + 0.05, ROOM_L + 0.05], center: [3.0, 5.4], material: wallMat,
    openings: [op(0.8, 1.35, 1.25, 1.85)] });
  // bathroom walls: always cut low so they never block the view
  addWall(root, walls, { a: [RIDGE_X, KITCHEN_Z], b: [ROOM_W + 0.05, KITCHEN_Z], center: [2.9, 5.4], interior: true, cut: 1.0,
    openings: [op(0.56, 1.32, 0, 1.95, 'door', { glass: false })] });
  addWall(root, walls, { a: [RIDGE_X + 0.03, KITCHEN_Z], b: [RIDGE_X + 0.03, ROOM_L], center: [2.9, 5.4], interior: true, cut: 1.0 });

  // ridge beam + the posts that carry it
  B(root, 0.065, 0.26, ROOM_L + 0.2, COL.beam, RIDGE_X, 2.3, ROOM_L / 2, 0.01);
  for (const z of [-0.05, KITCHEN_Z, ROOM_L + 0.05]) B(root, 0.1, 2.3, 0.1, COL.beam, RIDGE_X, 0, z, 0.01);

  /* north wall: wood cabinet + turntable, whiteboard, AC */
  const ws = group(root, 0.395, 0, 0.17);
  B(ws, 0.79, 0.84, 0.32, COL.woodLight, 0, 0, 0, 0.012);
  for (let i = 0; i < 2; i++) { B(ws, 0.36, 0.3, 0.01, glass('#f5ead8', 0.55), -0.19 + i * 0.38, 0.45, 0.161, 0); B(ws, 0.06, 0.015, 0.02, COL.metal, -0.19 + i * 0.38, 0.74, 0.165, 0.003); }
  B(ws, 0.75, 0.35, 0.01, COL.wood, 0, 0.05, 0.161, 0.004);
  const tt = turntable(group(ws, -0.14, 0.84, 0)); hot('music', tt.parent).userData.primary = true;
  anim.push((t) => (tt.userData.platter.rotation.y = -t * 3.5));
  const vc = vinylCrate(group(ws, 0.24, 0.84, 0, 0)); hot('music', vc.parent);
  B(root, 0.56, 0.4, 0.02, '#f7f7f4', 0.42, 1.35, 0.012, 0.01);
  B(root, 0.6, 0.44, 0.015, COL.woodLight, 0.42, 1.33, 0.004, 0.01);
  const ac = group(root, 2.49, 1.68, 0.13);
  B(ac, 0.8, 0.27, 0.22, '#f6f6f3', 0, 0, 0, 0.05);
  B(ac, 0.7, 0.02, 0.01, '#d6d6d2', 0, 0.05, 0.11, 0);
  const shelf = hot('books', group(root));
  books(shelf, 2.55, 1.25, 0.1, 0.8, 0.16, 5);
  B(shelf, 0.85, 0.025, 0.2, COL.woodLight, 2.97, 1.225, 0.1, 0.004);

  /* desk 1 + computer, facing the west wall */
  const d1 = group(root, 0.32, 0, 0.66, Math.PI / 2);
  desk(d1, 0.66, 0.6, 0.76, COL.wood, COL.wood);
  const comp = hot('computer', group(d1, 0, 0.76, 0));
  // two wood drawers + riser like the photo
  B(comp, 0.2, 0.12, 0.2, COL.woodLight, 0.2, 0, -0.18, 0.01);
  B(comp, 0.2, 0.12, 0.2, COL.woodLight, -0.2, 0, -0.18, 0.01);
  laptop(comp, 0.17, -0.12).position.y = 0.12;
  const mon = monitor(comp, -0.12, -0.17, 0.5, 0.3); mon.position.y = 0.03;
  B(comp, 0.26, 0.05, 0.16, glass('#ffffff', 0.45), -0.12, 0, -0.18, 0.006);
  keyboard(comp, -0.04, 0.12);
  B(comp, 0.05, 0.025, 0.08, COL.pink, 0.2, 0, 0.13, 0.02);
  const sp = speaker(group(d1, -0.26, 0.76, 0.02), 0, 0);
  hot('music', sp.parent);
  bowlOfNoodles(d1, 0.12, 0.76, 0.2).visible = false;
  plant(d1, 0.28, 0.76, 0.1, 0.8);
  // pegboard on the west wall
  const peg = canvasTex(128, 128, (g, W) => { g.fillStyle = '#d7b88d'; g.fillRect(0, 0, W, W); g.fillStyle = '#6b5236'; for (let y = 6; y < W; y += 12) for (let x = 6; x < W; x += 12) g.fillRect(x, y, 3, 3); });
  const pb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.7, 0.46), [mat('#d7b88d'), new THREE.MeshStandardMaterial({ map: peg, roughness: 0.9 }), mat('#d7b88d'), mat('#d7b88d'), mat('#d7b88d'), mat('#d7b88d')]);
  pb.material[0] = new THREE.MeshStandardMaterial({ map: peg, roughness: 0.9 });
  pb.position.set(0.012, 1.4, 0.56); root.add(pb);
  for (let i = 0; i < 5; i++) C(root, 0.02, 0.018, 0.09, ['#f19e4a', '#5b8bd6', '#f3f0e9', '#6c8f5a', '#e5b33b'][i], 0.06, 1.15 + (i % 2) * 0.2, 0.4 + i * 0.07, 8);
  B(root, 0.06, 0.12, 0.12, '#f3f0e9', 0.05, 1.55, 0.72, 0.03);
  const chair = group(root, 0.92, 0, 0.64, -Math.PI / 2); chairRound(chair);

  /* dresser with the 3D printer and spools */
  const dr = group(root, 0.675, 0, 1.2, Math.PI);
  B(dr, 1.35, 0.8, 0.4, '#b98a5e', 0, 0, 0, 0.012);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    B(dr, 0.64, 0.23, 0.01, '#c99a6c', -0.33 + c * 0.66, 0.06 + r * 0.25, 0.201, 0.004);
    B(dr, 0.1, 0.02, 0.02, '#5b4031', -0.33 + c * 0.66, 0.2 + r * 0.25, 0.21, 0.004);
  }
  const pr = hot('printer', group(dr, -0.42, 0.8, 0.0));
  const prn = printer(pr);
  anim.push((t) => { prn.userData.head.position.x = 0.02 + Math.sin(t * 2.2) * 0.07; });
  spools(group(pr, 0.48, 0, 0.05));

  /* grey bed */
  const gb = group(root, 0.5, 0, 2.36); bed(gb, 0.98, 1.9, 0.46, COL.grey);
  B(gb, 0.92, 0.06, 0.55, '#f4efe4', 0, 0.48, 0.55, 0.03);
  // window curtains (west)
  for (const [z0, z1] of [[0.84, 1.45], [1.52, 3.48]]) {
    for (const zz of [z0 + 0.06, z1 - 0.06]) for (let k = 0; k < 3; k++) B(root, 0.06, 1.26, 0.06, '#efe6d2', 0.06, 0.66, zz + (k - 1) * 0.045, 0.03);
    B(root, 0.03, 0.03, z1 - z0 + 0.2, COL.metal, 0.06, 1.95, (z0 + z1) / 2, 0.006);
  }

  /* yarn basket */
  const yb = hot('yarn', group(root, 1.22, 0, 2.95));
  C(yb, 0.19, 0.15, 0.2, '#c9a06a', 0, 0, 0, 12);
  C(yb, 0.17, 0.17, 0.01, '#8a6a43', 0, 0.2, 0, 12);
  [['#e5b33b', -0.06, 0.03], ['#f2c4cf', 0.07, -0.02], ['#efe6d2', 0, 0.08], ['#6c8f5a', 0.02, -0.08]].forEach(([c, x, z]) => S(yb, 0.075, c, x, 0.24, z, 1));
  const needle = B(yb, 0.008, 0.008, 0.36, '#d9c9a8', 0.03, 0.3, 0, 0); needle.rotation.x = 0.5; needle.rotation.z = 0.3;

  /* rug */
  const rug = C(root, 0.6, 0.6, 0.01, '#e2c39a', 1.45, 0.002, 2.2, 24); rug.scale.z = 1.4; rug.receiveShadow = true;
  C(root, 0.48, 0.48, 0.002, '#d6a978', 1.45, 0.012, 2.2, 24).scale.z = 1.4;

  /* tea table: teapot, cups, plants, the idea jar; the timeline scroll on the wall */
  const tb = group(root, 0.51, 0, 3.92);
  B(tb, 1.0, 0.04, 0.84, '#9a6a44', 0, 0.7, 0, 0.01);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(tb, 0.04, 0.7, 0.04, '#9a6a44', sx * 0.45, 0, sz * 0.37, 0.006);
  B(tb, 0.36, 0.02, 0.24, '#6b4a33', 0.15, 0.74, 0.12, 0.004);
  const pot = S(tb, 0.055, '#8a4a32', 0.1, 0.81, 0.1, 1); pot.scale.y = 0.8;
  C(tb, 0.02, 0.02, 0.015, '#8a4a32', 0.1, 0.85, 0.1, 6);
  for (let i = 0; i < 3; i++) C(tb, 0.022, 0.018, 0.035, '#f3f0e9', 0.22 + i * 0.05, 0.76, 0.2, 8);
  plant(tb, -0.36, 0.74, -0.28, 1.2); plant(tb, -0.2, 0.74, -0.32, 0.8, '#efe6d2');
  const jar = hot('ideas', group(tb, -0.25, 0.74, 0.18));
  C(jar, 0.075, 0.075, 0.2, glass('#e8f4f6', 0.35), 0, 0, 0, 14);
  C(jar, 0.06, 0.06, 0.04, '#c9a06a', 0, 0.2, 0, 10);
  const r0 = rng(21);
  for (let i = 0; i < 9; i++) {
    const n = B(jar, 0.035, 0.012, 0.035, new THREE.MeshStandardMaterial({ color: ['#ffe08a', '#ffc2a8', '#c8e8ff', '#fff3c4'][i % 4], emissive: '#ffcf6b', emissiveIntensity: 0.35, flatShading: true }), (r0() - 0.5) * 0.08, 0.02 + i * 0.018, (r0() - 0.5) * 0.08, 0.004);
    n.rotation.set(r0(), r0(), r0());
  }
  // lamp with fringed shade
  const tl = group(tb, 0.38, 0.74, -0.28);
  C(tl, 0.05, 0.06, 0.03, '#c9a06a', 0, 0, 0, 8); C(tl, 0.01, 0.01, 0.28, '#c9a06a', 0, 0.03, 0, 6);
  C(tl, 0.07, 0.12, 0.12, '#f3e3c2', 0, 0.28, 0, 10);
  lamps.push({ pos: new THREE.Vector3(0.89, 1.0, 3.64), color: '#ffcf8a', power: 1.2 });
  // scroll
  const sc = hot('timeline', group(root, 0.02, 1.05, 3.92));
  const scrollTex = canvasTex(64, 160, (g, W, Hh) => {
    g.fillStyle = '#f3e7cc'; g.fillRect(0, 0, W, Hh);
    g.strokeStyle = '#9c6b3f'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, 14); g.lineTo(W / 2, Hh - 14); g.stroke();
    const cs = ['#5b8bd6', '#e0894a', '#c46b8f', '#5f9c4a', '#8a6bbf', '#d9534f'];
    for (let i = 0; i < 6; i++) { g.fillStyle = cs[i]; g.beginPath(); g.arc(W / 2, 24 + i * 22, 5, 0, 7); g.fill(); g.fillStyle = '#9c6b3f'; g.fillRect(W / 2 + 9, 21 + i * 22, 14 + (i * 7) % 12, 3); }
  });
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.8), new THREE.MeshStandardMaterial({ map: scrollTex, roughness: 0.9 }));
  paper.rotation.y = Math.PI / 2; paper.position.set(0.012, 0.42, 0); sc.add(paper);
  for (const y of [0.0, 0.84]) { const rod = C(sc, 0.018, 0.018, 0.44, '#5b4031', 0.02, 0, 0, 8); rod.rotation.x = Math.PI / 2; rod.position.y = y; }

  /* cat chair */
  const cc = group(root, 1.27, 0, 3.94, Math.PI); woodChair(cc);

  /* wire shelf by the door */
  const wsh = group(root, 2.17, 0, 0.25);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(wsh, 0.01, 0.01, 1.02, '#f3f0e9', sx * 0.27, 0, sz * 0.23, 6);
  for (const y of [0.15, 0.5, 0.85, 1.0]) B(wsh, 0.56, 0.015, 0.48, '#f3f0e9', 0, y, 0, 0.004);
  for (let i = 0; i < 3; i++) B(wsh, 0.12, 0.1, 0.28, ['#2b2a2d', '#8a5a3b', '#efe6d2'][i], -0.17 + i * 0.17, 0.165, 0, 0.04);
  plant(wsh, 0.15, 1.015, 0, 1.1);
  C(wsh, 0.05, 0.06, 0.12, glass('#f5d58a', 0.6), -0.12, 1.015, 0, 10);

  /* white bed */
  const wb = group(root, 2.98, 0, 0.98); bed(wb, 1.0, 1.9, 0.5, '#f4f2ee');
  B(wb, 1.02, 0.05, 0.5, '#9aa0a6', 0, 0.56, 0.62, 0.02);

  /* bookcase (divider) */
  const bc = hot('books', group(root, 2.32, 0, 1.54, Math.PI / 2));
  bc.userData.primary = true;
  B(bc, 0.79, 1.83, 0.28, COL.white, 0, 0, -0.0, 0.01);
  for (let i = 0; i < 5; i++) {
    B(bc, 0.74, 0.02, 0.24, '#e7e3da', 0, 0.06 + i * 0.36, 0.02, 0.003);
    books(bc, -0.36, 0.08 + i * 0.36, 0.03, 0.72 - (i % 2) * 0.25, 0.2, 30 + i);
  }
  // books shelf group above the white bed was added earlier; nudge into the same hotspot id

  /* bins tower, floor lamp */
  const bins = group(root, 2.16, 0, 2.19);
  for (let i = 0; i < 5; i++) { B(bins, 0.4, 0.3, 0.46, '#f3f0e9', 0, i * 0.32, 0, 0.02); B(bins, 0.2, 0.04, 0.01, '#d6d0c4', 0, i * 0.32 + 0.2, 0.235, 0.004); }
  const fl2 = group(root, 1.78, 0, 2.6);
  C(fl2, 0.12, 0.13, 0.03, COL.black, 0, 0, 0, 10); C(fl2, 0.012, 0.012, 1.5, COL.black, 0, 0.03, 0, 6);
  C(fl2, 0.1, 0.17, 0.2, '#f3e3c2', 0, 1.48, 0, 10);
  lamps.push({ pos: new THREE.Vector3(1.78, 1.5, 2.6), color: '#ffd49a', power: 1.6 });

  /* desk 2: monitor, notebook, lamp; calendar on the east wall */
  const d2 = group(root, 2.92, 0, 2.22);
  desk(d2, 1.1, 0.56, 0.76, '#7a5236', '#5b3d29');
  B(d2, 0.5, 0.08, 0.2, COL.black, -0.05, 0.76, -0.16, 0.01);
  monitor(d2, -0.05, -0.16, 0.6, 0.34).position.y = 0.84;
  const nb = hot('notebook', group(d2, -0.28, 0.76, 0.1, 0.25));
  const nbTex = canvasTex(128, 96, (g, W, Hh) => {
    g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, W, Hh); g.strokeStyle = '#c9d6e8'; for (let y = 12; y < Hh; y += 10) { g.beginPath(); g.moveTo(4, y); g.lineTo(W - 4, y); g.stroke(); }
    g.strokeStyle = '#d9b0a0'; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, Hh); g.stroke();
    g.strokeStyle = '#3d6e8f'; g.lineWidth = 2; g.beginPath(); g.arc(30, 46, 16, 0, 6); g.stroke(); g.beginPath(); g.moveTo(20, 70); g.quadraticCurveTo(40, 58, 52, 74); g.stroke();
    g.fillStyle = '#5b4031'; for (let y = 20; y < 80; y += 10) g.fillRect(72, y, 30 + (y % 3) * 8, 2);
  });
  B(nb, 0.3, 0.012, 0.22, '#8a6bbf', 0, 0, 0, 0.004);
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.21), new THREE.MeshStandardMaterial({ map: nbTex, roughness: 0.9 }));
  page.rotation.x = -Math.PI / 2; page.position.y = 0.0135; nb.add(page);
  const pen = B(nb, 0.008, 0.008, 0.14, '#d9534f', 0.1, 0.014, 0.02, 0); pen.rotation.y = 0.6;
  const dl = group(d2, 0.4, 0.76, -0.12);
  C(dl, 0.06, 0.07, 0.02, '#c9a24a', 0, 0, 0, 10); C(dl, 0.008, 0.008, 0.3, '#c9a24a', 0, 0.02, 0, 6); C(dl, 0.05, 0.1, 0.09, '#c9a24a', 0, 0.3, 0, 10);
  lamps.push({ pos: new THREE.Vector3(3.32, 1.05, 2.1), color: '#ffcf8a', power: 1.0 });
  C(d2, 0.035, 0.035, 0.16, '#5f9c4a', 0.22, 0.76, 0.1, 10);
  S(d2, 0.045, COL.yellow, 0.3, 0.805, 0.14, 1);
  const stool = group(root, 2.82, 0, 2.8);
  C(stool, 0.18, 0.18, 0.4, '#e9dfc9', 0, 0, 0, 12); C(stool, 0.19, 0.19, 0.06, '#d9c6a8', 0, 0.4, 0, 12);
  const cal = hot('calendar', group(root, ROOM_W - 0.015, 0.98, 2.24, -Math.PI / 2));
  const now = new Date();
  const calTex = canvasTex(160, 180, (g, W, Hh) => {
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, Hh);
    g.fillStyle = '#d9534f'; g.fillRect(0, 0, W, 38);
    g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText(`${now.getMonth() + 1} 月`, W / 2, 27);
    const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    g.font = '12px sans-serif';
    for (let d = 1; d <= days; d++) {
      const i = d + first - 1, cx = 14 + (i % 7) * 22, cy = 58 + Math.floor(i / 7) * 22;
      if ((d * 7) % 5 === 1) { g.fillStyle = '#ffe1a8'; g.fillRect(cx - 9, cy - 12, 19, 17); }
      if (d === now.getDate()) { g.strokeStyle = '#d9534f'; g.lineWidth = 2; g.strokeRect(cx - 9, cy - 12, 19, 17); }
      g.fillStyle = '#3a3330'; g.fillText(d, cx, cy);
    }
  });
  B(cal, 0.36, 0.42, 0.012, '#fffdf8', 0, 0, 0, 0.004);
  const calFace = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4), new THREE.MeshStandardMaterial({ map: calTex, roughness: 0.9 }));
  calFace.position.set(0, 0.21, 0.007); cal.add(calFace);
  C(cal, 0.008, 0.008, 0.02, COL.metal, 0, 0.43, 0.005, 6);

  /* guitar leaning on the east wall */
  const gt = hot('guitar', group(root, 3.3, 0, 2.95, -Math.PI / 2));
  const gtr = guitar(gt);
  gtr.userData.noBake = true;

  /* wardrobe rack */
  const rk = hot('wardrobe', group(root, 2.88, 0, 3.36));
  rack(rk, 1.18);

  /* kitchen */
  const fr = hot('kitchen', group(root, 1.43, 0, 4.72, -Math.PI / 2));
  fridge(fr, count('kitchen'));
  const ce = group(root, 1.47, 0, 5.54, -Math.PI / 2);
  counter(ce, 1.12, 0.5);
  B(ce, 0.42, 0.02, 0.36, '#c9ced3', 0.2, 0.9, 0, 0.01);
  C(ce, 0.012, 0.012, 0.22, COL.metal, 0.2, 0.9, -0.18, 6);
  B(ce, 1.12, 0.6, 0.32, COL.white, 0, 1.4, -0.09, 0.01);
  C(ce, 0.1, 0.11, 0.2, COL.black, -0.3, 0.9, 0.02, 12);
  plant(ce, -0.45, 0.9, -0.08, 0.9);
  const cw = group(root, 0.27, 0, 6.06, Math.PI / 2);
  counter(cw, 0.78, 0.5);
  B(cw, 0.32, 0.03, 0.34, '#1f1f22', 0.05, 0.9, 0, 0.01);
  const pan = C(cw, 0.12, 0.1, 0.05, '#3a3a3e', 0.05, 0.93, 0, 14);
  bowlOfNoodles(cw, -0.24, 0.9, -0.05);
  const mw = group(root, 0.23, 0, 4.62, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(mw, 0.01, 0.01, 1.22, COL.black, sx * 0.19, 0, sz * 0.2, 6);
  for (const y of [0.1, 0.55, 1.0]) B(mw, 0.4, 0.015, 0.42, '#3a3a3e', 0, y, 0, 0.004);
  B(mw, 0.36, 0.22, 0.3, '#f3f0e9', 0, 1.015, 0, 0.02); B(mw, 0.24, 0.16, 0.005, '#2b2a2d', -0.04, 1.045, 0.15, 0.004);
  B(mw, 0.22, 0.26, 0.24, '#2b2a2d', 0, 0.565, 0, 0.05);
  C(root, 0.06, 0.05, 0.03, '#f3f0e9', 0.2, 0, 5.1, 10); C(root, 0.06, 0.05, 0.03, '#f3f0e9', 0.34, 0, 5.1, 10);

  /* bathroom */
  const toilet = group(root, 3.75, 0, 4.85, -Math.PI / 2);
  C(toilet, 0.17, 0.13, 0.4, '#fbfbf8', 0, 0, 0.05, 12); B(toilet, 0.38, 0.32, 0.17, '#fbfbf8', 0, 0.38, -0.22, 0.04);
  const sh = group(root, 3.62, 0, 6.0);
  B(sh, 0.82, 0.08, 0.86, '#f3f3f0', 0, 0, 0, 0.02);
  B(sh, 0.02, 1.9, 0.86, glass('#e6f3f7', 0.25), -0.4, 0.08, 0, 0);
  const vn = group(root, 2.6, 0, 6.2, Math.PI);
  B(vn, 0.72, 0.8, 0.44, '#e9e4da', 0, 0, 0, 0.02); C(vn, 0.17, 0.15, 0.06, '#fbfbf8', 0, 0.8, 0, 14);
  B(vn, 0.5, 0.6, 0.02, glass('#dfeef5', 0.6), 0, 1.15, 0.21, 0.01);

  /* front: step, doormat, and the visitors' notepad on a stand right by the door */
  B(root, 1.2, 0.16, 0.5, '#9a8a78', 1.31, -0.3, -0.35, 0.02);
  B(root, 0.8, 0.012, 0.42, '#b5562c', 1.31, -0.14, -0.35, 0.004);
  plant(root, 0.45, -0.3, -0.4, 2.4, '#b9653f');
  const note = hot('notepad', group(root, 2.2, -0.3, -0.45));
  B(note, 0.06, 1.05, 0.06, COL.wood, 0, 0, 0, 0.01);
  B(note, 0.4, 0.03, 0.3, COL.woodLight, 0, 1.05, 0, 0.01).rotation.x = 0.35;
  const pad = group(note, 0, 1.1, 0.0); pad.rotation.x = 0.35;
  ['#FFE58A', '#FFB8B0', '#B8E3C9'].forEach((c, i) => { const s = B(pad, 0.11, 0.03 - i * 0.008, 0.11, c, -0.11 + i * 0.11, 0, 0, 0.004); s.rotation.y = (i - 1) * 0.2; });
  const penN = B(pad, 0.01, 0.01, 0.15, '#3d6e8f', 0.12, 0.03, 0.05, 0); penN.rotation.y = 0.8;
  // little sign: "留一张便签吧"
  const signTex = canvasTex(128, 48, (g, w, hh) => { g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, hh); g.fillStyle = '#5b4031'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText('留张便签吧 ✎', w / 2, 31); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.135), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.9 }));
  sign.position.set(0, 0.8, 0.035); sign.rotation.y = Math.PI; note.add(sign);
  B(note, 0.38, 0.15, 0.02, COL.wood, 0, 0.725, 0.02, 0.004);
  for (const [x, z, s, k] of [[-0.6, -3.4, 1.3, 11], [1.2, -4.2, 1.6, 12], [3.2, -3.6, 1.4, 13], [4.8, -2.6, 1.2, 14], [-2.2, -2.2, 1.1, 15], [2.2, -5.6, 1.8, 16]]) tree(root, x, z, s, k);

  /* back: the redwood deck (photo) and a bigger vegetable garden right after it */
  const DECK = '#b4553a', DECK2 = '#a24a31';
  const deck = group(root, 0, 0, 0);
  const dz0 = ROOM_L + 0.12, dz1 = ROOM_L + 2.3, dx0 = -0.15, dx1 = 4.3;
  for (let x = dx0, i = 0; x < dx1 - 0.01; x += 0.14, i++) B(deck, 0.13, 0.04, dz1 - dz0, i % 2 ? DECK : DECK2, x + 0.065, -0.06, (dz0 + dz1) / 2, 0.006);
  B(deck, dx1 - dx0, 0.24, dz1 - dz0, '#6e3a28', (dx0 + dx1) / 2, -0.3, (dz0 + dz1) / 2, 0.01);
  const rail = (x0, z0, x1, z1, gap) => {
    const len = Math.hypot(x1 - x0, z1 - z0), rg = group(deck, x0, -0.02, z0, -Math.atan2(z1 - z0, x1 - x0));
    for (let u = 0; u <= len + 0.001; u += len / Math.max(1, Math.round(len / 0.9))) B(rg, 0.08, 0.95, 0.08, DECK2, u, 0, 0, 0.008);
    for (const y of [0.25, 0.45, 0.65, 0.85]) {
      if (gap) { B(rg, gap[0], 0.07, 0.04, DECK, gap[0] / 2, y, 0, 0.006); B(rg, len - gap[1], 0.07, 0.04, DECK, (gap[1] + len) / 2, y, 0, 0.006); }
      else B(rg, len, 0.07, 0.04, DECK, len / 2, y, 0, 0.006);
    }
  };
  rail(dx0, dz0, dx0, dz1);
  rail(dx1, dz0, dx1, dz1);
  rail(dx0, dz1, dx1, dz1, [1.6, 2.4]);
  B(deck, 0.8, 0.12, 0.34, DECK2, 2.15, -0.3, dz1 + 0.17, 0.01);
  plant(deck, 0.2, -0.02, dz1 - 0.3, 2.4, '#c97a55');
  plant(deck, 4.0, -0.02, dz0 + 0.3, 2.8, '#b9653f');
  const dc1 = group(deck, 2.9, -0.02, ROOM_L + 1.1, -2.4); woodChair(dc1);
  const dc2 = group(deck, 3.75, -0.02, ROOM_L + 1.4, 2.2); woodChair(dc2);
  const dt = group(deck, 3.35, -0.02, ROOM_L + 1.0);
  C(dt, 0.28, 0.28, 0.03, DECK2, 0, 0.5, 0, 12); C(dt, 0.03, 0.05, 0.5, DECK2, 0, 0, 0, 6);
  C(dt, 0.04, 0.035, 0.08, '#f3f0e9', 0.08, 0.53, 0.05, 8);
  // string lights along the deck rail
  const bulbs = [];
  for (let i = 0; i <= 14; i++) {
    const x = dx0 + (i / 14) * (dx1 - dx0);
    const b = S(root, 0.025, new THREE.MeshStandardMaterial({ color: '#ffe3a3', emissive: '#ffcf6b', emissiveIntensity: 0, flatShading: true }), x, 0.95 - Math.sin((i / 14) * Math.PI * 3) * 0.06 + 0.12, dz1, 0);
    b.userData.noBake = true;
    bulbs.push(b);
  }

  const garden = hot('garden', group(root, 0, 0, 0));
  const gz = dz1 + 0.75;
  const plants = [];
  const beds = [[0.15, gz, 'lettuce'], [1.95, gz, 'tomato'], [3.75, gz, 'carrot'], [0.15, gz + 1.3, 'tomato'], [1.95, gz + 1.3, 'carrot'], [3.75, gz + 1.3, 'lettuce']];
  beds.forEach(([x, z, k], i) => {
    const bed = gardenBed(group(garden, x, -0.3, z), 1.5, 0.62, k, 3 + i);
    // all the plants of one bed become one mesh that grows as a whole
    const kids = bed.children.slice(2);
    const pg = group(bed, 0, 0.27, 0);
    pg.userData.noBake = true;
    for (const m of kids) { m.position.y -= 0.27; pg.add(m); }
    bakeStatic(pg);
    plants.push(pg);
  });
  // fence around the garden
  const fz0 = gz - 0.45, fz1 = gz + 1.85, fx0 = -0.85, fx1 = 4.75;
  const fence = (x0, z0, x1, z1, gap) => {
    const len = Math.hypot(x1 - x0, z1 - z0), fg = group(root, x0, -0.3, z0, -Math.atan2(z1 - z0, x1 - x0));
    for (let u = 0; u <= len; u += 0.22) { if (gap && u > gap[0] && u < gap[1]) continue; B(fg, 0.06, 0.5, 0.03, '#efe6d2', u, 0, 0, 0.01); }
    B(fg, gap ? gap[0] : len, 0.04, 0.02, '#e2d6bf', (gap ? gap[0] : len) / 2, 0.3, 0.02, 0.004);
    if (gap) B(fg, len - gap[1], 0.04, 0.02, '#e2d6bf', (gap[1] + len) / 2, 0.3, 0.02, 0.004);
  };
  fence(fx0, fz0, fx0, fz1); fence(fx1, fz0, fx1, fz1); fence(fx0, fz1, fx1, fz1);
  fence(fx0, fz0, fx1, fz0, [2.75, 3.55]);
  // a lemon tree in the corner
  const lemon = tree(root, 5.6, fz1 - 0.2, 1.0, 21);
  for (let i = 0; i < 7; i++) S(lemon, 0.05, '#f3d34a', Math.cos(i * 1.7) * 0.35, 1.0 + (i % 3) * 0.22, Math.sin(i * 1.7) * 0.35, 0);
  // the watering can: visitors can water the garden (see js/play.js)
  const can = group(root, 1.1, -0.3, fz0 - 0.2);
  can.userData.play = 'water';
  C(can, 0.1, 0.11, 0.22, '#4fa3a5', 0, 0, 0, 10);
  const spout = C(can, 0.015, 0.022, 0.24, '#4fa3a5', 0.14, 0.1, 0, 6); spout.rotation.z = -0.9;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 5, 10, Math.PI), mat('#3f8f91')); handle.position.y = 0.22; can.add(handle);
  for (let i = 0; i < 4; i++) { const st = C(root, 0.16, 0.17, 0.04, '#c8bfb2', 2.15 + (i % 2) * 0.12, -0.3, dz1 + 0.55 + i * 0.0, 8); st.scale.z = 0.8; }
  tree(root, -1.6, 1.2, 1.3, 1); tree(root, 5.3, 1.8, 1.1, 2); tree(root, -1.9, 7.4, 1.0, 3); tree(root, -1.8, 11.5, 1.3, 4); tree(root, 3.0, 13.6, 1.5, 5);
  for (const [x, z, s] of [[-0.9, 3.4, 0.35], [4.6, 3.6, 0.3], [4.9, -0.6, 0.3], [-1.2, 9.6, 0.3]]) S(root, s, '#7fae6a', x, -0.3 + s * 0.6, z, 0).scale.y = 0.7;

  // garden growth: 0 → 1 makes the plants fuller (driven by visitors watering)
  function setGrowth(k) {
    for (const m of plants) m.scale.setScalar(0.75 + 0.5 * k);
  }
  setGrowth(0);

  /* travel map above the front door, and a little globe on desk 2 */
  const mapG = hot('map', group(root, 1.32, 2.05, 0.012));
  mapG.userData.primary = true;
  const mapTex = canvasTex(192, 84, (g, w, hh) => {
    g.fillStyle = '#cfe6ee'; g.fillRect(0, 0, w, hh);
    g.fillStyle = '#a9c98f';
    for (const [x, y, rx, ry] of [[40, 30, 26, 16], [58, 58, 10, 16], [100, 28, 16, 12], [104, 54, 12, 16], [140, 32, 28, 14], [160, 64, 12, 8]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#d9534f'; g.lineWidth = 2; g.setLineDash([4, 3]);
    g.beginPath(); g.moveTo(22, 36); g.quadraticCurveTo(40, 14, 60, 30); g.quadraticCurveTo(70, 42, 52, 46); g.stroke();
    g.setLineDash([]);
    for (const [x, y] of [[22, 36], [60, 30], [52, 46], [140, 30]]) { g.fillStyle = '#d9534f'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
  });
  B(mapG, 0.72, 0.32, 0.02, COL.wood, 0, 0, 0, 0.006);
  const mapFace = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.27), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.9 }));
  mapFace.position.set(0, 0.16, 0.012); mapG.add(mapFace);
  const globe = hot('map', group(d2, 0.47, 0.76, 0.16));
  C(globe, 0.04, 0.05, 0.015, '#c9a24a', 0, 0, 0, 8); C(globe, 0.006, 0.006, 0.05, '#c9a24a', 0, 0.015, 0, 5);
  S(globe, 0.06, '#5fa3c9', 0, 0.12, 0, 1); S(globe, 0.035, '#8cc56a', 0.03, 0.14, 0.03, 0).scale.set(1, 0.6, 0.8);

  /* windows list (for the night glow) */
  root.traverse((o) => { if (o.userData.window) windows.push(o); });

  shadows(root);
  for (const w of walls) { w.full.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }

  /* spots for the little me: where she stands, which way she faces, her pose */
  const spots = {
    desk:    { pos: new THREE.Vector3(0.92, 0, 0.64), rotY: -Math.PI / 2, pose: 'sit' },
    bed:     { pos: new THREE.Vector3(0.5, 0.5, 2.75), rotY: 0, pose: 'sleep' },
    kitchen: { pos: new THREE.Vector3(0.9, 0, 5.85), rotY: -Math.PI / 2, pose: 'stand' },
    guitar:  { pos: new THREE.Vector3(2.82, 0, 2.8), rotY: Math.PI / 4, pose: 'guitar', hide: gtr },
    garden:  { pos: new THREE.Vector3(2.7, -0.3, gz + 0.65), rotY: Math.PI / 4, pose: 'stand' },
  };

  const catLooks = [
    { base: '#f6f2ea', head: '#f6f2ea', mask: '#f6f2ea', ear: '#8a6a4a', eye: '#7a9a4a', tail: '#7a5a40', paws: '#f6f2ea',
      spots: [{ c: '#7a5a40', s: [0.85, 0.5, 1.0], p: [0.02, 0.2, -0.05] }, { c: '#d98c4a', s: [0.5, 0.4, 0.6], p: [-0.06, 0.19, 0.08] }] },
    { base: '#2e2622', head: '#2e2622', ear: '#2e2622', eye: '#c9b04a', tail: '#3a2a22', paws: '#2e2622',
      spots: [{ c: '#7a4a2a', s: [0.5, 0.45, 0.7], p: [0.05, 0.2, 0.02] }, { c: '#4a3426', s: [0.6, 0.4, 0.5], p: [-0.04, 0.19, -0.1] }] },
  ];
  const cats = catLooks.map((look, i) => {
    const c = cat(root, look);
    c.userData.noBake = true;
    c.scale.setScalar(1.15);
    c.position.set(1.4 + i * 0.3, 0, 2.0 + i * 0.6);
    shadows(c);
    return c;
  });
  const catSpots = [
    { p: [1.27, 0.5, 3.92], sit: true }, { p: [0.3, 0, 0.75], sit: true }, { p: [0.6, 0.48, 2.9], sit: true },
    { p: [1.45, 0, 2.2], sit: true }, { p: [1.4, 0, 1.0] }, { p: [1.0, 0, 5.2] }, { p: [3.0, 0.53, 1.5], sit: true }, { p: [1.6, 0, 3.4] },
  ];

  return { root, walls, hotspots, anim, lamps, windows, spots, cats, catSpots, guitarMesh: gtr, setGrowth, bulbs, gardenCenter: new THREE.Vector3(2.0, -0.3, gz + 0.6) };
}
