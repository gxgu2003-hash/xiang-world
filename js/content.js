// Content layer: the ONLY file pages talk to about data.
//
// Two backends, same functions:
//  - local: JSON files in /content + changes saved in this browser (localStorage). Used when js/config.js has no URL.
//  - cloud: Supabase (js/cloud.js). Posts, ideas, notes, bookings, media live online; I log in by email link.
// Pages must `await ready` once before calling the synchronous helpers (isOwner, noteCounts, loadAvailability …).
import { SUPABASE } from './config.js';

let C = null; // the cloud module once it is up
export const backend = SUPABASE.url && SUPABASE.anonKey ? 'cloud' : 'local';
export const ready = (async () => {
  if (backend !== 'cloud') return;
  try { const m = await import('./cloud.js'); await m.init(); C = m; }
  catch (e) { console.error('Cloud backend failed to start; falling back to local files.', e); }
})();
export const isCloud = () => !!C;
//
// Data shapes
//   Post  { id, object, title, date, dateEnd?, style, tags[], cover?, summary, body(HTML), draft? }
//   Idea  { id, date, text, tags[] }
//   Site  { name, nameEn, title, bio, avatar?, timezone, links[{label,url}], calLink, cats[], playlist[{label,url}] }
//   Note  { id, text, color, author, pos[x,y,z], normal[x,y,z], scene, createdAt, found, read, published }

/* ------------------------------------------------------------------ keys */
const KEYS = {
  posts: 'xw-local-posts-v1',
  ideas: 'xw-local-ideas-v1',
  site: 'xw-local-site-v1',
  notes: 'xw-notes-v1',
  myNotes: 'xw-my-notes-v1',
  owner: 'xw-owner-v1',
  avail: 'xw-avail-v1',
  bookings: 'xw-bookings-v1',
  myBookings: 'xw-my-bookings-v1',
  visitor: 'xw-visitor-v1',
  play: 'xw-play-v1',
};
export const POSTS_KEY = KEYS.posts;
export const IDEAS_KEY = KEYS.ideas;
const LOCAL_KEY = KEYS.posts; // kept for older imports

/* ------------------------------------------------------------------ storage (swap this section for a backend) */
// Paths are relative to the site root (this file lives in js/), so any page at any depth can use them.
const siteUrl = (path) => new URL('../' + path, import.meta.url).href;

async function getJSON(path, fallback) {
  try {
    const r = await fetch(siteUrl(path), { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) {
    console.warn('Could not load', path, e);
    return fallback;
  }
}

function readKey(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}
function writeKey(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent('xw:change', { detail: { key } }));
}

export function readLocal(key = LOCAL_KEY) { return readKey(key, []); }
export function writeLocal(list, key = LOCAL_KEY) { writeKey(key, list); }

/* ------------------------------------------------------------------ helpers */
export function uid(prefix = 'p') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function mergeById(base, local) {
  const map = new Map(base.map((p) => [p.id, p]));
  for (const p of local) {
    if (p._deleted) map.delete(p.id);
    else map.set(p.id, { ...p, _local: true });
  }
  return [...map.values()];
}

// Remove fields that only make sense inside this browser.
function clean(item) {
  const out = {};
  for (const [k, v] of Object.entries(item)) if (!k.startsWith('_')) out[k] = v;
  return out;
}

export function byDateDesc(a, b) {
  return String(b.date || '').localeCompare(String(a.date || ''));
}

export function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return `${y}.${m}${day ? '.' + day : ''}`;
}

export function fmtRange(p) {
  return p.dateEnd ? `${fmtDate(p.date)} – ${fmtDate(p.dateEnd)}` : fmtDate(p.date);
}

// Call fn whenever saved data changes, in this tab or another tab (for example admin.html open next to the site).
export function onContentChange(fn) {
  const own = (e) => fn(e.detail && e.detail.key);
  const other = (e) => { if (e.key && Object.values(KEYS).includes(e.key)) fn(e.key); };
  window.addEventListener('xw:change', own);
  window.addEventListener('storage', other);
  return () => { window.removeEventListener('xw:change', own); window.removeEventListener('storage', other); };
}

/* ------------------------------------------------------------------ site */
const SITE_FALLBACK = { name: '', links: [], cats: [], playlist: [] };

