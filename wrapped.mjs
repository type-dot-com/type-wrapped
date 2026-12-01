#!/usr/bin/env node
// AI Wrapped 2026 — reads your local AI coding-agent logs, computes real stats,
// and writes one self-contained HTML file with shareable story cards.
// Zero dependencies. Nothing leaves your machine.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const CTA = 'Type.com/wrapped/';
const args = process.argv.slice(2);
const flag = (n) => args.includes('--' + n);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };

if (flag('help')) {
  console.log(`type-wrapped [options]
  --year 2026          year to wrap (default 2026)
  --out FILE           output HTML (default ./ai-wrapped-<year>.html)
  --name "Sam"         name shown on the cards
  --roast "line"       custom roast line for the archetype card (max 110 chars)
  --hide-projects      replace project names with Project A, B, C
  --json               print stats JSON only, write nothing
  --open               open the result in your browser
  --demo               use made-up sample data
  --claude-dir DIR     default ~/.claude
  --codex-dir DIR      default ~/.codex`);
  process.exit(0);
}

const YEAR = parseInt(opt('year', '2026'), 10);
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

function walk(dir, out = []) {
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile() && e.name.endsWith('.jsonl')) out.push(p);
  }
  return out;
}
function* lines(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const l of text.split('\n')) {
    if (!l) continue;
    try { yield JSON.parse(l); } catch { /* skip partial line */ }
  }
}

