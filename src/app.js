import { Runtime } from './runtime.js';
import { ORBS } from './orbs/index.js';
import { t, setLang, applyStatic, orbText } from './i18n.js';
import { buildComponentFile, buildDemoHtml, cleanConfig, download, fileName, recordVideo, snippets, videoFormats } from './export.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const PALETTES = [
  ['#3cc8ff', '#0a4f8a', '#d8f6ff'],
  ['#ff4a12', '#7a0a00', '#ffd27a'],
  ['#9b5cff', '#5a1fd1', '#f1e6ff'],
  ['#7ff3ff', '#ff7ac8', '#b48cff'],
  ['#00e0a4', '#035e4b', '#c8ffe9'],
  ['#ffcf4a', '#8a4b00', '#fff4d1'],
  ['#ff5c8a', '#6a0f3a', '#ffd6e4'],
  ['#e8eef5', '#3b4250', '#ffffff'],
];
const SLIDERS = [
  { key: 'speed', label: 'Speed', min: 0, max: 3, step: 0.01 },
  { key: 'react', label: 'Reactivity', min: 0, max: 3, step: 0.01 },
  { key: 'glow', label: 'Glow', min: 0, max: 1, step: 0.01 },
  { key: 'detail', label: 'Detail', min: 0, max: 1, step: 0.01 },
  { key: 'scale', label: 'Size', min: 0.4, max: 1.4, step: 0.01 },
];


// ---------------------------------------------------------------- persistence
const STORE = 'ai-orbs:configs:v1';
const loadSaved = () => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } };
let saved = loadSaved();
const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* storage unavailable */ } };

// ---------------------------------------------------------------- language
applyStatic();
syncTexts();
function syncTexts() {
  $('.lede').textContent = t('lede').replace('{n}', ORBS.length);
  $('#stateList').innerHTML = Object.entries(t('stateInfo')).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}
$$('#langSeg button').forEach((b) => b.addEventListener('click', () => {
  setLang(b.dataset.lang);
  syncTexts();
  buildStates();
  buildFilters();
  syncThemeOpt();
  if (current) {
    $('#dDesc').textContent = orbText(current.card.def).description;
    buildControls();
    refreshFormats();
    markState(current.inst.state);
  }
  cards.forEach((c) => c.el.setAttribute('aria-label', `${t('open')} ${c.def.name}`));
}));

// ---------------------------------------------------------------- toast
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------------------------------------------------------------- audio
const audio = new Runtime.AudioReactor();
let source = 'sim';
const sysBtn = $('[data-src="system"]');
if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || /Mobi|Android/i.test(navigator.userAgent)) sysBtn.hidden = true;

// resting state: with a live source the orbs listen ('auto' → speak while you talk), otherwise idle
let gridState = 'idle';
const restState = () => (gridState !== 'idle' ? gridState : source === 'sim' ? 'idle' : 'auto');
const liveState = () => (source === 'sim' ? 'idle' : 'auto');

function setSourceUI(src) {
  source = src;
  $$('#sourceSeg button').forEach((b) => { const on = b.dataset.src === src; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  document.body.classList.toggle('listening', src === 'mic');
  // when listening live, grid orbs respond to your voice automatically
  for (const c of cards) if (!c.hover) c.inst.setState(restState());
  // the open orb follows too, unless the user picked a state by hand
  if (current && (current.inst.state === 'idle' || current.inst.state === 'auto')) setDetailState(liveState());
  hero.auto = src === 'sim';
  setHeroState(liveState());
}
audio.onended = () => { setSourceUI('sim'); toast(t('micEnded')); };
async function chooseSource(src) {
  try {
    if (src === 'sim') audio.disconnect();
    else if (src === 'mic') await audio.useMicrophone();
    else if (src === 'system') await audio.useSystemAudio();
    else if (src === 'file') { $('#fileInput').click(); return; }
    setSourceUI(src);
    if (src === 'mic') toast(t('micOn'));
  } catch (e) {
    const msg = e.name === 'NotAllowedError' ? t(src === 'mic' ? 'micDenied' : 'permissionDenied')
      : e.name === 'NotFoundError' || e.name === 'OverconstrainedError' ? t('noMic')
      : e.name === 'NotReadableError' ? t('micBusy')
      : e.message || t('audioFailed');
    toast(msg);
  }
}
$$('#sourceSeg button').forEach((b) => b.addEventListener('click', () => chooseSource(b.dataset.src)));
$('#fileInput').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { await audio.useFile(f); setSourceUI('file'); toast(t('playing') + ' ' + f.name); } catch (err) { toast(err.message); }
  e.target.value = '';
});

