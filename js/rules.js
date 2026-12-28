/* ---------- rules ----------
   everyone gets the same messages in the same order, so everyone runs this
   and lands on the same game. nothing in here touches the page or the clock. */
const LIVES = 6, ROOM_MAX = 8, CLASS_MAX = 30, COLS = 8, OWN_MAX = 100;
const PICK_MS = 45000, REVEAL_MS = 6500, RACE_REVEAL_MS = 4000, TEAM_WAIT = 5000, LAST_MS = 5000, LAST_MAX = 40, VOTE_MS = 8000;
const SIDES = ['left', 'right'], SIDE_WAIT = 3000;
const MODES = ['race', 'team', 'brain', 'stump', 'heist'], ROUNDS = [3, 5, 8], SECS = [45, 75, 120], PICKS = ['random', 'order', 'host'];

const newState = () => ({
  host: null, phase: 'lobby', cfg: { mode: 'race', list: 'ours', rounds: 5, secs: 75, pick: 'random', boss: false, own: [] },
  pl: [], n: 0, total: 0, q: [], w: '', hint: '', by: null, auto: false,
  st: 0, dl: 0, b: {}, v: {}, vd: 0, boss: null, h: null, score: [0, 0], saved: 0, setGot: 0,
  chat: [], cn: 0, ban: [], pub: false, name: '', used: [],
  said: {}, tv: null, quiet: false, censor: false   // tv is whoever's screen is just the board
});

const online = S => S.pl.filter(p => p.on);
const people = S => S.pl.filter(p => p.on && !p.bot);
const players = S => S.pl.filter(p => p.id !== S.tv);
const guessers = S => online(S).filter(p => p.id !== S.tv && p.id !== S.by);
const roomMax = S => S.tv ? CLASS_MAX : ROOM_MAX;
const hostPicks = S => !['stump', 'heist'].includes(S.cfg.mode) && S.cfg.pick === 'host';
/* enough people for these settings? */
const canStart = S => {
  if (S.cfg.mode === 'heist') return !!(sideOn(S, 0).length && sideOn(S, 1).length);
  const n = online(S).filter(p => p.id !== S.tv).length; return n >= (['stump', 'brain'].includes(S.cfg.mode) || (hostPicks(S) && S.tv !== S.host) ? 2 : 1);
};
const player = (S, id) => S.pl.find(p => p.id === id);
/* heist: two sides, one guy each. S.h.w[0] is what the left side has to crack, S.h.by[0] is who on the right wrote it */
const heist = S => S.cfg.mode === 'heist';
const sideOn = (S, t) => online(S).filter(p => p.team === t && p.id !== S.tv);
const sideOf = (S, id) => id === S.tv ? undefined : player(S, id)?.team;
const wordOf = (S, id) => heist(S) ? S.h?.w[sideOf(S, id)] || '' : S.w;
const smallSide = (S, id) => { const n = t => players(S).filter(p => p.team === t && p.id !== id).length; return n(1) < n(0) ? 1 : 0; };
/* everyone sharing one guy? his board is under * */
const shared = S => ['team', 'brain'].includes(S.cfg.mode) && !S.boss;
const voting = S => S.cfg.mode === 'brain' && !S.boss;
const boardKey = (S, id) => heist(S) ? '*' + sideOf(S, id) : shared(S) ? '*' : id;
const boardOf = (S, id) => S.b[boardKey(S, id)];
/* together and heist, how long until you can go again */
const turnWait = (S, id, time) => {
  const last = boardOf(S, id)?.last;
  if (heist(S)) return last?.id === id && sideOn(S, sideOf(S, id)).length > 1 ? last.t + SIDE_WAIT - time : 0;
  return S.cfg.mode === 'team' && !S.boss && last?.id === id && guessers(S).length > 1 ? last.t + TEAM_WAIT - time : 0;
};
const letters = w => [...new Set(w.replace(/[^a-z]/g, ''))];
/* you just died, so you get a few seconds for last words. sharing lives, it's whoever got the guy killed */
const canTalk = (S, id, time) => {
  const b = boardOf(S, id);
  return !S.quiet && ['play', 'reveal'].includes(S.phase) && b?.d === 2 && !b.w && (boardKey(S, id) === id || b.last?.id === id) && time < b.t + LAST_MS;
};
const solvedBy = (w, g) => letters(w).every(l => g.includes(l));

