process.on('uncaughtException', e => { try { console.error(e); } catch (x) {} });   // 小さな失敗でエラーの画面を出さない
const { holidayName } = require('./holidays');
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, powerMonitor, shell, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const { fetchToday } = require('./calendar');

/* =========================================================
   Huyuuu
   ・ふだんはメニューバーにだけいる(画面には出ない)
   ・出勤/退勤 … launchd が決まった時刻にアプリを起こす(アプリを閉じていても届く)
   ・リマインド/会議前 … アプリの中で目覚ましを予約
   ========================================================= */

const remindArg = argv => (argv.find(a => a.startsWith('--remind=')) || '').split('=')[1] || null;
const launchKind = remindArg(process.argv);
if (!app.requestSingleInstanceLock({ remind: launchKind })) app.quit();

let win, tray;
let lionShown = true;           // 開いている間はずっと画面にいる
let current = null;             // 表示中のお知らせ
const SIZES = { small: { w: 200, h: 240 }, remind: { w: 320, h: 400 }, big: { w: 360, h: 690 } };
let mode = 'small';
// ライオンの大きさ(scale)に合わせた窓の大きさ
function sizeOf(m) {
  const k = settings.scale, lionH = 240 * k, lionW = 200 * k;
  if (m === 'small') return { w: Math.round(Math.max(lionW + 24, 120)), h: Math.round(lionH) };
  if (m === 'remind') return { w: 320, h: Math.round(170 + lionH) };
  return { w: settings.panel.w, h: settings.panel.h };
}
function applySize() {
  const s = sizeOf(mode), b = win.getBounds();
  const right = b.x + b.width, bottom = b.y + b.height;
  win.setBounds({ x: right - s.w, y: bottom - s.h, width: s.w, height: s.h });
}

/* ---------- 設定 ---------- */
const FILE = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { in: '09:50', out: '18:50', done: {}, reminders: [], icsUrl: '', lead: 1, clockBubble: false, scale: 0.8,
  sounds: { timer: 'chime', remind: 'chime', meet: 'major' }, mute: false, volume: 70, panel: { w: 360, h: 690 }, kintai: { in: true, out: true },
  leads: [5], leadCustom: [], skipHoliday: true, autoLaunch: false, pausedUntil: 0, welcomed: false, pos: null };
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
    leads: settings.leads, leadCustom: settings.leadCustom, skipHoliday: settings.skipHoliday, autoLaunch: settings.autoLaunch, pausedUntil: settings.pausedUntil, welcomed: settings.welcomed, clockBubble: settings.clockBubble, scale: settings.scale, sounds: settings.sounds, mute: settings.mute, volume: settings.volume, kintai: settings.kintai, meetings, calStatus
  });
}

