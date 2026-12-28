/* ---------- floppy bodies ----------
   everyone on a rope is a bunch of points joined by sticks. gravity pulls the
   points down, then the sticks get put back to their right length a few times.
   how fast a point's going is just how far it moved since last time, so letting
   go of someone throws them. units are the drawing's, a body is 100 by 200. */
const ROPE = 7;   // points 0 to 6 are the rope, 6 is the top of the head
const REST = [[50, 96], [50, 106], [49, 146], [37.5, 116.8], [28, 131], [61.8, 117.3], [73, 128], [41.5, 162.3], [31, 177], [57, 162.5], [69, 176]];
const NECK = 7, CHEST = 8, HIP = 9, ELB_L = 10, HAND_L = 11, ELB_R = 12, HAND_R = 13, KNEE_L = 14, FOOT_L = 15, KNEE_R = 16, FOOT_R = 17;
const STICKS = [[6, 7], [7, 8], [8, 9], [8, 10], [10, 11], [8, 12], [12, 13], [9, 14], [14, 15], [9, 16], [16, 17]];
const LIMBS = [10, 11, 12, 13, 14, 15, 16, 17], TOP = ROPE - 1, STEP = 1 / 120, FAST = 1500;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const awake = new Set();
let ticking = 0, lastTick = 0;

const restAt = (i, y0) => i < ROPE ? [50, y0 + (56 - y0) * i / TOP] : REST[i - ROPE];
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* where the beam is in the drawing's units, it depends on how tall the wall is */
function beamAt(f) {
  const w = f.clientWidth, h = f.clientHeight, big = Math.min(w / 100, h / 200);
  return big > 0 ? [big, Math.min(40, 200 - h / big + 4)] : null;
}
/* on is true while they're on the rope, false when they're standing */
function hang(f, on) {
  let r = f.rag;
  if (!on) { if (r && !r.home) { r.home = 1; r.held = null; r.from = r.p.map(p => [p.x, p.y]); wake(f); } return; }
  const at = beamAt(f);
  if (!at) return;
  const [big, y0] = at, dead = f.classList.contains('dead');
  if (!r || r.home) {
    r = f.rag = { p: [], dead, still: 0, t: Math.random() * 9 };
    for (let i = 0; i < ROPE + REST.length; i++) { const [x, y] = restAt(i, y0); r.p.push({ x, y, ox: x, oy: y }); }
    r.sticks = STICKS.map(([a, b]) => [a, b, apart(r.p[a], r.p[b])]);
    f.bits[2].onpointerdown = e => grab(f, e);
  }
  if (r.big !== big || r.y0 !== y0) { r.big = big; r.y0 = y0; r.seg = (56 - y0) / TOP; wake(f); }
  if (dead && !r.dead) {   // the drop
    if (!calm.matches) { const side = Math.random() < .5 ? -1 : 1; r.p.forEach((p, i) => { if (i) { p.oy += 2.6; p.ox += side * i * .09; } }); }
    wake(f);
  }
  r.dead = dead;
}
function wake(f) {
  if (f.rag) f.rag.still = 0;
  awake.add(f);
  if (!ticking) { lastTick = performance.now(); ticking = requestAnimationFrame(tickBodies); }
}
/* a wrong guess */
function jolt(f) {
  if (!f.rag || f.rag.home || calm.matches) return;
  const side = Math.random() < .5 ? -1 : 1;
  f.rag.p.forEach((p, i) => { if (i) p.ox -= side * Math.min(i, HIP) * .17; });
  wake(f);
}

function step(r) {
  const p = r.p, g = 1100 * STEP * STEP, wind = r.dead && !calm.matches ? Math.sin(r.t * 1.7) * .0022 : 0;
  r.t += STEP;
  for (let i = 1; i < p.length; i++) {
    const a = p[i], most = FAST * STEP;
    let vx = (a.x - a.ox) * .9965 + wind, vy = (a.y - a.oy) * .9965;
    const v = Math.hypot(vx, vy);
    if (v > most) { vx *= most / v; vy *= most / v; }
    a.ox = a.x; a.oy = a.y; a.x += vx; a.y += vy + g;
  }
  // arms and legs try to stay how they were drawn, less once they're dead
  const c = p[CHEST], h = p[HIP], turn = Math.atan2(h.y - c.y, h.x - c.x) - Math.atan2(40, -1), cos = Math.cos(turn), sin = Math.sin(turn), stiff = r.dead ? .012 : .05;
  for (const i of LIMBS) {
    const from = i < KNEE_L ? CHEST : HIP, dx = REST[i - ROPE][0] - REST[from - ROPE][0], dy = REST[i - ROPE][1] - REST[from - ROPE][1];
    p[i].x += (p[from].x + dx * cos - dy * sin - p[i].x) * stiff;
    p[i].y += (p[from].y + dx * sin + dy * cos - p[i].y) * stiff;
  }
  if (r.held) { const a = p[r.held.i]; a.x += (r.held.x - a.x) * .3; a.y += (r.held.y - a.y) * .3; }
  for (let k = 0; k < 12; k++) {
    for (let i = 0; i < TOP; i++) pull(p[i], p[i + 1], r.seg, i ? .5 : 0, true);
    for (const [a, b, len] of r.sticks) pull(p[a], p[b], len, .5);
    // so the neck and back bend but don't fold in half
    const d = apart(p[TOP], p[HIP]);
    if (d < 74) pull(p[TOP], p[HIP], 74, .5);
  }
  for (let i = 1; i < p.length; i++) {
    const a = p[i];
    if (a.y > 194) { a.y = 194; a.ox = a.x - (a.x - a.ox) * .8; }   // the ground
    if (i > TOP && a.y < r.y0 + 4) a.y = r.y0 + 4;                       // the beam
  }
  p[0].x = 50; p[0].y = r.y0;
}
/* put two points the right distance apart. rope only pulls, it can go slack */
function pull(a, b, len, share, rope) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001;
  if (rope && d < len) return;
  const k = (d - len) / d;
  a.x += dx * k * share; a.y += dy * k * share;
  b.x -= dx * k * (1 - share); b.y -= dy * k * (1 - share);
}

