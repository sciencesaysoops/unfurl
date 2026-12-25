{
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const still = matchMedia('(prefers-reduced-motion:reduce)');
const I = {
  back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6L6 18', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', next: 'M6 5l9 7-9 7zM19 5v14', prev: 'M18 5l-9 7 9 7zM5 5v14',
  play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', right: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14',
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const ico = (n, label, a, v = '', extra = '') => `<button class="ico" aria-label="${esc(label)}" data-a="${a}" data-v="${esc(v)}" ${extra}>${svg(n)}</button>`;
const COLORS = ['coral', 'sky', 'butter', 'lilac', 'rose'], AREAS = ['All', ...new Set(Object.values(STRETCHES).map(s => s.area))];
const tint = id => COLORS[Object.keys(STRETCHES).indexOf(id) % 5];
const thumb = id => `<span class="thumb field ${tint(id)}">${figure(id)}</span>`;

// Dates are always the phone's local day.
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const mins = s => s < 60 ? `${Math.round(s)} sec` : `${Math.round(s / 60)} min`;

function streaks() {
  const days = new Set(Store.list('s').map(s => s.day));
  let cur = 0, d = new Date();
  if (!days.has(dayKey(d))) d = shift(d, -1);
  while (days.has(dayKey(d))) { cur++; d = shift(d, -1); }
  let best = 0;
  for (const k of days) if (!days.has(dayKey(shift(fromKey(k), -1)))) { let n = 0, e = fromKey(k); while (days.has(dayKey(e))) { n++; e = shift(e, 1); } best = Math.max(best, n); }
  return { cur, best, days };
}

const norm = r => ({ ...r, items: r.items.map(x => typeof x === 'string' ? { id: x, s: 0 } : x) });
const mine = () => Store.list('r').sort((a, b) => b.id < a.id ? -1 : 1).map((r, i) => ({ ...r, color: COLORS[(i + 3) % 5], own: 1, note: 'Made by you' }));
const find = id => { const r = ROUTINES.find(r => r.id === id) || mine().find(r => r.id === id); return r && norm(r); };
const steps = r => r.items.flatMap(x => { const s = STRETCHES[x.id], sec = x.s || Store.prefs.hold; return s.both ? [{ id: x.id, sec, side: 1 }, { id: x.id, sec, side: 2, flip: true }] : [{ id: x.id, sec }]; });
const length = r => steps(r).reduce((t, s) => t + s.sec + Store.prefs.gap, 0);

const view = { tab: 'home', page: null, area: 'All', month: 0 };
let draft = null, P = null, wake = null;

const card = r => `<button class="card field ${r.color}" data-a="open" data-v="${r.id}"><h3>${esc(r.name)}</h3><p>${mins(length(r))}, ${count(r.items.length)}</p>${r.items.length ? figure(r.items[Math.min(1, r.items.length - 1)].id) : ''}</button>`;
const count = n => n === 1 ? '1 stretch' : n + ' stretches';

const PAGES = {
  home() {
    const h = new Date().getHours(), pick = find(h < 4 ? 'bed' : h < 11 ? 'wake' : h < 17 ? 'desk' : h < 20 ? 'full' : 'bed');
    const { cur, days } = streaks(), now = new Date(), mon = shift(now, -((now.getDay() + 6) % 7)), own = mine();
    return `<section class="hero field ${pick.color}"><div class="wrap"><div class="txt"><h1 tabindex="-1">${pick.name}</h1><p>${pick.note}. ${mins(length(pick))}, ${count(pick.items.length)}.</p></div>
      ${figure(pick.items[1].id)}<div class="go row"><button class="btn" data-a="start" data-v="${pick.id}">${svg('play').replace('<svg', '<svg width="20" fill="currentColor"')}Start</button><button class="btn alt" data-a="open" data-v="${pick.id}">See stretches</button></div></div></section>
      <div class="wrap"><div class="week"><div><div class="num">${cur}</div><b>day streak</b></div><div class="days">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = shift(mon, i), k = dayKey(d), on = days.has(k); return `<div class="${on ? 'on' : ''} ${k === dayKey() ? 'now' : ''}" aria-label="${d.toLocaleDateString('en', { weekday: 'long' })}${on ? ', done' : ''}">${'MTWTFSS'[i]}<i></i></div>`; }).join('')}</div></div>
      ${installHint()}
      <section class="sec" style="padding-top:4px"><h2>Routines</h2><div class="cards">${ROUTINES.map(norm).map(card).join('')}</div></section>
      <section class="sec"><header><h2>Your routines</h2>${own.length ? `<button class="link" data-a="new">New routine</button>` : ''}</header>${own.length ? `<div class="cards">${own.map(card).join('')}</div>` : `<div class="empty"><p>Pick your own stretches, order and hold times.</p><button class="btn dark-ok" data-a="new">Build a routine</button></div>`}</section></div>`;
  },
  library() {
    const list = Object.entries(STRETCHES).filter(([, s]) => view.area === 'All' || s.area === view.area);
    return `<div class="wrap" style="padding-top:calc(var(--st) + 24px)"><h1 tabindex="-1">Stretches</h1><div class="chips" style="margin-top:14px">${chips('area')}</div>
      <div class="cards" style="margin-top:12px">${list.map(([id, s]) => `<button class="card field ${tint(id)}" data-a="info" data-v="${id}"><h3>${s.name}</h3><p>${s.area}${s.both ? ', each side' : ''}</p>${figure(id)}</button>`).join('')}</div></div>`;
  },
  progress() {
    const { cur, best, days } = streaks(), all = Store.list('s').sort((a, b) => b.t - a.t), total = all.reduce((t, s) => t + s.sec, 0);
    const now = new Date(), m = new Date(now.getFullYear(), now.getMonth() + view.month, 1), pad = (m.getDay() + 6) % 7, len = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    return `<section class="top field rose"><div class="wrap"><div class="in" style="padding-top:14px;grid-template-columns:minmax(0,1fr)"><h1 tabindex="-1">Progress</h1><div class="stats"><div><div class="num">${cur}</div><span>day streak</span></div><div><div class="num">${best}</div><span>best streak</span></div><div><div class="num">${Math.round(total / 60)}</div><span>minutes held</span></div></div></div></div></section>
      <div class="wrap two"><section class="sec"><header><h2>${m.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2><div style="display:flex">${ico('back', 'Previous month', 'month', -1)}${ico('right', 'Next month', 'month', 1, view.month >= 0 ? 'disabled' : '')}</div></header>
      <div class="cal">${[...'MTWTFSS'].map(d => `<span class="hd">${d}</span>`).join('')}${'<span></span>'.repeat(pad)}${Array.from({ length: len }, (_, i) => { const k = dayKey(new Date(m.getFullYear(), m.getMonth(), i + 1)); return `<span class="${days.has(k) ? 'on' : ''} ${k === dayKey() ? 'now' : ''}">${i + 1}</span>`; }).join('')}</div></section>
      <section class="sec"><h2>Sessions</h2>${all.length ? `<ul class="list">${all.slice(0, 60).map(s => `<li><div class="grow"><b>${esc(s.name)}</b><span>${new Date(s.t).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })}, ${mins(s.sec)}, ${plural(s.n, 'hold')}</span></div>${ico('x', 'Delete session', 'delete', s.id)}</li>`).join('')}</ul>` : `<div class="empty"><p>Your finished routines will show up here.</p><button class="btn dark-ok" data-a="start" data-v="quick">Try the quick reset</button></div>`}</section></div>`;
  },
  settings() {
    const p = Store.prefs, sel = (id, list, v) => `<select class="sel" id="${id}">${list.map(n => `<option value="${n}" ${n === v ? 'selected' : ''}>${n} sec</option>`).join('')}</select>`;
    return `<div class="wrap" style="padding-top:calc(var(--st) + 24px);max-width:680px"><h1 tabindex="-1">Settings</h1><section class="sec" style="gap:0">
      <label class="set"><span>Hold time<small>For each stretch, and for each side</small></span>${sel('hold', [15, 20, 30, 45, 60, 90], p.hold)}</label>
      <label class="set"><span>Time to get into position<small>The pause before each hold</small></span>${sel('gap', [3, 5, 8, 10, 15], p.gap)}</label>
      <label class="set"><span>Sound cues<small>A chime at the start and end of each hold, and three beeps before it ends</small></span><input type="checkbox" class="sw" id="sound" ${p.sound ? 'checked' : ''}></label>
      <label class="set"><span>Play in silent mode<small>May pause music from other apps. Turn this off to stretch to your own music.</small></span><input type="checkbox" class="sw" id="loud" ${p.loud ? 'checked' : ''}></label>
      <div class="set"><span>Check the sound<small>If it is quiet, turn up the volume while it plays</small></span><button class="btn alt" data-a="test">Play</button></div>
      <label class="set"><span>Spoken cues<small>Reads out each stretch as it comes up</small></span><input type="checkbox" class="sw" id="voice" ${p.voice ? 'checked' : ''}></label></section>
      <section class="sec"><h2>Daily reminder</h2><p>In the iPhone Clock app, add an alarm, tap Repeat to choose your days, and label it Stretch.</p></section>
      <section class="sec"><h2>Backup</h2><p>Copy your history and routines as text and keep it in Notes. Paste it here to restore them or move them to another device.</p><div class="row"><button class="btn alt" data-a="copy">Copy backup</button><button class="btn alt" data-a="restore">Restore</button></div></section>
      <section class="sec"><h2>Stretch safely</h2><p>Aim for a mild pull, never pain. Move in slowly, keep breathing and do not bounce. Stop if you feel sharp pain, numbness or dizziness. If you are injured, pregnant or recovering from surgery, ask a doctor or physiotherapist first.</p></section></div>`;
  },
  routine(id) {
    const r = find(id);
    if (!r) { view.page = null; return PAGES[view.tab](); }
    return `<section class="top field ${r.color}"><div class="wrap"><div class="bar">${ico('back', 'Back', 'back')}</div><div class="in"><div style="display:grid;gap:10px;justify-items:start"><h1 tabindex="-1">${esc(r.name)}</h1><p>${r.note}. ${mins(length(r))}, ${count(r.items.length)}.</p><div class="row"><button class="btn" data-a="start" data-v="${r.id}" ${r.items.length ? '' : 'disabled'}>Start</button><button class="btn alt" data-a="edit" data-v="${r.id}">${r.own ? 'Edit' : 'Make my version'}</button></div></div></div></div></section>
      <div class="wrap"><ul class="list" style="padding-top:8px">${r.items.map(x => { const s = STRETCHES[x.id]; return `<li>${thumb(x.id)}<button class="grow" data-a="info" data-v="${x.id}" style="min-height:62px"><b>${s.name}</b><span>${x.s || Store.prefs.hold} sec${s.both ? ' each side' : ''}</span></button></li>`; }).join('')}</ul>${r.own ? `<button class="link" data-a="delete" data-v="${r.id}" style="margin-top:14px">Delete routine</button>` : ''}</div>`;
  },
  builder() {
    const d = draft, n = d.items.length;
    return `<div class="wrap" style="padding-top:calc(var(--st) + 10px)"><div class="top" style="padding:0"><div class="bar" style="margin:0 0 0 -10px">${ico('x', 'Close without saving', 'cancel')}</div></div><h1 tabindex="-1">${d.id ? 'Edit routine' : 'New routine'}</h1>
      <label style="display:block;margin-top:16px;font-weight:600">Name<input class="inp" id="rname" maxlength="40" value="${esc(d.name)}" placeholder="Sunday legs" autocomplete="off"></label>
      <div class="two"><section class="sec"><h2>${n ? `${count(n)}, ${mins(length(d))}` : 'No stretches yet'}</h2>${n ? `<ul class="list">${d.items.map((x, i) => { const s = STRETCHES[x.id]; return `<li class="bitem">${thumb(x.id)}<div class="grow" style="min-width:110px"><b>${s.name}</b>${s.both ? '<span>each side</span>' : ''}</div><div class="ctl"><select class="sel" data-i="${i}" id="hold-${i}" aria-label="Hold time for ${esc(s.name)}"><option value="0">Usual</option>${[15, 20, 30, 45, 60, 90, 120].map(v => `<option value="${v}" ${v === x.s ? 'selected' : ''}>${v} sec</option>`).join('')}</select>${ico('up', 'Move up', 'move', i + ',-1', i ? '' : 'disabled')}${ico('down', 'Move down', 'move', i + ',1', i < n - 1 ? '' : 'disabled')}${ico('x', 'Remove', 'drop', i)}</div></li>`; }).join('')}</ul>` : '<p class="soft">Tap a stretch below to add it.</p>'}</section>
      <section class="sec"><h2>Add stretches</h2><div class="chips">${chips('area')}</div><ul class="list">${Object.entries(STRETCHES).filter(([, s]) => view.area === 'All' || s.area === view.area).map(([id, s]) => `<li>${thumb(id)}<button class="grow" data-a="info" data-v="${id}" style="min-height:62px"><b>${s.name}</b><span>${s.area}</span></button>${ico('plus', 'Add ' + s.name, 'add', id)}</li>`).join('')}</ul></section></div>
      <div class="sticky"><button class="btn dark-ok" style="width:100%" data-a="save" ${n ? '' : 'disabled style="width:100%;opacity:.4"'}>Save routine</button></div></div>`;
  },
};
const chips = () => AREAS.map(a => `<button class="chip" data-a="area" data-v="${a}" aria-pressed="${a === view.area}">${a}</button>`).join('');
const standalone = () => navigator.standalone || matchMedia('(display-mode:standalone)').matches;
const installHint = () => window.top === window && !standalone() && /iPhone|iPad/.test(navigator.userAgent) ? `<div class="empty" style="margin-bottom:22px"><h3>Put Unfurl on your Home Screen</h3><p>In Safari, tap Share, then Add to Home Screen. It opens full screen and works offline.</p></div>` : '';

function render(moved) {
  if (P) return;
  document.body.className = '';
  const y = scrollY, side = app.querySelector('.chips')?.scrollLeft || 0;
  app.innerHTML = view.page ? PAGES[view.page[0]](view.page[1]) : PAGES[view.tab]();
  for (const b of document.querySelectorAll('nav button')) b.dataset.v === view.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  Figure.paintAll(app);
  if (moved) { scrollTo(0, 0); app.querySelector('h1')?.focus({ preventScroll: true }); }
  else { scrollTo(0, y); const c = app.querySelector('.chips'); if (c) c.scrollLeft = side; }
}
const show = (page, id) => { view.page = page ? [page, id] : null; render(true); };
const keepDraft = () => { try { draft ? localStorage.setItem(KEY + '.draft', JSON.stringify(draft)) : localStorage.removeItem(KEY + '.draft'); } catch {} };

let toastTimer;
function toast(text, undo) {
  const t = $('#toast'); clearTimeout(toastTimer);
  t.textContent = text; t.className = 'on';
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { undo(); t.className = ''; }; t.append(b); }
  toastTimer = setTimeout(() => { t.className = ''; }, 5000);
}
function dialog(html) { dlg.innerHTML = html; dlg.showModal(); }
const feelLine = d => d.feel ? `<span class="dot"></span>Feel it in ${d.feel}` : '';

// Sound. iPhones only let a page make sound after a tap, and mute it in silent mode unless the page asks for 'playback'.
// A sound engine that has been in the background can come back silent, so each start or resume gets a new one.
let ac;
function silence() { try { ac?.close().catch(() => {}); } catch {} ac = null; }
function unlock() {
  silence();
  if (!Store.prefs.sound) return;
  try { if (navigator.audioSession) navigator.audioSession.type = Store.prefs.loud ? 'playback' : 'ambient'; } catch {}
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {}); } catch {}
}
function tone(freq, at, dur, vol) {
  const g = ac.createGain(), t = ac.currentTime + at;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur); g.connect(ac.destination);
  for (const [m, v] of [[1, 1], [2, .3]]) { const o = ac.createOscillator(), h = ac.createGain(); o.frequency.value = freq * m; h.gain.value = v; o.connect(h).connect(g); o.start(t); o.stop(t + dur + .05); }
}
const CUES = { begin: [[523, 0, .9], [784, .16, 1.1]], count: [[880, 0, .22]], end: [[1047, 0, .7], [784, .18, .7], [523, .36, 1.3]] };
function chime(cue) { if (Store.prefs.sound && ac) try { CUES[cue].forEach(([f, at, dur]) => tone(f, at, dur, .55)); } catch {} }
function say(text) { if (!Store.prefs.voice || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = .95; speechSynthesis.speak(u); } catch {} }
async function stayAwake() { try { if (P && !document.hidden && (!wake || wake.released)) { wake = await navigator.wakeLock.request('screen'); if (!P) wake.release(); } } catch {} }

