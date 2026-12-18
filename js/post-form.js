// The post form, shared by admin.html (发布台) and the in-room editing in owner mode.
// postForm({ post, onSaved, onCancel, isPublished }) → element. post = null makes a new one.
import { h, toast } from './dom.js';
import { savePost, deletePost, revertPost, uid, isCloud, uploadMedia } from './content.js';
import { POSTABLE, SCENES } from './objects.js';
import { renderArticle } from './article.js';
import { createEditor, shrinkImage } from './admin/editor.js';

const STYLES = [['wechat', '公众号风（居中、行距大）'], ['magazine', '杂志风（大标题、首字下沉）'], ['plain', '朴素']];
const today = () => new Date().toISOString().slice(0, 10);

export function newPost(defaults = {}) {
  return { id: uid('p'), object: 'computer', title: '', date: today(), style: 'wechat', tags: [], summary: '', body: '', ...defaults };
}

export function postForm({ post, defaults = {}, onSaved, onCancel, state = null, title }) {
  const isNew = !post;
  const p = post ? { ...post } : newPost(defaults);

  const f = {
    object: h('select', { class: 'pn-input' }, Object.entries(SCENES).map(([sid, s]) => h('optgroup', { label: s.name },
      POSTABLE.filter((o) => o.scene === sid).map((o) => h('option', { value: o.id, selected: o.id === p.object }, `${o.name}：${o.hint}`))))),
    title: h('input', { class: 'pn-input', value: p.title || '', placeholder: '标题' }),
    date: h('input', { class: 'pn-input', type: 'date', value: p.date || '' }),
    dateEnd: h('input', { class: 'pn-input', type: 'date', value: p.dateEnd || '' }),
    style: h('select', { class: 'pn-input' }, STYLES.map(([v, l]) => h('option', { value: v, selected: v === (p.style || 'plain') }, l))),
    tags: h('input', { class: 'pn-input', value: (p.tags || []).join('，'), placeholder: '用逗号分开，比如：木作，模型' }),
    cover: h('input', { class: 'pn-input', value: p.cover && !p.cover.startsWith('data:') ? p.cover : '', placeholder: '图片链接，或点右边选照片' }),
    summary: h('textarea', { class: 'pn-input', rows: '2', placeholder: '一两句话，显示在卡片上' }, p.summary || ''),
    draft: h('input', { type: 'checkbox', checked: !!p.draft }),
  };
  let coverData = p.cover && p.cover.startsWith('data:') ? p.cover : '';
  const coverImg = h('div', { class: 'ad-cover-prev' });
  const paintCover = () => {
    const src = coverData || f.cover.value.trim();
    coverImg.style.backgroundImage = src ? `url("${src.replace(/"/g, '')}")` : '';
    coverImg.classList.toggle('empty', !src);
  };
  f.cover.addEventListener('input', () => { coverData = ''; paintCover(); });
  const coverFile = h('input', { type: 'file', accept: 'image/*', hidden: true });
  coverFile.addEventListener('change', async () => {
    const file = coverFile.files[0];
    if (!file) return;
    const small = await shrinkImage(file, 1400);
    if (isCloud()) { // upload and keep the link
      try { f.cover.value = await uploadMedia(await (await fetch(small)).blob(), 'cover.jpg'); coverData = ''; } catch (e) { toast('封面没传上去：' + (e.message || e)); return; }
    } else { coverData = small; f.cover.value = ''; }
    paintCover();
  });
  paintCover();

  const ed = createEditor(p.body || '');
  // optional English version, written by me (English readers see it without the "auto-translated" label)
  const en = {
    title: h('input', { class: 'pn-input', value: p.title_en || '', placeholder: 'English title' }),
    summary: h('textarea', { class: 'pn-input', rows: '2', placeholder: 'One or two sentences in English' }, p.summary_en || ''),
  };
  const edEn = createEditor(p.body_en || '');
  const read = () => ({
    ...p,
    object: f.object.value,
    title: f.title.value.trim(),
    date: f.date.value,
    dateEnd: f.dateEnd.value || undefined,
    style: f.style.value,
    tags: f.tags.value.split(/[,，、\s]+/).map((t) => t.trim()).filter(Boolean),
    cover: coverData || f.cover.value.trim() || undefined,
    summary: f.summary.value.trim(),
    body: ed.getHTML(),
    title_en: en.title.value.trim() || undefined,
    summary_en: en.summary.value.trim() || undefined,
    body_en: edEn.getHTML() || undefined,
    draft: f.draft.checked || undefined,
  });

  const save = async () => {
    const np = read();
    if (!np.title) { toast('先写个标题'); f.title.focus(); return; }
    if (np.dateEnd && np.date && np.dateEnd < np.date) { toast('结束日期早于开始日期'); return; }
    delete np._local; delete np._deleted; delete np._savedAt;
    try { await savePost(np); } catch (e) { toast(isCloud() ? '没保存成功：' + (e.message || e) : '浏览器空间满了：图片太多，请先到发布台「发布」页写入文件'); return; }
    toast(np.draft ? '草稿已保存' : '已保存，网站上马上能看到');
    onSaved && onSaved(np);
  };
  const preview = () => {
    const np = read();
    const box = h('div', { class: 'ad-modal', onclick: (e) => { if (e.target === box) box.remove(); } },
      h('div', { class: 'ad-modal-card' },
        h('button', { type: 'button', class: 'ad-modal-x', onclick: () => box.remove() }, '×'),
        renderArticle(np, { openObject: () => box.remove() })));
    document.body.append(box);
  };

  const L = (label, el, note) => h('label', { class: 'ad-field' }, h('span', {}, label), el, note ? h('small', {}, note) : null);
  return h('div', { class: 'ad-form' },
    h('div', { class: 'ad-form-head' },
      h('h2', {}, title || (isNew ? '写一篇新的' : '编辑')),
      h('div', { class: 'pn-row' },
        onCancel ? h('button', { type: 'button', class: 'pn-link', onclick: onCancel }, '取消') : null,
        h('button', { type: 'button', class: 'pn-btn', onclick: preview }, '预览'),
        h('button', { type: 'button', class: 'pn-btn pn-btn--main', onclick: save }, '保存'))),
    L('放在哪个物件里', f.object),
    L('标题', f.title),
    h('div', { class: 'ad-grid3' }, L('日期', f.date), L('结束日期', f.dateEnd, '一段时间的经历才填，时间轴上会画成一条'), L('版式', f.style)),
    L('标签', f.tags),
    h('div', { class: 'ad-cover' }, L('封面', h('div', { class: 'ad-cover-row' }, f.cover, h('button', { type: 'button', class: 'pn-btn', onclick: () => coverFile.click() }, '选照片'), coverFile)), coverImg),
    L('摘要', f.summary),
    h('div', { class: 'ad-field' }, h('span', {}, '正文'), ed.el),
    h('details', { class: 'ad-en', open: p.title_en || p.body_en ? true : null },
      h('summary', {}, 'English 英文版（可选：不写的话，英文访客会看到标明“自动翻译”的版本）'),
      L('English title', en.title), L('English summary', en.summary),
      h('div', { class: 'ad-field' }, h('span', {}, 'English text'), edEn.el)),
    h('label', { class: 'ad-check' }, f.draft, '先存成草稿（网站上不显示）'),
    h('div', { class: 'ad-danger' },
      !isNew && (state === 'mod') ? h('button', { type: 'button', class: 'pn-link', onclick: () => { revertPost(p.id); toast('已恢复成发布的版本'); onSaved && onSaved(null); } }, '放弃这次修改') : null,
      !isNew && state === 'del' ? h('button', { type: 'button', class: 'pn-link', onclick: () => { revertPost(p.id); toast('已恢复'); onSaved && onSaved(null); } }, '撤销删除') : null,
      !isNew && state !== 'del' ? h('button', { type: 'button', class: 'pn-link ad-del', onclick: async () => { if (confirm(`删除「${p.title}」？`)) { await deletePost(p.id); toast('已删除'); onSaved && onSaved(null); } } }, '删除这篇') : null,
    ),
  );
}
