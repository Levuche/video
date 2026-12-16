#!/usr/bin/env node
// Builds RenderWeld v0.2 manifests from a storyboard.
//
//   node scripts/build-manifest.mjs work/<slug>/storyboard.json [--words work/<slug>/words.json] [--out <dir>]
//
// One manifest per format group (tall 9:16, feed 4:5 and 1:1, wide 16:9),
// because captions sit in a different place in each group. Formats of the
// same group become output variants of one project. Writes:
//   <out>/<group>.json   one manifest per group
//   <out>/index.json     which project and variant makes which preset
// No dependencies: Node 22 or later.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');

function fail(msg) {
  console.error(`build-manifest: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { storyboard: null, words: null, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--words') args.words = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '-h' || a === '--help') {
      console.log('usage: node scripts/build-manifest.mjs <storyboard.json> [--words <words.json>] [--out <dir>]');
      process.exit(0);
    } else if (!args.storyboard) args.storyboard = a;
    else fail(`unexpected argument ${a}`);
  }
  if (!args.storyboard) fail('give the storyboard file, e.g. work/my-topic/storyboard.json');
  return args;
}

const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch (e) {
    fail(`cannot read ${p}: ${e.message}`);
  }
};

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// *word* marks a highlighted word (accent colour). Everything else is escaped.
function inline(s) {
  return esc(s).replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>');
}

// Headline whose words pop in one after another.
function popWords(text, start = 0.1, step = 0.12) {
  const parts = String(text).split(/\s+/).filter(Boolean);
  return parts
    .map((w, i) => `<span class="w pop" style="--d:${(start + i * step).toFixed(2)}">${inline(w)}</span>`)
    .join(' ');
}

// typeText: one span per character. Highlight marks are dropped here (type looks cleaner plain).
function typeChars(text) {
  const chars = [...String(text).replace(/\*/g, '')];
  return chars
    .map((c, i) => (c === ' ' ? ' ' : `<span class="ch" style="--i:${i}">${esc(c)}</span>`))
    .join('');
}

const SCENE_TYPES = ['hook', 'statement', 'typed', 'list', 'stat', 'cta', 'raw'];

function sceneBody(s) {
  const kicker = s.kicker ? `<span class="kicker show" style="--d:0">${esc(s.kicker)}</span>` : '';
  switch (s.type) {
    case 'hook':
      return `<div class="stage">${kicker}<h1 class="headline" data-rf-fit>${popWords(s.text)}</h1>${
        s.sub ? `<p class="sub show" style="--d:${(0.3 + 0.12 * String(s.text).split(/\s+/).length).toFixed(2)}">${inline(s.sub)}</p>` : ''
      }</div>`;
    case 'statement':
      return `<div class="stage">${kicker}<h1 class="headline show" data-rf-fit style="--d:0.1">${inline(s.text)}</h1>${
        s.sub ? `<p class="sub show" style="--d:0.45">${inline(s.sub)}</p>` : ''
      }</div>`;
    case 'typed': {
      const cps = Number(s.cps ?? 0.045);
      const n = [...String(s.text).replace(/\*/g, '')].length;
      return `<div class="stage">${kicker}<h1 class="headline type" data-rf-fit style="--d:0.15;--cps:${cps}s">${typeChars(s.text)}<span class="caret"></span></h1>${
        s.sub ? `<p class="sub show" style="--d:${(0.3 + n * cps).toFixed(2)}">${inline(s.sub)}</p>` : ''
      }</div>`;
    }
    case 'list': {
      const items = (s.items ?? []).map(
        (it, i) => `<li class="show" style="--d:${(0.45 + i * 0.35).toFixed(2)}"><span class="dot pop" style="--d:${(0.45 + i * 0.35).toFixed(2)}"></span><span>${inline(it)}</span></li>`
      );
      return `<div class="stage">${kicker}<h1 class="headline show" data-rf-fit style="--d:0.05">${inline(s.title ?? '')}</h1><ul class="list">${items.join('')}</ul></div>`;
    }
    case 'stat':
      return `<div class="stage center">${kicker}<p class="stat pop" style="--d:0.1">${esc(s.value)}</p><h1 class="headline show" data-rf-fit style="--d:0.45">${inline(s.label ?? '')}</h1>${
        s.sub ? `<p class="sub show" style="--d:0.75">${inline(s.sub)}</p>` : ''
      }</div>`;
    case 'cta':
      return `<div class="stage center">${kicker}<h1 class="headline show" data-rf-fit style="--d:0.05">${inline(s.text)}</h1><span class="button pop" style="--d:0.5">${esc(s.button ?? 'Learn more')}</span>${
        s.url ? `<span class="url show" style="--d:0.8">${esc(s.url)}</span>` : ''
      }</div>`;
    default:
      fail(`scene "${s.id}": unknown type "${s.type}" (use ${SCENE_TYPES.join(', ')})`);
  }
}

function sceneHtml(s, { t0, dur, cap, first, last }) {
  const cls = ['scene', first ? 'first' : '', last ? 'last' : ''].filter(Boolean).join(' ');
  return `<div class="${cls}" style="--t0:${t0.toFixed(3)};--dur:${dur.toFixed(3)};--cap:${cap}"><div class="glow a"></div><div class="glow b"></div><div class="dots"></div>${sceneBody(s)}</div>`;
}

// Word timings: generate_voice returns { word, start, end }; scripts/alignment-to-words.mjs and the manifest use { text, start, end }.
function loadWords(p) {
  const raw = readJson(p);
  const list = Array.isArray(raw) ? raw : raw.words;
  if (!Array.isArray(list) || !list.length) fail(`${p} has no words`);
  return list.map((w, i) => {
    const text = w.text ?? w.word;
    if (typeof text !== 'string' || typeof w.start !== 'number' || typeof w.end !== 'number') fail(`${p}: word ${i} needs text (or word), start and end`);
    return { text: text.trim(), start: w.start, end: w.end };
  });
}

const tokens = (s) => String(s ?? '').replace(/\*/g, '').split(/\s+/).filter(Boolean);

// Scene start and length in frames: from voice word timings when given, else from each scene's seconds.
function timeline(scenes, fps, words, endPad) {
  const out = [];
  if (!words) {
    let f = 0;
    for (const s of scenes) {
      if (!(Number(s.seconds) > 0)) fail(`scene "${s.id}" needs "seconds" (or build with --words after the voice exists)`);
      const n = Math.max(3, Math.round(s.seconds * fps));
      out.push({ start: f, frames: n });
      f += n;
    }
    return out;
  }
  const voiced = scenes.map((s) => tokens(s.voice).length > 0);
  const lastVoiced = voiced.lastIndexOf(true);
  if (lastVoiced < 0) fail('--words given but no scene has a "voice" line');
  if (voiced.slice(0, lastVoiced).some((v) => !v)) fail('with --words, scenes without a voice line can only come after the last voiced scene (end cards)');
  const expected = scenes.reduce((n, s) => n + tokens(s.voice).length, 0);
  if (expected !== words.length) {
    console.warn(`build-manifest: warning: the scenes' voice lines have ${expected} words and the timings ${words.length}; scene cuts may drift. Keep each scene's "voice" exactly as the text sent to ElevenLabs.`);
  }
  const lead = 0.12; // the picture changes a moment before the words that go with it
  const starts = [];
  let w = 0;
  for (let i = 0; i <= lastVoiced; i++) {
    const first = words[Math.min(w, words.length - 1)];
    starts.push(i === 0 ? 0 : Math.max(0, first.start - lead));
    w += tokens(scenes[i].voice).length;
  }
  const voiceEnd = words[words.length - 1].end + endPad;
  let prev = 0;
  for (let i = 0; i <= lastVoiced; i++) {
    const startF = Math.round(starts[i] * fps);
    const endF = i < lastVoiced ? Math.round(starts[i + 1] * fps) : Math.round(voiceEnd * fps);
    const frames = Math.max(3, endF - Math.max(startF, prev));
    out.push({ start: Math.max(startF, prev), frames });
    prev = out[i].start + frames;
  }
  for (let i = lastVoiced + 1; i < scenes.length; i++) {
    const s = scenes[i];
    if (!(Number(s.seconds) > 0)) fail(`end card "${s.id}" needs "seconds"`);
    const n = Math.max(3, Math.round(s.seconds * fps));
    out.push({ start: prev, frames: n });
    prev += n;
  }
  return out;
}

const WORD_PILLS = {
  fontScale: 0.055,
  weight: 800,
  color: '#ffffff',
  background: '#000000',
  backgroundOpacity: 0.55,
  boxRadius: 0.5,
  boxPadding: { x: 0.38, y: 0.18 },
  highlightStyle: 'box',
  highlightTextColor: '#111111',
  entry: 'pop',
  entryMs: 160,
  maxWordsPerCue: 3,
  minCueSeconds: 0.4,
};

// RenderWeld 1.0.0 (manifest v0.2) accepts only these caption style keys.
// Set "captions": { "style": "basic" } in the storyboard to emit only them.
const BASIC_CAPTION_KEYS = ['background', 'backgroundOpacity', 'color', 'fontFamily', 'fontScale', 'highlightColor', 'outline', 'position', 'weight'];

function captionStyle(sb, theme, g) {
  const full = { ...WORD_PILLS, highlightColor: theme.tokens.colors.accent, ...(g.captionRegion ? { region: g.captionRegion, position: 'center' } : { position: 'bottom' }) };
  if (sb.captions?.style !== 'basic') return full;
  return Object.fromEntries(Object.entries(full).filter(([k]) => BASIC_CAPTION_KEYS.includes(k)));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const sb = readJson(args.storyboard);
  const presetsFile = readJson(join(repo, 'formats', 'presets.json'));
  const { presets, groups, aliases } = presetsFile;

  if (!/^[a-z0-9][a-z0-9-]{0,50}$/.test(sb.slug ?? '')) fail('"slug" must be lowercase letters, digits and dashes, at most 51 characters');
  if (!sb.title) fail('"title" is required');
  if (!Array.isArray(sb.scenes) || !sb.scenes.length) fail('"scenes" needs at least one scene');
  const fps = sb.fps ?? 30;
  const formats = (sb.formats ?? []).map((f) => aliases[f] ?? f);
  if (!formats.length) fail(`"formats" is empty; pick from ${Object.keys(presets).join(', ')}`);
  for (const f of formats) if (!presets[f]) fail(`unknown format "${f}"; pick from ${Object.keys(presets).join(', ')}`);

  const ids = new Set();
  sb.scenes.forEach((s, i) => {
    s.id = s.id ?? `s${i + 1}`;
    if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(s.id)) fail(`scene id "${s.id}" must be lowercase letters, digits and dashes`);
    if (ids.has(s.id)) fail(`duplicate scene id "${s.id}"`);
    ids.add(s.id);
    if (!SCENE_TYPES.includes(s.type)) fail(`scene "${s.id}": unknown type "${s.type}" (use ${SCENE_TYPES.join(', ')})`);
  });

  const words = args.words ? loadWords(args.words) : null;
  const times = timeline(sb.scenes, fps, words, Number(sb.endPadSeconds ?? 0.6));
  const totalFrames = times.reduce((n, t) => n + t.frames, 0);
  const totalSeconds = totalFrames / fps;
  for (const f of formats) {
    const max = presets[f].seconds.max;
    if (totalSeconds > max) console.warn(`build-manifest: warning: ${totalSeconds.toFixed(1)} s is longer than ${max} s for ${f} (${presets[f].seconds.maxNote})`);
  }
  if (totalSeconds > 180) console.warn('build-manifest: warning: over 180 s, which a default RenderWeld server refuses (limits.maxRenderSeconds)');

  const css = readFileSync(join(repo, 'templates', 'reel-style', 'base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n');
  const style = sb.style ?? {};
  const theme = {
    base: 'midnight',
    tokens: {
      colors: {
        background: style.background ?? '#0b0b0f',
        surface: style.surface ?? '#17171f',
        text: style.text ?? '#ffffff',
        mutedText: style.mutedText ?? '#b9b9c8',
        accent: style.accent ?? '#ff7a1a',
        accent2: style.accent2 ?? '#ffb04a',
      },
      fontFamily: style.fontFamily ?? 'Inter, Noto Sans, DejaVu Sans, sans-serif',
      headingWeight: 900,
    },
  };
  // Captions come from the voice's word timings, or from scenes' "caption" text when there is no voice.
  const hasCaptionSource = Boolean(sb.audio?.voice?.uri) || sb.scenes.some((s) => s.caption);
  const captionsOn = (sb.captions?.mode ?? 'burned') !== 'off' && hasCaptionSource;

  // Audio assets: store ids from generate_voice / POST /v1/assets, shared across the workspace.
  const assets = [];
  const audio = { loudness: 'social' };
  const a = sb.audio ?? {};
  const assetUri = (u, what) => {
    if (!/^asset:\/\/ast-[0-9a-f]{16}$/.test(u ?? '')) fail(`${what}.uri must be an asset://ast-<16 hex> id from RenderWeld`);
    return u;
  };
  if (a.voice?.uri) {
    assets.push({ id: 'voice', uri: assetUri(a.voice.uri, 'audio.voice'), mediaType: 'audio', license: a.voice.license ?? { name: 'ElevenLabs text to speech', source: 'elevenlabs', redistributable: false } });
    audio.voice = { asset: 'voice', provider: 'elevenlabs', startFrame: 0, ...(words ? { words } : {}) };
    if (a.voice.voiceId) audio.voice.voiceId = a.voice.voiceId;
  }
  if (a.music?.uri) {
    assets.push({ id: 'music', uri: assetUri(a.music.uri, 'audio.music'), mediaType: 'audio', license: a.music.license ?? { name: 'Eleven Music', source: 'elevenlabs', redistributable: false } });
    audio.music = {
      asset: 'music',
      volume: a.music.volume ?? 0.55,
      fadeInSeconds: 0.25,
      fadeOutSeconds: 1,
      ducking: audio.voice ? { depthDb: a.music.duckDb ?? 18 } : false,
      ...(a.sfx?.length ? { sfxDucking: { depthDb: 8 } } : {}),
    };
  }
  if (Array.isArray(a.sfx) && a.sfx.length) {
    audio.sfx = a.sfx.map((cue, i) => {
      const id = `sfx-${i + 1}`;
      assets.push({ id, uri: assetUri(cue.uri, `audio.sfx[${i}]`), mediaType: 'audio', license: cue.license ?? { name: 'ElevenLabs sound effects', source: 'elevenlabs', redistributable: false } });
      const si = sb.scenes.findIndex((s) => s.id === cue.scene);
      if (si < 0) fail(`audio.sfx[${i}].scene "${cue.scene}" is not a scene id`);
      return { asset: id, atFrame: times[si].start + Math.round((cue.at ?? 0) * fps), volume: cue.volume ?? 0.8 };
    });
  }

  // Group formats; same size in a group = one render.
  const byGroup = new Map();
  for (const f of formats) {
    const p = presets[f];
    if (!byGroup.has(p.group)) byGroup.set(p.group, new Map());
    const sizes = byGroup.get(p.group);
    const key = `${p.width}x${p.height}`;
    if (!sizes.has(key)) sizes.set(key, []);
    sizes.get(key).push(f);
  }

  const outDir = args.out ?? join(dirname(args.storyboard), 'manifests');
  mkdirSync(outDir, { recursive: true });
  const index = { slug: sb.slug, seconds: Number(totalSeconds.toFixed(2)), frames: totalFrames, fps, projects: [] };

  for (const [group, sizes] of byGroup) {
    const g = groups[group];
    const cap = captionsOn ? g.contentBottomReserve : 0;
    const sizeList = [...sizes.entries()];
    const [firstKey, firstPresets] = sizeList[0];
    const p0 = presets[firstPresets[0]];
    const scenes = sb.scenes.map((s, i) => {
      const t = times[i];
      const base = {
        id: s.id,
        durationFrames: t.frames,
        ...(i > 0 && sb.transitions !== 'cut' ? { transitionIn: { type: 'crossfade', durationFrames: Math.min(6, t.frames - 1, times[i - 1].frames - 1) } } : {}),
        ...(s.notes ? { notes: String(s.notes).slice(0, 2000) } : {}),
      };
      if (s.type === 'raw') {
        if (!s.scene || typeof s.scene !== 'object') fail(`raw scene "${s.id}" needs a "scene" object (a RenderWeld scene)`);
        const { id, durationSeconds, durationFrames, ...rest } = s.scene;
        return { ...rest, ...base };
      }
      const html = sceneHtml(s, {
        t0: t.start / fps,
        dur: t.frames / fps,
        cap,
        first: i === 0,
        last: i === sb.scenes.length - 1,
      });
      return { ...base, engine: 'html', html, css };
    });

    const manifest = {
      schemaVersion: '0.2',
      projectId: `${sb.slug}-${group}`,
      title: String(sb.title).slice(0, 120),
      brief: {
        title: String(sb.title).slice(0, 120),
        ...(sb.goal ? { goal: String(sb.goal).slice(0, 2000) } : {}),
        ...(sb.audience ? { audience: String(sb.audience).slice(0, 500) } : {}),
        language: sb.language ?? 'en',
        targetSeconds: Number(totalSeconds.toFixed(2)),
        platform: p0.rwPlatform,
      },
      theme,
      output: { width: p0.width, height: p0.height, fps, format: 'mp4' },
      ...(sizeList.length > 1
        ? {
            variants: sizeList.map(([key, list]) => ({
              id: `v${key}`,
              width: presets[list[0]].width,
              height: presets[list[0]].height,
              platform: presets[list[0]].rwPlatform,
            })),
          }
        : {}),
      scenes,
      ...(assets.length ? { assets } : {}),
      audio,
      captions: captionsOn
        ? {
            mode: 'burned',
            language: sb.language ?? 'en',
            highlight: 'word',
            style: captionStyle(sb, theme, g),
          }
        : { mode: 'off' },
    };
    if (!audio.voice && captionsOn) {
      // No voice: captions come from each scene's on-screen text.
      manifest.scenes.forEach((sc, i) => {
        const s = sb.scenes[i];
        const text = s.caption ?? null;
        if (text) sc.captions = { text: String(text).slice(0, 500) };
      });
    }

    const file = join(outDir, `${group}.json`);
    writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
    index.projects.push({
      group,
      projectId: manifest.projectId,
      file: basename(file),
      renders: sizeList.map(([key, list]) => ({ variant: sizeList.length > 1 ? `v${key}` : null, size: key, presets: list })),
    });
    console.log(`wrote ${file}  (${manifest.projectId}: ${sizeList.map(([k, l]) => `${k} for ${l.join(', ')}`).join('; ')})`);
  }
  writeFileSync(join(outDir, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`total ${totalSeconds.toFixed(2)} s, ${totalFrames} frames at ${fps} fps, ${sb.scenes.length} scenes`);
}

main();
