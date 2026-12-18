// kind = "posts": every post filed under this object, newest first.
// In owner mode there is a "write one here" button on top.
import { ownerNewButton } from '../article.js';
import { t } from '../i18n.js';
import { objHint } from '../objects.js';

export function render(el, ctx) {
  const list = ctx.posts.filter((p) => p.object === ctx.objectId);
  const add = ownerNewButton(ctx);
  if (add) el.append(add);
  if (!list.length) {
    el.insertAdjacentHTML('beforeend', `<div class="empty"><div class="empty-icon">✦</div><p>${t('panel.empty')}</p><p class="muted">${t('panel.soon', objHint(ctx.objectId))}</p></div>`);
    return;
  }
  const head = document.createElement('div');
  head.className = 'list-head';
  head.textContent = t('panel.count', list.length);
  const grid = document.createElement('div');
  grid.className = 'post-grid';
  list.forEach((p) => grid.appendChild(ctx.postCard(p, ctx)));
  el.append(head, grid);
}
