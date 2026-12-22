/* 日本の祝日(2000年〜2099年ごろまで。インターネットは使わず計算で求める) */
const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function nthMon(y, m, n) { const first = new Date(y, m - 1, 1).getDay(); return 1 + ((8 - first) % 7) + (n - 1) * 7; }
function holidaysOf(y) {
  const h = new Map(), add = (m, d, name) => h.set(ymd(y, m, d), name);
  add(1, 1, '元日'); add(1, nthMon(y, 1, 2), '成人の日'); add(2, 11, '建国記念の日');
  if (y >= 2020) add(2, 23, '天皇誕生日');
  add(3, Math.floor(20.8431 + 0.242194 * (y - 1980)) - Math.floor((y - 1980) / 4), '春分の日');
  add(4, 29, '昭和の日'); add(5, 3, '憲法記念日'); add(5, 4, 'みどりの日'); add(5, 5, 'こどもの日');
  if (y === 2020) add(7, 23, '海の日'); else if (y === 2021) add(7, 22, '海の日'); else add(7, nthMon(y, 7, 3), '海の日');
  if (y >= 2016) { if (y === 2020) add(8, 10, '山の日'); else if (y === 2021) add(8, 8, '山の日'); else add(8, 11, '山の日'); }
  add(9, nthMon(y, 9, 3), '敬老の日');
  add(9, Math.floor(23.2488 + 0.242194 * (y - 1980)) - Math.floor((y - 1980) / 4), '秋分の日');
  if (y === 2020) add(7, 24, 'スポーツの日'); else if (y === 2021) add(7, 23, 'スポーツの日'); else add(10, nthMon(y, 10, 2), y >= 2020 ? 'スポーツの日' : '体育の日');
  add(11, 3, '文化の日'); add(11, 23, '勤労感謝の日');
  if (y === 2019) { add(4, 30, '休日'); add(5, 1, '即位の日'); add(5, 2, '休日'); add(10, 22, '即位礼正殿の儀'); }
  // 国民の休日(祝日にはさまれた平日)
  for (const k of [...h.keys()]) {
    const d = new Date(k + 'T00:00:00'); d.setDate(d.getDate() + 2);
    const k2 = ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const mid = new Date(k + 'T00:00:00'); mid.setDate(mid.getDate() + 1);
    const km = ymd(mid.getFullYear(), mid.getMonth() + 1, mid.getDate());
    if (h.has(k2) && !h.has(km) && mid.getDay() !== 0 && mid.getFullYear() === y) h.set(km, '国民の休日');
  }
  // 振替休日(日曜が祝日なら、次の祝日でない日)
  for (const k of [...h.keys()]) {
    const d = new Date(k + 'T00:00:00');
    if (d.getDay() !== 0) continue;
    do { d.setDate(d.getDate() + 1); } while (h.has(ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())));
    if (d.getFullYear() === y) h.set(ymd(y, d.getMonth() + 1, d.getDate()), '振替休日');
  }
  return h;
}
const cache = {};
function holidayName(date = new Date()) {
  const y = date.getFullYear(); cache[y] = cache[y] || holidaysOf(y);
  return cache[y].get(ymd(y, date.getMonth() + 1, date.getDate())) || null;
}
module.exports = { holidayName };
