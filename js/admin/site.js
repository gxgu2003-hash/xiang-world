// Admin tab: site info (name, bio, links, playlist, cats, booking link).
import { h, toast } from '../dom.js';
import { loadSite, saveSite, hasLocalSite } from '../content.js';

// rows editor: [{a, b}] with two inputs per row
function rows(items, keys, labels) {
  const box = h('div', { class: 'ad-rows' });
  const add = (it = {}) => {
    const ins = keys.map((k, i) => h('input', { class: 'pn-input', value: it[k] || '', placeholder: labels[i] }));
    const row = h('div', { class: 'ad-row' }, ...ins, h('button', { type: 'button', class: 'pn-link ad-del', onclick: () => row.remove() }, '删除'));
    row._read = () => Object.fromEntries(keys.map((k, i) => [k, ins[i].value.trim()]));
    box.append(row);
  };
  (items || []).forEach(add);
  return {
    el: h('div', {}, box, h('button', { type: 'button', class: 'pn-link', onclick: () => add() }, '＋ 加一行')),
    read: () => [...box.children].map((r) => r._read()).filter((o) => Object.values(o).some(Boolean)),
  };
}

export async function render(root) {
  const s = await loadSite();
  const inp = (k, ph) => h('input', { class: 'pn-input', value: s[k] || '', placeholder: ph || '' });
  const f = {
    name: inp('name'), nameEn: inp('nameEn'), title: inp('title'),
    bio: h('textarea', { class: 'pn-input', rows: '3' }, s.bio || ''),
    avatar: inp('avatar', '头像图片链接；不填就用像素小人'),
    timezone: inp('timezone', 'America/Los_Angeles'),
    calLink: inp('calLink', '比如 https://cal.com/你的名字；不填就显示"发邮件"'),
  };
  const links = rows(s.links, ['label', 'url'], ['名字，比如 Instagram', 'https://…… 或 mailto:……']);
  const playlist = rows(s.playlist, ['label', 'url'], ['唱片名字', 'Spotify / Apple Music / 网易云 / YouTube 链接']);
  const cats = rows(s.cats, ['name', 'desc'], ['猫的名字', '一句话介绍']);

  const save = async () => {
    const next = {
      ...s,
      name: f.name.value.trim(), nameEn: f.nameEn.value.trim(), title: f.title.value.trim(), bio: f.bio.value.trim(),
      avatar: f.avatar.value.trim() || undefined, timezone: f.timezone.value.trim() || 'America/Los_Angeles',
      calLink: f.calLink.value.trim(),
      links: links.read(), playlist: playlist.read(),
      cats: cats.read().map((c, i) => ({ id: (s.cats && s.cats[i] && s.cats[i].id) || `cat${i + 1}`, ...c })),
    };
    try {
      Intl.DateTimeFormat('en-US', { timeZone: next.timezone });
    } catch { toast('时区写错了，比如 America/Los_Angeles'); return; }
    try { await saveSite(next); toast('已保存'); } catch (e) { toast('没保存成功：' + (e.message || e)); }
  };

  const L = (label, el, note) => h('label', { class: 'ad-field' }, h('span', {}, label), el, note ? h('small', {}, note) : null);
  root.replaceChildren(h('div', { class: 'ad-narrow' },
    hasLocalSite() ? h('p', { class: 'ad-flag' }, '这里有还没发布的修改。') : null,
    h('div', { class: 'pg-card' },
      h('div', { class: 'ad-grid3' }, L('名字', f.name), L('英文名', f.nameEn), L('一句话身份', f.title)),
      L('自我介绍', f.bio), L('头像', f.avatar), L('时区', f.timezone, '小人的作息按这个时区算'),
      L('预约链接', f.calLink)),
    h('h3', { class: 'ad-h3' }, '社交链接（名片上显示）'), links.el,
    h('h3', { class: 'ad-h3' }, '唱片架'), playlist.el,
    h('h3', { class: 'ad-h3' }, '两只猫'), cats.el,
    h('div', { class: 'pn-row' }, h('button', { type: 'button', class: 'pn-btn pn-btn--main', onclick: save }, '保存')),
  ));
}