function cleanWord(w) {
  if (typeof w !== 'string') return null;
  w = w.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  return /^[a-z][a-z' -]{0,18}[a-z]$/.test(w) && letters(w).length > 1 ? w : null;
}
const cleanText = (t, max) => typeof t === 'string' ? [...t.replace(/[\x00-\x1f\u200b-\u200f\u202a-\u202e]/g, '').trim()].slice(0, max).join('') : '';
const roomName = S => S.name || `${player(S, S.host)?.name || 'someone'}'s room`;
const cleanName = t => cleanText(t, 12) || 'someone';

function freeCol(S, want, id) {
  const used = S.pl.filter(p => p.id !== id).map(p => p.col);
  want = Number.isInteger(want) && want >= 0 && want < COLS ? want : 0;
  for (let i = 0; i < COLS; i++) if (!used.includes((want + i) % COLS)) return (want + i) % COLS;
  return want;
}
function post(S, x, p) {
  S.chat.push({ k: ++S.cn, x, ...(p && { id: p.id, n: p.name, c: p.col }) });
  if (S.chat.length > 80) S.chat.shift();
}
const newBoard = () => ({ g: '', x: 0, d: 0, p: 0, got: 0 });
/* the boss is one extra word at the end. everyone guesses at once and shares the letters,
   but has their own lives. more people means less lives each, so some of you starts off drawn */
const hasBoss = S => S.cfg.boss && ['race', 'team', 'brain'].includes(S.cfg.mode);
/* 3, 2, 1 first? */
const countIn = S => !!S.boss || heist(S) || (S.n === 1 && S.cfg.mode !== 'stump');
const bossLives = n => [6, 6, 4, 3, 2, 2][n] || 1;
const bossBoard = S => ({ ...newBoard(), g: S.boss.g, x: LIVES - S.boss.lives });

function beginRound(S, w, hint, time) {
  S.b = {}; S.v = {}; S.vd = 0; S.boss = S.h = null; S.w = ''; S.hint = ''; S.by = null; S.auto = false;
  if (hasBoss(S) && S.n === S.total) {
    const hp = w.replace(/[^a-z]/g, '').length;
    S.boss = { hp, max: hp, g: '', lives: bossLives(guessers(S).length) };
    playWord(S, w, '', time);
  } else if (heist(S)) {   // someone different writes each round
    S.phase = 'pick'; S.dl = time + PICK_MS;
    S.h = { w: ['', ''], c: ['', ''], by: [1, 0].map(t => { const l = sideOn(S, t); return l[(S.n - 1) % l.length].id; }), won: -1 };
  } else if (S.cfg.mode === 'stump') {
    S.phase = 'pick'; S.by = S.q[S.n - 1]; S.dl = time + PICK_MS;
  } else if (hostPicks(S) && player(S, S.host)?.on && canStart(S)) {
    S.phase = 'pick'; S.by = S.host; S.dl = time + PICK_MS;
  } else playWord(S, w, hint, time);
}
function playWord(S, w, hint, time) {
  S.phase = 'play'; S.w = w; if (w) S.used.push(w); S.hint = cleanText(hint, 60);
  S.st = time + (countIn(S) ? 3000 : 300);
  S.dl = S.st + S.cfg.secs * 1000;
  if (heist(S)) { S.b['*0'] = newBoard(); S.b['*1'] = newBoard(); }
  else if (shared(S)) S.b['*'] = newBoard();
  else for (const p of guessers(S)) S.b[p.id] = S.boss ? bossBoard(S) : newBoard();
}
function maybeFinish(S, time, fx) {
  if (S.phase !== 'play') return;
  const open = heist(S) ? canStart(S) && !S.b['*0'].d && !S.b['*1'].d : shared(S) ? !S.b['*'].d : online(S).some(p => S.b[p.id] && !S.b[p.id].d);
  if (!open) finish(S, time, fx);
}
/* the one writing left, so someone else on their side does it */
function newWriter(S, id, time) {
  if (S.phase !== 'pick' || !heist(S)) return;
  const t = S.h.by.indexOf(id), next = t >= 0 && !S.h.w[t] && sideOn(S, 1 - t).find(p => p.id !== id);
  if (next) S.h.by[t] = next.id; else if (t >= 0 && !S.h.w[t]) S.dl = time;
}
/* one brain: everyone's letter goes in, the most picked one gets guessed. on a tie it's whichever got picked first */
function countVotes(S, time, fx, late) {
  const ids = Object.keys(S.v), b = S.b['*'];
  if (S.phase !== 'play' || !voting(S) || !ids.length || (!late && guessers(S).some(p => !S.v[p.id]))) return;
  const n = {};
  for (const id of ids) n[S.v[id]] = (n[S.v[id]] || 0) + 1;
  const top = Math.max(...Object.values(n)), first = ids.find(id => n[S.v[id]] === top), l = S.v[first], hit = S.w.includes(l);
  for (const id of ids) { const p = player(S, id); if (p) S.w.includes(S.v[id]) ? p.hit++ : p.miss++; }
  b.g += l; b.last = { id: first, l, t: time };
  if (!hit) b.x++;
  fx.push({ k: 'votes', id: first, l, hit, v: S.v, n: top, tie: Object.values(n).filter(x => x === top).length > 1 });
  S.v = {}; S.vd = 0;
  if (solvedBy(S.w, b.g)) { b.d = 1; fx.push({ k: 'solved', id: first }); }
  else if (b.x >= LIVES) { b.d = 2; b.t = time; fx.push({ k: 'hanged', id: first }); }
  maybeFinish(S, time, fx);
}
function finish(S, time, fx) {
  S.phase = 'reveal'; S.dl = time + (S.cfg.mode === 'race' && !S.boss ? RACE_REVEAL_MS : REVEAL_MS);
  // don't cut off someone who's still typing their last words
  for (const p of people(S)) if (canTalk(S, p.id, time)) S.dl = Math.max(S.dl, boardOf(S, p.id).t + LAST_MS + 500);
  if (heist(S)) {   // crack yours first, or the other side dies or leaves
    const b = [S.b['*0'], S.b['*1']], win = t => b[t].d === 1 || b[1 - t].d === 2 || !sideOn(S, 1 - t).length;
    S.h.won = [0, 1].find(win) ?? -1;
    if (S.h.won >= 0) S.score[S.h.won]++;
    post(S, S.h.won < 0 ? 'nobody cracked it' : b[S.h.won].d === 1 ? `${SIDES[S.h.won]} side cracked it` : `${SIDES[S.h.won]} side gets the point`);
    post(S, `the words were ${S.h.w[0]} and ${S.h.w[1]}`);
    fx.push({ k: 'reveal' });
    return;
  }
  if (S.boss) {
    const won = S.boss.hp <= 0;
    for (const id in S.b) { const b = S.b[id], p = player(S, id); if (won && b.d === 1) b.got += 50; if (p) p.pts += b.got; }
    if (won) S.saved++;
    post(S, `${won ? 'you beat the boss' : 'the boss won'}, it was ${S.w}`);
    fx.push({ k: 'reveal' });
    return;
  }
  if (shared(S)) { if (S.b['*'].d === 1) S.saved++; }
  else {
    let wrong = 0, solved = 0;
    for (const id in S.b) {
      const b = S.b[id], p = player(S, id);
      wrong += b.x;
      if (b.d === 1) { solved++; b.got = S.cfg.mode === 'race' ? 100 - 10 * b.x : 50 + 10 * (LIVES - b.x) + ([30, 20, 10][b.p - 1] || 0); }
      if (p) p.pts += b.got;
    }
    const setter = S.cfg.mode === 'stump' && S.by && player(S, S.by);
    S.setGot = setter && solved && !S.auto ? wrong * 10 : 0;
    if (setter) setter.pts += S.setGot;
  }
  const first = S.cfg.mode === 'race' && S.pl.find(p => S.b[p.id]?.d === 1);
  post(S, first ? `${first.name} got ${S.w}` : `the word was ${S.w}`);
  fx.push({ k: 'reveal' });
}

/* e is the message, id is who sent it, time is the host's clock */
function apply(S, e, id, nick, time) {
  const fx = [], me = player(S, id), isHost = S.host === id;
  switch (e.t) {
    case 'hi': {
      if (S.ban.includes(id)) break;
      let p = me;
      const here = !!me?.on;   // just moved to a new host, not news
      if (!p) {
        if (players(S).length >= roomMax(S) && id !== S.tv) {
          let gone = S.pl.findIndex(x => !x.on);
          if (gone < 0 && S.phase === 'lobby') gone = S.pl.findIndex(x => x.bot);   // people come first
          if (gone < 0) break;
          S.pl.splice(gone, 1);
        }
        p = { id, pts: 0, hit: 0, miss: 0, rdy: false };
        p.team = smallSide(S, id);
        S.pl.push(p);
        if (S.cfg.mode === 'stump' && id !== S.tv && ['pick', 'play', 'reveal'].includes(S.phase)) { S.q.push(id); S.total = S.q.length; }
      }
      if (!here) fx.push({ k: 'join', id, back: !!me });
      p.on = true; p.nick = nick; p.name = cleanName(e.name); p.col = freeCol(S, e.col, id);
      if (!here) post(S, `${p.name} ${me ? 'came back' : 'joined'}`);
      if (!S.host || !player(S, S.host)?.on) S.host = id;
      if (S.phase === 'play' && boardKey(S, id) === id && S.by !== id && S.tv !== id && !S.b[id]) S.b[id] = S.boss ? bossBoard(S) : newBoard();
      break;
    }
    case 'me': {
      if (!me || S.phase !== 'lobby') break;
      const was = me.name;
      me.name = cleanName(e.name); me.col = freeCol(S, e.col, id);
      if (me.name !== was) post(S, `${was} is ${me.name} now`);
      break;
    }
    case 'leave': {
      if (!me || me.nick !== nick) break;
      me.on = false; me.rdy = false;
      fx.push({ k: 'left', id, n: me.name });
      post(S, `${me.name} left`);
      if (S.phase === 'lobby') S.pl = S.pl.filter(p => p !== me);
      if (isHost) S.host = people(S)[0]?.id || null;
      if (S.phase === 'pick' && S.by === id) S.dl = time;
      newWriter(S, id, time);
      delete S.v[id]; countVotes(S, time, fx);
      maybeFinish(S, time, fx);
      break;
    }
    case 'bot': {
      if (!isHost || S.phase !== 'lobby') break;
      if (!e.v) { S.pl = S.pl.filter(p => !p.bot); break; }
      const names = BOT_NAMES.filter(n => !S.pl.some(p => p.name === n)), r = e.r >>> 0;
      if (!BOTS.includes(e.v) || !names.length || players(S).length >= roomMax(S)) break;
      S.bn = (S.bn || 0) + 1;
      const p = { id: 'bot-' + S.bn, bot: e.v, on: true, nick: 'bot', name: names[r % names.length], pts: 0, hit: 0, miss: 0, rdy: true };
      p.col = freeCol(S, (r >>> 3) % COLS, p.id); p.team = smallSide(S, p.id);
      S.pl.push(p);
      fx.push({ k: 'join', id: p.id });
      break;
    }
    case 'cfg': {
      if (!isHost || S.phase !== 'lobby' || !e.c) break;
      const c = S.cfg, n = e.c;
      if (MODES.includes(n.mode)) c.mode = n.mode;
      if (n.list === 'ours') c.list = 'ours';
      if (Array.isArray(n.own)) c.own = [...new Set(n.own.slice(0, OWN_MAX * 2).map(cleanWord).filter(Boolean))].slice(0, OWN_MAX);
      if (n.list === 'own' && c.own.length) c.list = 'own';
      if (c.list === 'own' && !c.own.length) c.list = 'ours';
      if (ROUNDS.includes(n.rounds) || n.rounds === 0) c.rounds = n.rounds;
      if (PICKS.includes(n.pick)) c.pick = n.pick;
      // all of them and in order only make sense for your own list
      if (c.list !== 'own') { c.rounds ||= 5; if (c.pick === 'order') c.pick = 'random'; }
      if (SECS.includes(n.secs)) c.secs = n.secs;
      if (typeof n.boss === 'boolean') c.boss = n.boss;
      break;
    }
    case 'name': {
      const was = roomName(S);
      if (!isHost) break;
      S.name = cleanText(e.x, 24);
      if (roomName(S) !== was) post(S, `room is called ${roomName(S)} now`);
      break;
    }
    case 'pub':
      if (!isHost || S.pub === !!e.v) break;
      S.pub = !!e.v;
      post(S, S.pub ? 'room is public now, anyone can join' : 'room is private now');
      break;
    case 'set':   // the host's switches
      if (!isHost) break;
      if (e.k === 'quiet' && S.quiet !== !!e.v) { S.quiet = !!e.v; post(S, S.quiet ? 'chat is off' : 'chat is back on'); }
      if (e.k === 'censor' && S.censor !== !!e.v) {
        S.censor = !!e.v;
        for (const p of S.pl) if (e.names && Object.hasOwn(e.names, p.id)) p.name = cleanName(e.names[p.id]);
        if (e.noname) S.name = '';
        post(S, S.censor ? 'censor mode is on' : 'censor mode is off');
        fx.push({ k: 'censor' });
      }
      if (e.k === 'tv' && ['lobby', 'end'].includes(S.phase)) S.tv = e.v ? id : null;
      break;
    case 'side':   // swap sides, or the host mixes everyone up
      if (S.phase !== 'lobby') break;
      if (!Array.isArray(e.left)) { if (me) me.team = 1 - me.team; }
      else if (isHost) for (const p of S.pl) p.team = e.left.includes(p.id) ? 0 : 1;
      break;
    case 'rdy':
      if (me && S.phase === 'lobby') me.rdy = !!e.v;
      break;
    case 'start': {
      const w = cleanWord(e.w), stump = S.cfg.mode === 'stump';
      if (!isHost || !['lobby', 'end'].includes(S.phase) || (!stump && !heist(S) && !w) || !canStart(S)) break;
      S.pl = online(S);
      for (const p of S.pl) { p.pts = p.hit = p.miss = 0; p.rdy = !!p.bot; }
      const ids = players(S).map(p => p.id), laps = ids.length === 2 ? 3 : ids.length === 3 ? 2 : 1;
      S.q = stump ? Array(laps).fill(ids).flat() : [];
      S.total = stump ? S.q.length : heist(S) ? S.cfg.rounds || 5 : (S.cfg.rounds || S.cfg.own.length || 5) + (hasBoss(S) ? 1 : 0);
      S.n = 1; S.saved = 0; S.score = [0, 0]; S.used = []; S.said = {};
      beginRound(S, w, e.c, time);
      fx.push({ k: 'round' });
      break;
    }
    case 'word': {
      const w = cleanWord(e.w), late = time >= S.dl - 300;
      if (S.phase === 'pick' && heist(S) && e.n === S.n && w) {
        const h = S.h, put = (t, x) => { if (t >= 0 && x && !h.w[t]) { h.w[t] = x; h.c[t] = e.all ? '' : cleanText(e.c, 60); } };
        if (!e.all) put(h.by.indexOf(id), w);
        else if (isHost && late) { put(0, w); put(1, cleanWord(e.w2)); }
        if (!h.w[0] || !h.w[1]) break;
        playWord(S, '', '', time);
        fx.push({ k: 'round' });
        maybeFinish(S, time, fx);
        break;
      }
      if (S.phase !== 'pick' || e.n !== S.n || !w || (id !== S.by && !(late && isHost))) break;
      S.auto = id !== S.by || !!e.auto;
      if (S.auto && S.cfg.mode !== 'stump') S.by = null;   // nobody chose it, so the host can play too
      playWord(S, w, e.c, time);
      fx.push({ k: 'round' });
      maybeFinish(S, time, fx);
      break;
    }
    case 'g': {
      const l = e.l, b = boardOf(S, id);
      if (S.phase !== 'play' || e.n !== S.n || time < S.st - 300 || !me || S.by === id || S.tv === id || !b || b.d) break;
      if (typeof l !== 'string' || !/^[a-z]$/.test(l) || b.g.includes(l)) break;
      if (S.boss) {
        const n = [...S.w].filter(c => c === l).length;
        S.boss.g += l;
        for (const k in S.b) S.b[k].g += l;
        if (n) { me.hit++; S.boss.hp -= n; b.got += 10 * n; } else { me.miss++; b.x++; }
        fx.push({ k: n ? 'hit' : 'miss', id, l, n });
        if (S.boss.hp <= 0) {
          for (const k in S.b) if (!S.b[k].d) S.b[k].d = 1;
          fx.push({ k: 'beaten' });
          finish(S, time, fx);
          break;
        }
        if (b.x >= LIVES) { b.d = 2; b.t = time; fx.push({ k: 'hanged', id }); }
        maybeFinish(S, time, fx);
        break;
      }
      if (voting(S)) {   // you can change it until everyone's picked
        if (S.v[id] === l) break;
        delete S.v[id]; S.v[id] = l; S.vd ||= time + VOTE_MS;
        fx.push({ k: 'vote', id });
        countVotes(S, time, fx);
        break;
      }
      if (turnWait(S, id, time) > 0) break;
      if (boardKey(S, id) !== id) b.last = { id, l, t: time };
      b.g += l;
      const w = wordOf(S, id), hit = w.includes(l);
      if (hit) me.hit++; else { me.miss++; b.x++; }
      fx.push({ k: hit ? 'hit' : 'miss', id, l });
      if (solvedBy(w, b.g)) {
        b.d = 1; b.p = Object.values(S.b).filter(x => x.d === 1).length;
        fx.push({ k: 'solved', id });
        if (S.cfg.mode === 'race') { finish(S, time, fx); break; }   // first one there takes it
      } else if (b.x >= LIVES) { b.d = 2; b.t = time; fx.push({ k: 'hanged', id }); }
      maybeFinish(S, time, fx);
      break;
    }
    case 'votes':   // took too long, go with what's in
      if (isHost && e.n === S.n && S.vd && time >= S.vd - 300) countVotes(S, time, fx, true);
      break;
    case 'time':
      if (isHost && S.phase === 'play' && e.n === S.n && time >= S.dl - 300) { fx.push({ k: 'timeup' }); finish(S, time, fx); }
      break;
    case 'next': {
      if (!isHost || S.phase !== 'reveal' || e.n !== S.n || time < S.dl - 300) break;
      const w = cleanWord(e.w);
      S.n++;
      if (heist(S) && !canStart(S)) S.n = S.total + 1;
      if (S.cfg.mode === 'stump') while (S.n <= S.total && !player(S, S.q[S.n - 1])?.on) S.n++;
      if (S.n > S.total || (S.cfg.mode === 'stump' && !canStart(S))) {
        S.phase = 'end'; S.boss = null; S.n = Math.min(S.n, S.total);
        fx.push({ k: 'end' });
      } else if (S.cfg.mode === 'stump' || heist(S) || w) { beginRound(S, w, e.c, time); fx.push({ k: 'round' }); }
      else S.n--;
      break;
    }
    case 'lobby':
      if (!isHost || S.phase === 'lobby') break;
      S.phase = 'lobby'; S.pl = online(S); S.b = {}; S.boss = S.h = null; S.w = ''; S.by = null; S.said = {};
      for (const p of S.pl) p.rdy = !!p.bot;
      break;
    case 'kick': {
      const p = player(S, e.id);
      if (!isHost || !p || p === me) break;
      S.pl = S.pl.filter(x => x !== p);
      delete S.b[p.id]; delete S.said[p.id];
      if (p.bot) fx.push({ k: 'left', n: p.name });
      else { S.ban.push(p.id); post(S, `${p.name} was kicked`); fx.push({ k: 'kicked', id: p.id }); }
      if (S.phase === 'pick' && S.by === p.id) S.dl = time;
      newWriter(S, p.id, time);
      delete S.v[p.id]; countVotes(S, time, fx);
      maybeFinish(S, time, fx);
      break;
    }
    case 'host': {
      const p = player(S, e.id);
      if (!isHost || !p?.on || p.bot || p === me) break;
      S.host = p.id;
      if (S.tv !== p.id) S.tv = null;
      post(S, `${p.name} is the host now`);
      break;
    }
    case 'skip':
      if (!isHost) break;
      if (S.phase === 'play') finish(S, time, fx);
      else if (S.phase === 'pick' || S.phase === 'reveal') S.dl = time;
      break;
    case 'last': {   // stays over them until they die again or the game's over
      const x = cleanText(e.x, LAST_MAX);
      if (!me || !x || e.n !== S.n || !canTalk(S, id, time - 1000)) break;
      boardOf(S, id).w = 1;
      S.said[boardKey(S, id)] = x;
      post(S, `${me.name}'s last words: ${x}`);
      fx.push({ k: 'last', id, x });
      break;
    }
    case 'typing':   // only for show, nothing to remember
      if (me && !S.quiet) fx.push({ k: 'typing', id, on: !!e.on });
      break;
    case 'chat': {
      const x = cleanText(e.x, 200);
      if (!me || !x || S.quiet) break;
      post(S, x, me);
      fx.push({ k: 'chat', id, x });
      break;
    }
  }
  return fx;
}
