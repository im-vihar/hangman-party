/* ---------- bots ----------
   the host's browser plays for them. they only get what a player can see: the
   blanks, the letters found so far and the letters already tried.
   when a bot thinks, it goes through the word list, keeps every word that still
   fits and picks the letter most of them have. if nothing fits (someone typed
   their own word) it goes by which letters usually sit next to each other.
   when it doesn't think it just says a common letter. hard always thinks. */
const BOTS = ['easy', 'normal', 'hard'];
const BOT_NAMES = ['gerald', 'toast', 'kevin', 'beans', 'noodle', 'moss', 'pickles', 'doug'];
const BOT_LAST = ['ow', 'i was so close', 'bruh', 'what even is that word', 'my neck', 'rematch', 'i blame the letter e', 'tell doug i said hi'];
const BOT_BRAIN = {   // how often it thinks, and how long it takes between letters
  easy: { think: .45, wait: [2600, 5200] },
  normal: { think: .75, wait: [2100, 4300] },
  hard: { think: 1, wait: [1800, 3600] }
};
const ABC = [...'etaoinshrdlucmfwypvbgkjqxz'];

let known;
const botWords = () => known ||= [...new Set([...WORDS, ...BOT_WORDS])];
let runs;
function countRuns(t) {   // how often these letters turn up in a row. a space is the edge of the word
  if (!runs) {
    runs = {};
    for (const w of botWords()) for (let i = 0, s = ` ${w} `; i < s.length; i++) for (const n of [1, 2, 3]) if (i + n <= s.length) { const k = s.slice(i, i + n); runs[k] = (runs[k] || 0) + 1; }
  }
  return runs[t] || 0;
}
/* shown is the word with _ for blanks */
const fits = (w, shown, used) => w.length === shown.length && [...w].every((c, i) => shown[i] === '_' ? /[a-z]/.test(c) && !used.includes(c) : shown[i] === c);

function byList(shown, used, left, list) {
  const words = list.filter(w => fits(w, shown, used));
  return words.length ? left.map(l => words.filter(w => w.includes(l)).length) : null;
}
/* the chance each letter is somewhere in the blanks */
function byFeel(shown, left) {
  const t = ` ${shown} `, miss = left.map(() => 1);
  for (let i = 1; i < t.length - 1; i++) {
    if (t[i] !== '_') continue;
    const a = t[i - 1] === '_' ? '' : t[i - 1], b = t[i + 1] === '_' ? '' : t[i + 1];
    const n = left.map(l => countRuns(l) / 400 + (a ? countRuns(a + l) : 0) + (b ? countRuns(l + b) : 0) + (a && b ? 6 * countRuns(a + l + b) : 0)), all = n.reduce((x, y) => x + y, 0);
    n.forEach((x, k) => { miss[k] *= 1 - x / all; });
  }
  return miss.map(x => 1 - x);
}
function botLetter(level, shown, used, list = botWords(), rnd = Math.random) {
  const left = ABC.filter(l => !used.includes(l));
  if (rnd() > BOT_BRAIN[level].think) return left[Math.floor(rnd() ** 2 * left.length)];
  const n = byList(shown, used, left, list) || byFeel(shown, left), best = Math.max(...n), top = left.filter((_, i) => n[i] === best);
  return top[Math.floor(rnd() * top.length)];
}
const botWait = (level, rnd = Math.random) => { const [a, b] = BOT_BRAIN[level].wait; return a + rnd() * (b - a); };
