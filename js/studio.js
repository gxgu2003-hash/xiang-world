// The rented studio (from the photo): white walls, concrete floor, a row of black-framed high windows,
// a steel column, a white folding table with the temple model, Chinese flower-and-bird paintings
// leaning on the wall, the sewing machine, a wooden lattice shelf on the sill.
import * as THREE from 'three';
import { B, C, S, group, mat, canvasTex, rng, shadows } from './kit.js';
import { addWall } from './world.js';

export const STUDIO_ORIGIN = { x: 7.0, z: 0.6 };
const W = 4.6, D = 4.0, HT = 2.9, T = 0.1;

function foldingTable(p, w, d) {
  B(p, w, 0.04, d, '#f4f3ef', 0, 0.72, 0, 0.01);
  for (const sx of [-1, 1]) {
    const l = B(p, 0.03, 0.74, 0.03, '#c9ccd0', sx * (w / 2 - 0.12), 0, -d / 2 + 0.08, 0.004); l.rotation.x = 0.0;
    B(p, 0.03, 0.74, 0.03, '#c9ccd0', sx * (w / 2 - 0.12), 0, d / 2 - 0.08, 0.004);
    B(p, 0.03, 0.03, d - 0.16, '#c9ccd0', sx * (w / 2 - 0.12), 0.12, 0, 0.004);
  }
}

// Low-poly Tang-style hall: stone platform, columns, bracket sets, a wide hipped-gable roof.
function temple(p) {
  const g = group(p, 0, 0, 0);
  const wood = '#b77a45', dark = '#7a4a2a';
  B(g, 0.62, 0.05, 0.48, '#d9d2c3', 0, 0, 0, 0.006);
  B(g, 0.58, 0.012, 0.44, '#c9c0ae', 0, 0.05, 0, 0.003);
  const xs = [-0.22, -0.075, 0.075, 0.22], zs = [-0.15, 0, 0.15];
  for (const x of xs) for (const z of zs) {
    if (z === 0 && Math.abs(x) < 0.1) continue;
    C(g, 0.012, 0.013, 0.16, wood, x, 0.062, z, 6);
  }
  B(g, 0.5, 0.02, 0.36, dark, 0, 0.22, 0, 0.003);
  for (const x of xs) for (const z of [-0.15, 0.15]) {
    B(g, 0.04, 0.015, 0.04, wood, x, 0.24, z, 0.002);
    B(g, 0.06, 0.012, 0.03, wood, x, 0.255, z, 0.002);
    B(g, 0.03, 0.012, 0.06, wood, x, 0.267, z, 0.002);
  }
  B(g, 0.56, 0.02, 0.4, wood, 0, 0.28, 0, 0.003);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.17, 4, 1), mat('#6f6a66'));
  roof.rotation.y = Math.PI / 4; roof.scale.set(1.12, 1, 0.82); roof.position.y = 0.385; g.add(roof);
  B(g, 0.36, 0.03, 0.03, '#5a5552', 0, 0.455, 0, 0.006);
  for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 4), mat('#5a5552')); k.position.set(sx * 0.18, 0.49, 0); g.add(k); }
  // wall panels and a door
  B(g, 0.14, 0.13, 0.005, '#e9dcc4', 0, 0.065, 0.152, 0.002);
  for (const sx of [-1, 1]) B(g, 0.1, 0.06, 0.005, '#c9b89c', sx * 0.15, 0.13, 0.152, 0.002);
  return g;
}

function sewingMachine(p) {
  const g = group(p, 0, 0, 0);
  B(g, 0.42, 0.06, 0.2, '#f6f5f1', 0, 0, 0, 0.02);
  B(g, 0.1, 0.22, 0.16, '#f6f5f1', 0.14, 0.06, 0, 0.03);
  B(g, 0.38, 0.09, 0.15, '#f6f5f1', 0.0, 0.26, 0, 0.035);
  B(g, 0.07, 0.12, 0.12, '#f6f5f1', -0.16, 0.16, 0, 0.02);
  B(g, 0.18, 0.04, 0.004, '#7d8f5a', 0.0, 0.29, 0.076, 0.002);
  const wheel = C(g, 0.055, 0.055, 0.03, '#9aa1a8', 0.2, 0.23, 0, 14); wheel.rotation.z = Math.PI / 2; wheel.position.set(0.205, 0.27, 0);
  C(g, 0.004, 0.004, 0.07, '#9aa1a8', -0.16, 0.09, 0.02, 5);
  C(g, 0.015, 0.015, 0.04, '#d9534f', 0.04, 0.35, 0, 8);
  // fabric under the needle
  const f = B(g, 0.26, 0.004, 0.2, '#e3b6a7', -0.12, 0.06, 0.04, 0.002); f.rotation.y = 0.2;
  return g;
}

