// kind = "ideas": the idea jar. One random idea on top, then all ideas, filterable by tag.
import { h } from '../dom.js';

export function render(el, ctx) {
  const ideas = ctx.ideas || [];
  if (!ideas.length) {
    el.innerHTML = '<div class="empty"><div class="empty-icon">✦</div><p>罐子还是空的。</p></div>';
    return;
  }

  /* ---- random draw ---- */
  const drawText = h('p', { class: 'pn-ideas-draw-text' });
  const drawMeta = h('div', { class: 'pn-ideas-draw-meta' });
  let last = -1;
  let want = ctx.ideaId ? ideas.findIndex((x) => x.id === ctx.ideaId) : -1; // opened from a thought bubble
  function draw() {
    let i = want >= 0 ? want : Math.floor(Math.random() * ideas.length);
    want = -1;
    if (ideas.length > 1 && i === last) i = (i + 1) % ideas.length;
    last = i;
    const it = ideas[i];
    drawText.textContent = it.text;
    drawMeta.textContent = [ctx.fmtDate(it.date), ...(it.tags || []).map((t) => '#' + t)].filter(Boolean).join('  ');
    drawCard.classList.remove('pop'); void drawCard.offsetWidth; drawCard.classList.add('pop');
  }
  const drawCard = h('div', { class: 'pn-ideas-draw' }, drawText, drawMeta);
  const again = h('button', { type: 'button', class: 'pn-btn', onclick: draw }, '再抽一条');

  /* ---- tag filter + list ---- */
  const tags = [...new Set(ideas.flatMap((i) => i.tags || []))];
  let active = '';
  const list = h('div', { class: 'pn-ideas-list' });
  const chips = h('div', { class: 'pn-chips' });
  function paint() {
    chips.replaceChildren(...['', ...tags].map((t) => h('button', {
      type: 'button', class: 'pn-chip' + (t === active ? ' on' : ''),
      onclick: () => { active = t; paint(); },
    }, t ? '#' + t : '全部')));
    const shown = ideas.filter((i) => !active || (i.tags || []).includes(active));
    list.replaceChildren(...shown.map((it, n) => h('div', { class: 'pn-ideas-note', style: { '--tilt': `${((n * 37) % 7) - 3}deg` } },
      h('p', {}, it.text),
      h('div', { class: 'pn-ideas-note-meta' }, [ctx.fmtDate(it.date), ...(it.tags || []).map((t) => '#' + t)].filter(Boolean).join('  ')),
    )));
  }

  el.append(
    h('div', { class: 'pn-ideas' },
      drawCard, h('div', { class: 'pn-row' }, again),
      h('div', { class: 'list-head' }, `全部 ${ideas.length} 条`),
      tags.length ? chips : null,
      list,
    ),
  );
  draw();
  paint();
}
