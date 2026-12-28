/* ---------- playing alone ----------
   same rules as a room, but nothing goes online and there's no clock. S.solo is
   only set in here: { day } for the word of the day, otherwise { wins, r } where
   wins is you and the bot before this word and r is which bot it is */
const soloBot = S => S.pl.find(p => p.bot);
function showSolo() {
  at = 0;
  show('solo', () => {
    const box = makeList([['no one', 'a', () => playSolo()], ...BOTS.map(v => [`${v} bot`, v[0], () => playSolo(0, { bot: v })]), ['back', 'b', back]]);
    setTimeout(() => box.pick(0));
    return [el('h2', { style: 'margin-bottom:22px' }, 'play against'), box];
  });
}
function playSolo(day, saved = {}) {
  const kept = store.get('day', {}), old = !day ? saved : kept.d === day ? kept : {};
  const w = day ? dayWord(day) : old.w || randomWord(), g = old.g || '', r = old.r ?? (Math.random() * 2 ** 31 | 0);
  Net.close();
  const S = Net.S = newState(), now = Date.now(), run = (m, id = Net.pid) => apply(S, m, id, 'alone', now);
  Net.role = 'host'; Net.addr = 'alone'; Net.botRound = '';
  S.solo = day ? { day } : { wins: old.wins || [0, 0], r }; S.quiet = true;
  run({ t: 'hi', name: me.name || 'you', col: me.col });
  if (!day && old.bot) run({ t: 'bot', v: old.bot, r });
  run({ t: 'start', w });
  S.st = now;
  // back to where you were. whoever got the word goes last because that ends the round
  const turns = [[g, Net.pid], [old.bg || '', 'bot-1']];
  if (solvedBy(w, g)) turns.reverse();
  for (const [ls, id] of turns) for (const l of ls) run({ t: 'g', n: 1, l }, id);
  mode = 'in'; netState = 'in'; invited = ''; waiting.clear(); flashEnd = 0;
  if (soloBot(S)) Net.loop = setInterval(() => Net.bots(), 200);
  saveSolo(S);
  render();
}
function saveSolo(S) {
  const g = S.b[Net.pid].g, bot = soloBot(S);
  if (S.solo.day) store.set('day', { d: S.solo.day, g, done: S.phase === 'reveal' });
  tab.set('solo', S.solo.day ? { day: S.solo.day } : { w: S.w, g, ...S.solo, ...(bot && { bot: bot.bot, bg: S.b[bot.id].g }) });
}
const dayDone = () => { const d = store.get('day', {}); return d.d === today() && d.done; };

function soloLine(S, b) {
  const bot = soloBot(S);
  if (bot && S.b[bot.id].d === 1) return `${bot.name} got it first`;
  if (b.d === 2) return bot ? 'you both died' : 'you died, this was the word';
  return b.x ? `you got it with ${many(LIVES - b.x, 'wrong guess')} left` : 'you got it, no wrong guesses';
}
function untilNext() {
  const n = new Date(), m = Math.ceil((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 60000);
  return m < 60 ? many(m, 'minute') : many(Math.round(m / 60), 'hour');
}
/* what you can do once the word's over */
function soloNext(S) {
  const day = S.solo.day, bot = soloBot(S), wins = bot && [Net.pid, bot.id].map((id, i) => S.solo.wins[i] + (S.b[id].d === 1 ? 1 : 0));
  const again = () => playSolo(day && day !== today() ? today() : 0, bot ? { bot: bot.bot, r: S.solo.r, wins } : {});
  const note = bot ? `you ${wins[0]}, ${bot.name} ${wins[1]}` : day && (day === today() ? `new word in ${untilNext()}` : "there's a new word now");
  return el('div', { class: 'mid' }, note && el('p', { class: 'note' }, note),
    el('div', { class: 'go' }, el('button', { class: 'btn', onclick: again }, !day ? 'another word' : day === today() ? 'play a random word' : 'play it'),
      el('button', { class: 'link', onclick: () => leave() }, 'back to the menu')));
}
