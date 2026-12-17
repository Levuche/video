// Levuche Christmas ads: one HyperFrames composition per ad and format, driven by one GSAP timeline.
// usage: node make.mjs <rush|love|gifts> <tall|feed> <out.json> --gsap <gsap.min.js> --sora <dir> --inter <dir> [--words <words.json>] [--voice asset://..] [--music asset://..]
// Without --words, word times are estimated from the script (for stills); with them, every move lands on its spoken word.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const [AD, FMT, OUT] = argv;
const opt = k => { const i = argv.indexOf('--' + k); return i > 0 ? argv[i + 1] : null; };
const feed = FMT === 'feed';
const W = 1080, H = feed ? 1350 : 1920, FPS = 30;
const gsapSrc = readFileSync(opt('gsap'), 'utf8');
if (/<\/script/i.test(gsapSrc)) throw new Error('gsap contains </script');
const b64 = f => readFileSync(f).toString('base64');
// headline face: Sora by default; --head fraunces --head-dir <@fontsource/fraunces/files> swaps the file, keeping the family name so every 'Sora,InterX' rule uses it
const HEAD = opt('head') || 'sora';
const sora = w => HEAD === 'fraunces' ? b64(join(opt('head-dir'), `fraunces-latin-${w}-normal.woff2`)) : b64(join(opt('sora'), `sora-latin-${w}-normal.woff2`));
const inter = w => b64(join(opt('inter'), `inter-latin-${w}-normal.woff2`));

// ---------------- brand ----------------
const C = { bg: '#0B2A20', bg2: '#0E3427', panel: '#11392C', panel2: '#164536', line: '#2B5E4B', gold: '#F7C548', gold2: '#FFD978', berry: '#D2283E', snow: '#F4FBF7', muted: '#C3DCCF', ink: '#0B2A20', green: '#3FBF7F' };

// ---------------- scripts ----------------
const ADS = {
  rush: {
    title: 'Levuche Christmas: Is your shop ready for the Christmas rush?',
    handle: 'hollycafe', name: 'Holly Café',
    scenes: [
      { id: 'hook', voice: 'Is your shop ready for the Christmas rush?' },
      { id: 'page', voice: 'Put your holiday hours, directions, photos and booking link on one page.' },
      { id: 'steps', voice: 'Three steps: claim your name, drag in sections, publish.' },
      { id: 'bio', voice: 'Add it to your bio, so every customer finds you.' },
      { id: 'price', voice: 'Nine dollars, once. No monthly fee.' },
      { id: 'cta', voice: 'Get your Christmas page live today at levuche dot com.' },
    ],
  },
  love: {
    title: 'Levuche Christmas: Give them a page, not a parcel',
    handle: 'forjess', name: 'For Jess',
    scenes: [
      { id: 'hook', voice: 'This Christmas, give them a page, not a parcel.' },
      { id: 'page', voice: 'Your photos, your words, even your song, all on one page made just for them.' },
      { id: 'make', voice: 'Pick your colours, add your favourite moments, and publish.' },
      { id: 'send', voice: 'Send the link on Christmas morning. No wrapping, no shipping.' },
      { id: 'price', voice: 'Nine dollars, once, and it stays online.' },
      { id: 'cta', voice: 'Make theirs today at levuche dot com.' },
    ],
  },
  gifts: {
    title: 'Levuche Christmas: Sell gifts that arrive instantly',
    handle: 'yourstudio', name: 'Your Studio',
    scenes: [
      { id: 'hook', voice: "Shipping cut-offs are here. Your sales don't have to stop." },
      { id: 'sell', voice: 'Sell digital gifts from one page: guides, templates and printables.' },
      { id: 'instant', voice: 'Buyers get their download the moment they pay, even on Christmas Eve.' },
      { id: 'brand', voice: 'Your name, your brand, live in three steps.' },
      { id: 'price', voice: 'Nine dollars once. Five percent per sale.' },
      { id: 'cta', voice: 'Start selling today at levuche dot com.' },
    ],
  },
};
const ad = ADS[AD]; if (!ad) throw new Error('ad must be rush, love or gifts');