function painting(p, kind) {
  const g = group(p, 0, 0, 0);
  const tex = canvasTex(120, 180, (c, w, h) => {
    c.fillStyle = '#efe6d2'; c.fillRect(0, 0, w, h);
    const r = rng(kind === 'peony' ? 2 : 9);
    c.strokeStyle = '#5a4636'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(20, h - 10); c.quadraticCurveTo(50, h * 0.55, 90, h * 0.25); c.stroke();
    for (let i = 0; i < 9; i++) { c.fillStyle = r() > 0.5 ? '#6f8f5a' : '#88a56a'; c.beginPath(); c.ellipse(30 + r() * 60, 60 + r() * 100, 12, 6, r() * 3, 0, 7); c.fill(); }
    if (kind === 'peony') {
      for (const [x, y, s] of [[70, 60, 22], [42, 100, 17], [85, 118, 13]]) {
        for (let k = 0; k < 7; k++) { c.fillStyle = ['#e58fa0', '#d96a85', '#f2b6c0'][k % 3]; c.beginPath(); c.arc(x + Math.cos(k) * s * 0.4, y + Math.sin(k) * s * 0.4, s * 0.6, 0, 7); c.fill(); }
      }
    } else {
      c.fillStyle = '#3d4a5a'; c.beginPath(); c.ellipse(70, 70, 18, 11, -0.4, 0, 7); c.fill();
      c.beginPath(); c.arc(84, 60, 8, 0, 7); c.fill();
      c.fillStyle = '#e8b04a'; c.beginPath(); c.moveTo(91, 59); c.lineTo(100, 61); c.lineTo(91, 63); c.fill();
      c.fillStyle = '#3d4a5a'; c.beginPath(); c.moveTo(54, 74); c.lineTo(30, 92); c.lineTo(52, 80); c.fill();
      for (const [x, y] of [[40, 130], [60, 140]]) { c.fillStyle = '#f2f0ea'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
    }
    c.fillStyle = '#b5332e'; c.fillRect(w - 22, h - 34, 12, 14);
  });
  B(g, 0.62, 0.92, 0.035, '#3a2a22', 0, 0, 0, 0.008);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.84), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  face.position.set(0, 0.46, 0.019); g.add(face);
  return g;
}

function sealSet(p) {
  const g = group(p, 0, 0, 0);
  B(g, 0.045, 0.075, 0.045, '#6f9a7a', 0, 0, 0, 0.008);
  const lion = S(g, 0.022, '#5f8a6a', 0, 0.09, 0, 0); lion.scale.set(1, 0.8, 1.2);
  B(g, 0.046, 0.006, 0.046, '#c0392b', 0, -0.002, 0, 0.002).position.y = 0.003;
  const pad = C(g, 0.045, 0.045, 0.025, '#e8e2d6', 0.1, 0, 0.02, 16);
  C(g, 0.038, 0.038, 0.003, '#c0392b', 0.1, 0.025, 0.02, 16);
  const paper = B(g, 0.16, 0.002, 0.11, '#f7f1e3', -0.02, 0, 0.12, 0); paper.rotation.y = 0.15;
  B(g, 0.035, 0.002, 0.035, '#c0392b', 0.01, 0.002, 0.12, 0);
  void pad;
  return g;
}

