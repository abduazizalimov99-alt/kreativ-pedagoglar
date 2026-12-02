/* Kreativ Pedagoglar — v10 sport scenes (basketbol, bouling, futbol)
   Canvas 2D. Mantiqiy o‘lcham 960×480, proportsiya saqlanadi (cho‘zilmaydi).
   API: mount2DScene(host,type) -> { playResult(true|false|null), ready(), dispose() }
        setMuted(bool), isMuted()                                                   */

const W = 960, H = 480, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const eOut = t => 1 - Math.pow(1 - t, 3);
const eIn = t => t * t;
const eInOut = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const eBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const FONT = "'Manrope','DM Sans',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
const PALETTE = ['#ffca64', '#ff8d83', '#52c9ae', '#7257df', '#ffffff', '#5b91ed', '#ff6fb1'];

function rr(c, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function grad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }

/* ---------------------------------------------------------------- sounds */
let muted = false;
try { muted = localStorage.getItem('kp_muted') === '1'; } catch (e) { }
export const isMuted = () => muted;
export function setMuted(v) { muted = !!v; try { localStorage.setItem('kp_muted', v ? '1' : '0'); } catch (e) { } }
let actx = null, noiseBuf = null;
function audio() {
  if (muted) return null;
  try {
    if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; actx = new AC(); }
    if (actx.state === 'suspended') actx.resume();
    if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return actx;
  } catch (e) { return null; }
}
function tone(f, dur, type = 'sine', gain = .12, delay = 0, slide = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + .05);
}
function noise(dur, gain = .15, f0 = 1800, f1 = 1800, type = 'bandpass', delay = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + delay, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
  s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
  g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  s.connect(fl).connect(g).connect(a.destination); s.start(t0); s.stop(t0 + dur + .05);
}
const sfx = {
  kick() { tone(150, .12, 'sine', .22, 0, -90); noise(.07, .08, 900, 500, 'lowpass'); },
  thump() { tone(120, .13, 'sine', .2, 0, -70); },
  swish() { noise(.45, .13, 1500, 4200, 'bandpass'); },
  clang() { tone(780, .5, 'triangle', .17); tone(1170, .4, 'sine', .1); noise(.05, .1, 3000, 2000, 'highpass'); },
  post() { tone(520, .55, 'triangle', .2); tone(1040, .35, 'sine', .1); },
  crash() { noise(.6, .28, 1400, 200, 'lowpass'); tone(90, .3, 'sine', .22, 0, -40); noise(.25, .12, 3500, 1200, 'bandpass', .05); },
  catchBall() { tone(200, .1, 'sine', .22, 0, -100); noise(.05, .08, 1200, 800, 'lowpass'); },
  cheer() { noise(1.1, .1, 700, 1500, 'bandpass'); },
  aww() { noise(.9, .07, 900, 320, 'bandpass'); },
  good() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .26, 'triangle', .14, i * .09)); },
  bad() { tone(330, .26, 'sawtooth', .07, 0, -50); tone(247, .42, 'sawtooth', .07, .24, -60); },
  neutral() { tone(660, .12, 'sine', .1); tone(880, .16, 'sine', .1, .1); },
  roll() { noise(.9, .045, 260, 200, 'lowpass'); }
};

/* ---------------------------------------------------------------- balls */
function drawBall(c, type, x, y, r, rot = 0, alpha = 1) {
  c.save(); c.globalAlpha *= alpha; c.translate(x, y);
  c.rotate(rot);
  const g = c.createRadialGradient(-r * .35, -r * .4, r * .08, 0, 0, r * 1.05);
  if (type === 'basketbol') { g.addColorStop(0, '#ffc47a'); g.addColorStop(.55, '#f58426'); g.addColorStop(1, '#bd4a14'); }
  else if (type === 'bouling') { g.addColorStop(0, '#9cb8ff'); g.addColorStop(.5, '#3f6fe6'); g.addColorStop(1, '#1b3590'); }
  else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d6e0ee'); }
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(1.2, r * .09); c.strokeStyle = type === 'basketbol' ? '#5e2d14' : '#1f2b4d';
  if (type === 'basketbol') {
    c.save(); c.beginPath(); c.arc(0, 0, r - .5, 0, TAU); c.clip();
    c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r);
    c.moveTo(-r * .72, -r * .72); c.quadraticCurveTo(-r * .25, 0, -r * .72, r * .72);
    c.moveTo(r * .72, -r * .72); c.quadraticCurveTo(r * .25, 0, r * .72, r * .72); c.stroke(); c.restore();
  } else if (type === 'bouling') {
    c.fillStyle = '#0f1d57';[[-.28, -.28], [.05, -.42], [.2, -.12]].forEach(([a, b]) => { c.beginPath(); c.arc(a * r, b * r, r * .1, 0, TAU); c.fill(); });
  } else {
    c.fillStyle = '#243049'; c.beginPath();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; c.lineTo(Math.cos(a) * r * .36, Math.sin(a) * r * .36); } c.closePath(); c.fill();
    c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; c.moveTo(Math.cos(a) * r * .36, Math.sin(a) * r * .36); c.lineTo(Math.cos(a) * r * .72, Math.sin(a) * r * .72); } c.stroke();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5 + TAU / 10; c.beginPath(); c.arc(Math.cos(a) * r * .92, Math.sin(a) * r * .92, r * .2, 0, TAU); c.fill(); }
  }
  c.rotate(-rot);
  c.fillStyle = '#ffffff66'; c.beginPath(); c.ellipse(-r * .38, -r * .42, r * .22, r * .13, -.6, 0, TAU); c.fill();
  c.restore();
}
function shadowEllipse(c, x, y, rx, ry, a = .25) { c.save(); c.fillStyle = `rgba(20,25,60,${a})`; c.beginPath(); c.ellipse(x, y, Math.max(1, rx), Math.max(.5, ry), 0, 0, TAU); c.fill(); c.restore(); }

/* ---------------------------------------------------------------- IK + limbs */
function ik(x0, y0, x1, y1, l1, l2, bend) {
  let dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1e-3;
  const mx = l1 + l2 - .01; if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { ex: x0 + dx * a / d + bend * (-dy / d) * h, ey: y0 + dy * a / d + bend * (dx / d) * h, hx: x0 + dx, hy: y0 + dy };
}
function limb(c, p, w, col, sleeve) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p.sx, p.sy); c.lineTo(p.ex, p.ey); c.lineTo(p.hx, p.hy); c.stroke();
  if (sleeve) { const dx = p.ex - p.sx, dy = p.ey - p.sy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, 15 / d); c.strokeStyle = sleeve; c.lineWidth = w + 3; c.beginPath(); c.moveTo(p.sx, p.sy); c.lineTo(p.sx + dx * k, p.sy + dy * k); c.stroke(); }
}
const SKIN = '#f3c29b', HAIR = '#2b1e1a', SHIRT = '#7a5df0', SHORTS = '#2d2b6b';

function face(c, hx, hy, mood, t) {
  // yuz (3/4 profil, o‘ngga qaragan)
  const blink = (Math.sin(t * 1.7) > .985) ? .15 : 1;
  c.save(); c.translate(hx, hy);
  c.fillStyle = '#ff9a9a55'; c.beginPath(); c.ellipse(9, 7, 4.5, 3, 0, 0, TAU); c.fill();
  c.fillStyle = '#fff';[[4, -3], [14, -3]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 4, 4.6 * blink, 0, 0, TAU); c.fill(); });
  c.fillStyle = '#1d1a36';[[5.2, -2.6], [15.2, -2.6]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 2.1, 2.5 * blink, 0, 0, TAU); c.fill(); });
  c.strokeStyle = HAIR; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath();
  if (mood === 'sad') { c.moveTo(1, -11); c.lineTo(8, -8.5); c.moveTo(11, -8.5); c.lineTo(18, -11); }
  else if (mood === 'focus') { c.moveTo(1, -9); c.lineTo(8, -8); c.moveTo(11, -8); c.lineTo(18, -9); }
  else { c.moveTo(1, -10); c.quadraticCurveTo(5, -12, 8, -10); c.moveTo(11, -10); c.quadraticCurveTo(15, -12, 18, -10); }
  c.stroke();
  c.strokeStyle = '#7a3a2c'; c.fillStyle = '#7a3a2c'; c.lineWidth = 2;
  if (mood === 'happy') { c.beginPath(); c.moveTo(4, 7); c.quadraticCurveTo(10, 17, 17, 6); c.closePath(); c.fillStyle = '#7a2f2a'; c.fill(); c.fillStyle = '#ff7f8f'; c.beginPath(); c.ellipse(10.5, 11, 3.5, 2, 0, 0, TAU); c.fill(); }
  else if (mood === 'sad') { c.beginPath(); c.moveTo(5, 12); c.quadraticCurveTo(10, 6, 16, 12); c.stroke(); c.fillStyle = '#6fc3ff'; c.beginPath(); c.ellipse(16, 4, 1.8, 3, 0, 0, TAU); c.fill(); }
  else if (mood === 'wow') { c.beginPath(); c.ellipse(10, 9, 3, 4, 0, 0, TAU); c.fill(); }
  else if (mood === 'focus') { c.beginPath(); c.moveTo(6, 9); c.lineTo(14, 9); c.stroke(); }
  else { c.beginPath(); c.moveTo(5, 8); c.quadraticCurveTo(10, 13, 15, 8); c.stroke(); }
  c.restore();
}