const FL = [];
// ---------------- word timings ----------------
let words;
if (opt('words')) words = JSON.parse(readFileSync(opt('words'), 'utf8')).map(w => ({ t: w.text ?? w.word, s: w.start, e: w.end }));
else { // estimate: ~14.5 characters a second, pauses on punctuation
  words = []; let t = 0.15;
  for (const sc of ad.scenes) for (const tok of sc.voice.split(/\s+/)) {
    const d = (tok.length + 1) / 16; words.push({ t: tok, s: t, e: t + d * 0.9 }); t += d;
    if (/[.?!]$/.test(tok)) t += 0.28; else if (/[,:]$/.test(tok)) t += 0.1;
  }
}
const clean = s => s.toLowerCase().replace(/[^a-z0-9'-]/g, '');
// scenes start just before their first word
{ let i = 0; for (const sc of ad.scenes) { sc.w0 = i; i += sc.voice.split(/\s+/).length; } }
ad.scenes.forEach((sc, k) => { sc.t = k === 0 ? 0 : Math.max(0, words[sc.w0].s - 0.12); });
const lastEnd = words[words.length - 1].e;
const TOTAL = +(Math.ceil((lastEnd + 1.7) * FPS) / FPS).toFixed(3);
ad.scenes.forEach((sc, k) => { sc.end = k < ad.scenes.length - 1 ? ad.scenes[k + 1].t : TOTAL; sc.d = sc.end - sc.t; });
const w = (word, after = 0) => { const x = words.find(q => q.s >= after - 0.05 && clean(q.t).startsWith(word)); if (!x) throw new Error('no word ' + word + ' after ' + after); return x.s; };

// ---------------- timeline helpers ----------------
const ops = []; const r = n => +(+n).toFixed(3);
const J = JSON.stringify;
const set = (sel, v, t) => ops.push(`tl.set(${J(sel)},${J(v)},${r(Math.max(0, t))});`);
const ft = (sel, from, to, t) => ops.push(`tl.fromTo(${J(sel)},${J(from)},${J({ ...to, immediateRender: false })},${r(Math.max(0, t))});`);
const hide0 = (sel, t) => { if (t > 0.03) set(sel, { opacity: 0 }, 0); };
const blurIn = (sel, t, d = 0.45, y = 0) => { hide0(sel, t); ft(sel, { opacity: 0, filter: 'blur(10px)', y }, { opacity: 1, filter: 'blur(0px)', y: 0, duration: d, ease: 'expo.out' }, t); };
const rise = (sel, t, d = 0.5, y = 60) => { hide0(sel, t); ft(sel, { opacity: 0, y }, { opacity: 1, y: 0, duration: d, ease: 'power4.out' }, t); };
const pop = (sel, t, d = 0.45, s = 0.4) => { hide0(sel, t); ft(sel, { opacity: 0, scale: s }, { opacity: 1, scale: 1, duration: d, ease: 'back.out(1.7)' }, t); };
const slideX = (sel, t, x = 120, d = 0.5) => { hide0(sel, t); ft(sel, { opacity: 0, x, filter: 'blur(6px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: d, ease: 'expo.out' }, t); };
const press = (sel, t) => ft(sel, { scale: 1 }, { scale: 0.9, duration: 0.08, ease: 'power2.in', yoyo: true, repeat: 1 }, t);
const pulse = (sel, t, n = 1) => ft(sel, { scale: 1 }, { scale: 1.08, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: n * 2 - 1 }, t);
const typeIn = (prefix, n, t, step = 0.05) => { for (let i = 0; i < n; i++) { set(`#${prefix}${i}`, { opacity: 0 }, 0); set(`#${prefix}${i}`, { opacity: 1 }, t + i * step); } };
const typed = (prefix, s) => [...s].map((c, i) => `<span id="${prefix}${i}">${c}</span>`).join('');

// ---------------- icons (inline SVG, no fonts or emoji) ----------------
const I = {
  cursor: `<svg viewBox="0 0 24 24"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#fff" stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pin: `<svg viewBox="0 0 24 24"><path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" fill="${C.berry}"/><circle cx="12" cy="9.5" r="2.8" fill="#fff"/></svg>`,
  clock: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7v5.5l3.5 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  heart: `<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.2 5.3 3.1 1.7-1.9 3.1-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>`,
  play: `<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>`,
  gift: `<svg viewBox="0 0 48 48"><rect x="6" y="18" width="36" height="26" rx="3" fill="${C.berry}"/><rect x="4" y="12" width="40" height="9" rx="2" fill="#e2394f"/><rect x="21" y="12" width="6" height="32" fill="${C.gold}"/><path d="M24 12c-4-8-13-7-11-1 1.3 3.6 11 1 11 1zm0 0c4-8 13-7 11-1-1.3 3.6-11 1-11 1z" fill="${C.gold}"/></svg>`,
  truck: `<svg viewBox="0 0 48 48"><rect x="3" y="12" width="26" height="20" rx="3" fill="${C.muted}"/><path d="M29 18h9l6 7v7H29z" fill="${C.muted}"/><circle cx="12" cy="35" r="5" fill="${C.ink}" stroke="${C.muted}" stroke-width="3"/><circle cx="36" cy="35" r="5" fill="${C.ink}" stroke="${C.muted}" stroke-width="3"/></svg>`,
  cup: `<svg viewBox="0 0 48 48"><path d="M9 16h26v12a11 11 0 0 1-11 11h-4A11 11 0 0 1 9 28z" fill="#fff"/><path d="M35 19h3a5 5 0 0 1 0 10h-3" fill="none" stroke="#fff" stroke-width="3.5"/><path d="M17 6c-2 3 2 4 0 7M24 6c-2 3 2 4 0 7" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/></svg>`,
  tree: `<svg viewBox="0 0 48 48"><path d="M24 3l-9 12h5l-10 13h6L5 41h38L32 28h6L28 15h5z" fill="#2E8B57"/><rect x="21" y="41" width="6" height="5" fill="#6b4a2d"/><circle cx="24" cy="4" r="3" fill="${C.gold}"/><circle cx="19" cy="24" r="2" fill="${C.berry}"/><circle cx="29" cy="33" r="2" fill="${C.gold}"/></svg>`,
  star: `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.1l-5.9 3.4 1.4-6.6-5-4.5 6.6-.7z" fill="currentColor"/></svg>`,
  dl: `<svg viewBox="0 0 24 24"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};
const icon = (n, cls = '') => `<span class="ic ${cls}">${I[n]}</span>`;

// ---------------- layout ----------------
const L = feed
  ? { px: 72, head: 118, hs: 86, stage: 392, stageH: 790, foot: 1236, garTop: -18 }
  : { px: 80, head: 300, hs: 100, stage: 596, stageH: 576, foot: 1192, garTop: 40 };

let html = '';
// ground, glows, garland, hills and snow sit behind everything
html += `<div id="ground"></div><div id="glowA"></div><div id="glowB"></div>`;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
{ // garland
  const hooks = [-60, 340, 740, 1140], sag = feed ? 46 : 62, top = L.garTop; let path = '', bulbs = ''; let n = 0;
  const cols = [C.berry, C.gold, C.green, C.snow];
  for (let k = 0; k < 3; k++) {
    const a = hooks[k], b = hooks[k + 1];
    path += `${k ? '' : `M${a},${top}`} Q${(a + b) / 2},${top + sag * 2} ${b},${top}`;
    for (let q = 1; q <= 6; q++) { const f = q / 7, x = a + (b - a) * f, y = top + 4 * sag * f * (1 - f), c = cols[n % 4];
      bulbs += `<g class="bulb" id="bl${n}"><rect x="${(x - 7).toFixed(1)}" y="${(y - 2).toFixed(1)}" width="14" height="10" rx="2" fill="#0a1f18"/><ellipse cx="${x.toFixed(1)}" cy="${(y + 22).toFixed(1)}" rx="28" ry="32" fill="${c}" opacity=".2"/><ellipse cx="${x.toFixed(1)}" cy="${(y + 22).toFixed(1)}" rx="11" ry="17" fill="${c}"/></g>`; n++; }
  }
  html += `<svg id="garland" width="${W}" height="${top + sag * 2 + 80}" viewBox="0 0 ${W} ${top + sag * 2 + 80}"><path d="${path}" stroke="#08190f" stroke-width="5" fill="none"/>${bulbs}</svg>`;
  ops.push(`for(let k=0;k<${n};k++)tl.fromTo("#bl"+k,{opacity:1},{opacity:.4,duration:.55,ease:"sine.inOut",yoyo:true,repeat:${Math.floor(TOTAL / 0.55) - 1},immediateRender:true},(k%3)*0.28);`);
}
if (!feed) { // snowy hills and pines across the bottom 35% (no text there)
  const top = 1290, h = H - top; let trees = '';
  for (let t = 0; t < 11; t++) { const x = 30 + t * 100 + rnd() * 40, s2 = 0.7 + rnd() * 0.7, base = 150 + rnd() * 120;
    trees += `<g transform="translate(${x.toFixed(0)},${base.toFixed(0)}) scale(${s2.toFixed(2)})"><path d="M0,-150 L-46,-60 L-26,-60 L-62,10 L-34,10 L-74,80 L74,80 L34,10 L62,10 L26,-60 L46,-60Z" fill="${t % 2 ? '#0f3a2c' : '#134634'}"/><path d="M0,-150 L-20,-110 L0,-118 L20,-110Z" fill="#f4fbf7" opacity=".85"/><rect x="-9" y="80" width="18" height="24" fill="#3a2a1d"/></g>`; }
  html += `<svg id="hills" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" style="top:${top}px">${trees}<path d="M0,330 C200,270 380,360 560,310 S900,250 ${W},300 L${W},${h} L0,${h}Z" fill="#dcebe4"/><path d="M0,420 C260,360 520,450 760,400 S1000,380 ${W},410 L${W},${h} L0,${h}Z" fill="#f4fbf7"/></svg>`;
}
{ // snow: fixed seed, constant fall, gentle sway (tweens built in the page from FL)
  let snow = '';
  for (let k = 0; k < (feed ? 50 : 72); k++) {
    const x = rnd() * W, y0 = rnd() * H, r0 = 2 + rnd() * 5, v = 46 + r0 * 15, o = 0.3 + rnd() * 0.5;
    snow += `<i class="fl" id="fl${k}" style="left:${x.toFixed(0)}px;width:${(r0 * 2).toFixed(1)}px;height:${(r0 * 2).toFixed(1)}px;opacity:${o.toFixed(2)}"></i>`;
    const d1 = (H + 20 - y0) / v, dl = (H + 40) / v, n = Math.ceil(Math.max(0, TOTAL - d1) / dl);
    const sw = 1.6 + rnd() * 1.8; FL.push([+y0.toFixed(0), r(v), r(sw), +(rnd() * 44 - 22).toFixed(0)]);
  }
  html += `<div id="snow">${snow}</div>`;
}
ops.push(`tl.fromTo("#glowA",{x:0,y:0},{x:120,y:60,duration:${r(TOTAL)},ease:"sine.inOut",immediateRender:true},0);`);
ops.push(`tl.fromTo("#glowB",{x:0,y:0},{x:-140,y:-80,duration:${r(TOTAL)},ease:"sine.inOut",immediateRender:true},0);`);

// chrome: side label, footer, progress bar with a star
html += `<div id="side">LEVUCHE · CHRISTMAS PAGES</div>`;
html += `<div id="foot"><span><b>●</b> levuche.com</span><span>Christmas pages</span></div><div id="bar"><i id="barfill"></i><span id="barstar">${I.star}</span></div>`;
const barW = W - 2 * L.px;
ops.push(`tl.fromTo("#barfill",{scaleX:0},{scaleX:1,duration:${r(TOTAL)},ease:"none",immediateRender:true},0);`);
ops.push(`tl.fromTo("#barstar",{x:0,rotation:0},{x:${barW},rotation:360,duration:${r(TOTAL)},ease:"none",immediateRender:true},0);`);

// camera: everything in #cam; a punch-in on every cut and a slow drift
let body = '';
const cut = (k, t) => {
  ops.push(`tl.fromTo("#cam",{scale:1.045},{scale:1,duration:.5,ease:"expo.out",immediateRender:false},${r(t)});`);
  if (k % 2 === 1) { // light sweep across the frame on alternate cuts
    ops.push(`tl.fromTo("#sweep",{x:${-W * 1.2},opacity:1},{x:${W * 1.2},opacity:1,duration:.42,ease:"power2.inOut",immediateRender:false},${r(t - 0.12)});`);
  }
};
const scene = (sc, inner, opts = {}) => {
  const k = ad.scenes.indexOf(sc);
  body += `<div class="scn" id="s${k}">${inner}</div>`;
  if (k > 0) { set(`#s${k}`, { opacity: 0 }, 0); set(`#s${k}`, { opacity: 1 }, sc.t); cut(k, sc.t); }
  if (k < ad.scenes.length - 1) { // exits alternate so the cuts feel different
    const ex = [
      { to: { opacity: 0, scale: 0.92, filter: 'blur(14px)' } },
      { to: { opacity: 0, y: -260, filter: 'blur(12px)' } },
      { to: { opacity: 0, x: -320, filter: 'blur(12px)' } },
    ][k % 3];
    ft(`#s${k} .stage`, { opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)' }, { ...ex.to, duration: 0.22, ease: 'power3.in' }, sc.end - 0.22);
    ft(`#s${k} .head`, { opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(8px)', duration: 0.18, ease: 'power2.in' }, sc.end - 0.18);
    set(`#s${k}`, { opacity: 0, pointerEvents: 'none' }, sc.end + 0.01);
  }
};
// headline: kicker + two lines, second in gold; per-word blur-in on the voice
const head = (k, kicker, l1, l2, t, o = {}) => {
  const ws = (s, p) => s.split(' ').map((x, j) => `<span class="w" id="h${k}${p}${j}">${x}</span>`).join(' ');
  const hs = o.hs ? ` style="font-size:${o.hs}px"` : '';
  const out = `<div class="head${o.dark ? ' dark' : ''}"><div class="kicker" id="h${k}k">${kicker}</div><h1${hs}><span class="l">${ws(l1, 'a')}</span>${l2 ? `<span class="l a">${ws(l2, 'b')}</span>` : ''}</h1></div>`;
  if (!o.frame0) {
    blurIn(`#h${k}k`, t, 0.35);
    l1.split(' ').forEach((_, j) => blurIn(`#h${k}a${j}`, t + 0.04 + j * 0.06, 0.34, 18));
    if (l2) l2.split(' ').forEach((_, j) => blurIn(`#h${k}b${j}`, (o.l2at ?? t + 0.1 + l1.split(' ').length * 0.06) + j * 0.06, 0.34, 18));
  } else if (l2 && o.l2at) l2.split(' ').forEach((_, j) => blurIn(`#h${k}b${j}`, o.l2at + j * 0.06, 0.34, 18));
  return out;
};
const stage = (inner, style = '') => `<div class="stage" style="${style}">${inner}</div>`;
const cursorEl = (id, x, y) => `<div class="cursor" id="${id}" style="left:${x}px;top:${y}px">${I.cursor}</div>`;
const glide = (id, t, dx = 240, dy = 240, d = 0.6) => { set(`#${id}`, { opacity: 0 }, 0); ft(`#${id}`, { opacity: 0, x: dx, y: dy }, { opacity: 1, x: 0, y: 0, duration: d, ease: 'power3.out' }, t); };
const burst = (id, n = 12) => `<div class="burst" id="${id}">${Array.from({ length: n }, (_, i) => `<i id="${id}p${i}" style="color:${[C.gold, C.snow, C.berry, C.gold2][i % 4]}">${I.star}</i>`).join('')}</div>`;
const fireBurst = (id, t, n = 12, rad = 190) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3, d = rad * (0.75 + ((i * 37) % 10) / 20);
  set(`#${id}p${i}`, { opacity: 0 }, 0);
  ft(`#${id}p${i}`, { opacity: 1, x: 0, y: 0, scale: 0.4, rotation: 0 }, { opacity: 0, x: Math.cos(a) * d, y: Math.sin(a) * d, scale: 1.1, rotation: 160, duration: 0.75, ease: 'expo.out' }, t); } };

// shared scenes: price flood and CTA
function priceScene(sc, kicker, extra) {
  const k = ad.scenes.indexOf(sc), t = sc.t;
  const tn = w('nine', t), to = w('once', t);
  const inner = head(k, kicker, 'Your page,', 'paid once.', t, { dark: true }) + stage(`<div class="pc">
      <div id="p${k}n" class="price">$9</div><div id="p${k}o" class="stamp">ONCE</div>
      ${extra.html}</div>`);
  ft('#ground', { backgroundColor: C.bg }, { backgroundColor: C.gold, duration: 0.35, ease: 'power2.inOut' }, t - 0.08);
  ft('#ground', { backgroundColor: C.gold }, { backgroundColor: C.bg, duration: 0.3, ease: 'power2.inOut' }, sc.end - 0.28);
  ['#side', '#foot'].forEach(s => { ft(s, { color: C.muted }, { color: C.ink, duration: 0.3 }, t - 0.08); ft(s, { color: C.ink }, { color: C.muted, duration: 0.3 }, sc.end - 0.28); });
  ['#glowA', '#glowB', '#snow'].forEach(s => { ft(s, { opacity: 1 }, { opacity: 0.25, duration: 0.3 }, t - 0.08); ft(s, { opacity: 0.25 }, { opacity: 1, duration: 0.3 }, sc.end - 0.28); });
  hide0(`#p${k}n`, 1); ft(`#p${k}n`, { opacity: 0, scale: 2.2, filter: 'blur(16px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.42, ease: 'expo.out' }, tn - 0.08);
  ft(`#p${k}n`, { y: 0 }, { y: 10, duration: 0.06, yoyo: true, repeat: 3, ease: 'none' }, tn + 0.28); // slam shake
  hide0(`#p${k}o`, 1); ft(`#p${k}o`, { opacity: 0, scale: 2.6, rotation: -4 }, { opacity: 1, scale: 1, rotation: -4, duration: 0.26, ease: 'power4.out' }, to - 0.04);
  extra.run(k, t);
  scene(sc, inner);
}
function ctaScene(sc, kicker, l1, l2, handle, btn) {
  const k = ad.scenes.indexOf(sc), t = sc.t;
  const inner = head(k, kicker, l1, l2, t) + stage(`<div style="width:100%;text-align:center;position:relative">
    <div class="card urlbar" id="c${k}bar"><span class="am">${typed(`c${k}t`, handle)}</span><span class="mu">.levuche.page</span></div>
    <div id="c${k}btn" class="cta">${btn} →</div>
    <div id="c${k}dom" class="dom">levuche.com</div>
    ${burst(`c${k}bu`, 14)}
    ${cursorEl(`c${k}cur`, feed ? 650 : 640, feed ? 250 : 236)}</div>`);
  hide0(`#c${k}bar`, 1); ft(`#c${k}bar`, { opacity: 0, scaleX: 0.2, filter: 'blur(12px)' }, { opacity: 1, scaleX: 1, filter: 'blur(0px)', duration: 0.32, ease: 'power3.out' }, t + 0.05);
  typeIn(`c${k}t`, handle.length, t + 0.3, 0.055);
  pop(`#c${k}btn`, t + 0.3 + handle.length * 0.055 + 0.1, 0.5);
  blurIn(`#c${k}dom`, w('levuche', t) - 0.1, 0.4);
  const tc = w('levuche', t) + 0.35;
  glide(`c${k}cur`, tc - 0.65, 220, 200);
  press(`#c${k}cur`, tc); press(`#c${k}btn`, tc); fireBurst(`c${k}bu`, tc + 0.06, 14, 230);
  ft(`#c${k}btn`, { boxShadow: `0 0 0px ${C.gold}00` }, { boxShadow: `0 0 90px ${C.gold}cc`, duration: 0.6, yoyo: true, repeat: 3, ease: 'sine.inOut' }, tc + 0.2);
  scene(sc, inner);
}
const phoneTop = (k, name, handle, avCls = '') => `<div class="prof" id="ph${k}prof"><div class="av ${avCls}"></div><div><div class="nm">${name}</div><div class="url">${handle}.levuche.page</div></div></div>`;
// steps rows (shared by rush and gifts)
function stepsStage(k, t, handle, times) {
  const rows = [['Claim your name', `<span class="am">${typed(`st${k}t`, handle)}</span>.levuche.page`], ['Drag in sections', `Your colours, fonts and logo <span class="sw" id="st${k}w0" style="background:${C.berry}"></span><span class="sw" id="st${k}w1" style="background:#2E8B57"></span><span class="sw" id="st${k}w2" style="background:${C.gold}"></span>`], ['Publish', '<span class="pubrow">Live at your link <span class="pub" id="st' + k + 'pub">Publish</span></span>']];
  const out = `<div style="width:100%;position:relative">${rows.map(([a, b], i) => `<div class="step" id="st${k}s${i}"><span class="num"><i>${i + 1}</i><b id="st${k}c${i}">${I.check}</b></span><span><span class="st">${a}</span><span class="ss">${b}</span></span></div>`).join('')}${burst(`st${k}bu`, 12)}</div>`;
  times.forEach((ts, i) => {
    set(`#st${k}s${i}`, { opacity: 0 }, 0);
    ft(`#st${k}s${i}`, { opacity: 0, x: -90, filter: 'blur(6px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.45, ease: 'power4.out' }, ts - 0.28);
    const tk = i === 2 ? ts + 0.15 : ts + 0.4;
    set(`#st${k}c${i}`, { opacity: 0 }, 0); pop(`#st${k}c${i}`, tk, 0.32);
    ft(`#st${k}s${i}`, { borderColor: C.line }, { borderColor: C.gold, duration: 0.2 }, tk);
  });
  typeIn(`st${k}t`, handle.length, times[0] + 0.1, 0.05);
  [0, 1, 2].forEach(i => pop(`#st${k}w${i}`, times[1] + 0.35 + i * 0.07, 0.3));
  press(`#st${k}pub`, times[2] + 0.05); fireBurst(`st${k}bu`, times[2] + 0.1, 12, 200);
  return out;
}

// ================= AD 1: Christmas rush =================
if (AD === 'rush') {
  const [s1, s2, s3, s4, s5, s6] = ad.scenes;
  { // hook: hanging shop sign swings in, the queue grows on "rush"
    const k = 0, t = 0, tr = w('rush');
    const q = Array.from({ length: 6 }, (_, i) => `<span class="qp" id="q${i}" style="background:${['#f2c9a0', '#c98e5a', '#8d5a3b', '#f6d7b8', '#b07a52', '#e7b48a'][i]}"><i style="background:${[C.berry, C.gold, '#2E8B57', C.snow, C.berry, C.gold][i]}"></i></span>`).join('');
    const inner = head(k, 'Christmas rush', 'Is your shop', 'ready?', t, { frame0: true }) + stage(`<div class="shop">
      <div class="strings"><i></i><i></i></div>
      <div class="sign" id="sign"><div class="sgt">HOLLY CAFÉ</div><div class="sgb" id="sgb">OPEN</div><div class="sgs">Christmas hours</div></div>
      <div class="queue">${q}</div><div class="busy" id="busy">${icon('clock')} Busy all week</div></div>`);
    ft('#sign', { rotation: -9 }, { rotation: 0, duration: 1.6, ease: 'elastic.out(1,0.35)' }, 0.05);
    for (let i = 0; i < 6; i++) { hide0(`#q${i}`, 1); ft(`#q${i}`, { opacity: 0, x: 260 }, { opacity: 1, x: 0, duration: 0.45, ease: 'back.out(1.5)' }, tr - 0.35 + i * 0.08); }
    pop('#busy', tr + 0.35, 0.4);
    ft('#sign', { rotation: 0 }, { rotation: 4, duration: 0.18, yoyo: true, repeat: 3, ease: 'sine.inOut' }, tr - 0.1);
    scene(s1, inner);
  }
  { // one page with hours, directions, photos, booking link
    const k = 1, t = s2.t;
    const th = w('hours', t), td = w('directions', t), tp = w('photos', t), tb = w('booking', t);
    const inner = head(k, 'One link', 'Everything they', 'need.', t, { hs: feed ? 80 : 88, l2at: w('one', tb) }) + stage(`<div class="card phone" id="pg1">
      ${phoneTop(k, 'Holly Café', 'hollycafe', 'cafe')}
      <div class="g2">
        <div class="mini" id="r1h"><div class="mt">${icon('clock', 'gd')} Holiday hours</div><div class="hr"><span>Dec 24</span><b>8am–2pm</b></div><div class="hr"><span>Dec 25–26</span><b class="rd">Closed</b></div><div class="hr"><span>Dec 27</span><b>8am–6pm</b></div></div>
        <div class="mini map" id="r1m"><div class="streets"></div><span class="pinw" id="r1pin">${I.pin}</span><span class="dir" id="r1dir">Directions</span></div>
      </div>
      <div class="photos" id="r1p">${['cup', 'tree', 'gift'].map((n, i) => `<div class="ph p${i}" id="r1p${i}">${I[n]}</div>`).join('')}</div>
      <div class="bookbtn" id="r1b">Book a table ↗</div></div>`);
    ft('#pg1', { opacity: 0, scale: 1.1, filter: 'blur(12px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.45, ease: 'expo.out' }, t); hide0('#pg1', 1);
    pop(`#ph${k}prof`, t + 0.15);
    rise('#r1h', th - 0.3, 0.45, 40);
    rise('#r1m', td - 0.35, 0.45, 40); hide0('#r1pin', 1); ft('#r1pin', { opacity: 0, y: -90 }, { opacity: 1, y: 0, duration: 0.5, ease: 'bounce.out' }, td - 0.05); pop('#r1dir', td + 0.3, 0.35);
    [0, 1, 2].forEach(i => pop(`#r1p${i}`, tp - 0.25 + i * 0.09, 0.4, 0.3));
    rise('#r1b', tb - 0.25, 0.45, 40); pulse('#r1b', tb + 0.45, 1);
    scene(s2, inner);
  }
  { const k = 2, t = s3.t; const inner = head(k, 'Ready before Christmas', 'Live in', 'three steps.', t) + stage(stepsStage(k, t, 'hollycafe', [w('claim', t), w('drag', t), w('publish', t)])); scene(s3, inner); }
  { // bio: profile header, the link glows, people stream to it, visits climb
    const k = 3, t = s4.t, tb = w('bio', t), tc = w('customer', t);
    const pts = [8, 14, 11, 22, 19, 33, 30, 46, 52, 64];
    const spark = `<svg viewBox="0 0 300 80" class="spark"><polyline id="spk" points="${pts.map((v, i) => `${i * 33},${78 - v}`).join(' ')}" fill="none" stroke="${C.gold}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>`;
    const inner = head(k, 'Your bio', 'Easy to', 'find.', t, { l2at: tc }) + stage(`<div class="card bioc" id="bio">
      <div class="bt"><div class="av cafe big"></div><div class="bstats"><div><b>Posts</b></div><div><b>Followers</b></div><div><b>Following</b></div></div></div>
      <div class="bn">Holly Café</div><div class="bb">Coffee, cakes and Christmas treats</div>
      <div class="lchip" id="lchip">${icon('star', 'gd')} hollycafe.levuche.page</div>
      <div class="visits" id="vis"><div><div class="vt">Page visits</div><div class="vs">this week</div></div>${spark}</div>
      ${Array.from({ length: 5 }, (_, i) => `<span class="flyp" id="fp${i}" style="background:${['#f2c9a0', '#8d5a3b', '#e7b48a', '#c98e5a', '#f6d7b8'][i]}"></span>`).join('')}</div>`);
    rise('#bio', t, 0.5, 90);
    ft('#lchip', { boxShadow: `0 0 0 ${C.gold}00`, scale: 1 }, { boxShadow: `0 0 60px ${C.gold}aa`, scale: 1.06, duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' }, tb - 0.05);
    for (let i = 0; i < 5; i++) { const sx = [-380, 380, -300, 320, 0][i], sy = [260, 220, 380, 360, 420][i];
      hide0(`#fp${i}`, 1); ft(`#fp${i}`, { opacity: 0, x: sx, y: sy, scale: 1 }, { opacity: 1, x: 0, y: 0, scale: 0.4, duration: 0.55, ease: 'power3.in' }, tc - 0.4 + i * 0.09); set(`#fp${i}`, { opacity: 0 }, tc + 0.2 + i * 0.09); }
    rise('#vis', tc - 0.1, 0.4, 30);
    ft('#spk', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.out' }, tc + 0.15);
    scene(s4, inner);
  }
  priceScene(s5, 'Christmas price', { html: `<div class="card toggle" id="tg5"><span class="tt">Monthly fee</span><span class="tg" id="tg5s"><span class="kn" id="tg5k"></span></span></div>`,
    run: (k, t) => { const tno = w('no', w('once', t)); rise('#tg5', tno - 0.5, 0.45, 50); ft('#tg5s', { backgroundColor: C.green }, { backgroundColor: '#3a4a44', duration: 0.22 }, tno + 0.15); ft('#tg5k', { x: 0 }, { x: -60, duration: 0.22, ease: 'power2.inOut' }, tno + 0.15); } });
  ctaScene(s6, 'Start today', 'Your Christmas', 'page, live today.', 'yourshop', 'Get started');
}

// ================= AD 2: a page, not a parcel =================
if (AD === 'love') {
  const [s1, s2, s3, s4, s5, s6] = ad.scenes;
  const lovePage = (k, extra = '') => `<div class="card phone love" id="lp${k}"><div class="lband" id="lb${k}"></div>
      <div class="prof"><div class="av heart">${I.heart}</div><div><div class="nm">For Jess</div><div class="url">forjess.levuche.page</div></div></div>
      <div class="pol" id="pl${k}">${[['tree', '#1f6b4a'], ['star', '#7a2433'], ['gift', '#24506b'], ['heart', '#8a5a18']].map(([n, c], i) => `<div class="pz" id="pz${k}${i}" style="background:linear-gradient(160deg,${c},#0b2a20)"><span style="color:${C.gold}">${I[n]}</span></div>`).join('')}</div>
      ${extra}</div>`;
  { // hook: parcel crossed out, the page slides in
    const k = 0, t = 0, tpg = w('page'), tnot = w('not', tpg), tpar = w('parcel', tnot);
    const inner = head(k, 'Christmas gift idea', 'A page,', 'not a parcel.', t, { frame0: true, l2at: tnot }) + stage(`<div class="duo">
      <div class="parcel" id="parc">${I.gift}<span class="xline" id="px1"></span><span class="xline b" id="px2"></span></div>
      <div class="mphone" id="mph"><div class="lband"></div><div class="mh">${I.heart}</div><div class="ml"></div><div class="ml s"></div><div class="mg"><i></i><i></i><i></i><i></i></div></div></div>`);
    ft('#parc', { rotation: -6, y: 0 }, { rotation: 6, y: -14, duration: 0.5, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0);
    slideX('#mph', tpg - 0.25, 300, 0.55);
    ['#px1', '#px2'].forEach((s, i) => { set(s, { scaleX: 0 }, 0); ft(s, { scaleX: 0 }, { scaleX: 1, duration: 0.18, ease: 'power3.out' }, tpar - 0.1 + i * 0.12); });
    ft('#parc', { opacity: 1, scale: 1 }, { opacity: 0.35, scale: 0.86, duration: 0.3, ease: 'power2.out' }, tpar + 0.25);
    ft('#mph', { scale: 1 }, { scale: 1.06, duration: 0.25, yoyo: true, repeat: 1, ease: 'sine.inOut' }, tpar + 0.3);
    scene(s1, inner);
  }
  { // the page: photos, words, song, heart burst
    const k = 1, t = s2.t, tph = w('photos', t), two = w('words', tph), tso = w('song', two), tth = w('them', tso);
    const inner = head(k, 'Made with love', 'Made just', 'for them.', t, { l2at: w('made', tso) }) + stage(lovePage(k, `
      <div class="note" id="nt1">Merry Christmas, love. Here's to us.</div>
      <div class="song" id="sg1"><span class="pl">${I.play}</span><div style="flex:1"><div class="snm">Our song</div><div class="sbar"><i id="sgb1"></i></div></div><div class="eq">${[0, 1, 2, 3, 4].map(i => `<i id="eq${i}"></i>`).join('')}</div></div>
      ${burst('hb1', 12)}`), '');
    hide0('#lp1', 1); ft('#lp1', { opacity: 0, y: 140, rotation: 3 }, { opacity: 1, y: 0, rotation: 0, duration: 0.55, ease: 'expo.out' }, t);
    [0, 1, 2, 3].forEach(i => { hide0(`#pz1${i}`, 1); ft(`#pz1${i}`, { opacity: 0, scale: 0.3, rotation: [-12, 10, -8, 12][i] }, { opacity: 1, scale: 1, rotation: [-3, 2, 2, -2][i], duration: 0.45, ease: 'back.out(1.7)' }, tph - 0.2 + i * 0.08); });
    blurIn('#nt1', two - 0.15, 0.45, 20);
    rise('#sg1', tso - 0.25, 0.45, 40);
    ft('#sgb1', { scaleX: 0 }, { scaleX: 1, duration: Math.max(1, s2.end - tso), ease: 'none' }, tso);
    [0, 1, 2, 3, 4].forEach(i => ft(`#eq${i}`, { scaleY: 0.3 }, { scaleY: 1, duration: 0.22 + i * 0.03, yoyo: true, repeat: 9, ease: 'sine.inOut' }, tso + 0.1));
    fireBurst('hb1', tth, 12, 240);
    scene(s2, inner);
  }
  { // make: swatches recolour the page, tiles shuffle, publish
    const k = 2, t = s3.t, tc = w('colours', t), tm = w('moments', tc), tp = w('publish', tm);
    const inner = head(k, 'Ready before the 25th', 'Yours in', 'three steps.', t) + stage(`<div style="position:relative;width:100%;display:flex;gap:26px;align-items:center;justify-content:center">
      ${lovePage(k)}
      <div class="swcol">${[C.berry, '#2E8B57', C.gold].map((c, i) => `<span class="swb" id="sw2${i}" style="background:${c}"></span>`).join('')}<span class="pub big" id="pub2">Publish</span></div>
      ${burst('pb2', 12)}</div>`);
    hide0('#lp2', 1); ft('#lp2', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'expo.out' }, t);
    [0, 1, 2].forEach(i => pop(`#sw2${i}`, tc - 0.25 + i * 0.08, 0.35));
    ft('#lb2', { backgroundColor: C.berry }, { backgroundColor: '#2E8B57', duration: 0.25 }, tc + 0.15);
    ft('#lb2', { backgroundColor: '#2E8B57' }, { backgroundColor: C.gold, duration: 0.25 }, tc + 0.55);
    // tiles rotate one place clockwise on "moments" (0 TL, 1 TR, 2 BL, 3 BR)
    [['#pz20', { x: '108%' }], ['#pz21', { y: '108%' }], ['#pz23', { x: '-108%' }], ['#pz22', { y: '-108%' }]].forEach(([sel, to], i) => ft(sel, { x: 0, y: 0 }, { ...to, duration: 0.45, ease: 'power3.inOut' }, tm - 0.1 + i * 0.04));
    pop('#pub2', tp - 0.45, 0.35); press('#pub2', tp + 0.15); fireBurst('pb2', tp + 0.2, 12, 220);
    scene(s3, inner);
  }
  { // send: chat bubble with the link, delivered; wrapping and shipping crossed out
    const k = 3, t = s4.t, ts = w('send', t), tw = w('wrapping', ts), tsh = w('shipping', tw);
    const inner = head(k, 'Christmas morning', 'Send the', 'link.', t) + stage(`<div class="chat">
      <div class="bub in">Merry Christmas! Open this</div>
      <div class="bub out" id="cb3"><div class="lprev"><div class="lpi">${I.heart}</div><div><div class="lpt">For Jess</div><div class="lpu">forjess.levuche.page</div></div></div></div>
      <div class="dlv" id="dl3">Delivered ${icon('check')}</div>
      <div class="nos"><div class="no" id="no0">${I.gift}<span class="xl" id="nx0"></span><em>No wrapping</em></div><div class="no" id="no1">${I.truck}<span class="xl" id="nx1"></span><em>No shipping</em></div></div></div>`);
    rise('.bub.in', t + 0.05, 0.4, 30);
    hide0('#cb3', 1); ft('#cb3', { opacity: 0, y: 90, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.5)' }, ts - 0.05);
    blurIn('#dl3', ts + 0.55, 0.3);
    [[tw, 0], [tsh, 1]].forEach(([tt, i]) => { pop(`#no${i}`, tt - 0.3, 0.35); set(`#nx${i}`, { scaleX: 0 }, 0); ft(`#nx${i}`, { scaleX: 0 }, { scaleX: 1, duration: 0.18 }, tt + 0.15); });
    scene(s4, inner);
  }
  priceScene(s5, 'Christmas price', { html: `<div class="card toggle" id="on5"><span class="tt">${icon('heart', 'rd')} Stays online</span><span class="dotg" id="dot5"></span></div>`,
    run: (k, t) => { const tol = w('online', t); rise('#on5', tol - 0.55, 0.45, 50); pulse('#dot5', tol, 3); } });
  ctaScene(s6, 'Start today', 'Make their', 'page today.', 'forjess', 'Get started');
}

// ================= AD 3: last-minute gifts =================
if (AD === 'gifts') {
  const [s1, s2, s3, s4, s5, s6] = ad.scenes;
  const prods = [['Gift guide', 'tree', C.berry], ['Planner', 'star', '#2E8B57'], ['Printables', 'gift', '#24506b']];
  { // hook: calendar stamp, then "still selling" tag
    const k = 0, t = 0, tcut = w('cut-offs'), tsal = w('sales', tcut);
    const days = [17, 18, 19, 20, 21, 22, 23, 24, 25];
    const inner = head(k, 'Last-minute gifts', "Shipping's closed.", 'Your sales aren\'t.', t, { frame0: true, hs: feed ? 78 : 88, l2at: tsal - 0.1 }) + stage(`<div class="cal" id="cal"><div class="calh">DECEMBER</div>
      <div class="days">${days.map(d => `<span class="dy${d === 25 ? ' xm' : ''}" id="dy${d}">${d}</span>`).join('')}</div>
      <div class="stampr" id="stp">SHIPPING<br>CUT-OFF</div><div class="opn" id="opn">${icon('dl')} Still selling: instant downloads</div></div>`);
    ft('#cal', { rotation: -3 }, { rotation: 0, duration: 1.2, ease: 'elastic.out(1,0.4)' }, 0.05);
    days.forEach((d, i) => ft(`#dy${d}`, { backgroundColor: '#ffffff10' }, { backgroundColor: i < 3 ? '#ffffff22' : '#ffffff10', duration: 0.1 }, 0.2 + i * 0.05));
    hide0('#stp', 1); ft('#stp', { opacity: 0, scale: 2.6, rotation: -14 }, { opacity: 1, scale: 1, rotation: -10, duration: 0.26, ease: 'power4.out' }, tcut - 0.05);
    ft('#cal', { x: 0 }, { x: 10, duration: 0.05, yoyo: true, repeat: 3, ease: 'none' }, tcut + 0.2);
    pop('#opn', tsal - 0.15, 0.45);
    scene(s1, inner);
  }
  { // three products fan out on their words
    const k = 1, t = s2.t, tg = w('guides', t), tt = w('templates', tg), tp = w('printables', tt);
    const inner = head(k, 'Digital gifts', 'Sell digital', 'gifts.', t) + stage(`<div class="fan">${prods.map(([n, ic, c], i) => `<div class="prod" id="pr${i}"><div class="pcv" style="background:linear-gradient(150deg,${c},#0b2a20)"><span>${I[ic]}</span></div><div class="pnm">${n}</div><div class="pdl">${icon('dl')} Download</div></div>`).join('')}</div>`);
    [tg, tt, tp].forEach((ts, i) => { hide0(`#pr${i}`, 1); ft(`#pr${i}`, { opacity: 0, y: 220, rotation: 0, scale: 0.8 }, { opacity: 1, y: [20, 0, 20][i], rotation: [-9, 0, 9][i], scale: 1, duration: 0.5, ease: 'back.out(1.4)' }, ts - 0.25); });
    scene(s2, inner);
  }
  { // instant: buy click, paid toast, Christmas Eve clock
    const k = 2, t = s3.t, tpay = w('pay', t), tev = w('christmas', tpay);
    const inner = head(k, 'Instant delivery', 'Delivered', 'instantly.', t) + stage(`<div style="position:relative;width:100%;height:100%">
      <div class="card buyc" id="by"><div class="pcv sm" style="background:linear-gradient(150deg,${C.berry},#0b2a20)"><span>${I.tree}</span></div><div class="byr"><div><div class="pnm l">Gift guide</div><div class="pdl">PDF download</div></div><span class="buy" id="bybtn">Buy</span></div></div>
      ${cursorEl('bycur', feed ? 760 : 720, feed ? 230 : 190)}
      <div class="card toast" id="tst"><span class="ok">${I.check}</span><div style="flex:1"><div class="tt">Paid. Download ready</div><div class="pb"><i id="tpb"></i></div></div></div>
      <div class="clockc" id="clk">${icon('clock')} Dec 24 · 11:58 pm</div></div>`);
    rise('#by', t, 0.5, 100);
    glide('bycur', tpay - 0.8, 240, 240, 0.6); press('#bycur', tpay - 0.12); press('#bybtn', tpay - 0.12);
    hide0('#tst', 1); ft('#tst', { opacity: 0, y: 80, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.45, ease: 'expo.out' }, tpay + 0.12);
    ft('#tpb', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'power2.inOut' }, tpay + 0.3);
    set('#bycur', { opacity: 0 }, tpay + 0.45);
    hide0('#clk', 1); ft('#clk', { opacity: 0, rotationX: -90 }, { opacity: 1, rotationX: 0, duration: 0.45, ease: 'back.out(1.6)' }, tev - 0.15);
    scene(s3, inner);
  }
  { const k = 3, t = s4.t; const inner = head(k, 'Your brand', 'Your name,', 'your brand.', t, { l2at: w('brand', t) - 0.1 }) + stage(stepsStage(k, t, 'yourstudio', [w('name', t), w('brand', t), w('three', t)])); scene(s4, inner); }
  priceScene(s5, 'Simple pricing', { html: `<div class="fine" id="fee5">+ 5% per sale + Stripe's card fee</div>`,
    run: (k, t) => { blurIn('#fee5', w('five', t) - 0.1, 0.4, 20); } });
  ctaScene(s6, 'Start today', 'Start selling', 'today.', 'yourstudio', 'Get started');
}

// ---------------- CSS ----------------
const SZ = feed ? 1.2 : 1; // feed: bigger cards, less empty space
const css = `
@font-face{font-family:'Sora';font-weight:800;src:url(data:font/woff2;base64,${sora(800)}) format('woff2')}
${[700, 900].map(x => `@font-face{font-family:'InterX';font-weight:${x};src:url(data:font/woff2;base64,${inter(x)}) format('woff2')}`).join('\n')}
#film{position:absolute;inset:0;overflow:hidden;font-family:InterX,sans-serif;color:#fff}
#film *{box-sizing:border-box}
#ground{position:absolute;inset:0;background:${C.bg}}
#glowA{position:absolute;left:-260px;top:${feed ? -200 : 160}px;width:1000px;height:800px;background:radial-gradient(closest-side,${C.gold}26,transparent)}
#glowB{position:absolute;right:-300px;top:${feed ? 640 : 860}px;width:1100px;height:900px;background:radial-gradient(closest-side,${C.berry}30,transparent)}
#garland{position:absolute;left:0;top:0}
#hills{position:absolute;left:0}
#snow{position:absolute;inset:0;pointer-events:none}
.fl{position:absolute;top:0;border-radius:50%;background:${C.snow};box-shadow:0 0 6px #fff8}
#side{position:absolute;left:30px;top:${H / 2}px;transform:translateY(-50%) rotate(-90deg);transform-origin:left top;font:700 17px/1 InterX;letter-spacing:.32em;color:${C.muted};opacity:.5;white-space:nowrap}
#foot{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.foot}px;display:flex;justify-content:space-between;font:700 25px/1 InterX;color:${C.muted};letter-spacing:.04em}
#foot b{color:${C.gold}}
#bar{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.foot + 40}px;height:6px;border-radius:9px;background:#ffffff1f}
#barfill{position:absolute;inset:0;background:${C.gold};transform-origin:left center;border-radius:9px}
#barstar{position:absolute;left:-17px;top:-14px;width:34px;height:34px;color:${C.gold};filter:drop-shadow(0 0 8px ${C.gold})}
#barstar svg{width:100%;height:100%}
#cam{position:absolute;inset:0;transform-origin:50% 45%}
#sweep{position:absolute;top:-10%;left:0;width:${Math.round(W * 0.45)}px;height:120%;background:linear-gradient(100deg,transparent,${C.gold2}30 45%,#fff5 50%,${C.gold2}30 55%,transparent);opacity:0;transform:skewX(-14deg);pointer-events:none}
.scn{position:absolute;inset:0}
.head{position:absolute;left:${L.px}px;right:${L.px}px;top:${L.head}px}
.kicker{font:800 29px/1 InterX;letter-spacing:.18em;text-transform:uppercase;color:${C.gold};display:flex;align-items:center;gap:16px}
.kicker:before{content:'';width:54px;height:5px;background:${C.gold};border-radius:3px}
h1{margin:20px 0 0;font-family:Sora,InterX,sans-serif;font-weight:800;font-size:${L.hs}px;line-height:1.02;letter-spacing:${HEAD === 'fraunces' ? '-.03em' : '-.045em'}}
h1 .l{display:block} h1 .a{color:${C.gold}} .w{display:inline-block}
.head.dark h1,.head.dark h1 .a,.head.dark .kicker{color:${C.ink}} .head.dark .kicker:before{background:${C.ink}}
.stage{zoom:${SZ};position:absolute;left:${L.px / SZ}px;right:${L.px / SZ}px;top:${L.stage / SZ}px;height:${L.stageH / SZ}px;display:flex;align-items:center;justify-content:center}
.card{background:${C.panel};border:3px solid ${C.line};border-radius:32px;box-shadow:0 30px 80px #000a}
.ic{display:inline-grid;place-items:center;width:1.1em;height:1.1em;vertical-align:-.18em}.ic svg{width:100%;height:100%}
.ic.gd{color:${C.gold}} .ic.rd{color:${C.berry}}
.am{color:${C.gold}} .mu{color:${C.muted}}
.cursor{position:absolute;width:64px;height:64px;z-index:5}.cursor svg{width:100%;height:100%;filter:drop-shadow(0 6px 8px #0009)}
.burst{position:absolute;left:50%;top:50%;width:0;height:0;z-index:6}
.burst i{position:absolute;left:-17px;top:-17px;width:34px;height:34px}.burst i svg{width:100%;height:100%}
/* phone page */
.phone{width:${feed ? 86 : 92}%;padding:26px 28px;border-radius:54px;position:relative;overflow:hidden}
.prof{display:flex;align-items:center;gap:22px;position:relative}
.av{width:78px;height:78px;border-radius:50%;flex:none;background:linear-gradient(135deg,${C.berry},${C.gold});display:grid;place-items:center;color:#fff}
.av.cafe{background:radial-gradient(circle at 50% 40%,#fff 0 18%,transparent 19%),linear-gradient(135deg,#8d5a3b,#c98e5a)}
.av.big{width:120px;height:120px}
.av.heart svg{width:44px;height:44px}
.nm{font:800 38px/1.1 Sora,InterX}.url{font:600 24px/1.4 InterX;color:${C.muted}}
.g2{display:grid;grid-template-columns:1.15fr 1fr;gap:16px;margin-top:20px}
.mini{background:#ffffff0d;border:3px solid ${C.line};border-radius:24px;padding:18px 20px}
.mt{font:800 26px/1 InterX;margin-bottom:12px;display:flex;gap:10px;align-items:center}
.hr{display:flex;justify-content:space-between;font:600 24px/1.55 InterX;color:${C.muted}} .hr b{color:#fff;font-weight:800} .hr b.rd{color:#ff7b8b}
.map{position:relative;overflow:hidden;padding:0;min-height:170px;background:#1b4a3a}
.streets{position:absolute;inset:0;background:linear-gradient(90deg,transparent 46%,#ffffff2a 46% 54%,transparent 54%),linear-gradient(0deg,transparent 30%,#ffffff22 30% 36%,transparent 36%),linear-gradient(35deg,transparent 60%,#ffffff1a 60% 64%,transparent 64%)}
.pinw{position:absolute;left:50%;top:22%;width:54px;height:54px;margin-left:-27px}.pinw svg{width:100%;height:100%;filter:drop-shadow(0 6px 6px #0008)}
.dir{position:absolute;left:12px;right:12px;bottom:12px;text-align:center;background:${C.snow};color:${C.ink};font:800 22px/1 InterX;padding:12px 0;border-radius:99px}
.photos{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:16px}
.ph{height:${feed ? 150 : 120}px;border-radius:20px;display:grid;place-items:center}.ph svg{width:62px;height:62px}
.ph.p0{background:linear-gradient(150deg,#8d5a3b,#3a2418)}.ph.p1{background:linear-gradient(150deg,#1f6b4a,#0b2a20)}.ph.p2{background:linear-gradient(150deg,#7a2433,#2a0d14)}
.bookbtn{margin-top:16px;text-align:center;background:${C.gold};color:${C.ink};font:900 32px/1 InterX;padding:22px 0;border-radius:99px;box-shadow:0 0 40px ${C.gold}55}
/* steps */
.step{display:flex;gap:26px;align-items:center;padding:24px 28px;margin-top:18px;border-radius:28px;background:#ffffff0a;border:3px solid ${C.line}}
.num{position:relative;flex:none;width:70px;height:70px}
.num i,.num b{position:absolute;inset:0;display:grid;place-items:center;border-radius:50%;font-style:normal}
.num i{border:3px solid ${C.muted}66;font:800 32px/1 InterX;color:${C.muted}}
.num b{background:${C.gold};color:${C.ink};padding:14px}.num b svg{width:100%;height:100%}
.st{display:block;font:800 44px/1.1 Sora,InterX}.ss{display:block;margin-top:8px;font:600 28px/1.25 InterX;color:${C.muted}}
.sw{display:inline-block;width:28px;height:28px;border-radius:8px;margin-left:8px;vertical-align:-5px}
.pubrow{display:flex;align-items:center;gap:18px}
.pub{display:inline-block;background:${C.gold};color:${C.ink};font:900 26px/1 InterX;padding:12px 24px;border-radius:99px}
.pub.big{font-size:34px;padding:20px 34px;margin-top:10px}
/* rush hook */
.shop{position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:${feed ? 70 : 30}px}
.strings{position:relative;width:420px;height:70px}.strings i{position:absolute;top:0;width:4px;height:84px;background:#cfd9d4}.strings i:first-child{left:60px;transform:rotate(14deg)}.strings i:last-child{right:60px;transform:rotate(-14deg)}
.sign{transform-origin:50% -70px;width:560px;padding:28px 0 26px;text-align:center;border-radius:28px;background:linear-gradient(180deg,#6b4a2d,#4d3320);border:6px solid #2b1c12;box-shadow:0 26px 60px #000b,inset 0 2px 0 #ffffff30}
.sgt{font:800 30px/1 InterX;letter-spacing:.24em;color:${C.gold2}}
.sgb{font:800 130px/1 Sora;color:#fff;letter-spacing:-.02em;margin:10px 0 6px;text-shadow:0 0 30px ${C.gold}88}
.sgs{font:700 28px/1 InterX;color:#f3dcc0}
.queue{display:flex;gap:16px;margin-top:46px}
.qp{position:relative;width:86px;height:86px;border-radius:50%;box-shadow:0 10px 24px #0008}
.qp i{position:absolute;left:8px;right:8px;bottom:-34px;height:46px;border-radius:40px 40px 10px 10px}
.busy{margin-top:58px;display:inline-flex;gap:12px;align-items:center;background:${C.berry};color:#fff;font:800 32px/1 InterX;padding:16px 28px;border-radius:99px;box-shadow:0 12px 30px #0008}
/* bio */
.bioc{width:${feed ? 86 : 92}%;padding:30px;position:relative}
.bt{display:flex;align-items:center;gap:34px}.bstats{display:flex;gap:26px;flex:1}.bstats div{flex:1;height:54px;border-radius:14px;background:#ffffff10;display:grid;place-items:center;font:700 20px/1 InterX;color:${C.muted}}
.bn{margin-top:20px;font:800 38px/1.1 Sora,InterX}.bb{font:600 28px/1.4 InterX;color:${C.muted}}
.lchip{margin-top:18px;display:inline-flex;gap:12px;align-items:center;background:#ffffff12;border:3px solid ${C.gold};color:#fff;font:800 32px/1 InterX;padding:16px 24px;border-radius:99px}
.visits{margin-top:22px;display:flex;align-items:center;gap:24px;background:#ffffff0a;border:3px solid ${C.line};border-radius:22px;padding:16px 22px}
.vt{font:800 28px/1.1 InterX}.vs{font:600 22px/1.3 InterX;color:${C.muted}}.spark{flex:1;height:80px}
.flyp{position:absolute;left:50%;top:52%;width:60px;height:60px;margin:-30px;border-radius:50%;box-shadow:0 6px 14px #0008}
/* price */
.pc{width:100%;text-align:center}
.price{font:800 ${feed ? 250 : 240}px/.9 Sora,InterX;letter-spacing:-.06em;color:${C.ink}}
.stamp{display:inline-block;margin-top:8px;font:900 50px/1 InterX;letter-spacing:.22em;color:${C.ink};border:7px solid ${C.ink};padding:10px 26px}
.toggle{margin:30px auto 0;width:88%;padding:22px 30px;display:flex;justify-content:space-between;align-items:center;background:${C.ink};border-color:${C.ink}}
.tt{font:800 38px/1.1 InterX}
.tg{position:relative;width:124px;height:64px;border-radius:99px;background:${C.green}}
.kn{position:absolute;top:7px;right:7px;width:50px;height:50px;border-radius:50%;background:#fff}
.dotg{width:30px;height:30px;border-radius:50%;background:${C.green};box-shadow:0 0 20px ${C.green}}
.fine{margin-top:26px;font:800 36px/1.3 InterX;color:${C.ink}}
/* CTA */
.urlbar{padding:30px 36px;text-align:left;border-color:${C.gold};font:800 48px/1 InterX}
.cta{display:inline-block;margin-top:46px;background:${C.gold};color:${C.ink};font:900 62px/1 InterX;padding:32px 70px;border-radius:99px}
.dom{margin-top:34px;font:800 44px/1 Sora,InterX;letter-spacing:.02em}
/* love */
.love .lband{position:absolute;left:0;right:0;top:0;height:104px;background:${C.berry}}
.love .prof{margin-top:16px}
.pol{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:20px}
.pz{height:${feed ? 150 : 112}px;border-radius:18px;border:6px solid #f4fbf7;display:grid;place-items:center;box-shadow:0 10px 24px #0008}.pz svg{width:64px;height:64px}
.note{margin-top:14px;background:#fff7e6;color:#4a2a12;font:700 28px/1.3 InterX;padding:14px 20px;border-radius:18px;transform:rotate(-1deg)}
.song{margin-top:16px;display:flex;gap:18px;align-items:center;background:#ffffff10;border:3px solid ${C.line};border-radius:22px;padding:14px 18px}
.pl{width:58px;height:58px;border-radius:50%;background:${C.gold};color:${C.ink};display:grid;place-items:center;padding:14px}.pl svg{width:100%;height:100%}
.snm{font:800 26px/1 InterX}.sbar{margin-top:10px;height:10px;border-radius:9px;background:#ffffff22;overflow:hidden}.sbar i{display:block;height:100%;background:${C.gold};transform-origin:left center}
.eq{display:flex;gap:6px;align-items:flex-end;height:46px}.eq i{width:9px;height:100%;background:${C.gold};border-radius:4px;transform-origin:bottom}
.duo{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:space-around}
.parcel{position:relative;width:${feed ? 320 : 300}px;height:${feed ? 320 : 300}px}.parcel svg{width:100%;height:100%;filter:drop-shadow(0 20px 30px #000a)}
.xline{position:absolute;left:-6%;top:47%;width:112%;height:22px;border-radius:11px;background:${C.berry};transform:rotate(38deg);transform-origin:center;box-shadow:0 4px 12px #0009}.xline.b{transform:rotate(-38deg)}
.mphone{position:relative;width:${feed ? 330 : 300}px;height:${feed ? 560 : 520}px;border-radius:48px;background:${C.panel};border:6px solid #e9f1ed;overflow:hidden;box-shadow:0 30px 70px #000b;padding:120px 26px 0}
.mphone .lband{position:absolute;left:0;right:0;top:0;height:96px;background:${C.berry}}
.mh{position:absolute;left:50%;top:50px;width:92px;height:92px;margin-left:-46px;border-radius:50%;background:${C.gold};color:${C.berry};padding:20px;border:5px solid ${C.panel}}.mh svg{width:100%;height:100%}
.ml{height:24px;border-radius:12px;background:#ffffff30;margin-top:46px}.ml.s{width:60%;margin:14px auto 0;background:#ffffff1c}
.mg{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:26px}.mg i{height:110px;border-radius:14px;background:linear-gradient(150deg,#1f6b4a,#7a2433)}
.swcol{display:flex;flex-direction:column;gap:20px;align-items:center}
.swb{width:86px;height:86px;border-radius:24px;border:5px solid #fff;box-shadow:0 10px 24px #0008}
.chat{width:100%;display:flex;flex-direction:column;gap:20px}
.bub{max-width:80%;font:700 34px/1.3 InterX;padding:22px 28px;border-radius:30px}
.bub.in{align-self:flex-start;background:#ffffff14;border-bottom-left-radius:8px}
.bub.out{align-self:flex-end;background:${C.gold};color:${C.ink};border-bottom-right-radius:8px;padding:14px}
.lprev{display:flex;gap:18px;align-items:center;background:#fff;border-radius:22px;padding:16px 24px 16px 16px}
.lpi{width:84px;height:84px;border-radius:18px;background:${C.berry};color:#fff;padding:20px}.lpi svg{width:100%;height:100%}
.lpt{font:800 32px/1.1 Sora,InterX}.lpu{font:700 24px/1.3 InterX;color:#3d5a4f}
.dlv{align-self:flex-end;font:700 24px/1 InterX;color:${C.muted};display:flex;gap:8px;align-items:center}.dlv .ic{color:${C.green}}
.nos{display:flex;gap:26px;justify-content:center;margin-top:24px}
.no{position:relative;width:240px;text-align:center}.no svg{width:120px;height:120px}
.no em{display:block;font:800 28px/1.2 InterX;font-style:normal;color:#fff;margin-top:8px}
.xl{position:absolute;left:50px;top:56px;width:140px;height:14px;border-radius:8px;background:${C.berry};transform:rotate(-30deg)}
/* gifts */
.cal{position:relative;width:${feed ? 86 : 92}%;padding:30px 30px 36px;border-radius:34px;background:${C.snow};color:${C.ink};box-shadow:0 30px 80px #000a}
.calh{font:900 34px/1 InterX;letter-spacing:.24em;color:${C.berry}}
.days{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:22px}
.dy{display:grid;place-items:center;height:${feed ? 104 : 92}px;border-radius:18px;font:800 40px/1 Sora,InterX;background:#0b2a2010}
.dy.xm{background:${C.berry};color:#fff}
.stampr{position:absolute;right:30px;top:96px;font:900 46px/1.05 InterX;letter-spacing:.06em;color:${C.berry};border:8px solid ${C.berry};padding:14px 22px;border-radius:14px;background:#fff9;text-align:center}
.opn{margin-top:26px;display:inline-flex;gap:12px;align-items:center;background:${C.gold};color:${C.ink};font:900 32px/1 InterX;padding:18px 28px;border-radius:99px;box-shadow:0 12px 30px #0006}
.fan{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;gap:0}
.prod{width:${feed ? 262 : 290}px;margin:0 -16px;background:${C.panel};border:3px solid ${C.line};border-radius:28px;padding:16px;box-shadow:0 26px 60px #000a}
.pcv{height:${feed ? 300 : 260}px;border-radius:20px;display:grid;place-items:center}.pcv span{width:120px;height:120px;color:${C.gold}}.pcv svg{width:100%;height:100%}
.pcv.sm{height:200px}
.pnm{margin-top:16px;font:800 30px/1.1 Sora,InterX}.pnm.l{margin-top:0;font-size:38px}
.pdl{margin-top:8px;font:700 22px/1 InterX;color:${C.gold};display:flex;gap:8px;align-items:center}
.buyc{position:absolute;left:0;right:${feed ? 140 : 120}px;top:0;padding:24px}
.byr{display:flex;justify-content:space-between;align-items:center;margin-top:20px}
.buy{background:${C.gold};color:${C.ink};font:900 36px/1 InterX;padding:20px 44px;border-radius:99px}
.toast{position:absolute;left:${feed ? 120 : 100}px;right:0;top:${feed ? 400 : 356}px;padding:26px;display:flex;gap:24px;align-items:center;border-color:${C.gold}}
.ok{flex:none;display:grid;place-items:center;width:72px;height:72px;border-radius:50%;background:${C.gold};color:${C.ink};padding:16px}.ok svg{width:100%;height:100%}
.pb{margin-top:16px;height:14px;border-radius:9px;background:${C.line};overflow:hidden}.pb i{display:block;height:100%;background:${C.gold};transform-origin:left center}
.clockc{position:absolute;left:0;top:${feed ? 560 : 500}px;display:inline-flex;gap:14px;align-items:center;background:${C.berry};color:#fff;font:900 36px/1 InterX;padding:18px 28px;border-radius:99px;box-shadow:0 12px 30px #0008;transform-origin:50% 0}
`;

const tlJs = `const tl = gsap.timeline({ paused: true });
const T=${r(TOTAL)},H=${H},FL=${J(FL)};
FL.forEach(([y0,v,sw,dx],k)=>{const s="#fl"+k,d1=(H+20-y0)/v,dl=(H+40)/v,n=Math.ceil(Math.max(0,T-d1)/dl);tl.fromTo(s,{y:y0},{y:H+20,duration:d1,ease:"none",immediateRender:true},0);if(n>0)tl.fromTo(s,{y:-20},{y:H+20,duration:dl,ease:"none",repeat:n-1,immediateRender:false},d1);tl.fromTo(s,{x:0},{x:dx,duration:sw,ease:"sine.inOut",yoyo:true,repeat:Math.ceil(T/sw),immediateRender:true},0);});
${ops.join('\n')}
tl.add(()=>{}, ${r(TOTAL)});
window.__timelines = window.__timelines || {};
tl.progress(1, true); tl.progress(0, true);
window.__timelines["main"] = tl;`;
const markup = `<div id="film" class="clip" data-start="0" data-duration="${r(TOTAL)}" data-track-index="0">${html}<div id="cam">${body}</div><div id="sweep"></div></div>
<script>${gsapSrc}</script>
<script>${tlJs}</script>`;

const frames = Math.round(TOTAL * FPS);
const m = {
  schemaVersion: '0.2',
  projectId: `levuche-xmas-${AD}-${FMT}`,
  title: ad.title,
  brief: { title: ad.title, goal: 'Claim a Levuche page at levuche.com before Christmas', language: 'en', targetSeconds: TOTAL, platform: feed ? 'facebook-feed' : 'instagram-reels' },
  theme: { base: 'midnight', tokens: { colors: { background: C.bg, surface: C.panel, text: '#FFFFFF', mutedText: C.muted, accent: C.gold, accent2: C.berry } } },
  output: { width: W, height: H, fps: FPS, format: 'mp4' },
  scenes: [{ id: 'film', engine: 'hyperframes', durationFrames: frames, css, html: markup }],
};
if (opt('voice') || opt('music')) {
  m.assets = []; m.audio = { loudness: 'social' };
  if (opt('voice')) { m.assets.push({ id: 'voice', uri: opt('voice'), mediaType: 'audio', license: { name: 'ElevenLabs text to speech', source: 'elevenlabs', redistributable: false } }); m.audio.voice = { asset: 'voice', provider: 'elevenlabs', startFrame: 0, voiceId: 'cgSgspJ2msm6clMCkdW9', words: words.map(x => ({ text: x.t, start: x.s, end: x.e })) }; }
  if (opt('music')) { m.assets.push({ id: 'music', uri: opt('music'), mediaType: 'audio', license: { name: 'Eleven Music', source: 'elevenlabs', redistributable: false } }); m.audio.music = { asset: 'music', volume: 0.5, fadeInSeconds: 0.2, fadeOutSeconds: 1.2, ducking: { depthDb: 16 } }; }
  m.captions = { mode: 'sidecar', language: 'en', highlight: 'word' };
}
writeFileSync(OUT, JSON.stringify(m, null, 2));
writeFileSync(OUT.replace(/\.json$/, '.times.json'), JSON.stringify({ total: TOTAL, scenes: ad.scenes.map(x => ({ id: x.id, t: +x.t.toFixed(3), end: +x.end.toFixed(3), voice: x.voice })) }, null, 1));
console.log(`wrote ${OUT}: ${AD}/${FMT} ${W}x${H}, ${TOTAL.toFixed(2)} s, ${frames} frames, ${ops.length} ops, scenes at ${ad.scenes.map(s => s.t.toFixed(2)).join(' ')}`);
