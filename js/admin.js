// admin.html entry: a tab per file in js/admin/. To add a tab: write js/admin/<name>.js with
// `export async function render(root)`, then add it to TABS and to the nav in admin.html.
import { noteCounts, isOwner, localChangeCount, onContentChange, ready, isCloud, canBeOwner, signOut, cameFromEmailLink } from './content.js';
import { h } from './dom.js';

const TABS = {
  posts: () => import('./admin/posts.js'),
  ideas: () => import('./admin/ideas.js'),
  notes: () => import('./admin/notes.js'),
  site: () => import('./admin/site.js'),
  publish: () => import('./admin/publish.js'),
};

const root = document.getElementById('admin');

function badges() {
  const nb = document.getElementById('notes-badge');
  const c = noteCounts();
  const hot = isOwner() ? c.unfound + c.unread : 0;
  nb.hidden = !hot; nb.textContent = hot;
  nb.title = `没找到 ${c.unfound}，没读 ${c.unread}`;
  const pb = document.getElementById('publish-badge');
  const n = localChangeCount();
  pb.hidden = !n; pb.textContent = n;
}

async function route() {
  await ready;
  // cloud: only I can use this page (the database enforces it too)
  if (isCloud() && !canBeOwner()) {
    document.getElementById('tabs').hidden = true; // nothing to browse for visitors
    root.replaceChildren(h('div', { class: 'ad-narrow pg-card' },
      h('h2', {}, '这一页不对外开放'),
      h('p', { class: 'muted' }, '这里是网站主人写东西的地方。想看作品，请回到小屋。'),
      h('div', { class: 'pn-row' },
        h('a', { class: 'pn-btn pn-btn--main', href: 'index.html' }, '回到小屋'),
        h('button', { type: 'button', class: 'pn-link', onclick: async () => (await import('./login.js')).showLogin() }, '主人登录'))));
    return;
  }
  const tab = (location.hash.slice(1) || 'posts').split('/')[0];
  const load = TABS[tab] || TABS.posts;
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + (TABS[tab] ? tab : 'posts')));
  root.innerHTML = '<p class="muted">……</p>';
  const mod = await load();
  await mod.render(root);
  badges();
}

addEventListener('hashchange', route);
onContentChange(badges);
route();

// cloud: a small "log out" link in the top bar
ready.then(async () => {
  if (!isCloud() || !canBeOwner()) return;
  // Just came in through the email link: set a password now, so next time no email is needed.
  if (cameFromEmailLink()) (await import('./login.js')).showSetPassword();
  const pw = h('a', { href: '#', onclick: async (e) => { e.preventDefault(); (await import('./login.js')).showSetPassword(); } }, '设置密码');
  const out = h('a', { href: '#', onclick: async (e) => { e.preventDefault(); await signOut(); location.reload(); } }, '退出登录');
  document.getElementById('tabs').append(pw, out);
});
