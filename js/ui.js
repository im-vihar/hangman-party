/* ---------- page ---------- */
const $ = s => document.querySelector(s);
const COL = ['#f2ead9', '#ffd447', '#ff9ec4', '#ff7a59', '#8ec5ff', '#c9a8ff', '#e0a96d', '#b6f05c'];
const COL_NAME = ['cream', 'yellow', 'pink', 'coral', 'blue', 'lilac', 'tan', 'lime'];
const SAYS = ['gg', 'lol', 'bruh', 'how', 'hurry up', 'ez'];
const MODE_TEXT = {
  race: ['race', 'first one to get the word wins the round'],
  team: ['together', "you all share 6 lives. can't guess twice in a row"],
  brain: ['one brain', 'everyone picks a letter in secret, the most picked one gets guessed'],
  stump: ['stump them', 'take turns picking the word, you get points when they guess wrong'],
  heist: ['heist', 'two sides write a word for each other, first to crack theirs gets the point']
};
const LIST_TEXT = { ours: 'normal', own: 'own words' };
const PICK_TEXT = { random: 'random', order: 'in order', host: 'host picks' };

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('hm-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hm-' + k, JSON.stringify(v)); } catch {} }
};
const tab = {
  get(k) { try { return JSON.parse(sessionStorage.getItem('hm-' + k)); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem('hm-' + k, JSON.stringify(v)); } catch {} }
};
/* tiny element maker, text always goes in as text */
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n[k] = v;
    else if (k === 'class') n.className = v;
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter(x => x != null && x !== false));
  return n;
}
const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const many = (n, w) => n + ' ' + w + (n === 1 ? '' : w.endsWith('s') ? 'es' : 's');

/* ---- sound ---- */
const Sound = {
  on: store.get('sound', true), ctx: null,
  wake() {   // phones only allow sound that starts from a tap
    if (!this.on) return;
    try { this.ctx ||= new AudioContext(); if (this.ctx.state !== 'running') this.ctx.resume(); } catch {}
  },
  note(f, at = 0, len = .12, type = 'triangle', vol = .16, to) {
    if (!this.on || this.ctx?.state !== 'running') return;
    try {
      const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + len);
    } catch {}
  },
  hit() { this.note(520, 0, .1); this.note(780, .06, .14); },
  miss() { this.note(170, 0, .2, 'square', .07, 80); },
  solved() { [523, 659, 784, 1047].forEach((f, i) => this.note(f, i * .08, .2)); },
  hanged() { [300, 250, 200, 120].forEach((f, i) => this.note(f, i * .14, .24, 'triangle', .16, f * .8)); },
  tick() { this.note(900, 0, .05, 'triangle', .07); },
  join() { this.note(440, 0, .1); this.note(660, .08, .12); },
  win() { [523, 523, 659, 784, 659, 1047].forEach((f, i) => this.note(f, i * .12, .26)); }
};
const paintMute = () => setText($('#mute'), Sound.on ? 'sound on' : 'sound off');
$('#mute').onclick = () => { Sound.on = !Sound.on; store.set('sound', Sound.on); paintMute(); Sound.wake(); if (Sound.on) Sound.hit(); };
for (const ev of ['pointerdown', 'pointerup', 'keydown']) addEventListener(ev, () => Sound.wake(), { passive: true });

/* ---- people ---- */
const NS = 'http://www.w3.org/2000/svg';
function figure() {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 100 200');
  s.setAttribute('preserveAspectRatio', 'xMidYMax meet');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'fig');
  s.innerHTML = `<path class="ln rope" d="M50-900V56"/><g class="body">
    <g class="arm armL"><path class="ln part" pathLength="1" d="M50 106Q36 115 28 131"/></g>
    <g class="arm armR"><path class="ln part" pathLength="1" d="M50 105Q62 118 73 128"/></g>
    <path class="ln part" pathLength="1" d="M50 96Q52.5 121 49 146"/>
    <path class="ln part" pathLength="1" d="M49 146Q43 163 31 177"/>
    <path class="ln part" pathLength="1" d="M49 146Q55 164 69 176"/>
    <g class="head"><path class="ln part" pathLength="1" d="M52 56C64 56 71 65 70 77 69 89 60 97 49 96 37 95 29 86 30 75 31 63 41 55 55 58"/>
    <g class="face f-ok"><circle class="eye" cx="43" cy="74" r="2.8"/><circle class="eye" cx="57" cy="74" r="2.8"/></g>
    <g class="face f-happy"><circle class="eye" cx="43" cy="72" r="2.8"/><circle class="eye" cx="57" cy="72" r="2.8"/><path class="thin" d="M42 80q8 9 16 0"/></g>
    <g class="face f-worry"><circle class="eye" cx="43" cy="72" r="2.8"/><circle class="eye" cx="57" cy="72" r="2.8"/><path class="thin" d="M44 85q6-6 12 0"/></g>
    <g class="face f-dead"><path class="thin" d="m39 69 7 7m0-7-7 7m15-7 7 7m0-7-7 7M45 86h10"/></g></g></g><path class="grab"/>`;
  const p = s.querySelectorAll('.part');
  s.parts = [p[5], p[2], p[0], p[1], p[3], p[4]];   // head, body, arms, legs
  s.bits = [s.querySelector('.rope'), s.querySelector('.head'), s.querySelector('.grab')];
  return s;
}
function pose(f, { x = LIVES, stand = false, up = false, face = 'ok' }) {
  f.parts.forEach((p, i) => p.classList.toggle('on', i < x));
  f.classList.toggle('stand', stand);
  f.classList.toggle('up', up);
  f.classList.toggle('dead', !stand && x >= LIVES);
  hang(f, !stand);
  const now = x > 0 ? face : 'none';
  if (f.dataset.face !== now) f.dataset.face = now;
}

function crownIcon(label) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 20 17'); s.setAttribute('class', 'crown');
  label ? (s.setAttribute('role', 'img'), s.setAttribute('aria-label', label)) : s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<path d="M2 5.5 6 8.5 9.5 2l4 6L18 4 16.6 15 4 14.2Z"/>';
  return s;
}
const slots = new Map();
function slotFor(id) {
  let s = slots.get(id);
  if (!s) {
    const fig = figure(), label = el('span'), name = el('div', { class: 'name' }, label), sub = el('div', { class: 'sub' }), said = el('div', { class: 'said', hidden: true }), step = el('div', { class: 'step' });
    s = { el: el('div', { class: 'slot', onclick: id === Net.pid && openMe }, fig, said, step, el('div', { class: 'tag' }, name, sub)), fig, name, label, sub, said, step };
    slots.set(id, s);
  }
  return s;
}
/* people = [{id, name, col, off, pose, sub, step}] in the order they stand */
function drawPeople(people) {
  const ids = people.map(p => p.id);
  for (const [id, s] of slots) if (!ids.includes(id)) { s.el.remove(); slots.delete(id); }
  const before = new Map([...slots].map(([id, s]) => [id, s.el.getBoundingClientRect().left]));
  const box = $('#slots');
  people.forEach((p, i) => {
    const s = slotFor(p.id);
    if (box.children[i] !== s.el) box.insertBefore(s.el, box.children[i] || null);
    s.el.style.setProperty('--c', COL[p.col] || COL[0]);
    s.el.classList.toggle('off', !!p.off); s.el.classList.toggle('me', p.id === Net.pid); s.el.classList.toggle('gap', !!p.gap);
    s.step.style.height = (p.step || 0) + 'px'; s.el.style.setProperty('--up', (p.step || 0) + 'px');
    setText(s.label, p.name);
    const crown = s.name.querySelector('svg');
    if (p.host && !crown) s.name.prepend(crownIcon('host')); else if (!p.host && crown) crown.remove();
    setText(s.sub, p.sub || '');
    pose(s.fig, p.pose);
    setText(s.said, p.said || ''); s.said.hidden = !p.said;
    if (p.said) headUp(s);
  });
  box.classList.toggle('crowd', people.length > 5);
  document.body.classList.toggle('many', people.length > (innerWidth < 640 ? 9 : 10));
  box.style.setProperty('--cols', Math.ceil(people.length / (people.length > 20 ? 3 : 2)));
  for (const [id, x] of before) {   // slide to the new spot instead of jumping
    const s = slots.get(id), d = s ? x - s.el.getBoundingClientRect().left : 0;
    if (Math.abs(d) > 2 && s.el.animate) s.el.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.3,1.2,.5,1)' });
  }
}
/* how high their head is, so bubbles sit on top of it */
function headUp(s) {
  const w = s.fig.clientWidth, h = s.fig.clientHeight, big = Math.min(w / 100, h / 200);
  s.el.style.setProperty('--head', Math.max(0, Math.min((s.fig.classList.contains('stand') ? 130 : 149) * big + 4, h - 34)) + 'px');
}
function bubble(id, text) {
  const s = slots.get(id);
  if (!s) return;
  s.el.querySelector('.bubble')?.remove();
  const b = el('div', { class: 'bubble' }, text);
  b.onanimationend = () => b.remove();
  headUp(s);
  s.el.append(b);
  // don't hang off the edge
  const w = $('#wall').getBoundingClientRect(), mid = s.el.getBoundingClientRect(), half = b.offsetWidth / 2, x = mid.left + mid.width / 2;
  b.style.marginLeft = Math.max(0, w.left + half - x) - Math.max(0, x + half - w.right) + 'px';
}