// Player
function start(r) {
  unlock();
  P = { r, steps: steps(r), i: 0, sec: 0, holds: 0, paused: false };
  document.body.className = 'playing';
  app.innerHTML = `<section class="player field ${tint(P.steps[0].id)}"><div class="pbar">${ico('x', 'End routine', 'quit')}<div class="segs">${P.steps.map(() => '<i><b></b></i>').join('')}</div></div>
    <div class="ptxt"><div class="side"></div><h1 tabindex="-1" aria-live="polite"></h1><p class="how"></p><p class="feel"></p></div><div class="stage"><canvas class="fig" aria-hidden="true"></canvas><span class="hint">Drag to turn</span></div>
    <div class="ctrl"><div class="num" role="timer"></div><div class="lbl"></div><div class="btns">${ico('prev', 'Previous stretch', 'prev')}<button class="ico main" data-a="pause"></button>${ico('next', 'Next stretch', 'next')}</div></div></section>`;
  P.ui = Object.fromEntries(['player', 'side', 'how', 'feel', 'num', 'lbl', 'main', 'hint'].map(k => [k, app.querySelector('.' + k)]));
  P.ui.h1 = app.querySelector('h1'); P.fig = new Figure.Mover(app.querySelector('.stage canvas'), { still: still.matches }); P.ui.segs = [...app.querySelectorAll('.segs b')];
  scrollTo(0, 0); P.ui.h1.focus({ preventScroll: true });
  setStep(0); stayAwake();
  P.timer = setInterval(tick, 100); requestAnimationFrame(animate);
}
function setStep(i) {
  P.i = i; const s = P.steps[i], d = STRETCHES[s.id];
  P.phase = 'prep'; P.left = P.span = Store.prefs.gap * 1000; P.last = performance.now();
  P.fig.set(s.id, s.flip); P.beep = 4;
  P.ui.player.className = 'player field ' + tint(s.id);
  P.ui.side.textContent = s.side ? (s.side === 1 ? 'First side' : 'Other side') : '';
  P.ui.h1.textContent = d.name; P.ui.how.textContent = d.how; P.ui.feel.innerHTML = feelLine(d);
  P.ui.segs.forEach((b, k) => { b.style.width = k < i ? '100%' : '0'; });
  say(s.side === 2 ? 'Switch sides' : d.name + (s.side ? ', first side' : ''));
  paintTimer();
}
function paintTimer() {
  const hold = P.phase === 'hold', n = Math.max(0, Math.ceil(P.left / 1000));
  if (P.ui.num.textContent !== String(n)) P.ui.num.textContent = n;
  // The digits stretch wider as the hold goes on.
  P.ui.num.style.fontStretch = hold ? Math.round(60 + 80 * (1 - P.left / P.span)) + '%' : '60%';
  const next = P.steps[P.i + 1], label = P.paused ? 'Paused' : hold ? (next ? 'Next: ' + (next.side === 2 ? 'other side' : STRETCHES[next.id].name) : 'Last one') : 'Get into position';
  if (P.ui.lbl.textContent !== label) P.ui.lbl.textContent = label;
  if (hold) P.ui.segs[P.i].style.width = (1 - P.left / P.span) * 100 + '%';
  const key = P.paused ? 'play' : 'pause';
  if (P.ui.main.dataset.k !== key) { P.ui.main.dataset.k = key; P.ui.main.innerHTML = svg(key); P.ui.main.setAttribute('aria-label', P.paused ? 'Resume' : 'Pause'); }
}
function tick() {
  if (!P || P.paused) return;
  const now = performance.now(), dt = Math.min(now - P.last, P.left); P.last = now;
  P.left -= dt; if (P.phase === 'hold') P.sec += dt / 1000;
  if (P.left <= 0) {
    if (P.phase === 'prep') { P.phase = 'hold'; P.left = P.span = P.steps[P.i].sec * 1000; chime('begin'); }
    else { P.holds++; chime('end'); return P.i + 1 < P.steps.length ? setStep(P.i + 1) : finish(); }
  }
  // Three beeps count down the last seconds of the hold.
  if (P.phase === 'hold') { const n = Math.ceil(P.left / 1000); if (n > 0 && n < P.beep) { P.beep = n; chime('count'); } }
  paintTimer();
}
function animate(now) {
  if (!P) return;
  P.fig.frame(now, !P.paused); if (P.fig.dragged) P.ui.hint.hidden = true;
  requestAnimationFrame(animate);
}
function pause(on) { if (!P || P.paused === on) return; P.paused = on; P.last = performance.now(); paintTimer(); if (on) { try { speechSynthesis.cancel(); } catch {} } else { unlock(); stayAwake(); } }
function stop() { clearInterval(P.timer); try { speechSynthesis.cancel(); } catch {} const p = P; P = null; wake?.release?.().catch(() => {}); wake = null; setTimeout(() => { if (!P) silence(); }, 2500); return p; }
function record(p) { const t = Date.now(); return Store.put({ id: 's-' + t, k: 's', day: dayKey(), t, name: p.r.name, sec: Math.round(p.sec), n: p.holds }); }
function finish() {
  const p = stop(); if (p.sec < 1) return render(true);
  const ok = record(p), { cur } = streaks();
  P = null; document.body.className = 'playing';
  app.innerHTML = `<section class="player field butter" style="grid-template-rows:auto minmax(0,1fr) auto"><div class="ptxt" style="padding-top:32px"><h1 tabindex="-1">Nicely done</h1><p>${mins(p.sec)} of stretching, ${plural(p.holds, 'hold')}.</p>${ok ? '' : '<p>This browser is blocking storage, so the session may not be saved.</p>'}</div><div class="stage">${figure('reach')}</div><div class="ctrl"><div class="num">${cur}</div><div class="lbl">day streak</div><div class="row" style="justify-content:center;margin-top:14px"><button class="btn" data-a="done">Done</button><button class="btn alt" data-a="again">Go again</button></div></div></section>`;
  Figure.paintAll(app); view.last = p.r; app.querySelector('h1').focus({ preventScroll: true }); setTimeout(() => say('Nicely done'), 700);
}