const n1 = v => Math.round(v * 10) / 10;
function through(a, m, b) {   // a curve from a to b that goes through m
  return `M${n1(a.x)} ${n1(a.y)}Q${n1(2 * m.x - (a.x + b.x) / 2)} ${n1(2 * m.y - (a.y + b.y) / 2)} ${n1(b.x)} ${n1(b.y)}`;
}
function drawBody(f) {
  const r = f.rag, p = r.p, [rope, head, grabber] = f.bits, [, body, armL, armR, legL, legR] = f.parts;
  let d = `M${n1(p[0].x)} ${n1(p[0].y - 6)}L${n1(p[0].x)} ${n1(p[0].y)}`;
  for (let i = 1; i < TOP; i++) d += `Q${n1(p[i].x)} ${n1(p[i].y)} ${n1((p[i].x + p[i + 1].x) / 2)} ${n1((p[i].y + p[i + 1].y) / 2)}`;
  rope.setAttribute('d', d + `L${n1(p[TOP].x)} ${n1(p[TOP].y)}`);
  const t = p[TOP], n = p[NECK], c = p[CHEST], h = p[HIP], bx = h.x - n.x, by = h.y - n.y;
  head.setAttribute('transform', `translate(${n1(t.x)} ${n1(t.y)}) rotate(${n1(Math.atan2(n.y - t.y, n.x - t.x) * 180 / Math.PI - 90)}) translate(-50 -56)`);
  body.setAttribute('d', through(n, { x: c.x * .5 + (n.x + bx * .5) * .5 + by * .025, y: c.y * .5 + (n.y + by * .5) * .5 + 7.5 * by / 50 }, h));
  armL.setAttribute('d', through(c, p[ELB_L], p[HAND_L])); armR.setAttribute('d', through(c, p[ELB_R], p[HAND_R]));
  legL.setAttribute('d', through(h, p[KNEE_L], p[FOOT_L])); legR.setAttribute('d', through(h, p[KNEE_R], p[FOOT_R]));
  grabber.setAttribute('d', `M${n1(p[3].x)} ${n1(p[3].y)}L${[t, n, h, { x: (p[FOOT_L].x + p[FOOT_R].x) / 2, y: (p[FOOT_L].y + p[FOOT_R].y) / 2 }].map(a => n1(a.x) + ' ' + n1(a.y)).join('L')}`);
  // so whatever they're saying goes with them
  const slot = f.parentNode;
  if (slot) { slot.style.setProperty('--hx', n1((t.x - 50) * r.big) + 'px'); slot.style.setProperty('--hy', n1((t.y - 56) * r.big) + 'px'); }
}

function tickBodies(now) {
  const dt = Math.min(.05, (now - lastTick) / 1000);
  for (const f of awake) {
    const r = f.rag;
    if (!r || !f.isConnected) { awake.delete(f); continue; }
    if (r.home) {   // back to how they were drawn, so they can stand up
      r.back = Math.min(1, (r.back || 0) + dt * 5);
      const e = 1 - (1 - r.back) ** 3;
      r.p.forEach((p, i) => { const [x, y] = restAt(i, r.y0); p.x = r.from[i][0] + (x - r.from[i][0]) * e; p.y = r.from[i][1] + (y - r.from[i][1]) * e; });
      drawBody(f);
      if (r.back === 1) { awake.delete(f); f.rag = null; }
      continue;
    }
    r.extra = (r.extra || 0) + dt;
    while (r.extra >= STEP) { step(r); r.extra -= STEP; }
    drawBody(f);
    const moving = Math.max(...r.p.map(p => Math.hypot(p.x - p.ox, p.y - p.oy)));
    r.still = moving < .02 && !r.held ? r.still + dt : 0;
    if (r.still > .6 && (!r.dead || calm.matches)) awake.delete(f);
  }
  lastTick = now;
  ticking = awake.size ? requestAnimationFrame(tickBodies) : 0;
}

/* ---- grabbing and throwing, only on your own screen ---- */
function grab(f, e) {
  const r = f.rag, done = new AbortController();
  if (!r || r.home || r.held || e.button) return;
  e.preventDefault();
  const spot = e => { const a = new DOMPoint(e.clientX, e.clientY).matrixTransform(f.getScreenCTM().inverse()); return { x: a.x, y: a.y }; };
  const at = spot(e);
  let i = TOP;
  for (let k = TOP; k < r.p.length; k++) if (apart(r.p[k], at) < apart(r.p[i], at)) i = k;
  r.held = { i, ...at };
  wake(f);
  // on the window, so letting go somewhere else still lets go
  const on = (type, fn) => addEventListener(type, x => { if (x.type === 'blur' || x.pointerId === e.pointerId) fn(x); }, { signal: done.signal });
  const drop = () => { done.abort(); r.held = null; };
  on('pointermove', x => { if (r.held) Object.assign(r.held, spot(x)); });
  for (const t of ['pointerup', 'pointercancel', 'blur']) on(t, drop);
}