/* Yon tomondan bola. o: {x,y,s,t,mood,pose:{lean,drop,lift,hL,hR,fL,fR,bendL,bendR,tiltHead}} (koordinatalar — oyoq tagidan, +x oldinga) */
function drawKid(c, o) {
  const p = Object.assign({ lean: 0, drop: 0, lift: 0, hL: [-14, -52], hR: [18, -52], fL: [-8, 0], fR: [10, 0], bendL: 1, bendR: 1 }, o.pose || {});
  c.save(); c.translate(o.x, o.y); c.scale(o.s || 1, o.s || 1);
  const hipY = -(56 - p.drop) - p.lift, rot = (x, y) => [x * Math.cos(p.lean) - y * Math.sin(p.lean), x * Math.sin(p.lean) + y * Math.cos(p.lean)];
  const sh = rot(3, -42), shoulder = [sh[0], hipY + sh[1]], hd = rot(4, -66), head = [hd[0], hipY + hd[1]];
  shadowEllipse(c, 4, 2, 30 - p.lift * .25, 6, .22 * (1 - p.lift / 90));
  // orqadagi qo‘l
  const mkArm = (h, bend, dx) => Object.assign(ik(shoulder[0] + dx, shoulder[1], h[0], h[1], 27, 26, bend), { sx: shoulder[0] + dx, sy: shoulder[1] });
  const aL = mkArm(p.hL, p.bendL, -7), aR = mkArm(p.hR, p.bendR, 3);
  const leg = (f, hx, bend) => { const fy = -p.lift + (f[1] || 0); return Object.assign(ik(hx, hipY, f[0], fy, 28, 28, bend), { sx: hx, sy: hipY }); };
  const lL = leg(p.fL, -4, -1), lR = leg(p.fR, 5, -1);
  const shoe = (l, front) => { c.save(); c.translate(l.hx + 4, l.hy - 3); c.fillStyle = front ? '#fff' : '#dfe4f2'; c.beginPath(); c.ellipse(2, 0, 13, 6.5, 0, 0, TAU); c.fill(); c.fillStyle = '#ff5a6e'; c.beginPath(); c.ellipse(-4, 2, 6, 3, 0, 0, TAU); c.fill(); c.restore(); };
  limb(c, aL, 9, '#e3ad85', SHIRT); c.fillStyle = '#e3ad85'; c.beginPath(); c.arc(aL.hx, aL.hy, 5.5, 0, TAU); c.fill();
  limb(c, lL, 10, '#e3ad85'); shoe(lL, false);
  // tana
  c.save(); c.translate(0, hipY); c.rotate(p.lean);
  c.fillStyle = SHIRT; rr(c, -18, -50, 36, 54, 13); c.fill();
  c.fillStyle = '#ffffff30'; rr(c, -18, -50, 36, 14, 12); c.fill();
  c.fillStyle = '#ffca64'; c.fillRect(-18, -12, 36, 5);
  c.fillStyle = SHORTS; rr(c, -19, -4, 38, 21, 8); c.fill();
  c.restore();
  limb(c, lR, 10.5, SKIN); shoe(lR, true);
  // bosh
  c.save(); c.translate(head[0], head[1]); c.rotate(p.lean * .6 + (p.tiltHead || 0));
  c.fillStyle = SKIN; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill();
  c.fillStyle = '#e8ab82'; c.beginPath(); c.arc(-14, 3, 5, 0, TAU); c.fill();
  c.fillStyle = HAIR; c.beginPath(); c.arc(0, 0, 23, Math.PI * .86, Math.PI * 2.08); c.quadraticCurveTo(14, -16, 2, -14); c.quadraticCurveTo(-12, -14, -22, 2); c.closePath(); c.fill();
  c.beginPath(); c.arc(-3, -22, 6, 0, TAU); c.fill();
  c.fillStyle = '#ffffff22'; c.beginPath(); c.ellipse(-6, -17, 8, 3, -.4, 0, TAU); c.fill();
  face(c, 0, 0, o.mood || 'neutral', o.t || 0);
  c.restore();
  limb(c, aR, 10, SKIN, SHIRT); c.fillStyle = SKIN; c.beginPath(); c.arc(aR.hx, aR.hy, 5.8, 0, TAU); c.fill();
  c.restore();
  return { shoulder: [o.x + shoulder[0] * (o.s || 1), o.y + shoulder[1] * (o.s || 1)] };
}

