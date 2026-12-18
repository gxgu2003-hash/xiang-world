// Small, quiet interactions for visitors: petting the cats, waving at me, watering the garden,
// and the slow unlock of my thoughts. No scores, no progress bars.
// Visitor state lives on the visitor's device (content.js: loadVisitor/saveVisitor).
import * as THREE from 'three';
import * as content from './content.js';
import { t } from './i18n.js';

const THOUGHT_UNLOCK_SECONDS = 180;   // stay this long (in total, over all visits) …
const THOUGHT_UNLOCK_VISITS = 3;      // … or come back on this many days
const LIBRARY_AFTER = 3;              // thoughts read before the invitation to the library

export function createPlay({ scene, world, avatar, toast, isOwner }) {
  const v = content.loadVisitor();
  const today = new Date().toISOString().slice(0, 10);
  if (v.lastVisit !== today) { v.visits += 1; v.lastVisit = today; }
  content.saveVisitor(v);
  let invited = false;

  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    v.seconds += 10;
    content.saveVisitor(v);
  }, 10000);

  /* ---------- particles: hearts, water drops, little stars ---------- */
  const parts = [];
  const spriteTex = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; };
  const heartTex = spriteTex((g) => { g.fillStyle = '#ff6f8f'; g.font = '52px serif'; g.textAlign = 'center'; g.fillText('♥', 32, 50); });
  const dropTex = spriteTex((g) => { g.fillStyle = '#5fb8e0'; g.beginPath(); g.moveTo(32, 6); g.quadraticCurveTo(56, 40, 32, 58); g.quadraticCurveTo(8, 40, 32, 6); g.fill(); });
  const starTex = spriteTex((g) => { g.fillStyle = '#ffd36b'; g.font = '50px serif'; g.textAlign = 'center'; g.fillText('✦', 32, 48); });
  function burst(tex, at, n, { spread = 0.25, up = 0.8, life = 1.2, size = 0.12, gravity = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * 0.1, (Math.random() - 0.5) * spread));
      s.scale.setScalar(size * (0.7 + Math.random() * 0.6));
      s.userData = { vel: new THREE.Vector3((Math.random() - 0.5) * 0.3, up * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 0.3), life, age: -i * 0.05, gravity };
      scene.add(s); parts.push(s);
    }
  }
  function step(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const s = parts[i], u = s.userData;
      u.age += dt;
      if (u.age < 0) { s.visible = false; continue; }
      s.visible = true;
      u.vel.y -= u.gravity * dt;
      s.position.addScaledVector(u.vel, dt);
      s.material.opacity = Math.max(0, 1 - u.age / u.life);
      if (u.age > u.life) { scene.remove(s); s.material.dispose(); parts.splice(i, 1); }
    }
  }
  const busy = () => parts.length > 0;

  /* ---------- interactions ---------- */
  // Each cat has her own personality (site.json → cats[].personality).
  //  friendly (十月): purrs for anyone, sometimes rolls over.
  //  shy (Mia): hisses at strangers, may swipe, then runs off to hide. She slowly gets used to someone who
  //  keeps coming back, and she always knows me (owner).
  // Returns what the cat does: 'love' | 'roll' | 'sniff' | 'hiss' | 'swipe'. main.js animates it.
  const angryTex = spriteTex((g) => { g.fillStyle = '#e0483c'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.fillText('💢', 32, 48); });
  function petCat(catGroup, name, personality) {
    const at = catGroup.position.clone().add(new THREE.Vector3(0, 0.4, 0));
    if (personality !== 'shy' || isOwner()) {
      v.pets += 1; content.saveVisitor(v);
      burst(heartTex, at, 4, { up: 0.6 });
      if (personality === 'shy') { toast(`${name}：${t('mia.owner')}`); return 'love'; }
      const roll = v.pets % 3 === 0;
      toast(`${name}：${roll ? t('cat.roll') : t('cat.say')[v.pets % 4]}`);
      return roll ? 'roll' : 'love';
    }
    v.miaTries = (v.miaTries || 0) + 1; content.saveVisitor(v);
    // a visitor who keeps coming back (and keeps trying gently) is slowly accepted
    if (v.visits >= 3 && v.miaTries >= 6) {
      burst(heartTex, at, 1, { up: 0.4 });
      toast(`${name}：${t('mia.trust')}`);
      return 'sniff';
    }
    burst(angryTex, at, 1, { up: 0.5, size: 0.16, life: 1 });
    const swipe = v.miaTries % 3 === 2;
    toast(`${name}：${swipe ? t('mia.swipe') : t('mia.hiss')}`);
    return swipe ? 'swipe' : 'hiss';
  }
  function wave() {
    avatar.wave();
    v.waves += 1; content.saveVisitor(v);
    if (v.waves === 1 || v.waves % 5 === 0) content.bumpPlay('waves');
    burst(starTex, avatar.headPos(), 3, { up: 0.5, size: 0.1 });
  }
  let lastWater = 0;
  async function water() {
    const now = Date.now();
    if (now - lastWater < 8000) { toast(t('water.wait')); return; }
    lastWater = now;
    const p = await content.bumpPlay('water');
    v.waters += 1; content.saveVisitor(v);
    const c = world.gardenCenter;
    for (let k = 0; k < 3; k++) setTimeout(() => burst(dropTex, c.clone().add(new THREE.Vector3((k - 1) * 1.6, 1.1, 0)), 10, { up: -0.2, gravity: 3, spread: 1.2, life: 0.9, size: 0.08 }), k * 200);
    world.setGrowth(growthOf(p.water));
    toast(t('water.done', p.water));
  }
  const growthOf = (n) => Math.min(1, n / 30);
  Promise.resolve(content.loadPlay()).then((p) => world.setGrowth(growthOf(p.water)));

  /* ---------- thoughts: slow to unlock ---------- */
  function thoughtsUnlocked() { return isOwner() || v.seconds >= THOUGHT_UNLOCK_SECONDS || v.visits >= THOUGHT_UNLOCK_VISITS; }
  function libraryUnlocked() { return isOwner() || v.thoughtsRead >= LIBRARY_AFTER; }
  function readThought() {
    v.thoughtsRead += 1; content.saveVisitor(v);
    if (v.thoughtsRead >= LIBRARY_AFTER && !invited) { invited = true; setTimeout(inviteToLibrary, 1600); }
  }
  function inviteToLibrary() {
    const m = document.getElementById('invite');
    m.hidden = false;
    m.querySelector('[data-no]').onclick = () => { m.hidden = true; };
  }

  return { petCat, wave, water, step, busy, thoughtsUnlocked, libraryUnlocked, readThought, visitor: v };
}