function necklaceStand(p) {
  const g = group(p, 0, 0, 0);
  B(g, 0.16, 0.015, 0.1, '#d2a676', 0, 0, 0, 0.005);
  B(g, 0.015, 0.3, 0.015, '#d2a676', 0, 0.015, 0, 0.003);
  B(g, 0.24, 0.015, 0.015, '#d2a676', 0, 0.3, 0, 0.003);
  const cols = [['#e7c86a', '#d98c6a'], ['#b48ac9', '#f3f0e9'], ['#6fb3a8', '#3d6e8f']];
  cols.forEach(([a, b], i) => {
    const x = -0.08 + i * 0.08, r = 0.035 + i * 0.008;
    for (let k = 0; k <= 10; k++) {
      const ang = Math.PI * (k / 10);
      S(g, 0.007, k % 2 ? a : b, x + Math.cos(ang) * 0.025, 0.3 - Math.sin(ang) * r * 2.2, 0.01, 0);
    }
    S(g, 0.014, a, x, 0.3 - r * 2.25, 0.012, 0);
  });
  // tray with loose beads
  B(g, 0.14, 0.015, 0.09, '#3a3a3e', 0.18, 0, 0.0, 0.006);
  const r = rng(4);
  for (let k = 0; k < 10; k++) S(g, 0.008, ['#e7c86a', '#b48ac9', '#6fb3a8', '#f2c4cf'][k % 4], 0.13 + r() * 0.1, 0.02, -0.03 + r() * 0.06, 0);
  return g;
}

function collectionBoard(p) {
  const g = group(p, 0, 0, 0);
  const cork = canvasTex(96, 64, (c, w, h) => { c.fillStyle = '#c99a6a'; c.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 300; i++) { c.fillStyle = r() > 0.5 ? '#b8875a' : '#d6ab7d'; c.fillRect(r() * w, r() * h, 1.5, 1.5); } });
  B(g, 1.26, 0.84, 0.03, '#7a5640', 0, 0, 0, 0.01);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.76), new THREE.MeshStandardMaterial({ map: cork, roughness: 0.95 }));
  face.position.set(0, 0.42, 0.016); g.add(face);
  // medals on ribbons
  [['#d9534f', '#e5b33b', -0.42], ['#3d6e8f', '#c9ccd0', -0.26], ['#6c8f5a', '#c98a4a', -0.1]].forEach(([rib, medal, x]) => {
    const rb = B(g, 0.05, 0.22, 0.004, rib, x, 0.52, 0.02, 0.002);
    const m = C(g, 0.045, 0.045, 0.01, medal, x, 0.47, 0.026, 14); m.rotation.x = Math.PI / 2; m.position.set(x, 0.49, 0.028);
    void rb;
  });
  // event shirt / merch, postcards, a pennant, a ticket
  B(g, 0.26, 0.24, 0.01, '#f19e4a', 0.16, 0.44, 0.022, 0.02);
  B(g, 0.1, 0.06, 0.012, '#2b2a2d', 0.16, 0.6, 0.024, 0.006);
  const pc = [['#cfe3ee', 0.42, 0.56, 0.1], ['#f2c4cf', 0.44, 0.3, -0.12], ['#e9dfc9', -0.3, 0.2, 0.08], ['#b8e3c9', -0.08, 0.18, -0.05]];
  for (const [c, x, y, rz] of pc) { const k = B(g, 0.16, 0.11, 0.004, c, x, y, 0.02, 0.002); k.rotation.z = rz; }
  const pen = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 3), mat('#8a6bbf'));
  pen.rotation.z = Math.PI / 2; pen.scale.z = 0.1; pen.position.set(0.18, 0.15, 0.025); g.add(pen);
  for (const [x, y] of [[-0.42, 0.66], [-0.26, 0.66], [-0.1, 0.66], [0.42, 0.62], [0.44, 0.36], [-0.3, 0.26], [-0.08, 0.24]]) S(g, 0.01, '#d9534f', x, y, 0.03, 0);
  return g;
}

