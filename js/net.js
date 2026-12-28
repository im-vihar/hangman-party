/* ---------- room ----------
   peerjs. whoever made the room is the host: they put everyone's messages in
   one order, stamp the time and pass them on. every player keeps the whole
   game though, and their address is in it, so when the host leaves the next
   player takes over and the rest reconnect to them. */
const Net = {
  pid: null, name: '', col: 0,
  code: null, addr: null, S: null, role: null, peer: null, door: null, up: null,
  conns: new Map(), spare: [], off: null, run: 0, onchange() {}, onstatus() {},

  base() { return 'hmparty-' + this.code; },
  now() { return Date.now() - (this.role === 'host' ? 0 : this.off ?? 0); },
  later(ms, fn) { const run = this.run; setTimeout(() => { if (run === this.run) fn(); }, ms); },

  open(code, fresh, saved) {
    this.close();
    this.code = code; this.S = saved || null; this.misses = this.nos = 0; this.off = null; this.fresh = !!fresh;
    this.addr = this.base() + '-' + this.pid + '-' + Math.random().toString(36).slice(2, 7);
    this.onstatus('joining');
    const run = this.run, p = this.peer = new Peer(this.addr, { debug: 0 });
    p.on('open', () => {
      if (run !== this.run || this.role || this.started) return;
      this.started = true;
      if (fresh) this.host();
    });
    p.on('connection', c => { if (run === this.run) this.greet(c); });
    p.on('error', e => { if (run === this.run) this.oops(e); });
    p.on('disconnected', () => { if (run === this.run) this.later(1500, () => { if (!p.destroyed && p.disconnected) p.reconnect(); }); });
    this.later(12000, () => { if (!this.started) this.onstatus('offline'); });
    this.loop = setInterval(() => this.tick(), 200);
    if (!fresh) this.claim(true);
  },
  close() {
    this.run++;
    clearInterval(this.loop);
    if (this.role === 'host') this.shout({ bye: 1 });
    else if (this.up?.open) this.up.send({ bye: 1 });
    const old = [this.peer, this.door, ...this.spare];
    this.spare = [];
    this.peer = this.door = this.up = null;
    this.conns.clear();
    this.role = this.code = null; this.started = this.check = false;
    setTimeout(() => old.forEach(p => p?.destroy()), 150);   // let the goodbye get out first
  },
  oops(e) {
    if (e.type === 'peer-unavailable') return this.nobody();
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) && !this.role && !this.started) {
      this.onstatus('offline');
      this.later(4000, () => { if (!this.role && !this.started) { const { code, S } = this; this.open(code, false, S); } });
    }
  },

  /* ---- guest ---- */
  knock(to) {
    this.up = null; this.target = to; this.heard = Date.now();
    const run = this.run;
    if (!this.peer.open) return this.peer.once('open', () => { if (run === this.run) this.knock(to); });
    const c = this.peer.connect(to, { reliable: true, serialization: 'json' });
    if (!c) return this.later(1500, () => this.nobody());
    this.trying = c;
    c.on('open', () => {
      if (run !== this.run || this.trying !== c) return c.close();
      this.heard = Date.now();
      c.send({ hi: { name: this.name, col: this.col, pid: this.pid } });
    });
    c.on('data', d => { if (run === this.run && this.trying === c) this.hear(c, d); });
    c.on('close', () => { if (run === this.run && this.trying === c) this.lost(); });
    this.later(this.check ? 4000 : 7000, () => { if (this.trying === c && this.up !== c) { this.trying = null; c.close(); this.nobody(); } });
  },
  hear(c, d) {
    if (!d || typeof d !== 'object') return;
    this.heard = Date.now();
    if (d.at) { const o = Date.now() - d.at; this.off = this.off === null ? o : Math.min(this.off, o); }
    if (d.sync) {
      this.S = d.sync; this.up = c; this.role = 'guest'; this.misses = 0; this.check = false;
      this.off = Date.now() - d.at;
      this.onstatus('in'); this.onchange([]);
    } else if (d.e && this.S && this.up === c) {
      const was = this.S.host;
      this.onchange(apply(this.S, ...d.e));
      if (d.e[0].t === 'host' && this.up === c && this.S.host !== was) this.moved(c);
    } else if (d.kicked) { this.trying = null; this.onstatus('kicked'); }
    else if (d.dup) { this.trying = null; this.onstatus('dup'); }
    else if (d.full) { this.trying = null; this.onstatus('full'); }
    else if (d.no) {
      // they haven't noticed the old host is gone yet, so ask again
      this.trying = null;
      if (this.check) return this.pass();
      const to = this.S && ++this.nos < 14 ? this.target : this.base();
      this.later(900, () => this.knock(to));
    }
    else if (d.home) { this.trying = this.up = this.role = null; c.close(); this.onstatus('moving'); this.later(900, () => this.knock(this.base())); }
    else if (d.bye) this.lost();
  },
  /* the host picked someone else to be host */
  moved(c) {
    this.trying = this.up = this.role = null; this.misses = this.nos = 0;
    this.onstatus('moving');
    c.close();
    this.S.host === this.pid ? this.host() : this.later(400, () => this.follow());
  },
  handOff() {
    const to = player(this.S, this.S.host).nick, old = [...this.conns.values()], doors = [this.door, ...this.spare];
    this.conns.clear(); this.door = null; this.spare = []; this.role = null; this.misses = this.nos = 0; this.off = 0;
    this.onstatus('moving');
    setTimeout(() => { old.forEach(p => p.c.close()); doors.forEach(d => d?.destroy()); }, 400);   // let the news get out first
    this.later(700, () => this.knock(to));
  },
  /* host said bye, or went quiet. quiet might just be us (phone was asleep),
     so check they're really gone before anyone takes over */
  lost(quiet) {
    if (this.role === 'host' || !this.trying) return;
    const c = this.trying;
    this.trying = this.up = null; this.role = null; this.misses = this.nos = 0;
    c.close();
    if (!this.S) return this.later(300, () => this.claim(true));
    this.onstatus('moving');
    if (quiet) { this.check = true; return this.knock(this.base()); }
    this.pass();
  },
  pass() {
    this.check = false;
    const h = player(this.S, this.S.host);
    if (h) apply(this.S, { t: 'leave' }, h.id, h.nick, this.now());
    this.follow();
  },
  follow() {
    const h = player(this.S, this.S.host);
    if (!h || h.id === this.pid) return this.host();
    this.knock(h.nick);
  },
  /* nobody answered at the address we tried */
  nobody() {
    if (this.role) return;
    this.trying = null;
    if (this.check) return this.pass();
    const n = ++this.misses;
    if (this.S && this.target !== this.base()) {
      if (n % 3) return this.later(900, () => this.knock(this.target));
      return this.pass();
    }
    // the address is taken but nobody picked up. either they just left or we can't get through
    this.onstatus('quiet');
    if (n < 3) return this.later(500, () => this.claim(true));
    this.S ? this.host(true) : this.onstatus('dead');
  },

  /* ---- host ---- */
  host(alone) {
    const now = this.now();
    this.role = 'host'; this.trying = this.up = null;
    this.S ||= newState();
    this.S.chat ||= []; this.S.cn ||= 0; this.S.ban ||= []; this.S.used ||= []; this.S.said ||= {}; this.S.v ||= {}; this.S.score ||= [0, 0]; this.S.pl.forEach((p, i) => { p.team ??= i % 2; }); this.S.cfg.own ||= []; this.S.cfg.pick ||= 'random'; this.S.cfg.boss ??= false;
    if (alone) for (const p of people(this.S)) if (p.id !== this.pid) apply(this.S, { t: 'leave' }, p.id, p.nick, now);
    // clocks differ a bit, keep the round ending when it was going to
    const slip = Date.now() - now;
    if (this.S.dl) { this.S.dl += slip; this.S.st += slip; }
    if (this.S.vd) this.S.vd += slip;
    const keep = player(this.S, this.pid);
    this.take({ t: 'hi', name: this.name, col: keep ? keep.col : this.col }, this.pid, this.addr);
    this.S.host = this.pid;
    this.onstatus('in'); this.onchange([]);
    this.claims = 0; this.claim();
    // anyone who never made it over is gone
    this.later(15000, () => { if (this.role === 'host') for (const p of people(this.S)) if (p.id !== this.pid && !this.conns.has(p.id)) this.take({ t: 'leave' }, p.id, p.nick); });
  },
  /* the room link points at this address, so the host has to hold it.
     it's also the quickest way in: if it's free the room is empty and yours,
     if it's taken there's someone to connect to */
  claim(joining) {
    if (joining ? this.role : this.role !== 'host' || this.door) return;
    const run = this.run, d = this.door = new Peer(this.base(), { debug: 0 });
    let was = false;
    d.on('open', () => { was = true; this.fresh = false; if (joining && !this.role && run === this.run && this.door === d) this.host(true); });
    d.on('connection', c => { if (run === this.run) this.greet(c); });
    d.on('error', e => {
      // losing the matchmaking server is fine, friends already here stay connected
      if (run !== this.run || this.door !== d || (was && e.type !== 'unavailable-id')) return;
      this.door = null;
      was ? this.spare.push(d) : d.destroy();
      if (!this.role) return e.type === 'unavailable-id' ? this.knock(this.base()) : this.later(1500, () => this.claim(true));
      // brand new room but someone already has that number, so pick another
      if (this.fresh && !this.conns.size && e.type === 'unavailable-id' && this.onstatus('taken') === true) return;
      if (++this.claims < 4 || this.claims % 4 === 0) this.probe();
      this.later(Math.min(700 * this.claims, 5000), () => this.claim());
    });
    d.on('disconnected', () => this.later(1500, () => { if (this.door === d && !d.destroyed && d.disconnected) d.reconnect(); }));
  },
  /* someone else has the room's address. if they're really there, the smaller
     half moves over so it goes back to being one room */
  probe() {
    const run = this.run, c = this.peer.connect(this.base(), { reliable: true, serialization: 'json' });
    if (!c) return;
    c.on('open', () => c.send({ who: 1 }));
    c.on('data', d => {
      if (run !== this.run || this.role !== 'host' || !d?.here) return;
      if (d.here < people(this.S).length) c.send({ yield: 1 });
      else { this.shout({ home: 1 }); setTimeout(() => { if (run === this.run) this.stepDown(this.base()); }, 200); }
    });
    setTimeout(() => c.close(), 6000);
  },
  stepDown(to) {
    this.role = null; this.misses = this.nos = 0;
    for (const d of [this.door, ...this.spare]) d?.destroy();
    this.door = null; this.spare = [];
    for (const p of this.conns.values()) p.c.close();
    this.conns.clear();
    this.onstatus('moving');
    this.later(500, () => this.knock(to));
  },
  greet(c) {
    const run = this.run;
    let p = null, n = 0, t = 0;
    c.on('data', d => {
      if (run !== this.run || !d || typeof d !== 'object') return;
      if (d.who) { if (this.role === 'host') c.send({ here: people(this.S).length }); return; }
      if (d.yield && !p) { if (this.role === 'host' && !this.conns.size) this.stepDown(c.peer); return; }
      if (d.hi && !p) {
        if (this.role !== 'host') return c.send({ no: 1 });
        const id = d.hi.pid;
        if (typeof id !== 'string' || !/^[a-z0-9]{8}$/.test(id) ) return c.close();
        if (id === this.pid) return c.send({ dup: 1 });
        if (this.S.ban.includes(id)) return c.send({ kicked: 1 });
        this.take({ t: 'hi', name: d.hi.name, col: d.hi.col }, id, c.peer);
        if (!player(this.S, id)) return c.send({ full: 1 });
        const old = this.conns.get(id);
        p = { c, id, nick: c.peer, heard: Date.now() };
        this.conns.set(id, p);
        if (old) { if (old.c.open) old.c.send({ dup: 1 }); setTimeout(() => old.c.close(), 300); }
        c.send({ sync: this.S, at: Date.now() });
        // the board refreshed, so it gets the room back
        if (this.S.tv === id) this.later(900, () => { if (this.role === 'host' && this.conns.get(id) === p) this.send({ t: 'host', id }); });
        return;
      }
      if (!p || this.conns.get(p.id) !== p) return;
      p.heard = Date.now();
      if (d.bye) return this.gone(p);
      if (p.heard - t > 1000) { t = p.heard; n = 0; }
      if (d.m && typeof d.m.t === 'string' && !['hi', 'leave'].includes(d.m.t) && ++n < 25) this.take(d.m, p.id, p.nick);
    });
    c.on('close', () => { if (p && run === this.run) this.gone(p); });
  },
  gone(p) {
    if (this.conns.get(p.id) !== p) return;
    this.conns.delete(p.id);
    p.c.close();
    this.take({ t: 'leave' }, p.id, p.nick);
  },
  /* one message, one order, everyone applies it */
  take(m, id, nick) {
    m = scrub(this.S, m, id);
    if (!m) return;
    const e = [m, id, nick, Date.now()];
    this.shout({ e, at: e[3] });
    this.onchange(apply(this.S, ...e));
    if (m.t === 'kick' && !player(this.S, m.id)) {
      const p = this.conns.get(m.id);
      this.conns.delete(m.id);
      if (p) setTimeout(() => p.c.close(), 400);
    }
    if (m.t === 'host' && this.role === 'host' && this.S.host !== this.pid) this.handOff();
  },
  shout(d) { for (const { c } of this.conns.values()) if (c.open) c.send(d); },
  send(m) {
    if (this.role === 'host') this.take(m, this.pid, this.addr);
    else if (this.up?.open) this.up.send({ m });
    else return false;
    return true;
  },

  /* the bots' turn. whoever is host plays for them, so they keep going when the host changes */
  bots() {
    const S = this.S, all = S.pl.filter(p => p.bot), now = Date.now(), round = S.phase + S.n + '/' + S.st;
    if (!all.length || !['pick', 'play', 'reveal'].includes(S.phase)) return;
    if (this.botRound !== round) { this.botRound = round; this.botDue = new Map(); }
    const ready = (id, ms) => {
      if (!this.botDue.has(id)) this.botDue.set(id, now + ms);
      return now >= this.botDue.get(id) && this.botDue.delete(id);
    };
    for (const p of all) if (canTalk(S, p.id, now) && ready('last' + p.id, 1000 + Math.random() * 1500)) this.take({ t: 'last', n: S.n, x: BOT_LAST[Math.random() * BOT_LAST.length | 0] }, p.id, p.nick);
    if (S.phase === 'reveal') return;
    if (S.phase === 'pick') {
      if (heist(S)) S.h.by.forEach((id, t) => { const p = player(S, id); if (p?.bot && S.phase === 'pick' && !S.h.w[t] && ready(id, 1500 + Math.random() * 2000)) this.take({ t: 'word', n: S.n, w: randomWord() }, id, p.nick); });
      const p = player(S, S.by);
      if (p?.bot && ready(p.id, 1500 + Math.random() * 2000)) this.take({ t: 'word', n: S.n, w: randomWord() }, p.id, p.nick);
      return;
    }
    if (now < S.st) return;
    // no need to take their time once every person is done. sharing lives, they hang back a bit
    const brain = voting(S), slow = S.boss ? .8 + .3 * all.length : brain ? 1 : heist(S) ? 1.5 : shared(S) ? 1.5 * all.length : guessers(S).some(p => !p.bot && S.b[p.id] && !S.b[p.id].d) ? 1 : .35;
    for (const p of all) {
      const b = boardOf(S, p.id);
      if (S.phase !== 'play' || !b || b.d || S.by === p.id) continue;
      if (turnWait(S, p.id, now) > 0 || (brain && S.v[p.id])) continue;
      if (!ready(p.id, botWait(p.bot) * slow)) continue;
      const shown = [...wordOf(S, p.id)].map(c => /[a-z]/.test(c) && !b.g.includes(c) ? '_' : c).join('');
      this.take({ t: 'g', n: S.n, l: botLetter(p.bot, shown, b.g, S.cfg.list === 'own' && !S.boss && !heist(S) ? S.cfg.own : undefined) }, p.id, p.nick);
    }
  },

  tick() {
    const now = Date.now(), S = this.S;
    if (now - (this.beat || 0) > 2000) {
      this.beat = now;
      if (this.role === 'host') this.shout({ at: now });
      else if (this.up?.open) this.up.send({ ping: 1 });
    }
    if (this.role === 'guest' && now - this.heard > 9000) return this.lost(true);
    if (this.role !== 'host') return;
    for (const p of [...this.conns.values()]) if (now - p.heard > 12000) this.gone(p);
    this.bots();
    if (S.phase === 'play' && S.vd && now >= S.vd) this.send({ t: 'votes', n: S.n });
    if (!['pick', 'play', 'reveal'].includes(S.phase) || now < S.dl) return;
    if (S.phase === 'play') return this.send({ t: 'time', n: S.n });
    const w = nextWord(S);
    this.send(S.phase === 'pick' ? { t: 'word', n: S.n, w, auto: 1, ...(heist(S) && { all: 1, w: randomWord(), w2: randomWord() }) } : { t: 'next', n: S.n, w });
  }
};

