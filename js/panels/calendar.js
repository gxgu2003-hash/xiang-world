// kind = "calendar": my open hours for the next few weeks.
// Visitor: sees the open hours at a glance, picks one, sends a request.
// Owner: paints open hours on the week grid, and answers requests.
// Times are in MY time zone (site.timezone); the booking form also shows the visitor's own time.
import { h, toast } from '../dom.js';
import * as content from '../content.js';
import { L, isEn } from '../i18n.js';

const HOURS = Array.from({ length: 14 }, (_, i) => 8 + i); // 8:00 … 21:00
const WD = isEn ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const WEEKS = 6;
const pad = (n) => String(n).padStart(2, '0');

// Wall-clock "now" in a time zone → { date: 'YYYY-MM-DD', hour }
function nowIn(tz) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date());
  const g = (t) => parts.find((p) => p.type === t).value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, hour: Number(g('hour')) % 24 };
}
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekdayMon0 = (iso) => (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7;
const slotOf = (date, hour) => `${date}T${pad(hour)}`;
const md = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

// A slot in my zone → the same instant in the visitor's local time.
function visitorTime(slot, tz) {
  const [date, hh] = slot.split('T');
  const guess = Date.parse(`${date}T${hh}:00:00Z`);
  const wall = (ms) => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(ms));
    const g = (t) => p.find((x) => x.type === t).value;
    return Date.parse(`${g('year')}-${g('month')}-${g('day')}T${pad(Number(g('hour')) % 24)}:${g('minute')}:00Z`);
  };
  const utc = guess - (wall(guess) - guess);
  return new Date(utc).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

