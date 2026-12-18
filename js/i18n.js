// Chinese / English. UI text lives in STR below. My own writing stays as I wrote it:
//  - if a post has title_en / summary_en / body_en, English readers see those;
//  - otherwise English readers get a machine translation done in their own browser (Chrome's
//    built-in Translator), always labelled "Auto-translated", with a one-click way back to the original;
//  - if the browser cannot translate, they see the Chinese with a note and a Google Translate link.
const KEY = 'xw-lang';

export function getLang() {
  const saved = localStorage.getItem(KEY);
  if (saved === 'zh' || saved === 'en') return saved;
  return /^zh/i.test(navigator.language || 'zh') ? 'zh' : 'en';
}
export function setLang(l) { localStorage.setItem(KEY, l); location.reload(); }
export const lang = getLang();
export const isEn = lang === 'en';
document.documentElement.lang = isEn ? 'en' : 'zh-CN';

const STR = {
  zh: {
    'brand.sub': '顾湘的世界',
    'nav.note': '✎ 留便签', 'nav.card': '名片', 'nav.timeline': '时间轴', 'nav.ideas': '想法',
    'mode.visitor': '访客', 'mode.owner': '我', 'lang.switch': 'EN',
    'scene.home': '家', 'scene.garden': '菜园', 'scene.studio': '工作室', 'scene.office': '公司',
    'loading': '正在打开小屋的门……',
    'clock.title': '预览时间', 'clock.weekend': '周末', 'clock.now': '回到现在',
    'tip.cat': '摸摸它', 'tip.note': '看看写了什么', 'tip.noteOwner': '找到一张！', 'tip.can': '浇水壶', 'tip.canHint': '帮我浇浇菜园', 'tip.me': '点一下打招呼',
    'cat.say': ['喵～', '呼噜呼噜……', '（蹭蹭你）', '喵！再摸一下'], 'cat.roll': '（翻过来露出肚皮）呼噜呼噜……',
    'mia.hiss': '哈——！（炸毛，一溜烟跑了）', 'mia.swipe': '啪！（挠了你一下，然后躲起来了）',
    'mia.trust': '（远远地闻了闻你的手……她好像开始认得你了）', 'mia.owner': '（蹭蹭你的腿）——Mia 只对主人这样',
    'tip.mia': '看起来不太好惹……',
    'water.wait': '土还是湿的，等一下再浇吧',
    'water.done': (n) => `💧 菜园喝饱了水！（大家一共浇了 ${n} 次，菜长大了一点）`,
    'hi': ['嗨～欢迎来玩！', '你来啦 ✿', '随便逛逛，东西都可以点开'], 'hi.sleep': '……zZ（翻了个身）',
    'note.place': '点一下房间里任何地方，把便签贴上去（Esc 取消）', 'note.done': '贴好啦！她下次回来会在房间里找到它 ✿', 'note.empty': '便签是空的，没贴上', 'cancelled': '取消了',
    'invite.title': '你已经读到我好几个想法了', 'invite.body': '脑子里还有很多这样的东西。想不想走进去看看？', 'invite.go': '走进我的精神世界 →', 'invite.no': '下次吧',
    'panel.drag': '拖动转一转', 'panel.count': (n) => `${n} 篇`, 'panel.empty': '这里还空着。', 'panel.soon': (h) => `很快会放上「${h}」。`, 'panel.wip': '这个角落还在布置中。',
    'article.back': (n) => `← 返回${n}`,
    'status.of': (name, label) => `${name}${label}`,
    'ip.back': '← 回小屋', 'ip.title': '顾湘的精神世界',
    'act.sleep': '在睡觉 💤', 'act.kitchen': '在厨房做饭', 'act.desk': '在书桌前', 'act.guitar': '在弹吉他', 'act.garden': '在菜园浇水', 'act.office': '在公司上班', 'act.studio': '在工作室做东西',
  },
  en: {
    'brand.sub': "Xiang's little world",
    'nav.note': '✎ Leave a note', 'nav.card': 'Card', 'nav.timeline': 'Timeline', 'nav.ideas': 'Ideas',
    'mode.visitor': 'Visitor', 'mode.owner': 'Me', 'lang.switch': '中文',
    'scene.home': 'Home', 'scene.garden': 'Garden', 'scene.studio': 'Studio', 'scene.office': 'Office',
    'loading': 'Opening the door…',
    'clock.title': 'Preview time', 'clock.weekend': 'Weekend', 'clock.now': 'Back to now',
    'tip.cat': 'Pet me', 'tip.note': 'Read it', 'tip.noteOwner': 'Found one!', 'tip.can': 'Watering can', 'tip.canHint': 'Water the garden', 'tip.me': 'Click to say hi',
    'cat.say': ['meow~', 'purr purr…', '(rubs against you)', 'meow! more please'], 'cat.roll': '(rolls over, belly up) purr purr…',
    'mia.hiss': 'HSSS! (fur puffed up, she bolts)', 'mia.swipe': 'Swat! (she scratched you, then hid)',
    'mia.trust': '(sniffs your hand from a distance… she seems to recognize you now)', 'mia.owner': '(rubs against your leg) — Mia only does this for her human',
    'tip.mia': 'She does not look friendly…',
    'water.wait': 'The soil is still wet — try again in a bit',
    'water.done': (n) => `💧 The garden had a good drink! (watered ${n} times by everyone — the veggies grew a little)`,
    'hi': ['Hi~ welcome!', 'Oh, you came ✿', 'Look around — you can open almost anything'], 'hi.sleep': '…zZ (rolls over)',
    'note.place': 'Click anywhere in the room to stick your note (Esc to cancel)', 'note.done': "Stuck! She'll find it next time she's home ✿", 'note.empty': 'The note was empty', 'cancelled': 'Cancelled',
    'invite.title': "You've read a few of my thoughts", 'invite.body': 'There are many more in my head. Want to step inside?', 'invite.go': 'Enter my inner world →', 'invite.no': 'Maybe later',
    'panel.drag': 'drag to turn', 'panel.count': (n) => `${n} ${n === 1 ? 'post' : 'posts'}`, 'panel.empty': 'Nothing here yet.', 'panel.soon': (h) => `Soon: ${h}.`, 'panel.wip': 'This corner is still being set up.',
    'article.back': (n) => `← Back to ${n}`,
    'status.of': (name, label) => `${name} is ${label}`,
    'ip.back': '← Back to the house', 'ip.title': "Xiang's inner world",
    'act.sleep': 'asleep 💤', 'act.kitchen': 'cooking', 'act.desk': 'at her desk', 'act.guitar': 'playing guitar', 'act.garden': 'watering the garden', 'act.office': 'at work', 'act.studio': 'making things in the studio',
  },
};