/* ---- swapping what's on the sign and in the ground ---- */
const panel = $('#panel'), ground = $('#ground'), sign = $('#sign');
let panelKey = '', signKey = '', panelTimer, signTimer, swapping = false;
new ResizeObserver(() => { ground.style.height = panel.offsetHeight + 'px'; }).observe(panel);
function setPanel(key, make, after) {
  if (key === panelKey) return swapping ? undefined : after?.();
  const first = !panelKey;
  panelKey = key;
  clearTimeout(panelTimer);
  const put = () => { swapping = false; panel.replaceChildren(...[make()].flat().filter(Boolean)); panel.classList.remove('swap'); after?.(); if (!document.activeElement?.matches('input')) panel.querySelector('[data-focus]')?.focus({ preventScroll: true }); };
  if (first) return put();
  swapping = true;
  panel.classList.add('swap');
  panelTimer = setTimeout(put, 160);
}
function setSign(key, make) {
  if (key === signKey) return;
  const first = !signKey;
  signKey = key;
  clearTimeout(signTimer);
  const put = () => { sign.classList.remove('swap'); sign.replaceChildren(...[make()].flat().filter(Boolean)); };
  if (first || key === 'none') return put();
  sign.classList.add('swap');
  signTimer = setTimeout(put, 160);
}

/* ---- front page ---- */
const me = { name: store.get('name', ''), col: store.get('col', Math.floor(Math.random() * COLS)) };
const codeIn = t => (t.split('#').pop().trim().match(/^\d{4}$/) || [''])[0];
let invited = codeIn(location.hash), status = '';

const newCode = () => String(1000 + Math.floor(Math.random() * 9000));

const menu = $('#menu');
let screen = '', menuTimer, at = 0;
function show(name, make) {
  document.body.dataset.look = 'home';
  document.body.classList.remove('room', 'tv', 'many', 'nochat');
  document.title = 'hangman party';
  for (const id of ['#top', '#room', '#chat']) $(id).hidden = true;
  menu.hidden = false;
  const old = menu.firstChild, put = () => { const d = el('div', {}, make()); menu.replaceChildren(d); d.querySelector('[data-focus]')?.focus({ preventScroll: true }); };
  screen = name;
  clearTimeout(menuTimer);
  if (!old) return put();
  old.classList.add('swap');
  menuTimer = setTimeout(put, 160);
}
const showHome = () => invited ? showWho() : showMenu();

function mark() {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '42 87 344 243'); s.setAttribute('class', 'mark'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<path pathLength="1" d="M48 321L185 321L186 322L213 322L214 323L334 323M96 321L96 320L112 320L113 319L270 319L271 318L282 318L283 317L297 317L298 316L304 316L305 315L319 315L320 314L327 314L328 313L344 313L345 312L354 312L355 311L364 311L368 309L372 309L373 308L379 308M130 314L151 314L152 315L161 315L162 316L197 316L198 317L202 317L203 318L270 318L271 317L282 317L283 316L297 316L298 315L304 315L305 314L313 314L314 313L327 313M138 314L137 313L137 309L135 306L135 299L134 298L134 290L133 289L133 284L132 283L132 280L131 279L131 104L130 103L130 98L207 98L208 99L278 99L279 98L282 98L283 97L289 97L290 96L294 96L295 95L298 95L300 94L300 93L298 94M150 314L151 315L138 315L138 317L137 318L150 318L151 317L163 317M156 317L155 316L161 316M165 316L166 317L197 317L198 318L202 318M166 323L165 324L137 324L137 323L142 323M168 319L167 320L201 320L202 321L238 321L239 320L259 320L260 321L266 321L267 322L330 322M171 323L171 322L185 322M179 317L178 318L197 318M194 316L194 315L231 315L232 314L242 314L243 313L265 313L266 312L269 312M195 322L194 321L201 321M195 322L196 323L166 323L165 322L88 322L87 323L57 323L58 322L67 322M201 315L202 316L212 316M203 315L204 314L213 313L215 312L216 311L215 311M206 322L207 323L213 323M210 321L209 320L238 320M212 315L212 314L231 314M249 318L248 317L270 317L271 316L282 316M252 313L251 312L265 312M299 147L299 131L300 130L300 95M315 313L316 314L319 314M328 313L329 312L344 312L345 311L354 311L355 310L364 310L368 308L372 308M336 312L335 311L344 311M350 311L349 310L354 310M357 310L356 309L364 309" stroke="#9ffcfd"/><path pathLength="1" d="M214 209L214 172L215 171L215 168M214 211L215 210L216 213L218 215L217 216L221 220L221 221L226 226L227 226L232 230L234 231L236 231L237 232L239 232L242 234L244 234L248 236L252 236L255 238L260 238L261 239L268 239L269 240L277 240L278 241L282 241L283 242L316 242L317 241L322 241L323 240L327 240M215 166L218 162L218 161L224 155L225 155L229 152L231 152L235 149L278 149L279 150L291 150L292 151L295 151L296 152L301 152L302 153L306 153L307 154L312 154L316 156L321 156L322 157L327 157L328 158L335 158L339 160L343 160L344 161L348 161L349 162L352 162L362 167L368 173L369 176L371 178L371 188L370 189L371 190L371 195L370 196L370 199L368 201L368 203L367 205L364 208L363 211L358 216L358 217L355 220L355 221L344 232L343 232L338 236L336 236L335 237L333 237L331 238M218 157L219 159L222 156M218 217L218 218L220 220L221 219M252 158L265 158L266 159L269 159L270 160L278 160L279 161L286 161L287 162L292 162L293 163L298 163L302 165L306 165L307 166L311 166L312 167L318 167L322 169L326 169L327 170L331 170L332 171L337 171L340 173L344 173L348 175L351 175L353 177L355 177L359 179L364 183L365 183L372 190L373 192L373 200L372 201L371 208L370 210L367 213L365 217L362 220L361 223L359 225L357 229L350 236L348 236L347 237L344 237L340 239L287 239L286 238L279 238L276 236L272 236L271 235L267 235L266 234L263 234L260 232L257 232L253 230L250 230L247 228L240 227L234 224L232 224L231 223L228 223L224 221L215 213L214 211L214 209L213 208L213 206L211 204L211 181L212 180L212 174L214 171L215 164L217 161L217 158L219 154L224 148L227 147L229 145L232 145L233 144L267 144L268 145L278 145L279 146L288 146L289 147L292 147L293 148L301 148L302 149L310 149L310 150M351 235L352 235L357 230M358 216L359 216L362 213M363 168L363 167L366 170" stroke="#ffffff"/>';
  return s;
}
/* a menu you can move around with arrows, j/k or the letters. rows are [text, key, what it does] */
function makeList(items) {
  const box = el('div', { class: 'list' });
  items.forEach(([t, k, go], i) => box.append(el('button', { 'data-key': k, onclick(e) { go(e.currentTarget); } }, t, el('span', { 'aria-hidden': 'true' }, k))));
  const pick = i => {
    const rows = box.rows();
    at = (i + rows.length) % rows.length;
    rows.forEach((b, k) => b.toggleAttribute('data-at', k === at));
    box.style.setProperty('--at', rows[at].offsetTop + rows[at].offsetHeight / 2 - 12 + 'px');
  };
  box.rows = () => [...box.querySelectorAll('button')];
  box.pick = pick;
  box.onmouseover = box.onfocusin = e => { const b = e.target.closest('button'); if (b) pick(box.rows().indexOf(b)); };
  box.addEventListener('focusin', box.onfocusin);
  return box;
}
function showMenu() {
  show('menu', () => {
    const h = el('h1', { 'aria-label': 'hangman party' }, el('span', { 'aria-hidden': 'true' }, [...'hangman party'].map(c => c === 'a' ? el('i', {}, el('b', {}, 'a')) : c)));
    setTimeout(() => h.classList.add('done'), 850);
    const items = [
      ['make a room', 'm', () => showWho()],
      ['join a room', 'r', () => showCode()],
      [dayDone() ? 'word of the day, done' : 'word of the day', 'd', () => playSolo(today())],
      ['play alone', 'a', showSolo],
      ['stats', 's', showStats],
      [Sound.on ? 'sound on' : 'sound off', 'o', b => { $('#mute').click(); b.firstChild.textContent = Sound.on ? 'sound on' : 'sound off'; }]
    ];
    const box = makeList(items);
    fillRooms(box);
    at = Math.min(at, items.length - 1);
    setTimeout(() => box.pick(at));
    const dead = store.get('stats', {}).hanged || 0;
    const by = el('p', { class: 'by' }, 'made by ', el('a', { href: 'https://vihar.cc', target: '_blank', rel: 'noopener' }, 'vihar modugula'));
    const foot = el('p', { class: 'foot note', role: 'status' }, status || (dead ? `you've died ${dead === 1 ? 'once' : dead + ' times'}` : ''));
    status = '';
    return [mark(), h, by, box, foot];
  });
}
/* public rooms get their own bit under the menu, the keys work on them too */
function fillRooms(box) {
  const rooms = Board.list.filter(r => r.n < r.max).slice(0, 5);
  box.querySelector('.rooms')?.remove();
  box.append(el('div', { class: 'rooms' }, el('h2', {}, 'public rooms'), rooms.length ? rooms.map(r =>
    el('button', { class: 'open', 'aria-label': `join ${r.name}, ${r.n} of ${r.max} people${r.on ? ', already playing' : ''}`, onclick() { invited = r.code; showWho(); } },
      el('b', {}, r.name), el('span', {}, `${r.on ? 'playing ' : ''}${r.n}/${r.max}`))) : el('p', { class: 'note' }, 'none open right now')));
}
Board.onlist = () => { const box = $('.list'); if (screen === 'menu' && box?.pick) { fillRooms(box); box.pick(Math.min(at, box.rows().length - 1)); } };
function boardTick() {
  if (typeof Peer === 'undefined') return;
  const S = Net.S;
  if (mode === 'out') Board.set('look');
  else if (Net.role === 'host' && S?.pub) Board.set('host', { code: Net.code, name: roomName(S), n: players(S).filter(p => p.on && !p.bot).length, max: roomMax(S), on: S.phase !== 'lobby' });
  else Board.set(null);
}