/* ---------- public rooms ----------
   there's no server to keep a list, so whichever public room gets this address
   first keeps it. other public rooms tell it about themselves and start screens
   ask it what's open. if it goes away the next public room grabs the address. */
const Board = {
  ID: 'hmparty-public-rooms', mode: null, room: null, door: null, peer: null, up: null,
  rooms: new Map(), conns: new Set(), run: 0, list: [], onlist() {},

  set(mode, room = null) {
    const news = JSON.stringify(room) !== JSON.stringify(this.room);
    this.room = room;
    if (mode !== this.mode) {
      this.stop();
      this.mode = mode;
      if (!mode) return;
      this.loop = setInterval(() => this.tick(), 6000);
      return mode === 'host' ? this.hold() : this.ask();
    }
    if (news) this.door ? this.push() : this.tell();
  },
  stop() {
    this.run++;
    clearInterval(this.loop);
    const old = [this.door, this.peer];
    this.door = this.peer = this.up = this.mode = null; this.tries = 0;
    this.rooms.clear(); this.conns.clear();
    old.forEach(p => p?.destroy());
    this.show([]);
  },
  later(ms, fn) { const run = this.run; setTimeout(() => { if (run === this.run) fn(); }, ms); },
  tidy(r) {
    if (!r || typeof r !== 'object' || !/^\d{4}$/.test(r.code)) return null;
    return { code: String(r.code), name: cleanText(r.name, 24) || 'a room', n: Math.min(CLASS_MAX, Math.max(0, r.n | 0)), max: r.max === CLASS_MAX ? CLASS_MAX : ROOM_MAX, on: !!r.on };
  },
  show(rooms) {
    const had = new Set(), list = rooms.map(r => this.tidy(r)).filter(r => r && !had.has(r.code) && had.add(r.code)).slice(0, 30);
    if (JSON.stringify(list) === JSON.stringify(this.list)) return;
    this.list = list; this.onlist(list);
  },
  tell() { if (this.room && this.up?.open) this.up.send({ room: this.room }); },
  push() {
    const rooms = [this.room, ...[...this.rooms.values()].map(x => x.r)];
    for (const c of this.conns) if (c.open) c.send({ rooms });
  },
  tick() {
    const now = Date.now();
    if (this.door) {
      for (const [c, x] of this.rooms) if (now - x.heard > 30000) { this.rooms.delete(c); c.close(); }
      return this.push();
    }
    if (this.up && now - this.heard > 30000) return this.up.close();
    this.tell();
  },

  /* a public room, trying to be the one with the list */
  hold() {
    const run = this.run, d = new Peer(this.ID, { debug: 0 });
    this.door = d;
    d.on('connection', c => {
      if (run !== this.run) return;
      c.on('open', () => { if (this.conns.size > 200) return c.close(); this.conns.add(c); this.push(); });
      c.on('data', m => {
        const r = run === this.run && this.tidy(m?.room);
        if (!r) return;
        const was = this.rooms.get(c);
        this.rooms.set(c, { r, heard: Date.now() });
        if (JSON.stringify(was?.r) !== JSON.stringify(r)) this.push();
      });
      c.on('close', () => { this.conns.delete(c); if (this.rooms.delete(c) && run === this.run) this.push(); });
    });
    let was = false;
    d.on('open', () => { was = true; });
    d.on('error', e => {
      if (run !== this.run || this.door !== d || (was && e.type !== 'unavailable-id')) return;
      this.door = null; this.rooms.clear(); this.conns.clear();
      d.destroy();
      this.ask();
    });
    d.on('disconnected', () => this.later(1500, () => { if (this.door === d && !d.destroyed && d.disconnected) d.reconnect(); }));
  },
  /* everyone else asks whoever has it. peerjs is really slow to say nobody's
     there, so start another try every couple of seconds and keep the first that opens */
  ask() {
    if (this.up || this.door) return;
    const run = this.run;
    this.again();
    let p = this.peer;
    if (!p || p.destroyed || p.disconnected) {
      p?.destroy();
      p = this.peer = new Peer('hmparty-look-' + Math.random().toString(36).slice(2, 12), { debug: 0 });
      p.on('open', () => { if (run === this.run && this.peer === p) this.ask(); });
      p.on('error', e => {
        if (run !== this.run || this.peer !== p || this.up) return;
        if (e.type === 'peer-unavailable') return this.show([]);
        this.peer = null; p.destroy();
      });
      return;
    }
    if (!p.open) return;
    const c = p.connect(this.ID, { reliable: true, serialization: 'json' });
    if (!c) return;
    c.on('open', () => { if (run !== this.run || this.up || this.door) return c.close(); this.up = c; this.heard = Date.now(); this.tell(); });
    c.on('data', m => { if (this.up === c && Array.isArray(m?.rooms)) { this.heard = Date.now(); this.show(m.rooms); } });
    c.on('close', () => { if (this.up === c) { this.up = null; this.tries = 0; this.again(); } });
    this.later(10000, () => { if (this.up !== c) c.close(); });
  },
  again() {
    clearTimeout(this.wait);
    const run = this.run, host = this.mode === 'host';
    this.tries = (this.tries || 0) + 1;
    this.wait = setTimeout(() => { if (run === this.run && !this.up && !this.door) host ? this.hold() : this.ask(); },
      host ? 1500 + Math.random() * 1000 : this.tries < 10 ? 2000 : 5000);
  }
};