// ---------------------------------------------------------------- grid
const grid = $('#grid');
let shared;
try { shared = new Runtime.OrbRenderer(document.createElement('canvas'), { powerPreference: 'low-power' }); }
catch (e) { grid.innerHTML = '<p class="muted">' + t('noWebgl') + '</p>'; throw e; }

const cards = ORBS.map((def, i) => {
  const el = document.createElement('button');
  el.className = 'card';
  el.setAttribute('aria-label', `${t('open')} ${def.name}`);
  el.innerHTML = `<canvas></canvas><span class="name">${def.name}</span>`;
  grid.appendChild(el);
  const canvas = $('canvas', el);
  const card = { def, el, canvas, ctx: canvas.getContext('2d'), inst: new Runtime.OrbInstance(def, saved[def.id] || {}, 'intro'), visible: false, hover: false, delay: (i % 8) * 0.06, i, gap: 0 };
  card.inst.sm.intro = 0;
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { card.hover = true; card.inst.setState('speaking'); } });
  el.addEventListener('pointerleave', () => { if (card.hover) { card.hover = false; card.inst.setState(restState()); } });
  el.addEventListener('click', () => openDetail(card));
  return card;
});

const io = new IntersectionObserver((entries) => {
  for (const e of entries) { const c = cards.find((x) => x.el === e.target); if (c) c.visible = e.isIntersecting; }
});
cards.forEach((c) => io.observe(c.el));

let cardPx = 0;
function sizeCards() {
  const first = cards.find((c) => !c.el.hidden);
  if (!first) return;
  const w = first.el.clientWidth;
  const px = Math.min(Math.round(w * Math.min(window.devicePixelRatio || 1, 2)), 560);
  if (!px || px === cardPx) return;
  cardPx = px;
  for (const c of cards) { c.canvas.width = px; c.canvas.height = px; }
}
new ResizeObserver(sizeCards).observe(grid);
sizeCards();

let cat = 'all';
function buildFilters() {
  $('#catSeg').innerHTML = Object.entries(t('cats')).map(([k, v]) => `<button data-cat="${k}" aria-pressed="${k === cat}"${k === cat ? ' class="on"' : ''}>${v}</button>`).join('');
}
$('#catSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  cat = b.dataset.cat;
  buildFilters();
  for (const c of cards) c.el.hidden = cat !== 'all' && c.def.category !== cat;
});
buildFilters();
$('#gridState').addEventListener('change', (e) => { gridState = e.target.value; for (const c of cards) if (!c.hover) c.inst.setState(restState()); });

// ---------------------------------------------------------------- site theme
const root = document.documentElement;
const siteLight = () => root.dataset.theme === 'light';
function setTheme(th, save) {
  root.dataset.theme = th;
  if (save) try { localStorage.setItem('ai-orbs:theme', th); } catch { /* storage unavailable */ }
  $('meta[name="theme-color"]').content = th === 'light' ? '#f4f5f7' : '#08090b';
  // the gallery always shows the look for the page it is on, whatever the export theme is
  for (const c of cards) c.inst.lightOverride = siteLight();
  hero.inst.lightOverride = siteLight();
  setStageBg(th);
}
$('#themeBtn').addEventListener('click', () => setTheme(siteLight() ? 'dark' : 'light', true));
matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
  let own = null; try { own = localStorage.getItem('ai-orbs:theme'); } catch { /* storage unavailable */ }
  if (!own) setTheme(e.matches ? 'light' : 'dark');
});