export function t(key, ...args) {
  const v = STR[lang][key] ?? STR.zh[key] ?? key;
  return typeof v === 'function' ? v(...args) : v;
}

// <el data-i18n="key">, <el data-i18n-title="key">
export function applyDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18n_title || el.dataset.i18nTitle); });
}

/* ---------- my content ---------- */
// Pick the right language for one field of a post / idea / site: { text, mine } where mine = I wrote this version.
export function field(item, name) {
  if (!item) return { text: '', mine: true };
  if (isEn && item[name + '_en']) return { text: item[name + '_en'], mine: true };
  return { text: item[name] || '', mine: !isEn };
}

let translatorP = null;
async function translator() {
  if (translatorP) return translatorP;
  const timeout = new Promise((r) => setTimeout(() => r(null), 3000)); // never make a reader wait long
  translatorP = Promise.race([timeout, (async () => {
    try {
      const T = self.Translator;
      if (!T || !T.create) return null;
      const ok = await T.availability({ sourceLanguage: 'zh', targetLanguage: 'en' });
      if (ok !== 'available') return null; // not downloaded yet: don't make the reader wait for a download
      return await T.create({ sourceLanguage: 'zh', targetLanguage: 'en' });
    } catch { return null; }
  })()]);
  return translatorP;
}
const cache = new Map();
// Plain text → English, or null if this browser cannot translate.
export async function autoText(text) {
  if (!text || !/[\u4e00-\u9fff]/.test(text)) return text;
  if (cache.has(text)) return cache.get(text);
  const tr = await translator();
  if (!tr) return null;
  try { const out = await tr.translate(text); cache.set(text, out); return out; } catch { return null; }
}
// Translate every text node inside an element (keeps images, links, layout). Returns false if not possible.
export async function autoElement(el) {
  const tr = await translator();
  if (!tr) return false;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (/[\u4e00-\u9fff]/.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
  for (const n of nodes) { const out = await autoText(n.nodeValue); if (out) n.nodeValue = out; }
  return true;
}
export const googleTranslateUrl = (text) => `https://translate.google.com/?sl=zh-CN&tl=en&op=translate&text=${encodeURIComponent(String(text).slice(0, 4000))}`;

// Inline pair for one-off UI strings: L('中文', 'English')
export const L = (zh, en) => (isEn ? en : zh);