/* Orqa tomondan bola (futbol) */
function drawKidBack(c, o) {
  const p = Object.assign({ drop: 0, lift: 0, lean: 0, hL: [-30, -50], hR: [30, -50], fL: [-11, 0], fR: [11, 0], num: '7' }, o.pose || {});
  const s = o.s || 1; c.save(); c.translate(o.x, o.y); c.scale(s, s);
  const hipY = -(56 - p.drop) - p.lift, shY = hipY - 42;
  shadowEllipse(c, 0, 2, 36 - p.lift * .2, 8, .22 * (1 - p.lift / 90));
  const leg = (f, hx, bend, col) => { const l = Object.assign(ik(hx, hipY, f[0], -p.lift + (f[1] || 0), 28, 28, bend), { sx: hx, sy: hipY }); limb(c, l, 11, col); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(l.hx, l.hy - 2, 11, 6.5, 0, 0, TAU); c.fill(); c.fillStyle = '#ff5a6e'; c.fillRect(l.hx - 8, l.hy + 1, 16, 3); };
  leg(p.fL, -8, 1, '#e3ad85'); leg(p.fR, 8, -1, SKIN);
  c.save(); c.translate(0, hipY); c.rotate(p.lean);
  c.fillStyle = SHORTS; rr(c, -20, -6, 40, 22, 9); c.fill();
  c.fillStyle = SHIRT; rr(c, -21, -52, 42, 54, 14); c.fill();
  c.fillStyle = '#ffffff22'; rr(c, -21, -52, 42, 14, 12); c.fill();
  c.fillStyle = '#fff'; c.font = `900 28px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.num, 0, -26);
  c.restore();
  const sx = 22, arm = (h, side) => { const a = Object.assign(ik(side * sx, shY, h[0], h[1], 27, 26, side * 1), { sx: side * sx, sy: shY }); limb(c, a, 10, side < 0 ? '#e3ad85' : SKIN, SHIRT); c.fillStyle = side < 0 ? '#e3ad85' : SKIN; c.beginPath(); c.arc(a.hx, a.hy, 5.8, 0, TAU); c.fill(); };
  arm(p.hL, -1); arm(p.hR, 1);
  c.fillStyle = SKIN; c.fillRect(-6, shY - 8, 12, 12);
  c.save(); c.translate(0, shY - 28 + (p.headDy || 0)); c.rotate(p.lean * .5);
  c.fillStyle = '#e8ab82'; c.beginPath(); c.arc(-22, 4, 5, 0, TAU); c.arc(22, 4, 5, 0, TAU); c.fill();
  c.fillStyle = HAIR; c.beginPath(); c.arc(0, 0, 23, 0, TAU); c.fill();
  c.fillStyle = '#ffffff1f'; c.beginPath(); c.ellipse(-6, -12, 10, 4, -.3, 0, TAU); c.fill();
  c.restore();
  c.restore();
}

/* Darvozabon (old tomondan) */
function drawKeeper(c, o) {
  const s = o.s || 1, a = o.angle || 0, mood = o.mood || 'neutral';
  c.save(); c.translate(o.x, o.y); c.scale(s, s);
  // pivot — tana o‘rtasi (oyoq tagidan 48 yuqorida)
  c.translate(0, -48); c.rotate(a); c.translate(0, 48);
  const hL = o.hL || [-34, -96], hR = o.hR || [34, -96];
  const GL = '#37d17a', J = '#ffb21e', JD = '#e8920e';
  const leg = (x, fx, fy) => { const l = Object.assign(ik(x, -50, fx, fy, 26, 26, x < 0 ? 1 : -1), { sx: x, sy: -50 }); limb(c, l, 12, '#e8ab82'); limb(c, { sx: l.ex, sy: l.ey, ex: l.ex, ey: l.ey, hx: l.hx, hy: l.hy }, 12, '#2a2d63'); c.fillStyle = '#1f2347'; c.beginPath(); c.ellipse(l.hx, l.hy - 2, 12, 7, 0, 0, TAU); c.fill(); };
  const sp = o.legSpread == null ? 14 : o.legSpread;
  leg(-9, -9 - sp, 0); leg(9, 9 + sp, 0);
  c.fillStyle = '#2a2d63'; rr(c, -19, -62, 38, 20, 8); c.fill();
  c.fillStyle = J; rr(c, -21, -104, 42, 58, 14); c.fill();
  c.fillStyle = JD; c.fillRect(-21, -66, 42, 5);
  c.fillStyle = '#ffffff40'; rr(c, -21, -104, 42, 12, 10); c.fill();
  const arm = (h, side) => { const a2 = Object.assign(ik(side * 22, -96, h[0], h[1], 25, 25, side * -1), { sx: side * 22, sy: -96 }); limb(c, a2, 11, '#e8ab82', J); c.fillStyle = GL; c.beginPath(); c.arc(a2.hx, a2.hy, 12, 0, TAU); c.fill(); c.strokeStyle = '#1da25b'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#ffffff70'; c.beginPath(); c.arc(a2.hx - 3, a2.hy - 4, 4, 0, TAU); c.fill(); };
  arm(hL, -1); arm(hR, 1);
  // bosh
  c.save(); c.translate(0, -126);
  c.fillStyle = SKIN; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill();
  c.fillStyle = '#c65a2e'; c.beginPath(); c.arc(0, 0, 23, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(0, -12, -23, -2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-8, -2, 5, 5.5, 0, 0, TAU); c.ellipse(8, -2, 5, 5.5, 0, 0, TAU); c.fill();
  c.fillStyle = '#1d1a36'; const lx = o.look || 0; c.beginPath(); c.arc(-8 + lx, -1, 2.6, 0, TAU); c.arc(8 + lx, -1, 2.6, 0, TAU); c.fill();
  c.strokeStyle = '#4a2a1a'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath();
  if (mood === 'sad') { c.moveTo(-13, -10); c.lineTo(-4, -8); c.moveTo(13, -10); c.lineTo(4, -8); } else if (mood === 'happy') { c.moveTo(-13, -9); c.quadraticCurveTo(-8, -13, -3, -9); c.moveTo(13, -9); c.quadraticCurveTo(8, -13, 3, -9); } else { c.moveTo(-13, -8); c.lineTo(-4, -10); c.moveTo(13, -8); c.lineTo(4, -10); }
  c.stroke(); c.fillStyle = '#7a2f2a';
  if (mood === 'happy') { c.beginPath(); c.moveTo(-8, 9); c.quadraticCurveTo(0, 22, 8, 9); c.closePath(); c.fill(); }
  else if (mood === 'sad') { c.beginPath(); c.moveTo(-6, 14); c.quadraticCurveTo(0, 7, 6, 14); c.strokeStyle = '#7a2f2a'; c.stroke(); }
  else { c.beginPath(); c.moveTo(-6, 11); c.lineTo(6, 11); c.strokeStyle = '#7a2f2a'; c.stroke(); }
  c.restore();
  c.restore();
}

/* ---------------------------------------------------------------- umumiy "dunyo": zarrachalar, tomoshabinlar, natija belgisi */
function makeWorld() { return { T: 0, run: null, parts: [], shake: 0, flash: 0, flashCol: '#fff', badge: null, joy: 0, joyTarget: 0, hop: -1 }; }
function addPart(w, o) { o.max = o.life; w.parts.push(o); }
function confetti(w, x, y, n = 40, power = 1) {
  for (let i = 0; i < n; i++) addPart(w, { k: 'rect', x, y, vx: rand(-300, 300) * power, vy: rand(-520, -150) * power, g: 760, rot: rand(0, TAU), vr: rand(-9, 9), size: rand(6, 11), col: pick(PALETTE), life: rand(1.5, 2.5) });
}
function sparkle(w, x, y, n = 8, col = '#ffe27a') { for (let i = 0; i < n; i++) { const a = rand(0, TAU), sp = rand(80, 260); addPart(w, { k: 'star', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 200, rot: rand(0, TAU), vr: rand(-4, 4), size: rand(7, 14), col, life: rand(.5, .9) }); } }
function ringBurst(w, x, y, col = '#fff', r = 10, vr = 520) { addPart(w, { k: 'ring', x, y, r, vr, col, life: .5 }); }
function puff(w, x, y, n = 6, col = '#ffffff') { for (let i = 0; i < n; i++) addPart(w, { k: 'puff', x: x + rand(-8, 8), y: y + rand(-4, 4), vx: rand(-60, 60), vy: rand(-60, -10), g: -10, size: rand(7, 14), col, life: rand(.4, .8) }); }
function updateParts(w, dt) {
  for (let i = w.parts.length - 1; i >= 0; i--) { const p = w.parts[i]; p.life -= dt; if (p.life <= 0) { w.parts.splice(i, 1); continue; } if (p.k === 'ring') { p.r += p.vr * dt; continue; } p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt; if (p.k === 'rect') p.vx *= Math.pow(.5, dt); }
}
function drawParts(c, w) {
  for (const p of w.parts) {
    const a = clamp(p.life / p.max, 0, 1); c.save(); c.globalAlpha = p.k === 'rect' ? clamp(p.life * 1.5, 0, 1) : a;
    if (p.k === 'rect') { c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.rot * 1.7)) * .8 + .2); c.fillStyle = p.col; c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * .66); }
    else if (p.k === 'star') { c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.size * .28 : p.size; const an = i * Math.PI / 4; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.closePath(); c.fill(); }
    else if (p.k === 'ring') { c.strokeStyle = p.col; c.lineWidth = 6 * a; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.stroke(); }
    else { c.fillStyle = p.col; c.globalAlpha = a * .55; c.beginPath(); c.arc(p.x, p.y, p.size * (1.6 - a * .6), 0, TAU); c.fill(); }
    c.restore();
  }
}
function spectator(c, x, y, s, col, hair, joy, T, ph) {
  const up = joy > .15, bob = up ? -Math.abs(Math.sin(T * (4 + joy * 5) + ph)) * (2 + 9 * joy) * s / 10 : Math.sin(T * 1.6 + ph) * s * .08 + Math.max(0, -joy) * s * .75;
  y += bob;
  if (up) { c.strokeStyle = SKIN; c.lineWidth = s * .5; c.lineCap = 'round'; const wv = Math.sin(T * 9 + ph) * s * .35; c.beginPath(); c.moveTo(x - s * .8, y + s * 1.3); c.lineTo(x - s * 1.5 + wv, y - s * .9); c.moveTo(x + s * .8, y + s * 1.3); c.lineTo(x + s * 1.5 - wv, y - s * .9); c.stroke(); }
  c.fillStyle = col; rr(c, x - s * 1.05, y + s * .8, s * 2.1, s * 2.6, s * .7); c.fill();
  c.fillStyle = SKIN; c.beginPath(); c.arc(x, y, s * .85, 0, TAU); c.fill();
  c.fillStyle = hair; c.beginPath(); c.arc(x, y, s * .9, Math.PI * .95, Math.PI * 2.05); c.fill();
  if (joy > .4) { c.fillStyle = '#7a2f2a'; c.beginPath(); c.arc(x, y + s * .25, s * .3, 0, Math.PI); c.fill(); }
}
const SHIRTS = ['#ff6fb1', '#ffca64', '#52c9ae', '#ffffff', '#ff8d83', '#5b91ed', '#c0a8ff', '#ffe27a'], HAIRS = ['#2b1e1a', '#4a2f1d', '#111', '#8a5a2b', '#d9a441'];
function drawCrowd(c, w, view, rows) {
  for (const r of rows) {
    const sep = r.s * 2.7, i0 = Math.floor(view.x0 / sep) - 1;
    for (let x = i0 * sep, i = i0; x < view.x1 + sep; x += sep, i++) {
      const hs = hash(i * 3.1 + r.seed), jj = clamp(w.joy * (.55 + hash(i * 1.7 + r.seed) * .9), -1, 1);
      spectator(c, x + (hs - .5) * 6, r.y + (hash(i + r.seed * 2) - .5) * 4, r.s, SHIRTS[Math.floor(hs * SHIRTS.length)], HAIRS[Math.floor(hash(i + r.seed) * HAIRS.length)], jj, w.T, hs * 20);
    }
  }
}
function drawBadge(c, w, view) {
  const b = w.badge; if (!b) return;
  const t = w.T - b.t0, sc = eBack(seg(t, 0, .38)), fade = 1 - seg(t, b.hold || 1.6, (b.hold || 1.6) + .35);
  if (sc <= 0 || fade <= 0) return;
  const cfg = b.kind === 'good' ? { a: '#2fd488', b: '#12a465', txt: 'TO‘G‘RI!' } : b.kind === 'bad' ? { a: '#ff8a5a', b: '#e5492c', txt: 'NOTO‘G‘RI' } : { a: '#8d78f2', b: '#5d45d6', txt: 'JAVOB YUBORILDI' };
  c.save(); c.font = `900 ${b.kind === 'neutral' ? 22 : 29}px ${FONT}`; const tw = c.measureText(cfg.txt).width, pw = tw + 96, ph = 66, cx = W / 2, cy = 66;
  c.translate(cx, cy); c.scale(sc, sc); c.globalAlpha = clamp(fade, 0, 1);
  c.shadowColor = '#1b123c55'; c.shadowBlur = 18; c.shadowOffsetY = 7;
  c.fillStyle = grad(c, 0, -ph / 2, 0, ph / 2, [[0, cfg.a], [1, cfg.b]]); rr(c, -pw / 2, -ph / 2, pw, ph, ph / 2); c.fill();
  c.shadowColor = 'transparent'; c.strokeStyle = '#ffffffcc'; c.lineWidth = 3.5; c.stroke();
  const ix = -pw / 2 + 36; c.fillStyle = '#fff'; c.beginPath(); c.arc(ix, 0, 22, 0, TAU); c.fill();
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 7;
  if (b.kind === 'good') { c.strokeStyle = '#12a465'; c.beginPath(); c.moveTo(ix - 10, 1); c.lineTo(ix - 2, 9); c.lineTo(ix + 11, -8); c.stroke(); }
  else if (b.kind === 'bad') { c.strokeStyle = '#e5492c'; c.beginPath(); c.moveTo(ix - 9, -9); c.lineTo(ix + 9, 9); c.moveTo(ix + 9, -9); c.lineTo(ix - 9, 9); c.stroke(); }
  else { c.fillStyle = '#5d45d6'; for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(ix + i * 10, 0, 3.8, 0, TAU); c.fill(); } }
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.shadowColor = '#0003'; c.shadowBlur = 4; c.fillText(cfg.txt, ix + 32, 2);
  c.restore();
}
const launch = (b, tx, ty, T, g) => { b.vx = (tx - b.x) / T; b.vy = (ty - b.y - .5 * g * T * T) / T; };

/* ================================================================ BASKETBOL */
const SCENES = {};
SCENES.basketbol = (() => {
  const KID = { x: 215, y: 428, s: 1 }, RIM = { x: 771, y: 232, rx: 40, ry: 9 }, FLOORC = 416, R = 20, G = 1300, REL = .6, TFL = 1.0;
  const dribble = T => { const u = (T % .72) / .72, h = 58 * (1 - Math.pow(2 * u - 1, 2)); return { x: KID.x + 44, y: FLOORC - h, h }; };
  function holdPos(run, st) {
    const t = run.t, chest = { x: KID.x + 28, y: KID.y - 88 + (run.drop || 0) }, rel = { x: KID.x + 36, y: KID.y - 196 };
    const u = eOut(seg(t, .3, REL)); return { x: lerp(chest.x, rel.x, u), y: lerp(chest.y, rel.y, u) };
  }
  function kidPose(st, w) {
    const run = w.run, T = w.T, idle = dribble(T), p = {}; let mood = 'neutral';
    const hop = w.hop >= 0 ? Math.sin(Math.PI * seg(w.hop, 0, .4)) * 14 : 0;
    if (!run || run.mode === 'neutral') {
      const t = run ? run.t : 0, hh = Math.max(-(34 + idle.h), -200);
      p.drop = 3 + Math.sin(T * 2) * 1.5; p.lean = .05; p.lift = hop + (run ? Math.abs(Math.sin(t * 7)) * 10 : 0);
      p.hR = [44, Math.min(hh, -62)]; p.hL = [16, -74]; p.bendR = 1; p.bendL = 1; if (run) mood = 'happy';
      return { p, mood };
    }
    const t = run.t, good = run.mode === 'good';
    let lift = 0, drop = 0;
    if (t < .3) drop = 16 * eInOut(t / .3) * 0 + 14 * eInOut(seg(t, .12, .3));
    else if (t < .35) drop = 14 * (1 - seg(t, .3, .35));
    if (t >= .3 && t < .62) lift = 26 * eOut(seg(t, .3, .62));
    else if (t >= .62 && t < .98) lift = 26 * (1 - eIn(seg(t, .62, .98)));
    if (t >= .98 && t < 1.2) drop = 9 * Math.sin(Math.PI * seg(t, .98, 1.2));
    const tr = run.tRes;
    if (t > tr) { if (good) lift = Math.abs(Math.sin((t - tr) * 6.2)) * 26 * (1 - seg(t, tr + 1.2, tr + 1.5)); else { drop = 8 * eOut(seg(t, tr, tr + .3)); } }
    p.lift = lift; p.drop = drop; p.lean = t < .3 ? .12 * seg(t, .1, .3) : t < REL ? .12 - .2 * seg(t, .3, REL) : -.04;
    if (t < REL) {
      const bp = t < .3 ? { x: lerp(run.b0.x, KID.x + 28, eInOut(t / .3)), y: lerp(run.b0.y, KID.y - 88 + drop, eInOut(t / .3)) } : holdPos(run, st);
      const lx = bp.x - KID.x, ly = bp.y - KID.y; p.hR = [lx + 10, ly + 7]; p.hL = [lx - 12, ly + 9]; p.bendR = 1; p.bendL = 1; mood = 'focus';
    } else if (t < tr) {
      const k = seg(t, REL, REL + .25), watch = seg(t, 1.0, 1.25);
      p.hR = [lerp(46, 40, watch), lerp(-190, -170, watch) - lift * 0]; p.hL = [lerp(30, 18, watch), lerp(-176, -160, watch)]; p.bendR = -1; p.bendL = -1; mood = t < 1.2 ? 'focus' : 'wow';
      p.hR[1] += 0; p.tiltHead = -.2;
    } else if (good) {
      p.hR = [36, -205]; p.hL = [-26, -205]; p.bendR = -1; p.bendL = 1; mood = 'happy'; p.lean = 0;
    } else {
      const k = eOut(seg(t, tr, tr + .35)); p.hR = [lerp(40, 14, k), lerp(-170, -150, k)]; p.hL = [lerp(18, -8, k), lerp(-160, -150, k)]; p.bendR = -1; p.bendL = 1; mood = 'sad'; p.lean = .1 * k;
    }
    return { p, mood };
  }
  return {
    init(st) { st.b = { x: KID.x + 44, y: FLOORC, vx: 0, vy: 0, vr: 0, rot: 0, mode: 'dribble' }; st.netPull = 0; st.rimShake = 0; st.rimHit = false; st.netHit = false; },
    begin(st, w, mode, fv) {
      const b = st.b, run = w.run; run.b0 = { x: b.x, y: b.y }; run.drop = 0; st.rimHit = false; st.netHit = false; run.var = fv || pick(['rim', 'short', 'rim']);
      if (mode === 'neutral') { run.dur = 1.9; run.tRes = .6; run.ev.push({ t: .6, fn: () => { w.badge = { t0: w.T, kind: 'neutral', hold: 1.0 }; sfx.neutral(); } }); return; }
      b.mode = 'hold'; run.dur = mode === 'good' ? 3.4 : 3.2; run.tRes = REL + TFL + (mode === 'good' ? .05 : .2);
      run.ev.push({ t: REL, fn: () => { b.mode = 'flight'; b.x = holdPos(run, st).x; b.y = holdPos(run, st).y; b.vr = 7; const tg = mode === 'good' ? { x: RIM.x, y: RIM.y } : run.var === 'rim' ? { x: RIM.x - RIM.rx - 6, y: RIM.y - 12 } : { x: RIM.x - 120, y: RIM.y + 45 }; launch(b, tg.x, tg.y, TFL, G); sfx.thump(); } });
      if (mode === 'good') run.ev.push({ t: run.tRes, fn: () => { w.badge = { t0: w.T, kind: 'good', hold: 1.5 }; sfx.good(); sfx.cheer(); w.joyTarget = 1; confetti(w, RIM.x, RIM.y + 20, 46, 1); sparkle(w, RIM.x, RIM.y, 10); w.flash = .5; w.flashCol = '#fff2b0'; } });
      else run.ev.push({ t: run.tRes + .15, fn: () => { w.badge = { t0: w.T, kind: 'bad', hold: 1.5 }; sfx.bad(); sfx.aww(); w.joyTarget = -.8; } });
    },
    update(st, w, dt) {
      const b = st.b, run = w.run; st.netPull = Math.max(0, st.netPull - dt * 1.6); st.rimShake = Math.max(0, st.rimShake - dt * 1.4);
      if (b.mode === 'dribble') { const d = dribble(w.T); if (!run || run.mode === 'neutral') { const T2 = run ? w.T * 1.0 : w.T, dd = dribble(T2); b.x = dd.x; b.y = dd.y; b.rot += dt * 3; } }
      else if (b.mode === 'hold' && run) { const bp = run.t < .3 ? { x: lerp(run.b0.x, KID.x + 28, eInOut(run.t / .3)), y: lerp(run.b0.y, KID.y - 88, eInOut(run.t / .3)) } : holdPos(run, st); b.x = bp.x; b.y = bp.y; }
      else if (b.mode === 'flight' || b.mode === 'free') {
        const n = Math.max(1, Math.ceil(dt * 160)), h = dt / n;
        for (let i = 0; i < n; i++) {
          b.vy += G * h; b.x += b.vx * h; b.y += b.vy * h; b.rot += b.vr * h;
          if (run && run.mode === 'good' && !st.netHit && b.y >= RIM.y && b.vy > 0 && Math.abs(b.x - RIM.x) < 30) { st.netHit = true; st.netPull = 1; b.vx = (RIM.x - b.x) * 2 + 15; b.vy *= .52; b.vr = 2; sfx.swish(); ringBurst(w, RIM.x, RIM.y + 20, '#fff', 14, 360); }
          if (st.netHit && !st.netDone) { if (b.y < RIM.y + 78) b.x += (RIM.x + 4 - b.x) * Math.min(1, 12 * h); else st.netDone = true; }
          if (run && run.mode === 'bad' && !st.rimHit) {
            const dx = b.x - (RIM.x - RIM.rx), dy = b.y - RIM.y, d = Math.hypot(dx, dy);
            if (d < R + 6 && b.vy > 0) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; b.vx -= 30; b.vr = -8; st.rimHit = true; st.rimShake = 1; w.shake = 7; sfx.clang(); ringBurst(w, RIM.x - RIM.rx, RIM.y, '#fff', 8, 300); sparkle(w, RIM.x - RIM.rx, RIM.y, 5, '#fff'); b.mode = 'free'; } }
          }
          if (b.x + R > 813 && b.y > 132 && b.y < 255 && b.vx > 0) { b.vx = -Math.abs(b.vx) * .45; b.x = 813 - R; }
          if (b.y > FLOORC && b.vy > 0) { b.y = FLOORC; if (Math.abs(b.vy) > 130) { sfx.thump(); puff(w, b.x, FLOORC + 20, 3, '#ffe9c4'); } b.vy = -b.vy * .56; b.vx *= .8; if (Math.abs(b.vy) < 70) b.vy = 0; b.vr = b.vx / R; }
          if (b.y >= FLOORC && b.vy === 0) { b.vx *= Math.exp(-1.8 * h); b.vr = b.vx / R; }
          if (b.x > 930) { b.x = 930; b.vx = -Math.abs(b.vx) * .5; } if (b.x < -20) { b.x = -20; b.vx = Math.abs(b.vx) * .5; }
        }
      }
    },
    draw(c, st, w, view) {
      const { x0, x1, y0, y1 } = view, run = w.run, b = st.b, sh = st.rimShake * Math.sin(w.T * 55) * 4;
      // devor / tribuna
      c.fillStyle = grad(c, 0, y0, 0, 300, [[0, '#4b56c8'], [1, '#7b87ee']]); c.fillRect(x0 - 5, y0 - 5, x1 - x0 + 10, 300 - y0 + 5);
      c.fillStyle = '#2f3aa0'; c.fillRect(x0 - 5, y0 - 5, x1 - x0 + 10, 44 - y0 + 5);
      for (let x = Math.floor(x0 / 160) * 160 + 80; x < x1 + 160; x += 160) { const cone = c.createLinearGradient(0, 40, 0, 270); cone.addColorStop(0, '#fff6c455'); cone.addColorStop(1, '#fff6c400'); c.fillStyle = cone; c.beginPath(); c.moveTo(x - 14, 40); c.lineTo(x + 14, 40); c.lineTo(x + 70, 270); c.lineTo(x - 70, 270); c.closePath(); c.fill(); c.fillStyle = '#fff6c4'; c.beginPath(); c.ellipse(x, 40, 16, 6, 0, 0, TAU); c.fill(); }
      [[150, '#ffca64', 'KREATIV'], [480, '#52c9ae', 'ZO‘R NATIJA!'], [810, '#ff8d83', 'OMAD!']].forEach(([bx, col, tx]) => { const sw = Math.sin(w.T * 1.3 + bx) * 3; c.fillStyle = col; c.beginPath(); c.moveTo(bx - 70, 54); c.lineTo(bx + 70, 54); c.lineTo(bx + 70 + sw, 118); c.lineTo(bx + sw, 134); c.lineTo(bx - 70 + sw, 118); c.closePath(); c.fill(); c.fillStyle = '#2f2a6e'; c.font = `900 17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tx, bx + sw * .6, 88); });
      [[140, '#3e49b8'], [196, '#4954c6'], [250, '#5662d2']].forEach(([y, col]) => { c.fillStyle = col; c.fillRect(x0 - 5, y, x1 - x0 + 10, 62); });
      drawCrowd(c, w, view, [{ y: 150, s: 8, seed: 1 }, { y: 205, s: 9.5, seed: 2 }, { y: 260, s: 11, seed: 3 }]);
      // reklama taxtasi
      c.fillStyle = '#ffca64'; c.fillRect(x0 - 5, 296, x1 - x0 + 10, 26); c.fillStyle = '#7257df'; c.font = `900 15px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let x = Math.floor(x0 / 240) * 240; x < x1 + 240; x += 240) { c.fillText('KREATIV PEDAGOGLAR', x + 120, 310); }
      c.fillStyle = '#00000022'; c.fillRect(x0 - 5, 322, x1 - x0 + 10, 5);
      // maydon
      c.fillStyle = grad(c, 0, 322, 0, y1, [[0, '#f6bd72'], [1, '#e19a50']]); c.fillRect(x0 - 5, 322, x1 - x0 + 10, y1 - 322 + 5);
      c.strokeStyle = '#c9803c55'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const y = 322 + Math.pow(i / 6, 1.6) * (y1 - 322) + 14; c.beginPath(); c.moveTo(x0 - 5, y); c.lineTo(x1 + 5, y); c.stroke(); }
      c.fillStyle = '#ee6d4a66'; c.beginPath(); c.moveTo(640, 338); c.lineTo(1100, 338); c.lineTo(1160, y1 + 5); c.lineTo(560, y1 + 5); c.closePath(); c.fill();
      c.strokeStyle = '#ffffffcc'; c.lineWidth = 4; c.beginPath(); c.moveTo(640, 338); c.lineTo(560, y1 + 5); c.moveTo(560 + 20, 452); c.lineTo(1160, 452); c.stroke(); c.beginPath(); c.ellipse(610, 452, 110, 34, 0, Math.PI, TAU); c.stroke();
      // halqa tayanchi
      c.fillStyle = '#9aa6c4'; c.fillRect(925, 190, 16, 245); c.fillStyle = '#7d89aa'; c.fillRect(925, 190, 6, 245);
      c.fillStyle = '#6c7898'; rr(c, 908, 424, 50, 18, 6); c.fill();
      c.strokeStyle = '#9aa6c4'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(925, 215); c.lineTo(858, 190); c.stroke();
      c.save(); c.translate(0, sh * .5);
      c.fillStyle = '#e9eef9'; rr(c, 812, 126, 46, 128, 7); c.fill(); c.strokeStyle = '#8a98b8'; c.lineWidth = 4; c.stroke();
      c.strokeStyle = '#f0503c'; c.lineWidth = 4; c.strokeRect(824, 196, 22, 34);
      c.restore();
      // orqa halqa
      c.save(); c.translate(0, sh);
      c.strokeStyle = '#c93a22'; c.lineWidth = 6; c.beginPath(); c.ellipse(RIM.x, RIM.y, RIM.rx, RIM.ry, 0, Math.PI, TAU); c.stroke();
      c.restore();
      // bola
      shadowEllipse(c, KID.x + 3, KID.y + 3, 34, 7, .22);
      const kp = kidPose(st, w); drawKid(c, { x: KID.x, y: KID.y, s: KID.s, t: w.T, mood: kp.mood, pose: kp.p });
      // to‘p soyasi
      const gh = clamp((FLOORC - b.y) / 220, 0, 1); shadowEllipse(c, b.x, FLOORC + 20, R * (1 - gh * .4), 5 * (1 - gh * .4), .22 * (1 - gh * .6));
      drawBall(c, 'basketbol', b.x, b.y, R, b.rot);
      // old halqa + to‘r
      c.save(); c.translate(0, sh);
      const pull = st.netPull, sway = Math.sin(w.T * 16) * pull * 8, len = 62 + pull * 14;
      c.strokeStyle = '#ffffffd9'; c.lineWidth = 2.4; c.lineCap = 'round';
      for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8 + Math.PI * 0, tx = RIM.x + Math.cos(a) * RIM.rx, ty = RIM.y + Math.sin(a) * RIM.ry, bx = RIM.x + Math.cos(a) * RIM.rx * (.55 + pull * .08) + sway, by = RIM.y + len + Math.sin(a) * 4; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + bx) / 2 + sway * .4, (ty + by) / 2, bx, by); c.stroke(); }
      for (let k = 1; k <= 3; k++) { c.beginPath(); for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16, f = k / 4, rx = lerp(RIM.rx, RIM.rx * (.55 + pull * .08), f), y = RIM.y + len * f + Math.sin(a) * lerp(RIM.ry, 4, f); const x = RIM.x + Math.cos(a) * rx + sway * f; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.globalAlpha = .6; c.stroke(); c.globalAlpha = 1; }
      c.strokeStyle = '#f0503c'; c.lineWidth = 6; c.beginPath(); c.ellipse(RIM.x, RIM.y, RIM.rx, RIM.ry, 0, 0, Math.PI); c.stroke();
      c.restore();
      if (run && run.mode === 'good' && w.joy > .5) { /* to‘p halqadan keyin ko‘rinadi */ }
    }
  };
})();

/* ================================================================ BOULING */
SCENES.bouling = (() => {
  const KID = { x: 150, y: 362, s: 1 }, CY = 352, HW = 83, PINX = 770, REL = .55, RV = 560, HITX = 750, G_EDGE = .84;
  const sc = x => 1 - .12 * x / W, laneY = (x, lat) => CY + lat;
  const handPath = t => {
    if (t < .3) { const u = eInOut(t / .3); return [lerp(30, -36, u), lerp(-80, -72, u)]; }
    const u = seg(t, .3, REL), a = [-36, -72], b = [-5, -10], d = [58, -22], k = 1 - u;
    return [k * k * a[0] + 2 * k * u * b[0] + u * u * d[0], k * k * a[1] + 2 * k * u * b[1] + u * u * d[1]];
  };
  function initPins() {
    const a = [], rows = [[0], [-1, 1], [-2, 0, 2], [-3, -1, 1, 3]], U = 17;
    rows.forEach((r, ri) => r.forEach(k => a.push({ x: PINX + ri * 30, lat: k * U, st: 0, ang: 0, av: 0, vx: 0, vl: 0, dir: 1, lift: 0, wob: -1, delay: 0 })));
    return a;
  }
  function drawPin(c, p) {
    const s = sc(p.x), by = laneY(p.x, p.lat), lyingK = clamp(Math.abs(p.ang) / (Math.PI / 2), 0, 1);
    shadowEllipse(c, p.x + (lyingK * 14 * Math.sign(p.ang || 1)), by + 1, 11 * s * (1 + lyingK * 1.2), 3.5 * s, .22);
    c.save(); c.translate(p.x, by - 6 * lyingK * s); c.rotate(p.ang + (p.wob >= 0 ? Math.sin(p.wob * 34) * .13 * Math.exp(-p.wob * 3.5) : 0)); c.scale(.56 * s, .72 * s); c.translate(0, 23);
    c.beginPath(); c.moveTo(-12, -47); c.bezierCurveTo(-13, -34, -25, -23, -24, -8); c.bezierCurveTo(-25, 12, -17, 22, 0, 23); c.bezierCurveTo(17, 22, 25, 12, 24, -8); c.bezierCurveTo(25, -23, 13, -34, 12, -47); c.bezierCurveTo(7, -55, -7, -55, -12, -47); c.closePath();
    c.fillStyle = grad(c, -22, 0, 22, 0, [[0, '#cbd6e8'], [.3, '#ffffff'], [.7, '#ffffff'], [1, '#bcc7da']]); c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#8f9bb6'; c.stroke();
    c.fillStyle = '#ee3d58'; rr(c, -13.5, -33, 27, 7, 3); c.fill(); rr(c, -16.5, -21, 33, 7, 3); c.fill();
    c.restore();
  }
  function pose(st, w) {
    const run = w.run, T = w.T, p = {}; let mood = 'neutral'; const hop = w.hop >= 0 ? Math.sin(Math.PI * seg(w.hop, 0, .4)) * 14 : 0;
    if (!run || run.mode === 'neutral') { const t = run ? run.t : 0; p.drop = 3 + Math.sin(T * 2) * 1.5; p.lean = .05; p.lift = hop + (run ? Math.abs(Math.sin(t * 7)) * 10 : 0); p.hR = [34, -78]; p.hL = [20, -80]; p.bendR = 1; p.bendL = 1; return { p, mood: run ? 'happy' : 'neutral' }; }
    const t = run.t, good = run.mode === 'good', tr = run.tRes;
    if (t < REL) {
      const h = handPath(t), u = seg(t, .3, REL); p.hR = [h[0], h[1]]; p.hL = t < .3 ? [lerp(18, -30, eInOut(t / .3)), lerp(-80, -62, t / .3)] : [lerp(-30, -34, u), lerp(-62, -92, u)];
      p.lean = t < .3 ? lerp(.05, .1, t / .3) : lerp(.1, .24, eIn(u)); p.drop = t < .3 ? lerp(3, 9, t / .3) : lerp(9, 22, eOut(u)); p.fR = [lerp(10, 30, seg(t, .22, .5)), 0]; p.bendR = 1; p.bendL = -1; mood = 'focus';
    } else if (t < tr) {
      const u = eOut(seg(t, REL, .95)); p.hR = [lerp(58, 44, u), lerp(-22, -132, u)]; p.hL = [lerp(-34, -26, u), lerp(-92, -80, u)]; p.lean = lerp(.24, 0, u); p.drop = lerp(22, 4, u); p.fR = [30, 0]; p.bendR = -1; p.bendL = 1; mood = t > 1.2 ? 'wow' : 'focus';
    } else if (good) {
      p.lift = Math.abs(Math.sin((t - tr) * 6.2)) * 28 * (1 - seg(t, tr + 1.2, tr + 1.5)); p.hR = [34, -206]; p.hL = [-26, -206]; p.bendR = -1; p.bendL = 1; p.fR = [14, 0]; mood = 'happy';
    } else {
      const k = eOut(seg(t, tr, tr + .35)); p.drop = 8 * k; p.lean = .1 * k; p.hR = [lerp(44, 14, k), lerp(-132, -150, k)]; p.hL = [lerp(-26, -8, k), lerp(-80, -150, k)]; p.bendR = -1; p.bendL = 1; p.fR = [14, 0]; mood = 'sad';
    }
    return { p, mood };
  }
  const later = (run, dt, fn) => { run.ev.push({ t: run.t + dt, fn }); run.ev.sort((a, b) => a.t - b.t); };
  return {
    init(st) { st.b = { x: KID.x + 34, lat: 0, h: 0, vx: 0, rot: 0, mode: 'hold', vis: 1 }; st.pins = initPins(); st.hit = false; st.gut = false; st.pass = false; },
    begin(st, w, mode) {
      const run = w.run, b = st.b; st.hit = false; st.gut = false; st.pass = false;
      if (mode === 'neutral') { run.dur = 1.9; run.tRes = .6; run.ev.push({ t: .6, fn: () => { w.badge = { t0: w.T, kind: 'neutral', hold: 1.0 }; sfx.neutral(); } }); return; }
      run.dur = mode === 'good' ? 3.5 : 3.3; run.tRes = mode === 'good' ? REL + (HITX - 212) / RV + .15 : REL + (835 - 212) / RV + .25;
      run.ev.push({ t: REL, fn: () => { b.mode = 'roll'; b.vx = RV; b.x = 212; b.lat = 0; sfx.roll(); sfx.thump(); puff(w, 214, CY + 4, 4, '#fff3d6'); } });
      run.ev.push({ t: run.tRes + (mode === 'good' ? 0 : .05), fn: () => { if (mode === 'good') { w.badge = { t0: w.T, kind: 'good', hold: 1.6 }; sfx.good(); sfx.cheer(); w.joyTarget = 1; confetti(w, 800, 300, 50, 1.1); } else { w.badge = { t0: w.T, kind: 'bad', hold: 1.6 }; sfx.bad(); sfx.aww(); w.joyTarget = -.8; } } });
    },
    update(st, w, dt) {
      const run = w.run, b = st.b, pins = st.pins;
      if (b.mode === 'hold') {
        if (run && run.mode !== 'neutral') { const h = handPath(Math.min(run.t, REL)); b.x = KID.x + h[0] + 5; b.h = -(h[1]) - 8; b.lat = 0; b.hold = true; }
        else { b.x = KID.x + 36; b.h = 80 + Math.sin(w.T * 2) * 1.5; b.hold = true; if (run) b.h += Math.abs(Math.sin(run.t * 7)) * 10; }
        b.rot += dt * .8;
      } else if (b.mode === 'roll') {
        b.hold = false; b.h = 0; b.x += b.vx * dt; b.rot += b.vx / (20 * sc(b.x)) * dt;
        if (run.mode === 'bad') {
          b.lat = (HW * G_EDGE) * 1.0 * eInOut(seg(b.x, 300, 520));
          if (!st.gut && b.x > 500) { st.gut = true; sfx.thump(); puff(w, b.x, CY + b.lat + 4, 4, '#cdbfff'); }
          if (!st.pass && b.x > PINX - 22) { st.pass = true; pins.forEach(p => { if (p.lat > 20) p.wob = 0; }); }
        } else if (!st.hit && b.x >= HITX) {
          st.hit = true; b.vx *= .72; sfx.crash(); w.shake = 9; w.flash = .45; w.flashCol = '#fff6c9'; ringBurst(w, PINX, CY - 20, '#fff', 12, 520); sparkle(w, PINX + 10, CY - 20, 14);
          pins.forEach((p, i) => { const row = Math.round((p.x - PINX) / 30); p.delay = row * .045 + Math.abs(p.lat) * .002; p.pend = true; p.dir = 1; p.vx = 95 + row * 40 + rand(0, 60); p.vl = p.lat * 2.6 + rand(-26, 26); p.av = rand(5.5, 8.5) * (Math.random() < .88 ? 1 : -1); });
          st.hitT = run.t;
        }
        if (b.x > 905) { b.mode = 'gone'; }
      }
      if (st.hit) pins.forEach(p => {
        if (p.pend && run.t >= st.hitT + p.delay) { p.pend = false; p.st = 1; }
        if (p.st === 1) { p.x += p.vx * dt; p.lat += p.vl * dt; p.vx *= Math.exp(-2.4 * dt); p.vl *= Math.exp(-2.4 * dt); const tgt = Math.PI / 2 * Math.sign(p.av || 1) * (1 + hash(p.lat + p.x) * .12); p.ang += p.av * dt; if (Math.abs(p.ang) >= Math.abs(tgt)) { p.ang = tgt; p.av = 0; p.st = 2; } }
        else if (p.st === 2) { p.x += p.vx * dt; p.lat += p.vl * dt; p.vx *= Math.exp(-3 * dt); p.vl *= Math.exp(-3 * dt); }
      });
      pins.forEach(p => { if (p.wob >= 0) { p.wob += dt; if (p.wob > 1.4) p.wob = -1; } });
    },
    draw(c, st, w, view) {
      const { x0, x1, y0, y1 } = view, run = w.run, b = st.b;
      // devor
      c.fillStyle = grad(c, 0, y0, 0, 262, [[0, '#231f5c'], [1, '#43378f']]); c.fillRect(x0 - 5, y0 - 5, x1 - x0 + 10, 262 - y0 + 5);
      // neon yozuv
      const fl = .85 + .15 * Math.sin(w.T * 7 + Math.sin(w.T * 2) * 3); c.save(); c.font = `900 54px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.shadowColor = '#ff4fd8'; c.shadowBlur = 24 * fl; c.fillStyle = `rgba(255,170,240,${.85 * fl})`; c.strokeStyle = '#ff4fd8'; c.lineWidth = 3; c.strokeText('BOULING', 40, 78); c.fillText('BOULING', 40, 78); c.restore();
      for (let x = Math.floor(x0 / 80) * 80 + 40; x < x1 + 80; x += 80) { const col = ['#ffca64', '#52c9ae', '#ff8d83', '#7bb0ff'][Math.floor(x / 80 + 400) % 4]; c.fillStyle = col; c.beginPath(); c.arc(x, 20, 5, 0, TAU); c.fill(); c.globalAlpha = .18; c.beginPath(); c.arc(x, 20, 13, 0, TAU); c.fill(); c.globalAlpha = 1; }
      // pin mashinasi
      c.fillStyle = '#18153f'; rr(c, 700, 120, 400, 150, 18); c.fill(); c.fillStyle = grad(c, 0, 120, 0, 270, [[0, '#2a2468'], [1, '#18153f']]); rr(c, 706, 126, 388, 140, 14); c.fill();
      c.strokeStyle = '#ffca64'; c.lineWidth = 4; c.strokeRect(722, 142, 360, 6); c.fillStyle = '#ffffff10'; for (let i = 0; i < 6; i++) c.fillRect(740 + i * 60, 160, 34, 90);
      // yo‘lak
      c.fillStyle = '#2a2362'; c.fillRect(x0 - 5, 262, x1 - x0 + 10, y1 - 262 + 5);
      c.fillStyle = grad(c, 0, 270, 0, 436, [[0, '#f9dfae'], [1, '#dca766']]); c.fillRect(x0 - 5, 270, x1 - x0 + 10, 166);
      c.strokeStyle = '#b8814a55'; c.lineWidth = 1.6; for (let i = -4; i <= 4; i++) { const y = CY + i * (HW * G_EDGE / 4.4); c.beginPath(); c.moveTo(x0 - 5, y); c.lineTo(x1 + 5, y); c.stroke(); }
      c.fillStyle = '#ffffff22'; c.beginPath(); c.moveTo(x0 - 5, 288); c.lineTo(x1 + 5, 288); c.lineTo(x1 + 5, 300); c.lineTo(x0 - 5, 300); c.fill();
      c.fillStyle = '#9a6c3e66'; for (let i = 0; i < 7; i++) { const ax = 395 + i * 0 + 0, ay = CY + (i - 3) * 22; c.beginPath(); c.moveTo(ax + 22, ay); c.lineTo(ax - 8, ay - 7); c.lineTo(ax - 8, ay + 7); c.closePath(); c.fill(); }
      // chetlar (gutter)
      [[270, 288], [418, 436]].forEach(([ya, yb], i) => { c.fillStyle = grad(c, 0, ya, 0, yb, i ? [[0, '#52468d'], [1, '#2a2362']] : [[0, '#2a2362'], [1, '#52468d']]); c.fillRect(x0 - 5, ya, x1 - x0 + 10, yb - ya); });
      c.fillStyle = '#ffffff66'; c.fillRect(x0 - 5, 288, x1 - x0 + 10, 2.5); c.fillRect(x0 - 5, 416, x1 - x0 + 10, 2.5);
      c.fillStyle = '#e83d5a'; c.fillRect(236, 288, 7, 128); c.fillStyle = '#fff'; c.fillRect(243, 288, 3, 128);
      // pinlar (orqadan oldinga)
      const sorted = [...st.pins].sort((a, b2) => a.lat - b2.lat), ballFront = b.lat > 40;
      const drawBallNow = () => { if (b.mode === 'gone' || b.vis === 0) return; const s2 = sc(b.x), r = 20 * s2, ground = laneY(b.x, b.lat) + (Math.abs(b.lat) > HW * G_EDGE * .95 ? 5 : 0), cyb = b.hold ? KID.y - b.h : ground - r * .82; if (!b.hold) shadowEllipse(c, b.x + 2, ground + 1, r * .85, 4.5 * s2, .3); drawBall(c, 'bouling', b.x, cyb, r, b.rot); };
      // kid
      const kp = pose(st, w); drawKid(c, { x: KID.x, y: KID.y, s: KID.s, t: w.T, mood: kp.mood, pose: kp.p });
      if (!ballFront) drawBallNow();
      sorted.forEach(p => drawPin(c, p));
      if (ballFront) drawBallNow();
      // chuqurlik (pit) pinlar yashirinadi
      c.fillStyle = '#120f33'; c.fillRect(898, 255, 200, 190); c.fillStyle = grad(c, 898, 0, 960, 0, [[0, '#00000066'], [1, '#00000000']]); c.fillRect(870, 262, 28, 175);
      c.fillStyle = '#2f2878'; c.fillRect(892, 250, 12, 196);
    }
  };
})();

