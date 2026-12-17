// Levuche bio-link ad, v3: one HyperFrames composition driven by a GSAP timeline.
// Reuses v1's voice, music, word timings and beat times (no new paid calls).
// usage: node make.mjs <v1 manifest> <words.json> <gsap.min.js> <sora dir> <out manifest> [--feed]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [src, wordsFile, gsapFile, soraDir, out] = process.argv.slice(2);
const feed = process.argv.includes('--feed');
const CAPS = (process.argv.find(a => a.startsWith('--caps=')) || '--caps=big').split('=')[1]; // big | small | off
const m = JSON.parse(readFileSync(src, 'utf8'));
const FPS = m.output.fps, W = m.output.width, H = m.output.height;
const words = JSON.parse(readFileSync(wordsFile, 'utf8')).map(w => ({ t: w.text ?? w.word, s: w.start, e: w.end }));
const gsap = readFileSync(gsapFile, 'utf8');
if (/<\/script/i.test(gsap)) throw new Error('gsap contains </script');
const font = w => readFileSync(join(soraDir, `sora-latin-${w}-normal.woff2`)).toString('base64');

// beat start times from v1 scenes
const beats = {}; let acc = 0;
for (const s of m.scenes) { beats[s.id] = { t: acc, d: s.durationFrames / FPS }; acc += s.durationFrames / FPS; }
const TOTAL = acc;
const clean = s => s.replace(/[.,?!]+$/, '');
const wordAt = (word, after = 0) => { const w = words.find(x => x.s >= after - 0.05 && clean(x.t).toLowerCase() === word); if (!w) throw new Error('no word ' + word); return w.s; };

const C = { bg: '#0D0E26', amber: '#FFB627', text: '#FFFFFF', muted: '#B9BBDD', panel: '#161838', line: '#2A2D5C', red: '#FF6B6B' };

// layout in px (tall safe band: 288..1248 down)
const L = feed
  ? { px: 80, head: 70, hs: 84, main: 360, mainH: 620, cap: 1040, foot: 1250 }
  : { px: 96, head: 296, hs: 92, main: 580, mainH: 480, cap: 1096, foot: 1200 };
// smaller captions sit in a slim strip just above the footer; no captions give the visuals that room
if (CAPS === 'small') Object.assign(L, feed ? { mainH: 660, cap: 1110 } : { mainH: 530, cap: 1132 });
if (CAPS === 'off') Object.assign(L, feed ? { mainH: 720 } : { mainH: 570 });

// ---------- timeline ops collected in node, emitted as literal JS ----------
const ops = [];
const r = n => +n.toFixed(3);
const set = (sel, v, t) => ops.push(`tl.set(${JSON.stringify(sel)},${JSON.stringify(v)},${r(t)});`);
const ft = (sel, from, to, t) => ops.push(`tl.fromTo(${JSON.stringify(sel)},${JSON.stringify(from)},${JSON.stringify({ ...to, immediateRender: false })},${r(t)});`);

