// Little 3D me, from the avatar on the old site: long brown hair with bangs, white shirt, denim overalls.
// Chibi proportions, about 1.2 m tall. createAvatar() → { group, setPose, update, wave, headPos }
// Poses: stand | sit | sleep | guitar | walk. wave() plays on top of any pose.
import * as THREE from 'three';
import { B, C, S, group, mat } from './kit.js';

const SKIN = '#f6d2b3', HAIR = '#5a3825', HAIR2 = '#6e4630', SHIRT = '#fbf8f1', DENIM = '#5576a8', DENIM2 = '#46669a', SHOE = '#3a2a22', BLUSH = '#f4a3a0';

function limb(parent, r, len, color, x, y, z) {
  // a capsule hanging down from its pivot
  const pivot = group(parent, x, y, z);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat(color));
  m.position.y = -len / 2 - r * 0.4;
  pivot.add(m);
  return pivot;
}

export function createAvatar() {
  const root = new THREE.Group();          // placed in the world
  const body = group(root, 0, 0, 0);      // posed (sleep rotates this)
  const hips = group(body, 0, 0.42, 0);

  /* legs */
  const legL = limb(hips, 0.06, 0.26, DENIM, -0.07, 0, 0);
  const legR = limb(hips, 0.06, 0.26, DENIM, 0.07, 0, 0);
  for (const leg of [legL, legR]) B(leg, 0.11, 0.07, 0.16, SHOE, 0, -0.42, 0.025, 0.03);

  /* torso: shirt + overall bib + straps + buttons */
  const torso = group(hips, 0, 0, 0);
  B(torso, 0.3, 0.12, 0.2, DENIM, 0, -0.02, 0, 0.05);          // overall waist
  B(torso, 0.28, 0.27, 0.19, SHIRT, 0, 0.06, 0, 0.07);          // shirt
  B(torso, 0.2, 0.15, 0.02, DENIM2, 0, 0.06, 0.095, 0.02);      // bib
  for (const sx of [-1, 1]) {
    const st = B(torso, 0.04, 0.2, 0.02, DENIM2, sx * 0.08, 0.15, 0.09, 0.01); st.rotation.x = -0.15;
    B(torso, 0.04, 0.2, 0.02, DENIM2, sx * 0.08, 0.13, -0.095, 0.01);
    S(torso, 0.014, '#f3c13a', sx * 0.07, 0.2, 0.108, 0);
  }
  B(torso, 0.06, 0.04, 0.01, DENIM, 0, 0.1, 0.106, 0.005);      // little pocket

  /* arms: pivot at the shoulder */
  const armL = limb(torso, 0.045, 0.2, SHIRT, -0.17, 0.3, 0);
  const armR = limb(torso, 0.045, 0.2, SHIRT, 0.17, 0.3, 0);
  for (const arm of [armL, armR]) S(arm, 0.045, SKIN, 0, -0.32, 0, 1);
  armL.rotation.z = 0.12; armR.rotation.z = -0.12;

  /* head */
  const neck = group(torso, 0, 0.33, 0);
  C(neck, 0.04, 0.045, 0.05, SKIN, 0, 0, 0, 8);
  const head = group(neck, 0, 0.2, 0);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), mat(SKIN, { flatShading: false }));
  face.scale.set(1, 0.95, 0.95); head.add(face);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), mat('#2a2020', { flatShading: false }));
    eye.scale.set(0.8, 1.15, 0.5); eye.position.set(sx * 0.068, -0.01, 0.172); head.add(eye);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 4), mat('#ffffff', { flatShading: false }));
    shine.position.set(sx * 0.068 + 0.006, 0.004, 0.183); head.add(shine);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12), mat(BLUSH, { transparent: true, opacity: 0.7, flatShading: false }));
    blush.position.set(sx * 0.105, -0.055, 0.158); blush.rotation.y = sx * 0.55; head.add(blush);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 4, 10, Math.PI), mat('#b5574f'));
  mouth.position.set(0, -0.07, 0.178); mouth.rotation.z = Math.PI; head.add(mouth);

  /* hair: cap leaving the face open, bangs, long hair down the back, side locks */
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(HAIR, { flatShading: false }));
  cap.rotation.x = -0.35; cap.position.set(0, 0.012, -0.01); head.add(cap);
  // back of the hair: a sphere with an opening for the face (the opening is centred on +z)
  const gap = 0.62;
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 12, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, 0.25, Math.PI * 0.72), mat(HAIR, { flatShading: false, side: THREE.DoubleSide }));
  back.position.set(0, -0.005, -0.01); head.add(back);
  for (let i = 0; i < 5; i++) {
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(i % 2 ? HAIR2 : HAIR, { flatShading: false }));
    bang.scale.set(1, 0.75, 0.55); bang.position.set(-0.12 + i * 0.06, 0.1 - Math.abs(i - 2) * 0.012, 0.15 - Math.abs(i - 2) * 0.015); head.add(bang);
  }
  const longHair = B(head, 0.3, 0.42, 0.1, HAIR, 0, -0.42, -0.1, 0.05);
  longHair.material = mat(HAIR, { flatShading: false });
  for (const sx of [-1, 1]) {
    const lock = B(head, 0.075, 0.36, 0.08, HAIR2, sx * 0.165, -0.36, 0.02, 0.035);
    lock.rotation.z = sx * 0.06;
  }
  const clip = B(head, 0.05, 0.02, 0.02, '#f19e4a', 0.11, 0.12, 0.13, 0.008); clip.rotation.z = -0.4;

  /* props: guitar (only in the guitar pose), blanket (only when sleeping) */
  const gtr = group(torso, 0.02, 0.02, 0.13);
  const gb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), mat('#d9a066')); gb.scale.set(1, 1.15, 0.35); gtr.add(gb);
  const hole = C(gtr, 0.035, 0.035, 0.01, '#3a2418', 0, 0, 0, 10); hole.rotation.x = Math.PI / 2; hole.position.set(0, 0.03, 0.045);
  const neckG = B(gtr, 0.035, 0.36, 0.02, '#7a3a1c', 0, 0.1, 0.0, 0.006); neckG.position.set(0.2, 0.1, 0.01); neckG.rotation.z = -1.25;
  gtr.rotation.z = 0.15;
  gtr.visible = false;
  const blanket = B(root, 0.62, 0.12, 0.62, '#9aa3b8', 0, 0, 0, 0.05);
  blanket.visible = false;

  root.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; } });

  let pose = 'stand', waveUntil = 0, lookUntil = 0, turn = 0;
  const lookTmp = new THREE.Vector3();

  function setPose(p) {
    pose = p;
    body.rotation.set(0, 0, 0); body.position.set(0, 0, 0);
    hips.position.y = 0.42;
    legL.rotation.set(0, 0, 0); legR.rotation.set(0, 0, 0);
    armL.rotation.set(0, 0, 0.12); armR.rotation.set(0, 0, -0.12);
    gtr.visible = p === 'guitar';
    blanket.visible = p === 'sleep';
    if (p === 'sit' || p === 'guitar') {
      hips.position.y = 0.46;
      legL.rotation.x = legR.rotation.x = -1.45;
      if (p === 'sit') { armL.rotation.x = armR.rotation.x = -0.9; }
      if (p === 'guitar') { armL.rotation.set(-0.9, 0, 0.5); armR.rotation.set(-0.5, 0, -0.3); }
    }
    if (p === 'sleep') {
      body.rotation.x = -Math.PI / 2;
      body.position.set(0, 0.12, 0);
      blanket.position.set(0, 0.12, -0.38);
    }
  }

  function update(t, camera) {
    const breathe = Math.sin(t * 2.2) * 0.008;
    torso.position.y = breathe;
    if (pose === 'walk') {
      const k = Math.sin(t * 9);
      legL.rotation.x = k * 0.5; legR.rotation.x = -k * 0.5;
      armL.rotation.x = -k * 0.4; armR.rotation.x = k * 0.4;
      body.position.y = Math.abs(Math.cos(t * 9)) * 0.03;
    }
    if (pose === 'sit') { armL.rotation.x = -0.9 + Math.sin(t * 14) * 0.04; armR.rotation.x = -0.9 + Math.cos(t * 13) * 0.04; }
    if (pose === 'guitar') armR.rotation.x = -0.5 + Math.sin(t * 8) * 0.18;
    if (performance.now() < waveUntil) {
      armR.rotation.set(0, 0, -2.6 + Math.sin(t * 14) * 0.35);
    } else if (waveUntil) { waveUntil = 0; setPose(pose); }
    // she swivels round to face you when you pay attention to her (game-like)
    if (camera && pose !== 'sleep') {
      root.updateMatrixWorld();
      const c = root.worldToLocal(camera.position.clone());
      const want = performance.now() < lookUntil ? Math.atan2(c.x, c.z) : 0;
      turn += (want - turn) * 0.08;
      body.rotation.y = turn;
    }
    // the head turns a little toward the camera too, not when asleep
    if (camera && pose !== 'sleep') {
      root.updateMatrixWorld();
      lookTmp.copy(camera.position); head.parent.worldToLocal(lookTmp);
      const yaw = Math.atan2(lookTmp.x, lookTmp.z);
      head.rotation.y += (Math.max(-0.7, Math.min(0.7, yaw)) - head.rotation.y) * 0.05;
    } else head.rotation.y *= 0.9;
  }

  function wave(ms = 1800) { waveUntil = performance.now() + ms; look(ms + 1500); }
  function look(ms = 2500) { lookUntil = Math.max(lookUntil, performance.now() + ms); }
  function headPos(out = new THREE.Vector3()) { return head.getWorldPosition(out).add(new THREE.Vector3(0, 0.26, 0)); }

  setPose('stand');
  return { group: root, setPose, update, wave, look, headPos, get pose() { return pose; } };
}