/* ================================================================ FUTBOL */
SCENES.futbol = (() => {
  const GL = 300, GR = 660, GY = 272, GT = 152, CX = 480, KID = { x: 440, y: 478, s: .82 }, B0 = { x: 492, y: 446, r: 29 }, KS = .95, KICK = .5, FT = .72;
  const wpt = (px, py, a, lx, ly) => { const dx = lx * KS, dy = (ly + 48) * KS; return [px + dx * Math.cos(a) - dy * Math.sin(a), py + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const flightPos = (u, P1, lift, r1) => { const ue = 1 - Math.pow(1 - clamp(u, 0, 1), 1.6); return { x: lerp(B0.x, P1.x, ue), y: lerp(B0.y, P1.y, ue) - lift * Math.sin(Math.PI * ue), r: lerp(B0.r, r1, ue) }; };
  function plan(run) {
    const v = run.var, side = run.side, P = {};
    if (run.mode === 'good') { P.T = { x: CX + side * 128, y: run.high ? 188 : 240 }; P.r1 = 12; P.lift = run.high ? 48 : 20; P.dive = { dir: -side, pe: [CX - side * 78, 238], a: -side * 1.3 }; }
    else if (v === 'save') { const a = 1.3, T = { x: CX + side * 138, y: 212 }; P.T = T; P.r1 = 14; P.lift = 24; const o = wpt(0, 0, a * side, 0, -132); P.dive = { dir: side, pe: [T.x - o[0], T.y - o[1]], a: a * side }; }
    else if (v === 'post') { P.T = { x: side < 0 ? GL + 5 : GR - 5, y: 205 }; P.r1 = 13; P.lift = 26; P.dive = { dir: side, pe: [CX + side * 38, 246], a: 1.25 * side }; }
    else { P.T = { x: CX + side * 70, y: 96 }; P.r1 = 11; P.lift = 30; P.dive = { dir: 0, pe: [CX, 226 - 42], a: 0 }; }
    return P;
  }
  function keeper(run, T) {
    const base = { px: CX, py: 226, a: 0, mood: 'neutral', hL: [-34, -90], hR: [34, -90], look: 0, spread: 14 };
    if (!run || run.mode === 'neutral') { base.px += Math.sin(T * 1.8) * 12; base.py += Math.abs(Math.sin(T * 3.4)) * -3; base.hL = [-36 + Math.sin(T * 3) * 4, -86]; base.hR = [36 - Math.sin(T * 3) * 4, -86]; base.look = Math.sin(T * 1.8) * 1.5; return base; }
    const t = run.t, P = run.P, d = P.dive, ud = seg(t, .58, KICK + FT);
    const e = eOut(ud);
    if (d.dir === 0) { base.py = 226 - 42 * Math.sin(Math.PI * seg(t, .6, 1.3)); base.hL = [-26, -142]; base.hR = [26, -142]; base.look = 0; base.mood = t > 1.35 ? 'sad' : 'neutral'; return base; }
    base.px = lerp(CX, d.pe[0], e); base.py = lerp(226, d.pe[1], e) - 26 * Math.sin(Math.PI * ud); base.a = d.a * e;
    base.hL = [-12, -134]; base.hR = [12, -134]; base.spread = 22;
    if (t > KICK + FT) { const f = eIn(seg(t, 1.35, 1.7)); base.py += (258 - d.pe[1]) * f; base.a = d.a * (1 + .18 * f); }
    base.mood = run.mode === 'good' ? (t > KICK + FT ? 'sad' : 'neutral') : (run.var === 'save' ? (t > KICK + FT ? 'happy' : 'neutral') : (t > KICK + FT ? 'neutral' : 'neutral'));
    return base;
  }
  function ballAt(run, T, w) {
    if (!run) return { x: B0.x, y: B0.y, r: B0.r, rot: T * .3, layer: 'front', a: 1 };
    const t = run.t;
    if (run.mode === 'neutral') { const h = Math.abs(Math.sin(t * 7)) * 24; return { x: B0.x, y: B0.y - h, r: B0.r, rot: t * 4, layer: 'front', a: 1 }; }
    if (t < KICK) return { x: B0.x, y: B0.y, r: B0.r, rot: 0, layer: 'front', a: 1 };
    const u = (t - KICK) / FT, P = run.P, rot = (t - KICK) * 11 * run.side;
    if (u <= 1) return Object.assign(flightPos(u, P.T, P.lift, P.r1), { rot, layer: run.mode === 'good' && u > .93 ? 'back' : 'front', a: 1 });
    const t2 = t - (KICK + FT);
    if (run.mode === 'good') { const k = eOut(seg(t2, 0, .35)), g = eIn(seg(t2, .15, .6)); return { x: P.T.x + run.side * 8 * k, y: P.T.y + 8 * k + (258 - P.T.y - 8) * g - Math.abs(Math.sin(t2 * 9)) * 8 * (1 - seg(t2, .4, 1)) * (g > .9 ? 1 : 0), r: P.r1 - 2 * k, rot: rot + t2 * 3, layer: 'back', a: 1 }; }
    if (run.var === 'save') { const kp = keeper(run, T), h = wpt(kp.px, kp.py, kp.a, 0, -134); return { x: h[0], y: h[1], r: 15, rot: rot, layer: 'front', a: 1 }; }
    if (run.var === 'post') { const u2 = seg(t2, 0, .85), sd = P.T.x < CX ? -1 : 1; return { x: P.T.x + sd * 190 * eOut(u2), y: P.T.y + 150 * u2 * u2 - 70 * Math.sin(Math.PI * Math.min(1, u2 * 1.1)) * (1 - u2), r: lerp(P.r1, 27, u2), rot: rot - sd * t2 * 14, layer: 'front', a: 1 }; }
    const k = t2; return { x: P.T.x + run.side * 60 * k, y: P.T.y - 150 * k, r: Math.max(3, P.r1 - 14 * k), rot: rot + t2 * 6, layer: 'front', a: clamp(1 - k * 1.8, 0, 1) };
  }
  function kidPose(run, T, w) {
    const p = { fL: [-11, 0], fR: [11, 0], hL: [-30, -50], hR: [30, -50], drop: 2 + Math.sin(T * 2) * 1.2 }, hop = w.hop >= 0 ? Math.sin(Math.PI * seg(w.hop, 0, .4)) * 14 : 0;
    if (!run) { p.lift = hop; return p; }
    if (run.mode === 'neutral') { p.lift = Math.abs(Math.sin(run.t * 7)) * 12; p.hL = [-34, -80]; p.hR = [34, -80]; return p; }
    const t = run.t, tr = run.tRes;
    if (t < KICK) { const u = seg(t, 0, .3), v = seg(t, .3, KICK); p.fR = [lerp(11, 24, eOut(u)) + (t >= .3 ? lerp(0, 33, eIn(v)) : 0), t < .3 ? -36 * eOut(u) : lerp(-36, -31, v)]; p.drop = 7 * eOut(u); p.lean = -.06 * u; p.hL = [-42, -70]; p.hR = [38, -34]; }
    else if (t < tr) { const u = eOut(seg(t, KICK, KICK + .35)); p.fR = [lerp(57, 38, u), lerp(-31, -66, u)]; p.lift = 8 * Math.sin(Math.PI * seg(t, KICK, KICK + .6)); p.hL = [-40, -84]; p.hR = [38, -70]; p.drop = 4; if (t > KICK + .6) { p.fR = [lerp(38, 11, seg(t, KICK + .6, KICK + .9)), lerp(-66, 0, seg(t, KICK + .6, KICK + .9))]; p.hL = [-34, -110]; p.hR = [34, -110]; } }
    else if (run.mode === 'good') { p.lift = Math.abs(Math.sin((t - tr) * 6.2)) * 30 * (1 - seg(t, tr + 1.3, tr + 1.6)); p.hL = [-30, -214]; p.hR = [30, -214]; p.fL = [-12, 14]; p.fR = [12, 14]; }
    else { const k = eOut(seg(t, tr, tr + .35)); p.hL = [lerp(-34, -17, k), lerp(-110, -152, k)]; p.hR = [lerp(34, 17, k), lerp(-110, -152, k)]; p.drop = 5 + 8 * k; p.headDy = 6 * k; }
    return p;
  }
  const later = (run, dt, fn) => { run.ev.push({ t: run.t + dt, fn }); run.ev.sort((a, b) => a.t - b.t); };
  return {
    init(st) { st.postShake = 0; st.netA = 0; st.netT = 0; st.hx = CX; st.hy = 200; },
    begin(st, w, mode, fv) {
      const run = w.run; st.postShake = 0; st.netA = 0;
      if (mode === 'neutral') { run.dur = 1.9; run.tRes = .6; run.ev.push({ t: .6, fn: () => { w.badge = { t0: w.T, kind: 'neutral', hold: 1.0 }; sfx.neutral(); } }); return; }
      run.side = Math.random() < .5 ? -1 : 1; run.var = mode === 'good' ? 'goal' : (fv || pick(['save', 'post', 'over'])); run.high = Math.random() < .5; run.P = plan(run);
      const hit = KICK + FT; run.dur = 3.3; run.tRes = hit + (run.var === 'over' ? .12 : .06);
      run.ev.push({ t: KICK, fn: () => { sfx.kick(); puff(w, B0.x - 6, B0.y + 20, 5, '#e8f7e8'); } });
      if (mode === 'good') {
        run.ev.push({ t: hit, fn: () => { st.netA = 1; st.hx = run.P.T.x; st.hy = run.P.T.y; sfx.swish(); w.shake = 6; w.flash = .5; w.flashCol = '#fff6c0'; ringBurst(w, run.P.T.x, run.P.T.y, '#fff', 10, 380); sparkle(w, run.P.T.x, run.P.T.y, 12); } });
        run.ev.push({ t: hit + .08, fn: () => { w.badge = { t0: w.T, kind: 'good', hold: 1.6 }; sfx.good(); sfx.cheer(); w.joyTarget = 1; confetti(w, 480, 160, 54, 1.15); } });
      } else {
        run.ev.push({ t: hit, fn: () => { if (run.var === 'save') { sfx.catchBall(); puff(w, run.P.T.x, run.P.T.y, 6, '#c5ffd8'); ringBurst(w, run.P.T.x, run.P.T.y, '#9cffc4', 10, 260); } else if (run.var === 'post') { sfx.post(); st.postShake = 1; w.shake = 6; ringBurst(w, run.P.T.x, run.P.T.y, '#fff', 8, 300); sparkle(w, run.P.T.x, run.P.T.y, 6, '#fff'); } } });
        run.ev.push({ t: run.tRes + .02, fn: () => { w.badge = { t0: w.T, kind: 'bad', hold: 1.6 }; sfx.bad(); sfx.aww(); w.joyTarget = -.8; } });
      }
    },
    update(st, w, dt) { st.postShake = Math.max(0, st.postShake - dt * 1.5); st.netA = Math.max(0, st.netA - dt * .55); },
    draw(c, st, w, view) {
      const { x0, x1, y0, y1 } = view, run = w.run, T = w.T;
      // osmon
      c.fillStyle = grad(c, 0, y0, 0, 120, [[0, '#7fd0ff'], [1, '#cdeeff']]); c.fillRect(x0 - 5, y0 - 5, x1 - x0 + 10, 130 - y0 + 5);
      c.fillStyle = '#ffffffcc'; [[120, 50, 1], [560, 34, .8], [850, 62, 1.1]].forEach(([cx, cy, k]) => { const dx = ((cx + T * 6 * k) % (W + 400)) - 200; c.beginPath(); c.ellipse(dx, cy, 56 * k, 15 * k, 0, 0, TAU); c.ellipse(dx + 28 * k, cy - 9 * k, 34 * k, 16 * k, 0, 0, TAU); c.ellipse(dx - 30 * k, cy - 4 * k, 30 * k, 13 * k, 0, 0, TAU); c.fill(); });
      // tribuna
      [[110, '#5b66d6'], [160, '#4f5ac9'], [210, '#4450bc']].forEach(([y, col]) => { c.fillStyle = col; c.fillRect(x0 - 5, y, x1 - x0 + 10, 52); });
      c.fillStyle = '#3b45ab'; c.fillRect(x0 - 5, 104, x1 - x0 + 10, 6);
      drawCrowd(c, w, view, [{ y: 134, s: 7.5, seed: 11 }, { y: 184, s: 8.6, seed: 12 }, { y: 232, s: 9.5, seed: 13 }]);
      // reklama taxtalari
      c.fillStyle = '#6f4fe0'; c.fillRect(x0 - 5, 244, x1 - x0 + 10, 22); c.fillStyle = '#ffffff'; c.font = `900 13px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let x = Math.floor(x0 / 200) * 200; x < x1 + 200; x += 200) { c.fillText('KREATIV PEDAGOGLAR', x + 100, 256); c.fillStyle = '#ffca64'; c.fillRect(x + 198, 246, 4, 18); c.fillStyle = '#fff'; }
      // maydon
      c.fillStyle = '#44b963'; c.fillRect(x0 - 5, 266, x1 - x0 + 10, y1 - 266 + 5);
      for (let i = -16; i < 16; i += 2) { c.fillStyle = '#3aa955'; c.beginPath(); c.moveTo(CX + i * 62, 266); c.lineTo(CX + (i + 1) * 62, 266); c.lineTo(CX + (i + 1) * 210, y1 + 5); c.lineTo(CX + i * 210, y1 + 5); c.closePath(); c.fill(); }
      c.fillStyle = grad(c, 0, 266, 0, 330, [[0, '#00000026'], [1, '#00000000']]); c.fillRect(x0 - 5, 266, x1 - x0 + 10, 64);
      c.strokeStyle = '#ffffffee'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x0 - 5, GY); c.lineTo(x1 + 5, GY);
      c.moveTo(250, GY); c.lineTo(85, 478); c.moveTo(710, GY); c.lineTo(875, 478); c.moveTo(385, GY); c.lineTo(352, 330); c.lineTo(608, 330); c.lineTo(575, GY); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(B0.x - 12, B0.y + 22, 8, 3.5, 0, 0, TAU); c.fill();
      // darvoza orqa qismi
      const pshake = Math.sin(T * 60) * st.postShake * 3, pl = run && run.P && run.var === 'post' ? (run.P.T.x < CX ? -1 : 1) : 0;
      c.strokeStyle = '#ffffff66'; c.lineWidth = 3; c.beginPath(); c.moveTo(GL, GT); c.lineTo(GL + 26, GT + 16); c.lineTo(GR - 26, GT + 16); c.lineTo(GR, GT); c.moveTo(GL + 26, GT + 16); c.lineTo(GL + 26, GY - 8); c.moveTo(GR - 26, GT + 16); c.lineTo(GR - 26, GY - 8); c.moveTo(GL, GY); c.lineTo(GL + 26, GY - 8); c.lineTo(GR - 26, GY - 8); c.lineTo(GR, GY); c.stroke();
      c.fillStyle = '#0b1f3a38'; c.beginPath(); c.moveTo(GL, GT); c.lineTo(GR, GT); c.lineTo(GR, GY); c.lineTo(GL, GY); c.closePath(); c.fill();
      const bl = (run && run.mode === 'good') ? null : null; const ball = ballAt(run, T, w);
      if (ball.layer === 'back') { shadowEllipse(c, ball.x, GY - 6, ball.r, 3, .2); drawBall(c, 'futbol', ball.x, ball.y, ball.r, ball.rot, ball.a); }
      // to‘r panjarasi (zarba bilan buziladi)
      c.strokeStyle = '#ffffffb8'; c.lineWidth = 1.6; const NX = 18, NY = 7, hx = st.hx, hy = st.hy, A = st.netA * (1 + .25 * Math.sin(T * 22)), gx = (i, j) => { const x = lerp(GL + 4, GR - 4, i / NX), y = lerp(GT + 14, GY - 6, j / NY), dx = x - hx, dy = y - hy, d = Math.hypot(dx, dy) + 1, f = Math.exp(-Math.pow(d / 70, 2)) * A * 16; return [x + dx / d * f, y + dy / d * f + Math.sin(T * 2 + i) * .6 + A * 3 * Math.exp(-Math.pow(d / 120, 2))]; };
      for (let i = 0; i <= NX; i++) { c.beginPath(); for (let j = 0; j <= NY; j++) { const p = gx(i, j); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.stroke(); }
      for (let j = 0; j <= NY; j++) { c.beginPath(); for (let i = 0; i <= NX; i++) { const p = gx(i, j); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.stroke(); }
      // darvozabon
      const kp = keeper(run, T); if (run) run.kp = kp; const kb = ballAt(run, T, w); kp.look = clamp((kb.x - kp.px) / 40, -3, 3) * (run ? 1 : .5);
      shadowEllipse(c, kp.px, GY + 2, 34, 6, .22);
      drawKeeper(c, { x: kp.px, y: kp.py + 48 * KS, s: KS, angle: kp.a, mood: kp.mood, hL: kp.hL, hR: kp.hR, look: kp.look, legSpread: kp.spread });
      // darvoza old ramka
      c.save(); c.lineCap = 'round'; c.shadowColor = '#0005'; c.shadowBlur = 6; c.shadowOffsetY = 3; c.strokeStyle = '#fff'; c.lineWidth = 11;
      c.beginPath(); c.moveTo(GL + (pl < 0 ? pshake : 0), GY); c.lineTo(GL + (pl < 0 ? pshake : 0), GT); c.lineTo(GR + (pl > 0 ? pshake : 0), GT); c.lineTo(GR + (pl > 0 ? pshake : 0), GY); c.stroke(); c.restore();
      c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(GL, GY); c.lineTo(GR, GY); c.stroke();
      // bola va to‘p
      shadowEllipse(c, KID.x + 3, KID.y + 3, 34, 7, .2);
      drawKidBack(c, { x: KID.x, y: KID.y, s: KID.s, pose: kidPose(run, T, w) });
      if (ball.layer !== 'back') { if (ball.y > 330 || ball.r > 20) shadowEllipse(c, ball.x + 2, Math.min(ball.y + ball.r * .95, 478), ball.r * .8, ball.r * .22, .22); drawBall(c, 'futbol', ball.x, ball.y, ball.r, ball.rot, ball.a); }
    }
  };
})();

/* ================================================================ RUNTIME */
function mountCanvas(host, type) {
  host.innerHTML = '';
  const canvas = document.createElement('canvas'); canvas.className = 'sport-canvas'; canvas.setAttribute('role', 'img');
  const labels = { bouling: 'Bouling yo‘lagi: bola shar bilan kegllarni uradi', basketbol: 'Basketbol: bola to‘pni halqaga tashlaydi', futbol: 'Futbol: bola darvozaga penalti uradi' };
  canvas.setAttribute('aria-label', labels[type] || 'Sport sahnasi'); host.append(canvas);
  const c = canvas.getContext('2d'), scene = SCENES[type], reducedMq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let frozen = false, st, w, raf = 0, disposed = false, last = 0, ro, resolveRun = null, scale = 1, dpr = 1, ox = 0, oy = 0, view = { x0: 0, x1: W, y0: 0, y1: H };
  function reset() { st = {}; w = makeWorld(); scene.init(st, w); }
  reset();
  function resize() {
    const r = host.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
    scale = Math.min(r.width / W, r.height / H) || 1; ox = (r.width / scale - W) / 2; oy = (r.height / scale - H) / 2;
    view = { x0: -ox, x1: W + ox, y0: -oy, y1: H + oy }; draw();
  }
  function tick(dt) {
    w.T += dt; if (w.hop >= 0) { w.hop += dt; if (w.hop > .4) w.hop = -1; }
    if (w.run) { w.run.t += dt; while (w.run.ev.length && w.run.ev[0].t <= w.run.t) w.run.ev.shift().fn(); }
    scene.update(st, w, dt); updateParts(w, dt);
    w.shake = Math.max(0, w.shake - dt * 16); w.flash = Math.max(0, w.flash - dt * 2.2); w.joy += (w.joyTarget - w.joy) * Math.min(1, dt * 5);
    if (w.run && !w.run.over && w.run.t >= w.run.dur) { w.run.over = true; if (resolveRun) { const r = resolveRun; resolveRun = null; r(); } }
  }
  function draw() {
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * scale * ox, dpr * scale * oy);
    c.clearRect(view.x0 - 2, view.y0 - 2, view.x1 - view.x0 + 4, view.y1 - view.y0 + 4);
    c.save(); if (w.shake > .2) c.translate(rand(-w.shake, w.shake), rand(-w.shake, w.shake) * .7);
    scene.draw(c, st, w, view); drawParts(c, w); c.restore();
    if (w.flash > .01) { c.save(); c.globalAlpha = clamp(w.flash, 0, .6); c.fillStyle = w.flashCol; c.fillRect(view.x0 - 5, view.y0 - 5, view.x1 - view.x0 + 10, view.y1 - view.y0 + 10); c.restore(); }
    drawBadge(c, w, view);
  }
  function frame(now) {
    if (disposed) return; if (frozen) { raf = requestAnimationFrame(frame); return; } const dt = clamp((now - (last || now)) / 1000, 0, .05); last = now;
    if (!reducedMq.matches || w.run) { tick(dt); draw(); } raf = requestAnimationFrame(frame);
  }
  function begin(mode, forceVar) {
    w.run = { mode, t: 0, ev: [], dur: 3, tRes: 1, over: false }; scene.begin(st, w, mode, forceVar); w.run.ev.sort((a, b) => a.t - b.t);
  }
  function seek(mode, t, v) { frozen = true; reset(); w.T = 3.3; begin(mode, v); const n = Math.round(t * 60); for (let i = 0; i < n; i++) tick(1 / 60); draw(); }
  function playResult(correct) {
    const mode = correct === null ? 'neutral' : correct ? 'good' : 'bad';
    return new Promise(res => {
      if (disposed) { res(); return; }
      reset(); begin(mode); const fin = () => res();
      if (reducedMq.matches) { for (let i = 0; i < Math.round(w.run.dur * .9 * 30); i++) tick(1 / 30); draw(); setTimeout(fin, 1500); return; }
      resolveRun = fin;
    });
  }
  resize(); if ('ResizeObserver' in window) { ro = new ResizeObserver(resize); ro.observe(host); } else window.addEventListener('resize', resize);
  raf = requestAnimationFrame(frame);
  return {
    playResult, seek, _dbg: () => ({ st, w }), ready() { if (!w.run && w.hop < 0) w.hop = 0; },
    dispose() { disposed = true; if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect(); else window.removeEventListener('resize', resize); if (resolveRun) { const r = resolveRun; resolveRun = null; r(); } host.innerHTML = ''; host.classList.remove('is-2d'); delete host.dataset.sport; }
  };
}
export function mount2DScene(host, type) { host.dataset.sport = type; host.classList.add('is-2d'); return mountCanvas(host, type); }