/* ---------- censor mode ----------
   the filter is from my 2048 duels. the host cleans messages before passing
   them on, so nobody can get around it from their own browser. */
const rude = t => !!globalThis.ProfanityFilter?.contains(String(t ?? ''));
const bleep = t => globalThis.ProfanityFilter ? ProfanityFilter.censor(String(t ?? '')) : t;
function spareName(S, id, taken = []) {
  const old = player(S, id)?.name;
  if (/^player \d+$/.test(old)) return old;
  for (let i = 1; ; i++) if (!taken.includes('player ' + i) && !S.pl.some(p => p.name === 'player ' + i)) return 'player ' + i;
}
function scrub(S, m, id) {
  if (m.t === 'set' && m.k === 'censor' && m.v && id === S.host) {
    const names = {};
    for (const p of S.pl) if (rude(p.name)) names[p.id] = spareName(S, p.id, Object.values(names));
    return { t: 'set', k: 'censor', v: true, names, noname: rude(S.name) };
  }
  if (!S.censor) return m;
  if ((m.t === 'hi' || m.t === 'me') && rude(m.name)) return { ...m, name: spareName(S, id) };
  if (m.t === 'last') return { ...m, x: bleep(cleanText(m.x, LAST_MAX)) };
  if (m.t === 'chat') return { ...m, x: bleep(cleanText(m.x, 200)) };
  if (m.t === 'name' && rude(m.x)) return { ...m, x: '' };
  // the host's own words are up to the host
  if (m.t === 'word' && id !== S.host) return rude(m.w) && !WORDS.includes(m.w) ? null : { ...m, c: bleep(cleanText(m.c, 60)) };
  return m;
}

