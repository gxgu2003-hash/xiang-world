// Admin tab: posts. Pick an object, write, save. Saved posts show on the site right away (in this browser).
import { h } from '../dom.js';
import { loadAllPostsForAdmin, fmtRange } from '../content.js';
import { OBJECTS, POSTABLE, SCENES } from '../objects.js';
import { postForm } from '../post-form.js';

function stateOf(id, base, local) {
  const l = local.find((p) => p.id === id);
  const b = base.find((p) => p.id === id);
  if (l && l._deleted) return ['del', '已删除（未发布）'];
  if (l && !b) return ['new', '新写的（未发布）'];
  if (l) return ['mod', '改过（未发布）'];
  return ['pub', '已发布'];
}

export async function render(root) {
  const { base, local } = await loadAllPostsForAdmin();
  const merged = new Map(base.map((p) => [p.id, p]));
  for (const p of local) merged.set(p.id, p._deleted ? { ...(merged.get(p.id) || { id: p.id, title: '(已删除)' }), _deleted: true } : p);
  const all = [...merged.values()].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  let filter = '';
  let q = '';
  const list = h('div', { class: 'ad-list' });
  const pane = h('div', { class: 'ad-pane' });

  const objSel = h('select', { class: 'pn-input ad-filter' },
    h('option', { value: '' }, '全部物件'),
    POSTABLE.map((o) => h('option', { value: o.id }, `${SCENES[o.scene]?.name || ''}  ${o.name}`)));
  objSel.addEventListener('change', () => { filter = objSel.value; paintList(); });
  const search = h('input', { class: 'pn-input ad-filter', type: 'search', placeholder: '搜索标题' });
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); paintList(); });

  function paintList(activeId) {
    const shown = all.filter((p) => (!filter || p.object === filter) && (!q || String(p.title || '').toLowerCase().includes(q)));
    list.replaceChildren(...shown.map((p) => {
      const o = OBJECTS[p.object] || { name: p.object || '?', color: '#999' };
      const [st, label] = stateOf(p.id, base, local);
      return h('button', { type: 'button', class: 'ad-item' + (p.id === activeId ? ' on' : '') + (p._deleted ? ' gone' : ''), style: { '--obj': o.color }, onclick: () => edit(p) },
        h('span', { class: 'ad-item-title' }, p.title || '(没有标题)'),
        h('span', { class: 'ad-item-meta' }, h('i', { class: 'ad-dot' }), `${o.name}  ${fmtRange(p)}`),
        h('span', { class: `ad-badge ad-badge--${st}` }, p.draft && st !== 'del' ? '草稿' : label),
      );
    }));
    if (!shown.length) list.append(h('p', { class: 'muted' }, '没有找到。'));
  }

  function edit(post) {
    const [st] = post ? stateOf(post.id, base, local) : ['new'];
    paintList(post && post.id);
    pane.replaceChildren(postForm({ post, defaults: { object: filter || 'computer' }, state: st, onSaved: () => render(root) }));
    pane.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  root.replaceChildren(h('div', { class: 'ad-split' },
    h('aside', { class: 'ad-side' },
      h('button', { type: 'button', class: 'pn-btn pn-btn--main ad-new', onclick: () => edit(null) }, '＋ 写一篇'),
      objSel, search, list),
    pane,
  ));
  paintList();
  const [, a1, a2] = location.hash.slice(1).split('/');
  if (a1 === 'new') { filter = a2 || ''; return edit(null); }
  if (a1) { const p = all.find((x) => x.id === a1); if (p) return edit(p); }
  pane.append(h('div', { class: 'ad-hello' }, h('p', {}, '左边点一篇来编辑，或者写一篇新的。'), h('p', { class: 'muted' }, `一共 ${all.filter((p) => !p._deleted).length} 篇。`)));
}