export async function loadSiteBase() {
  return getJSON('content/site.json', SITE_FALLBACK);
}
export async function loadSite() {
  if (C) { const s = await C.loadSite(); if (s) return { ...SITE_FALLBACK, ...s }; }
  const base = await loadSiteBase();
  const local = readKey(KEYS.site, null);
  return { ...SITE_FALLBACK, ...base, ...(local || {}) };
}
export async function saveSite(site) { if (C) return C.saveSite(clean(site)); writeKey(KEYS.site, clean(site)); }
export function hasLocalSite() { return !C && readKey(KEYS.site, null) != null; }

/* ------------------------------------------------------------------ posts */
export async function loadPosts() {
  if (C) return (await C.loadPosts()).filter((p) => !p.draft).sort(byDateDesc);
  const base = await getJSON('content/posts.json', []);
  return mergeById(base, readLocal(KEYS.posts)).filter((p) => !p.draft).sort(byDateDesc);
}

export async function loadAllPostsForAdmin() {
  if (C) return { base: await C.loadPosts(), local: [] };
  const base = await getJSON('content/posts.json', []);
  return { base, local: readLocal(KEYS.posts) };
}

export async function savePost(post) {
  if (C) return C.savePost(clean(post));
  const local = readLocal(KEYS.posts).filter((p) => p.id !== post.id);
  local.push({ ...clean(post), _savedAt: Date.now() });
  writeLocal(local, KEYS.posts);
}

export async function deletePost(id) {
  if (C) return C.deletePost(id);
  const local = readLocal(KEYS.posts).filter((p) => p.id !== id);
  local.push({ id, _deleted: true, _savedAt: Date.now() });
  writeLocal(local, KEYS.posts);
}

// Drop this browser's change to one post (back to the published version, or gone if it was new).
export function revertPost(id) {
  writeLocal(readLocal(KEYS.posts).filter((p) => p.id !== id), KEYS.posts);
}

/* ------------------------------------------------------------------ ideas */
export async function loadIdeas() {
  if (C) return (await C.loadIdeas()).sort(byDateDesc);
  const base = await getJSON('content/ideas.json', []);
  return mergeById(base, readLocal(KEYS.ideas)).sort(byDateDesc);
}
export async function loadAllIdeasForAdmin() {
  const base = await getJSON('content/ideas.json', []);
  return { base, local: readLocal(KEYS.ideas) };
}
export async function saveIdea(idea) {
  if (C) return C.saveIdea(clean(idea));
  const local = readLocal(KEYS.ideas).filter((p) => p.id !== idea.id);
  local.push({ ...clean(idea), _savedAt: Date.now() });
  writeLocal(local, KEYS.ideas);
}
export async function deleteIdea(id) {
  if (C) return C.deleteIdea(id);
  const local = readLocal(KEYS.ideas).filter((p) => p.id !== id);
  local.push({ id, _deleted: true });
  writeLocal(local, KEYS.ideas);
}

/* ------------------------------------------------------------------ publishing (local files) */
// The final lists to write into content/*.json: published files + this browser's changes, cleaned.
export async function buildExport() {
  if (C) return { 'posts.json': (await C.loadPosts()).sort(byDateDesc), 'ideas.json': (await C.loadIdeas()).sort(byDateDesc), 'site.json': await loadSite() };
  const posts = mergeById(await getJSON('content/posts.json', []), readLocal(KEYS.posts)).sort(byDateDesc).map(clean);
  const ideas = mergeById(await getJSON('content/ideas.json', []), readLocal(KEYS.ideas)).sort(byDateDesc).map(clean);
  const site = clean(await loadSite());
  return { 'posts.json': posts, 'ideas.json': ideas, 'site.json': site };
}

// Cloud: copy the JSON files (plus this browser's unpublished changes) into the database, once.
export async function importFilesToCloud() {
  if (!C) throw new Error('no cloud');
  const posts = mergeById(await getJSON('content/posts.json', []), readLocal(KEYS.posts)).map(clean);
  const ideas = mergeById(await getJSON('content/ideas.json', []), readLocal(KEYS.ideas)).map(clean);
  const site = clean({ ...(await loadSiteBase()), ...(readKey(KEYS.site, null) || {}) });
  await C.importAll({ posts, ideas, site });
  return { posts: posts.length, ideas: ideas.length };
}