/* arrows or j/k to move, enter to pick, or just press the letter */
addEventListener('keydown', e => {
  if (menu.hidden || $('#box').open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && screen !== 'menu') return back();
  const box = $('.list');
  if (!box) return;
  const step = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[e.key];
  if (step) { e.preventDefault(); box.pick(at + step); box.rows()[at].focus({ preventScroll: true }); }
  else if (e.key === 'Enter' && !e.target.matches('button, a')) { e.preventDefault(); box.rows()[at].click(); }
  else if (!e.repeat) { const b = box.querySelector(`[data-key="${CSS.escape(e.key)}"]`); if (b) { e.preventDefault(); box.pick(box.rows().indexOf(b)); b.click(); } }
});
function back() {
  invited = ''; history.replaceState(null, '', location.pathname);
  showMenu();
}
const wiggle = n => { n.focus(); n.animate([{ translate: '0' }, { translate: '-8px' }, { translate: '8px' }, { translate: '0' }], 260); };

function showCode() {
  show('code', () => {
    const code = el('input', { class: 'field', inputmode: 'numeric', placeholder: '4821', 'aria-label': 'Room code', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', 'data-focus': true });
    const note = el('p', { class: 'note', role: 'status' }, 'or just open the link they sent');
    return [el('h2', {}, "what's the code?"), el('form', { class: 'who', onsubmit(e) {
      e.preventDefault();
      const c = codeIn(code.value);
      if (!c) { setText(note, "that's not a code, it's 4 numbers"); return wiggle(code); }
      invited = c; showWho();
    } }, code, note, el('button', { class: 'btn' }, 'next'), el('button', { class: 'link', type: 'button', onclick: back }, 'back'))];
  });
}
/* you, your name and the colours. for the start screen and the lobby */
function whoBits(who, taken = [], changed) {
  const fig = figure(), stand = el('div', { class: 'stand' }, fig);
  const draw = () => { stand.style.setProperty('--c', COL[who.col]); pose(fig, { stand: true, up: !!who.name, face: who.name ? 'happy' : 'ok' }); };
  const name = el('input', { class: 'field', maxlength: 12, placeholder: 'your name', 'aria-label': 'Your name', autocomplete: 'off', spellcheck: 'false', value: who.name, 'data-focus': true });
  name.oninput = () => { who.name = cleanText(name.value, 12); draw(); changed?.(); };
  const heads = el('div', { class: 'heads', role: 'radiogroup', 'aria-label': 'Your colour' });
  COL.forEach((c, i) => heads.append(el('button', {
    type: 'button', role: 'radio', 'aria-label': COL_NAME[i] + (taken.includes(i) ? ', taken' : ''), 'aria-checked': String(i === who.col), disabled: taken.includes(i), style: '--c:' + c,
    onclick() { who.col = i; [...heads.children].forEach((b, k) => b.setAttribute('aria-checked', String(k === i))); draw(); changed?.(); }
  })));
  draw();
  return { stand, name, heads };
}
const saveMe = () => { store.set('name', me.name); store.set('col', me.col); };
function showWho() {
  show('who', () => {
    const { stand, name, heads } = whoBits(me, [], saveMe);
    return [el('h2', {}, invited ? 'joining ' + (Board.list.find(r => r.code === invited)?.name || invited) : 'who are you?'), el('form', { class: 'who', onsubmit(e) {
      e.preventDefault();
      if (!me.name) return wiggle(name);
      enter(invited || newCode(), !invited);
    } }, stand, name, heads, el('button', { class: 'btn' }, invited ? 'join' : 'make the room'), el('button', { class: 'link', type: 'button', onclick: back }, 'back'))];
  });
}
/* same thing from the lobby */
const canChange = () => mode === 'in' && Net.S?.phase === 'lobby' && !onBoard();
function openMe() {
  if (!canChange()) return;
  const S = Net.S, box = $('#box'), p = player(S, Net.pid), who = { name: p.name, col: p.col };
  const used = S.pl.filter(x => x !== p).map(x => x.col), taken = new Set(used).size < COLS ? used : [];
  const { stand, name, heads } = whoBits(who, taken);
  delete box.dataset.boss;
  box.replaceChildren(el('form', { class: 'who', 'aria-label': 'Change your name or colour', onsubmit(e) {
    e.preventDefault();
    if (!who.name) return wiggle(name);
    Object.assign(me, who); saveMe();
    Net.name = me.name; Net.col = me.col;
    act({ t: 'me', ...who });
    box.close();
  } }, stand, name, heads, el('button', { class: 'btn' }, 'save'), el('button', { class: 'link', type: 'button', onclick() { box.close(); } }, 'cancel')));
  box.showModal();
}

function newPid() {
  const id = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.random() * 36 | 0]).join('');
  tab.set('pid', id);
  return id;
}

/* ---- in and out of rooms ---- */
let waiting = new Map(), mode = 'out';
function enter(code, fresh, saved) {
  if (typeof Peer === 'undefined') { status = "couldn't load peerjs, check your wifi and refresh"; invited = ''; return showMenu(); }
  mode = 'in'; invited = code; readTo = 0;
  Net.name = me.name; Net.col = me.col;
  tab.set('room', code);
  history.replaceState(null, '', '#' + code);
  show('joining', () => [mark(), el('p', { class: 'big', style: 'font-size:24px;margin-top:26px', id: 'joining', role: 'status' }, fresh ? 'making the room...' : 'joining...'),
    el('button', { class: 'link', style: 'margin-top:14px', onclick: () => leave() }, 'cancel')]);
  Net.open(code, fresh, saved);
}
/* swap the start screen for the room */
function openRoom() {
  if (!$('#room').hidden) return;
  clearTimeout(menuTimer);
  menu.hidden = true; menu.replaceChildren();
  for (const id of ['#top', '#room', '#chat']) $(id).hidden = false;
  document.body.classList.add('room');
  $('#room').animate([{ opacity: 0 }, { opacity: 1 }], 260);
}
function leave(why = '') {
  Net.close();
  $('#box').close();
  mode = 'out'; invited = ''; status = why; waiting.clear(); typers.clear(); typed = 0; chatIn.value = ''; drawTyping();
  tab.set('room', null); tab.set('game', null); tab.set('solo', null);
  history.replaceState(null, '', location.pathname);
  panelKey = signKey = ''; panel.replaceChildren(); sign.replaceChildren(); $('#log').replaceChildren(); $('#chat').classList.remove('open');
  drawPeople([]);
  showMenu();
}

/* ---- chat ---- */
let readTo = 0;
const chat = $('#chat'), log = $('#log'), chatIn = $('#chatIn'), narrow = matchMedia('(max-width: 960px)');
const chatSeen = () => !narrow.matches || chat.classList.contains('open');
function drawChat(S) {
  document.body.classList.toggle('nochat', S.quiet);
  if (S.quiet) { chat.classList.remove('open'); if (chatIn.value) { chatIn.value = ''; typed = 0; } }
  $('#talk').hidden = S.quiet;
  const last = S.chat.at(-1)?.k || 0;
  if (log.dataset.k !== String(last) || log.children.length !== S.chat.length) {
    const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 60, mine = S.chat.at(-1)?.id === Net.pid;
    const tidy = S.censor ? bleep : t => t;   // hides what was said before it got switched on too
    log.replaceChildren(...S.chat.map(m => m.id ? el('p', { style: '--c:' + (COL[m.c] || COL[0]) }, el('b', {}, tidy(m.n)), tidy(m.x)) : el('p', { class: 'sys' }, tidy(m.x))));
    log.dataset.k = last;
    if (stuck || mine) log.scrollTop = log.scrollHeight;
  }
  if (chatSeen()) readTo = last;
  const fresh = S.chat.filter(m => m.id && m.id !== Net.pid && m.k > readTo).length;
  setText($('#talk'), fresh ? `chat (${fresh})` : 'chat');
}
/* the three dots. over their head, or in the chat when that's covering the game */
const typers = new Map();
let typed = 0;
const dots = c => el('span', { class: 'dots ' + (c || '') }, el('i'), el('i'), el('i'));
function drawTyping() {
  const S = Net.S, box = $('#typing'), on = mode === 'in' && S ? S.pl.filter(p => p.on && Date.now() - (typers.get(p.id) || 0) < 4000) : [], covered = narrow.matches && chat.classList.contains('open');
  const key = covered ? on.map(p => p.id + p.name + p.col).join() : '';
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    if (key) box.style.setProperty('--c', on.length > 1 ? 'var(--cream)' : COL[on[0].col]);
    box.replaceChildren(...(key ? [el('b', {}, on.length > 2 ? on.length + ' people' : list(on.map(p => p.name))), dots()] : []));
  }
  for (const [id, s] of slots) {
    const has = s.el.querySelector('.over'), want = !covered && on.some(p => p.id === id);
    if (want) { headUp(s); s.el.querySelector('.bubble')?.remove(); }
    if (want && !has) s.el.append(dots('over')); else if (!want && has) has.remove();
  }
}
function tellTyping() {
  const on = !!chatIn.value.trim();
  if (on ? Date.now() - typed < 1500 : !typed) return;
  typed = on ? Date.now() : 0;
  act({ t: 'typing', on });
}
chatIn.oninput = tellTyping;
chatIn.placeholder = narrow.matches ? 'say something' : 'press enter to chat';
$('#talk').onclick = () => { chat.classList.add('open'); log.scrollTop = log.scrollHeight; drawChat(Net.S); chatIn.focus({ preventScroll: true }); };
$('#chatBack').onclick = () => { chat.classList.remove('open'); chatIn.blur(); };
$('#send').onpointerdown = e => e.preventDefault();   // keep the phone keyboard up
$('#chatForm').onsubmit = e => {
  e.preventDefault();
  const x = chatIn.value.trim();
  if (!x) return chatIn.blur();
  if (!act({ t: 'chat', x })) return;
  chatIn.value = ''; typed = 0;
  // still got letters to guess? give the keyboard back
  const b = Net.S.phase === 'play' && mine();
  if (b && !b.d && !narrow.matches) chatIn.blur();
};
chatIn.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); $('#chatBack').click(); } };

