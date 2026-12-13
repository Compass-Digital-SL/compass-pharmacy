// FOLDLINE · Compass Digital concept page.
// Contacts are Compass Digital's own (Harsha, 2026-12-13). Nothing here sells, books or dispenses.
const CONFIG = {
  brand: 'FOLDLINE',
  whatsapp: '94763651998',
  whatsappLabel: '+94 76 365 1998',
  email: 'info@compassdigital.space',
  phone: '+94763651998',
  phoneLabel: '+94 76 365 1998',
  address: 'Colombo, Sri Lanka',
};

const PHOTO_BASE = 'https://images.unsplash.com/';
const photoUrl = (id, w) => `${PHOTO_BASE}${id}?auto=format&fit=crop&w=${w}&q=72`;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const html = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;

// ---- Decide the mode before anything is laid out ---------------------------
function canDo3D() {
  if (reduceMotion || !window.gsap || !window.ScrollTrigger) return false;
  const lowPower = (navigator.hardwareConcurrency || 8) <= 4 && Math.min(innerWidth, innerHeight) < 420;
  if (lowPower) return false;
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
const WANT_3D = canDo3D();
html.classList.add(WANT_3D ? 'has3d' : 'no3d');

// ---- Contacts and year ----------------------------------------------------
function fillContacts() {
  $$('[data-contact]').forEach((el) => {
    const kind = el.dataset.contact;
    if (kind === 'whatsapp') { el.href = `https://wa.me/${CONFIG.whatsapp}`; el.textContent = CONFIG.whatsappLabel; el.target = '_blank'; el.rel = 'noopener'; }
    if (kind === 'email') { el.href = `mailto:${CONFIG.email}`; el.textContent = CONFIG.email; }
    if (kind === 'phone') { el.href = `tel:${CONFIG.phone}`; el.textContent = CONFIG.phoneLabel; }
    if (kind === 'address') el.textContent = CONFIG.address;
  });
  const y = $('#year'); if (y) y.textContent = String(new Date().getFullYear());
}
fillContacts();

// ---- Chapters (read from the HTML so text lives in one place) -------------
const panelEls = $$('.panel');
const CHAPTERS = panelEls.map((el) => ({
  num: el.dataset.num,
  title: $('h3', el).textContent.trim(),
  body: el.dataset.panel,
  photo: el.dataset.photo,
}));

// ---- Where am I (header) --------------------------------------------------
const whereNum = $('#where-num');
const whereName = $('#where-name');
function setWhere(num, name) {
  if (whereNum.textContent !== num) whereNum.textContent = num;
  if (whereName.textContent !== name) whereName.textContent = name;
}
const sectionMap = [
  ['#cover', '00', 'Cover'], ['#sheet', '07', 'Contact sheet'], ['#request', '08', 'Request slip'], ['#contact', '09', 'Contact'],
];
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const hit = sectionMap.find(([sel]) => e.target.matches(sel));
    if (hit) setWhere(hit[1], hit[2]);
    const p = e.target.closest('.panel');
    if (p && !WANT_3D) setWhere(p.dataset.num, $('h3', p).textContent.trim());
  });
}, { rootMargin: '-45% 0px -50% 0px' });
sectionMap.forEach(([sel]) => { const el = $(sel); if (el) io.observe(el); });
if (!WANT_3D) panelEls.forEach((p) => io.observe(p));

// ---- Command palette ------------------------------------------------------
const palette = $('#palette');
const paletteQ = $('#palette-q');
const paletteList = $('#palette-list');
const ENTRIES = $$('[data-palette]').map((el) => {
  const [num, name, words] = el.dataset.palette.split('|');
  return { num, name, words: `${name} ${words || ''}`.toLowerCase(), el };
});
let paletteIndex = 0;
let lastFocus = null;