// Photos, audio, video → a public URL (cloud), or an inline data URL for images (local).
export async function uploadMedia(file, name) {
  if (C) return C.uploadMedia(file, name);
  if (!/^image\//.test(file.type)) throw new Error('local mode cannot store audio/video');
  return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}

// After the exported files have replaced content/*.json, the browser copies are no longer needed.
export function clearLocalContent() {
  for (const k of [KEYS.posts, KEYS.ideas, KEYS.site]) localStorage.removeItem(k);
  window.dispatchEvent(new CustomEvent('xw:change', { detail: { key: 'all' } }));
}

export function localChangeCount() {
  if (C) return 0;
  return readLocal(KEYS.posts).length + readLocal(KEYS.ideas).length + (hasLocalSite() ? 1 : 0);
}

/* ------------------------------------------------------------------ owner mode */
// Local: a switch on this device. Cloud: logged in with my email (and not "viewing as a visitor").
export function isOwner() { return C ? C.isOwner() : readKey(KEYS.owner, false) === true; }
export function canBeOwner() { return C ? C.loggedInAsOwner() : true; }
export const cameFromEmailLink = () => !!(C && C.cameFromEmailLink());
export function setOwner(on) { if (C) return C.setOwner(on); writeKey(KEYS.owner, !!on); }
export async function signIn(email) { if (!C) throw new Error('no cloud'); return C.signIn(email); }
export async function signInPassword(email, pw) { if (!C) throw new Error('no cloud'); return C.signInPassword(email, pw); }
export async function setPassword(pw) { if (!C) throw new Error('no cloud'); return C.setPassword(pw); }
export async function signOut() { if (C) return C.signOut(); setOwner(false); }

/* ------------------------------------------------------------------ visitor notes */
export const NOTE_COLORS = ['#FFE58A', '#FFB8B0', '#B8E3C9', '#B9D7F5', '#E4CCF5'];
export const NOTE_MAX = 280;

function allNotes() { return readKey(KEYS.notes, []); }
function writeNotes(list) { writeKey(KEYS.notes, list); }
function myNoteIds() { return new Set(readKey(KEYS.myNotes, [])); }

// Owner sees every note. A visitor sees published notes and the ones posted from this device.
export async function loadNotes() {
  if (C) return C.loadNotes();
  const mine = myNoteIds();
  const owner = isOwner();
  return allNotes()
    .map((n) => ({ ...n, mine: mine.has(n.id) }))
    .filter((n) => owner || n.published || n.mine)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function getNote(id) {
  return (await loadNotes()).find((n) => n.id === id) || null;
}

export async function submitNote({ text, color, author, pos, normal, scene }) {
  const t = String(text || '').trim().slice(0, NOTE_MAX);
  if (!t) throw new Error('empty note');
  const note = {
    id: uid('n'),
    text: t,
    color: NOTE_COLORS.includes(color) ? color : NOTE_COLORS[0],
    author: String(author || '').trim().slice(0, 40),
    pos: Array.isArray(pos) ? pos.slice(0, 3).map(Number) : [0, 1, 0],
    normal: Array.isArray(normal) ? normal.slice(0, 3).map(Number) : [0, 1, 0],
    scene: scene || 'home',
    createdAt: new Date().toISOString(),
    found: false,
    read: false,
    published: false,
  };
  if (C) { await C.submitNote(note); return { ...note, mine: true }; }
  writeNotes([...allNotes(), note]);
  writeKey(KEYS.myNotes, [...myNoteIds(), note.id]);
  return { ...note, mine: true };
}

function patchNote(id, patch) {
  if (C) return C.patchNote(id, patch);
  writeNotes(allNotes().map((n) => (n.id === id ? { ...n, ...patch } : n)));
}
// Only the owner can change a note's state.
export async function markNoteFound(id) { if (isOwner()) return patchNote(id, { found: true }); }
export async function markNoteRead(id) { if (isOwner()) return patchNote(id, { found: true, read: true }); }
export async function setNotePublished(id, on) { if (isOwner()) return patchNote(id, { found: true, published: !!on }); }
export async function deleteNote(id) { if (!isOwner()) return; if (C) return C.deleteNote(id); writeNotes(allNotes().filter((n) => n.id !== id)); }

export function noteCounts() {
  const list = C ? C.notesCache() : allNotes();
  return {
    total: list.length,
    unfound: list.filter((n) => !n.found).length,
    unread: list.filter((n) => n.found && !n.read).length,
    published: list.filter((n) => n.published).length,
  };
}

export function onNotesChange(fn) {
  return onContentChange((key) => { if (key === KEYS.notes || key === KEYS.owner || key === 'all' || key === 'xw-notes' || key === 'xw-owner') fn(); });
}

/* ------------------------------------------------------------------ calendar: open hours + booking requests */
// Availability is a list of one-hour slots in MY time zone: "YYYY-MM-DDTHH" (e.g. "2026-12-18T14" = 14:00–15:00).
// Booking { id, slot, name, contact, topic, createdAt, status: 'pending'|'accepted'|'declined' }
export function loadAvailability() { return C ? new Set(C.availabilityCache()) : new Set(readKey(KEYS.avail, [])); }
export async function saveAvailability(set) { if (!isOwner()) return; if (C) return C.saveAvailability(set); writeKey(KEYS.avail, [...set].sort()); }

function allBookings() { return readKey(KEYS.bookings, []); }
function myBookingIds() { return new Set(readKey(KEYS.myBookings, [])); }

// Owner sees every request. A visitor sees only their own, plus which slots are taken (no names).
export function loadBookings() {
  if (C) return C.bookingsCache().map((b) => ({ ...b, mine: !!b.mine }));
  const mine = myBookingIds();
  const owner = isOwner();
  return allBookings()
    .map((b) => ({ ...b, mine: mine.has(b.id) }))
    .filter((b) => owner || b.mine)
    .sort((a, b) => String(a.slot).localeCompare(String(b.slot)));
}
export function takenSlots() {
  if (C) return new Set(C.takenCache());
  return new Set(allBookings().filter((b) => b.status !== 'declined').map((b) => b.slot));
}
export async function submitBooking({ slot, name, contact, topic }) {
  if (!loadAvailability().has(slot) || takenSlots().has(slot)) throw new Error('slot not open');
  const b = {
    id: uid('b'), slot,
    name: String(name || '').trim().slice(0, 60),
    contact: String(contact || '').trim().slice(0, 120),
    topic: String(topic || '').trim().slice(0, 500),
    createdAt: new Date().toISOString(), status: 'pending',
  };
  if (!b.name || !b.contact) throw new Error('name and contact required');
  if (C) { await C.submitBooking(b); return { ...b, mine: true }; }
  writeKey(KEYS.bookings, [...allBookings(), b]);
  writeKey(KEYS.myBookings, [...myBookingIds(), b.id]);
  return { ...b, mine: true };
}
export async function setBookingStatus(id, status) {
  if (!isOwner()) return;
  if (C) return C.setBookingStatus(id, status);
  writeKey(KEYS.bookings, allBookings().map((b) => (b.id === id ? { ...b, status } : b)));
}
export function bookingCounts() {
  const list = C ? C.bookingsCache() : allBookings();
  return { pending: list.filter((b) => b.status === 'pending').length, accepted: list.filter((b) => b.status === 'accepted').length };
}

/* ------------------------------------------------------------------ visitor progress (this device) */
// { visits, lastVisit, seconds, thoughtsRead, found:[objectIds], badges:[ids], waves, pets, waters }
const VISITOR0 = { visits: 0, lastVisit: '', seconds: 0, thoughtsRead: 0, found: [], badges: [], waves: 0, pets: 0, waters: 0 };
export function loadVisitor() { return { ...VISITOR0, ...readKey(KEYS.visitor, {}) }; }
export function saveVisitor(v) { localStorage.setItem(KEYS.visitor, JSON.stringify(v)); } // silent: no change event

// Shared counters that the owner sees (waves, garden water level). With a backend these become server counters.
const PLAY0 = { waves: 0, water: 0, lastWatered: '' };
export function loadPlay() { return C ? { ...PLAY0, ...C.playCache() } : { ...PLAY0, ...readKey(KEYS.play, {}) }; }
export async function bumpPlay(key, n = 1) {
  if (C) return { ...PLAY0, ...(await C.bumpPlay(key)) };
  const p = loadPlay();
  p[key] = (p[key] || 0) + n;
  if (key === 'water') p.lastWatered = new Date().toISOString();
  localStorage.setItem(KEYS.play, JSON.stringify(p));
  return p;
}
