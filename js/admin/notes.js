// Admin tab: visitor notes. Unfound notes stay secret (only a count) so finding them in the room is still fun.
import { h, toast } from '../dom.js';
import { loadNotes, noteCounts, isOwner, setOwner, setNotePublished, markNoteRead, deleteNote, isCloud } from '../content.js';

const when = (iso) => (iso ? iso.slice(0, 16).replace('T', ' ') : '');

export async function render(root) {
  const owner = isOwner();
  const toggle = h('label', { class: 'ad-owner' },
    h('input', { type: 'checkbox', checked: owner, onchange: (e) => { setOwner(e.target.checked); toast(e.target.checked ? '这台设备进入主人模式' : '已退出主人模式'); render(root); } }),
    h('span', {}, h('b', {}, '这台设备是主人'), h('small', {}, '打开后，在房间里能看到所有便签，点到就算找到。今晚还没有登录功能，这个开关只在这台电脑的这个浏览器里有效。')),
  );

  if (isCloud()) toggle.hidden = true; // cloud: being logged in is what makes you the owner
  if (!owner) {
    root.replaceChildren(h('div', { class: 'ad-narrow' }, toggle, h('p', { class: 'muted' }, '打开主人模式后才能管理便签。')));
    return;
  }

  const notes = await loadNotes();
  const c = noteCounts();
  const found = notes.filter((n) => n.found);

  const stat = (n, label, cls) => h('div', { class: `ad-stat ${cls || ''}` }, h('b', {}, String(n)), h('span', {}, label));
  const card = (n) => {
    const pub = h('button', { type: 'button', class: 'pn-btn' + (n.published ? '' : ' pn-btn--main') }, n.published ? '改为不公开' : '公开');
    pub.addEventListener('click', async () => { await setNotePublished(n.id, !n.published); toast(n.published ? '已设为不公开' : '已公开'); render(root); });
    return h('div', { class: 'ad-note' + (n.read ? '' : ' unread'), style: { '--note': n.color } },
      h('p', {}, n.text),
      h('div', { class: 'ad-note-meta' }, `${n.author || '一位访客'}  ${when(n.createdAt)}`, n.read ? null : h('em', {}, '未读')),
      h('div', { class: 'pn-row' },
        pub,
        n.read ? null : h('button', { type: 'button', class: 'pn-link', onclick: async () => { await markNoteRead(n.id); render(root); } }, '标为已读'),
        h('span', { class: 'ad-note-state' }, n.published ? '所有人可见' : '只有你可见'),
        h('button', { type: 'button', class: 'pn-link ad-del', onclick: async () => { if (confirm('删除这张便签？')) { await deleteNote(n.id); render(root); } } }, '删除')));
  };

  root.replaceChildren(h('div', { class: 'ad-narrow' },
    toggle,
    h('div', { class: 'ad-stats' },
      stat(c.unfound, '张还没找到', c.unfound ? 'hot' : ''),
      stat(c.unread, '张找到了没读', c.unread ? 'hot' : ''),
      stat(c.published, '张已公开'),
    ),
    c.unfound ? h('a', { class: 'pn-btn pn-btn--main ad-hunt', href: 'index.html' }, `去房间里找那 ${c.unfound} 张 →`) : null,
    h('div', { class: 'list-head' }, found.length ? '找到的便签' : '还没有找到任何便签'),
    h('div', { class: 'ad-notes' }, found.map(card)),
  ));
}
