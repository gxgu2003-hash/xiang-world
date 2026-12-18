// The business card. Used by the door panel (panels/card.js) and the QR landing page (card.html).
import { h, safeUrl } from './dom.js';
import { pixelFrames } from './pixel.js';
import { L, field } from './i18n.js';

function avatar(site) {
  const url = safeUrl(site.avatar, { mail: false });
  if (url) return h('img', { class: 'cv-avatar', src: url, alt: site.name || '' });
  const c = pixelFrames(6).idle;
  c.className = 'cv-avatar cv-avatar--pixel';
  c.setAttribute('aria-hidden', 'true');
  return c;
}

export function renderCard(site, { enterHref = 'index.html', showEnter = true } = {}) {
  const links = (site.links || [])
    .map((l) => ({ ...l, url: safeUrl(l.url) }))
    .filter((l) => l.url)
    .map((l) => h('a', { class: 'cv-link', href: l.url, target: l.url.startsWith('mailto:') ? null : '_blank', rel: 'noopener' }, l.label || l.url));

  return h('section', { class: 'cv' },
    avatar(site),
    h('h1', { class: 'cv-name' }, site.name || ''),
    site.nameEn ? h('div', { class: 'cv-name-en' }, site.nameEn) : null,
    site.title ? h('div', { class: 'cv-title' }, field(site, 'title').text) : null,
    site.bio ? h('p', { class: 'cv-bio' }, field(site, 'bio').text) : null,
    links.length ? h('nav', { class: 'cv-links' }, links) : null,
    showEnter ? h('div', { class: 'cv-actions' },
      h('a', { class: 'cv-btn cv-btn--main', href: enterHref }, L('进入我的房间 →', 'Step into my room →')),
    ) : null,
  );
}