$('#home').onclick = $('#out').onclick = () => { if (mode === 'in') leave(); };
addEventListener('hashchange', () => {
  const c = codeIn(location.hash);
  if (!c || c === Net.code) return;
  if (mode === 'in') leave();
  invited = c; history.replaceState(null, '', '#' + c); showHome();
});
addEventListener('pagehide', () => { Board.set(null); if (Net.code) { const c = Net.code; Net.close(); tab.set('room', c); } });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

let netState = '';
Net.onstatus = s => {
  netState = s;
  if (s === 'taken') { enter(newCode(), true); return true; }
  if (s === 'full') return leave("that room's full");
  if (s === 'kicked') return leave("you got kicked from that room");
  if (s === 'dead') return leave("couldn't connect to that room. try the same wifi or just make a new one");
  if (s === 'dup') { Net.pid = newPid(); return enter(Net.code, false); }   // copied tab, make it its own person
  const j = $('#joining');
  if (j && s === 'quiet') setText(j, "found the room but it's not answering, trying again");
  if (j && s === 'offline') setText(j, "can't reach the server, still trying");
  if (Net.S && player(Net.S, Net.pid)) render();
};

/* ---- the game ---- */
/* true if this screen is only the board, for a tv or the class computer */
const onBoard = () => !!Net.S && Net.S.tv === Net.pid;
const mine = () => { const S = Net.S, b = boardOf(S, Net.pid); return S.by === Net.pid || onBoard() ? null : b; };
const nameOf = id => id === Net.pid ? 'you' : player(Net.S, id)?.name || 'someone';
const act = m => Net.send(m);
const say = t => { const p = el('p', {}, t), box = $('#live'); box.append(p); while (box.children.length > 3) box.firstChild.remove(); };

function guess(l) {
  const S = Net.S, b = mine();
  if (mode !== 'in' || !S || S.phase !== 'play' || !b || b.d || b.g.includes(l) || waiting.has(l) || Net.now() < S.st) return;
  if (teamWait(S) > 0) { flash(`wait, someone else's turn`); return; }
  if ((shared(S) || heist(S)) && waiting.size) return;
  if (S.v[Net.pid] === l) return;
  waiting.set(l, Date.now());   // first, the host hears itself straight away
  if (!act({ t: 'g', n: S.n, l })) waiting.delete(l);
  render();
}
const teamWait = S => turnWait(S, Net.pid, Net.now());
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.matches('input, textarea') || $('#box').open) return;
  if (mode !== 'in' || $('#room').hidden) return;
  if (e.key === 'Enter' && !e.target.matches('button') && !narrow.matches && !Net.S?.quiet) { e.preventDefault(); chatIn.focus(); }
  if (e.key === 'Enter' && !e.target.matches('button')) $('#after .btn')?.click();
  if (/^[a-z]$/i.test(e.key)) guess(e.key.toLowerCase());
});

let flashText = '', flashEnd = 0;
function flash(t, ms = 2200) { flashText = t; flashEnd = Date.now() + ms; const s = $('#say'); if (s) setText(s, t); }

Net.onchange = fx => {
  const S = Net.S;
  if (!player(S, Net.pid) && !fx.some(f => f.k === 'kicked' && f.id === Net.pid)) return;
  if (S.w) noteSeen(S.w);
  if (fx.some(f => f.k === 'reveal')) say(`the word was ${wordOf(S, Net.pid)}`);
  for (const f of fx) {
    const mineToo = f.id === Net.pid, who = nameOf(f.id), key = boardKey(S, f.id), team = key !== f.id && key === boardKey(S, Net.pid);
    if (f.k === 'vote' && mineToo) { waiting.clear(); Sound.tick(); }
    if (f.k === 'votes') {
      const all = Object.keys(f.v).length, same = f.n === all && all > 1 ? 'everyone' : f.tie ? 'tie' : `${f.n} of ${all}`;
      waiting.clear();
      Sound[f.hit ? 'hit' : 'miss']();
      if (f.v[Net.pid] && !S.w.includes(f.v[Net.pid])) tally({ k: 'miss', l: f.v[Net.pid] });
      for (const id in f.v) bubble(id, f.v[id]);
      if (!f.hit && slots.has('*')) jolt(slots.get('*').fig);
      const t = same === 'tie' ? `it was a tie, went with ${f.l}` : `${same} said ${f.l}`;
      flash(t + (f.hit ? '' : ', nope'), 3000); say(`${t}, ${f.hit ? 'right' : `wrong, ${LIVES - S.b['*'].x} left`}`);
    }
    if (S.boss && (f.k === 'hit' || f.k === 'miss')) {
      waiting.delete(f.l);
      if (!mineToo) { Sound[f.k](); flash(f.n ? `${who} hit it for ${f.n}` : `${who} tried ${f.l}, nope`); }
      if (f.n) $('#bossbar')?.animate([{ translate: '0' }, { translate: '-9px 2px' }, { translate: '7px -2px' }, { translate: '0' }], 240);
    }
    if (f.k === 'beaten') Sound.solved();
    if (f.k === 'hit' || f.k === 'miss') {
      if (mineToo) { waiting.delete(f.l); Sound[f.k](); if (f.k === 'miss') navigator.vibrate?.(40); tally(f); }
      else if (team) Sound[f.k]();
      if (f.k === 'miss') { const s = slots.get(key); if (s) jolt(s.fig); }
      if (team && !mineToo) flash(f.k === 'hit' ? `${who} found ${f.l}` : `${who} tried ${f.l}, nope`);
    }
    if (f.k === 'solved' || f.k === 'hanged') {
      if (mineToo || team || onBoard()) Sound[f.k]();
      if (!mineToo && !team) flash(f.k === 'solved' ? `${who} got it` : `${who} died`);
      if (mineToo && !team) bump(f.k);
    }
    if ((f.k === 'hit' || f.k === 'miss') && (mineToo || team)) {
      const n = LIVES - boardOf(S, f.id).x;
      say(`${mineToo ? '' : who + ' tried '}${f.l}, ${f.k === 'hit' ? 'right' : `wrong, ${n} left`}`);
    }
    if (f.k === 'solved' || f.k === 'hanged') say(f.k === 'solved' ? `${team ? 'saved' : who + ' got it'}` : `${team ? 'hanged' : who + (mineToo ? ' are' : ' is') + ' hanged'}`);
    if (f.k === 'round') { lastDone = ''; waiting.clear(); flashEnd = 0; }
    if (f.k === 'last') { document.querySelectorAll('.bubble').forEach(b => b.remove()); say(`${who === 'you' ? 'your' : who + "'s"} last words: ${f.x}`); if (!mineToo) Sound.tick(); }
    if (f.k === 'typing' && !mineToo) f.on ? typers.set(f.id, Date.now()) : typers.delete(f.id);
    if (f.k === 'chat') {
      typers.delete(f.id);
      if (f.x.length < 17) bubble(f.id, f.x); else if (!mineToo && !chatSeen()) flash(`${who}: ${f.x.slice(0, 60)}`, 3500);
      if (!mineToo) Sound.tick();
    }
    if (f.k === 'join' && !mineToo) { Sound.join(); flash(`${who} ${f.back ? 'came back' : 'is here'}`); }
    if (f.k === 'left') flash(`${f.n} left`);
    if (f.k === 'censor') document.querySelectorAll('.bubble').forEach(b => b.remove());
    if (f.k === 'timeup') Sound.hanged();
    if (f.k === 'reveal') {
      waiting.clear(); flashEnd = 0;
      if (S.boss?.hp > 0 || (S.h && S.h.won === 1 - sideOf(S, Net.pid))) Sound.hanged();
      if (!team && !S.boss && S.b[Net.pid]?.d === 0) { const s = store.get('stats', {}); s.run = 0; store.set('stats', s); }
    }
    if (f.k === 'kicked') { if (mineToo) return leave('you got kicked'); Sound.miss(); }
    if (f.k === 'end') finale(S);
  }
  if (S.solo) saveSolo(S); else tab.set('game', { code: Net.code, S });
  render();
};

