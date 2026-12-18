// Main page: renderer, camera, light by time of day, hover/click, the little me, cats, thoughts, notes,
// visitor/owner mode, language. Small visitor interactions (petting, waving, watering) live in play.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as content from './content.js';
import { OBJECTS, SCENES } from './objects.js';
import { buildWorld } from './world.js';
import { buildStudio, STUDIO_ORIGIN } from './studio.js';
import { buildOffice, OFFICE_ORIGIN } from './office.js';
import { createPanel } from './ui.js';
import { createAvatar } from './avatar.js';
import { createPlay } from './play.js';
import { t as tr, applyDom, isEn, setLang, field, autoText } from './i18n.js';
import { objName, objHint } from './objects.js';
import { bakeStatic } from './kit.js';
import { localNow, activityAt } from './schedule.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), ms);
}

/* ---------------- data + mode ---------------- */
const data = { site: {}, posts: [], ideas: [], notes: [] };
let play = null; // game layer (play.js), created at boot
const owner = () => content.isOwner();
const myName = () => (isEn ? data.site.nameEn : data.site.name) || data.site.name || '';
document.getElementById('lang').addEventListener('click', () => setLang(isEn ? 'zh' : 'en'));
async function reload() {
  const [s, p, i] = await Promise.all([content.loadSite(), content.loadPosts(), content.loadIdeas()]);
  Object.assign(data, { site: s, posts: p, ideas: i });
}

/* ---------------- renderer + camera ---------------- */
const host = $('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
// Sharp on phones (their screens are 2–3× dense); capped at 2 so it stays smooth.
const MAX_DPR = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(MAX_DPR);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 140);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 2.5; controls.maxDistance = 24;
controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.32;
controls.screenSpacePanning = false;

const VIEWS = {
  home:   { target: [1.8, 0.4, 3.2], offset: [6.6, 8.2, 7.4] },
  garden: { target: [1.9, -0.1, 9.2], offset: [4.6, 5.6, 6.4] },
  studio: { target: [STUDIO_ORIGIN.x + 2.3, 0.6, STUDIO_ORIGIN.z + 2.0], offset: [5.4, 7.4, 7.0] },
  office: { target: [OFFICE_ORIGIN.x + 1.0, 0.5, OFFICE_ORIGIN.z + 0.9], offset: [3.4, 4.2, 4.6] },
};
function viewPose(name) {
  const v = VIEWS[name];
  const t = new THREE.Vector3(...v.target);
  const narrow = innerWidth / innerHeight < 0.8 ? 1.45 : 1;
  return { target: t, pos: t.clone().add(new THREE.Vector3(...v.offset).multiplyScalar(narrow)) };
}
let currentView = 'home';
{ const p = viewPose('home'); camera.position.copy(p.pos); controls.target.copy(p.target); }

let fly = null;
function flyTo(target, pos, ms = 900, done) {
  fly = { t0: performance.now(), ms, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target.clone(), toP: pos.clone(), done };
  controls.enabled = false;
}
function stepFly(now) {
  if (!fly) return;
  const k = ease(clamp((now - fly.t0) / fly.ms, 0, 1));
  controls.target.lerpVectors(fly.fromT, fly.toT, k);
  camera.position.lerpVectors(fly.fromP, fly.toP, k);
  if (k >= 1) { const d = fly.done; fly = null; controls.enabled = true; d && d(); }
}