const ACT = {
  tab(v) { if (draft) { draft = null; keepDraft(); } view.tab = v; view.month = 0; show(); },
  open(v) { show('routine', v); }, back() { show(); },
  start(v) { const r = find(v); if (r?.items.length) start(r); },
  area(v) { view.area = v; render(); }, month(v) { view.month += +v; render(); },
  info(v) {
    const s = STRETCHES[v];
    dialog(`<div class="pic field ${tint(v)}"><canvas class="fig" aria-hidden="true"></canvas><span class="hint">Drag to turn</span></div><div class="in"><h2>${s.name}</h2>${s.feel ? `<p class="feel">${feelLine(s)}</p>` : ''}<p>${s.how}</p><p><b>Make it easier:</b> ${s.easy}</p><p class="soft">${s.area}${s.both ? ', done on each side' : ''}</p><div class="row">${draft ? `<button class="btn dark-ok" data-a="add" data-v="${v}">Add to routine</button>` : `<button class="btn dark-ok" data-a="single" data-v="${v}">Try it now</button>`}<button class="btn alt" data-a="close">Close</button></div></div>`);
    const cv = dlg.querySelector('canvas'), fig = new Figure.Mover(cv, { loop: true, still: still.matches });
    fig.set(v); requestAnimationFrame(function go(now) { if (!cv.isConnected || !dlg.open) return; fig.frame(now); requestAnimationFrame(go); });
  },
  test() { unlock(); chime('count'); setTimeout(() => chime('count'), 1000); setTimeout(() => chime('end'), 2000); toast('Playing two beeps and a chime'); },
  close() { dlg.close(); },
  single(v) { dlg.close(); start({ id: '', name: STRETCHES[v].name, items: [{ id: v, s: 0 }] }); },
  new() { draft = { id: '', name: '', items: [] }; view.area = 'All'; keepDraft(); show('builder'); },
  edit(v) { const r = find(v); draft = { id: r.own ? r.id : '', name: r.own ? r.name : 'My ' + r.name.toLowerCase(), items: r.items.map(x => ({ ...x })) }; view.area = 'All'; keepDraft(); show('builder'); },
  add(v) { if (dlg.open) dlg.close(); draft.items.push({ id: v, s: 0 }); keepDraft(); render(); toast(STRETCHES[v].name + ' added'); },
  drop(v) { const [x] = draft.items.splice(+v, 1); keepDraft(); render(); toast(STRETCHES[x.id].name + ' removed', () => { if (draft) { draft.items.splice(+v, 0, x); keepDraft(); render(); } }); },
  move(v) { const [i, d] = v.split(',').map(Number), a = draft.items; [a[i], a[i + d]] = [a[i + d], a[i]]; keepDraft(); render(); app.querySelector(`[data-a=move][data-v="${i + d},${d}"]:not(:disabled)`)?.focus({ preventScroll: true }); },
  save() { const id = draft.id || 'r-' + Date.now(), ok = Store.put({ id, k: 'r', name: draft.name.trim() || 'My routine', items: draft.items }); draft = null; keepDraft(); view.tab = 'home'; show('routine', id); toast(ok ? 'Routine saved' : 'This browser is blocking storage'); },
  cancel() { const d = draft; draft = null; keepDraft(); show(); if (d.items.length) toast('Changes discarded', () => { draft = d; keepDraft(); show('builder'); }); },
  delete(v) { const o = Store.items[v]; if (!o) return; Store.put({ ...o, del: true }); if (o.k === 'r') show(); toast(o.k === 'r' ? 'Routine deleted' : 'Session deleted', () => Store.put({ ...o, del: false })); },
  pause() { pause(!P.paused); }, next() { P.i + 1 < P.steps.length ? setStep(P.i + 1) : finish(); },
  prev() { setStep(P.phase === 'hold' && P.span - P.left > 3000 ? P.i : Math.max(0, P.i - 1)); },
  quit() {
    if (P.sec < 5) { stop(); return render(true); }
    pause(true);
    dialog(`<div class="in"><h2>End this routine?</h2><p>You have held for ${mins(P.sec)}.</p><button class="btn dark-ok" data-a="resume">Keep going</button><button class="btn alt" data-a="end">End and save</button><button class="btn alt" data-a="discard">End without saving</button></div>`);
  },
  resume() { dlg.close(); pause(false); }, end() { dlg.close(); finish(); }, discard() { dlg.close(); stop(); render(true); },
  done() { view.tab = 'home'; show(); }, again() { start(view.last); },
  async copy() { const text = JSON.stringify(Store.items); try { await navigator.clipboard.writeText(text); toast('Backup copied'); } catch { dialog(`<div class="in"><h2>Your backup</h2><p>Select all of this text and copy it.</p><textarea class="inp" id="bk" readonly>${esc(text)}</textarea><button class="btn alt" data-a="close">Close</button></div>`); $('#bk').select(); } },
  restore() { dialog(`<div class="in"><h2>Restore a backup</h2><label>Paste the backup text<textarea class="inp" id="bk"></textarea></label><p id="bkerr" role="alert"></p><button class="btn dark-ok" data-a="import">Restore</button><button class="btn alt" data-a="close">Cancel</button></div>`); },
  import() {
    let map; try { map = JSON.parse($('#bk').value); if (!map || typeof map !== 'object') throw 0; } catch { $('#bkerr').textContent = 'That text is not a complete backup. Copy it again and paste all of it.'; return; }
    const n = Store.merge(map); Store.save(); if (n) Object.keys(map).forEach(id => Store.items[id] && Store.push(Store.items[id]));
    dlg.close(); render(); toast(n ? 'Backup restored' : 'Everything in that backup is already here');
  },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a](b.dataset.v); });