// enter/exit helpers (arrive slow, leave fast; exits ~45% shorter)
const hide0 = (sel, t) => { if (t > 0.05) set(sel, { opacity: 0 }, 0); };
const blurIn = (sel, t, d = 0.5, y = 0) => hide0(sel, t) || ft(sel, { opacity: 0, filter: 'blur(10px)', y }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: d, ease: 'expo.out' }, t);
const blurOut = (sel, t, d = 0.18) => ft(sel, { opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(8px)', duration: d, ease: 'power2.in' }, t);
const rise = (sel, t, d = 0.55, y = 60) => hide0(sel, t) || ft(sel, { opacity: 0, y }, { opacity: 1, y: 0, duration: d, ease: 'power4.out' }, t);
const popIn = (sel, t, d = 0.45) => hide0(sel, t) || ft(sel, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: d, ease: 'back.out(1.6)' }, t);

// ---------- persistent chrome ----------
let html = '';
html += `<div id="ground"></div><div id="grid"></div><div id="vig"></div>`;
html += `<div id="side">LEVUCHE · LINK IN BIO</div>`;
html += `<div id="foot"><span><b>●</b> levuche.com</span><span id="count">${['01', '02', '03', '04', '05', '06'].map((n, i) => `<i id="n${i}">${n}</i>`).join('')}<em> / 06</em></span></div><div id="bar"><i id="barfill"></i></div>`;
ops.push(`tl.fromTo("#grid",{x:0,y:0},{x:-120,y:-240,duration:${r(TOTAL)},ease:"none",immediateRender:true},0);`);
ops.push(`tl.fromTo("#barfill",{scaleX:0},{scaleX:1,duration:${r(TOTAL)},ease:"none",immediateRender:true},0);`);
const ids = Object.keys(beats);
ids.forEach((id, i) => { if (i > 0) { set(`#n${i}`, { opacity: 0 }, 0); set(`#n${i}`, { opacity: 1 }, beats[id].t); } if (i < ids.length - 1) set(`#n${i}`, { opacity: 0 }, beats[ids[i + 1]].t); });

// headline per beat: two lines, second in amber; per-word blur-in 0.067 s apart
function head(id, kicker, l1, l2, t, opt = {}) {
  const wordsOf = (s, cls, k) => s.split(' ').map((w, j) => `<span class="w" id="${id}-${k}${j}">${w}</span>`).join(' ');
  html += `<div class="head" id="${id}-head"><div class="kicker" id="${id}-kick">${kicker}</div><h1${opt.hs ? ` style="font-size:${opt.hs}px"` : ''}><span class="l">${wordsOf(l1, '', 'a')}</span><span class="l a">${wordsOf(l2, '', 'b')}</span></h1></div>`;
  const n1 = l1.split(' ').length, n2 = l2.split(' ').length;
  if (!opt.frame0) { set(`#${id}-head`, { opacity: 0 }, 0); set(`#${id}-head`, { opacity: 1 }, t); }
  if (opt.frame0) { // frame 0 is the thumbnail: first line already there
    for (let j = 0; j < n1; j++) set(`#${id}-a${j}`, { opacity: 1 }, 0);
  } else {
    blurIn(`#${id}-kick`, t, 0.4);
    for (let j = 0; j < n1; j++) blurIn(`#${id}-a${j}`, t + 0.05 + j * 0.067, 0.35);
  }
  if (!opt.frame0) for (let j = 0; j < n2; j++) blurIn(`#${id}-b${j}`, t + 0.12 + n1 * 0.067 + j * 0.067, 0.35);
  if (opt.frame0) set(`#${id}-kick`, { opacity: 1 }, 0);
}
const leaveHead = (id, t) => blurOut(`#${id}-head`, t - 0.18);

// ---------- beat 1: hook ----------
{
  const { t, d } = beats.hook;
  head('b1', 'Link in bio', 'Still paying', 'every month?', t, { frame0: true });
  const months = ['January', 'February', 'March', 'April'];
  html += `<div class="main" id="b1"><div class="card" id="b1card" style="padding:36px">
    <div class="row0"><span>Your bio link plan</span><span class="tag">RENEWS MONTHLY</span></div>
    ${months.map((mo, i) => `<div class="mrow" id="b1m${i}"><span>${mo}</span><span class="red">Charged again</span></div>`).join('')}</div></div>`;
  set('#b1card', { opacity: 1, y: 0 }, 0);
  // frame 0 is the thumbnail: the first renewal is already there, the rest stack up with the voice
  months.forEach((_, i) => { if (i > 0) rise(`#b1m${i}`, 0.2 + i * 0.42, 0.45, 30); });
  // leave: blur swap, the ground never cuts
  ft('#b1card', { opacity: 1, scale: 1, filter: 'blur(0px)' }, { opacity: 0, scale: 0.9, filter: 'blur(14px)', duration: 0.22, ease: 'power3.in' }, t + d - 0.22);
  leaveHead('b1', t + d);
}

// ---------- beat 2: one page ----------
{
  const { t, d } = beats['one-page'];
  head('b2', 'Meet Levuche', 'One page for', 'everything.', t);
  const items = [['link', 'Latest video'], ['link', 'My podcast'], ['buy', 'Prompt pack'], ['buy', 'Creator guide']];
  html += `<div class="main" id="b2"><div class="card phone" id="b2card">
    <div class="prof" id="b2prof"><div class="av"></div><div><div class="nm">@yourname</div><div class="url">yourname.levuche.page</div></div></div>
    ${items.map(([k, tx], i) => `<div class="item ${k}" id="b2i${i}"><span>${tx}</span>${k === 'buy' ? '<span class="chip">Buy</span>' : '<span class="arr">↗</span>'}</div>`).join('')}</div></div>`;
  set('#b2card', { opacity: 0 }, 0);
  ft('#b2card', { opacity: 0, scale: 1.12, filter: 'blur(12px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.5, ease: 'expo.out' }, t);
  popIn('#b2prof', t + 0.2);
  const tShare = wordAt('share', t), tSell = wordAt('sell', t);
  [0, 1].forEach(i => rise(`#b2i${i}`, tShare - 0.35 + i * 0.07, 0.5, 40));
  [2, 3].forEach(i => rise(`#b2i${i}`, tSell - 0.25 + (i - 2) * 0.07, 0.5, 40));
  // leave: vertical whip up
  ft('#b2card', { y: 0, opacity: 1, filter: 'blur(0px)' }, { y: -700, opacity: 0, filter: 'blur(16px)', duration: 0.25, ease: 'power3.in' }, t + d - 0.25);
  leaveHead('b2', t + d);
}

// ---------- beat 3: steps ----------
{
  const { t, d } = beats.steps;
  head('b3', 'How it works', 'Live in', 'three steps.', t);
  const t1 = wordAt('claim', t), t2 = wordAt('drag', t), t3 = wordAt('publish', t);
  const typed = 'yourname';
  html += `<div class="main" id="b3"><div style="width:100%">
    <div class="step" id="b3s0"><span class="num"><i>1</i><b id="b3c0">✓</b></span><span><span class="st">Claim your name</span><span class="ss"><span class="am">${[...typed].map((c, i) => `<span id="b3t${i}">${c}</span>`).join('')}</span>.levuche.page</span></span></div>
    <div class="step" id="b3s1"><span class="num"><i>2</i><b id="b3c1">✓</b></span><span><span class="st">Drag in sections</span><span class="ss">Your colours, fonts and logo <span class="sw" id="b3w0" style="background:${C.amber}"></span><span class="sw" id="b3w1" style="background:#ff7a3d"></span><span class="sw" id="b3w2" style="background:#fff"></span></span></span></div>
    <div class="step" id="b3s2"><span class="num"><i>3</i><b id="b3c2">✓</b></span><span><span class="st">Publish</span><span class="ss">Add it to your bio</span></span></div></div></div>`;
  [t1, t2, t3].forEach((ts, i) => {
    set(`#b3s${i}`, { opacity: 0 }, 0);
    ft(`#b3s${i}`, { opacity: 0, x: -80, filter: 'blur(6px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power4.out' }, i === 0 ? t + 0.1 : ts - 0.3);
    set(`#b3c${i}`, { opacity: 0 }, 0);
    popIn(`#b3c${i}`, ts + 0.45, 0.35);
    ft(`#b3s${i}`, { borderColor: C.line }, { borderColor: C.amber, duration: 0.2, ease: 'power2.out' }, ts + 0.45);
  });
  [...typed].forEach((_, i) => { set(`#b3t${i}`, { opacity: 0 }, 0); set(`#b3t${i}`, { opacity: 1 }, t1 + 0.15 + i * 0.06); });
  [0, 1, 2].forEach(i => { set(`#b3w${i}`, { opacity: 0 }, 0); popIn(`#b3w${i}`, t2 + 0.5 + i * 0.07, 0.35); });
  ft('#b3', { opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(10px)', duration: 0.18, ease: 'power2.in' }, t + d - 0.18);
  leaveHead('b3', t + d);
}

// ---------- beat 4: sell ----------
{
  const { t, d } = beats.sell;
  head('b4', 'Sell from your page', 'Sell prompts,', 'guides, templates.', t, { hs: feed ? 70 : 84 });
  const tb = wordAt('buyers', t), tp = wordAt('pay', t);
  html += `<div class="main" id="b4"><div style="position:relative;width:100%;height:100%">
    <div class="card" id="b4card" style="position:absolute;width:auto;left:0;right:150px;top:10px;padding:36px">
      <div class="cover"${feed ? '' : ' style="height:120px"'}>PROMPT PACK</div>
      <div class="buyrow"><span>50 writing prompts</span><span class="buy" id="b4buy">Buy</span></div></div>
    <div id="b4cur" class="cursor"><svg viewBox="0 0 24 24"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#fff" stroke="#0D0E26" stroke-width="1.5" stroke-linejoin="round"/></svg></div>
    <div id="b4iris"></div>
    <div class="card" id="b4toast" style="position:absolute;width:auto;left:120px;right:0;top:${feed ? 380 : 330}px;padding:30px;display:flex;gap:26px;align-items:center;border-color:${C.amber}">
      <span class="ok" id="b4ok">✓</span><div style="flex:1"><div class="tt">Paid. Download ready</div><div class="pb"><i id="b4pb"></i></div></div></div></div></div>`;
  ft('#b4card', { opacity: 0, y: 120, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'expo.out' }, t);
  set('#b4card', { opacity: 0 }, 0);
  // cursor glides in, clicks on "buyers"
  set('#b4cur', { opacity: 0 }, 0);
  ft('#b4cur', { opacity: 0, x: 260, y: 260 }, { opacity: 1, x: 0, y: 0, duration: 0.7, ease: 'power3.out' }, tb - 0.9);
  ft('#b4cur', { scale: 1 }, { scale: 0.8, duration: 0.08, ease: 'power2.in', yoyo: true, repeat: 1 }, tb - 0.15);
  ft('#b4buy', { scale: 1 }, { scale: 0.92, duration: 0.08, ease: 'power2.in', yoyo: true, repeat: 1 }, tb - 0.15);
  // iris from the click point
  set('#b4iris', { opacity: 0 }, 0);
  ft('#b4iris', { opacity: 0.35, scale: 0 }, { opacity: 0, scale: 6, duration: 0.45, ease: 'expo.out' }, tb);
  set('#b4toast', { opacity: 0 }, 0);
  ft('#b4toast', { opacity: 0, y: 80, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'expo.out' }, tb + 0.15);
  set('#b4ok', { opacity: 0 }, 0); popIn('#b4ok', tb + 0.35, 0.35);
  ft('#b4pb', { scaleX: 0 }, { scaleX: 1, duration: Math.max(0.6, tp - tb + 0.3), ease: 'power2.inOut' }, tb + 0.3);
  ft('#b4cur', { opacity: 1 }, { opacity: 0, duration: 0.15 }, tb + 0.5);
  ft('#b4', { opacity: 1, scale: 1 }, { opacity: 0, scale: 0.94, duration: 0.2, ease: 'power3.in' }, t + d - 0.2);
  leaveHead('b4', t + d);
}

// ---------- beat 5: price, colour flood ----------
{
  const { t, d } = beats.price;
  const tn = wordAt('nine', t), to = wordAt('once', t), tno = wordAt('no', to);
  head('b5', 'Price', 'Your page,', 'paid once.', t);
  html += `<div class="main" id="b5"><div style="width:100%;text-align:center">
    <div id="b5p" class="price">$9</div>
    <div id="b5once" class="stamp">ONCE</div>
    <div class="card" id="b5tog" style="margin:26px auto 0;width:88%;padding:20px 30px;display:flex;justify-content:space-between;align-items:center;background:#0D0E26;border-color:#0D0E26">
      <span class="tt" style="color:#fff">Monthly fee</span><span class="tg" id="b5tg"><span class="kn" id="b5kn"></span></span></div>
    <div id="b5fine" class="fine">Selling: 5% per sale + Stripe's card fee</div></div></div>`;
  // flood the ground amber while the price is the hero
  ft('#ground', { backgroundColor: C.bg }, { backgroundColor: C.amber, duration: 0.4, ease: 'power2.inOut' }, t - 0.1);
  ft('#ground', { backgroundColor: C.amber }, { backgroundColor: C.bg, duration: 0.35, ease: 'power2.inOut' }, t + d - 0.3);
  ft('#grid', { opacity: 1 }, { opacity: 0.35, duration: 0.4 }, t - 0.1); ft('#grid', { opacity: 0.35 }, { opacity: 1, duration: 0.35 }, t + d - 0.3);
  ft('#vig', { opacity: 1 }, { opacity: 0, duration: 0.4 }, t - 0.1); ft('#vig', { opacity: 0 }, { opacity: 1, duration: 0.35 }, t + d - 0.3);
  ['#side', '#foot', '#bar'].forEach(s => { ft(s, { color: C.muted }, { color: C.bg, duration: 0.3 }, t - 0.1); ft(s, { color: C.bg }, { color: C.muted, duration: 0.3 }, t + d - 0.3); });
  set('#b5p', { opacity: 0 }, 0);
  ft('#b5p', { opacity: 0, scale: 1.6, filter: 'blur(14px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.55, ease: 'expo.out' }, tn - 0.1);
  set('#b5once', { opacity: 0 }, 0);
  ft('#b5once', { opacity: 0, scale: 2.2, rotation: -4 }, { opacity: 1, scale: 1, rotation: -4, duration: 0.3, ease: 'power4.out' }, to - 0.05);
  set('#b5tog', { opacity: 0 }, 0); rise('#b5tog', tno - 0.55, 0.5, 50);
  ft('#b5tg', { backgroundColor: '#3ddc84' }, { backgroundColor: '#3a3d6b', duration: 0.22, ease: 'power2.inOut' }, tno + 0.15);
  ft('#b5kn', { x: 0 }, { x: -60, duration: 0.22, ease: 'power2.inOut' }, tno + 0.15);
  set('#b5fine', { opacity: 0 }, 0); blurIn('#b5fine', tno + 0.5, 0.4);
  ft('#b5', { opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(10px)', duration: 0.18, ease: 'power2.in' }, t + d - 0.18);
  leaveHead('b5', t + d);
}

// ---------- beat 6: CTA, held still at the end ----------
{
  const { t } = beats.cta;
  head('b6', 'Start today', 'Claim', 'your name.', t);
  const typed = 'yourname';
  html += `<div class="main" id="b6"><div style="width:100%;text-align:center;position:relative">
    <div class="card" id="b6bar" style="box-sizing:border-box;padding:30px 36px;text-align:left;border-color:${C.amber}"><span class="urlbig"><span class="am">${[...typed].map((c, i) => `<span id="b6t${i}">${c}</span>`).join('')}</span><span class="mu">.levuche.page</span></span></div>
    <div id="b6btn" class="cta">Get started →</div>
    <div id="b6dom" class="dom">levuche.com</div>
    <div id="b6cur" class="cursor" style="left:62%;top:${feed ? 230 : 200}px"><svg viewBox="0 0 24 24"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#fff" stroke="#0D0E26" stroke-width="1.5" stroke-linejoin="round"/></svg></div></div></div>`;
  set('#b6bar', { opacity: 0 }, 0);
  ft('#b6bar', { opacity: 0, scaleX: 0.2, filter: 'blur(12px)' }, { opacity: 1, scaleX: 1, filter: 'blur(0px)', duration: 0.3, ease: 'power3.out' }, t);
  [...typed].forEach((_, i) => { set(`#b6t${i}`, { opacity: 0 }, 0); set(`#b6t${i}`, { opacity: 1 }, t + 0.3 + i * 0.06); });
  set('#b6btn', { opacity: 0 }, 0); popIn('#b6btn', t + 0.85, 0.5);
  set('#b6dom', { opacity: 0 }, 0); blurIn('#b6dom', t + 1.0, 0.4);
  set('#b6cur', { opacity: 0 }, 0);
  ft('#b6cur', { opacity: 0, x: 220, y: 200 }, { opacity: 1, x: 0, y: 0, duration: 0.6, ease: 'power3.out' }, t + 1.0);
  ft('#b6cur', { scale: 1 }, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1 }, t + 1.65);
  ft('#b6btn', { scale: 1 }, { scale: 0.93, duration: 0.08, yoyo: true, repeat: 1 }, t + 1.65);
}

// beats hidden outside their window
for (const [i, id] of ids.entries()) {
  if (i === 0) continue;
  set(`#b${i + 1}`, { opacity: 0 }, 0); set(`#b${i + 1}`, { opacity: 1 }, beats[id].t);
}
['b1', 'b2', 'b3', 'b4', 'b5'].forEach((b, i) => set(`#${b}`, { opacity: 0, pointerEvents: 'none' }, beats[ids[i + 1]].t + 0.01));

// ---------- captions: 1-3 word chunks, the spoken word fills amber ----------
const chunks = []; let cur = [];
for (const w of words) { cur.push(w); if (cur.length === 3 || /[.,?!]$/.test(w.t)) { chunks.push(cur); cur = []; } }
if (cur.length) chunks.push(cur);
html += `<div id="caps">`;
if (CAPS !== 'off') chunks.forEach((c, i) => {
  html += `<div class="chunk" id="c${i}">${c.map((w, j) => `<span class="cw" id="c${i}w${j}">${clean(w.t).toLowerCase()}</span>`).join('')}</div>`;
  const s = Math.max(0, c[0].s - 0.04);
  const next = chunks[i + 1];
  const e = next ? next[0].s - 0.04 : Math.min(TOTAL, c[c.length - 1].e + 0.4);
  if (s > 0) set(`#c${i}`, { opacity: 0 }, 0);
  ft(`#c${i}`, { opacity: 0, y: 14, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.12, ease: 'power3.out' }, s);
  set(`#c${i}`, { opacity: 0 }, e);
  const onAmber = c[0].s >= beats.price.t - 0.1 && c[0].s < beats.price.t + beats.price.d - 0.3;
  c.forEach((w, j) => set(`#c${i}w${j}`, onAmber ? { backgroundColor: C.bg, color: C.amber } : { backgroundColor: C.amber, color: C.bg }, Math.max(0.001, w.s - 0.02)));
});
html += `</div>`;

// ---------- css ----------
const css = `
@font-face{font-family:'Sora';font-weight:700;src:url(data:font/woff2;base64,${font(700)}) format('woff2')}
@font-face{font-family:'Sora';font-weight:800;src:url(data:font/woff2;base64,${font(800)}) format('woff2')}
#film{position:absolute;inset:0;overflow:hidden;font-family:Inter,sans-serif;color:${C.text}}
#ground{position:absolute;inset:0;background:${C.bg}}
#grid{position:absolute;left:-240px;top:-240px;width:${W + 480}px;height:${H + 480}px;
 background-image:linear-gradient(${C.line}aa 2px,transparent 2px),linear-gradient(90deg,${C.line}aa 2px,transparent 2px),linear-gradient(${C.line}55 1px,transparent 1px),linear-gradient(90deg,${C.line}55 1px,transparent 1px);
 background-size:240px 240px,240px 240px,60px 60px,60px 60px}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,transparent 35%,${C.bg} 92%)}
#side{position:absolute;left:34px;top:${H / 2}px;transform:translateY(-50%) rotate(-90deg);transform-origin:left top;font:700 18px/1 Inter;letter-spacing:.32em;color:${C.muted};opacity:.55;white-space:nowrap}
#foot{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.foot}px;display:flex;justify-content:space-between;font:700 26px/1 Inter;color:${C.muted};letter-spacing:.04em}
#foot b{color:${C.amber}}
#count{position:relative;display:inline-block;padding-left:36px}
#count i{position:absolute;left:0;font-style:normal}
#count em{font-style:normal}
#bar{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.foot + 42}px;height:5px;border-radius:9px;background:${C.line};color:${C.muted}}
#barfill{display:block;height:100%;background:${C.amber};transform-origin:left center;border-radius:9px}
.head{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.head}px}
.kicker{font:800 30px/1 Inter;letter-spacing:.18em;text-transform:uppercase;color:${C.amber};display:flex;align-items:center;gap:16px}
.kicker:before{content:'';width:54px;height:5px;background:${C.amber}}
h1{margin:22px 0 0;font-family:Sora,Inter,sans-serif;font-weight:800;font-size:${L.hs}px;line-height:1.04;letter-spacing:-.04em}
h1 .l{display:block} h1 .a{color:${C.amber}} .w{display:inline-block}
#b5-head h1 .a, #b5-head h1, #b5-head .kicker{color:${C.bg}} #b5-head .kicker:before{background:${C.bg}}
.main{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.main}px;height:${L.mainH}px;display:flex;align-items:center;justify-content:center}
.card{background:${C.panel};border:3px solid ${C.line};border-radius:32px;box-shadow:0 30px 80px #0009;width:100%}
.row0{display:flex;justify-content:space-between;align-items:center;font:700 34px/1 Inter;color:${C.muted}}
.tag{color:${C.amber};font-size:24px;border:3px solid ${C.amber};padding:8px 16px;border-radius:99px}
.mrow{display:flex;justify-content:space-between;margin-top:18px;padding-top:18px;border-top:2px solid ${C.line};font:700 38px/1 Inter}
.red{color:${C.red}}
.phone{width:76%;padding:28px 30px;border-radius:54px}
.prof{display:flex;align-items:center;gap:26px}
.av{width:84px;height:84px;border-radius:50%;background:linear-gradient(135deg,${C.amber},#ff7a3d)}
.nm{font:800 42px/1.1 Sora,Inter} .url{font:600 26px/1.4 Inter;color:${C.muted}}
.item{margin-top:14px;display:flex;justify-content:space-between;align-items:center;padding:17px 26px;border-radius:20px;background:#ffffff0d;border:3px solid ${C.line};font:700 30px/1 Inter}
.item.buy{background:${C.amber}1f;border-color:${C.amber}}
.chip{background:${C.amber};color:${C.bg};padding:8px 20px;border-radius:99px;font-size:26px}
.arr{color:${C.muted}}
.step{display:flex;gap:28px;align-items:center;padding:22px 28px;margin-top:16px;border-radius:26px;background:#ffffff08;border:3px solid ${C.line}}
.num{position:relative;flex:none;width:66px;height:66px}
.num i,.num b{position:absolute;inset:0;display:grid;place-items:center;border-radius:50%;font-style:normal}
.num i{border:3px solid ${C.muted}66;font:800 32px/1 Inter;color:${C.muted}}
.num b{background:${C.amber};color:${C.bg};font:900 38px/1 Inter}
.st{display:block;font:800 40px/1.1 Sora,Inter} .ss{display:block;margin-top:8px;font:600 28px/1.2 Inter;color:${C.muted}}
.am{color:${C.amber}} .mu{color:${C.muted}}
.sw{display:inline-block;width:26px;height:26px;border-radius:7px;margin-left:8px;vertical-align:-4px}
.cover{height:190px;border-radius:22px;background:repeating-linear-gradient(135deg,${C.amber}33 0 22px,${C.amber}1a 22px 44px);display:grid;place-items:center;font:800 46px/1 Sora,Inter;color:${C.amber};letter-spacing:.04em}
.buyrow{display:flex;justify-content:space-between;align-items:center;margin-top:30px;font:800 38px/1 Inter}
.buy{background:${C.amber};color:${C.bg};font:900 34px/1 Inter;padding:18px 38px;border-radius:99px}
.cursor{position:absolute;width:64px;height:64px}
#b4cur{left:${feed ? 690 : 640}px;top:${feed ? 300 : 220}px}
.cursor svg{width:100%;height:100%;filter:drop-shadow(0 6px 8px #0009)}
#b4iris{position:absolute;left:${feed ? 610 : 560}px;top:${feed ? 250 : 170}px;width:120px;height:120px;border-radius:50%;background:${C.amber}}
.ok{flex:none;display:grid;place-items:center;width:72px;height:72px;border-radius:50%;background:${C.amber};color:${C.bg};font:900 40px/1 Inter}
.tt{font:800 38px/1.1 Inter}
.pb{margin-top:18px;height:14px;border-radius:9px;background:${C.line};overflow:hidden} .pb i{display:block;height:100%;background:${C.amber};transform-origin:left center}
.price{font:800 ${feed ? 230 : 220}px/.9 Sora,Inter;letter-spacing:-.06em;color:${C.bg}}
.stamp{display:inline-block;margin-top:6px;font:900 48px/1 Inter;letter-spacing:.22em;color:${C.bg};border:7px solid ${C.bg};padding:10px 26px}
.tg{position:relative;width:124px;height:64px;border-radius:99px;background:#3ddc84}
.kn{position:absolute;top:7px;right:7px;width:50px;height:50px;border-radius:50%;background:#fff}
.fine{margin-top:18px;font:700 28px/1.3 Inter;color:${C.bg}}
.urlbig{font:700 46px/1 Inter}
.cta{display:inline-block;margin-top:46px;background:${C.amber};color:${C.bg};font:900 58px/1 Inter;padding:30px 66px;border-radius:99px;box-shadow:0 0 80px ${C.amber}88}
.dom{margin-top:34px;font:800 40px/1 Sora,Inter;letter-spacing:.03em}
#caps{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.cap}px;height:80px}
.chunk{position:absolute;left:0;right:0;display:flex;justify-content:center;gap:12px}
.cw{display:inline-block;font:900 ${CAPS === 'small' ? (feed ? 34 : 36) : (feed ? 52 : 58)}px/1 Inter;letter-spacing:-.01em;background:#000;color:#fff;padding:${CAPS === 'small' ? '7px 12px 9px' : '10px 18px 14px'};border-radius:${CAPS === 'small' ? 8 : 12}px}
.chunk{gap:${CAPS === 'small' ? 8 : 12}px}
`;

const body = `<div id="film" class="clip" data-start="0" data-duration="${r(TOTAL)}" data-track-index="0">${html}</div>
<script>${gsap}</script>
<script>
const tl = gsap.timeline({ paused: true });
${ops.join('\n')}
window.__timelines = window.__timelines || {};
// draw the start state once: a fresh timeline seeked to 0 draws nothing
tl.progress(1, true); tl.progress(0, true);
window.__timelines["main"] = tl;
</script>`;

const frames = m.scenes.reduce((a, s) => a + s.durationFrames, 0);
m.scenes = [{ id: 'film', engine: 'hyperframes', durationFrames: frames, css, html: body }];
m.captions = { mode: 'sidecar', language: m.captions.language, highlight: 'word' };
m.projectId = m.projectId.replace('levuche-bio-link', 'levuche-bio-link-v3') + (CAPS === 'big' ? '' : '-caps-' + CAPS);
m.title = 'Levuche: your link in bio, $9 once (v3 HyperFrames)';
writeFileSync(out, JSON.stringify(m, null, 2));
console.log(`wrote ${out}: ${(Buffer.byteLength(css) + Buffer.byteLength(body)) / 1024 | 0} KB markup, ${ops.length} timeline ops, ${chunks.length} caption chunks, ${TOTAL.toFixed(2)} s`);
