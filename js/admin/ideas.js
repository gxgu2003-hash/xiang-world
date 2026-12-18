// Admin tab: ideas. As light as possible: type, add tags, press Enter.
import { h, toast } from '../dom.js';
import { loadIdeas, saveIdea, deleteIdea, uid, fmtDate } from '../content.js';

const today = () => new Date().toISOString().slice(0, 10);
const splitTags = (s) => s.split(/[,，、\s]+/).map((t) => t.replace(/^#/, '').trim()).filter(Boolean);

export async function render(root) {
  const ideas = await loadIdeas();
  const text = h('textarea', { class: 'pn-input', rows: '3', placeholder: '冒出一个想法？写下来……（Ctrl + Enter 保存）' });
  const tags = h('input', { class: 'pn-input', placeholder: '标签，可以不写' });
  const add = async () => {
    const t = text.value.trim();
    if (!t) return;
    await saveIdea({ id: uid('idea'), date: today(), text: t, tags: splitTags(tags.value) });
    toast('放进想法罐了');
    render(root);
  };
  text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add(); });

  const row = (it) => {
    const t = h('textarea', { class: 'pn-input', rows: '2' }, it.text);
    const g = h('input', { class: 'pn-input', value: (it.tags || []).join('，') });
    return h('div', { class: 'ad-idea' },
      h('div', { class: 'ad-idea-date' }, fmtDate(it.date), it._local ? h('em', {}, '未发布') : null),
      t, g,
      h('div', { class: 'pn-row' },
        h('button', { type: 'button', class: 'pn-btn', onclick: async () => { await saveIdea({ ...it, text: t.value.trim(), tags: splitTags(g.value) }); toast('已保存'); } }, '保存修改'),
        h('button', { type: 'button', class: 'pn-link ad-del', onclick: async () => { if (confirm('删掉这条想法？')) { await deleteIdea(it.id); render(root); } } }, '删除')));
  };

  root.replaceChildren(h('div', { class: 'ad-narrow' },
    h('div', { class: 'pg-card ad-idea-new' }, text, tags, h('div', { class: 'pn-row' }, h('button', { type: 'button', class: 'pn-btn pn-btn--main', onclick: add }, '放进想法罐'))),
    h('div', { class: 'list-head' }, `罐子里有 ${ideas.length} 条`),
    h('div', { class: 'ad-ideas' }, ideas.map(row)),
  ));
  setTimeout(() => text.focus(), 30);
}