/* ---------------- lights ---------------- */
const hemi = new THREE.HemisphereLight('#fff6e6', '#7d6a58', 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d8', 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 44 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

/* ---------------- world: home + garden, studio, office ---------------- */
const world = buildWorld(scene, { posts: [] });
const studio = buildStudio(scene);
const office = buildOffice(scene);
const areas = [world, studio, office];
const allWalls = areas.flatMap((a) => a.walls);
const hotspots = areas.flatMap((a) => a.hotspots);
const spots = Object.assign({}, ...areas.map((a) => a.spots));
const anim = areas.flatMap((a) => a.anim);
const windows = areas.flatMap((a) => a.windows);
const lampLights = world.lamps.map((l) => { // only the house lamps: every point light costs on every pixel
  const p = new THREE.PointLight(l.color, 0, 4.5, 2);
  p.position.copy(l.pos); p.userData.power = l.power; scene.add(p);
  return p;
});

const hsById = new Map();
for (const h of hotspots) {
  if (!hsById.has(h.id) || h.group.userData.primary) hsById.set(h.id, h.group);
  h.group.traverse((o) => { if (o.isMesh) o.userData.hs = h.id; });
}
const discoverable = [...hsById.keys()].filter((id) => OBJECTS[id] && !OBJECTS[id].secret);
// merge everything that never moves or gets clicked into a few big meshes (much less work per frame)
for (const a of areas) bakeStatic(a.root);
for (const h of hotspots) bakeStatic(h.group);          // inside each clickable thing too (moving parts are marked noBake)
for (const w of allWalls) { bakeStatic(w.full); bakeStatic(w.stub); }
for (const h of hotspots) h.group.traverse((o) => { if (o.isMesh) o.userData.hs = h.id; }); // merged meshes need their tag too
// tiny things do not need to cast shadows (each shadow caster is drawn a second time)
for (const a of areas) a.root.traverse((o) => {
  if (!o.isMesh || !o.castShadow) return;
  if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
  if (o.geometry.boundingSphere.radius * o.getWorldScale(new THREE.Vector3()).x < 0.12) o.castShadow = false;
});
// hover/click only needs to test things you can actually interact with
const clickables = [];
for (const a of areas) a.root.traverse((o) => { if (o.userData.hotspot || o.userData.play) clickables.push(o); });
clickables.push(...world.cats);

/* ---------------- the little me ---------------- */
const avatar = createAvatar();
scene.add(avatar.group);

/* ---------------- panel ---------------- */
let returnPose = null;
const panel = createPanel({
  findHotspot: (id) => hsById.get(id),
  data,
  reload,
  extraCtx: () => ({ startPlacing }),
  onClose: () => { if (returnPose) { flyTo(returnPose.target, returnPose.pos, 700); returnPose = null; } },
});

function focusAndOpen(id, extra) {
  const g = hsById.get(id);
  if (!g) return panel.openObject(id, extra);
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = clamp(size * 2.2, 1.6, 5);
  returnPose = returnPose || { target: controls.target.clone(), pos: camera.position.clone() };
  bounce(g);
  flyTo(c, c.clone().add(dir.multiplyScalar(dist)), 650, () => panel.openObject(id, extra));
}

const bounces = [];
function bounce(g) { bounces.push({ g, t0: performance.now(), s: g.scale.clone() }); }
function stepBounces(now) {
  for (let i = bounces.length - 1; i >= 0; i--) {
    const b = bounces[i], k = (now - b.t0) / 450;
    if (k >= 1) { b.g.scale.copy(b.s); bounces.splice(i, 1); continue; }
    const s = 1 + Math.sin(k * Math.PI) * 0.12 * (1 - k);
    b.g.scale.set(b.s.x * s, b.s.y * (1 + (s - 1) * 1.3), b.s.z * s);
  }
}

/* ---------------- hover / click ---------------- */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointer = null, hovered = null, downAt = null, needHover = false;
const tip = $('#tip');

function visibleChain(o) { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }
function pick(clientX, clientY, roots) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(roots, true);
  return hits.find((h) => visibleChain(h.object) && !h.object.userData.ghost) || null;
}
const pickRoots = () => [...clickables, notesGroup, avatar.group];

function highlight(id, on) {
  for (const h of hotspots) {
    if (h.id !== id) continue;
    h.group.traverse((o) => {
      if (!o.isMesh || o.userData.screen || !o.material.emissive) return;
      if (!o.userData.ownMat) { o.material = o.material.clone(); o.userData.ownMat = true; o.userData.em0 = o.material.emissive.getHex(); o.userData.ei0 = o.material.emissiveIntensity; }
      o.material.emissive.setHex(on ? 0xffa64d : o.userData.em0);
      o.material.emissiveIntensity = on ? 0.32 : o.userData.ei0;
    });
  }
}

function hoverTarget(hit) {
  if (!hit) return null;
  const o = hit.object;
  if (o.userData.hs) {
    if (OBJECTS[o.userData.hs]?.secret && !play.libraryUnlocked()) return null; // the idea jar stays quiet until unlocked
    return { kind: 'hs', id: o.userData.hs };
  }
  for (let n = o; n; n = n.parent) {
    if (n.userData.cat !== undefined) return { kind: 'cat', i: n.userData.cat };
    if (n.userData.note) return { kind: 'note', id: n.userData.note };
    if (n.userData.play) return { kind: 'play', id: n.userData.play };
    if (n === avatar.group) return { kind: 'me' };
  }
  return null;
}

