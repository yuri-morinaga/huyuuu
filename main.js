process.on('uncaughtException', e => { try { console.error(e); } catch (x) {} });   // 小さな失敗でエラーの画面を出さない
const { holidayName } = require('./holidays');
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, powerMonitor, shell, safeStorage, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const { fetchEvents } = require('./calendar');

/* =========================================================
   Huyuuu
   ・ふだんはメニューバーにだけいる(画面には出ない)
   ・出勤/退勤・リマインド・会議前 … アプリの中で目覚ましを予約(✕ で終了したら、すべて止まる)
   ========================================================= */

if (!app.requestSingleInstanceLock()) app.quit();

let win, tray;
let lionShown = true;           // 開いている間はずっと画面にいる
let current = null;             // 表示中のお知らせ
const SIZES = { small: { w: 200, h: 240 }, remind: { w: 320, h: 400 }, big: { w: 360, h: 690 } };
let mode = 'small';
// ライオンの大きさ(scale)に合わせた窓の大きさ
function sizeOf(m) {
  const k = settings.scale, lionH = 240 * k, lionW = 200 * k;
  if (m === 'small') return { w: Math.round(Math.max(lionW + 24, 120)), h: Math.round(lionH + Math.max(0, 50 - 45 * k)) };   // 小さいときは、時計の吹き出しの分だけ、上を広げる(index.html の --hr と同じ式)
  if (m === 'remind') return { w: 320, h: Math.round(170 + lionH) };
  return { w: settings.panel.w, h: settings.panel.h };
}
function applySize() {
  const s = sizeOf(mode), b = win.getBounds();
  const right = b.x + b.width, bottom = b.y + b.height;
  win.setBounds({ x: right - s.w, y: bottom - s.h, width: s.w, height: s.h });
}

const DETAIL_OK = /^https:\/\/calendar\.google\.com\//;   // 予定の詳細として開いてよいのは、Googleカレンダーだけ
/* ---------- 設定 ---------- */
const FILE = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { in: '09:50', out: '18:50', done: {}, reminders: [], icsUrl: '', lead: 1, clockBubble: false, scale: 0.8,
  sounds: { timer: 'chime', remind: 'chime', meet: 'major' }, mute: false, volume: 70, panel: { w: 360, h: 690 }, kintai: { in: true, out: true },
  leads: [5], skipHoliday: true, autoLaunch: false, welcomed: false, pos: null, calm: false, repeatSound: true, onTop: false, hidden: [], known: null };
// カレンダーの非公開URLは、Macのキーチェーンの鍵で暗号化して保存する
const canEncrypt = () => { try { return safeStorage.isEncryptionAvailable(); } catch (e) { return false; } };
function load() {
  try {   // 名前を変える前の設定があれば引き継ぐ
    if (!fs.existsSync(FILE())) {
      const old = path.join(app.getPath('appData'), 'LionBuddy', 'settings.json');
      if (fs.existsSync(old)) { fs.mkdirSync(path.dirname(FILE()), { recursive: true }); fs.copyFileSync(old, FILE()); }
    }
  } catch (e) {}
  try {
    const raw = JSON.parse(fs.readFileSync(FILE(), 'utf8'));
    delete raw.icsEnc;
    raw.sounds = { ...settings.sounds, ...(raw.sounds || {}) };
    raw.kintai = { ...settings.kintai, ...(raw.kintai || {}) };
    if (!raw.leads && Number.isFinite(raw.lead)) raw.leads = [raw.lead];
    if (raw.welcomed === undefined && (raw.icsUrl || raw.reminders?.length || raw.panel)) raw.welcomed = true;   // 前の版から使っている人には案内を出さない
    if (![0.5, 0.8, 1].includes(raw.scale)) raw.scale = raw.scale < 0.65 ? 0.5 : raw.scale > 0.9 ? 1 : 0.8;   // 大きさは3段階だけ。前の版の「中」などは、近いほうに寄せる
    settings = { ...settings, ...raw };
  } catch (e) {}
}
function save() {
  try {
    fs.writeFileSync(FILE(), JSON.stringify(settings, null, 1), { mode: 0o600 });
    try { fs.chmodSync(FILE(), 0o600); } catch (e) {}
  } catch (e) {}
}
const today = () => new Date().toLocaleDateString('sv-SE');
const isWeekday = d => d.getDay() >= 1 && d.getDay() <= 5;
function at(hhmm, base = new Date()) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(base); d.setHours(h, m, 0, 0); return d;
}
const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
function pushState() {
  send('state', {
    in: settings.in, out: settings.out, reminders: settings.reminders, icsUrl: settings.icsUrl,
    leads: settings.leads, skipHoliday: settings.skipHoliday, autoLaunch: settings.autoLaunch, welcomed: settings.welcomed, clockBubble: settings.clockBubble, scale: settings.scale, sounds: settings.sounds, mute: settings.mute, volume: settings.volume, kintai: settings.kintai, meetings, calStatus, calm: settings.calm, repeatSound: settings.repeatSound, onTop: settings.onTop, hidden: settings.hidden
  });
}

