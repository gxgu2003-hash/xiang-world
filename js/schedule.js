// Where the pixel me is, by my own local time (not the visitor's).
// Edit RULES to match real life. First matching rule wins.
const RULES = [
  { days: 'all',     from: '22:00', to: '07:00', act: 'sleep' },
  { days: 'weekday', from: '07:00', to: '08:00', act: 'kitchen' },
  { days: 'weekday', from: '08:00', to: '18:00', act: 'office' },
  { days: 'weekend', from: '10:00', to: '16:00', act: 'studio' },
  { days: 'weekend', from: '16:00', to: '18:00', act: 'garden' },
  { days: 'all',     from: '18:00', to: '19:00', act: 'kitchen' },
  { days: 'all',     from: '19:00', to: '20:30', act: 'desk' },
  { days: 'all',     from: '20:30', to: '21:15', act: 'guitar' },
  { days: 'all',     from: '21:15', to: '22:00', act: 'desk' },
  { days: 'all',     from: '00:00', to: '24:00', act: 'desk' },
];

export const ACTIVITIES = {
  sleep:   { scene: 'home',   spot: 'bed',     label: '在睡觉 💤' },
  kitchen: { scene: 'home',   spot: 'kitchen', label: '在厨房做饭' },
  desk:    { scene: 'home',   spot: 'desk',    label: '在书桌前' },
  guitar:  { scene: 'home',   spot: 'guitar',  label: '在弹吉他' },
  garden:  { scene: 'home',   spot: 'garden',  label: '在菜园浇水' },
  office:  { scene: 'office', spot: 'office',  label: '在公司上班' },
  studio:  { scene: 'studio', spot: 'studio',  label: '在工作室做东西' },
};

const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// Returns { minutes, weekday(0-6), hour } in the given IANA timezone.
export function localNow(tz, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', weekday: 'short',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const h = Number(get('hour')) % 24, m = Number(get('minute'));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { minutes: h * 60 + m, weekday: wd, hour: h + m / 60 };
}

export function activityAt(minutes, weekday) {
  const weekend = weekday === 0 || weekday === 6;
  for (const r of RULES) {
    if (r.days === 'weekday' && weekend) continue;
    if (r.days === 'weekend' && !weekend) continue;
    const a = toMin(r.from), b = toMin(r.to);
    const hit = a <= b ? minutes >= a && minutes < b : minutes >= a || minutes < b;
    if (hit) return { id: r.act, ...ACTIVITIES[r.act] };
  }
  return { id: 'desk', ...ACTIVITIES.desk };
}