function finale(S) {
  if (onBoard()) { confetti(); return Sound.win(); }
  const all = players(S), top = Math.max(...all.map(p => p.pts)), side = sideOf(S, Net.pid), won = heist(S) ? S.score[side] > S.score[1 - side] : shared(S) ? S.saved > S.total / 2 : player(S, Net.pid).pts === top && top > 0;
  const s = store.get('stats', {});
  s.games = (s.games || 0) + 1;
  if (won && all.some(p => !p.bot && p.id !== Net.pid)) s.wins = (s.wins || 0) + 1;
  store.set('stats', s);
  if (won || all.length > 1) confetti();
  won ? Sound.win() : Sound.solved();
}
function tally(f) {
  if (f.k !== 'miss') return;
  const s = store.get('stats', {});
  s.bad ||= {}; s.bad[f.l] = (s.bad[f.l] || 0) + 1;
  store.set('stats', s);
}
function bump(k) {
  const s = store.get('stats', {});
  s[k] = (s[k] || 0) + 1;
  s.run = k === 'solved' ? (s.run || 0) + 1 : 0;
  s.best = Math.max(s.best || 0, s.run);
  store.set('stats', s);
}
function showStats() {
  const s = store.get('stats', {}), bad = Object.entries(s.bad || {}).sort((a, b) => b[1] - a[1])[0];
  const row = (a, b) => [el('dt', {}, a), el('dd', {}, String(b))];
  $('#box').replaceChildren(el('h2', {}, 'stats'),
    s.games || s.solved || s.hanged ? el('dl', {}, row('games', s.games || 0), row('wins', s.wins || 0), row('words solved', s.solved || 0),
      row('times you died', s.hanged || 0), row('best streak', s.best || 0), bad ? row('worst letter', bad[0]) : null)
      : el('p', {}, 'no games yet'),
    el('button', { class: 'link', onclick() { $('#box').close(); } }, 'close'));
  $('#box').showModal();
}
/* ---- host stuff ---- */
$('#boss').append(crownIcon());
const openBoss = $('#boss').onclick = () => { $('#box').dataset.key = ''; $('#box').dataset.boss = 1; drawBoss(Net.S); $('#box').showModal(); };
$('#box').onclose = () => { delete $('#box').dataset.boss; };
function drawBoss(S) {
  const box = $('#box');
  if (!box.dataset.boss) return;
  if (mode !== 'in' || S.host !== Net.pid) return box.close();
  const others = S.pl.filter(p => p.id !== Net.pid), key = S.phase + JSON.stringify([S.quiet, S.censor, S.tv, others.map(p => [p.id, p.name, p.on, p.col])]);
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const skip = { play: 'skip this word', reveal: 'next word', pick: 'pick one for them' }[S.phase];
  const held = box.contains(document.activeElement) && document.activeElement.dataset.f, idle = ['lobby', 'end'].includes(S.phase);
  const row = (label, k, now, opts, off) => el('div', { class: 'set' }, el('span', { class: 'lab' }, label), el('div', { class: 'opts', role: 'radiogroup', 'aria-label': label },
    opts.map(([v, t]) => el('button', { class: 'opt', role: 'radio', 'aria-checked': String(now === v), 'data-f': k + v, disabled: off, onclick: () => act({ t: 'set', k, v }) }, t))));
  box.replaceChildren(el('h2', {}, 'host stuff'),
    row('chat', 'quiet', S.quiet, [[false, 'on'], [true, 'off']]),
    row('censor', 'censor', S.censor, [[false, 'off'], [true, 'on']], !globalThis.ProfanityFilter),
    el('p', { class: 'note' }, 'stars out bad words in chat and changes bad names'),
    row('this screen', 'tv', onBoard(), [[false, 'playing'], [true, 'just the board']], !idle),
    el('p', { class: 'note' }, idle ? `the board is for a tv or class computer. it doesn't play, and up to ${CLASS_MAX} people can join` : 'you can change this one after the game'),
    others.length ? el('div', { class: 'boss' }, others.map(p => el('div', { style: '--c:' + COL[p.col] },
      el('b', {}, p.name),
      p.on && !p.bot && el('button', { class: 'link', 'aria-label': `Make ${p.name} host`, onclick() { act({ t: 'host', id: p.id }); box.close(); } }, 'make host'),
      p.bot ? el('button', { class: 'link', 'aria-label': `Remove ${p.name}`, onclick() { act({ t: 'kick', id: p.id }); } }, 'remove') : el('button', { class: 'link', 'aria-label': `Kick ${p.name}`, onclick(e) {   // ask once, they can't come back
        const b = e.currentTarget;
        if (b.dataset.sure) return act({ t: 'kick', id: p.id });
        b.dataset.sure = 1; setText(b, 'sure?'); b.setAttribute('aria-label', `Really kick ${p.name}?`);
      } }, 'kick')))) : el('p', { class: 'note' }, 'no one else here yet'),
    el('div', { class: 'row' },
      skip && el('button', { class: 'link', onclick() { act({ t: 'skip' }); box.close(); } }, skip),
      S.phase !== 'lobby' && el('button', { class: 'link', onclick() { act({ t: 'lobby' }); box.close(); } }, 'end the game'),
      el('button', { class: 'link', onclick() { box.close(); } }, 'close')));
  if (held) box.querySelector(`[data-f="${held}"]`)?.focus();
}
/* ---- your own word list ---- */
function openWords() {
  const box = $('#box'), S = Net.S;
  delete box.dataset.boss;
  const area = el('textarea', { rows: 8, 'aria-label': 'Your words, one on each line', autocapitalize: 'none', spellcheck: 'false', placeholder: 'wombat\nmia\nmr smith' });
  area.value = (S.cfg.own.length ? S.cfg.own : store.get('own', [])).join('\n');
  const read = () => {
    const raw = area.value.split(/[\n,]/).map(x => x.trim()).filter(Boolean);
    return { good: [...new Set(raw.map(cleanWord).filter(Boolean))].slice(0, OWN_MAX), bad: raw.filter(x => !cleanWord(x)) };
  };
  const note = el('p', { class: 'note', role: 'status' });
  const count = area.oninput = () => {
    const { good, bad } = read();
    setText(note, bad.length ? `can't use ${list(bad.slice(0, 3).map(x => x.slice(0, 20)))}${bad.length > 3 ? ` and ${bad.length - 3} more` : ''}. has to be 2 to 20 letters, no numbers`
      : good.length ? `${many(good.length, 'word')}${good.length === OWN_MAX ? ", that's the max" : ''}` : 'one on each line. names work too');
  };
  count();
  box.replaceChildren(el('h2', {}, 'your words'), el('form', { class: 'words', onsubmit(e) {
    e.preventDefault();
    const { good } = read();
    if (!good.length) return wiggle(area);
    store.set('own', good);
    act({ t: 'cfg', c: { own: good, list: 'own' } });
    box.close();
  } }, area, note, el('div', { class: 'row' }, el('button', { class: 'btn' }, 'use these'), el('button', { class: 'link', type: 'button', onclick() { box.close(); } }, 'cancel'))));
  box.showModal(); area.focus();
}
$('#box').onclick = e => { if (e.target === $('#box')) $('#box').close(); };

/* ---- drawing the room ---- */
function render() {
  const S = Net.S;
  if (mode !== 'in' || !S || !player(S, Net.pid)) return;
  openRoom();
  document.title = 'hangman party, ' + (Net.code || (S.solo?.day ? 'word of the day' : 'playing alone'));
  if ($('#box .who') && !canChange()) $('#box').close();
  document.body.classList.toggle('tv', onBoard());
  document.body.dataset.look = S.phase === 'lobby' ? 'lobby' : S.phase === 'end' ? 'end' : 'game';
  drawRoom(S);
  ({ lobby: lobbyView, pick: pickView, play: playView, reveal: playView, end: endView })[S.phase](S);
  topStrip(S);
  drawChat(S);
  drawTyping();
}

function drawRoom(S) {
  const out = [], two = heist(S), team = shared(S) || two, letterCount = letters(S.w).length;
  const all = two ? players(S).sort((a, b) => a.team - b.team) : players(S), ranked = [...all].sort((a, b) => b.pts - a.pts), best = ranked[0]?.pts;
  // a whole class only fits on the board, everyone else sees themselves and the top few
  let shown = all;
  if (all.length > ROOM_MAX && (!onBoard() || S.phase === 'end')) {
    const top = ranked.filter(p => p.id !== Net.pid).slice(0, onBoard() ? ROOM_MAX : ROOM_MAX - 1);
    shown = all.filter(p => p.id === Net.pid || top.includes(p));
  }
  for (const p of S.phase === 'end' && !team ? ranked.filter(p => shown.includes(p)) : shown) {
    const b = team ? null : S.b[p.id], v = { id: p.id, name: p.name, col: p.col, off: !p.on, host: p.id === S.host && !S.solo };
    const stand = (up, face = up ? 'happy' : 'ok') => ({ stand: true, up, face });
    if (S.phase === 'lobby') { v.pose = stand(p.rdy || p.id === S.host); v.sub = p.id === S.host ? 'host' : p.bot ? p.bot + (shown.length > 4 ? '' : ' bot') : p.rdy ? 'ready' : shown.length > 5 ? '' : 'not ready'; }
    else if (S.phase === 'end') {
      const place = ranked.filter(x => x.pts > p.pts).length, won = two ? S.score[p.team] > S.score[1 - p.team] : team ? S.saved > S.total / 2 : p.pts === best && best > 0;
      v.pose = stand(won, won ? 'happy' : place === ranked.length - 1 && ranked.length > 1 && !team ? 'worry' : 'ok');
      v.sub = team ? `${p.hit} right${innerWidth < 640 || shown.length > 5 ? '' : `, ${p.miss} wrong`}` : String(p.pts);
      if (!team && best > 0) v.step = [66, 40, 20][place] || 0;
    } else if (S.phase === 'pick' && two) { const t = S.h.by.indexOf(p.id); v.pose = stand(t >= 0); v.sub = t < 0 ? '' : S.h.w[t] ? 'done' : 'writing'; }
    else if (S.phase === 'pick') { v.pose = stand(p.id === S.by); v.sub = p.id === S.by ? 'picking' : String(p.pts); }
    else if (b) {
      const seen = p.id === Net.pid && S.phase === 'play' ? b.g + [...waiting.keys()].join('') : b.g;
      v.pose = b.d === 1 ? stand(true) : { x: b.x, face: b.d === 2 ? 'dead' : b.x >= 4 ? 'worry' : 'ok' };
      if (S.boss && (S.phase === 'reveal' || b.d !== 2)) v.sub = '+' + b.got;
      else if (S.phase === 'play' && !b.d) v.sub = `${letters(S.w).filter(l => seen.includes(l)).length}/${letterCount}`;
      else if (S.solo) v.sub = b.d === 1 ? 'got it' : b.d === 2 ? 'dead' : 'too slow';
      else v.sub = S.phase === 'reveal' ? (b.got ? '+' + b.got : S.cfg.mode !== 'race' ? '+0' : b.d === 2 ? 'dead' : 'too slow') : b.d === 1 ? 'got it' : 'dead';
    } else {
      const setter = p.id === S.by, guy = team && S.b[boardKey(S, p.id)], saved = guy && (guy.d === 1 || (two && S.h?.won === p.team));
      v.pose = stand(saved || (setter && S.phase === 'play'), guy && (guy.d === 2 || (two && S.h?.won === 1 - p.team)) ? 'worry' : saved || setter ? 'happy' : 'ok');
      v.sub = setter ? (S.phase === 'reveal' && S.cfg.mode === 'stump' ? (S.setGot ? '+' + S.setGot : '+0') : 'picked it') : voting(S) && S.phase === 'play' && p.on ? (S.v[p.id] ? 'picked' : 'thinking') : team ? `${p.hit} right` : '';
    }
    v.said = S.said[p.id];
    out.push(v);
  }
  const teamOf = id => player(S, id).team;
  if (two) { const i = out.findIndex(v => teamOf(v.id) === 1); if (i > 0) out[i].gap = true; }
  if (two && S.b['*0'] && S.phase !== 'end') {
    const my = sideOf(S, Net.pid);
    for (const t of [1, 0]) {
      const from = out.findIndex(v => player(S, v.id)?.team === t), n = shown.filter(p => p.team === t).length;
      const at = n ? from + Math.ceil(n / 2) : t ? out.length : 0, b = S.b['*' + t], won = b.d === 1 || S.h.won === t;
      out.splice(at, 0, { id: '*' + t, name: shown.length > 4 ? 'guy' : my == null ? SIDES[t] + ' guy' : my === t ? 'your guy' : 'their guy', col: 0, gap: !n && t === 1,
        sub: won ? 'saved' : b.d === 2 ? 'dead' : S.phase === 'reveal' ? 'too slow' : many(LIVES - b.x, 'life').replace('lifes', 'lives'),
        pose: won ? { stand: true, up: true, face: 'happy' } : { x: b.x, face: b.d === 2 ? 'dead' : b.x >= 4 ? 'worry' : 'ok' } });
    }
  }
  if (team && S.b['*'] && S.phase !== 'end') {
    const b = S.b['*'];
    out.splice(Math.ceil(out.length / 2), 0, { id: '*', name: 'this guy', col: 0, sub: b.d === 1 ? 'saved' : b.d === 2 || S.phase === 'reveal' ? 'dead' : many(LIVES - b.x, 'life').replace('lifes', 'lives'),
      pose: b.d === 1 ? { stand: true, up: true, face: 'happy' } : { x: b.x, face: b.d === 2 ? 'dead' : b.x >= 4 ? 'worry' : 'ok' } });
  }
  const tidy = S.censor ? bleep : t => t;
  for (const v of out) { v.said ||= S.said[v.id]; if (v.said) v.said = tidy(v.said); }
  drawPeople(out);
}

