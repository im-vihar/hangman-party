/* ---------- rules ----------
   everyone gets the same messages in the same order, so everyone runs this
   and lands on the same game. nothing in here touches the page or the clock. */
const LIVES = 6, ROOM_MAX = 8, CLASS_MAX = 30, COLS = 8, OWN_MAX = 100;
const PICK_MS = 45000, REVEAL_MS = 6500, RACE_REVEAL_MS = 4000, TEAM_WAIT = 5000, LAST_MS = 5000, LAST_MAX = 40;
const MODES = ['race', 'team', 'stump'], ROUNDS = [3, 5, 8], SECS = [45, 75, 120], PICKS = ['random', 'order', 'host'];

const newState = () => ({
  host: null, phase: 'lobby', cfg: { mode: 'race', list: 'ours', rounds: 5, secs: 75, pick: 'random', own: [] },
  pl: [], n: 0, total: 0, q: [], w: '', hint: '', by: null, auto: false,
  st: 0, dl: 0, b: {}, last: null, saved: 0, setGot: 0,
  chat: [], cn: 0, ban: [], pub: false, name: '', used: [],
  said: {}, tv: null, quiet: false, censor: false   // tv is whoever's screen is just the board
});

const online = S => S.pl.filter(p => p.on);
const people = S => S.pl.filter(p => p.on && !p.bot);
const players = S => S.pl.filter(p => p.id !== S.tv);
const guessers = S => online(S).filter(p => p.id !== S.tv && p.id !== S.by);
const roomMax = S => S.tv ? CLASS_MAX : ROOM_MAX;
const hostPicks = S => S.cfg.mode !== 'stump' && S.cfg.pick === 'host';
/* enough people for these settings? */
const canStart = S => { const n = online(S).filter(p => p.id !== S.tv).length; return n >= (S.cfg.mode === 'stump' || (hostPicks(S) && S.tv !== S.host) ? 2 : 1); };
const player = (S, id) => S.pl.find(p => p.id === id);
const boardOf = (S, id) => S.cfg.mode === 'team' ? S.b['*'] : S.b[id];
const letters = w => [...new Set(w.replace(/[^a-z]/g, ''))];
/* you just died, so you get a few seconds for last words. sharing lives, it's whoever got the guy killed */
const canTalk = (S, id, time) => {
  const b = boardOf(S, id);
  return !S.quiet && ['play', 'reveal'].includes(S.phase) && b?.d === 2 && !b.w && (S.cfg.mode !== 'team' || S.last?.id === id) && time < b.t + LAST_MS;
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

function beginRound(S, w, hint, time) {
  S.b = {}; S.last = null; S.w = ''; S.hint = ''; S.by = null; S.auto = false;
  if (S.cfg.mode === 'stump') {
    S.phase = 'pick'; S.by = S.q[S.n - 1]; S.dl = time + PICK_MS;
  } else if (hostPicks(S) && player(S, S.host)?.on && canStart(S)) {
    S.phase = 'pick'; S.by = S.host; S.dl = time + PICK_MS;
  } else playWord(S, w, hint, time);
}
function playWord(S, w, hint, time) {
  S.phase = 'play'; S.w = w; S.used.push(w); S.hint = cleanText(hint, 60);
  S.st = time + (S.n === 1 && S.cfg.mode !== 'stump' ? 3000 : 300);
  S.dl = S.st + S.cfg.secs * 1000;
  if (S.cfg.mode === 'team') S.b['*'] = newBoard();
  else for (const p of guessers(S)) S.b[p.id] = newBoard();
}
function maybeFinish(S, time, fx) {
  if (S.phase !== 'play') return;
  const open = S.cfg.mode === 'team' ? !S.b['*'].d : online(S).some(p => S.b[p.id] && !S.b[p.id].d);
  if (!open) finish(S, time, fx);
}
function finish(S, time, fx) {
  S.phase = 'reveal'; S.dl = time + (S.cfg.mode === 'race' ? RACE_REVEAL_MS : REVEAL_MS);
  // don't cut off someone who's still typing their last words
  for (const p of people(S)) if (canTalk(S, p.id, time)) S.dl = Math.max(S.dl, boardOf(S, p.id).t + LAST_MS + 500);
  if (S.cfg.mode === 'team') { if (S.b['*'].d === 1) S.saved++; }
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
        S.pl.push(p);
        if (S.cfg.mode === 'stump' && id !== S.tv && ['pick', 'play', 'reveal'].includes(S.phase)) { S.q.push(id); S.total = S.q.length; }
      }
      if (!here) fx.push({ k: 'join', id, back: !!me });
      p.on = true; p.nick = nick; p.name = cleanName(e.name); p.col = freeCol(S, e.col, id);
      if (!here) post(S, `${p.name} ${me ? 'came back' : 'joined'}`);
      if (!S.host || !player(S, S.host)?.on) S.host = id;
      if (S.phase === 'play' && S.cfg.mode !== 'team' && S.by !== id && S.tv !== id && !S.b[id]) S.b[id] = newBoard();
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
      p.col = freeCol(S, (r >>> 3) % COLS, p.id);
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
    case 'rdy':
      if (me && S.phase === 'lobby') me.rdy = !!e.v;
      break;
    case 'start': {
      const w = cleanWord(e.w), stump = S.cfg.mode === 'stump';
      if (!isHost || !['lobby', 'end'].includes(S.phase) || (!stump && !w) || !canStart(S)) break;
      S.pl = online(S);
      for (const p of S.pl) { p.pts = p.hit = p.miss = 0; p.rdy = !!p.bot; }
      const ids = players(S).map(p => p.id), laps = ids.length === 2 ? 3 : ids.length === 3 ? 2 : 1;
      S.q = stump ? Array(laps).fill(ids).flat() : [];
      S.total = stump ? S.q.length : S.cfg.rounds || S.cfg.own.length || 5;
      S.n = 1; S.saved = 0; S.used = []; S.said = {};
      beginRound(S, w, e.c, time);
      fx.push({ k: 'round' });
      break;
    }
    case 'word': {
      const w = cleanWord(e.w), late = time >= S.dl - 300;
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
      if (S.cfg.mode === 'team') {
        if (S.last && S.last.id === id && time - S.last.t < TEAM_WAIT && guessers(S).length > 1) break;
        S.last = { id, l, t: time };
      }
      b.g += l;
      const hit = S.w.includes(l);
      if (hit) me.hit++; else { me.miss++; b.x++; }
      fx.push({ k: hit ? 'hit' : 'miss', id, l });
      if (solvedBy(S.w, b.g)) {
        b.d = 1; b.p = Object.values(S.b).filter(x => x.d === 1).length;
        fx.push({ k: 'solved', id });
        if (S.cfg.mode === 'race') { finish(S, time, fx); break; }   // first one there takes it
      } else if (b.x >= LIVES) { b.d = 2; b.t = time; fx.push({ k: 'hanged', id }); }
      maybeFinish(S, time, fx);
      break;
    }
    case 'time':
      if (isHost && S.phase === 'play' && e.n === S.n && time >= S.dl - 300) { fx.push({ k: 'timeup' }); finish(S, time, fx); }
      break;
    case 'next': {
      if (!isHost || S.phase !== 'reveal' || e.n !== S.n || time < S.dl - 300) break;
      const w = cleanWord(e.w);
      S.n++;
      if (S.cfg.mode === 'stump') while (S.n <= S.total && !player(S, S.q[S.n - 1])?.on) S.n++;
      if (S.n > S.total || (S.cfg.mode === 'stump' && !canStart(S))) {
        S.phase = 'end'; S.n = Math.min(S.n, S.total);
        fx.push({ k: 'end' });
      } else if (S.cfg.mode === 'stump' || w) { beginRound(S, w, e.c, time); fx.push({ k: 'round' }); }
      else S.n--;
      break;
    }
    case 'lobby':
      if (!isHost || S.phase === 'lobby') break;
      S.phase = 'lobby'; S.pl = online(S); S.b = {}; S.w = ''; S.by = null; S.said = {};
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
      S.said[S.cfg.mode === 'team' ? '*' : id] = x;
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