// ---------------------------------------------------------------- hero
const HERO_ORBS = ['glass', 'abyss', 'aqua', 'iris', 'pip', 'solar', 'cluster', 'meridian', 'lattice'];
const HERO_STATES = ['idle', 'listening', 'thinking', 'speaking', 'error'];
// a short conversation, played until someone picks a state: [state, seconds]
const SCRIPT = [['idle', 2.5], ['listening', 4], ['thinking', 3.5], ['speaking', 5]];
const heroCanvas = $('#heroCanvas');
const hero = { k: 0, inst: null, auto: true, step: 0, left: SCRIPT[0][1], visible: true, gov: new Runtime.Governor(60), renderer: new Runtime.OrbRenderer(heroCanvas) };
new IntersectionObserver((e) => { hero.visible = e[e.length - 1].isIntersecting; }).observe(heroCanvas);
function setHero(k) {
  hero.k = (k + HERO_ORBS.length) % HERO_ORBS.length;
  const def = ORBS.find((o) => o.id === HERO_ORBS[hero.k]);
  const was = hero.inst ? hero.inst.state : 'idle';
  hero.inst = new Runtime.OrbInstance(def, { scale: 1.2 }, was === 'intro' ? 'idle' : was);
  hero.inst.sm.intro = 0;
  hero.inst.lightOverride = siteLight();
  $('#heroName').textContent = def.name;
  $('#heroOpen').setAttribute('aria-label', `${t('open')} ${def.name}`);
  root.style.setProperty('--orb', def.defaults.colorA);
}
function setHeroState(s) {
  hero.inst.setState(s);
  $$('#heroStates button').forEach((b) => { const on = b.dataset.state === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
$('#heroStates').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { hero.auto = false; setHeroState(b.dataset.state); } });
$('#heroNext').addEventListener('click', () => setHero(hero.k + 1));
$('#heroOpen').addEventListener('click', () => openDetail(cards.find((c) => c.def.id === HERO_ORBS[hero.k])));
$('#heroMic').addEventListener('click', () => chooseSource('mic'));
setHero(0);

// ---------------------------------------------------------------- detail
const detail = $('#detail');
const stageCanvas = $('#stageCanvas');
let stageRenderer = null;
let current = null; // { card, inst }

function buildStates() {
  const box = $('#states');
  box.innerHTML = '';
  for (const s of Runtime.STATES) {
    const b = document.createElement('button');
    b.textContent = t('states')[s]; b.dataset.state = s;
    b.addEventListener('click', () => setDetailState(s));
    box.appendChild(b);
  }
  $('#heroStates').innerHTML = HERO_STATES.map((s) => `<button data-state="${s}">${t('states')[s]}</button>`).join('');
  setHeroState(hero.inst.state);
  $('#gridState').innerHTML = ['idle', 'listening', 'thinking', 'speaking', 'transition', 'error'].map((s) => `<option value="${s}"${s === gridState ? ' selected' : ''}>${t('states')[s]}</option>`).join('');
  const vs = $('#vState');
  vs.innerHTML = Runtime.STATES.filter((s) => s !== 'auto').map((s) => `<option value="${s}">${t('states')[s]}</option>`).join('');
}
buildStates();

function markState(s) {
  $$('#states button').forEach((b) => { const on = b.dataset.state === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
function setDetailState(s) {
  if (!current) return;
  current.inst.setState(s);
  markState(s);
  if (s !== 'auto' && s !== 'intro') $('#vState').value = s;
}

let stageGov = null, introT = 0, opener = null;
function openDetail(card) {
  if (!stageRenderer) stageRenderer = new Runtime.OrbRenderer(stageCanvas);
  if (detail.hidden) { opener = document.activeElement; setStageBg(siteLight() ? 'light' : 'dark'); }
  current = { card, inst: new Runtime.OrbInstance(card.def, saved[card.def.id] || {}, 'intro') };
  current.inst.lightOverride = stageLight();
  stageGov = new Runtime.Governor(60);
  detail.hidden = false;
  $('#page').inert = true;
  document.body.style.overflow = 'hidden';
  $('#dTitle').textContent = card.def.name;
  $('#dDesc').textContent = orbText(card.def).description;
  setDetailState('intro');
  clearTimeout(introT);
  introT = setTimeout(() => { if (current && current.inst.state === 'intro') setDetailState(liveState()); }, (current.inst.config.introDuration || 1.8) * 1000 + 200);
  buildControls();
  syncThemeOpt();
  renderCode();
  refreshFormats();
  history.replaceState(null, '', '#' + card.def.id);
  if (!detail.contains(document.activeElement)) $('#closeBtn').focus();
}
function closeDetail() {
  detail.hidden = true;
  $('#page').inert = false;
  document.body.style.overflow = '';
  current = null;
  history.replaceState(null, '', location.pathname + location.search);
  if (opener) opener.focus({ preventScroll: true });
}
const stepDetail = (d) => openDetail(cards[(current.card.i + d + cards.length) % cards.length]);
$('#closeBtn').addEventListener('click', closeDetail);
$('#prevBtn').addEventListener('click', () => stepDetail(-1));
$('#nextBtn').addEventListener('click', () => stepDetail(1));
window.addEventListener('keydown', (e) => {
  if (detail.hidden) return;
  if (e.key === 'Escape') closeDetail();
  else if (/^(INPUT|SELECT|PRE)$/.test(e.target.tagName)) return;
  else if (e.key === 'ArrowLeft') stepDetail(-1);
  else if (e.key === 'ArrowRight') stepDetail(1);
});

// every orb switches to its light look on the light background
const stageLight = () => $('#stage').dataset.bg === 'light';
function setStageBg(bg) {
  $$('.stage-bg button').forEach((x) => { x.classList.toggle('on', x.dataset.bg === bg); x.setAttribute('aria-pressed', x.dataset.bg === bg); });
  $('#stage').dataset.bg = bg;
  if (current) current.inst.lightOverride = stageLight();
  $('#vBg').value = bg === 'light' ? '#ffffff' : '#000000';
}
$$('.stage-bg button').forEach((b) => b.addEventListener('click', () => setStageBg(b.dataset.bg)));

// export theme: goes into the code, and decides which look the video uses
function syncThemeOpt() {
  if (!current) return;
  const th = current.inst.config.theme || 'auto';
  $$('#themeSeg button').forEach((b) => { const on = b.dataset.themeOpt === th; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  $('#themeNote').textContent = t('themeNotes')[th];
}
$$('#themeSeg button').forEach((b) => b.addEventListener('click', () => {
  const th = b.dataset.themeOpt;
  applyConfig({ theme: th });
  if (th !== 'auto') setStageBg(th); // show what will be exported
  syncThemeOpt();
}));
const videoLight = () => {
  const th = current.inst.config.theme;
  if (th === 'light' || th === 'dark') return th === 'light';
  return $('#vAlpha').checked ? stageLight() : isLightColor($('#vBg').value);
};
const isLightColor = (hex) => { const c = Runtime.hexToRgb(hex); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.5; };

function applyConfig(partial) {
  const id = current.card.def.id;
  current.inst.setConfig(partial);
  current.card.inst.setConfig(partial);
  saved[id] = Object.assign({}, saved[id] || {}, partial);
  persist();
  renderCode();
}

function buildControls() {
  const { def } = current.card;
  const cfg = current.inst.config;
  const pal = $('#palettes');
  pal.innerHTML = '';
  const defaults = [def.defaults.colorA, def.defaults.colorB, def.defaults.colorC];
  [defaults, ...PALETTES].forEach((p, i) => {
    const b = document.createElement('button');
    b.title = i === 0 ? t('original') : t('palette') + ' ' + i;
    b.style.background = `conic-gradient(${p[0]} 0 50%, ${p[2]} 50% 75%, ${p[1]} 75%)`;
    b.addEventListener('click', () => { applyConfig({ colorA: p[0], colorB: p[1], colorC: p[2] }); syncControls(); });
    pal.appendChild(b);
  });

  const colors = $('#colors');
  colors.innerHTML = '';
  ['colorA', 'colorB', 'colorC'].forEach((key) => {
    const label = t('colors')[key];
    const l = document.createElement('label');
    l.innerHTML = `<input type="color" data-key="${key}" value="${cfg[key]}"> ${label}`;
    $('input', l).addEventListener('input', (e) => applyConfig({ [key]: e.target.value }));
    colors.appendChild(l);
  });

  const sl = $('#sliders');
  sl.innerHTML = '';
  for (const s of SLIDERS) {
    const row = document.createElement('label');
    row.className = 'slider';
    const label = s.key === 'detail' ? orbText(def).detail : t('sliders')[s.key];
    row.innerHTML = `<span>${label}</span><input type="range" data-key="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${cfg[s.key]}"><span>${(+cfg[s.key]).toFixed(2)}</span>`;
    const input = $('input', row), out = row.lastElementChild;
    input.addEventListener('input', () => { out.textContent = (+input.value).toFixed(2); applyConfig({ [s.key]: +input.value }); });
    sl.appendChild(row);
  }
}
function syncControls() {
  const cfg = current.inst.config;
  $$('#colors input, #sliders input').forEach((i) => {
    i.value = cfg[i.dataset.key];
    if (i.type === 'range') i.nextElementSibling.textContent = (+cfg[i.dataset.key]).toFixed(2);
  });
}
$('#resetBtn').addEventListener('click', () => {
  const id = current.card.def.id;
  delete saved[id]; persist();
  const fresh = Object.assign({}, Runtime.DEFAULT_CONFIG, current.card.def.defaults);
  current.inst.setConfig(fresh); current.card.inst.setConfig(fresh);
  syncControls(); syncThemeOpt(); renderCode();
});

// export: code
let codeKind = 'html';
function renderCode() {
  if (!current) return;
  $('#codeOut').textContent = snippets(current.card.def, current.inst.config, { eco: $('#eco').checked })[codeKind];
}
$('#eco').addEventListener('change', renderCode);
$$('#codeSeg button').forEach((b) => b.addEventListener('click', () => {
  codeKind = b.dataset.code;
  $$('#codeSeg button').forEach((x) => x.classList.toggle('on', x === b));
  renderCode();
}));
$$('.tabs button').forEach((b) => b.addEventListener('click', () => {
  $$('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.tab-body').forEach((x) => { x.hidden = x.dataset.body !== b.dataset.tab; });
}));
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { toast(t('clipboardBlocked')); }
}
$('#copyCode').addEventListener('click', () => copy($('#codeOut').textContent, t('snippetCopied')));
$('#copyConfig').addEventListener('click', () => copy(JSON.stringify(cleanConfig(current.inst.config), null, 2), t('configCopied')));
$('#dlComponent').addEventListener('click', () => download(fileName(current.card.def), buildComponentFile(current.card.def, current.inst.config), 'text/javascript'));
$('#dlDemo').addEventListener('click', () => download(`ai-orb-${current.card.def.id}-demo.html`, buildDemoHtml(current.card.def, current.inst.config, { eco: $('#eco').checked }), 'text/html'));

// export: video
function refreshFormats() {
  const list = videoFormats($('#vAlpha').checked);
  const sel = $('#vFormat');
  sel.innerHTML = list.map((f) => `<option value="${f.id}">${f.label}</option>`).join('') || '<option value="">' + t('unsupported') + '</option>';
  $('#recordBtn').disabled = !list.length;
  $('#vBg').disabled = $('#vAlpha').checked;
}
$('#vAlpha').addEventListener('change', refreshFormats);
$('#recordBtn').addEventListener('click', async () => {
  if (!current) return;
  const btn = $('#recordBtn'), prog = $('#vProgress');
  const def = current.card.def;
  btn.disabled = true; btn.textContent = t('recording');
  prog.hidden = false; $('i', prog).style.width = '0%';
  try {
    const { blob, ext } = await recordVideo({
      def,
      config: current.inst.config,
      state: $('#vState').value,
      duration: +$('#vDur').value,
      size: +$('#vSize').value,
      fps: +$('#vFps').value,
      format: $('#vFormat').value,
      background: $('#vBg').value,
      transparent: $('#vAlpha').checked,
      light: videoLight(),
      live: $('#vLive').checked && audio.active ? audio : null,
      onProgress: (p) => { $('i', prog).style.width = (p * 100).toFixed(1) + '%'; },
    });
    download(`ai-orb-${def.id}-${$('#vState').value}.${ext}`, blob);
    toast(t('videoReady'));
  } catch (e) {
    toast(e.message || t('recordFailed'));
  } finally {
    btn.disabled = false; btn.textContent = t('record');
    setTimeout(() => { prog.hidden = true; }, 800);
  }
});

// ---------------------------------------------------------------- loop
// Budget: 60 fps at most (also on 120 Hz screens). Cards at rest take turns, half of them per frame, so
// they run at 30 fps; the hovered card and live audio get every frame. Off-screen cards cost nothing.
let last = 0, elapsed = 0, tick = 0;
const gridGov = new Runtime.Governor(60);
const meter = $('#meterFill');
let meterV = -1;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = last ? now - last : 16;
  if (gap < 13.6) return;
  const dt = Math.min(0.1, gap / 1000);
  last = now; elapsed += dt; tick++;
  const live = audio.active ? audio.update(dt) : null;
  const lv = Math.round((live ? live.level : 0) * 50) / 50;
  if (lv !== meterV) { meterV = lv; meter.style.transform = `scaleX(${lv})`; }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (current) {
    const px = Math.round(Math.min(stageCanvas.clientWidth * dpr, 1200) * stageGov.tick(gap));
    current.inst.update(dt, live);
    if (px > 0) stageRenderer.draw(current.card.def, current.inst.u, px, px);
    return; // the page behind is paused while the detail view is open
  }
  const q = gridGov.tick(gap);
  if (hero.visible) {
    if (hero.auto && (hero.left -= dt) <= 0) {
      hero.step = (hero.step + 1) % SCRIPT.length;
      hero.left = SCRIPT[hero.step][1];
      setHeroState(SCRIPT[hero.step][0]);
    }
    hero.inst.update(dt, live);
    const px = Math.round(Math.min(heroCanvas.clientWidth * dpr, 1000) * q);
    if (px > 0) hero.renderer.draw(hero.inst.def, hero.inst.u, px, px);
  }
  if (!cardPx) return;
  const px = Math.round(cardPx * q);
  for (const c of cards) {
    if (!c.visible || elapsed < c.delay) continue;
    c.gap += dt;
    if (!live && !c.hover && (c.i + tick) % 2) continue;
    c.inst.update(Math.min(c.gap, 0.1), live);
    c.gap = 0;
    shared.draw(c.def, c.inst.u, px, px);
    c.ctx.globalCompositeOperation = 'copy';
    c.ctx.drawImage(shared.canvas, 0, 0, cardPx, cardPx);
  }
}
setTheme(root.dataset.theme);
requestAnimationFrame(frame);

// deep link: #orb-id
const deep = location.hash.slice(1);
if (deep) { const c = cards.find((x) => x.def.id === deep); if (c) openDetail(c); }