/* ---------- 出勤・退勤:アプリの中で予約(終了したら止まる) ---------- */
const AGENTS = path.join(os.homedir(), 'Library', 'LaunchAgents');
const run = (cmd, args) => new Promise(r => execFile(cmd, args, () => r()));
// 以前の版は、Macの launchd に時刻起動を預けていた。終了しても勝手に起動しないよう、残っていたら外す
async function removeOldAgents() {
  if (process.platform !== 'darwin' || !app.isPackaged) return;
  const uid = process.getuid();
  for (const lb of ['com.huyuuu.in', 'com.huyuuu.out', 'com.lionbuddy.in', 'com.lionbuddy.out']) {
    await run('/bin/launchctl', ['bootout', `gui/${uid}/${lb}`]);
    try { fs.unlinkSync(path.join(AGENTS, lb + '.plist')); } catch (e) {}
  }
}
const KINTAI_DAYS = [1, 2, 3, 4, 5];                                        // 月〜金
function nextKintai(kind, from = new Date()) {                              // 次の出勤/退勤の時刻(平日だけ)
  const [h, m] = settings[kind].split(':').map(Number);
  for (let i = 0; i < 8; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, h, m, 0, 0);
    if (d > from && KINTAI_DAYS.includes(d.getDay())) return d;
  }
  return null;
}
function scheduleKintai() {
  clearTimers('kin:');
  for (const kind of ['in', 'out']) {
    if (!settings.kintai[kind]) continue;
    const t = nextKintai(kind);
    if (!t) continue;
    timers.set('kin:' + kind, setTimeout(() => { remindKintai(kind); scheduleKintai(); }, Math.min(t - Date.now(), 2 ** 31 - 1)));
  }
}
const KINTAI = {
  in: { title: '出勤の打刻はしましたか?🦁', lines: ['おはようございます!まずは打刻から始めましょう', '今日も一日がんばりましょう。打刻はお済みですか?', '仕事を始める前に、出勤の打刻をしましょう'] },
  out: { title: '退勤の打刻はしましたか?🦁', lines: ['おつかれさまでした!打刻して帰りましょう', 'やり残したことがないか確認して、打刻しましょう', '退勤の時間です。打刻したら今日はおしまいです'] }
};
const isOff = () => settings.skipHoliday && !!holidayName(new Date());
function remindKintai(kind) {
  if (!settings.kintai[kind]) return;
  if (isOff()) return;
  if (settings.done[kind] === today()) return;
  const k = KINTAI[kind];
  show({ kind, title: k.title, text: k.lines[Math.floor(Math.random() * k.lines.length)], ok: '打刻した ✅' });
}