/* ---------- 出勤・退勤:launchd に預ける ---------- */
const AGENTS = path.join(os.homedir(), 'Library', 'LaunchAgents');
const label = kind => `com.huyuuu.${kind}`;
const plistPath = kind => path.join(AGENTS, label(kind) + '.plist');
const run = (cmd, args) => new Promise(r => execFile(cmd, args, () => r()));
function plist(kind) {
  const [h, m] = settings[kind].split(':').map(Number);
  const days = [1, 2, 3, 4, 5].map(d =>
    `    <dict><key>Weekday</key><integer>${d}</integer><key>Hour</key><integer>${h}</integer><key>Minute</key><integer>${m}</integer></dict>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label(kind)}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${process.execPath.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</string>
    <string>--remind=${kind}</string>
  </array>
  <key>StartCalendarInterval</key>
  <array>
${days}
  </array>
</dict>
</plist>
`;
}
async function installAgents() {
  if (process.platform !== 'darwin' || !app.isPackaged) return;
  fs.mkdirSync(AGENTS, { recursive: true });
  const uid = process.getuid();
  // 旧名(LionBuddy)の予約が残っていたら外す
  for (const k of ['in', 'out']) {
    await run('/bin/launchctl', ['bootout', `gui/${uid}/com.lionbuddy.${k}`]);
    try { fs.unlinkSync(path.join(AGENTS, `com.lionbuddy.${k}.plist`)); } catch (e) {}
  }
  for (const kind of ['in', 'out']) {
    await run('/bin/launchctl', ['bootout', `gui/${uid}/${label(kind)}`]);   // いったん外す
    if (settings.kintai[kind]) {                                               // 使う設定なら入れ直す
      fs.writeFileSync(plistPath(kind), plist(kind));
      await run('/bin/launchctl', ['bootstrap', `gui/${uid}`, plistPath(kind)]);
    } else {
      try { fs.unlinkSync(plistPath(kind)); } catch (e) {}
    }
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
function nextOf(r, now = new Date()) {
  if (r.daily) {
    const t = at(r.time, now);
    if (t <= now) t.setDate(t.getDate() + 1);
    return t;
  }
  const t = at(r.time, new Date(r.date + 'T00:00:00'));
  return t > now ? t : null;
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
  if (!r.daily) { settings.reminders = settings.reminders.filter(x => x.id !== id); save(); pushState(); }
  scheduleReminders();
}

/* ---------- 会議:カレンダーを読んで、始まる少し前に知らせる ---------- */
let meetings = [], calStatus = '';
const firedMeet = new Set();
async function refreshCalendar() {
  if (!settings.icsUrl) { meetings = []; calStatus = ''; pushState(); clearTimers('meet:'); return; }
  try {
    meetings = await fetchToday(settings.icsUrl);
    calStatus = `今日の予定 ${meetings.length}件 読み込み済み(${new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })})`;
  } catch (e) {
    calStatus = '読み込みエラー:' + e.message;
  }
  scheduleMeetings(); pushState();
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
    kind: 'meet', title: '📅 まもなく会議です', text: `${hm} ${m.title}`, link: m.link,
    ok: m.link ? 'Meetに入る 🎥' : 'OK'
  });
}

/* ---------- 表示 ---------- */
let pauseTimer = null;
const heldKintai = new Set();
function paused() { return settings.pausedUntil > Date.now(); }
function show(payload) {
  if (paused() && !payload.test) {                                   // 止めている間は出さない(出勤・退勤は再開したときに出す)
    if (payload.kind === 'in' || payload.kind === 'out') heldKintai.add(payload.kind);
    return;
  }
  current = payload;
  win.showInactive();   // 今開いている画面から集中を奪わない
  send('remind', payload);
}
function dismiss() { current = null; }
function schedulePause() {
  clearTimeout(pauseTimer);
  if (!paused()) return;
  pauseTimer = setTimeout(() => { settings.pausedUntil = 0; save(); pushState(); for (const k of heldKintai) remindKintai(k); heldKintai.clear(); }, settings.pausedUntil - Date.now() + 500);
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
    alwaysOnTop: true, hasShadow: false, skipTaskbar: true,
    acceptFirstMouse: true, focusable: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.setAlwaysOnTop(true, 'floating');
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
    if (launchKind && isOff()) { app.quit(); return; }              // 祝日の自動起動は何も出さずに終わる
    pushState();
    if (startShown) setLion(true);
    if (!settings.welcomed) send('open-panel');
    if (launchKind) remindKintai(launchKind);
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
  if (p.kind === 'meet' && p.link && /^https:\/\/meet\.google\.com\/[a-z-]+$/i.test(p.link)) shell.openExternal(p.link);
  if (p.kind === 'meet') dismiss(); else setTimeout(() => { dismiss(); restoreFocus(); }, 1400);   // 喜ぶのを見せてから戻る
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
  save(); installAgents(); pushState();
});
ipcMain.on('add-reminder', (_e, r) => {
  if (!/^\d\d:\d\d$/.test(r.time) || !r.text) return;
  const item = { id: Date.now(), time: r.time, text: String(r.text).slice(0, 80), daily: !!r.daily, date: null };
  if (!item.daily) {
    const t = at(item.time); if (t <= new Date()) t.setDate(t.getDate() + 1);   // 過ぎた時刻なら明日
    item.date = t.toLocaleDateString('sv-SE');
  }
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
  const mins = a => Array.isArray(a) ? [...new Set(a.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 180))].sort((x, y) => x - y).slice(0, 6) : null;
  if (mins(p.leads)) settings.leads = mins(p.leads).slice(0, 3);
  if (mins(p.leadCustom)) settings.leadCustom = mins(p.leadCustom);
  if (typeof p.skipHoliday === 'boolean') settings.skipHoliday = p.skipHoliday;
  if (typeof p.welcomed === 'boolean') settings.welcomed = p.welcomed;
  if (typeof p.autoLaunch === 'boolean') { settings.autoLaunch = p.autoLaunch; if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: p.autoLaunch }); }
  if (typeof p.clockBubble === 'boolean') settings.clockBubble = p.clockBubble;
  if ([0.5, 0.65, 0.8, 1].includes(p.scale)) { settings.scale = p.scale; applySize(); }
  if (typeof p.mute === 'boolean') settings.mute = p.mute;
  if (Number.isFinite(p.volume)) settings.volume = Math.max(0, Math.min(100, Math.round(p.volume)));
  if (p.kintai) {
    for (const k of ['in', 'out']) if (typeof p.kintai[k] === 'boolean') settings.kintai[k] = p.kintai[k];
    installAgents();
  }
  if (p.sounds && typeof p.sounds === 'object') {
    for (const k of ['timer', 'remind', 'meet']) if (typeof p.sounds[k] === 'string' && SOUND_OK.test(p.sounds[k])) settings.sounds[k] = p.sounds[k];
  }
  save(); scheduleMeetings(); pushState();
});
ipcMain.on('pause', (_e, min) => {
  min = Number(min); if (!Number.isFinite(min)) return;
  settings.pausedUntil = min > 0 ? Date.now() + Math.min(min, 480) * 60e3 : 0;
  heldKintai.clear(); if (min > 0) dismiss();
  save(); schedulePause(); pushState();
  if (!min) for (const k of ['in', 'out']) { /* 再開しても過去の分はもう一度出さない */ }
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
  if (kind === 'meet') show({ kind: 'meet', title: '📅 まもなく会議です', text: 'テスト会議', link: null, ok: 'OK', test: true });
});
ipcMain.on('quit', () => app.quit());

