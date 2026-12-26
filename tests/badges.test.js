import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The page's own code cannot run here, so this reads it: the Daily counts as seen before its panel is drawn,
// or the red count on that panel's way to the menu tells of news that is not there.
test('the Daily is marked as seen before its panel adds up what is new', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const opens = main.slice(main.indexOf('  onDaily() {'), main.indexOf('  onDeeds() {'));
  const [seen, offered] = [opens.indexOf('store.dailySeen ='), opens.indexOf("side.offer('daily'")];
  assert.ok(seen > 0 && offered > seen);
});