function updateHover() {
  if (!pointer || fly || panel.isOpen() || placing) { setHover(null); return; }
  setHover(hoverTarget(pick(pointer.x, pointer.y, pickRoots())));
}
function setHover(t) {
  const key = t ? t.kind + (t.id ?? t.i ?? '') : null;
  if (key === (hovered && hovered.key)) { if (t) placeTip(); return; }
  if (hovered && hovered.kind === 'hs') highlight(hovered.id, false);
  hovered = t ? { ...t, key } : null;
  document.body.classList.toggle('hovering', !!t);
  if (!t) { tip.hidden = true; return; }
  if (t.kind === 'hs') { highlight(t.id, true); tip.innerHTML = `<b>${objName(t.id)}</b><span>${objHint(t.id)}</span>`; }
  if (t.kind === 'cat') { const c = catInfo(t.i); tip.innerHTML = `<b>${c.name || '🐱'}</b><span>${c.personality === 'shy' && !owner() ? tr('tip.mia') : tr('tip.cat')}</span>`; }
  if (t.kind === 'note') tip.innerHTML = `<b>${objName('notepad')}</b><span>${owner() ? tr('tip.noteOwner') : tr('tip.note')}</span>`;
  if (t.kind === 'play') tip.innerHTML = `<b>${tr('tip.can')}</b><span>${tr('tip.canHint')}</span>`;
  if (t.kind === 'me') { tip.innerHTML = `<b>${myName()}</b><span>${tr('tip.me')}</span>`; avatar.look(2500); }
  tip.hidden = matchMedia('(hover: none)').matches;
  placeTip();
}
function placeTip() { if (pointer) { tip.style.left = pointer.x + 'px'; tip.style.top = pointer.y + 'px'; } }

renderer.domElement.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; needHover = true; if (placing) movePlacing(e); });
renderer.domElement.addEventListener('pointerleave', () => { pointer = null; setHover(null); });
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;
  downAt = null;
  if (placing) return confirmPlacing(e);
  const t = hoverTarget(pick(e.clientX, e.clientY, pickRoots()));
  if (!t) return;
  if (t.kind === 'hs') focusAndOpen(t.id);
  if (t.kind === 'cat') reactCat(t.i);
  if (t.kind === 'note') openNote(t.id);
  if (t.kind === 'play' && t.id === 'water') play.water();
  if (t.kind === 'me') { play.wave(); sayHi(); }
});

/* ---------------- wall cutaway ---------------- */
function updateWalls() {
  for (const w of allWalls) {
    const outside = camera.position.clone().sub(w.mid).dot(w.n) > 0;
    const cut = w.interior || outside;
    w.full.visible = !cut; w.stub.visible = cut;
  }
}

/* ---------------- time of day ---------------- */
let preview = null; // { minutes, weekday } while scrubbing the clock
function nowLocal() {
  if (preview) return { minutes: preview.minutes, weekday: preview.weekday, hour: preview.minutes / 60 };
  return localNow(data.site.timezone || 'America/Los_Angeles');
}
const SKY = [
  [0, '#1c2342', '#38365a'], [5.5, '#2b2f55', '#6b5a78'], [6.5, '#f3b98f', '#f4e2cf'], [8.5, '#cfe3ee', '#f2f1ee'],
  [16.5, '#cfe3ee', '#f2f1ee'], [18.3, '#f2a57d', '#f5dcc4'], [19.6, '#4a3f6b', '#8a6a7c'], [21, '#1c2342', '#38365a'], [24, '#1c2342', '#38365a'],
];
function skyAt(h) {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [a, t0, b0] = SKY[i], [b, t1, b1] = SKY[i + 1];
    if (h >= a && h <= b) {
      const k = (h - a) / (b - a);
      return [new THREE.Color(t0).lerp(new THREE.Color(t1), k), new THREE.Color(b0).lerp(new THREE.Color(b1), k)];
    }
  }
  return [new THREE.Color(SKY[0][1]), new THREE.Color(SKY[0][2])];
}
function applyTime(h) {
  const day = clamp(Math.sin(((h - 6) / 13) * Math.PI), 0, 1);
  const night = 1 - clamp(day * 2.2, 0, 1);
  const [top, bottom] = skyAt(h);
  const sky = $('#sky');
  sky.style.setProperty('--sky-top', '#' + top.getHexString());
  sky.style.setProperty('--sky-bottom', '#' + bottom.getHexString());
  hemi.intensity = 0.55 + 1.45 * day;
  hemi.color.set(day > 0.15 ? '#fff6e6' : '#b8c3ff');
  sun.intensity = 0.35 + 2.3 * day;
  sun.color.set(day < 0.45 ? '#ffc58a' : '#fff0d8');
  const ang = ((h - 6) / 12) * Math.PI;
  const t = controls.target;
  sun.position.set(t.x - Math.cos(ang) * 8, 3 + Math.max(0.25, Math.sin(ang)) * 9, t.z - 5);
  if (night > 0.6) sun.position.set(t.x + 5, 10, t.z - 6);
  sun.target.position.copy(t);
  for (const l of lampLights) l.intensity = l.userData.power * 4.5 * night;
  for (const w of windows) { if (w.material.emissive) { w.material.emissive.set('#ffcf86'); w.material.emissiveIntensity = 0.9 * night; } }
  for (const b of world.bulbs) b.material.emissiveIntensity = 1.4 * night;
  document.body.classList.toggle('night', night > 0.5);
}

