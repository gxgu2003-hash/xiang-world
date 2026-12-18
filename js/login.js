// Owner login (cloud mode): one email field, Supabase sends a one-click link. Used by index.html and admin.html.
import { h, toast } from './dom.js';
import { signIn } from './content.js';
import { OWNER_EMAIL } from './config.js';

export function showLogin() {
  const email = h('input', { class: 'pn-input', type: 'email', value: OWNER_EMAIL, autocomplete: 'email' });
  const msg = h('p', { class: 'lg-msg' }, '发一个登录链接到你的邮箱，在这台设备上点开就登录了（手机也一样）。');
  const send = h('button', { type: 'button', class: 'pn-btn pn-btn--main' }, '发送登录链接');
  const box = h('div', { class: 'lg', onclick: (e) => { if (e.target === box) box.remove(); } },
    h('div', { class: 'lg-card' },
      h('button', { type: 'button', class: 'lg-x', onclick: () => box.remove(), 'aria-label': '关闭' }, '×'),
      h('h3', {}, '主人登录'), msg, email, h('div', { class: 'pn-row' }, send)));
  send.addEventListener('click', async () => {
    send.disabled = true;
    try {
      await signIn(email.value.trim());
      msg.textContent = '链接已经发出去了。打开邮箱，在这台设备上点那个链接，就会回到这里并登录。';
      send.textContent = '已发送';
    } catch (e) {
      send.disabled = false;
      toast('没发出去：' + (e.message || e));
    }
  });
  document.body.append(box);
  email.focus();
}
