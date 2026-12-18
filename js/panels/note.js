// kind = "note": visitor sticky notes.
//   ctx.noteId set   → read one note (opened by clicking a note in the room). The owner finding it marks it found + read.
//   ctx.noteId empty → write a note, then ctx.startPlacing(draft) lets the visitor stick it anywhere in the room.
import { h, toast } from '../dom.js';
import {
  getNote, loadNotes, submitNote, isOwner, noteCounts,
  markNoteRead, setNotePublished, NOTE_COLORS, NOTE_MAX,
} from '../content.js';
import { L } from '../i18n.js';

const when = (iso) => (iso ? iso.slice(0, 10).replace(/-/g, '.') : '');

function paper(note) {
  return h('div', { class: 'pn-note-paper', style: { '--note': note.color } },
    h('p', { class: 'pn-note-text' }, note.text),
    h('div', { class: 'pn-note-sign' }, L('来自 ', 'from ') + (note.author || L('一位访客', 'a visitor')) + '  ' + when(note.createdAt)),
  );
}

async function renderRead(el, ctx) {
  const note = await getNote(ctx.noteId);
  if (!note) {
    el.innerHTML = '<div class="empty"><div class="empty-icon">✦</div><p>' + L('这张便签不见了。', 'This note is gone.') + '</p></div>';
    return;
  }
  const owner = isOwner();
  const firstFind = owner && !note.found;
  if (owner) markNoteRead(note.id);

  const box = h('div', { class: 'pn-note pn-note--read' });
  if (firstFind) box.append(h('div', { class: 'pn-note-found' }, L('找到一张！', 'Found one!')));
  box.append(paper(note));

  if (owner) {
    const btn = h('button', { type: 'button', class: 'pn-btn' + (note.published ? '' : ' pn-btn--main') });
    const state = h('span', { class: 'pn-note-state' });
    const paint = (on) => {
      btn.textContent = on ? '改为不公开' : '公开这张便签';
      state.textContent = on ? '已公开：所有访客都看得到' : '没公开：只有你看得到';
    };
    let on = !!note.published;
    paint(on);
    btn.addEventListener('click', () => { on = !on; setNotePublished(note.id, on); paint(on); toast(on ? '已公开' : '已设为不公开'); });
    const c = noteCounts();
    box.append(
      h('div', { class: 'pn-row' }, btn, state),
      h('p', { class: 'pn-note-hint' }, c.unfound ? `房间里还有 ${c.unfound} 张便签没找到。` : '所有便签都找到了。'),
    );
  } else if (note.mine && !note.published) {
    box.append(h('p', { class: 'pn-note-hint' }, L('这是你贴的便签。主人找到它之后才会读到。', 'This is your note. She will read it once she finds it in the room.')));
  }
  el.append(box);
}

async function renderWrite(el, ctx) {
  let color = NOTE_COLORS[0];
  const text = h('textarea', { class: 'pn-note-input', maxlength: String(NOTE_MAX), rows: '5', placeholder: L('想对我说点什么？', 'Anything you want to tell me?') });
  const author = h('input', { class: 'pn-input', maxlength: '40', placeholder: L('署名（可以不写）', 'Your name (optional)') });
  const count = h('span', { class: 'pn-note-count' }, `0 / ${NOTE_MAX}`);
  const preview = h('div', { class: 'pn-note-paper pn-note-paper--edit', style: { '--note': color } }, text, count);
  text.addEventListener('input', () => { count.textContent = `${text.value.length} / ${NOTE_MAX}`; });

  const swatches = h('div', { class: 'pn-note-colors' }, NOTE_COLORS.map((c, i) => h('button', {
    type: 'button', class: 'pn-note-swatch' + (i === 0 ? ' on' : ''), style: { background: c }, 'aria-label': L('便签颜色', 'Note color'),
    onclick: (e) => {
      color = c;
      preview.style.setProperty('--note', c);
      swatches.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
    },
  })));

  const go = h('button', { type: 'button', class: 'pn-btn pn-btn--main' }, L('贴到房间里 →', 'Stick it in the room →'));
  go.addEventListener('click', async () => {
    const draft = { text: text.value.trim(), color, author: author.value.trim() };
    if (!draft.text) { text.focus(); toast(L('先写点什么吧', 'Write something first')); return; }
    if (typeof ctx.startPlacing === 'function') {
      ctx.startPlacing(draft); // the room takes over: click any surface to stick it there
    } else {
      await submitNote({ ...draft, scene: 'home' });
      toast(L('便签已经留下了', 'Your note has been left'));
      ctx.close && ctx.close();
    }
  });

  const box = h('div', { class: 'pn-note' },
    h('p', { class: 'pn-note-intro' }, L('写一张便签，贴在房间里任何地方。我要自己在房间里找到它才会读到，有意思的话我会把它公开给大家看。', 'Write a sticky note and stick it anywhere in the room. I only read it once I find it myself — if it is fun, I may make it public for everyone.')),
    preview, swatches, author,
    h('div', { class: 'pn-row' }, go),
  );

  if (isOwner()) {
    const c = noteCounts();
    box.prepend(h('div', { class: 'pn-note-owner' },
      h('b', {}, '主人模式'),
      h('span', {}, `没找到 ${c.unfound} 张，找到没读 ${c.unread} 张，已公开 ${c.published} 张`),
      h('a', { href: 'admin.html#notes', target: '_blank', rel: 'noopener' }, '去后台'),
    ));
  }

  const mine = (await loadNotes()).filter((n) => n.mine);
  if (mine.length) {
    box.append(
      h('div', { class: 'list-head' }, L('你贴过的便签', 'Notes you left')),
      h('div', { class: 'pn-note-mine' }, mine.map((n) => h('div', { class: 'pn-note-mini', style: { '--note': n.color } },
        h('span', {}, n.text),
        h('em', {}, n.published ? L('已公开', 'public') : n.found ? L('主人已经找到', 'found by her') : L('还没被找到', 'not found yet')),
      ))),
    );
  }
  el.append(box);
  setTimeout(() => text.focus(), 50);
}

export function render(el, ctx) {
  if (ctx.noteId) renderRead(el, ctx);
  else renderWrite(el, ctx);
}
