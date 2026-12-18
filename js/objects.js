import { isEn } from './i18n.js';

// Every clickable thing in the world. `object` on a post must be one of these ids.
// `kind`: "posts" = shows the posts filed under it; other kinds have their own panel.
export const OBJECTS = {
  computer: { name: '我的电脑', hint: '个人项目和作品集', color: '#5b8bd6', kind: 'posts', scene: 'home' },
  printer:  { name: '3D 打印机', hint: '3D 打印作品和过程', color: '#e0894a', kind: 'posts', scene: 'home' },
  books:    { name: '书架', hint: '在读的书和读书笔记', color: '#8a6bbf', kind: 'posts', scene: 'home' },
  notebook: { name: '笔记本', hint: '手绘和随笔', color: '#d4a03a', kind: 'posts', scene: 'home' },
  yarn:     { name: '毛线篮', hint: '编织作品', color: '#e5b33b', kind: 'posts', scene: 'home' },
  wardrobe: { name: '衣架', hint: '我的穿搭', color: '#c46b8f', kind: 'posts', scene: 'home' },
  music:    { name: '唱片机', hint: '我喜欢的音乐', color: '#3f3f46', kind: 'music', scene: 'home' },
  guitar:   { name: '吉他', hint: '我的弹唱', color: '#b5562c', kind: 'posts', scene: 'home' },
  kitchen:  { name: '冰箱', hint: '做饭和吃到的好东西', color: '#4fa3a5', kind: 'posts', scene: 'home' },
  garden:   { name: '菜园', hint: '种菜日志', color: '#5f9c4a', kind: 'posts', scene: 'home' },
  ideas:    { name: '想法罐', hint: '我脑子里的东西', color: '#f19e4a', kind: 'ideas', scene: 'home', secret: true },
  timeline: { name: '时间卷轴', hint: '我的人生，按时间段铺开', color: '#9c6b3f', kind: 'timeline', scene: 'home', wide: true },
  map:      { name: '旅行地图', hint: '路上的日子', color: '#2f8f83', kind: 'posts', scene: 'home' },
  calendar: { name: '墙上的日历', hint: '……咦，可以约我？', color: '#d9534f', kind: 'calendar', scene: 'home' },
  door:     { name: '门口', hint: '我的名片', color: '#2a2828', kind: 'card', scene: 'home' },
  notepad:  { name: '便签本', hint: '给我留一张便签吧', color: '#f2c94c', kind: 'note', scene: 'home' },
  // Studio (the rented workshop)
  sewing:   { name: '缝纫机', hint: '缝纫作品', color: '#7d8f5a', kind: 'posts', scene: 'studio' },
  gallery:  { name: '工作室挂画', hint: '手工和美术作品', color: '#a0522d', kind: 'posts', scene: 'studio' },
  model:    { name: '木构模型', hint: '古建筑和结构模型', color: '#b07a4a', kind: 'posts', scene: 'studio' },
  seal:     { name: '印章', hint: '我刻的章', color: '#c0392b', kind: 'posts', scene: 'studio' },
  jewelry:  { name: '首饰架', hint: '手工项链和首饰', color: '#b48ac9', kind: 'posts', scene: 'studio' },
  collection: { name: '收藏板', hint: '奖牌、周边、旅行带回来的小东西', color: '#3d7ea6', kind: 'collection', scene: 'studio' },
  // Office desk (placeholder scene)
  office:   { name: '工位', hint: '上班时做的东西', color: '#476a8a', kind: 'posts', scene: 'office' },
};

// Objects a post can be filed under (shown in the publishing page).
export const POSTABLE = Object.entries(OBJECTS).filter(([, o]) => ['posts', 'music', 'collection'].includes(o.kind)).map(([id, o]) => ({ id, ...o }));

export const SCENES = {
  home:   { name: '家', built: true },
  garden: { name: '菜园', built: true },
  studio: { name: '工作室', built: true },
  office: { name: '公司工位', built: true },
};

// English names for visitors reading in English.
const EN = {
  computer: ['My computer', 'Personal projects & portfolio'], printer: ['3D printer', '3D prints and how I made them'],
  books: ['Bookshelf', "What I'm reading"], notebook: ['Notebook', 'Sketches and notes'], yarn: ['Yarn basket', 'Knitting'],
  wardrobe: ['Clothes rack', 'Outfits'], music: ['Record player', 'Music I love'], guitar: ['Guitar', 'Me singing and playing'],
  kitchen: ['Fridge', 'Cooking and good food'], garden: ['Vegetable garden', 'Garden diary'], ideas: ['Idea jar', 'Things in my head'],
  timeline: ['Scroll', 'My life, laid out in time'], map: ['Travel map', 'Days on the road'], calendar: ['Wall calendar', '…wait, can I book her?'],
  door: ['Front door', 'My card'], notepad: ['Notepad', 'Leave me a sticky note'], sewing: ['Sewing machine', 'Sewing projects'],
  gallery: ['Paintings', 'Crafts and artwork'], model: ['Wood model', 'Traditional architecture & structural models'],
  seal: ['Seals', 'Seals I carved'], jewelry: ['Jewelry stand', 'Handmade necklaces'], collection: ['Display board', 'Medals, merch, souvenirs'],
  office: ['Work desk', 'Things I made at work'],
};
export const objName = (id) => (isEn && EN[id] ? EN[id][0] : OBJECTS[id]?.name || id);
export const objHint = (id) => (isEn && EN[id] ? EN[id][1] : OBJECTS[id]?.hint || '');