function latticeShelf(p) {
  const g = group(p, 0, 0, 0);
  const w = 0.6, h = 0.36, d = 0.14;
  B(g, w, 0.015, d, '#b9824f', 0, 0, 0, 0.003);
  B(g, w, 0.015, d, '#b9824f', 0, h, 0, 0.003);
  B(g, w, 0.015, d, '#b9824f', 0, h / 2, 0, 0.003);
  for (let i = 0; i <= 3; i++) B(g, 0.015, h, d, '#b9824f', -w / 2 + (i * w) / 3, 0, 0, 0.003);
  const r = rng(6);
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + w / 6 + ((i % 3) * w) / 3, y = 0.015 + Math.floor(i / 3) * (h / 2);
    if (i % 2) S(g, 0.03, ['#e5b33b', '#6fb3a8', '#d9534f'][i % 3], x, y + 0.03, 0, 0);
    else B(g, 0.05, 0.07 + r() * 0.04, 0.05, ['#f3f0e9', '#8a6bbf', '#c9a06a'][i % 3], x, y, 0, 0.008);
  }
  return g;
}

export function buildStudio(scene) {
  const root = group(scene, STUDIO_ORIGIN.x, 0, STUDIO_ORIGIN.z);
  const walls = [], hotspots = [], anim = [], lamps = [], windows = [];
  const hot = (id, g) => { g.userData.hotspot = id; hotspots.push({ id, group: g }); return g; };

  // slab + concrete floor
  B(root, W + 0.2, 0.3, D + 0.2, '#8f8a82', W / 2, -0.3, D / 2, 0.01);
  const conc = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#b9b5ad'; c.fillRect(0, 0, w, h); const r = rng(12); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,55,50'},${0.05 + r() * 0.06})`; c.fillRect(r() * w, r() * h, 2, 2); } c.strokeStyle = 'rgba(80,75,70,.25)'; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); }, { repeat: [2, 2] });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: conc, roughness: 0.9 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(W / 2, 0.001, D / 2); fl.receiveShadow = true; root.add(fl);

  // white walls, black-framed high windows on the north wall
  const white = mat('#f2f0eb');
  const top = () => HT;
  const C0 = [W / 2, D / 2];
  const win = (u0, u1) => ({ u0, u1, sill: 1.95, head: 2.65, kind: 'window' });
  addWall(root, walls, { a: [-0.05, -0.05], b: [W + 0.05, -0.05], center: C0, material: white, top, frame: '#222226',
    openings: [win(0.3, 1.2), win(1.4, 2.3), win(2.5, 3.4), win(3.6, 4.5)] });
  addWall(root, walls, { a: [-0.05, -0.05], b: [-0.05, D + 0.05], center: C0, material: white, top });
  addWall(root, walls, { a: [-0.05, D + 0.05], b: [W + 0.05, D + 0.05], center: C0, material: white, top });
  addWall(root, walls, { a: [W + 0.05, -0.05], b: [W + 0.05, D + 0.05], center: C0, material: white, top,
    openings: [{ u0: 2.6, u1: 3.5, sill: 0, head: 2.1, kind: 'door', glass: false }] });
  for (const w of walls) w.mid.add(new THREE.Vector3(STUDIO_ORIGIN.x, 0, STUDIO_ORIGIN.z));

  // steel column (I-section) against the north wall
  const col = group(root, 1.3, 0, 0.1);
  B(col, 0.16, HT, 0.012, '#4a4d52', 0, 0, -0.07, 0.002);
  B(col, 0.16, HT, 0.012, '#4a4d52', 0, 0, 0.07, 0.002);
  B(col, 0.012, HT, 0.14, '#4a4d52', 0, 0, 0, 0.002);
  B(root, W, 0.2, 0.1, '#4a4d52', W / 2, HT - 0.2, 0.1, 0.004);

  // lattice shelf on the window sill
  B(root, W, 0.03, 0.16, '#e6e2da', W / 2, 1.92, 0.08, 0.004);
  latticeShelf(group(root, 3.0, 1.95, 0.1));

  // white folding table with the temple model and storage boxes
  const tb = group(root, 2.3, 0, 1.2);
  foldingTable(tb, 1.8, 0.75);
  hot('model', group(tb, -0.35, 0.76, 0.0)).add(temple(null));
  hotspots.at(-1).group.children[0].scale.setScalar(1.25);
  for (let i = 0; i < 2; i++) B(tb, 0.3, 0.16, 0.22, i ? '#cfd8e6' : '#f3f0e9', -0.75 + i * 0.05, 0.76, -0.18 - i * 0.02, 0.02);
  hot('seal', group(tb, 0.3, 0.76, 0.12)).add(sealSet(null));
  hot('jewelry', group(tb, 0.62, 0.76, -0.08)).add(necklaceStand(null));
  // a cutting mat and a lamp
  B(tb, 0.45, 0.005, 0.3, '#4f8a6a', 0.38, 0.76, 0.1, 0.002);
  const lp = group(tb, 0.82, 0.76, -0.25);
  C(lp, 0.06, 0.07, 0.02, '#2b2a2d', 0, 0, 0, 10);
  const arm = B(lp, 0.015, 0.4, 0.015, '#2b2a2d', 0, 0.02, 0, 0.003); arm.rotation.z = -0.3;
  C(lp, 0.04, 0.08, 0.08, '#2b2a2d', -0.12, 0.38, 0, 10);
  lamps.push({ pos: new THREE.Vector3(STUDIO_ORIGIN.x + 3.0, 1.4, STUDIO_ORIGIN.z + 1.0), color: '#ffe2b0', power: 1.4 });
  lamps.push({ pos: new THREE.Vector3(STUDIO_ORIGIN.x + 1.2, 2.4, STUDIO_ORIGIN.z + 2.6), color: '#fff2dc', power: 2.0 });
  const stool = group(root, 2.0, 0, 1.85);
  C(stool, 0.16, 0.16, 0.05, '#c9a06a', 0, 0.6, 0, 12);
  for (let i = 0; i < 3; i++) { const l = C(stool, 0.012, 0.012, 0.62, '#2b2a2d', Math.cos(i * 2.1) * 0.12, 0, Math.sin(i * 2.1) * 0.12, 5); l.rotation.z = Math.cos(i * 2.1) * 0.12; }

  // paintings leaning on the west wall
  const gal = hot('gallery', group(root, 0, 0, 0));
  for (const [z, kind] of [[0.95, 'peony'], [1.7, 'bird']]) {
    const pg = group(gal, 0.14, 0, z, Math.PI / 2);
    pg.rotation.order = 'YXZ'; pg.rotation.x = -0.1; // lean back against the wall
    painting(pg, kind);
  }

  // sewing machine on a small table by the west wall
  const sw = hot('sewing', group(root, 0.55, 0, 3.1, Math.PI / 2));
  B(sw, 0.8, 0.04, 0.5, '#d2a676', 0, 0.66, 0, 0.01);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(sw, 0.04, 0.66, 0.04, '#b9824f', sx * 0.35, 0, sz * 0.2, 0.004);
  const mach = group(sw, 0, 0.7, 0); mach.add(sewingMachine(null));
  B(sw, 0.3, 0.06, 0.24, '#c46b8f', -0.3, 0.7, 0.08, 0.02);
  B(sw, 0.25, 0.05, 0.2, '#e5b33b', -0.3, 0.76, 0.06, 0.02);

  // collection board on the north wall, under the windows
  hot('collection', group(root, 3.4, 0.85, 0.02)).add(collectionBoard(null));

  // a rug, a plant, a chair
  const rug = C(root, 0.9, 0.9, 0.008, '#e6d3b8', 2.4, 0.002, 2.8, 6); rug.rotation.y = 0.3; rug.scale.z = 0.7;
  const pl = group(root, 4.2, 0, 0.45);
  C(pl, 0.16, 0.12, 0.3, '#efe6d2', 0, 0, 0, 10);
  for (let i = 0; i < 7; i++) { const l = S(pl, 0.12, i % 2 ? '#6fae54' : '#5f9c4a', Math.cos(i) * 0.12, 0.45 + (i % 3) * 0.15, Math.sin(i) * 0.12, 0); l.scale.y = 1.4; }

  root.traverse((o) => { if (o.userData.window) windows.push(o); });
  shadows(root);

  const at = (x, y, z) => new THREE.Vector3(STUDIO_ORIGIN.x + x, y, STUDIO_ORIGIN.z + z);
  const spots = { studio: { pos: at(1.15, 0, 1.45), rotY: 1.0, pose: 'stand' } };
  return { root, walls, hotspots, anim, lamps, windows, spots };
}
