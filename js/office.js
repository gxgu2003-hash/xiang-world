// Office desk (placeholder scene): a raw-oak L-shaped desk whose inner corner, on my side, is a curve;
// a black office chair; a curved monitor, a big monitor and a small laptop. Low partitions around it.
import * as THREE from 'three';
import { B, C, S, group, mat, canvasTex, shadows } from './kit.js';

export const OFFICE_ORIGIN = { x: -7.4, z: 0.6 };
const OAK = '#d7b07c', OAK_EDGE = '#c49a66';

function lDesk(p) {
  const g = group(p, 0, 0, 0);
  const r = 0.38, H = 0.74, T = 0.035;
  // outline in (x, -z): main top along the partition, return on the right, curved inner corner
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(1.9, 0); s.lineTo(1.9, -1.65); s.lineTo(1.25, -1.65); s.lineTo(1.25, -(0.72 + r));
  s.absarc(1.25 - r, -(0.72 + r), r, 0, Math.PI / 2, false);
  s.lineTo(0, -0.72); s.lineTo(0, 0);
  const top = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 16 }), mat(OAK));
  top.rotation.x = -Math.PI / 2; top.position.y = H - T; g.add(top);
  // legs: solid oak side panels
  B(g, 0.04, H - T, 0.64, OAK_EDGE, 0.04, 0, 0.36, 0.006);
  B(g, 0.6, H - T, 0.04, OAK_EDGE, 1.58, 0, 1.6, 0.006);
  B(g, 0.04, H - T, 0.64, OAK_EDGE, 1.86, 0, 0.36, 0.006);
  B(g, 1.7, 0.3, 0.02, OAK_EDGE, 0.95, H - 0.34, 0.03, 0.004);
  return g;
}

function curvedMonitor(p) {
  const g = group(p, 0, 0, 0);
  B(g, 0.26, 0.015, 0.18, '#26262a', 0, 0, 0, 0.006);
  B(g, 0.05, 0.2, 0.04, '#26262a', 0, 0.015, -0.03, 0.006);
  const tex = canvasTex(256, 96, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#1f3b5c'); gr.addColorStop(1, '#3f6f9c');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8eef5'; c.fillRect(14, 14, 100, 66); c.fillRect(124, 14, 118, 30); c.fillRect(124, 50, 118, 30);
    c.strokeStyle = '#3f6f9c'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(20, 70 - i * 10); c.lineTo(108, 30 + i * 6); c.stroke(); }
  });
  const R = 1.1, arc = 0.7;
  const scr = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.32, 24, 1, true, Math.PI - arc / 2, arc),
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.5, side: THREE.DoubleSide, roughness: 0.4 }));
  scr.position.set(0, 0.38, R - 0.02); scr.userData.screen = true; g.add(scr);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.015, R + 0.015, 0.34, 24, 1, true, Math.PI - arc / 2, arc), mat('#1d1d20', { side: THREE.DoubleSide }));
  back.position.copy(scr.position); g.add(back);
  return g;
}

function flatMonitor(p, w = 0.62, h = 0.36) {
  const g = group(p, 0, 0, 0);
  B(g, 0.22, 0.015, 0.16, '#26262a', 0, 0, 0, 0.006);
  B(g, 0.04, 0.2, 0.03, '#26262a', 0, 0.015, -0.03, 0.006);
  B(g, w, h, 0.025, '#1d1d20', 0, 0.17, 0, 0.008);
  const tex = canvasTex(160, 96, (c, W, H) => { c.fillStyle = '#f4f4f1'; c.fillRect(0, 0, W, H); c.fillStyle = '#476a8a'; c.fillRect(0, 0, W, 12); for (let y = 22; y < H - 8; y += 9) { c.fillStyle = y % 2 ? '#c9d3dd' : '#dde4ea'; c.fillRect(10, y, W - 20 - (y % 30), 5); } });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, h - 0.03), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.45 }));
  scr.position.set(0, 0.17 + h / 2, 0.014); scr.userData.screen = true; g.add(scr);
  return g;
}

function smallLaptop(p) {
  const g = group(p, 0, 0, 0);
  B(g, 0.28, 0.014, 0.19, '#c9ccd0', 0, 0, 0, 0.006);
  const lid = group(g, 0, 0.014, -0.095); lid.rotation.x = -0.25;
  B(lid, 0.28, 0.18, 0.01, '#c9ccd0', 0, 0, 0, 0.006);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.155), new THREE.MeshStandardMaterial({ color: '#cfe0ef', emissive: '#9fc3e6', emissiveIntensity: 0.4 }));
  scr.position.set(0, 0.09, 0.006); scr.userData.screen = true; lid.add(scr);
  return g;
}

