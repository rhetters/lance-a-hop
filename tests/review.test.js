// Holds everything shipped to the writing and design rules in docs/game-design.md. How things look
// still needs a look.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(js|css|html|webmanifest)$/.test(name)) out.push(p);
  }
  return out;
}

const SOURCES = [...files('src'), 'index.html', 'public/manifest.webmanifest'];

const BANNED = [
  'epic', 'unleash', 'embark', 'journey', 'adventure awaits', 'amazing', 'great job', 'congratulations',
  'unlock the power', 'eldoria', 'aethel', 'mystic', 'enchanted', 'whispering', 'shadowfell', 'ancient',
  'realm', 'fever', 'lorem', 'todo', 'certainly, here',
];

// The owner's own words.
const OWNER = ['Claim a name and set your score!', 'Leaderboards Active!', 'Thank you for making the realm possible.', 'Be the first!', 'Thank you!', 'You found the Holy Grail!', 'Congratulations!', 'You did it, ${heroName}!'];
const besides = (text) => OWNER.reduce((t, words) => t.replaceAll(words, ''), text);

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}\u{FE0F}]/u;

// Testers found these too hard to read.
const OLD = /\b(thou|thee|thy|thine|hath|doth|hast|shouldst|wouldst|naught|anon|requireth|\w+(?<!t)eth)\b/i;

test('the game speaks easy English', () => {
  for (const f of SOURCES) {
    const found = readFileSync(f, 'utf8').match(OLD);
    assert.equal(found, null, `${f}: "${found?.[0]}"`);
  }
});

test('no emoji, em dashes, or banned words anywhere in shipped source', () => {
  for (const f of SOURCES) {
    const text = readFileSync(f, 'utf8');
    assert.ok(!EMOJI.test(text), `${f}: emoji`);
    assert.ok(!text.includes('\u2014'), `${f}: em dash`);
    const lower = besides(text).toLowerCase();
    for (const w of BANNED) assert.ok(!new RegExp(`\\b${w}\\b`).test(lower), `${f}: "${w}"`);
  }
});

test('no exclamation marks in UI strings', () => {
  const html = readFileSync('index.html', 'utf8').replace(/<!doctype[^>]*>/i, '').replace(/<!--[\s\S]*?-->/g, '');
  const visible = html.replace(/<[^>]+>/g, ' ');
  assert.ok(!visible.includes('!'), 'index.html text');
  for (const f of [...files('src/ui'), 'src/data/notices.js', 'src/data/heroes.js'].filter((name) => name.endsWith('.js'))) {
    const code = besides(readFileSync(f, 'utf8'));
    for (const m of code.matchAll(/'([^'\n]*)'/g)) assert.ok(!m[1].includes('!'), `${f}: ${m[1]}`);
  }
});

// Two of one name in the list of what the buttons do, and the first of them is lost without a word.
test('every button does one thing', () => {
  const names = [...readFileSync('src/main.js', 'utf8').matchAll(/^  (?:async )?(on[A-Z]\w*)[:(]/gm)].map((m) => m[1]);
  assert.ok(names.length > 30);
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), []);
  for (const f of files('src/ui')) {
    for (const [, name] of readFileSync(f, 'utf8').matchAll(/handlers\.(on\w+)/g)) assert.ok(names.includes(name), `${f}: ${name}`);
  }
});

test('at most four custom glyphs and no icon libraries', () => {
  const html = readFileSync('index.html', 'utf8');
  const glyphs = (html.match(/<svg/g) || []).length;
  assert.ok(glyphs <= 4, `${glyphs} glyphs`);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  for (const banned of ['lucide', 'fontawesome', 'font-awesome', 'heroicons', 'material-icons', '@mui/icons-material']) {
    assert.ok(!deps.some((d) => d.includes(banned)), banned);
  }
});

test('no runtime CDN references', () => {
  for (const f of SOURCES) {
    const text = readFileSync(f, 'utf8');
    assert.ok(!/(src|href)=["']https?:\/\//.test(text), `${f}: remote asset`);
    assert.ok(!/@import\s+url\(["']?https?:/.test(text), `${f}: remote css`);
    assert.ok(!/fonts\.googleapis|unpkg\.com|jsdelivr|cdnjs/.test(text), `${f}: CDN`);
  }
});

test('no default fonts in the stylesheets', () => {
  const css = files('src/ui/styles').map((f) => readFileSync(f, 'utf8')).join('');
  for (const f of ['Inter', 'Roboto', 'Arial', 'Open Sans', 'system-ui', '-apple-system']) {
    assert.ok(!css.includes(f), f);
  }
});
