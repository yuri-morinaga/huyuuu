// Googleカレンダーの「iCal形式の非公開URL」から予定を取り出す
const ical = require('node-ical');

const MEET = /https:\/\/meet\.google\.com\/[a-z]{3,4}-[a-z]{3,4}-[a-z]{3,4}/i;

// Meetのリンクだけを探す(TeamsやZoomなど、ほかの会議のリンクは、わざと見ない)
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

// 非公開URLの中には、カレンダーの持ち主のメールアドレスが入っている(予定の詳細を開くために使う)
function emailOf(url) {
  try { const m = new URL(url).pathname.match(/\/calendar\/ical\/([^/]+)\//); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; }
}

// Googleカレンダーで、その予定の日の画面を開くアドレス(予定の詳細は、icsの番号からは正しく作れないので、日の画面にする)
function detailUrl(uid, start, recurring, recId, email, title) {
  const d = new Date(start), q = email ? '?authuser=' + encodeURIComponent(email) : '';
  return `https://calendar.google.com/calendar/r/day/${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}${q}`;
}

// 自分が「辞退」した予定か(Googleカレンダーの画面では隠れても、予定のファイルには残っているため)
function isDeclined(src, email) {
  if (!src || !email) return false;
  let at = src.attendee; if (!at) return false; if (!Array.isArray(at)) at = [at];
  const me = email.toLowerCase();
  return at.some(a => {
    const val = String(typeof a === 'string' ? a : (a && a.val) || '').replace(/^mailto:/i, '').toLowerCase();
    return val === me && a && a.params && String(a.params.PARTSTAT).toUpperCase() === 'DECLINED';
  });
}

// ics の文字列 → from〜to の間の、時間指定ありの予定(中止・辞退したものは除く)
function eventsBetween(icsText, from, to, email = '') {
  const data = ical.sync.parseICS(icsText);
  const out = [];
  for (const ev of Object.values(data)) {
    if (!ev || ev.type !== 'VEVENT') continue;
    if (ev.status === 'CANCELLED' || isDeclined(ev, email)) continue;
    let instances = [];
    try {
      instances = ical.expandRecurringEvent(ev, { from, to });
    } catch (e) { continue; }
    for (const ins of instances) {
      if (ins.isFullDay) continue;
      const start = new Date(ins.start);
      if (start < from || start > to) continue;
      const src = ins.event || ev;
      if (src.status === 'CANCELLED' || isDeclined(src, email)) continue;   // 「この回だけ中止」「辞退」した予定は出さない
      const title = String(ins.summary || src.summary || '(タイトルなし)');
      out.push({
        uid: String(ev.uid || ''),
        title,
        start: start.toISOString(),
        end: ins.end ? new Date(ins.end).toISOString() : null,
        created: src.created ? new Date(src.created).toISOString() : null,
        link: findMeet(src.description, src.location, src) || findMeet(ev),
        detail: detailUrl(String(ev.uid || ''), start, !!ev.rrule, src.recurrenceid, email, title)
      });
    }
  }
  // 同じ時刻・同じタイトルの重複を消して時刻順に
  const seen = new Set();
  return out.filter(e => { const k = e.start + e.title; if (seen.has(k)) return false; seen.add(k); return true; })
            .sort((a, b) => a.start.localeCompare(b.start));
}

// 1日分(試験用)
function eventsOfDay(icsText, day = new Date(), email = '') {
  const from = new Date(day); from.setHours(0, 0, 0, 0);
  const to = new Date(day); to.setHours(23, 59, 59, 999);
  return eventsBetween(icsText, from, to, email);
}

// 今日から30日先までの予定(今日の会議のお知らせと、新しい予定の発見に使う)
async function fetchEvents(url) {
  if (!url) return [];
  let u; try { u = new URL(url); } catch (e) { throw new Error('URLの形が正しくありません'); }
  if (u.protocol !== 'https:' || u.hostname !== 'calendar.google.com') throw new Error('Googleカレンダーのurlではありません');   // 保存されたURLが書きかえられていても、Google以外には接続しない
  const res = await fetch(url, { headers: { 'User-Agent': 'Huyuuu' }, redirect: 'error' });
  if (!res.ok) throw new Error('カレンダーを読み込めませんでした(' + res.status + ')');
  const from = new Date(); from.setHours(0, 0, 0, 0);
  const to = new Date(from); to.setDate(to.getDate() + 30); to.setHours(23, 59, 59, 999);
  return eventsBetween(await res.text(), from, to, emailOf(url));
}

module.exports = { fetchEvents, eventsOfDay, eventsBetween, emailOf, detailUrl };
