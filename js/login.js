// Owner login (cloud mode).
//  - Usual way: email + password. Works everywhere, including the home-screen app, and it stays logged in.
//  - First time / forgot the password: an email link logs in (in whichever browser opens it); then set a password.
import { h, toast } from './dom.js';
import { signIn, signInPassword, setPassword } from './content.js';

function modal(...kids) {
  const box = h('div', { class: 'lg', onclick: (e) => { if (e.target === box) box.remove(); } },
    h('div', { class: 'lg-card' }, h('button', { type: 'button', class: 'lg-x', onclick: () => box.remove(), 'aria-label': '关闭' }, '×'), ...kids));
  document.body.append(box);
  return box;
}

export function showLogin() {
  const email = h('input', { class: 'pn-input', type: 'email', autocomplete: 'username', placeholder: '邮箱' });
  const pw = h('input', { class: 'pn-input', type: 'password', autocomplete: 'current-password', placeholder: '密码' });
  const go = h('button', { type: 'button', class: 'pn-btn pn-btn--main' }, '登录');
  const msg = h('p', { class: 'lg-msg' }, '用邮箱和密码登录。登录一次，这台设备（包括主屏幕上的图标）就会一直记住你。');
  const link = h('button', { type: 'button', class: 'pn-link' }, '第一次登录 / 忘了密码：发一个登录链接到邮箱');
  const box = modal(h('h3', {}, '主人登录'), msg, email, pw, h('div', { class: 'pn-row' }, go), link);

  async function login() {
    go.disabled = true;
    try {
      await signInPassword(email.value.trim(), pw.value);
      toast('登录好了');
      setTimeout(() => location.reload(), 400);
    } catch (e) {
      go.disabled = false;
      toast(/invalid/i.test(e.message || '') ? '邮箱或密码不对（还没设过密码的话，先用下面的登录链接）' : '没登录上：' + (e.message || e));
    }
  }
  go.addEventListener('click', login);
  pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });
  link.addEventListener('click', async () => {
    link.disabled = true;
    try {
      await signIn(email.value.trim());
      msg.textContent = '登录链接已经发到邮箱了（每小时最多 2 封，别连续点）。点开它会在默认浏览器里登录，并马上请你设一个密码；以后在任何地方都用邮箱 + 密码登录。';
    } catch (e) {
      link.disabled = false;
      if (/rate|seconds|limit/i.test(e.message || '')) {
        msg.textContent = '登录邮件每小时最多发 2 封，这一小时的已经用完了。可以直接用邮箱里最近那封邮件的链接（1 小时内有效）；或者如果你在 Chrome 里已经登录过，去那里点发布台顶部的「设置密码」。';
      } else toast('没发出去：' + (e.message || e));
    }
  });
  setTimeout(() => (email.value ? pw : email).focus(), 50);
  return box;
}

export function showSetPassword() {
  const a = h('input', { class: 'pn-input', type: 'password', autocomplete: 'new-password', placeholder: '新密码（至少 8 位）' });
  const b = h('input', { class: 'pn-input', type: 'password', autocomplete: 'new-password', placeholder: '再输一遍' });
  const save = h('button', { type: 'button', class: 'pn-btn pn-btn--main' }, '保存密码');
  const box = modal(h('h3', {}, '设置登录密码'), h('p', { class: 'lg-msg' }, '设好之后，在主屏幕图标或任何浏览器里，都可以用邮箱 + 这个密码登录。'), a, b, h('div', { class: 'pn-row' }, save));
  save.addEventListener('click', async () => {
    if (a.value.length < 8) return toast('至少 8 位');
    if (a.value !== b.value) return toast('两次不一样');
    save.disabled = true;
    try { await setPassword(a.value); toast('密码设好了'); box.remove(); }
    catch (e) { save.disabled = false; toast('没设成功：' + (e.message || e)); }
  });
  setTimeout(() => a.focus(), 50);
}