/* the next word for these settings */
function nextWord(S, first) {
  if (!first && hasBoss(S) && S.n + 1 === S.total) return BOSS_WORDS[Math.floor(Math.random() * BOSS_WORDS.length)];
  const own = S.cfg.own || [];
  if (S.cfg.list !== 'own' || !own.length) return randomWord();
  const used = first ? [] : S.used, turn = used.length % own.length, now = used.slice(used.length - turn);
  const left = own.filter(w => !now.includes(w)), from = left.length ? left : own;
  return S.cfg.pick === 'order' ? from[0] : from[Math.floor(Math.random() * from.length)];
}

const seen = [];
function randomWord() {
  let w;
  for (let i = 0; i < 40; i++) {
    w = WORDS[Math.floor(Math.random() * WORDS.length)];
    if (!seen.includes(w)) break;
  }
  return w;
}
/* word of the day. days are counted from 1970 and the list gets shuffled the
   same way for everyone, so no word comes back until they've all had a day */
const today = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
function dayWord(day) {
  const list = [...WORDS];
  let r = Math.floor(day / list.length) + 1;
  for (let i = list.length - 1; i > 0; i--) {
    r = r * 48271 % 2147483647;
    const j = r % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list[day % list.length];
}
function noteSeen(w) {
  if (!w || seen.includes(w)) return;
  seen.push(w);
  if (seen.length > 60) seen.shift();
}