function topStrip(S) {
  const playing = ['pick', 'play', 'reveal'].includes(S.phase), info = $('#info'), side = sideOf(S, Net.pid) || 0;
  setText(info, netState === 'moving' ? 'switching host...' : netState !== 'in' ? 'reconnecting...' : S.solo ? (S.solo.day ? 'word of the day' : soloBot(S) ? `you vs ${soloBot(S).name}` : 'playing alone') : playing ? `${onBoard() ? `join with ${Net.code}, ` : ''}${S.boss ? 'boss' : heist(S) && innerWidth < 480 ? '' : `${innerWidth < 480 ? '' : 'word '}${S.n} of ${S.total - (hasBoss(S) ? 1 : 0)}`}${players(S).length > ROOM_MAX && innerWidth > 480 ? `, ${players(S).filter(p => p.on).length} playing` : ''}${heist(S) ? innerWidth < 480 ? `${S.score[side]} to ${S.score[1 - side]}` : `, ${onBoard() ? 'left' : 'you'} ${S.score[side]}, ${onBoard() ? 'right' : 'them'} ${S.score[1 - side]}` : ''}` : '');
  $('#boss').hidden = S.host !== Net.pid || !!S.solo;
  drawBoss(S);
  const left = Math.ceil((S.dl - Net.now()) / 1000), clock = $('#clock'), show = ['pick', 'play'].includes(S.phase) && Net.now() >= S.st && !S.solo;
  clock.hidden = !show;
  if (show) {
    const t = String(Math.max(0, S.phase === 'play' ? Math.min(left, S.cfg.secs) : left));
    if (clock.textContent !== t) {
      clock.textContent = t;
      if (left <= 10 && left > 0 && S.phase === 'play' && !mine()?.d) Sound.tick();
    }
    clock.classList.toggle('low', left <= 10 && S.phase === 'play');
  }
  // 3, 2, 1
  const c = S.phase === 'play' && Math.ceil((S.st - Net.now()) / 1000);
  const n = c > 0 && c < 4 && countIn(S) ? String(c) : '', count = $('#count');
  if (count.textContent !== n) { count.replaceChildren(...(n ? [el('b', {}, n)] : [])); if (n) Sound.tick(); }
  if (S.phase === 'play' || S.phase === 'reveal') setSign('none', () => []);
}