/* ---------- 自由リマインド:アプリ内で予約 ---------- */
const timers = new Map();
const REPS = ['none', 'daily', 'wk', 'week', 'month', 'year'];
const repOf = r => REPS.includes(r.rep) ? r.rep : (r.daily ? 'daily' : 'none');
const dim = (y, m) => new Date(y, m + 1, 0).getDate();                     // その月の日数
const ymd = d => d.toLocaleDateString('sv-SE');
function matchDay(r, day) {                                                // この日は、そのリマインドの日か
  const rep = repOf(r), anchor = r.date ? new Date(r.date + 'T00:00:00') : null;
  if (rep === 'daily') return true;
  if (rep === 'wk') return day.getDay() >= 1 && day.getDay() <= 5;
  if (rep === 'week') return Array.isArray(r.wd) && r.wd.includes(day.getDay());
  if (!anchor) return false;
  if (rep === 'month') return day.getDate() === Math.min(anchor.getDate(), dim(day.getFullYear(), day.getMonth()));   // 31日がない月は、その月の最後の日
  if (rep === 'year') return day.getMonth() === anchor.getMonth() && day.getDate() === Math.min(anchor.getDate(), dim(day.getFullYear(), day.getMonth()));
  return ymd(day) === r.date;
}
function nextOf(r, now = new Date()) {
  for (let i = 0; i < 400; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (!matchDay(r, day)) continue;
    const t = at(r.time, day);
    if (t > now) return t;
    if (repOf(r) === 'none') return null;
  }
  return null;
}
function clearTimers(prefix) {
  for (const [k, t] of timers) if (k.startsWith(prefix)) { clearTimeout(t); timers.delete(k); }
}
function scheduleReminders() {
  clearTimers('rem:');
  for (const r of settings.reminders) {
    const t = nextOf(r);
    if (!t) continue;
    timers.set('rem:' + r.id, setTimeout(() => fireReminder(r.id), Math.min(t - Date.now(), 2 ** 31 - 1)));
  }
}
function fireReminder(id) {
  const r = settings.reminders.find(x => x.id === id);
  if (!r) return;
  if (r.payload) {   // 「5分後にもう一度」で入れたもの
    const k = r.payload.kind;
    if (!((k === 'in' || k === 'out') && settings.done[k] === today())) show(r.payload);
  } else {
    show({ kind: 'rem', title: '🔔 ' + r.time + ' のリマインド', text: r.text, ok: 'OK' });
  }
  if (repOf(r) === 'none') { settings.reminders = settings.reminders.filter(x => x.id !== id); save(); pushState(); }   // くり返さないものは、鳴ったら消す
  scheduleReminders();
}