/* ---------------- where the little me is ---------------- */
let currentAct = { id: 'desk', label: '' };
function placeMe() {
  const { minutes, weekday } = nowLocal();
  const act = activityAt(minutes, weekday);
  currentAct = act;
  const spot = spots[act.spot];
  avatar.group.visible = !!spot;
  world.guitarMesh.visible = act.id !== 'guitar';
  if (spot) {
    avatar.group.position.copy(spot.pos);
    avatar.group.rotation.y = spot.rotY || 0;
    if (avatar.pose !== spot.pose) avatar.setPose(spot.pose);
  }
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0'), mm = String(minutes % 60).padStart(2, '0');
  $('#status-text').textContent = `${hh}:${mm} · ${tr('status.of', myName(), tr('act.' + act.id))}`;
}
function sceneOfAct() { return currentAct.scene === 'studio' ? 'studio' : currentAct.scene === 'office' ? 'office' : currentAct.spot === 'garden' ? 'garden' : 'home'; }
$('#status').addEventListener('click', () => { goView(sceneOfAct()); });

/* ---------------- thought bubbles (slow to unlock) ---------------- */
const bubble = $('#thought');
let bubbleIdea = null, bubbleUntil = 0, nextBubble = performance.now() + 15000, bubbleMode = '';
function showThought() {
  if (!avatar.group.visible || !data.ideas.length || !play.thoughtsUnlocked()) return;
  bubbleIdea = data.ideas[Math.floor(Math.random() * data.ideas.length)];
  const t = field(bubbleIdea, 'text').text;
  const short = (s) => (s.length > (isEn ? 40 : 18) ? s.slice(0, isEn ? 40 : 18) + '…' : s);
  bubbleMode = 'peek';
  bubble.classList.remove('open');
  const icon = currentAct.id === 'sleep' ? '💤 ' : '💭 ';
  bubble.textContent = icon + short(t);
  if (isEn && !field(bubbleIdea, 'text').mine) autoText(t).then((o) => { if (o && bubbleMode === 'peek') bubble.textContent = icon + short(o); });
  bubble.hidden = false;
  bubbleUntil = performance.now() + 8000;
  avatar.look(8000);
}
function sayHi() {
  bubbleMode = 'hi';
  bubble.classList.remove('open');
  bubble.innerHTML = currentAct.id === 'sleep' ? tr('hi.sleep') : tr('hi')[Math.floor(Math.random() * 3)];
  bubble.hidden = false;
  bubbleUntil = performance.now() + 2600;
}
bubble.addEventListener('click', () => {
  if (bubbleMode !== 'peek' || !bubbleIdea) return;
  // open the thought right here, in the bubble; no jumping away
  bubbleMode = 'open';
  bubble.classList.add('open');
  const f = field(bubbleIdea, 'text');
  bubble.innerHTML = '';
  const p = document.createElement('span'); p.textContent = f.text;
  const sm = document.createElement('small'); sm.textContent = content.fmtDate(bubbleIdea.date);
  bubble.append(p, sm);
  if (isEn && !f.mine) autoText(f.text).then((o) => { if (o) { p.textContent = o; sm.textContent += ' · auto-translated'; } });
  bubbleUntil = performance.now() + 12000;
  play.readThought();
});
function stepBubble(now) {
  if (now > nextBubble) { nextBubble = now + 25000 + Math.random() * 25000; if (!panel.isOpen() && bubble.hidden) showThought(); }
  if (bubble.hidden) return;
  if (now > bubbleUntil || panel.isOpen() || !avatar.group.visible) { bubble.hidden = true; return; }
  const p = avatar.headPos().project(camera);
  if (p.z > 1) { bubble.style.visibility = 'hidden'; return; }
  bubble.style.visibility = '';
  bubble.style.left = ((p.x + 1) / 2) * innerWidth + 'px';
  bubble.style.top = ((1 - p.y) / 2) * innerHeight + 'px';
}

