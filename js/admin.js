// admin.html entry: a tab per file in js/admin/. To add a tab: write js/admin/<name>.js with
// `export async function render(root)`, then add it to TABS and to the nav in admin.html.
import { noteCounts, isOwner, localChangeCount, onContentChange, ready, isCloud, canBeOwner, signOut } from './content.js';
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
    root.replaceChildren(h('div', { class: 'ad-narrow pg-card' },
      h('h2', {}, '发布台需要先登录'),
      h('p', { class: 'muted' }, '只有主人能用这一页。登录一次之后，这台手机（或这个主屏幕图标）会一直记住你。'),
      h('button', { type: 'button', class: 'pn-btn pn-btn--main', onclick: async () => (await import('./login.js')).showLogin() }, '登录')));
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
ready.then(() => {
  if (!isCloud() || !canBeOwner()) return;
  const pw = h('a', { href: '#', onclick: async (e) => { e.preventDefault(); (await import('./login.js')).showSetPassword(); } }, '设置密码');
  const out = h('a', { href: '#', onclick: async (e) => { e.preventDefault(); await signOut(); location.reload(); } }, '退出登录');
  document.getElementById('tabs').append(pw, out);
});
