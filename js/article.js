// Shared rendering for posts: the list card and the full article. Handles Chinese / English (see i18n.js).
import { objName } from './objects.js';
import { OBJECTS } from './objects.js';
import { fmtRange } from './content.js';
import { t, isEn, field, autoText, autoElement, googleTranslateUrl } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Post bodies come from my own publishing page. Strip scripts and inline handlers anyway.
function cleanHTML(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html || '';
  tpl.content.querySelectorAll('script, style, link, meta').forEach((n) => n.remove());
  tpl.content.querySelectorAll('*').forEach((n) => {
    for (const a of [...n.attributes]) {
      if (/^on/i.test(a.name)) n.removeAttribute(a.name);
      if (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value)) n.removeAttribute(a.name);
    }
    if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener'); }
    if (n.tagName === 'IMG') n.setAttribute('loading', 'lazy');
  });
  return tpl.innerHTML;
}

// For English readers: swap a Chinese string for a labelled machine translation, if the browser can.
function autoInto(el, text) {
  autoText(text).then((out) => { if (out && out !== text) { el.textContent = out; el.classList.add('is-auto'); el.title = 'Auto-translated from Chinese'; } });
}

export function postCard(post, ctx = {}) {
  const o = OBJECTS[post.object] || { color: '#999' };
  const title = field(post, 'title'), sum = field(post, 'summary');
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'post-card';
  el.style.setProperty('--obj', o.color);
  el.innerHTML = `
    ${post.cover ? `<div class="post-card-cover" style="background-image:url('${esc(post.cover)}')"></div>` : `<div class="post-card-cover post-card-cover--blank"><span>${esc((post.title || '·').slice(0, 1))}</span></div>`}
    <div class="post-card-body">
      <div class="post-card-meta"><span class="dot"></span>${esc(objName(post.object))} · ${esc(fmtRange(post))}${post._local ? ' · <em>本机预览</em>' : ''}</div>
      <div class="post-card-title">${esc(title.text)}</div>
      ${sum.text ? `<div class="post-card-sum">${esc(sum.text)}</div>` : ''}
    </div>`;
  if (isEn && !title.mine) autoInto(el.querySelector('.post-card-title'), title.text);
  if (isEn && sum.text && !sum.mine) autoInto(el.querySelector('.post-card-sum'), sum.text);
  el.addEventListener('click', () => ctx.openPost && ctx.openPost(post.id));
  return el;
}

export function renderArticle(post, ctx = {}) {
  const o = OBJECTS[post.object] || { color: '#999' };
  const title = field(post, 'title'), body = field(post, 'body');
  const el = document.createElement('article');
  el.className = `article style-${post.style || 'plain'}`;
  el.style.setProperty('--obj', o.color);
  el.innerHTML = `
    <header class="article-head">
      <button type="button" class="article-back">${esc(t('article.back', objName(post.object)))}</button>
      <div class="article-meta"><span class="dot"></span>${esc(objName(post.object))} · ${esc(fmtRange(post))}</div>
      <h1 class="article-title">${esc(title.text)}</h1>
      ${(post.tags || []).length ? `<div class="article-tags">${post.tags.map((x) => `<span>#${esc(x)}</span>`).join('')}</div>` : ''}
    </header>
    ${post.cover ? `<img class="article-cover" src="${esc(post.cover)}" alt="">` : ''}
    <div class="article-body">${cleanHTML(body.text)}</div>`;
  el.querySelector('.article-back').addEventListener('click', () => ctx.openObject && ctx.openObject(post.object));

  // English reader + no English version written by me → translate in the browser, clearly labelled
  if (isEn && !body.mine) {
    const bodyEl = el.querySelector('.article-body');
    const original = bodyEl.innerHTML, originalTitle = title.text;
    const note = document.createElement('div');
    note.className = 'article-lang';
    note.textContent = 'Translating from Chinese…';
    el.querySelector('.article-head').after(note);
    (async () => {
      const ok = await autoElement(bodyEl);
      if (ok) {
        await autoElement(el.querySelector('.article-title'));
        note.innerHTML = 'Auto-translated from Chinese by your browser. <button type="button">Show original</button>';
        note.querySelector('button').onclick = () => { bodyEl.innerHTML = original; el.querySelector('.article-title').textContent = originalTitle; note.textContent = 'Original (Chinese).'; };
      } else {
        note.innerHTML = `Written in Chinese. <a target="_blank" rel="noopener" href="${googleTranslateUrl(originalTitle + '\n\n' + bodyEl.innerText)}">Read it with Google Translate ↗</a>`;
      }
    })();
  }

  if (ctx.editPost && ctx.isOwner && ctx.isOwner()) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'owner-edit'; b.textContent = '✎ 编辑这篇';
    b.addEventListener('click', () => ctx.editPost(post.id));
    el.querySelector('.article-head').prepend(b);
  }
  return el;
}

// Owner mode: the "write one here" button on top of any list of posts.
export function ownerNewButton(ctx) {
  if (!(ctx.isOwner && ctx.isOwner() && ctx.newPost)) return null;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'owner-new';
  b.innerHTML = `<span>＋</span> 在「${esc(ctx.object.name)}」里写一篇`;
  b.addEventListener('click', () => ctx.newPost({ object: ctx.objectId }));
  return b;
}