document.addEventListener('input', e => { if (e.target.id === 'rname' && draft) { draft.name = e.target.value; keepDraft(); } });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.i !== undefined && draft) { draft.items[t.dataset.i].s = +t.value; keepDraft(); render(); }
  else if (['hold', 'gap', 'sound', 'loud', 'voice'].includes(t.id)) Store.put({ ...Store.prefs, [t.id]: t.type === 'checkbox' ? t.checked : +t.value });
});
document.addEventListener('keydown', e => { if (!P || dlg.open || e.target.closest('button')) return; const k = { ' ': 'pause', ArrowRight: 'next', ArrowLeft: 'prev' }[e.key]; if (k) { e.preventDefault(); ACT[k](); } });
dlg.addEventListener('close', () => { if (P && P.paused && !dlg.open) paintTimer(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
// Switching apps or locking the phone pauses the routine, so no time is lost or miscounted.
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); silence(); } else { stayAwake(); navigator.serviceWorker?.getRegistration?.().then(r => r?.update()).catch(() => {}); if (!P && !draft && !dlg.open && !document.body.classList.contains('playing')) render(); } });

Store.onchange = () => { if (!P && !draft && !document.body.classList.contains('playing') && !/SELECT|INPUT|TEXTAREA/.test(document.activeElement?.tagName)) render(); };
Store.load();
try { const d = JSON.parse(localStorage.getItem(KEY + '.draft')); if (d && Array.isArray(d.items)) { d.items = d.items.filter(x => Object.hasOwn(STRETCHES, x.id)); draft = d; view.page = ['builder']; } } catch {}
render(); Store.connect();
let sized; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => Figure.paintAll(), 150); });
if (window.top === window && 'serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {});
// When an update arrives, load it straight away unless a routine or draft is open.
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!P && !draft && !dlg.open) location.reload(); });
}
