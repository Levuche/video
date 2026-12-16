#!/usr/bin/env node
// Turns an ElevenLabs "with-timestamps" response into word timings.
//
//   node scripts/alignment-to-words.mjs work/<slug>/voice.json > work/<slug>/words.json
//
// Input: the JSON body of POST /v1/text-to-speech/{voice_id}/with-timestamps
// (it has `alignment` and `normalized_alignment`, each with characters,
// character_start_times_seconds and character_end_times_seconds), or just
// the alignment object. Output: [{ "text", "start", "end" }] in seconds,
// one entry per space-separated word, the shape RenderWeld's voice.words takes.
// It also writes voice.mp3 next to the input when audio_base64 is present.
// No dependencies: Node 22 or later.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/alignment-to-words.mjs <voice.json> > words.json');
  process.exit(1);
}
const body = JSON.parse(readFileSync(file, 'utf8'));
// The plain alignment follows the text as written, so the words match the script.
const al = body.alignment ?? body.normalized_alignment ?? body;
const chars = al.characters;
const starts = al.character_start_times_seconds;
const ends = al.character_end_times_seconds;
if (!Array.isArray(chars) || chars.length !== starts?.length || chars.length !== ends?.length) {
  console.error('alignment-to-words: expected characters, character_start_times_seconds and character_end_times_seconds of equal length');
  process.exit(1);
}

const words = [];
let cur = null;
for (let i = 0; i < chars.length; i++) {
  const c = chars[i];
  if (/\s/.test(c)) {
    if (cur) words.push(cur);
    cur = null;
    continue;
  }
  if (!cur) cur = { text: '', start: starts[i], end: ends[i] };
  cur.text += c;
  cur.end = ends[i];
}
if (cur) words.push(cur);

const round = (n) => Math.round(n * 1000) / 1000;
const out = words
  .map((w) => ({ text: w.text.slice(0, 100), start: round(w.start), end: round(Math.max(w.end, w.start + 0.01)) }))
  .filter((w) => w.text.length > 0);

if (typeof body.audio_base64 === 'string') {
  const mp3 = join(dirname(file), 'voice.mp3');
  writeFileSync(mp3, Buffer.from(body.audio_base64, 'base64'));
  console.error(`wrote ${mp3}`);
}
process.stdout.write(JSON.stringify(out, null, 2) + '\n');
console.error(`${out.length} words, ${out.length ? out[out.length - 1].end.toFixed(2) : 0} s`);
