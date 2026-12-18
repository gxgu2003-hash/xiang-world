// kind = "card": the door. Shows the business card.
import { renderCard } from '../card-view.js';
import { h } from '../dom.js';
import { L } from '../i18n.js';

export function render(el, ctx) {
  const card = renderCard(ctx.site || {}, { showEnter: false });
  const more = h('div', { class: 'pn-card-more' },
    h('a', { class: 'cv-btn cv-btn--main', href: 'card.html', target: '_blank', rel: 'noopener' }, L('打开名片页（适合手机和二维码）', 'Open the card page')),
  );
  el.append(h('div', { class: 'pn-card' }, card, more));
}