/* ---------------- cats ---------------- */
const cats = world.cats.map((g, i) => {
  g.userData.cat = i;
  const s = world.catSpots[(i * 3) % world.catSpots.length];
  g.position.set(...s.p);
  return { g, path: [], wait: 2 + i * 3, sit: true, speed: 0.38, puff: 0, lunge: 0, roll: 0, calmAt: 0 };
});
const catInfo = (i) => (data.site.cats || [])[i] || { personality: i === 1 ? 'shy' : 'friendly' };
// Places a scared cat runs to (floor level, tucked away)
const HIDES = [{ p: [0.3, 0, 0.75], sit: true }, { p: [2.05, 0, 2.75], sit: true }, { p: [0.95, 0, 5.15], sit: true }];
function reactCat(i) {
  const c = cats[i], info = catInfo(i);
  const r = play.petCat(c.g, info.name || '🐱', info.personality);
  if (r === 'love' || r === 'sniff') { bounce(c.g); c.path = []; c.wait = 4; }
  if (r === 'roll') { c.path = []; c.wait = 5; c.roll = 2.6; }
  if (r === 'hiss' || r === 'swipe') {
    c.puff = 0.6;                                 // fur stands up
    if (r === 'swipe') c.lunge = 0.25;            // quick swat toward you
    const far = HIDES.slice().sort((a, b) => new THREE.Vector3(...b.p).distanceTo(c.g.position) - new THREE.Vector3(...a.p).distanceTo(c.g.position))[0];
    setTimeout(() => { planCat(c, far); c.speed = 1.3; c.wait = 25; c.calmAt = performance.now() + 4000; }, 450);
  }
}
function planCat(c, forced) {
  const dest = forced || world.catSpots[Math.floor(Math.random() * world.catSpots.length)];
  const from = c.g.position.clone();
  const to = new THREE.Vector3(...dest.p);
  const aisleX = 1.45;
  const path = [];
  if (from.y > 0.05) path.push(new THREE.Vector3(from.x + (aisleX - from.x) * 0.35, 0, from.z));
  path.push(new THREE.Vector3(aisleX, 0, from.z), new THREE.Vector3(aisleX, 0, to.z));
  path.push(to.y > 0.05 ? new THREE.Vector3(to.x + (aisleX - to.x) * 0.3, 0, to.z) : to.clone());
  if (to.y > 0.05) path.push(to.clone());
  c.path = path; c.sit = !!dest.sit;
}
function stepCats(dt, t) {
  for (const c of cats) {
    const u = c.g.userData;
    // little reactions: puffing up, swatting, rolling over
    if (c.puff > 0) { c.puff -= dt; const k = Math.max(0, c.puff) / 0.6; u.body.scale.set(1 + 0.25 * k, 1 + 0.25 * k, 1 + 0.1 * k); }
    if (c.lunge > 0) { c.lunge -= dt; u.head.position.z = 0.19 + Math.sin((c.lunge / 0.25) * Math.PI) * 0.08; }
    if (c.roll > 0) { c.roll -= dt; u.body.rotation.z += ((c.roll > 0.4 ? 1.5 : 0) - u.body.rotation.z) * Math.min(1, dt * 6); }
    else if (u.body.rotation.z) u.body.rotation.z *= 0.85;
    if (c.calmAt && performance.now() > c.calmAt) { c.speed = 0.38; c.calmAt = 0; }
    u.tail.rotation.y = Math.sin(t * (c.path.length ? 6 : 1.6) + c.g.id) * 0.5;
    if (!c.path.length) {
      c.wait -= dt;
      u.body.position.y = 0; if (!(c.puff > 0)) u.body.scale.y = c.sit ? 0.86 : 1;
      if (c.wait < 0) { planCat(c); c.wait = 6 + Math.random() * 10; }
      continue;
    }
    if (!(c.puff > 0)) u.body.scale.set(1, 1, 1);
    const p = c.path[0];
    const d = p.clone().sub(c.g.position);
    const step = c.speed * dt;
    if (d.length() <= step) { c.g.position.copy(p); c.path.shift(); continue; }
    if (Math.abs(d.y) > 0.05) c.g.position.y += Math.sign(d.y) * Math.min(Math.abs(d.y), dt * 2.2);
    const flat = new THREE.Vector3(d.x, 0, d.z);
    if (flat.length() > 0.001) {
      c.g.position.addScaledVector(flat.normalize(), Math.min(step, Math.hypot(d.x, d.z)));
      c.g.rotation.y = Math.atan2(flat.x, flat.z);
    }
    u.body.position.y = Math.abs(Math.sin(t * 12)) * 0.015;
  }
}

