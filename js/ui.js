// The detail panel: a floating 3D copy of the object on the left, content on the right.
// Right-hand content comes from js/panels/<kind>.js (see handoff/STATUS.md for the contract).
import * as THREE from 'three';
import { OBJECTS, objName, objHint } from './objects.js';
import { t } from './i18n.js';
import { renderArticle, postCard } from './article.js';
import { fmtDate, fmtRange, isOwner } from './content.js';
import { postForm } from './post-form.js';

const h = (tag, attrs = {}, ...kids) => { const el = document.createElement(tag); Object.assign(el, attrs); el.append(...kids); return el; };
const panelCache = new Map();
async function loadPanel(kind) {
  if (!panelCache.has(kind)) {
    panelCache.set(kind, import(`./panels/${kind}.js`).catch((e) => { console.warn('panel', kind, e); panelCache.delete(kind); return null; }));
  }
  return panelCache.get(kind);
}

// reload(): re-reads posts/ideas/site into `data` (main.js owns the data).
export function createPanel({ findHotspot, data, extraCtx, reload, onOpen, onClose }) {
  const root = document.getElementById('panel');
  const stage = root.querySelector('.panel-stage');
  const title = root.querySelector('.panel-title');
  const hint = root.querySelector('.panel-hint');
  const body = root.querySelector('.panel-body');
  root.querySelector('.panel-close').addEventListener('click', () => close());
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) close(); });

  /* ---- left: 3D preview ---- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  cam.position.set(0, 0.55, 3.2); cam.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight('#fff6e8', '#8a7766', 2.2));
  const key = new THREE.DirectionalLight('#fff1dc', 2.4); key.position.set(2, 3, 3); scene.add(key);
  const pivot = new THREE.Group(); scene.add(pivot);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.07 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.55; scene.add(shadow);
  let spin = 0.4, dragX = null, raf = 0, shownFor = null;

  stage.addEventListener('pointerdown', (e) => { dragX = e.clientX; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => { if (dragX !== null) { pivot.rotation.y += (e.clientX - dragX) * 0.01; dragX = e.clientX; } });
  stage.addEventListener('pointerup', () => (dragX = null));

  function showModel(objectId) {
    if (shownFor === objectId) return;
    shownFor = objectId;
    pivot.clear();
    const src = findHotspot(objectId);
    stage.style.setProperty('--obj', OBJECTS[objectId]?.color || '#f19e4a');
    if (!src) return;
    const copy = src.clone(true);
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(copy);
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    copy.position.copy(center).negate();
    const holder = new THREE.Group(); holder.add(copy);
    holder.userData.size = size;
    pivot.add(holder);
    fit();
    pivot.rotation.set(0.12, -0.5, 0);
  }

  // Scale the model so it fits the stage whatever its shape (it spins, so use the horizontal diagonal).
  function fit() {
    const holder = pivot.children[0];
    if (!holder) return;
    const size = holder.userData.size;
    const visH = 2 * cam.position.length() * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const visW = visH * cam.aspect;
    const span = Math.hypot(size.x, size.z) || 0.01;
    holder.scale.setScalar(Math.min((visW * 0.78) / span, (visH * 0.62) / Math.max(size.y, 0.01), 3));
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    fit();
  }
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (dragX === null) pivot.rotation.y += spin * 0.016;
    pivot.position.y = Math.sin(t / 900) * 0.04;
    renderer.render(scene, cam);
  }

  /* ---- right: content ---- */
  let cleanup = null;
  function setBody(node) {
    if (typeof cleanup === 'function') { try { cleanup(); } catch {} }
    cleanup = null;
    body.innerHTML = '';
    body.scrollTop = 0;
    if (node) body.appendChild(node);
  }

  const ctx = () => ({
    posts: data.posts, ideas: data.ideas, site: data.site, objects: OBJECTS,
    openPost, openObject, close, renderArticle, postCard, fmtDate, fmtRange,
    isOwner, newPost, editPost,
    ...(extraCtx ? extraCtx() : {}),
  });

  function show(objectId) {
    const o = OBJECTS[objectId];
    root.hidden = false;
    document.body.classList.add('panel-open');
    root.style.setProperty('--obj', o.color);
    root.classList.toggle('wide', !!o.wide);
    title.textContent = objName(objectId);
    hint.textContent = objHint(objectId);
    showModel(objectId);
    requestAnimationFrame(() => { resize(); if (!raf) raf = requestAnimationFrame(loop); });
    onOpen && onOpen(objectId);
  }

  // `extra` is merged into the panel's ctx, e.g. { noteId } or { ideaId }.
  async function openObject(objectId, extra = {}) {
    const { push = true, ...more } = extra;
    const o = OBJECTS[objectId];
    if (!o) return;
    show(objectId);
    if (push) setHash(`#/o/${objectId}`);
    const holder = document.createElement('div');
    holder.className = `panel-content kind-${o.kind}`;
    setBody(holder);
    const mod = await loadPanel(o.kind);
    if (!mod || typeof mod.render !== 'function') {
      holder.innerHTML = `<div class="empty"><div class="empty-icon">🛠</div><p>${t('panel.wip')}</p></div>`;
      return;
    }
    cleanup = mod.render(holder, { ...ctx(), noteId: null, ideaId: null, ...more, objectId, object: o });
  }

  function openPost(postId, { push = true } = {}) {
    const p = data.posts.find((x) => x.id === postId);
    if (!p) return openObject('timeline', { push });
    show(p.object);
    if (push) setHash(`#/p/${postId}`);
    setBody(renderArticle(p, ctx()));
  }

  /* ---- owner: write and edit right inside the panel ---- */
  function showForm(post, defaults, backTo) {
    const objectId = (post && post.object) || defaults.object || 'computer';
    if (root.hidden || !OBJECTS[objectId]?.wide) show(objectId);
    const form = postForm({
      post, defaults, title: post ? '编辑这篇' : `在「${OBJECTS[objectId]?.name || ''}」里写一篇`,
      onCancel: () => backTo(),
      onSaved: async (np) => {
        if (reload) await reload();
        if (np && !np.draft) openPost(np.id); else backTo();
      },
    });
    setBody(h('div', { className: 'panel-edit' }, form));
  }
  function newPost(defaults = {}) {
    const back = OBJECTS[defaults.object] ? () => openObject(defaults.object) : () => close();
    const d = { ...defaults };
    if (d.withEnd) { delete d.withEnd; d.dateEnd = new Date().toISOString().slice(0, 10); }
    showForm(null, d, back);
  }
  function editPost(id) {
    const p = data.posts.find((x) => x.id === id);
    if (p) showForm(p, {}, () => openPost(id));
  }

  function close({ push = true } = {}) {
    if (root.hidden) return;
    setBody(null);
    root.hidden = true;
    document.body.classList.remove('panel-open');
    cancelAnimationFrame(raf); raf = 0;
    shownFor = null;
    if (push) setHash('');
    onClose && onClose();
  }

  function isOpen() { return !root.hidden; }

  function setHash(h) {
    const url = location.pathname + location.search + h;
    if (location.hash !== h) history.pushState(null, '', url);
  }

  function route() {
    const m = location.hash.match(/^#\/(o|p)\/(.+)$/);
    if (!m) return close({ push: false });
    const id = decodeURIComponent(m[2]);
    if (m[1] === 'o') openObject(id, { push: false }); else openPost(id, { push: false });
  }
  addEventListener('popstate', route);
  new ResizeObserver(() => isOpen() && resize()).observe(stage); // also covers turning the phone

  // Re-render whatever is open (after switching visitor/owner mode or new data).
  function refresh() {
    if (!isOpen()) return;
    const m = location.hash.match(/^#\/(o|p)\/(.+)$/);
    if (m) route();
  }

  return { openObject, openPost, close, isOpen, route, refresh, newPost };
}