function renderPalette() {
  const q = paletteQ.value.trim().toLowerCase();
  const hits = ENTRIES.filter((e) => !q || e.words.includes(q) || e.num.startsWith(q));
  paletteList.innerHTML = '';
  if (!hits.length) {
    const li = document.createElement('li');
    li.className = 'palette__empty'; li.textContent = 'No section matches that. Try refill, counter or contact…';
    paletteList.append(li);
    paletteQ.removeAttribute('aria-activedescendant');
    return;
  }
  paletteIndex = Math.min(paletteIndex, hits.length - 1);
  hits.forEach((e, i) => {
    const li = document.createElement('li');
    li.className = 'palette__item'; li.id = `pal-${e.num}`; li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(i === paletteIndex));
    li.innerHTML = `<b>${e.num}</b><span></span><i>${i === paletteIndex ? 'Enter' : ''}</i>`;
    li.querySelector('span').textContent = e.name;
    li.addEventListener('click', () => go(e));
    li.addEventListener('pointermove', () => { if (paletteIndex !== i) { paletteIndex = i; renderPalette(); } });
    li._entry = e;
    paletteList.append(li);
  });
  paletteQ.setAttribute('aria-activedescendant', `pal-${hits[paletteIndex].num}`);
}
function openPalette() {
  if (palette.open) return;
  lastFocus = document.activeElement;
  paletteQ.value = ''; paletteIndex = 0; renderPalette();
  palette.showModal();
  paletteQ.focus();
}
function closePalette() { if (palette.open) palette.close(); }
palette.addEventListener('close', () => { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); });
palette.addEventListener('click', (e) => { if (e.target === palette) closePalette(); });
$('#find-open').addEventListener('click', openPalette);
paletteQ.addEventListener('input', () => { paletteIndex = 0; renderPalette(); });
paletteQ.addEventListener('keydown', (e) => {
  const items = $$('.palette__item', paletteList);
  if (e.key === 'ArrowDown') { e.preventDefault(); paletteIndex = (paletteIndex + 1) % Math.max(1, items.length); renderPalette(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); paletteIndex = (paletteIndex - 1 + items.length) % Math.max(1, items.length); renderPalette(); }
  else if (e.key === 'Enter') { e.preventDefault(); const it = items[paletteIndex]; if (it) go(it._entry); }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  e.preventDefault(); openPalette();
});

let storyTrigger = null; // set when the 3D story is pinned
function go(entry) {
  closePalette();
  const el = entry.el;
  const panelIdx = panelEls.indexOf(el);
  const behavior = reduceMotion ? 'auto' : 'smooth';
  if (panelIdx >= 0 && storyTrigger) {
    const st = storyTrigger;
    const y = st.start + ((panelIdx + 0.5) / CHAPTERS.length) * (st.end - st.start);
    window.scrollTo({ top: y, behavior });
    setTimeout(() => { const h = $('h3', el); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }, 700);
    return;
  }
  el.scrollIntoView({ behavior, block: 'start' });
  const focusEl = $('h1, h2, h3', el) || el;
  focusEl.setAttribute('tabindex', '-1');
  setTimeout(() => focusEl.focus({ preventScroll: true }), behavior === 'smooth' ? 600 : 0);
}

// ---- Contact sheet: loupe + viewer -----------------------------------------
const proofs = $('#proofs');
const loupe = $('#loupe');
const viewer = $('#viewer');
const viewerImg = $('#viewer-img');
if (proofs && loupe && finePointer) {
  let current = null;
  proofs.addEventListener('pointermove', (e) => {
    const proof = e.target.closest('.proof');
    const box = proofs.getBoundingClientRect();
    loupe.style.left = `${e.clientX - box.left}px`;
    loupe.style.top = `${e.clientY - box.top}px`;
    if (!proof) { loupe.classList.remove('is-on'); current = null; return; }
    const img = $('img', proof);
    const r = img.getBoundingClientRect();
    const zoom = 2.6;
    if (current !== proof) { loupe.style.backgroundImage = `url("${photoUrl(proof.dataset.full, 1400)}")`; current = proof; }
    loupe.style.backgroundSize = `${r.width * zoom}px ${r.height * zoom}px`;
    const fx = (e.clientX - r.left) * zoom - 90; const fy = (e.clientY - r.top) * zoom - 90;
    loupe.style.backgroundPosition = `${-fx}px ${-fy}px`;
    loupe.classList.toggle('is-on', e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
  });
  proofs.addEventListener('pointerleave', () => { loupe.classList.remove('is-on'); current = null; });
}
$$('.proof').forEach((p) => p.addEventListener('click', () => {
  viewerImg.src = photoUrl(p.dataset.full, 1600);
  viewerImg.alt = p.dataset.alt;
  viewer.showModal();
}));
viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });

