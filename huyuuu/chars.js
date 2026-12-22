/* キャラクター(組み込み+自分の画像)と色テーマ */
(function () {
  const $ = id => document.getElementById(id);
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } };

  /* ---------- 組み込みキャラ(顔のパーツは共通のclassで動く) ---------- */
  const face = (nose, mouth) => `
    <g class="eye"><ellipse cx="64" cy="70" rx="6" ry="7.5" fill="#2e2a38"/><circle cx="66" cy="67" r="2.2" fill="#fff"/></g>
    <g class="eye"><ellipse cx="96" cy="70" rx="6" ry="7.5" fill="#2e2a38"/><circle cx="98" cy="67" r="2.2" fill="#fff"/></g>
    <ellipse cx="52" cy="86" rx="7" ry="4.5" fill="#f6a7a0" opacity=".8"/><ellipse cx="108" cy="86" rx="7" ry="4.5" fill="#f6a7a0" opacity=".8"/>
    <path d="M74 82 Q80 79 86 82 Q80 90 74 82Z" fill="${nose}"/>
    <path class="mouth-n" d="M80 88 Q80 94 74 95 M80 88 Q80 94 86 95" stroke="${mouth}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse class="mouth-o" cx="80" cy="95" rx="4.5" ry="5.5" fill="#c9524a"/>
    <path class="sweat" d="M122 52 Q127 60 122 64 Q117 60 122 52Z" fill="#9fd3f5"/>
    <path class="mouth-h" d="M72 91 Q80 103 88 91Z" fill="#c9524a"/>`;
  const feet = c => `<ellipse class="foot foot-l" cx="58" cy="172" rx="12" ry="7" fill="${c}"/><ellipse class="foot foot-r" cx="102" cy="172" rx="12" ry="7" fill="${c}"/>`;

  const CHARS = {
    cat: { name: 'ねこ', svg: `
      <g class="tail"><path d="M118 150 Q156 148 148 106" stroke="#9fb0c6" stroke-width="9" fill="none" stroke-linecap="round"/></g>
      <ellipse cx="80" cy="140" rx="38" ry="32" fill="#b7c4d6"/><ellipse cx="80" cy="150" rx="22" ry="18" fill="#eef2f7"/>
      <ellipse cx="46" cy="144" rx="9" ry="15" fill="#a5b4c9" transform="rotate(14 46 144)"/><ellipse cx="114" cy="144" rx="9" ry="15" fill="#a5b4c9" transform="rotate(-14 114 144)"/>${feet('#a5b4c9')}
      <path d="M42 56 L46 14 L76 36Z" fill="#b7c4d6"/><path d="M51 46 L52 27 L67 38Z" fill="#f6a7a0"/>
      <path d="M118 56 L114 14 L84 36Z" fill="#b7c4d6"/><path d="M109 46 L108 27 L93 38Z" fill="#f6a7a0"/>
      <circle cx="80" cy="72" r="40" fill="#b7c4d6"/><path d="M80 34 L80 45 M70 36 L72 45 M90 36 L88 45" stroke="#9fb0c6" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="80" cy="90" rx="20" ry="14" fill="#eef2f7"/>${face('#e58a96', '#6b5560')}
      <path d="M32 80 L52 84 M32 90 L52 90 M128 80 L108 84 M128 90 L108 90" stroke="#8b9bb3" stroke-width="1.6" stroke-linecap="round"/>` },
    penguin: { name: 'ペンギン', svg: `
      <path class="tail" d="M112 160 L138 176 L106 174Z" fill="#26304f"/>
      <ellipse cx="80" cy="100" rx="50" ry="70" fill="#2f3b5c"/>
      <ellipse cx="80" cy="130" rx="33" ry="38" fill="#fff"/>
      <ellipse cx="30" cy="112" rx="9" ry="24" fill="#26304f" transform="rotate(18 30 112)"/><ellipse cx="130" cy="112" rx="9" ry="24" fill="#26304f" transform="rotate(-18 130 112)"/>
      <ellipse class="foot foot-l" cx="60" cy="172" rx="15" ry="7" fill="#f2a43a"/><ellipse class="foot foot-r" cx="100" cy="172" rx="15" ry="7" fill="#f2a43a"/>
      <g class="eye"><ellipse cx="62" cy="68" rx="9" ry="10" fill="#fff"/><ellipse cx="63" cy="69" rx="5.5" ry="6.5" fill="#1d2338"/><circle cx="65" cy="66" r="2" fill="#fff"/></g>
      <g class="eye"><ellipse cx="98" cy="68" rx="9" ry="10" fill="#fff"/><ellipse cx="97" cy="69" rx="5.5" ry="6.5" fill="#1d2338"/><circle cx="99" cy="66" r="2" fill="#fff"/></g>
      <ellipse cx="46" cy="86" rx="7" ry="4.5" fill="#f6a7a0" opacity=".85"/><ellipse cx="114" cy="86" rx="7" ry="4.5" fill="#f6a7a0" opacity=".85"/>
      <path d="M68 82 Q80 74 92 82 Q80 98 68 82Z" fill="#f2a43a"/>
      <path class="mouth-n" d="M80 96 Q80 100 76 101 M80 96 Q80 100 84 101" stroke="#c97a1e" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <ellipse class="mouth-o" cx="80" cy="99" rx="4" ry="5" fill="#c9524a"/>
      <path class="sweat" d="M122 44 Q127 52 122 56 Q117 52 122 44Z" fill="#9fd3f5"/>
      <path class="mouth-h" d="M72 94 Q80 106 88 94Z" fill="#c9524a"/>` },
    bear: { name: 'くま', svg: `
      <g class="tail"><circle cx="122" cy="150" r="9" fill="#a8734b"/></g>
      <ellipse cx="80" cy="140" rx="38" ry="32" fill="#c58f63"/><ellipse cx="80" cy="150" rx="22" ry="18" fill="#f1dcc3"/>
      <ellipse cx="46" cy="144" rx="9" ry="15" fill="#b07c52" transform="rotate(14 46 144)"/><ellipse cx="114" cy="144" rx="9" ry="15" fill="#b07c52" transform="rotate(-14 114 144)"/>${feet('#b07c52')}
      <circle cx="44" cy="38" r="14" fill="#c58f63"/><circle cx="44" cy="38" r="7" fill="#e9b9a4"/>
      <circle cx="116" cy="38" r="14" fill="#c58f63"/><circle cx="116" cy="38" r="7" fill="#e9b9a4"/>
      <circle cx="80" cy="72" r="40" fill="#c58f63"/>
      <ellipse cx="80" cy="90" rx="21" ry="15" fill="#f1dcc3"/>${face('#5a3a28', '#5a3a28')}` }
    ,dog: { name: 'いぬ', svg: `
      <g class="tail"><path d="M118 148 Q150 138 146 112" stroke="#d9a066" stroke-width="10" fill="none" stroke-linecap="round"/></g>
      <ellipse cx="80" cy="140" rx="38" ry="32" fill="#e3b278"/><ellipse cx="80" cy="150" rx="22" ry="18" fill="#fbf0dd"/>
      <ellipse cx="46" cy="144" rx="9" ry="15" fill="#d9a066" transform="rotate(14 46 144)"/><ellipse cx="114" cy="144" rx="9" ry="15" fill="#d9a066" transform="rotate(-14 114 144)"/>${feet('#d9a066')}
      <circle cx="80" cy="72" r="40" fill="#e3b278"/>
      <ellipse cx="100" cy="64" rx="17" ry="19" fill="#9a6a45"/>
      <ellipse cx="80" cy="90" rx="21" ry="15" fill="#fbf0dd"/>${face('#2e2a38', '#5a3a28')}
      <ellipse cx="34" cy="62" rx="12" ry="26" fill="#8a5a3a" transform="rotate(14 34 62)"/><ellipse cx="126" cy="62" rx="12" ry="26" fill="#8a5a3a" transform="rotate(-14 126 62)"/>` }
  };
  // ライオンは最初から画面にあるものを使う
  CHARS.lion = { name: 'ライオン', svg: $('lionSvg').innerHTML };
  const ORDER = ['lion', 'cat', 'dog', 'penguin', 'bear'];
  // 自分の画像は3つまで。1つ目は、前の版と同じ名前で保存してあるので、そのまま引き継がれる
  const SLOTS = { custom: '', custom2: '-2', custom3: '-3' }, CKEYS = Object.keys(SLOTS), CNAME = { custom: 'マイキャラ1', custom2: 'マイキャラ2', custom3: 'マイキャラ3' };
  const isCustom = ch => CKEYS.includes(ch);
  const kImg = sl => 'hb-img-normal' + sl, kFace = sl => 'hb-face' + sl, kTried = sl => 'hb-face-tried' + sl, kOff = sl => 'hb-blink-off' + sl;
  let editKey = isCustom(get('hb-char')) ? get('hb-char') : 'custom';      // いま設定画面で見ている枠

  /* ---------- 表示の切り替え ---------- */
  const SCENES = [['normal', 'ふだん'], ['grab', 'つかまれたとき'], ['remind', 'お知らせのとき'], ['happy', 'よろこんだとき']];
  const host = $('lion');
  let shown = '';
  const scene = () => { const c = document.body.classList;
    return c.contains('grabbed') ? 'grab' : c.contains('reminding') ? 'remind' : c.contains('happy') ? 'happy' : 'normal'; };
  let trayKey = '';
  function render() {
    const ch = get('hb-char') || 'lion';
    const tk = ch + (isCustom(ch) ? (get(kImg(SLOTS[ch])) || '').length : ''); if (tk !== trayKey && typeof pushTray === 'function') { trayKey = tk; setTimeout(pushTray, 0); }
    if (isCustom(ch) && get(kImg(SLOTS[ch]))) {
      const sl = SLOTS[ch], src = get(kImg(sl)), sig = 'img|' + ch + '|' + src.length + '|' + get(kFace(sl)) + '|' + get(kOff(sl));
      if (shown !== sig) {
        host.innerHTML = '<div class="iw"><img alt="" draggable="false"></div>'; shown = sig; host.classList.add('imgmode');
        const iw = host.querySelector('.iw'), im = iw.querySelector('img');
        im.onload = () => {
          try {                                                       // 見える部分の上端を調べる(透明な余白の分だけ、時計が遠くならないように)
            const cv = document.createElement('canvas'), W = 64, H = 64; cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
            g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data; let top = 0;
            find: for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 24) { top = y / H; break find; }
            im.dataset.top = String(top);
          } catch (e) {}
          const ar = im.naturalWidth / im.naturalHeight, box = 160 / 180;
          iw.style.width = (ar >= box ? 100 : ar / box * 100) + '%'; iw.style.height = (ar >= box ? box / ar * 100 : 100) + '%';
          let f = null; try { f = JSON.parse(get(kFace(sl)) || 'null'); } catch (x) {}
          if (f) {
            const mk = (b, cls) => {                                      // 元の絵の一部を切り出して、上に重ねる
              const box = document.createElement('div'); box.className = cls;
              box.style.cssText = `left:${(b.cx - b.w / 2) * 100}%;top:${(b.cy - b.h / 2) * 100}%;width:${b.w * 100}%;height:${b.h * 100}%`;
              const cover = document.createElement('i'); cover.style.background = `radial-gradient(closest-side, ${b.c} 62%, transparent 100%)`; box.appendChild(cover);
              if (cls === 'lid') {
                const p = document.createElement('canvas'); p.width = Math.max(2, Math.round(b.w * im.naturalWidth)); p.height = Math.max(2, Math.round(b.h * im.naturalHeight));
                p.getContext('2d').drawImage(im, (b.cx - b.w / 2) * im.naturalWidth, (b.cy - b.h / 2) * im.naturalHeight, p.width, p.height, 0, 0, p.width, p.height);
                box.appendChild(p);
              } else { const o = document.createElement('b'); box.appendChild(o); }
              iw.appendChild(box);
            };
            (f.eyes || []).forEach(e => mk(e, 'lid'));
          }
        };
        im.src = src; im.addEventListener('load', () => { if (window.placeBubble) placeBubble(); });
      }
    } else {
      const key = CHARS[ch] ? ch : 'lion', sig = key;
      if (shown !== sig) { host.innerHTML = `<svg id="lionSvg" viewBox="0 0 160 180" xmlns="http://www.w3.org/2000/svg">${CHARS[key].svg}</svg>`; shown = sig; host.classList.remove('imgmode'); }
    }
  }
  // メニューバーのアイコンも、選んだキャラクターにそろえる
  function pushTray() {
    const ch = get('hb-char') || 'lion', cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'), send = () => { try { L.setTray(cv.toDataURL('image/png')); } catch (e) {} };
    const im = new Image(); im.onerror = () => {};
    if (isCustom(ch) && get(kImg(SLOTS[ch]))) {
      im.onload = () => { const k = Math.min(64 / im.width, 64 / im.height); x.drawImage(im, (64 - im.width * k) / 2, (64 - im.height * k) / 2, im.width * k, im.height * k); send(); };
      im.src = get(kImg(SLOTS[ch]));
    } else {
      const svg = (CHARS[ch] || CHARS.lion).svg;
      im.onload = () => { const k = Math.min(64 / 160, 64 / 180); x.drawImage(im, (64 - 160 * k) / 2, (64 - 180 * k) / 2, 160 * k, 180 * k); send(); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg viewBox="0 0 160 180" xmlns="http://www.w3.org/2000/svg"><style>.mouth-o,.mouth-h,.sweat{display:none}</style>' + svg + '</svg>');
    }
  }
  new MutationObserver(render).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ---------- 設定画面:キャラクター ---------- */
  function buildChars() {
    const box = $('chars'); box.innerHTML = '';
    const cur = get('hb-char') || 'lion';
    if (isCustom(cur)) editKey = cur;
    const mk = (key, label, inner) => {
      const b = document.createElement('button'); b.className = 'charBtn' + (cur === key ? ' on' : '');
      b.innerHTML = `<span class="thumb">${inner}</span><span>${label}</span>`;
      b.onclick = () => { if (isCustom(key)) editKey = key;
        if (isCustom(key) && !get(kImg(SLOTS[key]))) { openPicker(key); return; }
        if (isCustom(key) && cur === key) { openPicker(key); return; }                // 選んでいるマイキャラを、もう一度押すと、画像をかえる画面を出す
        set('hb-char', key); render(); buildChars(); };
      if (isCustom(key) && get(kImg(SLOTS[key]))) { const x = document.createElement('span'); x.className = 'rm'; x.textContent = '×'; x.title = 'このキャラクターを外す'; x.onclick = e => { e.stopPropagation(); askRemove(key); }; b.appendChild(x); }
      box.appendChild(b);
    };
    ORDER.forEach(k => mk(k, CHARS[k].name, `<svg viewBox="0 0 160 180">${CHARS[k].svg}</svg>`));
    CKEYS.forEach(k => { const n = get(kImg(SLOTS[k])); mk(k, CNAME[k], n ? `<img src="${n}" alt="">` : '<b>＋</b>'); });
    $('customBox').style.display = (isCustom(cur) && get(kImg(SLOTS[cur]))) ? 'block' : 'none';
    buildCustom();                                                   // 選んだ枠の、画像をかえる・消す・まばたきの欄に切りかえる
  }
  /* ---------- 画像の入れかた:ファイルから選ぶ / コピーした画像を貼り付ける ---------- */
  let pickKey = null;
  const pkOpen = () => $('pickBg').classList.contains('on');
  function closePicker() { $('pickBg').classList.remove('on'); pickKey = null; }
  window.closePicker = closePicker;
  function openPicker(key) {
    pickKey = key; $('pkMsg').textContent = '「' + CNAME[key] + '」に登録する画像を、えらんでください';
    $('pkNote').style.display = 'none'; $('pkNote').textContent = ''; $('pkNote').style.color = '';
    $('pkZone').style.display = 'none'; $('pkPaste').style.display = ''; $('pkFile').style.display = '';
    $('pickBg').classList.add('on');
  }
  const dataToFile = async url => {                                   // data:URL を、ファイルの形にもどす
    const m = /^data:(image\/[a-z+.-]+);base64,(.*)$/i.exec(url); if (!m) return null;
    const bin = atob(m[2]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new File([a], 'paste.' + m[1].split('/')[1], { type: m[1] });
  };
  async function doPaste(file) {
    const key = pickKey; if (!key) return;
    try {
      if (!file) { const u = await window.lion.clipboardImage(); if (u) file = await dataToFile(u); }
    } catch (e) {}
    if (!file) { $('pkNote').style.display = ''; $('pkNote').textContent = 'コピーした画像が見つかりませんでした。画像をコピーしてから、もう一度押してください。'; $('pkNote').style.color = '#b24a3e'; return; }
    closePicker(); pick(key, file);
  }
  $('pkFile').onclick = () => {
    const key = pickKey; if (!key) return; closePicker();
    const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/png,image/jpeg,image/gif,image/webp'; f.onchange = () => pick(key, f.files[0]); f.click();
  };
  $('pkPaste').onclick = () => { $('pkPaste').style.display = 'none'; $('pkFile').style.display = 'none'; $('pkZone').style.display = ''; $('pkNote').style.display = 'none'; $('pkZone').focus(); };   // 点線の枠を出して、貼り付けを待つ
  $('pkZone').onclick = () => doPaste(null);
  $('pkNo').onclick = closePicker;
  $('pickBg').onclick = e => { if (e.target === $('pickBg')) closePicker(); };
  document.addEventListener('keydown', e => {
    if (!pkOpen()) return;
    if (e.key === 'Escape') { e.stopPropagation(); closePicker(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); doPaste(null); }
  }, true);
  document.addEventListener('paste', e => {                         // ふつうの貼り付け(⌘V)で、画像が届いたとき
    if (!pkOpen()) return;
    const it = [...(e.clipboardData ? e.clipboardData.items : [])].find(x => x.kind === 'file' && /^image\//.test(x.type));
    if (it) { e.preventDefault(); doPaste(it.getAsFile()); }
  });
  function removeSlot(key) {
    const sl = SLOTS[key]; set(kImg(sl), null); set(kFace(sl), null); set(kTried(sl), null); set(kOff(sl), null);
    if (get('hb-char') === key) set('hb-char', 'lion'); render(); buildChars();
  }
  function askRemove(key) {
    const run = () => removeSlot(key);
    if (window.askConfirm) askConfirm('「' + CNAME[key] + '」のキャラクターを、外しますか?', '登録した画像は、このアプリから消えます。あとで、別の画像を登録し直せます。', '外す', run); else run();
  }
  function buildCustom() {                                           // 選んでいるマイキャラの、ひとこと説明だけ
    $('sceneRows').innerHTML = ''; $('eyeBtns').innerHTML = '';
    const sl = SLOTS[editKey]; if (get(kImg(sl))) $('customHint').textContent = '選んでいるマイキャラを、もう一度押すと、画像をかえられます。';
  }
  // 目と口を、絵の中から自動で探す(AIは使わない。黒っぽい小さな点が左右そろって並んでいる場所を目とみなす)
  function ringColor(d, W, H, b) {                                   // 目・口のまわりの肌の色を、ちゅうおう値ではかる
    const R = [], G = [], B = [];
    for (const f of [.62, .8]) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = Math.round((b.cx + Math.cos(a) * b.w * f) * W), y = Math.round((b.cy + Math.sin(a) * b.h * f) * H);
      if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = (y * W + x) * 4;
      if (d[i + 3] > 200 && d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11 > 110) { R.push(d[i]); G.push(d[i + 1]); B.push(d[i + 2]); } }
    if (R.length < 4) return null;
    const med = a => a.sort((p, q) => p - q)[a.length >> 1];
    return `rgb(${med(R)},${med(G)},${med(B)})`;
  }
  function detectFace(img) {
    const k = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight)), W = Math.max(8, Math.round(img.naturalWidth * k)), H = Math.max(8, Math.round(img.naturalHeight * k));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, W, H);
    const d = cx.getImageData(0, 0, W, H).data, dark = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) dark[i] = d[i * 4 + 3] > 200 && d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11 < 105 ? 1 : 0;
    const seen = new Uint8Array(W * H), comps = [];
    for (let s = 0; s < W * H; s++) {
      if (!dark[s] || seen[s]) continue;
      const st = [s]; seen[s] = 1; let x0 = W, x1 = 0, y0 = H, y1 = 0, area = 0, sx = 0, sy = 0;
      while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; area++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const q of [p - 1, p + 1, p - W, p + W]) { if (q < 0 || q >= W * H || seen[q] || !dark[q]) continue; if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue; seen[q] = 1; st.push(q); } }
      comps.push({ x0, x1, y0, y1, area, cx: sx / area, cy: sy / area, bw: x1 - x0 + 1, bh: y1 - y0 + 1 });
    }
    const eyeC = comps.filter(c => c.area >= 6 && c.area <= W * H * .02 && c.bw / c.bh > .35 && c.bw / c.bh < 2.8 && c.area / (c.bw * c.bh) > .5 && c.bw < W * .25 && c.x0 > 0 && c.y0 > 0 && c.x1 < W - 1 && c.y1 < H - 1 && c.cy < H * .78);
    let best = null, bs = 1e9;
    for (let i = 0; i < eyeC.length; i++) for (let j = i + 1; j < eyeC.length; j++) {
      const a = eyeC[i], b = eyeC[j], dx = Math.abs(a.cx - b.cx), dy = Math.abs(a.cy - b.cy), r = Math.max(a.area, b.area) / Math.min(a.area, b.area);
      if (dx < W * .08 || dx > W * .65 || dy > H * .06 || r > 1.7) continue;
      const sc = Math.abs((a.cx + b.cx) / 2 / W - .5) * 3 + (a.cy + b.cy) / 2 / H * .8 + (r - 1) * .5 + dy / H * 4;
      if (sc < bs) { bs = sc; best = a.cx < b.cx ? [a, b] : [b, a]; }
    }
    if (!best) return null;
    const dist = best[1].cx - best[0].cx, mx = (best[0].cx + best[1].cx) / 2, ey = (best[0].cy + best[1].cy) / 2;
    const eyes = best.map(c => { const o = { cx: c.cx / W, cy: c.cy / H, w: c.bw * 1.5 / W, h: c.bh * 1.5 / H }; o.c = ringColor(d, W, H, o); return o; });
    if (eyes.some(e => !e.c)) return null;
    const mouth = null;                                              // 口は動かさない(目だけ)
    return { eyes, mouth };
  }
  function autoFace(say, key = editKey) {
    const sl = SLOTS[key], src = get(kImg(sl)); if (!src) return;
    set(kTried(sl), String(src.length));
    const im = new Image(); im.onload = () => {
      let f = null; try { f = detectFace(im); } catch (e) {}
      $('customHint').style.color = '';
      if (f) { set(kFace(sl), JSON.stringify(f)); }
      else { set(kFace(sl), null); }                                  // 見つからなかったときは、まばたきなしで、そのまま使う(何も出さない)
      render(); buildCustom();
    };
    im.src = src;
  }
  // 目の場所を2回タップしてもらい、そこにまぶたを重ねる(顔の自動認識はしない)
  function startEyePick(mode) {
    const sl = SLOTS[editKey], src = get(kImg(sl)); if (!src) return;
    const img = $('eyeImg'), stage = $('eyeStage'); let pts = [], phase = mode === 'mouth' ? 'mouth' : 'eyes';
    let old = null; try { old = JSON.parse(get(kFace(sl)) || 'null'); } catch (e) {}
    if (mode === 'mouth' && !(old && old.eyes)) return;
    const msg = () => { $('eyeMsg').textContent = pts.length ? '次に、右の目をタップ' : 'まず、左の目をタップ'; };
    const reset = () => { pts = []; phase = mode === 'mouth' ? 'mouth' : 'eyes'; stage.querySelectorAll('i').forEach(x => x.remove()); msg(); };
    img.src = src; reset(); document.body.classList.add('eyeing');
    $('eyeCancel').onclick = () => document.body.classList.remove('eyeing');
    $('eyeRedo').onclick = reset;
    const finish = mouthPt => {
      const W = img.naturalWidth, H = img.naturalHeight;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
      const dd = cx.getImageData(0, 0, W, H).data;
      let eyes, dist;
      if (mode === 'mouth') { eyes = old.eyes; dist = Math.abs(eyes[1].cx - eyes[0].cx) * W; }
      else { dist = Math.abs(pts[0][0] - pts[1][0]) * W; const sz = dist * .2; eyes = pts.map(([px, py]) => { const o = { cx: px, cy: py, w: sz / W, h: sz / H }; o.c = ringColor(dd, W, H, o) || '#f7c35f'; return o; }); }
      let mouth = mode === 'mouth' ? null : null;
      if (mouthPt) { const o = { cx: mouthPt[0], cy: mouthPt[1], w: dist * .5 / W, h: dist * .28 / H }; o.c = ringColor(dd, W, H, o) || '#f7c35f'; mouth = o; }
      else if (mode === 'mouth') mouth = old.mouth || null;
      set(kFace(sl), JSON.stringify({ eyes, mouth }));
      document.body.classList.remove('eyeing'); $('customHint').style.color = ''; $('customHint').textContent = '✅ 登録しました' + (mouth ? '(つかまれたときに口があきます)' : '');
      render(); buildCustom();
    };
    stage.onclick = ev => {
      const r = img.getBoundingClientRect(); if (!r.width) return;
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      const d = document.createElement('i'); d.style.left = (x * 100) + '%'; d.style.top = (y * 100) + '%'; stage.appendChild(d);
      if (phase === 'eyes') { pts.push([x, y]); if (pts.length === 2) { finish(null); return; } msg(); }
      else if (phase === 'mouth') finish([x, y]);
    };
  }
  // 背景が単色(白など)の画像は、まわりの色を透明にして白い枠を消す
  function cutBackground(c) {
    const ctx = c.getContext('2d'), W = c.width, H = c.height, d = ctx.getImageData(0, 0, W, H), p = d.data;
    const px = (x, y) => (y * W + x) * 4;
    const corners = [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]].map(([x, y]) => { const i = px(x, y); return [p[i], p[i + 1], p[i + 2], p[i + 3]]; });
    const base = corners[0];
    if (base[3] < 250) return;                                   // すでに透明な背景
    const near = (a, b, t) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < t;
    if (!corners.every(k => near(k, base, 60))) return;           // 四隅の色がそろっていなければ、背景なしとみなす
    const seen = new Uint8Array(W * H), st = [];
    const push = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const k = y * W + x; if (seen[k]) return;
      const i = k * 4; if (!near([p[i], p[i + 1], p[i + 2]], base, 75)) return; seen[k] = 1; st.push(k); };
    for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); } for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
    while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; p[k * 4 + 3] = 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
    // 切り抜きの縁の白っぽいギザギザを少し消す
    for (let k = 0; k < W * H; k++) { if (p[k * 4 + 3] === 0) continue; const x = k % W, y = (k / W) | 0;
      const edge = (x > 0 && !p[(k - 1) * 4 + 3]) || (x < W - 1 && !p[(k + 1) * 4 + 3]) || (y > 0 && !p[(k - W) * 4 + 3]) || (y < H - 1 && !p[(k + W) * 4 + 3]);
      if (edge && near([p[k * 4], p[k * 4 + 1], p[k * 4 + 2]], base, 150)) p[k * 4 + 3] = 0; }
    ctx.putImageData(d, 0, 0);
  }
  function trim(c) {
    const W = c.width, H = c.height, p = c.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return c; const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
  }
  function pick(key, file) {
    const sl = SLOTS[key];
    if (!file) return;
    const fail = m => { $('customHint').textContent = m; $('customHint').style.color = '#b24a3e'; };
    const done = url => {
      if (!set(kImg(sl), url)) return fail('画像が大きすぎて保存できませんでした。小さめの画像を選んでください');
      editKey = key; set('hb-char', key); set(kFace(sl), null); set(kTried(sl), null); set(kOff(sl), null);
      $('customHint').style.color = ''; $('customHint').textContent = '✅ 登録しました';
      render(); buildCustom(); buildChars(); autoFace(false, key);
    };
    const fr = new FileReader();
    fr.onerror = () => fail('画像を読み込めませんでした');
    fr.onload = () => {
      if (file.type === 'image/gif' && file.size < 1.5e6) return done(fr.result);   // 動くGIFはそのまま
      const im = new Image();
      im.onerror = () => fail('この画像は使えませんでした');
      im.onload = () => {
        const k = Math.min(1, 360 / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        cutBackground(c); done(trim(c).toDataURL('image/png'));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  /* ---------- 色 ---------- */
  const PRESETS = [['オレンジ', 30, 89], ['ピンク', 340, 80], ['あか', 4, 75], ['あお', 212, 78], ['みどり', 142, 52], ['むらさき', 268, 62], ['グレー', 220, 8]];
  const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
  function applyTheme(h, s) {
    const r = document.documentElement.style, hs = (S, L) => `hsl(${h},${clamp(S)}%,${L}%)`;
    r.setProperty('--ac', hs(s, 58)); r.setProperty('--ac2', hs(s * .85, 46)); r.setProperty('--bd', hs(s * .85, 74));
    r.setProperty('--bd2', hs(s * .8, 80)); r.setProperty('--soft', hs(s, 90)); r.setProperty('--bg', `hsla(${h},${clamp(s * 1.2)}%,97.5%,.97)`);
    r.setProperty('--sub', hs(s * .35, 34)); r.setProperty('--sub2', hs(s * .3, 48)); r.setProperty('--sub3', hs(s * .25, 58));
    r.setProperty('--tx', hs(s * .3, 20)); r.setProperty('--tx2', hs(s * .45, 28));
  }
  const hex2hs = hex => { let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2; let h = 0;
    if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; }
    return [h, Math.round(d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0)]; };
  function saveTheme(h, s) { set('hb-color', JSON.stringify({ h, s })); applyTheme(h, s); }
  function buildColors() {
    const box = $('swatches'); box.innerHTML = '';
    PRESETS.forEach(([n, h, s]) => { const b = document.createElement('button'); b.className = 'sw'; b.title = n;
      b.style.background = `hsl(${h},${s}%,58%)`; b.onclick = () => { saveTheme(h, s); buildColors(); }; box.appendChild(b); });
    // いちばん右の「＋」:押すとパレットが出て、好きな色を自分で決められる
    let cur = null; try { cur = JSON.parse(get('hb-color') || 'null'); } catch (e) {}
    const isPreset = !cur || PRESETS.some(([, h, s]) => h === cur.h && s === cur.s);
    const w = document.createElement('label'); w.className = 'sw plus'; w.title = '好きな色をえらぶ';
    w.style.background = isPreset ? '#fff' : `hsl(${cur.h},${cur.s}%,58%)`; w.style.color = isPreset ? 'var(--ac2)' : '#fff';
    w.innerHTML = '＋<input type="color" aria-label="好きな色をえらぶ">';
    const pick = w.querySelector('input'); pick.value = isPreset ? '#f39a3d' : hs2hex(cur.h, cur.s);
    pick.oninput = e => { const [h, s] = hex2hs(e.target.value); applyTheme(h, Math.max(s, 8)); };      // えらんでいる途中も、すぐ見た目に出す
    pick.onchange = e => { const [h, s] = hex2hs(e.target.value); saveTheme(h, Math.max(s, 8)); buildColors(); };
    box.appendChild(w);
  }
  function hs2hex(h, s) {                                           // 色相・彩度(明るさ58%)から、#rrggbb にもどす
    const S = s / 100, L = .58, k = n => (n + h / 30) % 12, a = S * Math.min(L, 1 - L), f = n => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  }

  let t = null; try { t = JSON.parse(get('hb-color') || 'null'); } catch (e) {}
  applyTheme(t ? t.h : 30, t ? t.s : 89);
  buildChars(); buildCustom(); buildColors(); render(); pushTray();
  // 前に登録した画像でまだ目を探していないものは、起動時に自動で探す
  CKEYS.forEach(k => { const sl = SLOTS[k], im = get(kImg(sl)); if (im && !get(kFace(sl)) && get(kTried(sl)) !== String(im.length)) autoFace(false, k); });
})();