app.on('second-instance', (_e, argv, _cwd, data) => {
  const kind = (data && data.remind) || remindArg(argv);
  if (kind) remindKintai(kind); else win.show();
});

/* ---------- メニューバー ---------- */
function buildMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'パネルを開く', click: () => { win.show(); send('open-panel'); } },
    { label: '1時間、お知らせを止める', click: () => { settings.pausedUntil = Date.now() + 3600e3; heldKintai.clear(); dismiss(); save(); schedulePause(); pushState(); } },
    { label: 'お知らせを再開する', click: () => { settings.pausedUntil = 0; save(); schedulePause(); pushState(); } },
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
    app.setLoginItemSettings({ openAtLogin: !!settings.autoLaunch });   // ログイン時の自動起動は設定で選ぶ
  }
  createWindow(true);
  let lastCur = '';
  setInterval(() => {                                           // カーソルの位置をキャラに伝える(目で追うため)
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    const p = screen.getCursorScreenPoint(), b = win.getBounds(), k = Math.round(p.x - b.x) + ',' + Math.round(p.y - b.y);
    if (k !== lastCur) { lastCur = k; send('cursor', { x: p.x - b.x, y: p.y - b.y }); }
  }, 60);
  installAgents();
  schedulePause();
  scheduleReminders();
  setInterval(refreshCalendar, 10 * 60e3);                        // 予定の追加・変更を10分ごとに確認

  powerMonitor.on('suspend', () => { sleptAt = Date.now(); });
  powerMonitor.on('resume', () => {
    // 寝ている間に過ぎたリマインド(30分以内)を拾う
    const now = Date.now();
    if (sleptAt) for (const r of settings.reminders) {
      const t = at(r.time).getTime();
      const dayOk = r.daily || r.date === today();
      if (dayOk && t > sleptAt && t <= now && now - t < 30 * 60e3) fireReminder(r.id);
    }
    sleptAt = null;
    scheduleReminders(); refreshCalendar();
  });

  const icon = nativeImage.createFromPath(path.join(__dirname, 'tray.png'));
  tray = new Tray(icon.resize({ width: 18, height: 18 }));
  tray.setToolTip('Huyuuu');
  buildMenu();
});

app.on('window-all-closed', () => app.quit());