// ---- Request checklist and till slip --------------------------------------
const form = $('#check');
const slipLines = $('#slip-lines');
const slipDate = $('#slip-date');
const slipCode = $('#slip-code');
const slipBars = $('#slip-bars');
const sendStatus = $('#send-status');
const dayInput = $('#day');
const todayISO = (() => { const d = new Date(); const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; })();
dayInput.min = todayISO;
slipDate.textContent = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date());
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

function readForm() {
  const fd = new FormData(form);
  const day = fd.get('day');
  return {
    needs: fd.getAll('need'),
    items: String(fd.get('items') || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 12),
    collect: fd.get('collect'),
    day,
    dayLabel: day ? dayFmt.format(new Date(`${day}T12:00:00`)) : '',
    slot: fd.get('slot'),
    name: String(fd.get('name') || '').trim(),
    phone: String(fd.get('phone') || '').trim(),
    area: String(fd.get('area') || '').trim(),
  };
}

function slipModel(d) {
  const lines = [];
  d.needs.forEach((n) => lines.push(['✓', n]));
  d.items.forEach((it, i) => lines.push([String(i + 1), `Item: ${it}`]));
  if (d.needs.length || d.items.length || d.day) lines.push(['→', d.collect]);
  if (d.day) lines.push(['→', `${d.dayLabel} · ${d.slot}`]);
  if (d.name) lines.push(['@', d.name]);
  if (d.phone) lines.push(['@', d.phone]);
  if (d.area) lines.push(['@', d.area]);
  return lines;
}

function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7);
}

let shown = new Set();
function renderSlip() {
  const d = readForm();
  const lines = slipModel(d);
  const keys = lines.map((l) => l.join('|'));
  slipLines.innerHTML = '';
  if (!lines.length) {
    const li = document.createElement('li'); li.className = 'slip__empty'; li.textContent = 'Tick a box and lines print here…';
    slipLines.append(li);
  }
  lines.forEach(([mark, text], i) => {
    const li = document.createElement('li');
    const b = document.createElement('b'); b.textContent = mark;
    const span = document.createElement('span'); span.textContent = text;
    li.append(b, span);
    if (!shown.has(keys[i])) li.classList.add('is-new');
    slipLines.append(li);
  });
  shown = new Set(keys);
  const code = `FL-${hashCode(keys.join('/') || 'empty')}`;
  slipCode.textContent = code;
  slipBars.innerHTML = '';
  for (const ch of code) {
    const n = ch.charCodeAt(0);
    for (let k = 0; k < 3; k++) {
      const bar = document.createElement('i');
      bar.style.width = `${1 + ((n >> k) & 3)}px`;
      bar.style.marginRight = `${1 + ((n >> (k + 2)) & 1) * 2}px`;
      slipBars.append(bar);
    }
  }
  return { d, code };
}
form.addEventListener('input', renderSlip);
form.addEventListener('change', renderSlip);
renderSlip();

function setError(id, field, on) {
  const msg = $(`#${id}`);
  msg.hidden = !on;
  if (field) {
    if (on) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', id); }
    else { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); }
  }
}

function validate(d) {
  const firstNeed = $('input[name="need"]', form);
  const bad = [];
  const needOk = d.needs.length > 0; setError('err-need', null, !needOk); if (!needOk) bad.push(firstNeed);
  const dayOk = !!d.day && d.day >= todayISO; setError('err-day', dayInput, !dayOk); if (!dayOk) bad.push(dayInput);
  const nameOk = d.name.length >= 2; setError('err-name', $('#name'), !nameOk); if (!nameOk) bad.push($('#name'));
  const phoneOk = d.phone.replace(/\D/g, '').length >= 9; setError('err-phone', $('#phone'), !phoneOk); if (!phoneOk) bad.push($('#phone'));
  return bad;
}