/* ---------------- sparkles over clickable things (first seconds of a visit) ---------------- */
const sparkTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); g.fillStyle = '#fff6d6'; g.strokeStyle = '#f19e4a'; g.lineWidth = 2;
  g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 5 : 14, a = (i / 8) * Math.PI * 2; g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const sparkles = new THREE.Group(); scene.add(sparkles);
for (const id of discoverable) {
  const box = new THREE.Box3().setFromObject(hsById.get(id));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthTest: false }));
  s.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.16, (box.min.z + box.max.z) / 2);
  s.scale.setScalar(0.16); s.userData = { y0: s.position.y, ph: Math.random() * 6, id }; s.renderOrder = 10;
  sparkles.add(s);
}
let sparkUntil = 0; // set at boot: only on a first visit
function stepSparkles(now) {
  const on = now < sparkUntil && !panel.isOpen();
  sparkles.visible = on;
  if (!on) return;
  const fade = clamp((sparkUntil - now) / 1500, 0, 1);
  for (const s of sparkles.children) {
    s.position.y = s.userData.y0 + Math.sin(now / 400 + s.userData.ph) * 0.04;
    s.material.opacity = fade * (0.7 + 0.3 * Math.sin(now / 250 + s.userData.ph));
  }
}

/* ---------------- visitor notes ---------------- */
const notesGroup = new THREE.Group(); scene.add(notesGroup);
function noteMesh(n, ghost = false) {
  const small = owner() && !n.found && !n.mine;
  const size = small ? 0.1 : 0.2;
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = n.color || '#ffe27a'; g.fillRect(0, 0, 96, 96);
  g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 80, 96, 16);
  if (!small && n.text) {
    g.fillStyle = '#3a3330'; g.font = '13px sans-serif';
    let line = '', y = 20;
    for (const ch of [...n.text]) { if (g.measureText(line + ch).width > 82) { g.fillText(line, 7, y); line = ch; y += 16; if (y > 76) break; } else line += ch; }
    if (y <= 76) g.fillText(line, 7, y);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide, transparent: ghost, opacity: ghost ? 0.7 : 1 }));
  const tape = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.45, size * 0.14), new THREE.MeshStandardMaterial({ color: '#f3efe6', transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  tape.position.set(0, size / 2, 0.001); m.add(tape);
  const holder = new THREE.Group(); holder.add(m);
  m.position.z = 0.006;
  if (ghost) holder.traverse((o) => (o.userData.ghost = true));
  return holder;
}
function orientNote(obj, pos, normal) {
  obj.position.copy(pos);
  obj.lookAt(pos.clone().add(normal.clone().normalize()));
  obj.rotateZ((((pos.x * 13 + pos.z * 7) % 1) - 0.5) * 0.25);
}
function drawNotes() {
  notesGroup.clear();
  for (const n of data.notes) {
    if (!n.pos || !n.normal) continue;
    const m = noteMesh(n);
    m.userData.note = n.id;
    orientNote(m, new THREE.Vector3(...n.pos), new THREE.Vector3(...n.normal));
    notesGroup.add(m);
  }
  paintOwnerBar();
}
function openNote(id) { panel.openObject('notepad', { noteId: id }); }

let placing = null, ghost = null;
function startPlacing(draft) {
  panel.close();
  placing = draft;
  ghost = noteMesh({ ...draft, mine: true, found: true }, true);
  ghost.visible = false; scene.add(ghost);
  document.body.classList.add('placing');
  toast(tr('note.place'), 6000);
}
function surfaceAt(clientX, clientY) {
  const hit = pick(clientX, clientY, [world.root, studio.root, office.root]);
  if (!hit || !hit.face) return null;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (n.dot(ray.ray.direction) > 0) n.negate();
  return { pos: hit.point.clone().addScaledVector(n, 0.004), normal: n };
}
function movePlacing(e) {
  const s = surfaceAt(e.clientX, e.clientY);
  ghost.visible = !!s;
  if (s) orientNote(ghost, s.pos, s.normal);
}
async function confirmPlacing(e) {
  const s = surfaceAt(e.clientX, e.clientY);
  if (!s) return;
  const draft = placing;
  stopPlacing();
  const scn = s.pos.x > STUDIO_ORIGIN.x - 1 ? 'studio' : s.pos.x < OFFICE_ORIGIN.x + 4 ? 'office' : 'home';
  try {
    await content.submitNote({ ...draft, pos: s.pos.toArray().map((v) => +v.toFixed(3)), normal: s.normal.toArray().map((v) => +v.toFixed(3)), scene: scn });
  } catch { toast(tr('note.empty')); return; }
  await refreshNotes();
  toast(tr('note.done'), 3500);
}
function stopPlacing() {
  placing = null;
  if (ghost) { scene.remove(ghost); ghost = null; }
  document.body.classList.remove('placing');
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && placing) { stopPlacing(); toast(tr('cancelled')); } });
async function refreshNotes() {
  try { data.notes = await content.loadNotes(); } catch (e) { console.warn(e); data.notes = []; }
  drawNotes();
}

