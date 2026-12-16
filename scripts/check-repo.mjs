#!/usr/bin/env node
// Checks the repository itself: skills, guides, presets, the example and that
// no key or video slipped in. CI runs it on every pull request (npm run check);
// run it yourself before you push. No dependencies, no network, no keys.

import { readFileSync, readdirSync, statSync, existsSync, lstatSync, realpathSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const bad = (where, msg) => problems.push(`${where}: ${msg}`);
const rel = (p) => relative(repo, p) || '.';

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules' || name === 'work' || name === 'output') continue;
    const p = join(dir, name);
    const st = lstatSync(p);
    if (st.isSymbolicLink()) out.push(p);
    else if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const files = walk(repo);

// 1. Skills follow the Agent Skills format (agentskills.io).
const skillsDir = join(repo, 'skills');
const skillNames = readdirSync(skillsDir).filter((n) => statSync(join(skillsDir, n)).isDirectory());
// RenderWeld's built-in skills: same names would confuse an agent that has both.
const RENDERWELD_SKILLS = new Set(['video-brief', 'script-timing', 'layout-and-type', 'motion-design', 'camera-language', 'physical-plausibility', 'sound-and-mix', 'voice-over', 'captions-and-accessibility', 'av-sync', 'brand-consistency', 'review-and-qa']);
for (const name of skillNames) {
  const file = join(skillsDir, name, 'SKILL.md');
  const where = rel(file);
  if (!existsSync(file)) {
    bad(`skills/${name}`, 'has no SKILL.md');
    continue;
  }
  const text = readFileSync(file, 'utf8');
  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) {
    bad(where, 'must start with YAML front matter between --- lines');
    continue;
  }
  const fields = Object.fromEntries(
    fm[1].split('\n').filter((l) => /^[a-z-]+:/.test(l)).map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()])
  );
  if (fields.name !== name) bad(where, `name "${fields.name}" must equal the folder name "${name}"`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) bad(where, 'name must be 1 to 64 lowercase letters, digits and single dashes');
  if (RENDERWELD_SKILLS.has(name)) bad(where, `"${name}" is also a RenderWeld built-in skill; pick another name`);
  const desc = fields.description ?? '';
  if (desc.length < 20 || desc.length > 1024) bad(where, 'description must be 20 to 1024 characters and say when to use the skill');
  const lines = text.split('\n').length;
  if (lines > 500) bad(where, `${lines} lines; keep SKILL.md under 500 and move detail to other files`);
}

// 2. Every skill AGENTS.md names exists, and every skill is named in AGENTS.md.
const agents = readFileSync(join(repo, 'AGENTS.md'), 'utf8');
const named = new Set([...agents.matchAll(/skills\/([a-z0-9-]+)/g)].map((m) => m[1]));
for (const n of named) if (!skillNames.includes(n)) bad('AGENTS.md', `names skills/${n}, which does not exist`);
for (const n of skillNames) if (!named.has(n)) bad('AGENTS.md', `never names skills/${n}`);
for (const f of ['CLAUDE.md', 'GEMINI.md']) {
  if (!readFileSync(join(repo, f), 'utf8').includes('@AGENTS.md')) bad(f, 'must import @AGENTS.md');
}

// 3. The agent folders point at skills/.
for (const link of ['.claude/skills', '.agents/skills']) {
  const p = join(repo, link);
  try {
    if (realpathSync(p) !== realpathSync(skillsDir)) bad(link, 'must be a link to ../skills');
  } catch {
    bad(link, 'is missing; run: ln -sfn ../skills ' + link);
  }
}

// 4. JSON parses; presets are sane.
for (const f of files.filter((p) => p.endsWith('.json') && !lstatSync(p).isSymbolicLink())) {
  try {
    JSON.parse(readFileSync(f, 'utf8'));
  } catch (e) {
    bad(rel(f), `not valid JSON: ${e.message}`);
  }
}
const { presets, groups, aliases } = JSON.parse(readFileSync(join(repo, 'formats', 'presets.json'), 'utf8'));
for (const [id, p] of Object.entries(presets)) {
  const w = `formats/presets.json ${id}`;
  if (!groups[p.group]) bad(w, `unknown group "${p.group}"`);
  if (p.width % 2 || p.height % 2) bad(w, 'width and height must be even');
  if (p.fps !== 30) bad(w, 'the reel style is made for 30 fps');
  const s = p.safe ?? {};
  if (!(s.top >= 0 && s.bottom >= 0 && s.left >= 0 && s.right >= 0 && s.top + s.bottom < p.height && s.left + s.right < p.width)) bad(w, 'safe area does not fit the frame');
  if (!(p.seconds?.max > 0)) bad(w, 'needs seconds.max');
}
for (const [a, target] of Object.entries(aliases)) if (!presets[target]) bad('formats/presets.json', `alias "${a}" points at unknown preset "${target}"`);

// 5. The example builds, passes the offline check and matches what's committed.
const ex = join(repo, 'examples', 'sample-topic');
const tmp = mkdtempSync(join(tmpdir(), 'video-check-'));
try {
  const node = process.execPath;
  execFileSync(node, [join(repo, 'scripts', 'build-manifest.mjs'), join(ex, 'storyboard.json'), '--words', join(ex, 'words.json'), '--out', tmp], { stdio: 'pipe' });
  execFileSync(node, [join(repo, 'scripts', 'check-manifest.mjs'), tmp], { stdio: 'pipe' });
  for (const f of readdirSync(tmp)) {
    const committed = join(ex, 'manifests', f);
    if (!existsSync(committed) || readFileSync(committed, 'utf8') !== readFileSync(join(tmp, f), 'utf8')) {
      bad(`examples/sample-topic/manifests/${f}`, 'is out of date; rebuild it (see examples/sample-topic/README.md)');
    }
  }
  const words = execFileSync(node, [join(repo, 'scripts', 'alignment-to-words.mjs'), join(ex, 'sample-alignment.json')], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  if (words !== readFileSync(join(ex, 'words.json'), 'utf8')) bad('examples/sample-topic/words.json', 'does not match alignment-to-words output');
} catch (e) {
  bad('examples/sample-topic', `build or check failed:\n${e.stdout ?? ''}${e.stderr ?? ''}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// 6. No keys, env files or media in the repo.
const SECRET = [
  [/\bsk_[a-f0-9]{40,}\b/, 'an ElevenLabs API key'],
  [/\brf_[A-Za-z0-9_-]{20,}\b/, 'a RenderWeld API key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'a GitHub token'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/(?:ELEVENLABS|RENDERWELD)_API_KEY[ \t]*=[ \t]*[^\s#]+/, 'a filled-in key variable'],
];
for (const f of files) {
  const r = rel(f);
  if (/(^|\/)\.env($|\.)/.test(r) && r !== '.env.example') bad(r, 'env files must not be committed');
  if (/\.(mp4|mov|webm|mp3|wav|m4a)$/i.test(r)) bad(r, 'videos and audio stay out of git (output/ or a release)');
  if (lstatSync(f).isSymbolicLink() || statSync(f).size > 2_000_000) continue;
  const text = readFileSync(f, 'utf8');
  for (const [re, what] of SECRET) if (re.test(text) && r !== 'scripts/check-repo.mjs') bad(r, `looks like it contains ${what}`);
}

if (problems.length) {
  console.error(`check-repo: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-repo: ok (${skillNames.length} skills, ${Object.keys(presets).length} presets, example builds)`);