function summary(d, code) {
  const out = [
    `${CONFIG.brand} request slip ${code}`,
    '(Compass Digital concept page: sample request, no payment)',
    '',
    'Needs:', ...d.needs.map((n) => `- ${n}`),
  ];
  if (d.items.length) out.push('', 'Items, as written on the box:', ...d.items.map((it) => `- ${it}`));
  out.push('', `Collect: ${d.collect}`, `When: ${d.dayLabel}, ${String(d.slot).toLowerCase()}`, '', `Name: ${d.name}`, `Mobile: ${d.phone}`);
  if (d.area) out.push(`Area: ${d.area}`);
  return out.join('\n');
}

function send(kind) {
  const { d, code } = renderSlip();
  const bad = validate(d);
  sendStatus.classList.toggle('is-err', bad.length > 0);
  if (bad.length) {
    sendStatus.textContent = 'A few lines are missing. They are marked on the checklist.';
    bad[0].focus();
    return;
  }
  const text = summary(d, code);
  if (kind === 'wa') {
    window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    sendStatus.textContent = 'WhatsApp opened with your slip. It is sent only when you press send there.';
  } else {
    window.location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(`${CONFIG.brand} request ${code}`)}&body=${encodeURIComponent(text)}`;
    sendStatus.textContent = 'Your email app opened with the slip. It is sent only when you press send there.';
  }
}
$('#send-wa').addEventListener('click', () => send('wa'));
$('#send-mail').addEventListener('click', () => send('mail'));

// ---- The 3D story ----------------------------------------------------------
function fallbackTo2D() {
  html.classList.remove('has3d');
  html.classList.add('no3d');
  if (window.ScrollTrigger) window.ScrollTrigger.getAll().forEach((t) => t.kill(true));
  storyTrigger = null;
  panelEls.forEach((p) => { p.classList.remove('is-on', 'is-gone'); io.observe(p); });
}

function setChapter(s) {
  const k = Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor(s)));
  panelEls.forEach((p, i) => {
    p.classList.toggle('is-on', i === k);
    p.classList.toggle('is-gone', i < k);
  });
  const meter = $('#meter'); if (meter) meter.style.width = `${(s / CHAPTERS.length) * 100}%`;
  return k;
}

async function start3D() {
  if (!WANT_3D) return;
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  const canvas = $('#scene');
  let mod;
  try {
    mod = await import('./assets/js/scene.bundle.js');
  } catch (err) {
    console.warn('3D scene could not load; showing the flat leaflet.', err);
    fallbackTo2D();
    return;
  }
  const narrow = innerWidth < 760;
  let scene;
  try {
    scene = mod.createScene({ canvas, chapters: CHAPTERS, photos: CHAPTERS.map((c) => photoUrl(c.photo, narrow ? 900 : 1300)), lite: narrow });
  } catch (err) {
    console.warn('3D scene failed to start; showing the flat leaflet.', err);
    fallbackTo2D();
    return;
  }
  window.__foldline = scene;
  const state = { s: 0, rise: 0 };

  gsap.to(state, { rise: 1, duration: 1.1, ease: 'power3.out', delay: 0.15, onUpdate: () => scene.setRise(state.rise) });
  gsap.from('.cover__grid > *', { y: 24, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06 });

  const tween = gsap.to(state, {
    s: CHAPTERS.length,
    ease: 'none',
    onUpdate: () => {
      scene.setProgress(state.s);
      const k = setChapter(state.s);
      setWhere(CHAPTERS[k].num, CHAPTERS[k].title);
    },
    scrollTrigger: {
      trigger: '#leaflet',
      start: 'top top',
      end: () => `+=${innerHeight * (innerWidth < 760 ? 6 : 8)}`,
      pin: '#leaflet .stage',
      scrub: 0.6,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
  storyTrigger = tween.scrollTrigger;
  setChapter(0);

  ScrollTrigger.create({
    trigger: '#stage-wrap',
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => {
      canvas.classList.toggle('is-on', self.isActive);
      if (self.isActive) scene.start(); else scene.stop();
    },
  });
  canvas.classList.add('is-on');
  scene.start();

  if (finePointer) {
    addEventListener('pointermove', (e) => scene.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
  }
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { scene.resize(); ScrollTrigger.refresh(); }, 150); });
  document.fonts?.ready?.then(() => ScrollTrigger.refresh());
}

// Start the 3D last, after every constant above is declared (compass-yacht lesson).
start3D();
