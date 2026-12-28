/* ---------- playing alone ----------
   same rules as a room with one person in it, but nothing goes online and
   there's no clock. S.solo is only set in here: { day } for the word of the day,
   {} for a random one. */
function playSolo(day, saved) {
  const old = day && store.get('day', {});
  const w = day ? dayWord(day) : saved?.w || randomWord(), g = day ? (old.d === day && old.g) || '' : saved?.g || '';
  Net.close();
  const S = Net.S = newState(), now = Date.now(), run = m => apply(S, m, Net.pid, 'alone', now);
  Net.role = 'host'; Net.addr = 'alone';
  S.solo = day ? { day } : {}; S.quiet = true;
  run({ t: 'hi', name: me.name || 'you', col: me.col });
  run({ t: 'start', w });
  S.st = now;
  for (const l of g) run({ t: 'g', n: 1, l });   // back to where you were
  mode = 'in'; netState = 'in'; invited = ''; waiting.clear(); flashEnd = 0;
  saveSolo(S);
  render();
}
function saveSolo(S) {
  const g = S.b[Net.pid].g;
  if (S.solo.day) store.set('day', { d: S.solo.day, g, done: S.phase === 'reveal' });
  tab.set('solo', S.solo.day ? { day: S.solo.day } : { w: S.w, g });
}
const dayDone = () => { const d = store.get('day', {}); return d.d === today() && d.done; };

function soloLine(b) {
  if (b.d === 2) return 'you died, this was the word';
  return b.x ? `you got it with ${many(LIVES - b.x, 'wrong guess')} left` : 'you got it, no wrong guesses';
}
function untilNext() {
  const n = new Date(), m = Math.ceil((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 60000);
  return m < 60 ? many(m, 'minute') : many(Math.round(m / 60), 'hour');
}
/* what you can do once the word's over */
function soloNext(S) {
  const day = S.solo.day;
  return el('div', { class: 'mid' }, day && el('p', { class: 'note' }, day === today() ? `new word in ${untilNext()}` : "there's a new word now"),
    el('div', { class: 'go' }, el('button', { class: 'btn', onclick: () => playSolo(day && day !== today() ? today() : 0) }, !day ? 'another word' : day === today() ? 'play a random word' : 'play it'),
      el('button', { class: 'link', onclick: () => leave() }, 'back to the menu')));
}