/* ---------- 会議:カレンダーを読んで、始まる少し前に知らせる ---------- */
let meetings = [], calStatus = '', lastAll = [];
const hiddenSet = () => new Set((settings.hidden || []).map(h => h.uid));
const visible = list => { const h = hiddenSet(); return list.filter(e => !h.has(e.uid)); };      // 「出さない」にした繰り返し予定を除く
const firedMeet = new Set();
const isToday = iso => { const d = new Date(iso), n = new Date(); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate(); };
async function refreshCalendar() {
  if (!settings.icsUrl) { meetings = []; calStatus = ''; pushState(); clearTimers('meet:'); return; }
  try {
    const all = await fetchEvents(settings.icsUrl);
    lastAll = all;
    meetings = visible(all).filter(e => isToday(e.start));
    calStatus = `今日の予定 ${meetings.length}件 読み込み済み(${new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })})`;
    detectAdded(all);
  } catch (e) {
    calStatus = '読み込みエラー:' + e.message;
  }
  scheduleMeetings(); pushState();
}
// 新しい予定を見つけたら知らせる(予定のIDで見分ける。初めて読んだときは、静かに覚えるだけ)
function detectAdded(all) {
  const now = Date.now(), uids = new Set(all.map(e => e.uid).filter(Boolean));
  if (!Array.isArray(settings.known)) { settings.known = [...uids]; save(); return; }
  if (current) return;                                              // ほかのお知らせが出ている間は、次の読み込みまで待つ
  const known = new Set(settings.known), seen = new Set(), added = [];
  for (const e of all) {
    if (!e.uid || known.has(e.uid) || seen.has(e.uid)) continue;
    seen.add(e.uid);
    const fresh = !e.created || now - new Date(e.created).getTime() < 3 * 864e5;   // 昔からある予定が、先の日付から見えてきただけのときは、知らせない
    if (fresh && new Date(e.end || e.start).getTime() > now) added.push(e);
  }
  for (const u of uids) known.add(u);
  const list = [...known].slice(-2000);
  if (list.length !== settings.known.length || added.length) { settings.known = list; save(); }
  if (added.length) fireAdded(added);
}
function fireAdded(list) {
  const f = iso => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}(${'日月火水木金土'[d.getDay()]}) ` + d.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }); };
  const lines = list.slice(0, 3).map(e => `${f(e.start)} ${e.title}`);
  if (list.length > 3) lines.push(`ほか ${list.length - 3}件`);
  show({ kind: 'added', title: '🆕 予定が追加されました', text: lines.join('\n'), detail: list[0].detail, ok: '確認する' });
}
function scheduleMeetings() {
  clearTimers('meet:');
  const now = Date.now(), leads = [...new Set(settings.leads)].sort((x, y) => y - x);
  for (const mt of meetings) {
    const start = new Date(mt.start).getTime(), base = mt.start + mt.title;
    let missed = null;                                              // すぎてしまった中で、いちばん開始に近いもの
    for (const lead of leads) {
      const key = base + '|' + lead, fireAt = start - lead * 60e3;
      if (firedMeet.has(key)) continue;
      if (fireAt > now) timers.set('meet:' + key, setTimeout(() => fireMeeting(mt, lead), fireAt - now));
      else missed = lead;
    }
    if (missed !== null && now < start + 5 * 60e3 && !leads.some(l => firedMeet.has(base + '|' + l))) fireMeeting(mt, missed);   // 始まって5分以内なら今知らせる
  }
}
function fireMeeting(m, lead) {
  const key = m.start + m.title + '|' + lead;
  if (firedMeet.has(key)) return;
  firedMeet.add(key);
  const hm = new Date(m.start).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  show({
    kind: 'meet', title: '📅 まもなく会議です', text: `${hm} ${m.title}`, link: m.link, detail: m.detail,
    ok: m.link ? 'Meetに入る 🎥' : 'カレンダーを開く 📅'
  });
}

/* ---------- 表示 ---------- */
const waiting = [];     // 出ているお知らせがあるとき、あとから来たものは、ここで順番を待つ
function show(payload) {
  if (current) {        // 同時に来たときは、1つずつ順番に出す(先のものを消さない)
    const same = x => x.kind === payload.kind && x.title === payload.title && x.text === payload.text;
    if (!same(current) && !waiting.some(same)) waiting.push(payload);
    return;
  }
  current = payload;
  applyLevel();         // お知らせの間だけ、いちばん手前に出す
  win.showInactive();   // 今開いている画面から集中を奪わない
  send('remind', payload);
}
function dismiss() {
  current = null; applyLevel();
  if (waiting.length) setTimeout(() => { if (!current && waiting.length) show(waiting.shift()); }, 700);   // 閉じたら、待っていた次のお知らせを出す
}
// ふだんは、ほかのアプリと同じ重なりかた(ほかのアプリを押すと、後ろに下がる)。お知らせの間と、「いつも手前に」がオンのときだけ、いちばん手前
let raiseUntil = 0, raiseTimer = null;
function applyLevel() {
  if (!win || win.isDestroyed()) return;
  const front = settings.onTop || !!current || Date.now() < raiseUntil;
  if (front) win.setAlwaysOnTop(true, 'floating'); else win.setAlwaysOnTop(false);
}
function raiseFor(ms) {
  raiseUntil = Date.now() + ms; applyLevel(); if (win && !win.isDestroyed()) win.showInactive();
  clearTimeout(raiseTimer); raiseTimer = setTimeout(applyLevel, ms + 100);
}
// 「OK」などを押したあと、それまで使っていたアプリに操作を戻す
function restoreFocus() {
  if (process.platform !== 'darwin' || !win || win.isDestroyed()) return;
  app.hide();                                                   // 自分を引っ込めると、直前のアプリに戻る
  setTimeout(() => { if (win && !win.isDestroyed()) win.showInactive(); }, 250);   // キャラだけ戻す
}
function setLion() { win.show(); }

function createWindow(startShown) {
  const { workArea } = screen.getPrimaryDisplay();
  const s = sizeOf('small');
  win = new BrowserWindow({
    width: s.w, height: s.h,
    x: workArea.x + workArea.width - s.w - 40,
    y: workArea.y + workArea.height - s.h - 40,
    frame: false, transparent: true, resizable: false,
    alwaysOnTop: !!settings.onTop, hasShadow: false, skipTaskbar: true,
    acceptFirstMouse: true, focusable: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  applyLevel();
  if (settings.pos) {                                              // 前回の場所を思い出す
    const { right, bottom } = settings.pos;
    const ok = screen.getAllDisplays().some(d => right > d.workArea.x + 60 && right <= d.workArea.x + d.workArea.width + 2 && bottom > d.workArea.y + 60 && bottom <= d.workArea.y + d.workArea.height + 2);
    if (ok) win.setBounds({ x: right - s.w, y: bottom - s.h, width: s.w, height: s.h });
  }
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));        // 勝手に新しい窓を開かせない
  win.webContents.on('will-navigate', e => e.preventDefault());            // 別のページへ移動させない
  win.loadFile('index.html');
  win.webContents.on('did-finish-load', () => {
    pushState();
    if (startShown) setLion(true);
    if (!settings.welcomed) send('open-panel');
    refreshCalendar();
  });
}

/* ---------- 画面からの指示 ---------- */
ipcMain.on('move-by', (_e, dx, dy) => {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !win || win.isDestroyed()) return;
  const [x, y] = win.getPosition();
  win.setPosition(Math.round(x + dx), Math.round(y + dy));
  clearTimeout(posTimer); posTimer = setTimeout(() => { const b = win.getBounds(); settings.pos = { right: b.x + b.width, bottom: b.y + b.height }; save(); }, 600);
});
let posTimer = null;
ipcMain.on('resize-panel', (_e, w, h, ax, ay) => {
  if (!Number.isFinite(w) || !Number.isFinite(h) || !win || win.isDestroyed()) return;
  const wa = screen.getPrimaryDisplay().workArea;
  const W = Math.round(Math.max(320, Math.min(640, w))), H = Math.round(Math.max(480, Math.min(wa.height - 20, h)));
  settings.panel = { w: W, h: H };
  if (mode !== 'big') return;
  const b = win.getBounds();
  win.setBounds({ x: ax === 'r' ? b.x : b.x + b.width - W, y: ay === 'b' ? b.y : b.y + b.height - H, width: W, height: H });   // 動かしていない側の辺を固定する
});
ipcMain.on('save-panel', () => save());
ipcMain.on('size', (_e, m) => { mode = SIZES[m] ? m : 'small'; applySize(); });
ipcMain.on('ok', () => {
  const p = current; if (!p) return;
  if ((p.kind === 'in' || p.kind === 'out') && !p.test) { settings.done[p.kind] = today(); save(); }
  if (p.kind === 'meet') {
    if (p.link && /^https:\/\/meet\.google\.com\/[a-z-]+$/i.test(p.link)) shell.openExternal(p.link);      // Meetのリンクがあるときだけ、会議に入る
    else if (DETAIL_OK.test(p.detail || '')) shell.openExternal(p.detail);                                    // それ以外(Teamsなど)は、Googleカレンダーの予定の詳細を開く
  }
  if (p.kind === 'added' && DETAIL_OK.test(p.detail || '')) shell.openExternal(p.detail);
  if (p.kind === 'meet' || p.kind === 'added') dismiss(); else setTimeout(() => { dismiss(); restoreFocus(); }, 1400);   // 喜ぶのを見せてから戻る
});
// 予定を「出さない」にする(同じ繰り返しの予定は、まとめて出なくなる)/ 元に戻す
function refilter() { meetings = visible(lastAll).filter(e => isToday(e.start)); scheduleMeetings(); pushState(); }
ipcMain.on('hide-event', (_e, p) => {
  if (!p || typeof p.uid !== 'string' || !p.uid || p.uid.length > 300) return;
  const title = String(p.title || '').slice(0, 120);
  if (!(settings.hidden || []).some(h => h.uid === p.uid)) settings.hidden = [...(settings.hidden || []), { uid: p.uid, title }].slice(-200);
  save(); refilter();
});
ipcMain.on('unhide-event', (_e, uid) => {
  if (typeof uid !== 'string') return;
  settings.hidden = (settings.hidden || []).filter(h => h.uid !== uid); save(); refilter();
});
ipcMain.on('open-detail', () => {
  const p = current;
  if (!p || !DETAIL_OK.test(p.detail || '')) return;
  shell.openExternal(p.detail);
  dismiss();
});
ipcMain.on('snooze', () => {
  const p = current; if (!p) return;
  dismiss(); restoreFocus();
  // リマインド一覧に「再通知」として入れる(見える・消せる)
  const t = new Date(Date.now() + 5 * 60e3);
  const label = p.kind === 'in' ? '出勤の打刻' : p.kind === 'out' ? '退勤の打刻' : (p.text || p.title);
  settings.reminders.push({
    id: Date.now(), time: t.toTimeString().slice(0, 5), date: t.toLocaleDateString('sv-SE'),
    text: label, daily: false, snooze: true, payload: { ...p, test: p.test }
  });
  settings.reminders.sort((a, b) => a.time.localeCompare(b.time));
  save(); scheduleReminders(); pushState();
});
ipcMain.on('close-remind', () => { dismiss(); restoreFocus(); });
ipcMain.on('set-times', (_e, t) => {
  if (/^\d\d:\d\d$/.test(t.in)) settings.in = t.in;
  if (/^\d\d:\d\d$/.test(t.out)) settings.out = t.out;
  save(); scheduleKintai(); pushState();
});
ipcMain.on('add-reminder', (_e, r) => {
  if (!r || !/^\d\d:\d\d$/.test(r.time) || !r.text) return;
  const rep = REPS.includes(r.rep) ? r.rep : (r.daily ? 'daily' : 'none');
  const item = { id: Date.now(), time: r.time, text: String(r.text).slice(0, 80), rep, daily: rep === 'daily', date: null, wd: [] };
  if (/^\d{4}-\d\d-\d\d$/.test(r.date || '')) item.date = r.date;
  if (rep === 'week') { item.wd = [...new Set((Array.isArray(r.wd) ? r.wd : []).map(Number).filter(n => n >= 0 && n <= 6))]; if (!item.wd.length) return; }
  if (rep === 'none') {
    if (!item.date) { const t = at(item.time); if (t <= new Date()) t.setDate(t.getDate() + 1); item.date = ymd(t); }   // 日付がないときは、今日(過ぎていれば明日)
    else if (at(item.time, new Date(item.date + 'T00:00:00')) <= new Date()) return;                                    // 過ぎた日時は、受け付けない
  }
  if (['month', 'year'].includes(rep) && !item.date) item.date = today();
  settings.reminders.push(item);
  settings.reminders.sort((a, b) => a.time.localeCompare(b.time));
  save(); scheduleReminders(); pushState();
});
ipcMain.on('delete-reminder', (_e, id) => {
  settings.reminders = settings.reminders.filter(x => x.id !== id);
  save(); scheduleReminders(); pushState();
});
ipcMain.on('set-ics', (_e, url) => {
  url = String(url || '').trim();
  if (url && !/^https:\/\/calendar\.google\.com\//.test(url)) { calStatus = 'GoogleカレンダーのiCal URLを貼ってください'; pushState(); return; }
  settings.icsUrl = url; save(); refreshCalendar();
});
ipcMain.on('set-pref', (_e, p) => {
  const mins = a => Array.isArray(a) ? [...new Set(a.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 180))].sort((x, y) => x - y).slice(0, 20) : null;
  if (mins(p.leads)) settings.leads = mins(p.leads);                // 何個でも(上限は、まちがい防止の20個)
  if (typeof p.skipHoliday === 'boolean') settings.skipHoliday = p.skipHoliday;
  if (typeof p.welcomed === 'boolean') settings.welcomed = p.welcomed;
  if (typeof p.clockBubble === 'boolean') settings.clockBubble = p.clockBubble;
  if (typeof p.calm === 'boolean') settings.calm = p.calm;
  if (typeof p.repeatSound === 'boolean') settings.repeatSound = p.repeatSound;
  if (typeof p.onTop === 'boolean') { settings.onTop = p.onTop; applyLevel(); }
  if ([0.5, 0.8, 1].includes(p.scale)) { settings.scale = p.scale; applySize(); }
  if (typeof p.mute === 'boolean') settings.mute = p.mute;
  if (Number.isFinite(p.volume)) settings.volume = Math.max(0, Math.min(100, Math.round(p.volume)));
  if (p.kintai) {
    for (const k of ['in', 'out']) if (typeof p.kintai[k] === 'boolean') settings.kintai[k] = p.kintai[k];
    scheduleKintai();
  }
  if (p.sounds && typeof p.sounds === 'object') {
    for (const k of ['timer', 'remind', 'meet']) if (typeof p.sounds[k] === 'string' && SOUND_OK.test(p.sounds[k])) settings.sounds[k] = p.sounds[k];
  }
  save(); scheduleMeetings(); pushState();
});
ipcMain.on('refresh-cal', () => refreshCalendar());
ipcMain.on('open-url', (_e, url) => {
  if (/^https:\/\/(meet\.google\.com|calendar\.google\.com)(\/|$)/.test(url)) shell.openExternal(url);
});
// Macにもともと入っている通知音を鳴らす
const MAC_SOUNDS = ['Glass', 'Ping', 'Hero', 'Purr', 'Submarine', 'Funk', 'Tink', 'Pop', 'Bottle', 'Blow', 'Frog', 'Morse', 'Sosumi', 'Basso'];
const SOUND_OK = new RegExp('^(none|chime|major|pinpon|pipipi|pon|kira|mac:(' + MAC_SOUNDS.join('|') + '))$');
ipcMain.on('set-tray', (_e, url) => {
  try {
    if (!tray || typeof url !== 'string' || !url.startsWith('data:image/png;base64,') || url.length > 400000) return;
    const img = nativeImage.createFromDataURL(url);
    if (!img.isEmpty()) tray.setImage(img.resize({ width: 18, height: 18 }));
  } catch (e) {}
});
ipcMain.on('play-mac', (_e, name) => {
  if (process.platform === 'darwin' && MAC_SOUNDS.includes(name)) execFile('/usr/bin/afplay', ['-v', String((settings.volume ?? 70) / 100), `/System/Library/Sounds/${name}.aiff`], () => {});
});
ipcMain.on('test', (_e, kind) => {
  if (kind === 'in' || kind === 'out') { const k = KINTAI[kind]; show({ kind, title: k.title, text: k.lines[0], ok: '打刻した ✅', test: true }); }
  if (kind === 'meet') show({ kind: 'meet', title: '📅 まもなく会議です', text: 'テスト会議', link: null, detail: 'https://calendar.google.com/', ok: 'カレンダーを開く 📅', test: true });
  if (kind === 'added') show({ kind: 'added', title: '🆕 予定が追加されました', text: '12/17(水) 10:00 テストの予定', detail: 'https://calendar.google.com/', ok: '確認する', test: true });
});
// コピーした画像を、マイキャラに貼り付ける(ボタンを押したときだけ、クリップボードを読む)
const IMG_EXT = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };
ipcMain.handle('clipboard-image', () => {
  try {                                                             // Finderで、画像のファイルをコピーしたとき
    const u = clipboard.read('public.file-url');
    if (u && u.startsWith('file://')) {
      const f = require('url').fileURLToPath(u), mime = IMG_EXT[path.extname(f).toLowerCase()];
      if (mime && fs.statSync(f).size < 15e6) return 'data:' + mime + ';base64,' + fs.readFileSync(f).toString('base64');
    }
  } catch (e) {}
  try {                                                             // 画像そのものをコピーしたとき(スクリーンショット、ブラウザの「画像をコピー」など)
    const img = clipboard.readImage();
    if (img && !img.isEmpty()) return img.toDataURL();
  } catch (e) {}
  return null;
});
ipcMain.on('notify', (_e, p) => {                                 // タイマーが終わったとき、パネルを閉じていたら、お知らせを出す
  if (!p || typeof p.title !== 'string' || typeof p.text !== 'string') return;
  show({ kind: 'timer', title: p.title.slice(0, 60), text: p.text.slice(0, 120), ok: 'OK' });
});
ipcMain.on('raise', () => raiseFor(20000));                     // タイマーが鳴ったときなど、少しのあいだ手前に出す
ipcMain.on('quit', () => app.quit());

app.on('second-instance', () => { if (win && !win.isDestroyed()) win.show(); });   // もう一度開かれたら、いまのアプリを前に出す

/* ---------- メニューバー ---------- */
function buildMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'パネルを開く', click: () => { win.show(); send('open-panel'); } },
    { label: 'Googleカレンダーを開く', click: () => shell.openExternal('https://calendar.google.com/') },
    { type: 'separator' },
    { label: 'Huyuuu を終了', click: () => app.quit() }
  ]));
}

/* ---------- 起動 ---------- */
let sleptAt = null;
app.whenReady().then(() => {
  if (process.platform === 'darwin') app.dock.hide();
  load();
  // 前の版で付いた「押した」記録のうち古いものは捨てる
  for (const k of Object.keys(settings.done)) if (settings.done[k] !== today()) delete settings.done[k];

  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: true });   // Macにログインしたら、いつも自動で起動する(やめたいときは、アプリを消すか、システム設定のログイン項目から外す)
  }
  createWindow(true);
  let idleNow = false;
  setInterval(() => {                                           // 2分以上、Macを触っていない間は、キャラの動きを止める(描き続けるのをやめて、CPUを使わないため)
    let idle = false; try { idle = powerMonitor.getSystemIdleTime() >= 120; } catch (e) {}
    if (idle !== idleNow) { idleNow = idle; send('idle', idle); }
  }, 5000);
  let lastCur = '';
  setInterval(() => {                                           // カーソルの位置をキャラに伝える(目で追うため)
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    const p = screen.getCursorScreenPoint(), b = win.getBounds(), k = Math.round(p.x - b.x) + ',' + Math.round(p.y - b.y);
    if (k !== lastCur) { lastCur = k; send('cursor', { x: p.x - b.x, y: p.y - b.y }); }
  }, 60);
  removeOldAgents();
  scheduleKintai();
  scheduleReminders();
  setInterval(refreshCalendar, 10 * 60e3);                        // 予定の追加・変更を10分ごとに確認

  powerMonitor.on('lock-screen', () => { idleNow = true; send('idle', true); });
  powerMonitor.on('unlock-screen', () => { idleNow = false; send('idle', false); });
  powerMonitor.on('suspend', () => { sleptAt = Date.now(); });
  powerMonitor.on('resume', () => {
    // 寝ている間に過ぎたリマインド(30分以内)を拾う
    const now = Date.now();
    if (sleptAt) for (const r of settings.reminders) {
      const t = at(r.time).getTime();
      const dayOk = matchDay(r, new Date());
      if (dayOk && t > sleptAt && t <= now && now - t < 30 * 60e3) fireReminder(r.id);
    }
    if (sleptAt) for (const kind of ['in', 'out']) {                  // 寝ている間に過ぎた出勤/退勤(30分以内)も拾う
      if (!settings.kintai[kind]) continue;
      const [h, m] = settings[kind].split(':').map(Number);
      const d = new Date(); d.setHours(h, m, 0, 0);
      if (KINTAI_DAYS.includes(d.getDay()) && d.getTime() > sleptAt && d.getTime() <= now && now - d.getTime() < 30 * 60e3) remindKintai(kind);
    }
    sleptAt = null;
    scheduleKintai(); scheduleReminders(); refreshCalendar();
  });

  const icon = nativeImage.createFromPath(path.join(__dirname, 'tray.png'));
  tray = new Tray(icon.resize({ width: 18, height: 18 }));
  tray.setToolTip('Huyuuu');
  buildMenu();
});

app.on('window-all-closed', () => app.quit());