export function render(el, ctx) {
  const tz = (ctx.site && ctx.site.timezone) || 'America/Los_Angeles';
  const owner = content.isOwner();
  const now = nowIn(tz);
  const monday0 = addDays(now.date, -weekdayMon0(now.date));
  const isPast = (date, hour) => date < now.date || (date === now.date && hour <= now.hour);

  let week = 0;
  let avail = content.loadAvailability();
  let taken = content.takenSlots();
  let bookings = content.loadBookings();
  const refresh = () => { avail = content.loadAvailability(); taken = content.takenSlots(); bookings = content.loadBookings(); };

  let stopRef = null; // the current grid's "finish painting" handler
  const onUp = () => stopRef && stopRef();
  addEventListener('pointerup', onUp);
  const root = h('div', { class: 'cal' + (owner ? ' cal--owner' : '') });
  el.append(root);

  /* ---------- week grid ---------- */
  function weekGrid() {
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday0, week * 7 + i));
    const byslot = new Map(bookings.map((b) => [b.slot, b]));
    let drag = null; // owner: { d0, h0, d1, h1, mode } — a rectangle of hours, like selecting cells in a spreadsheet
    const grid = h('div', { class: 'cal-grid' },
      h('span', { class: 'cal-corner' }),
      days.map((d, i) => h('span', { class: 'cal-day' + (d === now.date ? ' today' : '') }, h('b', {}, WD[i]), md(d))),
    );
    for (const hr of HOURS) {
      grid.append(h('span', { class: 'cal-hour' }, `${hr}:00`));
      days.forEach((d, di) => {
        const s = slotOf(d, hr);
        const past = isPast(d, hr), open = avail.has(s), b = byslot.get(s), isTaken = taken.has(s);
        let cls = 'cal-cell', label = '';
        if (past) cls += ' past';
        if (open) cls += ' open';
        if (isTaken) { cls += ' taken'; if (owner && b) { cls += ' ' + b.status; label = b.name; } else label = b && b.mine ? L('我约的', 'mine') : L('已约', 'taken'); }
        const cell = h('button', { type: 'button', class: cls, 'data-slot': s, 'data-d': di, 'data-h': hr, 'data-lock': past || isTaken ? '1' : '', title: `${md(d)} ${hr}:00–${hr + 1}:00` }, label);
        if (owner) {
          cell.addEventListener('pointerdown', (e) => {
            if (past || isTaken) return;
            e.preventDefault();
            drag = { d0: di, h0: hr, d1: di, h1: hr, mode: avail.has(s) ? 'off' : 'on' };
            preview();
          });
        } else if (open && !past && !isTaken) {
          cell.addEventListener('click', () => bookForm(s));
        }
        grid.append(cell);
      });
    }
    const inRect = (c) => drag && +c.dataset.d >= Math.min(drag.d0, drag.d1) && +c.dataset.d <= Math.max(drag.d0, drag.d1) && +c.dataset.h >= Math.min(drag.h0, drag.h1) && +c.dataset.h <= Math.max(drag.h0, drag.h1);
    function preview() {
      grid.querySelectorAll('.cal-cell').forEach((c) => c.classList.toggle(drag && drag.mode === 'on' ? 'pv-on' : 'pv-off', inRect(c) && !c.dataset.lock));
    }
    grid.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cal-cell');
      if (c && grid.contains(c)) { drag.d1 = +c.dataset.d; drag.h1 = +c.dataset.h; preview(); }
    });
    const stop = () => {
      if (!drag) return;
      grid.querySelectorAll('.cal-cell').forEach((c) => { if (inRect(c) && !c.dataset.lock) { if (drag.mode === 'on') avail.add(c.dataset.slot); else avail.delete(c.dataset.slot); } });
      drag = null;
      content.saveAvailability(avail);
      paint();
    };
    stopRef = stop;
    return grid;
  }

  const nav = h('div', { class: 'cal-nav' });
  const gridBox = h('div', { class: 'cal-gridbox' });
  const summary = h('div', { class: 'cal-summary' });
  const side = h('div', { class: 'cal-side' });

  function paintNav() {
    const from = addDays(monday0, week * 7);
    nav.replaceChildren(
      h('button', { type: 'button', class: 'pn-chip', disabled: week === 0, onclick: () => { week--; paint(); } }, '◀'),
      h('b', {}, week === 0 ? L('这一周', 'This week') : week === 1 ? L('下一周', 'Next week') : L(`${md(from)} 那一周`, `Week of ${md(from)}`)),
      h('span', { class: 'muted' }, `${md(from)} – ${md(addDays(from, 6))}`),
      h('button', { type: 'button', class: 'pn-chip', disabled: week >= WEEKS - 1, onclick: () => { week++; paint(); } }, '▶'),
      h('span', { class: 'cal-tz' }, L(`时间是我这边（${tz.split('/').pop().replace('_', ' ')}）`, `Times are in my time zone (${tz.split('/').pop().replace('_', ' ')})`)),
    );
  }

  // The next open hours, so a visitor sees them without paging through weeks.
  function upcoming(n) {
    const out = [];
    for (let i = 0; i < WEEKS * 7 && out.length < n; i++) {
      const d = addDays(now.date, i);
      for (const hr of HOURS) { const s = slotOf(d, hr); if (avail.has(s) && !taken.has(s) && !isPast(d, hr)) out.push(s); if (out.length >= n) break; }
    }
    return out;
  }

  function paintSummary() {
    if (owner) {
      const c = content.bookingCounts();
      const total = [...avail].filter((s) => !isPast(s.slice(0, 10), Number(s.slice(11)))).length;
      summary.replaceChildren(
        h('p', {}, `接下来开放了 `, h('b', {}, String(total)), ` 个小时。按住拖动可以一次刷一片；再点一下就关掉。`),
        h('div', { class: 'pn-row' },
          h('button', { type: 'button', class: 'pn-btn', onclick: copyWeek }, '把这一周复制到下一周'),
          h('button', { type: 'button', class: 'pn-link', onclick: clearWeek }, '清空这一周'),
          c.pending ? h('span', { class: 'cal-badge' }, `${c.pending} 个新请求`) : null),
      );
      return;
    }
    const next = upcoming(8);
    summary.replaceChildren(
      h('p', { class: 'cal-lead' }, next.length ? L('这几个时间我有空，点一个就能约我：', 'I am free at these times — pick one:') : L('最近几周我都没有开放时间，可以先给我留个便签～', 'No open times in the next few weeks — leave me a sticky note instead~')),
      h('div', { class: 'cal-quick' }, next.map((s) => {
        const d = s.slice(0, 10), hr = Number(s.slice(11));
        return h('button', { type: 'button', class: 'cal-chip', onclick: () => bookForm(s) }, `${md(d)} ${WD[weekdayMon0(d)]} ${hr}:00`);
      })),
    );
  }

  function copyWeek() {
    const from = addDays(monday0, week * 7);
    let n = 0;
    for (let i = 0; i < 7; i++) for (const hr of HOURS) {
      const d = addDays(from, i);
      if (avail.has(slotOf(d, hr))) { avail.add(slotOf(addDays(d, 7), hr)); n++; }
    }
    content.saveAvailability(avail);
    week = Math.min(WEEKS - 1, week + 1);
    toast(`复制了 ${n} 个小时到下一周`);
    paint();
  }
  function clearWeek() {
    const from = addDays(monday0, week * 7);
    for (let i = 0; i < 7; i++) for (const hr of HOURS) avail.delete(slotOf(addDays(from, i), hr));
    content.saveAvailability(avail);
    paint();
  }

  /* ---------- visitor: booking form ---------- */
  function bookForm(s) {
    const d = s.slice(0, 10), hr = Number(s.slice(11));
    const name = h('input', { class: 'pn-input', placeholder: L('怎么称呼你', 'Your name') });
    const contact = h('input', { class: 'pn-input', placeholder: L('邮箱或微信，我好联系你', 'Email or WeChat, so I can reach you') });
    const topic = h('textarea', { class: 'pn-input', rows: '3', placeholder: L('想聊点什么？（可以不写）', 'What would you like to talk about? (optional)') });
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const box = h('div', { class: 'cal-form' },
      h('h3', {}, L(`约 ${md(d)} ${WD[weekdayMon0(d)]} ${hr}:00–${hr + 1}:00`, `Book ${md(d)} ${WD[weekdayMon0(d)]} ${hr}:00–${hr + 1}:00`)),
      local !== tz ? h('p', { class: 'muted' }, L(`你那边是 ${visitorTime(s, tz)}`, `Your local time: ${visitorTime(s, tz)}`)) : null,
      name, contact, topic,
      h('div', { class: 'pn-row' },
        h('button', { type: 'button', class: 'pn-btn pn-btn--main', onclick: send }, L('发出预约请求', 'Send request')),
        h('button', { type: 'button', class: 'pn-link', onclick: () => paint() }, L('再想想', 'Not now'))),
      h('p', { class: 'muted cal-how' }, L('发出后，我会收到这条请求。我确认以后，你会在这里看到「已确认」，我也会用你留的方式联系你。', 'I will get your request. Once I confirm, you will see “Confirmed” here and I will contact you.')),
    );
    async function send() {
      try {
        await content.submitBooking({ slot: s, name: name.value, contact: contact.value, topic: topic.value });
        refresh();
        toast(L('请求发出去啦 ✿', 'Request sent ✿'));
        paint();
      } catch (e) {
        toast(/required/.test(e.message) ? L('留个称呼和联系方式吧', 'Please leave your name and contact') : L('这个时间刚被约走了，换一个试试', 'That time was just taken — try another'));
      }
    }
    side.replaceChildren(box);
    side.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    name.focus();
  }

  /* ---------- side: requests (owner) or my requests (visitor) ---------- */
  const STATUS = { pending: L('等确认', 'Waiting'), accepted: L('已确认', 'Confirmed'), declined: L('没约成', 'Declined') };
  function paintSide() {
    if (owner) {
      const list = bookings.filter((b) => b.status !== 'declined');
      side.replaceChildren(
        h('h3', {}, '预约请求'),
        h('p', { class: 'muted cal-how' }, '有人约你时会出现在这里（以后接上服务器，也会发到你的邮箱）。接受后时间就锁定了，对方会看到「已确认」。'),
        list.length ? h('div', { class: 'cal-reqs' }, list.map((b) => h('div', { class: 'cal-req ' + b.status },
          h('div', {}, h('b', {}, b.name), ' · ', `${md(b.slot.slice(0, 10))} ${Number(b.slot.slice(11))}:00`),
          h('div', { class: 'muted' }, b.contact),
          b.topic ? h('p', {}, b.topic) : null,
          b.status === 'pending'
            ? h('div', { class: 'pn-row' },
                h('button', { type: 'button', class: 'pn-btn pn-btn--main', onclick: async () => { await content.setBookingStatus(b.id, 'accepted'); refresh(); paint(); } }, '接受'),
                h('button', { type: 'button', class: 'pn-link', onclick: async () => { await content.setBookingStatus(b.id, 'declined'); refresh(); paint(); } }, '婉拒'))
            : h('span', { class: 'cal-status' }, STATUS[b.status]),
        ))) : h('p', { class: 'muted' }, '还没有人约你。'),
      );
      return;
    }
    const mine = bookings.filter((b) => b.mine);
    side.replaceChildren(...(mine.length ? [
      h('h3', {}, L('我发出的预约', 'My requests')),
      ...mine.map((b) => h('div', { class: 'cal-req ' + b.status }, `${md(b.slot.slice(0, 10))} ${Number(b.slot.slice(11))}:00 · `, h('b', {}, STATUS[b.status]))),
    ] : []));
  }

  function paint() {
    paintNav();
    gridBox.replaceChildren(weekGrid());
    paintSummary();
    paintSide();
  }

  root.append(
    h('div', { class: 'cal-top' },
      h('h3', { class: 'cal-title' }, owner ? '我的空闲时间' : L('可以约我聊聊 ☕', 'Book a chat with me ☕')),
      h('p', { class: 'muted' }, owner ? '绿色是开放给别人约的时间。' : L('聊结构、聊手工、聊 3D 打印，或者一起做点什么都可以。', 'Structures, crafts, 3D printing, or making something together.'))),
    summary, nav, gridBox, side,
  );
  paint();
  return () => removeEventListener('pointerup', onUp);
}
