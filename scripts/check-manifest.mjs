#!/usr/bin/env node
// Offline checks of the manifests that build-manifest.mjs wrote, before any
// upload, paid call or render. It catches the mistakes RenderWeld would refuse,
// so you find them without a server. RenderWeld's own plan_render is still
// the final check.
//
//   node scripts/check-manifest.mjs work/<slug>/manifests
//   node scripts/check-manifest.mjs work/<slug>/manifests/tall.json
//
// Exit code 0 when every file passes, 1 otherwise. No dependencies.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;
const ASSET = /^asset:\/\/ast-[0-9a-f]{16}$/;
const MAX_HTML_SECONDS = 60;
const MAX_RENDER_SECONDS = 180;
const MAX_CODE_BYTES = 256 * 1024;

const target = process.argv[2];
if (!target) {
  console.error('usage: node scripts/check-manifest.mjs <manifest.json | manifests folder>');
  process.exit(1);
}
const files = statSync(target).isDirectory()
  ? readdirSync(target).filter((f) => f.endsWith('.json') && f !== 'index.json').map((f) => join(target, f))
  : [target];
if (!files.length) {
  console.error(`no manifests in ${target}`);
  process.exit(1);
}

let failed = 0;
for (const file of files) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  let m;
  try {
    m = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    console.log(`FAIL ${file}: not JSON (${e.message})`);
    failed++;
    continue;
  }

  if (m.schemaVersion !== '0.2') err('schemaVersion must be "0.2"');
  if (!SLUG.test(m.projectId ?? '')) err('projectId must be lowercase letters, digits and dashes (at most 63)');
  if (!m.title) err('title is required');
  const o = m.output ?? {};
  const fps = o.fps;
  if (![24, 25, 30, 60].includes(fps)) err(`output.fps ${fps} is unusual; the reel style is made for 30`);
  const even = (n) => Number.isInteger(n) && n > 0 && n % 2 === 0;
  if (!even(o.width) || !even(o.height)) err('output.width and output.height must be positive even numbers');
  if (o.format && o.format !== 'mp4') err('output.format should be mp4');

  if (m.variants !== undefined) {
    if (!Array.isArray(m.variants) || m.variants.length < 1 || m.variants.length > 8) err('variants must have 1 to 8 entries');
    const vids = new Set();
    for (const v of m.variants ?? []) {
      if (!SLUG.test(v.id ?? '')) err(`variant id "${v.id}" is not a slug`);
      if (vids.has(v.id)) err(`duplicate variant id "${v.id}"`);
      vids.add(v.id);
      if (!even(v.width) || !even(v.height)) err(`variant ${v.id}: width and height must be even`);
    }
  }

  const scenes = Array.isArray(m.scenes) ? m.scenes : [];
  if (!scenes.length) err('scenes is empty');
  const sids = new Set();
  let frames = 0;
  scenes.forEach((s, i) => {
    const where = `scene ${i + 1} "${s.id}"`;
    if (!SLUG.test(s.id ?? '')) err(`${where}: id is not a slug`);
    if (sids.has(s.id)) err(`${where}: duplicate id`);
    sids.add(s.id);
    const hasF = s.durationFrames !== undefined;
    const hasS = s.durationSeconds !== undefined;
    if (hasF === hasS) err(`${where}: give exactly one of durationFrames or durationSeconds`);
    const f = hasF ? s.durationFrames : Math.round((s.durationSeconds ?? 0) * fps);
    if (!Number.isInteger(f) || f < 3) err(`${where}: needs at least 3 frames`);
    frames += f;
    if (s.engine === 'html') {
      if (f / fps > MAX_HTML_SECONDS) err(`${where}: an html scene can last at most ${MAX_HTML_SECONDS} s`);
      const code = `${s.html ?? ''}${s.css ?? ''}`;
      if (Buffer.byteLength(code) > MAX_CODE_BYTES) err(`${where}: html and css together are over 256 KB`);
      if (/<script\b/i.test(code)) err(`${where}: <script> is blocked by RenderWeld (animate with CSS only)`);
      if (/\son[a-z]+\s*=/i.test(s.html ?? '')) err(`${where}: inline event handlers do nothing (no scripts run)`);
      if (/(?:src|href)\s*=\s*["']?\s*(?:https?:)?\/\//i.test(code) || /url\(\s*["']?\s*(?:https?:)?\/\//i.test(code) || /@import/i.test(code)) {
        err(`${where}: external URLs and @import are not loaded; upload files as assets instead`);
      }
    }
    if (s.transitionIn) {
      if (i === 0 && s.transitionIn.type !== 'cut') err(`${where}: the first scene can only use a cut`);
      const d = s.transitionIn.durationFrames ?? 0;
      if (s.transitionIn.type !== 'cut' && (d >= f || (i > 0 && d >= (scenes[i - 1].durationFrames ?? 0)))) {
        err(`${where}: transition must be shorter than this scene and the one before`);
      }
    }
  });
  const seconds = frames / (fps || 30);
  if (seconds > MAX_RENDER_SECONDS) err(`${seconds.toFixed(1)} s is over the default render limit of ${MAX_RENDER_SECONDS} s`);

  const assetIds = new Set();
  for (const a of m.assets ?? []) {
    if (!SLUG.test(a.id ?? '')) err(`asset id "${a.id}" is not a slug`);
    if (!ASSET.test(a.uri ?? '')) err(`asset "${a.id}": uri must be asset://ast-<16 hex> from RenderWeld`);
    if (!a.license) warnings.push(`asset "${a.id}" has no licence note`);
    else if (!a.license.name || typeof a.license.redistributable !== 'boolean') err(`asset "${a.id}": license needs name and redistributable (true or false)`);
    assetIds.add(a.id);
  }
  const au = m.audio ?? {};
  const needAsset = (id, what) => {
    if (id && !assetIds.has(id)) err(`${what} uses asset "${id}" that is not in assets`);
  };
  needAsset(au.voice?.asset, 'audio.voice');
  needAsset(au.music?.asset, 'audio.music');
  for (const [i, c] of (au.sfx ?? []).entries()) {
    needAsset(c.asset, `audio.sfx[${i}]`);
    if (!Number.isInteger(c.atFrame) || c.atFrame < 0 || c.atFrame >= frames) err(`audio.sfx[${i}].atFrame ${c.atFrame} is outside the video`);
  }
  if ((au.sfx ?? []).length > 50) err('at most 50 sound effects');
  if (au.music && (au.music.volume < 0 || au.music.volume > 1)) err('audio.music.volume must be 0 to 1');
  const words = au.voice?.words ?? [];
  let prev = -1;
  for (const [i, w] of words.entries()) {
    if (typeof w.text !== 'string' || !w.text || w.text.length > 100) err(`audio.voice.words[${i}] needs text of 1 to 100 characters`);
    if (!(w.end >= w.start) || w.start < prev - 0.001) err(`audio.voice.words[${i}] timings go backwards`);
    prev = w.start;
  }
  if (words.length && words[words.length - 1].end > seconds + 0.05) err(`the voice runs ${words[words.length - 1].end.toFixed(2)} s, past the end of the video (${seconds.toFixed(2)} s)`);
  if (!au.voice) warnings.push('no voice track yet (fine for a silent draft)');

  const cap = m.captions ?? {};
  if (cap.mode && !['off', 'burned', 'sidecar', 'both'].includes(cap.mode)) err('captions.mode must be off, burned, sidecar or both');
  const r = cap.style?.region;
  if (r && (r.x + r.width > 1 || r.y + r.height > 1)) err('captions.style.region must lie inside the frame');
  if (r && o.height / o.width >= 1.6 && r.y + r.height > 0.65) warnings.push('caption band reaches the bottom 35% of a tall frame, where Reels and Shorts buttons sit');

  const status = errors.length ? 'FAIL' : 'ok  ';
  console.log(`${status} ${file}  ${o.width}x${o.height}${m.variants ? ` +${m.variants.length} variants` : ''}, ${scenes.length} scenes, ${seconds.toFixed(2)} s`);
  for (const e of errors) console.log(`     error: ${e}`);
  for (const w of warnings) console.log(`     note: ${w}`);
  if (errors.length) failed++;
}
process.exit(failed ? 1 : 0);
