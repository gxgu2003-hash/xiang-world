// kind = "music": the record player. Pick a record from the shelf to put it on.
// Records come from "playlist" in content/site.json. Posts filed under "music" show below.
import { h, safeUrl } from '../dom.js';
import { ownerNewButton } from '../article.js';
import { L } from '../i18n.js';

const SLEEVES = ['#e07a5f', '#3d405b', '#81b29a', '#f2cc8f', '#8d6a9f', '#5b8bd6'];

// Turn a music link into an embeddable player URL when the service allows it.
function embedFor(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'open.spotify.com') {
      const m = u.pathname.match(/^\/(?:intl-[a-z]+\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
      if (m) return { src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, h: m[1] === 'track' ? 152 : 352 };
    }
    if (u.hostname === 'music.apple.com') return { src: `https://embed.music.apple.com${u.pathname}${u.search}`, h: 175 };
    if (u.hostname === 'music.163.com') {
      const id = (u.hash.match(/id=(\d+)/) || u.search.match(/id=(\d+)/) || [])[1];
      const type = /song/.test(u.hash + u.pathname) ? 2 : 0;
      if (id) return { src: `https://music.163.com/outchain/player?type=${type}&id=${id}&auto=0&height=${type === 2 ? 66 : 430}`, h: type === 2 ? 86 : 450 };
    }
    if (/(^|\.)youtube\.com$/.test(u.hostname) && u.searchParams.get('v')) return { src: `https://www.youtube-nocookie.com/embed/${u.searchParams.get('v')}`, h: 220 };
  } catch {}
  return null;
}

export function render(el, ctx) {
  const records = ((ctx.site && ctx.site.playlist) || []).map((r) => ({ ...r, url: safeUrl(r.url, { mail: false }) })).filter((r) => r.url);
  const deck = h('div', { class: 'pn-music-deck' },
    h('div', { class: 'pn-music-disc' }, h('div', { class: 'pn-music-label' })),
    h('div', { class: 'pn-music-arm' }),
  );
  const now = h('div', { class: 'pn-music-now' }, records.length ? L('从下面挑一张唱片放上去。', 'Pick a record below and put it on.') : L('唱片架还空着。', 'The record shelf is empty.'));
  const player = h('div', { class: 'pn-music-player' });

  function play(r, i) {
    deck.classList.add('playing');
    deck.style.setProperty('--sleeve', SLEEVES[i % SLEEVES.length]);
    now.textContent = L('正在放：', 'Now playing: ') + (r.label || L('一张唱片', 'a record'));
    const e = embedFor(r.url);
    player.replaceChildren(e
      ? h('iframe', { src: e.src, height: String(e.h), allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture', loading: 'lazy', title: r.label || '播放器' })
      : h('a', { class: 'pn-btn', href: r.url, target: '_blank', rel: 'noopener' }, L('去原网站听 ↗', 'Listen on the original site ↗')));
    shelf.querySelectorAll('.pn-music-sleeve').forEach((b, n) => b.classList.toggle('on', n === i));
  }

  const shelf = h('div', { class: 'pn-music-shelf' }, records.map((r, i) => h('button', {
    type: 'button', class: 'pn-music-sleeve', style: { '--sleeve': SLEEVES[i % SLEEVES.length] }, onclick: () => play(r, i),
  }, h('span', {}, r.label || '唱片'))));

  const posts = (ctx.posts || []).filter((p) => p.object === ctx.objectId);
  el.append(h('div', { class: 'pn-music' },
    ownerNewButton(ctx),
    deck, now, player,
    records.length ? h('div', { class: 'list-head' }, L('唱片架', 'Record shelf')) : null,
    shelf,
    posts.length ? h('div', { class: 'list-head' }, L(`关于音乐的 ${posts.length} 篇`, `${posts.length} posts about music`)) : null,
    posts.length ? h('div', { class: 'post-grid' }, posts.map((p) => ctx.postCard(p, ctx))) : null,
  ));

  return () => player.replaceChildren(); // stop playback when the panel closes
}
