// kind = "collection": a display board. Each item is a post (cover photo + name); click to read its story.
// Group items with tags, for example 奖牌 / 周边 / 旅行.
import { h, safeUrl } from '../dom.js';
import { ownerNewButton } from '../article.js';
import { L } from '../i18n.js';

export function render(el, ctx) {
  const items = (ctx.posts || []).filter((p) => p.object === ctx.objectId);
  const add = ownerNewButton(ctx);
  if (add) el.append(add);
  if (!items.length) {
    el.insertAdjacentHTML("beforeend", `<div class="empty"><div class="empty-icon">✦</div><p>${L('展示板还空着。', 'The board is empty for now.')}</p></div>`);
    return;
  }

  const tags = [...new Set(items.flatMap((p) => p.tags || []))];
  let active = '';
  const chips = h('div', { class: 'pn-chips' });
  const board = h('div', { class: 'pn-col-board' });

  function paint() {
    chips.replaceChildren(...['', ...tags].map((t) => h('button', {
      type: 'button', class: 'pn-chip' + (t === active ? ' on' : ''), onclick: () => { active = t; paint(); },
    }, t || L('全部', 'All'))));
    const shown = items.filter((p) => !active || (p.tags || []).includes(active));
    board.replaceChildren(...shown.map((p, n) => {
      const cover = safeUrl(p.cover, { mail: false });
      return h('button', { type: 'button', class: 'pn-col-item', style: { '--tilt': `${((n * 53) % 5) - 2}deg` }, onclick: () => ctx.openPost(p.id) },
        h('span', { class: 'pn-col-pin' }),
        cover
          ? h('span', { class: 'pn-col-photo', style: { backgroundImage: `url("${cover}")` } })
          : h('span', { class: 'pn-col-photo pn-col-photo--blank' }, (p.title || '·').slice(0, 1)),
        h('span', { class: 'pn-col-plaque' }, p.title),
        p.date ? h('span', { class: 'pn-col-date' }, ctx.fmtDate(p.date)) : null,
      );
    }));
  }

  el.append(h('div', { class: 'pn-col' }, tags.length ? chips : null, board));
  paint();
}