/* ---------------- visitor / owner mode ---------------- */
function paintMode() {
  const on = owner();
  const modeBox = document.querySelector('.mode');
  // Only I ever see the 访客/我 switch: when logged in (live site) or on my own computer (local preview).
  // Visitors get no owner button, no login prompt, nothing to click. I log in from the 发布台 page.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (modeBox) modeBox.hidden = !(content.isCloud() ? content.canBeOwner() : local);
  document.body.classList.toggle('owner', on);
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', (b.dataset.mode === 'owner') === on));
  paintOwnerBar();
}
function paintOwnerBar() {
  if (!owner()) return;
  const n = content.noteCounts(), b = content.bookingCounts(), p = content.loadPlay();
  $('#ob-notes').textContent = n.unfound + n.unread;
  $('#ob-book').textContent = b.pending;
  $('#ob-waves').textContent = p.waves;
}
document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', async () => {
  const want = b.dataset.mode === 'owner';
  if (want === owner()) return;
  if (want && !content.canBeOwner()) return; // only reachable by me; logging in happens on the 发布台 page
  if (want && !content.isCloud() && !confirm('进入主人模式？（本地模式：只在这台电脑的这个浏览器里有效）')) return;
  content.setOwner(want);
  paintMode();
  await refreshNotes();
  panel.refresh();
  toast(want ? '主人模式：点任何东西都能直接写 ✎' : '现在是访客看到的样子');
}));
$('#owner-new').addEventListener('click', () => panel.newPost({}));
$('#owner-notes').addEventListener('click', () => {
  const n = content.noteCounts();
  toast(n.unfound ? `房间里还有 ${n.unfound} 张便签没找到，小小的彩色方块就是` : n.unread ? `${n.unread} 张找到了还没读` : '没有新便签');
});

/* ---------------- scenes ---------------- */
function goView(name) {
  if (!VIEWS[name]) return;
  currentView = name;
  document.querySelectorAll('#scenes button').forEach((b) => b.classList.toggle('on', b.dataset.scene === name));
  const p = viewPose(name);
  returnPose = null;
  flyTo(p.target, p.pos, 1100);
}
document.querySelectorAll('#scenes button').forEach((b) => b.addEventListener('click', () => goView(b.dataset.scene)));
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
  const id = b.dataset.open;
  const scn = OBJECTS[id]?.scene;
  if (scn && scn !== 'home' && VIEWS[scn] && currentView !== scn) { goView(scn); setTimeout(() => focusAndOpen(id), 1150); }
  else focusAndOpen(id);
}));

/* ---------------- clock preview ---------------- */
const pop = $('#clock-pop'), range = $('#clock-range'), out = $('#clock-out'), wk = $('#clock-weekend');
const showClock = () => { const m = +range.value; out.textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
$('#clock-btn').addEventListener('click', () => {
  pop.hidden = !pop.hidden;
  if (!pop.hidden) { const n = nowLocal(); range.value = n.minutes; wk.checked = n.weekday === 0 || n.weekday === 6; showClock(); }
});
range.addEventListener('input', () => { preview = { minutes: +range.value, weekday: wk.checked ? 6 : 3 }; showClock(); tick(true); });
wk.addEventListener('change', () => { preview = { minutes: +range.value, weekday: wk.checked ? 6 : 3 }; tick(true); });
$('#clock-live').addEventListener('click', () => { preview = null; pop.hidden = true; tick(true); });

/* ---------------- loop ---------------- */
// Keep the picture's proportions right whenever the screen changes size — including turning a phone.
// Phones report the new size a moment after rotating, so we watch the element itself and check again shortly after.
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.render(scene, camera); // redraw now, even while a panel is open (the old frame would look stretched)
}
new ResizeObserver(resize).observe(host);
addEventListener('orientationchange', () => { setTimeout(resize, 150); setTimeout(resize, 500); });
visualViewport?.addEventListener('resize', resize);
resize();