// ---- collectors: every source reduces to the same event stream ----
function newAcc() {
  return { prompts: [], sessions: new Map(), tools: new Map(), models: new Map(), tok: { input: 0, output: 0, cache: 0 }, sources: new Map() };
}
function addPrompt(acc, src, sid, ts, text, cwd) {
  const d = new Date(ts);
  if (isNaN(d) || d.getFullYear() !== YEAR) return false;
  acc.prompts.push({ d, text, project: cwd ? path.basename(cwd) : 'unknown', sid });
  const s = acc.sessions.get(sid) || { src, times: [] };
  s.times.push(d.getTime());
  acc.sessions.set(sid, s);
  return true;
}
const inYear = (ts) => { const d = new Date(ts); return !isNaN(d) && d.getFullYear() === YEAR; };
const bump = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
const isHumanText = (t) => t && !/^\s*(<|Caveat:|\[Request interrupted)/.test(t);

function collectClaude(acc, dir) {
  const files = walk(path.join(dir, 'projects'));
  const seen = new Set();
  for (const f of files) {
    const fallbackSid = 'cc:' + path.basename(f, '.jsonl');
    for (const o of lines(f)) {
      if (!o || !o.timestamp || o.isSidechain || o.isMeta) continue;
      const sid = o.sessionId ? 'cc:' + o.sessionId : fallbackSid;
      const m = o.message;
      if (o.type === 'user' && m) {
        let text = '';
        if (typeof m.content === 'string') text = m.content;
        else if (Array.isArray(m.content)) text = m.content.filter((c) => c && c.type === 'text').map((c) => c.text).join('\n');
        if (isHumanText(text)) addPrompt(acc, 'Claude Code', sid, o.timestamp, text, o.cwd);
      } else if (o.type === 'assistant' && m && inYear(o.timestamp)) {
        const s = acc.sessions.get(sid); if (s) s.times.push(new Date(o.timestamp).getTime());
        if (Array.isArray(m.content)) for (const c of m.content) if (c && c.type === 'tool_use' && c.name) bump(acc.tools, c.name);
        const id = (m.id || '') + ':' + (o.requestId || '');
        if (m.usage && !(id !== ':' && seen.has(id))) {
          seen.add(id);
          const u = m.usage;
          acc.tok.input += u.input_tokens || 0;
          acc.tok.output += u.output_tokens || 0;
          acc.tok.cache += (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
          if (m.model && m.model !== '<synthetic>') bump(acc.models, m.model, u.output_tokens || 1);
        }
      }
    }
  }
}

function collectCodex(acc, dir) {
  for (const f of walk(path.join(dir, 'sessions'))) {
    const sid = 'cx:' + path.basename(f, '.jsonl');
    let cwd = '', model = '', last = null, any = false;
    for (const o of lines(f)) {
      if (!o || !o.payload) continue;
      const p = o.payload;
      if (o.type === 'session_meta') cwd = p.cwd || cwd;
      else if (o.type === 'turn_context') { cwd = p.cwd || cwd; model = p.model || model; }
      else if (o.type === 'response_item' && p.type === 'message' && p.role === 'user' && Array.isArray(p.content)) {
        const text = p.content.map((c) => (c && c.text) || '').join('\n');
        if (isHumanText(text) && addPrompt(acc, 'Codex', sid, o.timestamp, text, cwd)) any = true;
      } else if (o.type === 'response_item' && (p.type === 'function_call' || p.type === 'custom_tool_call') && p.name && inYear(o.timestamp)) {
        bump(acc.tools, p.name);
      } else if (o.type === 'event_msg' && p.type === 'token_count' && p.info && p.info.total_token_usage) last = p.info.total_token_usage;
    }
    if (any && last) {
      const cached = last.cached_input_tokens || 0;
      acc.tok.input += Math.max(0, (last.input_tokens || 0) - cached);
      acc.tok.cache += cached;
      acc.tok.output += last.output_tokens || 0;
      if (model) bump(acc.models, model, last.output_tokens || 1);
    }
  }
}

// ---- stats ----
const SWEARS = /\b(fuck\w*|shit\w*|damn\w*|wtf|ffs|crap|bullshit|goddamn\w*)\b/gi;
const count = (re, t) => (t.match(re) || []).length;
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

function compute(acc) {
  const P = acc.prompts;
  const hours = Array(24).fill(0), weekdays = Array(7).fill(0), daily = {};
  const projects = new Map(), shorts = new Map(), words = [];
  const manners = { please: 0, thanks: 0, swears: 0, caps: 0, sorry: 0 };
  let latest = null;
  for (const p of P) {
    const h = p.d.getHours();
    hours[h]++; weekdays[p.d.getDay()]++;
    const k = dayKey(p.d); daily[k] = (daily[k] || 0) + 1;
    bump(projects, p.project);
    const t = p.text.trim();
    const w = t.split(/\s+/).filter(Boolean);
    words.push(w.length);
    manners.please += count(/\bplease\b|\bpls\b|\bplz\b/gi, t) ? 1 : 0;
    manners.thanks += count(/\bthanks?\b|\bthank you\b|\bthx\b|\bty\b/gi, t) ? 1 : 0;
    manners.sorry += count(/\bsorry\b/gi, t) ? 1 : 0;
    manners.swears += count(SWEARS, t);
    const letters = t.replace(/[^A-Za-z]/g, '');
    if (letters.length >= 8 && letters === letters.toUpperCase()) manners.caps++;
    if (w.length <= 4 && t.length <= 40) bump(shorts, t.toLowerCase().replace(/[.!?\s]+$/g, ''));
    // "latest night" = deepest into the small hours (00:00–04:59 counts as later than 23:59)
    const depth = ((h + 19) % 24) * 60 + p.d.getMinutes(); // 05:00 -> 0 ... 04:59 -> 1439
    if (!latest || depth > latest.depth) latest = { depth, time: pad(h) + ':' + pad(p.d.getMinutes()), date: k };
  }
  const days = Object.keys(daily).sort();
  let streak = 0, best = 0, bestEnd = null, prev = null;
  for (const k of days) {
    const t = new Date(k + 'T12:00:00').getTime();
    streak = prev !== null && Math.round((t - prev) / 864e5) === 1 ? streak + 1 : 1;
    if (streak > best) { best = streak; bestEnd = k; }
    prev = t;
  }
  let busiest = null;
  for (const k of days) if (!busiest || daily[k] > busiest.prompts) busiest = { date: k, prompts: daily[k] };
  // marathon: longest stretch inside one session with no gap over 30 minutes
  let marathon = { minutes: 0, date: null };
  const srcSessions = new Map();
  for (const s of acc.sessions.values()) {
    bump(srcSessions, s.src);
    const ts = s.times.sort((a, b) => a - b);
    let start = ts[0];
    for (let i = 1; i <= ts.length; i++) {
      if (i === ts.length || ts[i] - ts[i - 1] > 30 * 60e3) {
        const mins = Math.round((ts[i - 1] - start) / 60e3);
        if (mins > marathon.minutes) marathon = { minutes: mins, date: dayKey(new Date(start)) };
        start = ts[i];
      }
    }
  }
  const n = P.length || 1;
  const night = hours.slice(22).concat(hours.slice(0, 5)).reduce((a, b) => a + b, 0);
  const dawn = hours.slice(5, 9).reduce((a, b) => a + b, 0);
  const toolCalls = [...acc.tools.values()].reduce((a, b) => a + b, 0);
  const modelTotal = [...acc.models.values()].reduce((a, b) => a + b, 0) || 1;
  const short = top(shorts, 1)[0];
  const projTop = top(projects, 5).map(([name, prompts]) => ({ name, prompts }));
  return {
    year: YEAR,
    tools: top(srcSessions, 5).map(([label, sessions]) => ({ label, sessions })),
    sessions: acc.sessions.size,
    prompts: P.length,
    activeDays: days.length,
    longestStreak: best, streakEnd: bestEnd,
    busiestDay: busiest,
    tokens: { total: acc.tok.input + acc.tok.output + acc.tok.cache, output: acc.tok.output, input: acc.tok.input, cache: acc.tok.cache },
    hours, weekdays, daily,
    peakHour: hours.indexOf(Math.max(...hours)),
    latest: latest ? { time: latest.time, date: latest.date } : null,
    nightPct: Math.round((night / n) * 100), dawnPct: Math.round((dawn / n) * 100),
    weekendPct: Math.round(((weekdays[0] + weekdays[6]) / n) * 100),
    projects: projTop, projectCount: projects.size,
    topProjectPct: projTop[0] ? Math.round((projTop[0].prompts / n) * 100) : 0,
    models: top(acc.models, 4).map(([name, v]) => ({ name: name.replace(/^claude-/, '').replace(/-\d{8}$/, ''), pct: Math.round((v / modelTotal) * 100) })),
    toolsUsed: top(acc.tools, 5).map(([name, n2]) => ({ name, n: n2 })),
    toolCalls, callsPerPrompt: Math.round((toolCalls / n) * 10) / 10,
    manners, politePct: Math.round(((manners.please + manners.thanks) / n) * 100),
    topShort: short && short[1] >= 3 ? { text: short[0], n: short[1] } : null,
    medianWords: median(words),
    marathon,
  };
}

// ---- archetypes: deterministic, so two people with the same habits get the same type ----
const ARCHETYPES = [
  ['night-shift', 'The Night Shift', 'Does their best work after everyone logs off.', 'Your sleep schedule is a merge conflict.', (s) => s.nightPct / 30],
  ['dawn-patrol', 'The Dawn Patrol', 'Shipping before the standup even starts.', 'Nobody asked for a 6am pull request.', (s) => s.dawnPct / 30],
  ['weekend-warrior', 'The Weekend Warrior', 'Saturday is just a quieter Tuesday.', 'Your side projects have side projects.', (s) => s.weekendPct / 35],
  ['streak-freak', 'The Streak Freak', 'Hasn’t missed a day and isn’t about to.', 'Touch grass. The streak will survive.', (s) => s.longestStreak / 30],
  ['token-furnace', 'The Token Furnace', 'Burns context like it’s free.', 'Somewhere a data center knows you by name.', (s) => s.tokens.total / 1e9],
  ['one-word-boss', 'The One-Word Boss', 'Why write a paragraph when “fix” will do.', 'You manage like a fortune cookie.', (s) => (s.medianWords ? 6 / s.medianWords : 0)],
  ['novelist', 'The Novelist', 'Every prompt is a design doc.', 'Your prompts need their own table of contents.', (s) => s.medianWords / 60],
  ['polite-society', 'Polite Society', 'Says please. Says thank you. To a terminal.', 'First to be spared in the uprising.', (s) => s.politePct / 15],
  ['rage-prompter', 'The Rage Prompter', 'Debugging is a contact sport.', 'The model heard that. It’s fine. It’s fine.', (s) => (s.manners.swears / (s.prompts || 1)) / 0.03],
  ['project-hopper', 'The Project Hopper', 'A new repo for every mood.', 'Finishing things is a 2027 problem.', (s) => s.projectCount / 25],
  ['monogamist', 'The Monogamist', 'One repo. All year. Till death.', 'It’s not a codebase, it’s a relationship.', (s) => s.topProjectPct / 70],
  ['delegator', 'The Delegator', 'One sentence in, forty tool calls out.', 'You’ve basically become middle management.', (s) => s.callsPerPrompt / 15],
];
function archetype(s) {
  let best = null;
  for (const [id, name, tagline, roast, score] of ARCHETYPES) {
    const v = score(s) || 0;
    if (v >= 1 && (!best || v > best.v)) best = { id, name, tagline, roast, v };
  }
  best = best || { id: 'steady-hand', name: 'The Steady Hand', tagline: 'Shows up, ships, logs off.', roast: 'Suspiciously well adjusted.' };
  return { id: best.id, name: best.name, tagline: best.tagline, roast: best.roast };
}

function demo() {
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const acc = newAcc();
  const texts = ['continue', 'yes', 'fix it', 'refactor the sync job so it retries with backoff and stops double-writing to the customers table', 'why is this failing', 'ship it', 'please add tests for the billing webhook handler', 'thanks, now deploy', 'run the tests again please', 'WHY IS THIS STILL BROKEN', 'what the fuck is this stack trace', 'thank you'];
  const projs = ['type', 'landing', 'wrapped', 'dotfiles', 'side-quest', 'billing-sync', 'scratch'];
  const tools = ['Bash', 'Edit', 'Read', 'Grep', 'Write', 'WebSearch'];
  for (let day = 0; day < 334; day++) {
    if (r() < 0.22 && !(day > 140 && day < 190)) continue;
    const sessions = 1 + Math.floor(r() * 4);
    for (let s = 0; s < sessions; s++) {
      const sid = 'demo:' + day + ':' + s;
      const hour = r() < 0.38 ? 21 + Math.floor(r() * 6) : 9 + Math.floor(r() * 10);
      const proj = projs[Math.floor(r() * r() * projs.length)];
      const turns = 3 + Math.floor(r() * 22);
      for (let t = 0; t < turns; t++) {
        const d = new Date(YEAR, 0, 1 + day, hour, Math.floor(r() * 4) + t * 4);
        addPrompt(acc, r() < 0.8 ? 'Claude Code' : 'Codex', sid, d.toISOString(), texts[Math.floor(r() * r() * r() * texts.length)], '/x/' + proj);
        const calls = Math.floor(r() * 14);
        for (let c = 0; c < calls; c++) bump(acc.tools, tools[Math.floor(r() * r() * tools.length)]);
        acc.tok.input += 3000; acc.tok.output += 900 + Math.floor(r() * 2500); acc.tok.cache += 90000 + Math.floor(r() * 160000);
      }
    }
  }
  acc.models.set('claude-fable-5-2', 71); acc.models.set('claude-opus-4-8', 18); acc.models.set('gpt-5.5-codex', 11);
  return acc;
}

// ---- main ----
const SITE = opt('site', '');
const acc = flag('demo') || SITE ? demo() : newAcc();
if (!flag('demo') && !SITE) {
  collectClaude(acc, opt('claude-dir', path.join(os.homedir(), '.claude')));
  collectCodex(acc, opt('codex-dir', path.join(os.homedir(), '.codex')));
}
if (!acc.prompts.length) {
  console.error('ERROR: no ' + YEAR + ' sessions found in ~/.claude/projects or ~/.codex/sessions. Try --demo to preview.');
  process.exit(2);
}
const stats = compute(acc);
stats.archetype = archetype(stats);
const roast = opt('roast', '');
stats.roast = (roast || stats.archetype.roast).slice(0, 110);
stats.roastByAI = !!roast;
stats.name = opt('name', '').slice(0, 30);
stats.cta = CTA;
stats.demo = flag('demo') || !!SITE;
if (flag('hide-projects')) stats.projects = stats.projects.map((p, i) => ({ name: 'Project ' + 'ABCDE'[i], prompts: p.prompts }));

if (flag('json')) {
  const { daily, ...rest } = stats;
  console.log(JSON.stringify(rest, null, 2));
  process.exit(0);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const mono = 'data:font/woff2;base64,' + fs.readFileSync(path.join(here, 'fonts', 'GeistMono.woff2')).toString('base64');
const tpl = fs.readFileSync(path.join(here, 'template.html'), 'utf8').replace('__FONT_MONO__', () => mono)
  .replace('__LOGO__', () => 'data:image/png;base64,' + fs.readFileSync(path.join(here, 'type-logo.png')).toString('base64'));
const json = JSON.stringify(stats).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');
const snippet = JSON.stringify(fs.readFileSync(path.join(here, 'SNIPPET.md'), 'utf8').trim()).replace(/</g, '\\u003c');
const page = tpl.replace('__SNIPPET__', () => snippet);
if (SITE) {
  // The page hosted at type.com/wrapped: no personal data baked in. It reads the link, or shows the sample.
  // type.com's content policy blocks inline scripts, so the script ships as its own file and fonts come from the site.
  const dir = path.resolve(SITE);
  fs.mkdirSync(dir, { recursive: true });
  const raw = fs.readFileSync(path.join(here, 'template.html'), 'utf8');
  const a = raw.indexOf('<script>'), b = raw.lastIndexOf('</script>');
  const js = raw.slice(a + 8, b)
    .replace('__SNIPPET__', () => snippet).replace('__DATA__', 'null').replace('__DEMO__', () => json)
    .replace('__LOGO__', '/wrapped/type-logo.png');
  const html = (raw.slice(0, a) + '<script src="/wrapped/wrapped.js"></script>' + raw.slice(b + 9))
    .replace('https://type.com/fonts/saans/SaansUprightsVF.woff2', '/fonts/saans/SaansUprightsVF.woff2')
    .replace('__FONT_MONO__', '/fonts/geist/GeistMono%5Bwght%5D.woff2');
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.writeFileSync(path.join(dir, 'wrapped.js'), js.trim() + '\n');
  fs.copyFileSync(path.join(here, 'type-logo.png'), path.join(dir, 'type-logo.png'));
  fs.copyFileSync(path.join(here, 'wrapped.md'), path.join(dir, '..', 'wrapped.md'));
  console.log('Site: ' + dir);
  process.exit(0);
}
const out = path.resolve(opt('out', 'ai-wrapped-' + YEAR + '.html'));
fs.writeFileSync(out, page.replace('__DEMO__', 'null').replace('__DATA__', () => json));
console.log('AI Wrapped ' + YEAR + ': ' + stats.archetype.name);
console.log(stats.sessions + ' sessions, ' + stats.prompts + ' prompts, ' + stats.activeDays + ' active days, longest streak ' + stats.longestStreak);
console.log('Open: ' + out);
if (flag('open')) {
  const [cmd, a] = process.platform === 'darwin' ? ['open', [out]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', out]] : ['xdg-open', [out]];
  try { const c = spawn(cmd, a, { stdio: 'ignore', detached: true }); c.on('error', () => {}); c.unref(); } catch { /* printing the path is enough */ }
}
