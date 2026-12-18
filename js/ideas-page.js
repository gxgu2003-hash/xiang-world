// ideas.html: my inner world. Every idea is a star; click one to read it.
// Only open to visitors who have read a few of my thoughts in the room (or to me).
import * as content from './content.js';
import { h, toast } from './dom.js';
import { L, field, isEn, autoText, applyDom } from './i18n.js';

applyDom();
const main = document.getElementById('ip-main');
const card = document.getElementById('ip-card');
const viewBtn = document.getElementById('ip-view');
viewBtn.textContent = L('列表', 'List');
await content.ready;
const owner = content.isOwner();
const visitor = content.loadVisitor();
const unlocked = owner || visitor.thoughtsRead >= 3;

/* twinkling background */
const sky = document.getElementById('sky');
const g = sky.getContext('2d');
const dust = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.2, p: Math.random() * 6 }));
function drawSky(t) {
  sky.width = innerWidth * devicePixelRatio; sky.height = innerHeight * devicePixelRatio;
  g.scale(devicePixelRatio, devicePixelRatio);
  for (const d of dust) {
    g.globalAlpha = 0.35 + 0.35 * Math.sin(t / 900 + d.p);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(d.x * innerWidth, d.y * innerHeight, d.r, 0, 7); g.fill();
  }
  requestAnimationFrame(drawSky);
}
requestAnimationFrame(drawSky);

// string → stable number in [0,1), well mixed so similar ids land far apart
const hash = (s) => {
  let x = 2166136261;
  for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

function locked() {
  viewBtn.hidden = true;
  main.replaceChildren(h('div', { class: 'ip-locked' },
    h('div', { class: 'ip-door' }, '🚪'),
    h('h2', {}, L('这扇门还没打开', 'This door is still closed')),
    h('p', {}, L('多在小屋里待一会儿。她头上偶尔会冒出一个小想法，读到几个之后，门就会为你打开。', 'Stay in the little house for a while. Now and then a small thought pops up above her head — read a few, and this door will open for you.')),
    h('a', { class: 'ip-btn ip-btn--main', href: 'index.html' }, L('回小屋看看', 'Back to the house')),
  ));
}

function openCard(idea) {
  card.hidden = false;
  const tx = field(idea, 'text');
  const textEl = h('p', { class: 'ip-text' }, tx.text);
  if (isEn && !tx.mine) autoText(tx.text).then((o) => { if (o && o !== tx.text) { textEl.textContent = o; textEl.append(h('small', { class: 'ip-auto' }, ' · auto-translated')); } });
  card.replaceChildren(h('div', { class: 'ip-card-in' },
    h('button', { type: 'button', class: 'ip-x', onclick: () => (card.hidden = true) }, '×'),
    textEl,
    h('div', { class: 'ip-meta' }, [content.fmtDate(idea.date), ...(idea.tags || []).map((t) => '#' + t)].filter(Boolean).join('  ')),
    h('div', { class: 'ip-row' },
      h('button', { type: 'button', class: 'ip-btn', onclick: () => openCard(ideas[Math.floor(Math.random() * ideas.length)]) }, L('再看一颗 ✦', 'Another star ✦')),
      owner ? h('button', { type: 'button', class: 'ip-link', onclick: async () => { if (confirm('删掉这个想法？')) { await content.deleteIdea(idea.id); card.hidden = true; start(); } } }, '删除') : null),
  ));
}
card.addEventListener('click', (e) => { if (e.target === card) card.hidden = true; });

let ideas = [], view = 'stars', tag = '';

function paint() {
  const shown = ideas.filter((i) => !tag || (i.tags || []).includes(tag));
  const tags = [...new Set(ideas.flatMap((i) => i.tags || []))];
  const chips = h('div', { class: 'ip-chips' }, ['', ...tags].map((t) => h('button', { type: 'button', class: 'ip-chip' + (t === tag ? ' on' : ''), onclick: () => { tag = t; paint(); } }, t ? '#' + t : L('全部', 'All'))));
  const add = owner ? addForm() : null;
  if (view === 'stars') {
    const field = h('div', { class: 'ip-field' }, shown.map((i) => {
      const x = 6 + hash(i.id) * 88, y = 6 + hash(i.id + 'y') * 80, s = 10 + Math.min(18, i.text.length / 4);
      return h('button', { type: 'button', class: 'ip-star', style: { left: x + '%', top: y + '%', '--s': s + 'px', '--d': (hash(i.id + 'd') * 4).toFixed(2) + 's' }, title: i.text.slice(0, 30), onclick: () => openCard(i) }, h('span', {}, i.text.slice(0, 12) + (i.text.length > 12 ? '…' : '')));
    }));
    main.replaceChildren(h('p', { class: 'ip-lead' }, L(`这里有 ${ideas.length} 颗星星，每一颗都是我脑子里的一个想法。`, `${ideas.length} stars here — each one is a thought from my head.`)), chips, add, field);
  } else {
    main.replaceChildren(chips, add, h('div', { class: 'ip-list' }, shown.map((i) => h('button', { type: 'button', class: 'ip-item', onclick: () => openCard(i) },
      h('p', {}, i.text), h('small', {}, [content.fmtDate(i.date), ...(i.tags || []).map((t) => '#' + t)].join('  '))))));
  }
}

function addForm() {
  const text = h('textarea', { class: 'ip-input', rows: '2', placeholder: '（主人）又想到什么了？' });
  const tags = h('input', { class: 'ip-input', placeholder: '标签，用逗号分开' });
  return h('div', { class: 'ip-add' }, text, h('div', { class: 'ip-row' }, tags,
    h('button', { type: 'button', class: 'ip-btn ip-btn--main', onclick: async () => {
      const t = text.value.trim();
      if (!t) return toast('先写点什么');
      await content.saveIdea({ id: content.uid('idea'), date: new Date().toISOString().slice(0, 10), text: t, tags: tags.value.split(/[,，、\s]+/).filter(Boolean) });
      toast('一颗新星星 ✦');
      start();
    } }, '放进星空')));
}

viewBtn.addEventListener('click', () => { view = view === 'stars' ? 'list' : 'stars'; viewBtn.textContent = view === 'stars' ? L('列表', 'List') : L('星空', 'Stars'); paint(); });

async function start() {
  ideas = await content.loadIdeas();
  paint();
}
if (unlocked) start(); else locked();
