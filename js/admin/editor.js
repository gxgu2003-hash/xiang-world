// A small rich-text editor (no libraries): headings, bold, colors, quotes, lists, links, images, video links.
// Images picked from the computer are shrunk and kept inside the post until publishing,
// when publish.js moves them into content/media/ as real files.
import { h, toast } from '../dom.js';
import { isCloud, uploadMedia } from '../content.js';

const COLORS = ['#2A2828', '#F19E4A', '#C8553D', '#5F9C4A', '#3D7EA6', '#8A6BBF', '#7A746C'];

export async function shrinkImage(file, max = 1600, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// YouTube / Bilibili page link → embeddable player URL.
export function videoEmbed(link) {
  try {
    const u = new URL(link);
    if (/(^|\.)youtube\.com$/.test(u.hostname) && u.searchParams.get('v')) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get('v')}`;
    if (u.hostname === 'youtu.be') return `https://www.youtube-nocookie.com/embed${u.pathname}`;
    const bv = u.pathname.match(/\/video\/(BV[0-9A-Za-z]+)/);
    if (/bilibili\.com$/.test(u.hostname) && bv) return `https://player.bilibili.com/player.html?bvid=${bv[1]}&autoplay=0`;
  } catch {}
  return '';
}

export function createEditor(initialHTML = '') {
  const area = h('div', { class: 'ad-ed-area', contenteditable: 'true', spellcheck: 'false' });
  area.innerHTML = initialHTML;
  const fileIn = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  const mediaIn = h('input', { type: 'file', accept: 'audio/*,video/*', hidden: true });
  // An image from this device → shrunk, then uploaded (cloud) or kept inline (local). Returns its src.
  const imageSrc = async (file) => {
    const data = await shrinkImage(file);
    if (!isCloud()) return data;
    return uploadMedia(await (await fetch(data)).blob(), 'photo.jpg');
  };

  const keep = () => { area.focus(); };
  const cmd = (name, value = null) => { keep(); document.execCommand(name, false, value); };
  const block = (tag) => cmd('formatBlock', tag);
  const btn = (label, title, fn) => h('button', { type: 'button', class: 'ad-ed-btn', title, onmousedown: (e) => e.preventDefault(), onclick: fn }, label);

  fileIn.addEventListener('change', async () => {
    for (const f of fileIn.files) {
      try {
        toast('图片处理中……');
        const src = await imageSrc(f);
        cmd('insertHTML', `<img src="${src}" alt="">`);
      } catch (e) { toast('这张图片没加上：' + (e.message || e)); }
    }
    fileIn.value = '';
  });
  mediaIn.addEventListener('change', async () => {
    const f = mediaIn.files[0];
    mediaIn.value = '';
    if (!f) return;
    if (!isCloud()) { toast('本地模式不能存音频和视频文件；接上 Supabase 之后就可以直接传'); return; }
    if (f.size > 50 * 1024 * 1024) { toast('文件超过 50MB，先压缩一下，或者传到 YouTube / B 站再贴链接'); return; }
    try {
      toast('上传中……大文件要等一会儿');
      const url = await uploadMedia(f);
      const tag = f.type.startsWith('video/') ? `<video controls playsinline src="${url}"></video>` : `<audio controls src="${url}"></audio>`;
      cmd('insertHTML', tag + '<p><br></p>');
      toast('传好了');
    } catch (e) { toast('没传上去：' + (e.message || e)); }
  });

  const toolbar = h('div', { class: 'ad-ed-bar' },
    btn('正文', '普通段落', () => block('P')),
    btn('大标题', '标题', () => block('H2')),
    btn('小标题', '小标题', () => block('H3')),
    h('span', { class: 'ad-ed-sep' }),
    btn(h('b', {}, 'B'), '加粗', () => cmd('bold')),
    btn(h('i', {}, 'I'), '斜体', () => cmd('italic')),
    btn(h('u', {}, 'U'), '下划线', () => cmd('underline')),
    ...COLORS.map((c) => h('button', { type: 'button', class: 'ad-ed-color', title: '文字颜色', style: { background: c }, onmousedown: (e) => e.preventDefault(), onclick: () => cmd('foreColor', c) })),
    h('span', { class: 'ad-ed-sep' }),
    btn('引用', '引用', () => block('BLOCKQUOTE')),
    btn('• 列表', '列表', () => cmd('insertUnorderedList')),
    btn('1. 列表', '编号列表', () => cmd('insertOrderedList')),
    btn('分割线', '分割线', () => cmd('insertHorizontalRule')),
    h('span', { class: 'ad-ed-sep' }),
    btn('链接', '把选中的字变成链接', () => {
      const url = prompt('链接地址（https://……）');
      if (url && /^https?:\/\//i.test(url)) cmd('createLink', url);
    }),
    btn('图片', '从电脑或手机相册选图片', () => fileIn.click()),
    btn('音频/视频', '上传录音或视频文件', () => mediaIn.click()),
    btn('图片链接', '插入网上的图片', () => {
      const url = prompt('图片地址（https://…… 或 content/media/文件名）');
      if (url && /^(https?:\/\/|content\/)/i.test(url)) cmd('insertHTML', `<img src="${url.replace(/"/g, '')}" alt="">`);
    }),
    btn('视频', 'YouTube 或 B 站链接', () => {
      const url = prompt('YouTube 或 B 站的视频链接');
      const src = url && videoEmbed(url);
      if (src) cmd('insertHTML', `<iframe src="${src}" allowfullscreen loading="lazy"></iframe><p><br></p>`);
      else if (url) toast('只认得 YouTube 和 B 站的链接');
    }),
    btn('音频', '音频文件地址', () => {
      const url = prompt('音频地址（https://…… 或 content/media/文件名.mp3）');
      if (url && /^(https?:\/\/|content\/)/i.test(url)) cmd('insertHTML', `<audio controls src="${url.replace(/"/g, '')}"></audio><p><br></p>`);
    }),
    btn('清除格式', '清除选中文字的格式', () => cmd('removeFormat')),
    fileIn, mediaIn,
  );

  // Paste as plain text so formatting from other sites does not leak in.
  area.addEventListener('paste', (e) => {
    const img = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    e.preventDefault();
    if (img) { imageSrc(img).then((src) => cmd('insertHTML', `<img src="${src}" alt="">`)).catch(() => toast('这张图片没加上')); return; }
    cmd('insertText', e.clipboardData.getData('text/plain'));
  });

  return {
    el: h('div', { class: 'ad-ed' }, toolbar, area),
    getHTML: () => area.innerHTML.replace(/<p><br><\/p>$/,'').trim(),
    setHTML: (html) => { area.innerHTML = html || ''; },
  };
}
