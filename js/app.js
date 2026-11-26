/* iCollar — interactions. Everything here is a local simulation: no data leaves the page. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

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
  let scrollAnim = null;
  function scrollToY(y, duration = 1000) {
    y = clamp(y, 0, document.documentElement.scrollHeight - window.innerHeight);
    if (scrollAnim) cancelAnimationFrame(scrollAnim);
    if (reduceMotion) { window.scrollTo(0, y); return; }
    const start = window.scrollY, dist = y - start, t0 = performance.now();
    const d = clamp(Math.abs(dist) * 0.6, 500, duration);
    const step = now => {
      const t = clamp((now - t0) / d, 0, 1);
      window.scrollTo(0, start + dist * easeIO(t));
      if (t < 1) scrollAnim = requestAnimationFrame(step); else scrollAnim = null;
    };
    scrollAnim = requestAnimationFrame(step);
  }
  const absTop = el => el.getBoundingClientRect().top + window.scrollY;

  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href').slice(1);
      const target = id && document.getElementById(id);
      if (!target) return;
      if (target.closest('.footnotes')) return; // let footnote jumps be instant
      e.preventDefault();
      const navH = $('#nav').offsetHeight;
      const isScene = target.classList.contains('scene');
      scrollToY(absTop(target) - (isScene || id === 'hero' ? 0 : navH * 0));
    });
  });

  /* ---------------- reveal on scroll ---------------- */
  const revealEls = $$('[data-reveal]');
  const parents = new Map();
  revealEls.forEach(el => {
    const p = el.parentElement;
    const i = parents.get(p) || 0;
    el.style.setProperty('--d', `${Math.min(i, 5) * 90}ms`);
    parents.set(p, i + 1);
    if (!reduceMotion && el.getBoundingClientRect().top > window.innerHeight * 0.95) el.classList.add('pre');
  });
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        e.target.classList.remove('pre');
        revealIO.unobserve(e.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  revealEls.forEach(el => revealIO.observe(el));

  /* ---------------- story: scroll-lit words ---------------- */
  const storyText = $('#storyText');
  const words = storyText.textContent.trim().split(/\s+/);
  const accentFrom = words.indexOf('So');
  storyText.innerHTML = words.map((w, i) => `<span class="w${i >= accentFrom ? ' accent' : ''}">${w}</span>`).join(' ');
  const wordEls = $$('.w', storyText);

  /* ---------------- Milo zoom scene ---------------- */
  const milo = $('#milo');
  const miloPhoto = $('#miloPhoto');
  const miloCaps = $$('.milo-cap');
  let miloGeo = { tx: 0, ty: 0 };
  function measureMilo() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = Math.max(vw, vh * 1122 / 1402);
    const h = w * 1402 / 1122;
    miloGeo = { tx: w * (0.5 - 0.628), ty: h * (0.5 - 0.651) };
  }

  /* ---------------- per-frame scroll work ---------------- */
  const nav = $('#nav');
  const bar = $('#progressBar');
  const chapters = $$('.chapter');
  const navLinks = $$('.nav-links a');
  const linked = new Set(navLinks.map(a => a.getAttribute('href').slice(1)));
  const sceneProgress = el => {
    const r = el.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    return total > 0 ? clamp(-r.top / total, 0, 1) : 0;
  };

  let ticking = false;
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  function update() {
    ticking = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;

    // nav colour + active link
    const probe = nav.offsetHeight / 2;
    let current = chapters[0];
    for (const c of chapters) {
      const r = c.getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { current = c; break; }
    }
    nav.classList.toggle('on-dark', current.classList.contains('dark') || current.id === 'milo');
    const mid = window.innerHeight * 0.45;
    let activeIdx = -1;
    chapters.forEach((c, i) => { if (c.getBoundingClientRect().top <= mid) activeIdx = i; });
    let activeId = null;
    for (let i = activeIdx; i >= 0; i--) { if (linked.has(chapters[i].id)) { activeId = chapters[i].id; break; } }
    if (activeId === 'story' || chapters[activeIdx]?.id === 'purpose' || chapters[activeIdx]?.id === 'milo') activeId = 'story';
    navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#${activeId}`));

    // story words
    const sp = sceneProgress($('#story'));
    const lit = Math.round(clamp(sp * 1.25, 0, 1) * wordEls.length);
    wordEls.forEach((w, i) => w.classList.toggle('lit', i < lit));

    // milo zoom
    const mp = sceneProgress(milo);
    const z = easeIO(clamp((mp - 0.3) / 0.62, 0, 1));
    miloPhoto.style.setProperty('--s', (lerp(1.04, 2.7, z) + (1 - z) * mp * 0.12).toFixed(4));
    miloPhoto.style.setProperty('--tx', `${(miloGeo.tx * z).toFixed(1)}px`);
    miloPhoto.style.setProperty('--ty', `${(miloGeo.ty * z).toFixed(1)}px`);
    miloCaps.forEach(c => {
      const from = parseFloat(c.dataset.from), to = parseFloat(c.dataset.to);
      c.classList.toggle('on', mp >= from && mp < to);
    });

    updatePresenterTitle();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { measureMilo(); buildStops(); onScroll(); });

  /* ---------------- colour (shared by design, display, buy) ---------------- */
  const COLORS = { tan: 'Heritage Tan', espresso: 'Espresso', sage: 'Sage' };
  const swatches = $$('.swatch');
  function setColor(c, from) {
    if (!COLORS[c]) return;
    $$('#colorPhotos .cp, #buyPhotos .cp').forEach(img => img.classList.toggle('is-on', img.classList.contains(`cp-${c}`)));
    swatches.forEach(s => s.setAttribute('aria-checked', String(s.dataset.color === c)));
    $('#swatchName').textContent = COLORS[c];
    $('#details').dataset.color = c;
    $('#screenStage').dataset.color = c;
    if (from !== 'buy') { const r = $(`#buyForm input[name="color"][value="${c}"]`); if (r) r.checked = true; }
    updateSummary();
  }
  swatches.forEach((s, i) => {
    s.addEventListener('click', () => setColor(s.dataset.color));
    s.addEventListener('keydown', e => {
      if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
      e.preventDefault();
      const n = swatches[(i + (e.key === 'ArrowRight' ? 1 : swatches.length - 1)) % swatches.length];
      n.focus(); setColor(n.dataset.color);
    });
  });

  /* ---------------- Smart ID display ---------------- */
  const screen = $('#screen');
  const moduleEl = $('#module');
  const scrName = $('#scrName');
  const scrPill = $('#scrPill');
  const nameInput = $('#nameInput');
  const finder = $('#finder');
  const PILL = { friendly: 'Friendly', training: 'In training', space: 'Needs space', noapproach: 'Do not approach' };
  const GLOW = { friendly: 'green', training: 'yellow', space: 'yellow', noapproach: 'red' };
  const disp = { msg: 'friendly', lost: false, light: true, empty: false };
  let finderTimers = [], idleTimer = null;

  function dogName() { return (nameInput.value.trim() || 'Milo'); }
  function renderDevice() {
    scrPill.textContent = disp.lost ? "I'm lost" : PILL[disp.msg];
    moduleEl.dataset.glow = disp.lost ? 'lost' : GLOW[disp.msg];
    moduleEl.classList.toggle('light-on', disp.light && !disp.empty);
  }
  function wake() {
    screen.classList.remove('ambient');
    clearTimeout(idleTimer);
    // always-on display: after a quiet moment it drops to low power but stays readable
    idleTimer = setTimeout(() => { if (screen.dataset.view === 'home') screen.classList.add('ambient'); }, 12000);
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
    renderNight();
  });
  $$('.screen-controls .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      disp.msg = chip.dataset.msg;
      $$('.screen-controls .chip').forEach(c => c.setAttribute('aria-checked', String(c === chip)));
      screen.dataset.msg = disp.msg;
      renderDevice();
      setView('home');
    });
  });
  $('#lostToggle').addEventListener('click', e => {
    disp.lost = !disp.lost;
    e.currentTarget.setAttribute('aria-pressed', String(disp.lost));
    screen.classList.toggle('lost', disp.lost);
    renderDevice();
    setView('home');
    if (disp.lost) toast(`Lost Mode on. ${dogName()}'s screen and flashing light now ask finders to tap their phone.`);
  });
  $('#lightToggle').addEventListener('click', e => {
    disp.light = !disp.light;
    e.currentTarget.setAttribute('aria-pressed', String(disp.light));
    renderDevice();
  });
  $('#battToggle').addEventListener('click', e => {
    disp.empty = !disp.empty;
    e.currentTarget.setAttribute('aria-pressed', String(disp.empty));
    finder.classList.remove('show');
    renderDevice();
    setView(disp.empty ? 'off' : 'home');
    if (disp.empty) toast("Battery empty: the screen and light are off. Now tap a finder's phone on the collar.");
  });

  function finderTap() {
    finderTimers.forEach(clearTimeout); finderTimers = [];
    finder.classList.remove('show');
    const n = dogName();
    if (!disp.empty) setView('nfc');
    finderTimers.push(setTimeout(() => {
      $('#finderTitle').textContent = `You found ${n}!`;
      $('#finderText').textContent = disp.empty
        ? `The collar's battery is empty, but its NFC chip still works. ${n}'s owner now knows where you are.`
        : `${n}'s owner now knows where you are. Thank you for helping.`;
      const call = $('#finderCall');
      call.textContent = `Call ${n}'s owner`;
      call.disabled = false;
      finder.classList.add('show');
      if (!disp.empty) setView('home');
    }, disp.empty ? 350 : 1100));
  }
  $('#scrNfc').addEventListener('click', e => { e.stopPropagation(); finderTap(); });
  $('#tapBtn').addEventListener('click', finderTap);
  $('#finderCall').addEventListener('click', () => {
    const b = $('#finderCall');
    b.textContent = 'Calling from your phone…';
    b.disabled = true;
    finderTimers.push(setTimeout(() => { b.textContent = 'Connected'; }, 2200));
  });
  $('#finderClose').addEventListener('click', () => { finderTimers.forEach(clearTimeout); finder.classList.remove('show'); });
  screen.addEventListener('click', e => {
    if (screen.dataset.view === 'off' && !e.target.closest('button')) finderTap();
  });
  $('#scrInfo').addEventListener('click', e => { e.stopPropagation(); setView('id'); });
  $('#scrBack').addEventListener('click', e => { e.stopPropagation(); setView('home'); });
  renderDevice();

  /* ---------------- Mood light, flashlight and heart rate ---------------- */
  const nightCard = $('#nightCard');
  const showPhoto = $('#showPhoto');
  const LC = { off: '#4a4540', green: '#5fc35a', yellow: '#ffc21a', red: '#ff3b30', white: '#fffaf0' };
  const LNAME = { off: 'Off', green: 'Green', yellow: 'Yellow', red: 'Red', white: 'Flashlight' };
  const PHOTO = { off: 'off', green: 'off', red: 'off', yellow: 'yellow', white: 'white' };
  const LPILL = { green: 'Friendly', yellow: 'Needs space', red: 'Stay back' };
  const light = { mode: 'green', pill: 'green', auto: false };
  const lmBtns = $$('.lm');
  function renderNight() {
    const mode = light.auto ? 'red' : light.mode;
    if (LPILL[mode]) light.pill = mode;
    nightCard.dataset.light = mode;
    showPhoto.dataset.light = mode;
    showPhoto.style.setProperty('--lc', LC[mode]);
    $$('.sp', showPhoto).forEach(img => img.classList.toggle('is-on', img.classList.contains(`sp-${PHOTO[mode]}`)));
    nightCard.style.setProperty('--lc', LC[mode]);
    nightCard.style.setProperty('--pc', LC[light.pill]);
    $('#csoPill').textContent = LPILL[light.pill];
    $('#csoName').textContent = dogName().toUpperCase();
    lmBtns.forEach(b => b.setAttribute('aria-checked', String(b.dataset.light === light.mode)));
    const hl = $('#hrLight');
    hl.style.setProperty('--hl', LC[mode]);
    $('em', hl).textContent = light.auto ? 'Red (auto)' : LNAME[mode];
  }
  lmBtns.forEach((b, i) => {
    b.addEventListener('click', () => { light.mode = b.dataset.light; renderNight(); });
    b.addEventListener('keydown', e => {
      if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const n = lmBtns[(i + (e.key === 'ArrowDown' ? 1 : lmBtns.length - 1)) % lmBtns.length];
      n.focus(); n.click();
    });
  });
  const distInput = $('#distance');
  function renderDistance() {
    const d = +distInput.value;
    const ns = clamp(2 / d, 0.066, 1);
    nightCard.style.setProperty('--ns', ns.toFixed(3));
    nightCard.style.setProperty('--gk', Math.pow(ns, -0.62).toFixed(3));
    $('#distOut').textContent = `${d} m`;
    $('#distOut2').textContent = `${d} m`;
  }
  distInput.addEventListener('input', renderDistance);

  const HR_TENSE = 140;
  const mood = { bpm: 86, target: 86, motion: 'Resting', hist: [], timer: null, calmTimer: null, label: 'Calm' };
  for (let i = 0; i < 90; i++) mood.hist.push(85 + Math.sin(i / 2.5) * 2 + Math.random() * 2);
  const hrLine = $('#hrLine'), hrCard = $('#hrCard'), hrAlert = $('#hrAlert');
  const yOf = b => (90 - (clamp(b, 50, 190) - 50) / 140 * 90).toFixed(1);
  function drawHr() {
    const n = mood.hist.length;
    hrLine.setAttribute('points', mood.hist.map((b, i) => `${(i / (n - 1) * 300).toFixed(1)},${yOf(b)}`).join(' '));
    $('#bpm').textContent = Math.round(mood.bpm);
    hrCard.style.setProperty('--beat', `${(60 / mood.bpm).toFixed(2)}s`);
  }
  function hrTick() {
    mood.bpm += (mood.target - mood.bpm) * 0.09 + (Math.random() - 0.5) * 3;
    mood.hist.push(mood.bpm + (Math.random() - 0.5) * 4);
    if (mood.hist.length > 90) mood.hist.shift();
    let label = 'Calm';
    if (mood.bpm > HR_TENSE && mood.motion === 'Standing still') label = 'Tense';
    else if (mood.bpm > 115 && mood.motion === 'Running') label = 'Excited, playing';
    else if (mood.bpm > 105) label = mood.motion === 'Standing still' ? 'Alert' : 'Settling';
    if (label !== mood.label) {
      mood.label = label;
      $('#hrMood').textContent = label;
      const tense = label === 'Tense';
      hrCard.dataset.state = tense ? 'tense' : 'calm';
      hrAlert.textContent = `${dogName()} seems tense. The light bar turned red to keep people back, and we let you know.`;
      hrAlert.classList.toggle('show', tense);
      if (tense !== light.auto) { light.auto = tense; renderNight(); }
    }
    drawHr();
  }
  function startHr() { if (!mood.timer) mood.timer = setInterval(hrTick, 120); }
  function stopHr() { clearInterval(mood.timer); mood.timer = null; }
  function setMood(state) {
    const T = { calm: [86, 'Resting'], play: [150, 'Running'], tense: [168, 'Standing still'] }[state];
    mood.target = T[0];
    mood.motion = T[1];
    $('#hrMove').textContent = mood.motion;
    clearTimeout(mood.calmTimer);
    if (state !== 'calm') mood.calmTimer = setTimeout(() => setMood('calm'), 11000);
    startHr();
  }
  new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? startHr() : stopHr())), { threshold: 0 }).observe(hrCard);
  $('#moodPlay').addEventListener('click', () => setMood('play'));
  $('#moodTense').addEventListener('click', () => setMood('tense'));
  $('#moodCalm').addEventListener('click', () => setMood('calm'));
  renderNight();
  renderDistance();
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
    r: 30 * PX_PER_M, mode: 'idle', targets: [], speed: 70, inside: true, trail: [], raf: null, last: 0, notifTimer: null
  };

  function dist() { return Math.hypot(sim.dog.x - sim.owner.x, sim.dog.y - sim.owner.y); }
  function compass() {
    const dx = sim.dog.x - sim.owner.x, dy = sim.dog.y - sim.owner.y;
    const deg = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
  }
  function drawSim() {
    ownerEl.setAttribute('transform', `translate(${sim.owner.x.toFixed(1)} ${sim.owner.y.toFixed(1)})`);
    dogEl.setAttribute('transform', `translate(${sim.dog.x.toFixed(1)} ${sim.dog.y.toFixed(1)})`);
    [zoneFill, zoneRing].forEach(c => { c.setAttribute('cx', sim.owner.x); c.setAttribute('cy', sim.owner.y); c.setAttribute('r', sim.r); });
    trailEl.setAttribute('points', sim.trail.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
    $('#distLabel').textContent = `${Math.round(dist() / PX_PER_M)} m`;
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
    if (mode === 'cue') {
      walkBtn.classList.add('cue-mode');
      walkBtn.innerHTML = 'Send return cue';
    } else {
      walkBtn.classList.remove('cue-mode');
      walkBtn.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-play"/></svg> Play walk';
    }
    walkBtn.disabled = mode === 'busy';
  }
  function checkZone() {
    const inside = dist() <= sim.r;
    if (inside === sim.inside) return;
    sim.inside = inside;
    if (!inside) {
      map.classList.add('alert');
      zoneStatus.textContent = 'Outside zone';
      zoneStatus.className = 'status-pill out';
      const m = Math.max(Math.round(dist() / PX_PER_M), Math.round(sim.r / PX_PER_M) + 1);
      showNotif(`${dogName()} left your zone`, `${m} m away, heading ${compass()}.`, true);
      const ps = $('#phoneScreen'); ps.classList.remove('buzz'); void ps.offsetWidth; ps.classList.add('buzz');
      if (navigator.vibrate) { try { navigator.vibrate([80, 60, 80]); } catch (_) { /* ignore */ } }
      if (sim.mode === 'walking' || sim.mode === 'idle') { sim.mode = sim.mode === 'walking' ? 'walking-out' : 'alert'; }
      setWalkBtn('cue');
    } else {
      map.classList.remove('alert');
      zoneStatus.textContent = sim.mode === 'returning' ? 'Back in zone' : 'Inside zone';
      zoneStatus.className = `status-pill ${sim.mode === 'returning' ? 'back' : ''}`;
      if (sim.mode === 'returning') {
        showNotif(`${dogName()} is back in your zone`, 'Good dog. Time for a treat!', false);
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
      const t = sim.targets[0];
      if (t) {
        const dx = t.x - sim.dog.x, dy = t.y - sim.dog.y, d = Math.hypot(dx, dy);
        const v = (t.speed || sim.speed) * dt;
        if (d <= v) { sim.dog.x = t.x; sim.dog.y = t.y; sim.targets.shift(); if (t.pause) t.pauseUntil = now + t.pause; }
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
    const esc = escapePoint();
    sim.targets = [
      { ...pt(0.55, -0.25), speed: 60 }, { ...pt(-0.4, -0.5), speed: 60 }, { ...pt(0.15, -0.72), speed: 55 },
      { x: esc.x, y: esc.y, speed: 115 }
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
    showNotif('Return cue sent', `${dogName()} felt the gentle vibration. He's on his way back.`, false);
    const home = { x: clamp(sim.owner.x + 22, BOUNDS.x0, BOUNDS.x1), y: clamp(sim.owner.y - 18, BOUNDS.y0, BOUNDS.y1), speed: 130 };
    setTimeout(() => { sim.targets = [home]; startLoop(); }, 900);
  }
  function resetSim() {
    if (sim.raf) cancelAnimationFrame(sim.raf);
    sim.raf = null;
    sim.owner = { ...START.owner }; sim.dog = { ...START.dog };
    sim.targets = []; sim.trail = []; sim.mode = 'idle'; sim.inside = true;
    map.classList.remove('alert');
    zoneStatus.textContent = 'Inside zone'; zoneStatus.className = 'status-pill';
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

  // drag the owner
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
  drawSim();

  /* ---------------- Wellbeing + iCollar Intelligence ---------------- */
  const GOALS = { act: 90, rest: 13, dist: 4 };
  const USUAL = { int: 3, scr: 5 };
  const SCN = {
    typical: {
      act: 88, rest: 13.1, dist: 4.2, int: 3, scr: 5, note: 'Ate normally',
      bars: [92, 85, 95, 80, 90, 100, 88],
      insight: "{n}'s week looks just like {n}. Activity, rest and nights are all within his usual range. Keep doing what you're doing."
    },
    quiet: {
      act: 45, rest: 15.0, dist: 1.8, int: 3, scr: 4, note: 'Ate half his breakfast',
      bars: [90, 88, 86, 62, 51, 47, 45],
      insight: "{n} has been about 50% less active than usual for three days, and he's resting 2 hours more. You also noted he ate less. This can have simple causes, like hot weather or a change in routine. Keep an eye on him, and if it continues, share this report with your vet."
    },
    restless: {
      act: 84, rest: 11.2, dist: 3.9, int: 9, scr: 14, note: 'Scratching his neck',
      bars: [90, 86, 88, 85, 82, 86, 84],
      insight: "{n}'s rest was interrupted 9 times last night, three times more than usual, and he scratched more often than normal. Check his coat and skin for anything unusual. If it continues, share this report with your vet."
    }
  };
  const ringC = { ring1: 2 * Math.PI * 84, ring2: 2 * Math.PI * 62, ring3: 2 * Math.PI * 40 };
  Object.entries(ringC).forEach(([id, c]) => { const el = $(`#${id}`); el.style.strokeDasharray = c.toFixed(2); el.style.strokeDashoffset = c.toFixed(2); });
  const barsEl = $('#bars');
  const barEls = Array.from({ length: 7 }, () => { const b = document.createElement('span'); b.className = 'bar'; b.style.setProperty('--h', '0%'); barsEl.appendChild(b); return b; });
  let scn = 'typical', healthVisible = false, typeTimer = null;
  const shown = { act: 0, rest: 0, dist: 0, int: 0, scr: 0 };

  function fill(t) { return t.replace(/\{n\}/g, dogName()); }
  function countTo(id, key, to, dec) {
    const el = $(`#${id}`), from = shown[key], t0 = performance.now(), dur = reduceMotion ? 1 : 900;
    const step = now => {
      const t = clamp((now - t0) / dur, 0, 1);
      const v = lerp(from, to, easeIO(t));
      el.textContent = v.toFixed(dec);
      if (t < 1) requestAnimationFrame(step); else shown[key] = to;
    };
    requestAnimationFrame(step);
  }
  function typeText(el, text) {
    clearTimeout(typeTimer);
    if (reduceMotion) { el.textContent = text; return; }
    let i = 0;
    el.innerHTML = '<span class="caret"></span>';
    const tick = () => {
      i = Math.min(text.length, i + 2);
      el.innerHTML = `${text.slice(0, i)}<span class="caret"></span>`;
      if (i < text.length) typeTimer = setTimeout(tick, 18);
      else typeTimer = setTimeout(() => { el.textContent = text; }, 900);
    };
    typeTimer = setTimeout(tick, 250);
  }
  function renderHealth(animateText) {
    const d = SCN[scn];
    $('#ring1').style.strokeDashoffset = (ringC.ring1 * (1 - clamp(d.act / GOALS.act, 0, 1))).toFixed(2);
    $('#ring2').style.strokeDashoffset = (ringC.ring2 * (1 - clamp(d.rest / GOALS.rest, 0, 1))).toFixed(2);
    $('#ring3').style.strokeDashoffset = (ringC.ring3 * (1 - clamp(d.dist / GOALS.dist, 0, 1))).toFixed(2);
    countTo('vAct', 'act', d.act, 0);
    countTo('vRest', 'rest', d.rest, 1);
    countTo('vDist', 'dist', d.dist, 1);
    countTo('vInt', 'int', d.int, 0);
    countTo('vScr', 'scr', d.scr, 0);
    $('#vInt').classList.toggle('warn', d.int > USUAL.int * 1.5);
    $('#vScr').classList.toggle('warn', d.scr > USUAL.scr * 1.5);
    $('#vNote').textContent = d.note;
    d.bars.forEach((v, i) => {
      barEls[i].style.setProperty('--h', `${(v / 120 * 100).toFixed(1)}%`);
      barEls[i].classList.toggle('low', v < GOALS.act * 0.75);
    });
    barsEl.setAttribute('aria-label', `Active minutes for the last seven days: ${d.bars.join(', ')}. Usual is 90.`);
    const insight = $('#insight');
    if (animateText) typeText(insight, fill(d.insight)); else insight.textContent = fill(d.insight);
  }
  // complete at rest: show the text now, animate the numbers when the card scrolls into view
  $('#insight').textContent = fill(SCN.typical.insight);
  const healthIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting && !healthVisible) { healthVisible = true; renderHealth(true); healthIO.disconnect(); }
    });
  }, { threshold: 0.3 });
  healthIO.observe($('.health-app'));

  const segBtns = $$('.seg-btn');
  segBtns.forEach((b, i) => b.addEventListener('click', () => {
    scn = b.dataset.scn;
    segBtns.forEach(x => x.setAttribute('aria-selected', String(x === b)));
    $('.seg').dataset.i = i;
    healthVisible = true;
    renderHealth(true);
    $('#chat').innerHTML = '';
    $$('.ask-chips .chip').forEach(c => c.classList.remove('is-on'));
  }));
  $('#vetBtn').addEventListener('click', () => toast(`Vet report ready: 14 days of ${dogName()}'s activity, rest and your notes. (Concept demo)`));

  function answer(q) {
    const d = SCN[scn], n = dogName();
    const avg = Math.round(d.bars.reduce((a, b) => a + b, 0) / d.bars.length);
    if (q === 'week') return fill(d.insight);
    if (q === 'exercise') {
      if (scn === 'quiet') return `Not this week. ${n} averaged ${avg} active minutes a day, down from his usual 90, and only about 45 on each of the last three days. Try a shorter, easy walk and see how he responds.`;
      if (scn === 'restless') return `Yes. His daytime activity is normal at about ${avg} minutes a day. The change this week is at night, not during the day.`;
      return `Yes. ${n} averaged ${avg} active minutes a day this week, right on his usual level, and walked about ${d.dist} km a day.`;
    }
    return `Here's a summary for your vet:<ul><li>Active: ${avg} min a day (usual 90)</li><li>Rest: ${d.rest.toFixed(1)} h a day (usual 13)</li><li>Rest interruptions: ${d.int} a night (usual 3)</li><li>Possible scratching: ${d.scr} times a day (usual 5)</li><li>Your note: ${d.note.toLowerCase()}</li></ul>I can share it as a PDF. These are estimates, not a diagnosis.`;
  }
  const chat = $('#chat');
  $$('.ask-chips .chip').forEach(chip => chip.addEventListener('click', () => {
    $$('.ask-chips .chip').forEach(c => c.classList.toggle('is-on', c === chip));
    const me = document.createElement('div'); me.className = 'bubble me'; me.textContent = chip.textContent;
    const ai = document.createElement('div'); ai.className = 'bubble ai'; ai.innerHTML = '<span class="typing" aria-label="Thinking"><i></i><i></i><i></i></span>';
    chat.append(me, ai);
    while (chat.children.length > 4) chat.firstElementChild.remove();
    setTimeout(() => { ai.innerHTML = answer(chip.dataset.q); }, reduceMotion ? 0 : 1000);
  }));

  /* ---------------- Everyday tiles ---------------- */
  const battIO = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { $('.batt-big').classList.add('fill'); battIO.disconnect(); } }), { threshold: 0.5 });
  battIO.observe($('.t-battery'));

  /* ---------------- Buy ---------------- */
  const form = $('#buyForm');
  function updateSummary() {
    if (!form) return;
    const fd = new FormData(form);
    const c = fd.get('color'), size = fd.get('size'), plan = fd.get('plan'), dogs = +fd.get('dogs') || 1;
    const euro = v => `€${v.toFixed(2)}`;
    const today = 199 + (dogs - 1) * 179;
    const planCost = plan === 'year' ? 59 + (dogs - 1) * 29.5 : 5.99 + (dogs - 1) * 2.99;
    const perDay = plan === 'year' ? planCost / 365 : planCost * 12 / 365;
    $('#buyCaption').textContent = `iCollar · ${COLORS[c]} · ${size}${dogs > 1 ? ` · ${dogs} collars` : ''}`;
    $('#sumToday').textContent = euro(today);
    $('#sumPlanLabel').textContent = `From month 4: iCollar+ ${plan === 'year' ? 'yearly' : 'monthly'}${dogs > 1 ? `, ${dogs} dogs` : ''}`;
    $('#sumPlan').textContent = `${euro(planCost)}/${plan === 'year' ? 'year' : 'month'}`;
    $('#sumDaily').textContent = `${euro(perDay)} a day`;
    const btn = $('#addBag');
    if (btn.dataset.added) { btn.textContent = 'Add to Bag'; delete btn.dataset.added; $('#bagMsg').textContent = 'Free returns within 30 days.'; $('#bagMsg').classList.remove('ok'); }
  }
  form.addEventListener('change', e => {
    if (e.target.name === 'color') setColor(e.target.value, 'buy'); else updateSummary();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const btn = $('#addBag');
    btn.textContent = 'Added to Bag ✓';
    btn.dataset.added = '1';
    const msg = $('#bagMsg');
    msg.textContent = 'Added. iCollar is a concept, so no order was placed.';
    msg.classList.add('ok');
    toast('Added to Bag. This is a class concept: no order or payment was made.');
  });
  updateSummary();

  /* ---------------- Opening film (top of the page) ---------------- */
  const introStage = $('#introStage');
  const introVideo = $('#introVideo');
  const introPause = $('#introPause'), introMute = $('#introMute');
  let introSound = false;
  const setIntro = state => { introStage.dataset.state = state; };
  async function playIntroWithSound() {
    introSound = true;
    introVideo.loop = false;
    introVideo.currentTime = 0;
    introVideo.muted = false;
    try { await introVideo.play(); }
    catch (_) {
      introVideo.muted = true;
      introVideo.play().catch(() => {});
      toast('The browser blocked sound. Press Unmute to turn it on.');
    }
    introMute.textContent = introVideo.muted ? 'Unmute' : 'Mute';
    introPause.textContent = 'Pause';
    setIntro('playing');
  }
  $('#introPlay').addEventListener('click', playIntroWithSound);
  introPause.addEventListener('click', () => {
    if (introVideo.paused) { introVideo.play().catch(() => {}); introPause.textContent = 'Pause'; setIntro('playing'); }
    else { introVideo.pause(); introPause.textContent = 'Play'; setIntro('paused'); }
  });
  introMute.addEventListener('click', () => {
    introVideo.muted = !introVideo.muted;
    introMute.textContent = introVideo.muted ? 'Unmute' : 'Mute';
  });
  $('#introFull').addEventListener('click', () => {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    if (introStage.requestFullscreen) introStage.requestFullscreen().catch(() => toast('Full screen is not available here.'));
  });
  document.addEventListener('fullscreenchange', () => { $('#introFull').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
  introVideo.addEventListener('timeupdate', () => {
    if (introSound) $('#introProgress').style.transform = `scaleX(${clamp(introVideo.currentTime / (introVideo.duration || 28), 0, 1)})`;
  });
  introVideo.addEventListener('ended', () => {
    if (!introSound) return;
    introSound = false;
    setIntro('preview');
    $('#introPlayLabel').textContent = 'Watch the film again';
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setTimeout(() => scrollToY(absTop($('#hero')), 1400), 700);
  });
  // the silent preview loops only while the film is on screen
  new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) {
      if (introStage.dataset.state === 'preview') { introVideo.loop = true; introVideo.muted = true; introVideo.play().catch(() => {}); }
    } else if (!introVideo.paused) {
      introVideo.pause();
      if (introSound) { introPause.textContent = 'Play'; setIntro('paused'); }
    }
  }), { threshold: 0.2 }).observe(introStage);

  /* ---------------- Film player (Watch the film buttons, F key) ---------------- */
  const film = $('#film');
  const filmVideo = $('#filmVideo');
  let lastFocus = null;
  function playFilm() {
    filmVideo.currentTime = 0;
    filmVideo.muted = false;
    filmVideo.play().catch(() => { filmVideo.muted = true; filmVideo.play().catch(() => {}); });
  }
  function openFilm() {
    lastFocus = document.activeElement;
    if (!introVideo.paused) introVideo.pause();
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
  $('#playFilm2').addEventListener('click', openFilm);
  $('#filmClose').addEventListener('click', closeFilm);
  $('#filmReplay').addEventListener('click', playFilm);

  /* ---------------- Presenter mode ---------------- */
  const presenter = $('#presenter');
  const presToggle = $('#presToggle');
  const presTitle = $('#presTitle');
  let stops = [];
  function buildStops() {
    stops = [];
    chapters.forEach(c => {
      const top = absTop(c);
      const fr = c.dataset.stops ? c.dataset.stops.split(',').map(Number) : [0];
      const range = c.offsetHeight - window.innerHeight;
      fr.forEach((f, k) => stops.push({ y: Math.round(top + (range > 0 ? range * f : 0)), title: c.dataset.title, sub: fr.length > 1 ? k + 1 : 0, n: fr.length }));
    });
  }
  function currentStop() {
    const y = window.scrollY + 4;
    let idx = 0;
    stops.forEach((s, i) => { if (s.y <= y) idx = i; });
    return idx;
  }
  function chapterIndex(stopIdx) {
    const titles = [];
    stops.slice(0, stopIdx + 1).forEach(s => { if (!titles.includes(s.title)) titles.push(s.title); });
    return titles.length;
  }
  function updatePresenterTitle() {
    if (!presenter.classList.contains('on') || !stops.length) return;
    const i = currentStop();
    const s = stops[i];
    presTitle.textContent = `${chapterIndex(i)} / ${chapters.length} · ${s.title}`;
  }
  function go(delta) {
    if (!stops.length) buildStops();
    const i = currentStop();
    let j = clamp(i + delta, 0, stops.length - 1);
    // if we're part-way past a stop, "previous" should first return to it
    if (delta < 0 && window.scrollY > stops[i].y + 40) j = i;
    scrollToY(stops[j].y, 1200);
  }
  function setPresenter(on) {
    presenter.classList.toggle('on', on);
    presToggle.setAttribute('aria-pressed', String(on));
    if (on) { buildStops(); updatePresenterTitle(); toast('Presenter mode: use ← → or Space to move between sections. F plays the film.'); }
  }
  presToggle.addEventListener('click', () => setPresenter(!presenter.classList.contains('on')));
  $('#presPrev').addEventListener('click', () => go(-1));
  $('#presNext').addEventListener('click', () => go(1));

  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!film.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeFilm(); }
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'p') { setPresenter(!presenter.classList.contains('on')); return; }
    if (k === 'f') { openFilm(); return; }
    if (!presenter.classList.contains('on')) return;
    if (['arrowright', 'arrowdown', 'pagedown', ' '].includes(k)) { if (e.target.closest('button, [role="button"], a') && k === ' ') return; e.preventDefault(); go(1); }
    else if (['arrowleft', 'arrowup', 'pageup'].includes(k)) { e.preventDefault(); go(-1); }
    else if (k === 'home') { e.preventDefault(); scrollToY(0); }
    else if (k === 'end') { e.preventDefault(); scrollToY(stops[stops.length - 1].y); }
  });

  /* ---------------- boot ---------------- */
  measureMilo();
  buildStops();
  update();
  window.addEventListener('load', () => { buildStops(); update(); });
})();