function officeChair(p) {
  const g = group(p, 0, 0, 0);
  const black = '#232326';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = B(g, 0.05, 0.03, 0.3, black, Math.sin(a) * 0.15, 0.05, Math.cos(a) * 0.15, 0.01); leg.rotation.y = a;
    S(g, 0.025, black, Math.sin(a) * 0.29, 0.025, Math.cos(a) * 0.29, 0);
  }
  C(g, 0.025, 0.03, 0.36, '#55565a', 0, 0.07, 0, 8);
  B(g, 0.5, 0.08, 0.48, black, 0, 0.43, 0, 0.04);
  const back = B(g, 0.46, 0.6, 0.06, black, 0, 0.52, 0.24, 0.05); back.rotation.x = 0.12;
  B(g, 0.24, 0.1, 0.07, '#2e2e32', 0, 1.07, 0.3, 0.03);
  for (const sx of [-1, 1]) { B(g, 0.04, 0.2, 0.04, black, sx * 0.25, 0.48, 0.02, 0.01); B(g, 0.06, 0.03, 0.26, black, sx * 0.25, 0.68, 0.02, 0.01); }
  return g;
}

export function buildOffice(scene) {
  const root = group(scene, OFFICE_ORIGIN.x, 0, OFFICE_ORIGIN.z);
  const hotspots = [], lamps = [];
  const hot = (id, g) => { g.userData.hotspot = id; hotspots.push({ id, group: g }); return g; };

  // carpet platform + low partitions
  B(root, 3.6, 0.3, 3.0, '#7f858c', 1.5, -0.3, 1.2, 0.01);
  B(root, 3.5, 0.01, 2.9, '#9aa1a9', 1.5, 0, 1.2, 0.004);
  const part = (w, x, z, rot) => { const pg = group(root, x, 0, z, rot); B(pg, w, 1.25, 0.06, '#b9c0c7', 0, 0, 0, 0.02); B(pg, w, 0.04, 0.08, '#8e959c', 0, 1.25, 0, 0.01); return pg; };
  part(3.4, 1.5, -0.25, 0);
  part(2.9, -0.22, 1.2, Math.PI / 2);
  // pinned things on the partition
  for (const [x, c] of [[0.4, '#fff3c4'], [0.6, '#cfe3ee'], [1.15, '#f2c4cf']]) B(root, 0.14, 0.14, 0.005, c, x, 0.95, -0.215, 0.002);

  const desk = hot('office', group(root, 0, 0, 0));
  lDesk(desk);
  curvedMonitor(group(desk, 0.72, 0.74, 0.18));
  const big = group(desk, 1.55, 0.74, 0.95, -Math.PI / 2); flatMonitor(big, 0.66, 0.38);
  const lap = group(desk, 0.22, 0.74, 0.4, 0.35); smallLaptop(lap);
  B(desk, 0.38, 0.02, 0.13, '#2b2a2d', 0.72, 0.74, 0.5, 0.006);
  B(desk, 0.06, 0.025, 0.09, '#2b2a2d', 1.0, 0.74, 0.52, 0.02);
  C(desk, 0.04, 0.035, 0.09, '#f3f0e9', 1.25, 0.74, 0.3, 10);
  const pl = group(desk, 1.72, 0.74, 0.15);
  C(pl, 0.06, 0.05, 0.09, '#efe6d2', 0, 0, 0, 8);
  for (let i = 0; i < 5; i++) S(pl, 0.05, i % 2 ? '#6fae54' : '#5f9c4a', Math.cos(i) * 0.04, 0.12 + (i % 2) * 0.04, Math.sin(i) * 0.04, 0);
  lamps.push({ pos: new THREE.Vector3(OFFICE_ORIGIN.x + 0.9, 1.6, OFFICE_ORIGIN.z + 0.8), color: '#f1f4ff', power: 1.6 });

  const chair = group(root, 0.84, 0, 1.12, -0.75); officeChair(chair);

  // name plate
  const tag = canvasTex(160, 40, (c, w, h) => { c.fillStyle = '#2b2a2d'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3f0e9'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.fillText('Xiang · 工位', w / 2, 27); });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshStandardMaterial({ map: tag }));
  plate.position.set(1.5, 1.12, -0.215); root.add(plate);

  shadows(root);
  const at = (x, y, z) => new THREE.Vector3(OFFICE_ORIGIN.x + x, y, OFFICE_ORIGIN.z + z);
  const spots = { office: { pos: at(0.84, 0, 1.12), rotY: 2.39, pose: 'sit' } };
  return { root, walls: [], hotspots, anim: [], lamps, windows: [], spots };
}