let lastTick = 0;
function tick(force) {
  const now = performance.now();
  if (!force && now - lastTick < 20000) return;
  lastTick = now;
  applyTime(nowLocal().hour);
  placeMe();
}

let last = performance.now();
// Slow device? Drop resolution and shadow detail once, after watching the first few seconds.
let perfFrames = 0, perfTime = 0, perfDone = false;
function watchPerf(rawDt) {
  if (perfDone || panel.isOpen()) return;
  perfFrames++; perfTime += rawDt;
  if (perfFrames < 120) return;
  perfDone = true;
  if (perfTime / perfFrames > 0.028 && MAX_DPR > 1.25) { // slower than ~35 fps: a little less sharp, still not blurry
    renderer.setPixelRatio(Math.max(1.25, MAX_DPR * 0.75));
    resize();
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, rawDt); last = now;
  const t = now / 1000;
  watchPerf(rawDt);
  // A panel covers the room: keep the last picture instead of drawing the room again every frame.
  if (panel.isOpen() && !fly) { play.step(dt); return; }
  stepFly(now);
  if (!fly) controls.update();
  stepBounces(now);
  for (const f of anim) f(t);
  stepCats(dt, t);
  stepSparkles(now);
  play.step(dt);
  updateWalls();
  tick(false);
  if (avatar.group.visible) avatar.update(t, camera);
  stepBubble(now);
  if (needHover) { needHover = false; updateHover(); }
  renderer.render(scene, camera);
}

// Debug handle for the browser console: __xw.screenOf('computer') → where to click.
window.__xw = {
  hit: (x, y) => { const h = pick(x, y, pickRoots()); return h && hoverTarget(h); },
  screenOf: (id) => {
    const g = hsById.get(id); if (!g) return null;
    const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return [Math.round(r.left + ((c.x + 1) / 2) * r.width), Math.round(r.top + ((1 - c.y) / 2) * r.height)];
  },
  ids: () => [...hsById.keys()],
  scene,
  info: () => {
    let meshes = 0, casters = 0, sprites = 0; const byArea = {};
    scene.traverseVisible((o) => { if (o.isMesh) { meshes++; if (o.castShadow) casters++; } if (o.isSprite) sprites++; });
    for (const [k, a] of Object.entries({ world, studio, office })) { let n = 0; a.root.traverseVisible((o) => { if (o.isMesh) n++; }); byArea[k] = n; }
    let av = 0; avatar.group.traverseVisible((o) => { if (o.isMesh) av++; });
    return { calls: renderer.info.render.calls, meshes, casters, sprites, byArea, avatar: av };
  },
  go: goView,
  pet: (i) => reactCat(i),
  closeUp: (k = 1.6) => { const c = avatar.headPos(); flyTo(c.clone().setY(c.y - 0.35), c.clone().add(camera.position.clone().sub(controls.target).normalize().multiplyScalar(k)), 600); avatar.look(6000); },
};

/* ---------------- boot ---------------- */
(async function boot() {
  await content.ready;
  await reload();
  play = createPlay({ scene, world, avatar, toast, isOwner: owner });
  applyDom();
  if (play.visitor.visits <= 1) sparkUntil = performance.now() + 9000;
  paintMode();
  tick(true);
  setTimeout(() => { avatar.look(3500); if (currentAct.id !== 'sleep') avatar.wave(1400); }, 1200); // she notices you arrive
  await refreshNotes();
  content.onContentChange(async (key) => {
    if (key && /notes|owner/.test(key)) { paintMode(); return refreshNotes(); }
    if (key && /avail|bookings|play/.test(key)) return paintOwnerBar();
    await reload();
    tick(true);
  });
  requestAnimationFrame(frame);
  setTimeout(() => $('#loading').classList.add('done'), 250);
  if (location.hash) panel.route();
  if (owner()) { const n = content.noteCounts(); if (n.unfound) toast(`房间里还有 ${n.unfound} 张便签没找到`, 4000); }
})();
