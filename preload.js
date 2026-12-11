const { contextBridge, ipcRenderer } = require('electron');
const send = (ch, ...a) => ipcRenderer.send(ch, ...a);
const on = (ch, fn) => ipcRenderer.on(ch, (_e, d) => fn(d));
contextBridge.exposeInMainWorld('lion', {
  moveBy: (dx, dy) => send('move-by', dx, dy),
  size: m => send('size', m),
  resizePanel: (w, h, ax, ay) => send('resize-panel', w, h, ax, ay),
  savePanel: () => send('save-panel'),
  ok: () => send('ok'),
  snooze: () => send('snooze'),
  closeRemind: () => send('close-remind'),
  setTimes: t => send('set-times', t),
  addReminder: r => send('add-reminder', r),
  deleteReminder: id => send('delete-reminder', id),
  setIcs: u => send('set-ics', u),
  setPref: p => send('set-pref', p),
  refreshCal: () => send('refresh-cal'),
  openUrl: u => send('open-url', u),
  test: k => send('test', k),
  playMac: n => send('play-mac', n),
  quit: () => send('quit'),
  pause: m => send('pause', m),
  setTray: u => send('set-tray', u),
  onState: fn => on('state', fn),
  onRemind: fn => on('remind', fn),
  onCursor: fn => on('cursor', fn),
  onOpenPanel: fn => on('open-panel', fn),
});
