/* iCollar — interactions. Everything here is a local simulation: no data leaves the page. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  /* ---------------- language ---------------- */
  const I18N = window.ICOLLAR_I18N || { it: {}, js: { en: {}, it: {} } };
  let lang = 'en';
  const langHooks = [];
  function t(key, vars) {
    let s = (I18N.js[lang] && I18N.js[lang][key]) ?? I18N.js.en[key] ?? key;
    if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
    return s;
  }
  const dec = v => { const s = Number.isInteger(v) ? String(v) : v.toFixed(1); return lang === 'it' ? s.replace('.', ',') : s; };
  const euro = v => (lang === 'it' ? `${v.toFixed(2).replace('.', ',')} €` : `€${v.toFixed(2)}`);
  const enHTML = new Map(), enAttr = new Map();
  function applyStatic() {
    $$('[data-i18n]').forEach(el => {
      if (!enHTML.has(el)) enHTML.set(el, el.innerHTML);
      const it = I18N.it[el.dataset.i18n];
      el.innerHTML = lang === 'it' && it != null ? it : enHTML.get(el);
    });
    $$('[data-i18n-attr]').forEach(el => {
      if (!enAttr.has(el)) enAttr.set(el, {});
      const store = enAttr.get(el);
      el.dataset.i18nAttr.split(';').forEach(pair => {
        const [attr, key] = pair.split(':').map(x => x.trim());
        if (!(attr in store)) store[attr] = el.getAttribute(attr);
        const it = I18N.it[key];
        el.setAttribute(attr, lang === 'it' && it != null ? it : store[attr]);
      });
    });
  }
  function setLang(next, announce) {
    lang = next === 'it' ? 'it' : 'en';
    document.documentElement.lang = lang;
    applyStatic();
    $$('.lang-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    try { localStorage.setItem('icollar-lang', lang); } catch (_) { /* storage may be blocked */ }
    langHooks.forEach(fn => fn());
    if (announce) toast(t('lang.toast'), 1600);
  }
  $$('.lang-btn').forEach(b => b.addEventListener('click', () => { if (b.dataset.lang !== lang) setLang(b.dataset.lang, true); }));

  /* ---------------- toast ---------------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg, ms = 3200) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  /* ---------------- smooth scrolling ---------------- */
  const nav = $('#nav');
  const navH = () => nav.offsetHeight;
  const absTop = el => el.getBoundingClientRect().top + window.scrollY;
  let scrollAnim = null, pendingY = null;
  function scrollToY(y, duration = 760) {
    y = clamp(Math.round(y), 0, document.documentElement.scrollHeight - window.innerHeight);
    if (scrollAnim) cancelAnimationFrame(scrollAnim);
    if (reduceMotion) { window.scrollTo(0, y); return; }
    const start = window.scrollY, dist = y - start, t0 = performance.now();
    const d = clamp(Math.abs(dist) * 0.5, 380, duration);
    pendingY = y;
    const step = now => {
      const k = clamp((now - t0) / d, 0, 1);
      window.scrollTo(0, start + dist * easeIO(k));
      if (k < 1) scrollAnim = requestAnimationFrame(step);
      else { scrollAnim = null; pendingY = null; }
    };
    scrollAnim = requestAnimationFrame(step);
  }
  const sectionY = sec => (sec.id === 'hero' ? 0 : absTop(sec) - navH());

  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href').slice(1);
      const target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      if (a.dataset.branch) a.classList.add('visited');
      scrollToY(target.classList.contains('chapter') ? sectionY(target) : absTop(target) - navH() - 20);
    });
  });

  /* ---------------- reveal on scroll ---------------- */
  const revealEls = $$('[data-reveal]');
  const parents = new Map();
  revealEls.forEach(el => {
    const p = el.parentElement;
    const i = parents.get(p) || 0;
    el.style.setProperty('--d', `${Math.min(i, 5) * 70}ms`);
    parents.set(p, i + 1);
    if (!reduceMotion && el.getBoundingClientRect().top > window.innerHeight * 0.95) el.classList.add('pre');
  });
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); e.target.classList.remove('pre'); revealIO.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  revealEls.forEach(el => revealIO.observe(el));

  /* ---------------- why we made it: typed on click ---------------- */
  const storyEl = $('#storyText');
  const storyHint = $('#storyHint');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let STORY = t('story'), ACCENT = STORY.indexOf(t('story.accent'));
  let typed = 0, typing = null;
  function paintStory(n) {
    const shown = STORY.slice(0, n), rest = STORY.slice(n);
    const plain = shown.slice(0, Math.min(n, ACCENT)), acc = n > ACCENT ? shown.slice(ACCENT) : '';
    storyEl.innerHTML = esc(plain) + (acc ? `<span class="accent">${esc(acc)}</span>` : '') +
      (n > 0 && n < STORY.length ? '<span class="caret"></span>' : '') + `<span class="ghost">${esc(rest)}</span>`;
  }
  const storyDone = () => typed >= STORY.length;
  function typeStory() {
    storyHint.hidden = true;
    if (typing) { clearInterval(typing); typing = null; typed = STORY.length; paintStory(typed); return; }
    if (storyDone()) return;
    if (reduceMotion) { typed = STORY.length; paintStory(typed); return; }
    typing = setInterval(() => {
      typed = Math.min(STORY.length, typed + 1);
      paintStory(typed);
      if (storyDone()) { clearInterval(typing); typing = null; }
    }, 17);
  }
  langHooks.push(() => {
    const wasStarted = typed > 0 || typing;
    if (typing) { clearInterval(typing); typing = null; }
    STORY = t('story');
    ACCENT = STORY.indexOf(t('story.accent'));
    typed = wasStarted ? STORY.length : 0;
    paintStory(typed);
  });
  paintStory(0);

  /* ---------------- per-frame scroll work ---------------- */
  const bar = $('#progressBar');
  const chapters = $$('.chapter');
  const navLinks = $$('.nav-links a');
  const linked = new Set(navLinks.map(a => a.getAttribute('href').slice(1)));
  const BRANCHES = ['location', 'health', 'display'];
  const HUB = 'purpose', AFTER_HUB = 'everyday';
  let ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  function currentChapter(probeY) {
    let cur = chapters[0];
    for (const c of chapters) { const r = c.getBoundingClientRect(); if (r.top <= probeY && r.bottom > probeY) { cur = c; break; } }
    return cur;
  }
  function update() {
    ticking = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    const top = currentChapter(navH() / 2);
    nav.classList.toggle('on-dark', top.classList.contains('dark'));
    const mid = currentChapter(window.innerHeight * 0.45);
    navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#${mid.id}` && linked.has(mid.id)));
    if (BRANCHES.includes(mid.id)) { const card = $(`.purpose-card[data-branch="${mid.id}"]`); if (card) card.classList.add('visited'); }
    updatePresenterTitle();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { buildStops(); onScroll(); });

  /* ---------------- Smart ID display, light bar and flashlight ---------------- */
  const screen = $('#screen');
  const moduleEl = $('#module');
  const screenStage = $('#screenStage');
  const scrName = $('#scrName');
  const scrPill = $('#scrPill');
  const nameInput = $('#nameInput');
  const finder = $('#finder');
  const GLOW = { friendly: 'green', training: 'blue', space: 'yellow', noapproach: 'red' };
  const GLOW_COL = { green: '#5fc35a', blue: '#3d8bff', yellow: '#ffc21a', red: '#ff3b30', flash: '#ffffff', lost: '#ffffff', off: '#4a4540' };
  const disp = { msg: 'friendly', lost: false, light: true, flash: false, empty: false, tense: false };
  let finderTimers = [], idleTimer = null, finderState = null;

  function dogName() { return (nameInput.value.trim() || 'Milo'); }
  function currentGlow() {
    if (disp.empty) return 'off';
    if (disp.lost) return 'lost';
    if (disp.tense) return 'red';
    if (disp.flash) return 'flash';
    return disp.light ? GLOW[disp.msg] : 'off';
  }
  function renderDevice() {
    const g = currentGlow();
    moduleEl.dataset.glow = g === 'off' ? GLOW[disp.msg] : g;
    moduleEl.classList.toggle('light-on', g !== 'off');
    screenStage.classList.toggle('flash-on', g === 'flash');
    scrPill.textContent = disp.lost ? t('pill.lost') : disp.tense ? t('pill.tense') : t(`pill.${disp.msg}`);
    screen.dataset.msg = disp.tense ? 'noapproach' : disp.msg;
    const hl = $('#hrLight');
    hl.style.setProperty('--hl', GLOW_COL[g]);
    $('em', hl).textContent = t(`glow.${g}`) + (disp.tense ? t('auto') : '');
  }
  function wake() {
    screen.classList.remove('ambient');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (screen.dataset.view === 'home') screen.classList.add('ambient'); }, 15000);
  }
  function setView(v) {
    if (disp.empty && v !== 'off') v = 'off';
    screen.dataset.view = v;
    wake();
  }
  const displaySec = $('#display');
  displaySec.addEventListener('pointerdown', wake);
  displaySec.addEventListener('keydown', wake);
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) wake(); }), { threshold: 0.3 }).observe(screen);

  nameInput.addEventListener('input', () => {
    const n = dogName();
    scrName.textContent = n.toUpperCase();
    $('#idName').textContent = n;
  });
  $$('.screen-controls .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      disp.msg = chip.dataset.msg;
      $$('.screen-controls .chip').forEach(c => c.setAttribute('aria-checked', String(c === chip)));
      renderDevice();
      setView('home');
    });
  });
  function toggle(id, key, after) {
    $(id).addEventListener('click', e => {
      disp[key] = !disp[key];
      e.currentTarget.setAttribute('aria-pressed', String(disp[key]));
      if (after) after(disp[key]);
      renderDevice();
    });
  }
  toggle('#flashToggle', 'flash');
  toggle('#lightToggle', 'light');
  toggle('#lostToggle', 'lost', on => { screen.classList.toggle('lost', on); setView('home'); });
  toggle('#battToggle', 'empty', on => { finder.classList.remove('show'); setView(on ? 'off' : 'home'); });

  function renderFinder() {
    if (!finderState) return;
    const n = dogName();
    $('#finderTitle').textContent = t('finder.title', { n });
    $('#finderText').textContent = finderState.empty ? t('finder.empty') : t('finder.text', { n });
    const call = $('#finderCall');
    call.textContent = finderState.call === 'idle' ? t('finder.call', { n }) : finderState.call === 'calling' ? t('finder.calling') : t('finder.connected');
    call.disabled = finderState.call !== 'idle';
  }
  function finderTap() {
    finderTimers.forEach(clearTimeout); finderTimers = [];
    finder.classList.remove('show');
    if (!disp.empty) setView('nfc');
    finderTimers.push(setTimeout(() => {
      finderState = { empty: disp.empty, call: 'idle' };
      renderFinder();
      finder.classList.add('show');
      if (!disp.empty) setView('home');
    }, disp.empty ? 350 : 1100));
  }
  $('#scrNfc').addEventListener('click', e => { e.stopPropagation(); finderTap(); });
  $('#tapBtn').addEventListener('click', finderTap);
  $('#finderCall').addEventListener('click', () => {
    if (!finderState) return;
    finderState.call = 'calling'; renderFinder();
    finderTimers.push(setTimeout(() => { finderState.call = 'connected'; renderFinder(); }, 2200));
  });
  $('#finderClose').addEventListener('click', () => { finderTimers.forEach(clearTimeout); finder.classList.remove('show'); });
  screen.addEventListener('click', e => { if (screen.dataset.view === 'off' && !e.target.closest('button')) finderTap(); });
  $('#scrInfo').addEventListener('click', e => { e.stopPropagation(); setView('id'); });
  $('#scrBack').addEventListener('click', e => { e.stopPropagation(); setView('home'); });
  langHooks.push(renderDevice, renderFinder);

  /* ---------------- heart rate: automatic red light ---------------- */
  const HR_TENSE = 140;
  const mood = { bpm: 86, target: 86, motion: 'resting', hist: [], timer: null, calmTimer: null, label: 'calm' };
  for (let i = 0; i < 90; i++) mood.hist.push(85 + Math.sin(i / 2.5) * 2 + Math.random() * 2);
  const hrLine = $('#hrLine'), hrCard = $('#hrCard'), hrAlert = $('#hrAlert');
  const yOf = b => (90 - (clamp(b, 50, 190) - 50) / 140 * 90).toFixed(1);
  function drawHr() {
    const n = mood.hist.length;
    hrLine.setAttribute('points', mood.hist.map((b, i) => `${(i / (n - 1) * 300).toFixed(1)},${yOf(b)}`).join(' '));
    $('#bpm').textContent = Math.round(mood.bpm);
    hrCard.style.setProperty('--beat', `${(60 / mood.bpm).toFixed(2)}s`);
  }
  function renderMoodText() {
    $('#hrMood').textContent = t(`mood.${mood.label}`);
    $('#hrMove').textContent = t(`move.${mood.motion}`);
    hrAlert.textContent = t('hr.alert', { n: dogName() });
  }
  function hrTick() {
    mood.bpm += (mood.target - mood.bpm) * 0.09 + (Math.random() - 0.5) * 3;
    mood.hist.push(mood.bpm + (Math.random() - 0.5) * 4);
    if (mood.hist.length > 90) mood.hist.shift();
    let label = 'calm';
    if (mood.bpm > HR_TENSE && mood.motion === 'still') label = 'tense';
    else if (mood.bpm > 115 && mood.motion === 'running') label = 'excited';
    else if (mood.bpm > 105) label = mood.motion === 'still' ? 'alert' : 'settling';
    if (label !== mood.label) {
      mood.label = label;
      const tense = label === 'tense';
      hrCard.dataset.state = tense ? 'tense' : 'calm';
      hrAlert.classList.toggle('show', tense);
      renderMoodText();
      if (tense !== disp.tense) { disp.tense = tense; renderDevice(); }
    }
    drawHr();
  }
  function startHr() { if (!mood.timer) mood.timer = setInterval(hrTick, 120); }
  function stopHr() { clearInterval(mood.timer); mood.timer = null; }
  function setMood(state) {
    const T = { calm: [86, 'resting'], play: [150, 'running'], tense: [168, 'still'] }[state];
    mood.target = T[0];
    mood.motion = T[1];
    renderMoodText();
    clearTimeout(mood.calmTimer);
    if (state !== 'calm') mood.calmTimer = setTimeout(() => setMood('calm'), 11000);
    startHr();
  }
  new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? startHr() : stopHr())), { threshold: 0 }).observe(hrCard);
  $('#moodPlay').addEventListener('click', () => setMood('play'));
  $('#moodTense').addEventListener('click', () => setMood('tense'));
  $('#moodCalm').addEventListener('click', () => setMood('calm'));
  langHooks.push(renderMoodText);
  renderDevice();
  drawHr();

  /* ---------------- Follow-Me Zone simulation ---------------- */
  const map = $('#map');
  const ownerEl = $('#owner'), dogEl = $('#dog');
  const zoneFill = $('#zoneFill'), zoneRing = $('#zoneRing');
  const trailEl = $('#trail');
  const notif = $('#notif'), notifTitle = $('#notifTitle'), notifText = $('#notifText'), cueBtn = $('#cueBtn');
  const zoneStatus = $('#zoneStatus');
  const walkBtn = $('#walkBtn');
  const radiusInput = $('#radius');
  const PX_PER_M = 2.2;
  const BOUNDS = { x0: 26, x1: 274, y0: 96, y1: 440 };
  const START = { owner: { x: 150, y: 320 }, dog: { x: 172, y: 302 } };
  const sim = {
    owner: { ...START.owner }, dog: { ...START.dog },
    r: 30 * PX_PER_M, mode: 'idle', targets: [], speed: 70, inside: true, trail: [], raf: null, last: 0, notifTimer: null,
    status: 'in', btn: 'walk'
  };
  const dist = () => Math.hypot(sim.dog.x - sim.owner.x, sim.dog.y - sim.owner.y);
  function compass() {
    const dx = sim.dog.x - sim.owner.x, dy = sim.dog.y - sim.owner.y;
    const deg = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    return t('dirs')[Math.round(deg / 45) % 8];
  }
  function drawSim() {
    ownerEl.setAttribute('transform', `translate(${sim.owner.x.toFixed(1)} ${sim.owner.y.toFixed(1)})`);
    dogEl.setAttribute('transform', `translate(${sim.dog.x.toFixed(1)} ${sim.dog.y.toFixed(1)})`);
    [zoneFill, zoneRing].forEach(c => { c.setAttribute('cx', sim.owner.x); c.setAttribute('cy', sim.owner.y); c.setAttribute('r', sim.r); });
    trailEl.setAttribute('points', sim.trail.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
    $('#distLabel').textContent = `${Math.round(dist() / PX_PER_M)} m`;
  }
  function setStatus(s) {
    sim.status = s;
    zoneStatus.textContent = t(`zone.${s}`);
    zoneStatus.className = `status-pill${s === 'out' ? ' out' : s === 'back' ? ' back' : ''}`;
  }
  function showNotif(title, text, withCue) {
    clearTimeout(sim.notifTimer);
    notifTitle.textContent = title;
    notifText.textContent = text;
    cueBtn.hidden = !withCue;
    notif.classList.add('show');
  }
  function hideNotif(delay = 0) {
    clearTimeout(sim.notifTimer);
    sim.notifTimer = setTimeout(() => notif.classList.remove('show'), delay);
  }
  function setWalkBtn(mode) {
    if (mode !== 'busy') sim.btn = mode;
    if (sim.btn === 'cue') {
      walkBtn.classList.add('cue-mode');
      walkBtn.textContent = t('sim.cue');
    } else {
      walkBtn.classList.remove('cue-mode');
      walkBtn.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-play"/></svg> ${esc(t('sim.play'))}`;
    }
    walkBtn.disabled = mode === 'busy';
  }
  function checkZone() {
    const inside = dist() <= sim.r;
    if (inside === sim.inside) return;
    sim.inside = inside;
    if (!inside) {
      map.classList.add('alert');
      setStatus('out');
      const m = Math.max(Math.round(dist() / PX_PER_M), Math.round(sim.r / PX_PER_M) + 1);
      showNotif(t('notif.left', { n: dogName() }), t('notif.away', { m, dir: compass() }), true);
      const ps = $('#phoneScreen'); ps.classList.remove('buzz'); void ps.offsetWidth; ps.classList.add('buzz');
      if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) { try { navigator.vibrate([80, 60, 80]); } catch (_) { /* ignore */ } }
      if (sim.mode === 'walking' || sim.mode === 'idle') sim.mode = sim.mode === 'walking' ? 'walking-out' : 'alert';
      setWalkBtn('cue');
    } else {
      map.classList.remove('alert');
      setStatus(sim.mode === 'returning' ? 'back' : 'in');
      if (sim.mode === 'returning') {
        showNotif(t('notif.back', { n: dogName() }), t('notif.treat'), false);
        hideNotif(3600);
      } else {
        hideNotif(400);
      }
      if (sim.mode !== 'walking') setWalkBtn('walk');
    }
  }
  function escapePoint() {
    let best = null, bestD = -1;
    for (let k = 0; k < 16; k++) {
      const a = -Math.PI / 2 + 0.6 + k * (Math.PI / 8);
      const d = sim.r + 74;
      const p = { x: clamp(sim.owner.x + Math.cos(a) * d, BOUNDS.x0, BOUNDS.x1), y: clamp(sim.owner.y + Math.sin(a) * d, BOUNDS.y0, BOUNDS.y1) };
      const pd = Math.hypot(p.x - sim.owner.x, p.y - sim.owner.y);
      if (pd > bestD + 6) { best = p; bestD = pd; }
    }
    return best;
  }
  function startLoop() {
    if (sim.raf) return;
    sim.last = performance.now();
    const step = now => {
      const dt = Math.min(0.05, (now - sim.last) / 1000); sim.last = now;
      const tg = sim.targets[0];
      if (tg) {
        const dx = tg.x - sim.dog.x, dy = tg.y - sim.dog.y, d = Math.hypot(dx, dy);
        const v = (tg.speed || sim.speed) * dt;
        if (d <= v) { sim.dog.x = tg.x; sim.dog.y = tg.y; sim.targets.shift(); }
        else { sim.dog.x += dx / d * v; sim.dog.y += dy / d * v; }
        const lastP = sim.trail[sim.trail.length - 1];
        if (!lastP || Math.hypot(lastP.x - sim.dog.x, lastP.y - sim.dog.y) > 5) { sim.trail.push({ x: sim.dog.x, y: sim.dog.y }); if (sim.trail.length > 160) sim.trail.shift(); }
        checkZone();
        drawSim();
        sim.raf = requestAnimationFrame(step);
      } else {
        sim.raf = null;
        if (sim.mode === 'walking-out') sim.mode = 'alert';
        if (sim.mode === 'walking') { sim.mode = 'idle'; setWalkBtn('walk'); }
        if (sim.mode === 'returning') { sim.mode = 'idle'; setWalkBtn('walk'); checkZone(); }
      }
    };
    sim.raf = requestAnimationFrame(step);
  }
  function playWalk() {
    if (sim.mode === 'alert' || sim.mode === 'walking-out') { sendCue(); return; }
    if (sim.mode !== 'idle') return;
    const r = sim.r, o = sim.owner;
    const pt = (fx, fy) => ({ x: clamp(o.x + fx * r, BOUNDS.x0, BOUNDS.x1), y: clamp(o.y + fy * r, BOUNDS.y0, BOUNDS.y1) });
    const esc_ = escapePoint();
    sim.targets = [
      { ...pt(0.55, -0.25), speed: 60 }, { ...pt(-0.4, -0.5), speed: 60 }, { ...pt(0.15, -0.72), speed: 55 },
      { x: esc_.x, y: esc_.y, speed: 115 }
    ];
    sim.mode = 'walking';
    setWalkBtn('busy');
    startLoop();
  }
  function sendCue() {
    if (sim.inside) return;
    sim.mode = 'returning';
    setWalkBtn('busy');
    dogEl.classList.remove('cue'); void dogEl.getBBox(); dogEl.classList.add('cue');
    setTimeout(() => dogEl.classList.remove('cue'), 3400);
    showNotif(t('notif.cueSent'), t('notif.cueText', { n: dogName() }), false);
    const home = { x: clamp(sim.owner.x + 22, BOUNDS.x0, BOUNDS.x1), y: clamp(sim.owner.y - 18, BOUNDS.y0, BOUNDS.y1), speed: 130 };
    setTimeout(() => { sim.targets = [home]; startLoop(); }, 900);
  }
  function resetSim() {
    if (sim.raf) cancelAnimationFrame(sim.raf);
    sim.raf = null;
    sim.owner = { ...START.owner }; sim.dog = { ...START.dog };
    sim.targets = []; sim.trail = []; sim.mode = 'idle'; sim.inside = true;
    map.classList.remove('alert');
    setStatus('in');
    hideNotif();
    setWalkBtn('walk');
    drawSim();
  }
  walkBtn.addEventListener('click', playWalk);
  cueBtn.addEventListener('click', sendCue);
  $('#resetBtn').addEventListener('click', resetSim);
  radiusInput.addEventListener('input', () => {
    const m = +radiusInput.value;
    sim.r = m * PX_PER_M;
    $('#radiusOut').textContent = `${m} m`;
    $('#radiusLabel').textContent = `${m} m`;
    drawSim(); checkZone();
  });
  function svgPoint(evt) {
    const pt = map.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    return pt.matrixTransform(map.getScreenCTM().inverse());
  }
  let dragging = false, grab = { x: 0, y: 0 };
  ownerEl.addEventListener('pointerdown', e => {
    dragging = true;
    ownerEl.setPointerCapture(e.pointerId);
    const p = svgPoint(e);
    grab = { x: p.x - sim.owner.x, y: p.y - sim.owner.y };
    e.preventDefault();
  });
  ownerEl.addEventListener('pointermove', e => {
    if (!dragging) return;
    const p = svgPoint(e);
    sim.owner.x = clamp(p.x - grab.x, BOUNDS.x0, BOUNDS.x1);
    sim.owner.y = clamp(p.y - grab.y, BOUNDS.y0, BOUNDS.y1);
    drawSim(); checkZone();
  });
  const endDrag = () => { dragging = false; };
  ownerEl.addEventListener('pointerup', endDrag);
  ownerEl.addEventListener('pointercancel', endDrag);
  ownerEl.addEventListener('keydown', e => {
    const k = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }[e.key];
    if (!k) return;
    e.preventDefault(); e.stopPropagation();
    sim.owner.x = clamp(sim.owner.x + k[0], BOUNDS.x0, BOUNDS.x1);
    sim.owner.y = clamp(sim.owner.y + k[1], BOUNDS.y0, BOUNDS.y1);
    drawSim(); checkZone();
  });
  langHooks.push(() => { setStatus(sim.status); setWalkBtn(walkBtn.disabled ? 'busy' : sim.btn); notif.classList.remove('show'); });
  drawSim();

  /* ---------------- Wellbeing: a typical week, one day at a time ---------------- */
  const DAYS = [
    { act: 92, rest: 13.0, dist: 4.4 }, { act: 85, rest: 13.4, dist: 3.9 }, { act: 95, rest: 12.8, dist: 4.6 },
    { act: 80, rest: 13.6, dist: 3.6 }, { act: 90, rest: 13.1, dist: 4.2 }, { act: 118, rest: 12.4, dist: 6.1 },
    { act: 74, rest: 14.0, dist: 3.1 }
  ];
  const GOALS = { act: 90, rest: 13, dist: 4 };
  const BAR_MAX = 130;
  const ringC = { ring1: 2 * Math.PI * 84, ring2: 2 * Math.PI * 62, ring3: 2 * Math.PI * 40 };
  Object.entries(ringC).forEach(([id, c]) => { const el = $(`#${id}`); el.style.strokeDasharray = c.toFixed(2); el.style.strokeDashoffset = c.toFixed(2); });
  const barsEl = $('#bars');
  $('.base', barsEl).style.bottom = `${(GOALS.act / BAR_MAX * 100).toFixed(1)}%`;
  const dayLabels = $('#days');
  const barEls = DAYS.map((day, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bar';
    b.style.setProperty('--h', `${(day.act / BAR_MAX * 100).toFixed(1)}%`);
    b.addEventListener('click', () => selectDay(i));
    barsEl.appendChild(b);
    dayLabels.appendChild(document.createElement('span'));
    return b;
  });
  const fmtAct = m => `${Math.floor(m / 60)} h ${m % 60} min`;
  let dayIdx = 6, healthSeen = false;
  function selectDay(i) {
    dayIdx = (i + DAYS.length) % DAYS.length;
    const d = DAYS[dayIdx];
    const names = t('days'), shorts = t('daysShort'), notes = t('dayNotes');
    barEls.forEach((b, k) => {
      b.classList.toggle('is-sel', k === dayIdx);
      b.setAttribute('aria-pressed', String(k === dayIdx));
      b.setAttribute('aria-label', t('bar.aria', { d: names[k], m: DAYS[k].act }));
    });
    $$('span', dayLabels).forEach((s, k) => { s.textContent = shorts[k]; s.classList.toggle('is-sel', k === dayIdx); });
    $('#dayTitle').textContent = names[dayIdx];
    $('#vAct').textContent = fmtAct(d.act);
    $('#vRest').textContent = `${dec(d.rest)} h`;
    $('#vDist').textContent = `${dec(d.dist)} km`;
    $('#dayNote').textContent = notes[dayIdx];
    if (healthSeen) {
      $('#ring1').style.strokeDashoffset = (ringC.ring1 * (1 - clamp(d.act / GOALS.act, 0, 1))).toFixed(2);
      $('#ring2').style.strokeDashoffset = (ringC.ring2 * (1 - clamp(d.rest / GOALS.rest, 0, 1))).toFixed(2);
      $('#ring3').style.strokeDashoffset = (ringC.ring3 * (1 - clamp(d.dist / GOALS.dist, 0, 1))).toFixed(2);
    }
  }
  $('#dayPrev').addEventListener('click', () => selectDay(dayIdx - 1));
  $('#dayNext').addEventListener('click', () => selectDay(dayIdx + 1));
  new IntersectionObserver((es, io) => es.forEach(e => {
    if (e.isIntersecting) { healthSeen = true; selectDay(dayIdx); io.disconnect(); }
  }), { threshold: 0.3 }).observe($('.health-app'));
  langHooks.push(() => selectDay(dayIdx));

  /* ---------------- Everyday tiles ---------------- */
  new IntersectionObserver((es, io) => es.forEach(e => {
    if (e.isIntersecting) { $('.batt-big').classList.add('fill'); io.disconnect(); }
  }), { threshold: 0.5 }).observe($('.t-battery'));

  /* ---------------- Buy ---------------- */
  const form = $('#buyForm');
  const addBag = $('#addBag');
  let added = false;
  function renderBag() {
    addBag.textContent = added ? t('buy.added') : t('buy.add');
    const msg = $('#bagMsg');
    msg.textContent = added ? t('buy.addedMsg') : '';
    msg.classList.toggle('ok', added);
  }
  function updateSummary() {
    const fd = new FormData(form);
    const c = fd.get('color'), size = fd.get('size'), plan = fd.get('plan'), dogs = +fd.get('dogs') || 1;
    $$('#buyPhotos .cp').forEach(img => img.classList.toggle('is-on', img.classList.contains(`cp-${c}`)));
    screenStage.dataset.color = c;
    // 1st collar €199, 2nd 20% off, 3rd 50% off. iCollar+ is charged for every dog.
    const today = 199 + (dogs >= 2 ? 159.2 : 0) + (dogs >= 3 ? 99.5 : 0);
    const saved = 199 * dogs - today;
    $('#sumSaveRow').hidden = saved <= 0;
    $('#sumSave').textContent = euro(saved);
    const planCost = (plan === 'year' ? 59 : 5.99) * dogs;
    $('#buyCaption').textContent = `iCollar · ${t('colors')[c]} · ${size}${dogs > 1 ? t('buy.collars', { n: dogs }) : ''}`;
    $('#sumToday').textContent = euro(today);
    $('#sumPlanLabel').textContent = t(plan === 'year' ? 'buy.planYear' : 'buy.planMonth') + (dogs > 1 ? t('buy.dogs', { n: dogs }) : '');
    $('#sumPlan').textContent = `${euro(planCost)}${t(plan === 'year' ? 'per.year' : 'per.month')}`;
  }
  form.addEventListener('change', () => { added = false; updateSummary(); renderBag(); });
  form.addEventListener('submit', e => { e.preventDefault(); added = true; renderBag(); });
  langHooks.push(updateSummary, renderBag);

  /* ---------------- Film (always muted) ---------------- */
  const film = $('#film');
  const filmVideo = $('#filmVideo');
  let lastFocus = null;
  function playFilm() {
    filmVideo.muted = true;
    filmVideo.currentTime = 0;
    filmVideo.play().catch(() => {});
  }
  function openFilm() {
    lastFocus = document.activeElement;
    film.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#filmClose').focus();
    playFilm();
  }
  function closeFilm() {
    filmVideo.pause();
    film.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  filmVideo.addEventListener('timeupdate', () => {
    $('#filmBar').style.transform = `scaleX(${clamp(filmVideo.currentTime / (filmVideo.duration || 28), 0, 1)})`;
  });
  $('#playFilm').addEventListener('click', openFilm);
  $('#filmClose').addEventListener('click', closeFilm);
  $('#filmReplay').addEventListener('click', playFilm);

  /* ---------------- Presenting: click anywhere for the next part ---------------- */
  const presenter = $('#presenter');
  const presToggle = $('#presToggle');
  const presTitle = $('#presTitle');
  let presenting = true;
  let stops = [];
  function buildStops() {
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    const list = [];
    chapters.forEach(sec => {
      list.push({ y: Math.min(Math.round(sectionY(sec)), maxY), sec: sec.id });
      $$('[data-slide]', sec).forEach(el => list.push({ y: Math.min(Math.round(absTop(el) - navH() - 20), maxY), sec: sec.id }));
    });
    list.sort((a, b) => a.y - b.y);
    stops = list.filter((s, i) => i === 0 || (s.y - list[i - 1].y > 90) || (s.sec !== list[i - 1].sec && s.y > list[i - 1].y));
  }
  function currentStop() {
    const y = (pendingY ?? window.scrollY) + 30;
    let idx = 0;
    stops.forEach((s, i) => { if (s.y <= y) idx = i; });
    return idx;
  }
  const goSection = id => scrollToY(sectionY(document.getElementById(id)));
  function next(fromClick) {
    buildStops();
    const i = currentStop(), s = stops[i];
    if (s.sec === 'story' && !storyDone()) { typeStory(); return; }
    if (s.sec === HUB) {
      if (fromClick) { toast(t('hint.hub'), 2400); return; }
      goSection(AFTER_HUB); return;
    }
    if (BRANCHES.includes(s.sec)) {
      const n = stops[i + 1];
      if (n && n.sec === s.sec) scrollToY(n.y); else goSection(HUB);
      return;
    }
    let j = i + 1;
    while (j < stops.length && BRANCHES.includes(stops[j].sec)) j++;
    if (j < stops.length) scrollToY(stops[j].y);
  }
  function prev() {
    buildStops();
    const y = pendingY ?? window.scrollY;
    const i = currentStop(), s = stops[i];
    if (y > s.y + 40) { scrollToY(s.y); return; }
    if (BRANCHES.includes(s.sec)) {
      const p = stops[i - 1];
      if (p && p.sec === s.sec) scrollToY(p.y); else goSection(HUB);
      return;
    }
    let j = i - 1;
    while (j >= 0 && BRANCHES.includes(stops[j].sec)) j--;
    if (j >= 0) scrollToY(stops[j].y);
  }
  function updatePresenterTitle() {
    if (!presenting || !stops.length) return;
    presTitle.textContent = t(`title.${stops[currentStop()].sec}`);
  }
  function renderPresToggle() { $('.pt-label', presToggle).textContent = presenting ? t('pres.on') : t('pres.off'); }
  function setPresenting(on) {
    presenting = on;
    presenter.classList.toggle('on', on);
    presToggle.setAttribute('aria-pressed', String(on));
    renderPresToggle();
    if (on) { buildStops(); updatePresenterTitle(); }
    else if (!storyDone() && $('#story').getBoundingClientRect().top < window.innerHeight * 0.6) typeStory();
  }
  presToggle.addEventListener('click', () => setPresenting(!presenting));
  $('#presPrev').addEventListener('click', () => prev());
  $('#presNext').addEventListener('click', () => next(false));
  langHooks.push(renderPresToggle, () => { buildStops(); updatePresenterTitle(); });

  // a plain click on the page moves on; clicks on buttons, links and demos never do
  const INTERACTIVE = 'a, button, input, label, select, textarea, [role="button"], [role="radio"], .phone, .screen-stage, .health-app, .hr-card, .buy-panel, .buy-visual, .presenter, .nav, .film, .toast';
  let downAt = null;
  document.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY }; }, true);
  document.addEventListener('click', e => {
    if (!presenting || e.button !== 0 || !film.hidden) return;
    if (!(e.target instanceof Element) || e.target.closest(INTERACTIVE)) return;
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;
    if (String(window.getSelection() || '').trim()) return;
    next(true);
  });

  document.addEventListener('keydown', e => {
    const tgt = e.target instanceof Element ? e.target : document.body;
    if (tgt.closest('input, textarea, select, [contenteditable]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!film.hidden) { if (e.key === 'Escape') { e.preventDefault(); closeFilm(); } return; }
    const k = e.key.toLowerCase();
    if (k === 'p') { setPresenting(!presenting); return; }
    if (k === 'f') { openFilm(); return; }
    if (k === 'l') { setLang(lang === 'it' ? 'en' : 'it', true); return; }
    if (!presenting) return;
    if (['arrowright', 'arrowdown', 'pagedown', ' '].includes(k)) {
      if (k === ' ' && tgt.closest('button, [role="button"], a')) return;
      e.preventDefault(); next(false);
    } else if (['arrowleft', 'arrowup', 'pageup'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'home') { e.preventDefault(); scrollToY(0); }
  });

  // if nobody is presenting, the story types itself when it comes into view
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !presenting && !storyDone()) typeStory();
  }), { threshold: 0.5 }).observe($('#story'));

  /* ---------------- boot ---------------- */
  let startLang = 'en';
  try { startLang = localStorage.getItem('icollar-lang') || 'en'; } catch (_) { /* storage may be blocked */ }
  const urlLang = new URLSearchParams(location.search).get('lang');
  if (urlLang === 'it' || urlLang === 'en') startLang = urlLang;
  setLang(startLang, false);
  setStatus('in');
  setWalkBtn('walk');
  buildStops();
  update();
  window.addEventListener('load', () => { buildStops(); update(); });
  setTimeout(() => { if (presenting && window.scrollY < 40) toast(t('hint.start'), 3600); }, 900);
})();
