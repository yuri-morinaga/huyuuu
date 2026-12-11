// Googleカレンダーの「iCal形式の非公開URL」から今日の予定を取り出す
const ical = require('node-ical');

const MEET = /https:\/\/meet\.google\.com\/[a-z]{3,4}-[a-z]{3,4}-[a-z]{3,4}/i;

function findMeet(...objs) {
  for (const o of objs) {
    if (!o) continue;
    let text = '';
    try { text = typeof o === 'string' ? o : JSON.stringify(o); } catch (e) {
      text = [o.description, o.location, o.url].filter(Boolean).join(' ');
    }
    const m = text.match(MEET);
    if (m) return m[0];
  }
  return null;
}

// ics の文字列 → 今日(ローカル時刻)の時間指定ありの予定
function eventsOfDay(icsText, day = new Date()) {
  const from = new Date(day); from.setHours(0, 0, 0, 0);
  const to = new Date(day); to.setHours(23, 59, 59, 999);
  const data = ical.sync.parseICS(icsText);
  const out = [];
  for (const ev of Object.values(data)) {
    if (!ev || ev.type !== 'VEVENT') continue;
    if (ev.status === 'CANCELLED') continue;
    let instances = [];
    try {
      instances = ical.expandRecurringEvent(ev, { from, to });
    } catch (e) { continue; }
    for (const ins of instances) {
      if (ins.isFullDay) continue;
      const start = new Date(ins.start);
      if (start < from || start > to) continue;
      const src = ins.event || ev;
      out.push({
        title: String(ins.summary || src.summary || '(タイトルなし)'),
        start: start.toISOString(),
        end: ins.end ? new Date(ins.end).toISOString() : null,
        link: findMeet(src.description, src.location, src) || findMeet(ev)
      });
    }
  }
  // 同じ時刻・同じタイトルの重複を消して時刻順に
  const seen = new Set();
  return out.filter(e => { const k = e.start + e.title; if (seen.has(k)) return false; seen.add(k); return true; })
            .sort((a, b) => a.start.localeCompare(b.start));
}

async function fetchToday(url) {
  if (!url) return [];
  let u; try { u = new URL(url); } catch (e) { throw new Error('URLの形が正しくありません'); }
  if (u.protocol !== 'https:' || u.hostname !== 'calendar.google.com') throw new Error('Googleカレンダーのurlではありません');   // 保存されたURLが書きかえられていても、Google以外には接続しない
  const res = await fetch(url, { headers: { 'User-Agent': 'Huyuuu' }, redirect: 'error' });
  if (!res.ok) throw new Error('カレンダーを読み込めませんでした(' + res.status + ')');
  return eventsOfDay(await res.text());
}

module.exports = { fetchToday, eventsOfDay };