const showPub = () => sign.querySelectorAll('[data-pub]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.pub === String(!!Net.S?.pub))));
function lobbyView(S) {
  const host = S.host === Net.pid, code = Net.code;
  const tv = onBoard(), at = (location.host + location.pathname).replace(/(index\.html|\/)$/, '');
  setSign('room' + code + host + tv, () => {
    const b = el('button', { class: 'btn', onclick() {
      const link = location.origin + location.pathname + '#' + code;
      const said = t => { setText(b, t); setTimeout(() => setText(b, 'copy link'), 1600); };
      navigator.clipboard?.writeText(link).then(() => said('copied'), () => { prompt('copy this link', link); }) ?? prompt('copy this link', link);
    } }, 'copy link');
    const pub = el('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'who can join' }, [['private', false], ['public', true]].map(([t, v]) =>
      el('button', { class: 'opt', role: 'radio', 'data-pub': String(v), disabled: !host, onclick: () => act({ t: 'pub', v }) }, t)));
    setTimeout(showPub);
    const title = el('div', { class: 'title' }), h = el('h2', { id: 'rname' }, roomName(Net.S));
    const plain = () => { setText(h, roomName(Net.S)); title.replaceChildren(h, ...(host ? [el('button', { class: 'link', onclick: edit }, 'rename')] : [])); };
    const edit = () => {
      const n = el('input', { class: 'field', maxlength: 24, value: Net.S.name, placeholder: roomName(Net.S), 'aria-label': 'Room name', autocomplete: 'off', spellcheck: 'false' });
      n.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); plain(); } };
      title.replaceChildren(el('form', { onsubmit(e) { e.preventDefault(); act({ t: 'name', x: n.value }); plain(); } }, n, el('button', { class: 'btn' }, 'save')));
      n.focus(); n.select();
    };
    plain();
    const share = el('div', { class: 'share' }, el('b', { class: 'code', 'aria-label': 'room code ' + code }, code), b, pub);
    return [title, tv && el('p', { class: 'goto' }, 'go to ', el('b', {}, at), ', press join a room and type'), share];
  });
  const rname = $('#rname');
  if (rname) setText(rname, roomName(S));
  showPub();
  setPanel('lobby' + host, () => {
    const pickOne = (label, key, items, cls = 'opt') => el('div', { class: cls === 'opt' ? 'opts' : '', role: 'radiogroup', 'aria-label': label },
      items.map(([v, ...kids]) => el('button', { class: cls, role: 'radio', 'data-k': key, 'data-v': v, disabled: !host, onclick: () => key === 'list' && v === 'own' && (Net.S.cfg.list === 'own' || !Net.S.cfg.own.length) ? openWords() : act({ t: 'cfg', c: { [key]: v } }) }, ...kids)));
    return el('div', { class: 'lobby' },
      el('div', {}, pickOne('Mode', 'mode', MODES.map(m => [m, el('b', {}, MODE_TEXT[m][0]), el('span', {}, MODE_TEXT[m][1])]), 'mode'),
        el('button', { class: 'link more', id: 'change', onclick: openMe }, 'change my name or colour'),
        host && el('button', { class: 'link more', onclick: openBoss }, 'chat, censor and board settings')),
      el('div', {},
        el('div', { class: 'set', id: 'lists' }, el('span', { class: 'lab' }, 'words'), pickOne('Words', 'list', Object.entries(LIST_TEXT))),
        el('div', { class: 'set', id: 'picks' }, el('span', { class: 'lab' }, 'next word'), pickOne('Next word', 'pick', Object.entries(PICK_TEXT).map(([k, t]) => [k, host && k === 'host' ? 'i pick' : t]))),
        el('div', { class: 'set', id: 'sides' }, el('span', { class: 'lab' }, 'sides'), el('div', { class: 'opts' }, el('button', { class: 'opt', id: 'swap', onclick: () => act({ t: 'side' }) }, 'switch my side'), host && el('button', { class: 'opt', onclick: mixUp }, 'mix everyone up'))),
        el('div', { class: 'set', id: 'rounds' }, el('span', { class: 'lab' }, 'rounds'), pickOne('Rounds', 'rounds', [...ROUNDS.map(n => [n, String(n)]), [0, 'all']])),
        el('div', { class: 'set', id: 'ends' }, el('span', { class: 'lab' }, 'last word'), pickOne('Last word', 'boss', [[false, 'normal'], [true, 'boss fight']])),
        el('div', { class: 'set' }, el('span', { class: 'lab' }, 'seconds'), pickOne('Seconds', 'secs', SECS.map(n => [n, String(n)]))),
        host && el('div', { class: 'set', id: 'bots' }, el('span', { class: 'lab' }, 'add a bot'), el('div', { class: 'opts' }, BOTS.map(v => el('button', { class: 'opt', 'data-bot': v, 'aria-label': `Add ${v} bot`, onclick: () => act({ t: 'bot', v, r: Math.random() * 2 ** 31 | 0 }) }, v)), el('button', { class: 'opt', id: 'nobots', onclick: () => act({ t: 'bot' }) }, 'remove all'))),
        el('div', { class: 'go' }, el('button', { class: 'btn', id: 'go', onclick() {
          if (host) begin(); else act({ t: 'rdy', v: !player(Net.S, Net.pid).rdy });
        } }), el('span', { class: 'note', id: 'why' }))));
  }, () => {
    const S = Net.S, go = $('#go');
    if (!go || !S || S.phase !== 'lobby') return;
    for (const b of panel.querySelectorAll('[data-k]')) b.setAttribute('aria-checked', String(String(S.cfg[b.dataset.k]) === b.dataset.v));
    const stump = S.cfg.mode === 'stump', others = players(S).filter(p => p.id !== S.host), slow = others.filter(p => !p.rdy), mine = player(S, Net.pid);
    const two = heist(S), own = S.cfg.list === 'own' && !two;
    $('#change').hidden = onBoard();
    $('#lists').hidden = $('#picks').hidden = $('#ends').hidden = stump || two;
    $('#rounds').hidden = stump; $('#sides').hidden = !two; $('#swap').hidden = onBoard();
    panel.querySelector('[data-v=order]').hidden = panel.querySelector('[data-k=rounds][data-v="0"]').hidden = !own;
    setText(panel.querySelector('[data-v=own]'), own ? `own words (${S.cfg.own.length})` : 'own words');
    if (host) {
      const bots = S.pl.filter(p => p.bot).length, full = players(S).length >= roomMax(S) || bots >= BOT_NAMES.length;
      panel.querySelectorAll('[data-bot]').forEach(b => { b.disabled = full; });
      $('#nobots').hidden = !bots;
      setText(go, 'start'); go.disabled = !canStart(S);
      setText($('#why'), !canStart(S) ? two ? 'need someone on both sides' : (onBoard() && !stump ? 'waiting for people to join' : 'need 2 people for this one') : !others.length ? "just you so far" : slow.length > 3 ? `${slow.length} people aren't ready` : slow.length ? `${list(slow.map(p => p.name))} ${slow.length > 1 ? "aren't" : "isn't"} ready` : "everyone's ready");
    } else {
      setText(go, mine.rdy ? 'not ready' : 'ready');
      setText($('#why'), mine.rdy ? `waiting for ${nameOf(S.host)}` : `${nameOf(S.host)} picks the settings`);
    }
  });
}
function mixUp() {
  const ids = players(Net.S).map(p => p.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  act({ t: 'side', left: ids.slice(0, Math.ceil(ids.length / 2)) });
}
function begin() {
  act(Net.S.cfg.mode === 'stump' ? { t: 'start' } : { t: 'start', w: nextWord(Net.S, true) });
}

function pickView(S) {
  const two = heist(S), my = two && S.h.by.indexOf(Net.pid), mineNow = two ? my >= 0 && !S.h.w[my] : S.by === Net.pid, stump = S.cfg.mode === 'stump' || two, tv = onBoard();
  const other = two && 1 - sideOf(S, Net.pid), wait = !two ? `${nameOf(S.by)} is picking a word` : tv ? 'both sides are writing a word for each other'
    : S.h.w[other] ? `they have to crack ${S.h.w[other]}. waiting for theirs` : `${nameOf(S.h.by[other])} is writing a word for the other side`;
  setSign('pick' + S.n + S.by, () => el('h2', {}, two ? `word ${S.n}` : !stump ? (mineNow ? 'pick a word' : `word ${S.n}`) : mineNow ? 'your turn' : `${nameOf(S.by)}'s turn`));
  setPanel('pick' + S.n + mineNow + (two ? wait : ''), () => {
    if (!mineNow) return el('div', { class: 'mid' }, el('p', { style: 'font-size:19px' }, wait), tv ? scores() : sayRow());
    const w = el('input', { class: 'field' + (tv ? ' secret' : ''), maxlength: 20, placeholder: 'type a word', 'aria-label': 'Your word', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', 'data-focus': true });
    const h = el('input', { class: 'field', maxlength: 60, placeholder: 'hint (optional)', 'aria-label': 'Hint', autocomplete: 'off', style: 'font-size:18px' });
    const note = el('span', { class: 'note', role: 'status' }, two ? 'the other side has to crack this' : stump ? 'if nobody gets it you get 0 points' : tv ? "what you type is hidden so they can't see it on the screen" : "you sit this word out since you know it");
    const left = !stump && !tv ? S.cfg.own.filter(x => !S.used.includes(x)).slice(0, 12) : [];
    return el('form', { class: 'pick', onsubmit(e) {
      e.preventDefault();
      const ok = cleanWord(w.value);
      if (!ok) { setText(note, 'has to be 2 to 20 letters, no numbers'); w.focus(); return; }
      if (Net.S.censor && S.host !== Net.pid && rude(ok) && !WORDS.includes(ok)) { setText(note, 'censor mode is on, pick another one'); w.focus(); return; }
      act({ t: 'word', n: Net.S.n, w: ok, c: h.value });
    } }, w, h, left.length > 0 && el('div', { class: 'opts' }, left.map(x => el('button', { class: 'opt', type: 'button', onclick() { w.value = x; w.focus(); } }, x))), el('div', { class: 'row' }, el('button', { class: 'btn' }, 'use this word'),
      el('button', { class: 'link', type: 'button', onclick() { act({ t: 'word', n: Net.S.n, w: stump ? randomWord() : nextWord(Net.S), auto: 1 }); } }, stump ? 'idk, pick one for me' : tv ? 'random word' : 'random word, i want to play')), note);
  });
}

/* last words. what you've typed goes in by itself when the time's up */
let lastDone = '';
function lastForm(S) {
  const x = el('input', { class: 'field', maxlength: LAST_MAX, placeholder: 'any last words?', 'aria-label': 'Your last words', autocomplete: 'off', enterkeyhint: 'send' });
  const form = el('form', { id: 'last', 'data-n': S.n, onsubmit(e) { e.preventDefault(); if (x.value.trim()) form.done(); } }, x, el('button', { class: 'btn' }, 'say it'));
  form.done = () => { lastDone = form.dataset.n; form.remove(); if (x.value.trim()) act({ t: 'last', n: +form.dataset.n, x: x.value }); };   // gone first, the host hears itself straight away
  form.style.setProperty('--left', Math.max(0, boardOf(S, Net.pid).t + LAST_MS - Net.now()) + 'ms');
  // wait a moment, or the letter you just pressed ends up in here
  setTimeout(() => { if (!document.activeElement?.matches('input') && !$('#box').open) x.focus({ preventScroll: true }); });
  return form;
}
function drawLast(S) {
  const form = $('#last'), left = (boardOf(S, Net.pid)?.t || 0) + LAST_MS - Net.now();
  if (form) { if (left < 300 || !canTalk(S, Net.pid, Net.now())) form.done(); }
  else if (left > 1000 && lastDone !== String(S.n) && canTalk(S, Net.pid, Net.now())) $('#says').before(lastForm(S));
}

function sayRow() {
  let last = 0;
  if (Net.S.quiet) return el('div', { class: 'says' });
  return el('div', { class: 'says' }, SAYS.map((t, i) => el('button', { class: 'opt', onclick() {
    if (Date.now() - last < 700) return;
    last = Date.now(); act({ t: 'chat', x: t });
  } }, t)));
}

/* everyone's points, for the board and big rooms */
function scores() {
  const S = Net.S, team = shared(S) || heist(S), score = p => team ? p.hit : p.pts;
  const ranked = players(S).sort((a, b) => score(b) - score(a)), top = ranked.slice(0, 12);
  const cols = Math.min(3, Math.ceil(top.length / 4));
  return el('ol', { class: 'scores', style: `column-count:${cols};max-width:${cols * 300}px` }, top.map(p => el('li', { style: '--c:' + COL[p.col], class: p.on ? '' : 'off' },
    el('span', {}, String(ranked.filter(x => score(x) > score(p)).length + 1)), el('b', {}, p.name), el('i', {}, team ? `${p.hit} right` : String(p.pts)))));
}
function playView(S) {
  const tv = onBoard(), setter = S.by === Net.pid && !tv, b0 = mine(), over = S.phase === 'reveal', done = over || setter || (!b0 && !tv) || !!b0?.d;
  const two = heist(S), my = sideOf(S, Net.pid), W = wordOf(S, Net.pid), makeWord = (w, t) => {
    const segs = w.split(' '), both = tv && two, long = both ? w.length + 1 : Math.max(...segs.map(s => s.length)), big = both ? 52 : tv ? 84 : long > 13 ? 44 : 56, split = S.boss && innerWidth < 640 ? Math.ceil(long / 2) : long;
    return el('div', { 'data-side': t, class: 'word' + (S.boss ? ' long' : ''), role: 'img', style: `--fs:min(${big}px, calc((100cqw - var(--pad) * 2 - 8px) / ${(split * 1.04).toFixed(2)}))` },
      segs.map(seg => el('div', {}, [...seg].map(ch => /[a-z]/.test(ch) ? el('span', { class: 'cell', 'data-l': ch }, el('b')) : el('span', { class: 'cell gap on' }, el('b', {}, ch))))));
  };
  setPanel('play' + S.n + (two ? S.h.w.join() : S.w) + tv, () => {
    const word = tv && two ? S.h.w.map((w, t) => [el('p', { class: 'note side' }, SIDES[t] + ' side'), makeWord(w, t)]).flat() : [makeWord(W)];
    const keys = el('div', { class: 'keys' }, ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map(r => el('div', {}, [...r].map(l =>
      el('button', { class: 'key', 'data-key': l, 'aria-label': l, onclick: () => guess(l) }, l)))));
    const top = S.boss && bossBar();
    if (tv) return [top, ...word, el('p', { id: 'say' }), el('div', { id: 'scores' })];
    return [top, ...word, two && el('p', { id: 'theirs' }), el('p', { id: 'say' }), keys, S.solo ? el('div', { id: 'after' }) : Object.assign(sayRow(), { id: 'says', hidden: true })];
  }, () => {
    const S = Net.S, word = panel.querySelector('.word');
    if (!word || !S || !['play', 'reveal'].includes(S.phase)) return;
    const b = mine(), g = (b || (tv && (S.boss || S.b['*'])))?.g || '', got = l => g.includes(l) || (!voting(S) && waiting.has(l) && W.includes(l));
    // the others are still fighting the boss, so don't show it to dead people yet
    const show = done && (over || !S.boss || !b?.d);
    if (S.boss) { const bar = $('#bossbar'); bar.style.setProperty('--hp', Math.max(0, S.boss.hp) / S.boss.max); bar.classList.toggle('beaten', S.boss.hp <= 0); setText(bar.querySelector('span'), many(Math.max(0, S.boss.hp), 'letter') + ' left'); }
    if (two && !tv) {
      const w = S.h.w[1 - my], tried = S.b['*' + (1 - my)].g;
      setText($('#theirs'), over ? `theirs was ${w}` : `their go at yours: ${[...w].map(c => /[a-z]/.test(c) && !tried.includes(c) ? '_' : c).join(' ')}`);
    }
    if (two && tv) for (const w of panel.querySelectorAll('.word')) for (const c of w.querySelectorAll('[data-l]')) {
      const l = c.dataset.l, hit = S.b['*' + w.dataset.side].g.includes(l);
      if (hit || over) c.firstChild.textContent = l;
      c.classList.toggle('on', hit || over); c.classList.toggle('missed', over && !hit);
    }
    let heard = '';
    if (!two || !tv) for (const c of word.querySelectorAll('[data-l]')) {
      const l = c.dataset.l, on = got(l) || show;
      if (on) c.firstChild.textContent = l;
      c.classList.toggle('on', on); c.classList.toggle('missed', on && !got(l) && !setter);
      heard += on ? l + ' ' : 'blank ';
    }
    word.setAttribute('aria-label', heard || 'the word');
    setText($('#say'), sayLine(S, b, setter, over));
    if (tv) {
      const box = $('#scores'), key = JSON.stringify(players(S).map(p => [p.name, p.on, p.pts, p.hit]));
      if (box.dataset.key !== key) { box.dataset.key = key; box.replaceChildren(scores()); }
      return;
    }
    const early = Net.now() < S.st, hold = teamWait(S) > 0, keys = panel.querySelector('.keys');
    keys.classList.toggle('shut', early || hold);
    for (const k of keys.querySelectorAll('.key')) {
      const l = k.dataset.key, used = g.includes(l), w = waiting.has(l) && !voting(S);
      k.classList.toggle('yes', (used || w) && W.includes(l)); k.classList.toggle('no', (used || w) && !W.includes(l));
      const voted = S.v[Net.pid] === l;
      k.classList.toggle('voted', voted && !used);
      k.setAttribute('aria-disabled', String(used || w || voted || early));
      k.setAttribute('aria-label', l + (used ? W.includes(l) ? ', right' : ', wrong' : voted ? ', your pick' : ''));
    }
    keys.hidden = done;
    if (!S.solo) { drawLast(S); $('#says').hidden = !done || S.quiet || !!$('#last'); }
    else if (over && !$('#after').firstChild) $('#after').append(soloNext(S));
  });
}
function bossBar() {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 74 40'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<g class="mad"><path d="M6 8 30 17M68 7 45 17"/><circle cx="21" cy="26" r="5"/><circle cx="54" cy="26" r="5"/></g><path class="ko" d="m12 12 16 18m0-18L12 30m34-18 16 18m0-18L46 30"/>';
  return el('div', { id: 'bossbar' }, s, el('div', {}, el('i')), el('span'));
}
function sayLine(S, b, setter, over) {
  if (over && S.solo) return soloLine(S, b);
  if (over && S.boss) return S.boss.hp <= 0 ? 'you beat the boss' : 'the boss won';
  if (over && heist(S)) {
    const won = S.h.won, my = sideOf(S, Net.pid), cracked = won >= 0 && S.b['*' + won].d === 1;
    if (won < 0) return 'too slow, nobody gets the point';
    if (onBoard()) return `${SIDES[won]} side ${cracked ? 'cracked it first' : 'gets the point'}`;
    return won === my ? (cracked ? 'your side got it first' : 'you get the point') : cracked ? 'they got it first' : 'they get the point';
  }
  if (over) {
    const s = Math.max(1, Math.ceil((S.dl - Net.now()) / 1000));
    if (S.cfg.mode === 'race') {
      const won = Object.keys(S.b).find(id => S.b[id].d === 1);
      return `${won ? `${nameOf(won)} got it${Object.keys(S.b).length > 1 ? ' first' : ''}` : 'nobody got it'}`;
    }
    return S.n < S.total ? `next word in ${s}` : 'last word';
  }
  if (Date.now() < flashEnd) return flashText;
  if (S.boss && Net.now() < S.st) return `boss fight. you all guess at once, ${many(S.boss.lives, 'life').replace('lifes', 'lives')} each`;
  if (Net.now() < S.st) return S.cfg.mode === 'race' ? 'everyone has the same word' : shared(S) ? 'you all share 6 lives' : '';
  if (heist(S) && Net.now() < S.st) return 'first side to crack theirs gets the point';
  if (setter) return "they're guessing your word";
  const clue = heist(S) ? S.h.c[sideOf(S, Net.pid)] : S.hint, hint = clue ? `hint: ${clue}` : '';
  if (heist(S) && onBoard()) return 'first side to crack theirs gets the point';
  if (onBoard()) {
    const n = Object.values(S.b).filter(x => !x.d).length, left = S.b['*'] && LIVES - S.b['*'].x;
    return hint || (left ? (left === 1 ? '1 wrong guess left' : `${left} wrong guesses left`) : n === 1 ? '1 person still guessing' : `${n} people still guessing`);
  }
  if (!b) return '';
  if (b.d === 1) return 'got it! waiting for everyone else';
  if (b.d === 2) return S.boss ? 'you died, but they can still beat it' : 'you died, this was the word';
  if (hint) return hint;
  if (teamWait(S) > 0) return "someone else's turn";
  if (voting(S)) {
    const all = guessers(S).length, n = guessers(S).filter(p => S.v[p.id]).length;
    return !n ? 'pick a letter, nobody can see it yet' : `${n} of ${all} picked, ${Math.max(0, Math.ceil((S.vd - Net.now()) / 1000))} seconds left`;
  }
  const n = LIVES - b.x;
  return n === LIVES ? 'pick a letter' : n === 1 ? '1 wrong guess left' : `${n} wrong guesses left`;
}

function endView(S) {
  const two = heist(S), team = shared(S), all = players(S), top = Math.max(0, ...all.map(p => p.pts)), won = all.filter(p => p.pts === top), host = S.host === Net.pid;
  const [hi, lo] = [...S.score].sort((a, b) => b - a), best = S.score[1] > S.score[0] ? 1 : 0;
  const line = two ? hi === lo ? `it's a tie, ${hi} each` : `${onBoard() ? SIDES[best] + ' side wins' : best === sideOf(S, Net.pid) ? 'your side wins' : 'they win'} ${hi} to ${lo}` : team ? `${onBoard() ? 'they' : 'you'} saved ${S.saved} of ${S.total}`
    : all.length === 1 ? `${onBoard() ? all[0].name + ' got ' : ''}${top} points`
    : top === 0 ? 'nobody wins' : won.length > 3 ? `${won.length} people tied` : won.length > 1 ? `${list(won.map(p => p.name))} tied` : won[0].id === Net.pid ? 'you win' : `${won[0].name} wins`;
  const under = two ? '' : team ? (S.saved === S.total ? 'all of them!!' : S.saved ? '' : 'oof') : top === 0 ? 'how' : '';
  setSign('end' + line, () => [el('h2', {}, line), under && el('p', {}, under)]);
  const lonely = !canStart(S), table = all.length > ROOM_MAX;
  setPanel('end' + host + S.host + lonely + S.quiet, () => el('div', { class: 'mid' }, onBoard() ? null : sayRow(), table && scores(), el('div', { class: 'go' }, host
    ? [el('button', { class: 'btn', onclick: begin, disabled: lonely }, lonely ? 'need more people' : 'rematch'), el('button', { class: 'link', onclick: () => act({ t: 'lobby' }) }, 'change settings')]
    : el('p', { class: 'note' }, `${nameOf(S.host)} can start a rematch`))));
}

/* ---- confetti, but it's the alphabet ---- */
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('#confetti'), x = c.getContext('2d'), r = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
  c.hidden = false; c.width = W * r; c.height = H * r; x.scale(r, r);
  const bits = Array.from({ length: W < 700 ? 50 : 100 }, () => ({
    l: 'abcdefghijklmnopqrstuvwxyz'[Math.random() * 26 | 0], x: Math.random() * W, y: -40 - Math.random() * H * .7, v: 170 + Math.random() * 190,
    s: 20 + Math.random() * 24, a: Math.random() * 6, w: (Math.random() - .5) * 5, c: COL[Math.random() * 8 | 0]
  }));
  const t0 = performance.now(); let last = t0;
  const step = t => {
    const d = Math.min(.05, (t - last) / 1000); last = t;
    x.clearRect(0, 0, W, H);
    for (const b of bits) {
      b.y += b.v * d; b.a += b.w * d;
      x.save(); x.translate(b.x + Math.sin(b.a) * 14, b.y); x.rotate(b.a); x.fillStyle = b.c; x.font = `${b.s}px "Mochiy Pop One"`; x.fillText(b.l, -b.s / 2, b.s / 2); x.restore();
    }
    if (t - t0 < 6500) requestAnimationFrame(step); else c.hidden = true;
  };
  requestAnimationFrame(step);
}

/* ---- go ---- */
Net.pid = tab.get('pid') || newPid();
paintMute();
setInterval(boardTick, 1000);
setInterval(() => {
  if (typers.size) drawTyping();
  for (const [l, t] of waiting) if (Date.now() - t > 4000) waiting.delete(l);
  if (mode === 'in' && Net.S && ['pick', 'play', 'reveal'].includes(Net.S.phase)) render();
}, 250);
addEventListener('DOMContentLoaded', () => {
  const room = tab.get('room'), game = tab.get('game'), solo = tab.get('solo');
  if (room && me.name && (!invited || invited === room)) enter(room, false, game?.code === room ? game.S : null);
  else if (solo && !invited) playSolo(solo.day, solo);
  else showHome();
  Promise.race([document.fonts.load('40px "Mochiy Pop One"', 'hangman'), new Promise(r => setTimeout(r, 1200))]).finally(() => document.body.classList.add('in'));
});
