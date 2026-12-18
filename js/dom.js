// Small DOM helpers shared by panels and pages.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Only http(s) and mailto links are allowed into href/src.
export function safeUrl(url, { mail = true } = {}) {
  const u = String(url || '').trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (mail && /^mailto:/i.test(u)) return u;
  if (/^(content|assets)\//.test(u)) return u; // files inside this site
  return '';
}

// h('div', { class: 'x', onclick: fn }, child, 'text') → element
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) {
        if (p.startsWith('--')) el.style.setProperty(p, val); // CSS variables need setProperty
        else el.style[p] = val;
      }
    }
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

export function toast(msg, ms = 2400) {
  let el = document.getElementById('pn-toast');
  if (!el) {
    el = h('div', { id: 'pn-toast', class: 'pn-toast', role: 'status' });
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('on'), ms);
}

// Today's date (YYYY-MM-DD) in a given IANA time zone.
export function todayIn(tz) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
