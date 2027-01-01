// The sound on an iPhone, which may say it runs while nothing is heard.
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { Waker } from '../src/audio/waker.js';

// A sound whose clock only moves while it is truly heard.
class Ctx {
  constructor(state, heard) {
    Object.assign(this, { state, heard, currentTime: 0, calls: [], hangs: false, cured: true });
  }

  suspend() {
    this.calls.push('suspend');
    if (this.hangs) return new Promise(() => {});
    this.state = 'suspended';
    return Promise.resolve();
  }

  resume() {
    this.calls.push('resume');
    if (this.hangs) return new Promise(() => {});
    this.state = 'running';
    this.heard = this.cured;
    return Promise.resolve();
  }
}

let ctx;
let made;
let songs;
let waker;

function setUp(first, deaf = true) {
  ctx = first;
  made = 0;
  songs = [];
  waker = new Waker({
    deaf,
    quiet: () => songs.push('quiet'),
    play: () => songs.push('play'),
    anew: () => {
      made += 1;
      ctx = new Ctx('running', true);
      return ctx;
    },
  });
}

async function pass(ms) {
  for (let i = 0; i < ms; i += 50) {
    if (ctx.state === 'running' && ctx.heard) ctx.currentTime += 0.05;
    mock.timers.tick(50);
    for (let n = 0; n < 6; n++) await Promise.resolve();
  }
}

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 100000 });
});

test('opened by a link and silent though it says it runs: the first touch wakes it', async () => {
  setUp(new Ctx('running', false));
  waker.uncertain();
  assert.equal(waker.touch(ctx), true);
  await pass(1000);
  assert.deepEqual(ctx.calls, ['resume', 'suspend', 'resume']);
  assert.deepEqual(songs, ['play', 'quiet', 'play']);
  assert.ok(ctx.heard);
  assert.equal(made, 0);
  assert.equal(waker.touch(ctx), false, 'and it is let be from then on');
});

test('the first touch while it is not running yet does not use up the chance', async () => {
  setUp(new Ctx('interrupted', false));
  waker.uncertain();
  waker.touch(ctx);
  await pass(1000);
  assert.ok(ctx.heard);
});

test('a link that comes while the game waits in the background: woken again at each return', async () => {
  setUp(new Ctx('running', true));
  for (let i = 0; i < 2; i++) {
    waker.left();
    ctx.state = 'running';
    ctx.heard = false;
    waker.uncertain();
    assert.equal(waker.touch(ctx), true);
    await pass(1000);
    assert.ok(ctx.heard);
  }
});

test('a wake that is never answered, or does not help, makes the sound anew', async () => {
  for (const how of [{ hangs: true }, { cured: false }]) {
    setUp(Object.assign(new Ctx('interrupted', false), how));
    waker.uncertain();
    waker.touch(ctx);
    await pass(2000);
    assert.equal(made, 1);
    assert.ok(ctx.heard);
    assert.equal(waker.touch(ctx), false);
  }
});

test('a clock that stands still between two touches is noticed without leaving the game', async () => {
  setUp(new Ctx('running', true));
  waker.touch(ctx);
  await pass(500);
  waker.touch(ctx);
  ctx.heard = false;
  await pass(500);
  waker.touch(ctx);
  await pass(500);
  assert.ok(waker.touch(ctx) || ctx.heard);
  await pass(1000);
  assert.ok(ctx.heard);
});

test('left again before it woke, it stays asleep until the next return', async () => {
  setUp(new Ctx('running', false));
  waker.uncertain();
  waker.touch(ctx);
  waker.left();
  await pass(1000);
  assert.deepEqual(ctx.calls, ['resume', 'suspend']);
  assert.equal(made, 0);
});

test('other devices are left alone', () => {
  setUp(new Ctx('running', false), false);
  waker.uncertain();
  assert.equal(waker.touch(ctx), false);
  assert.deepEqual(ctx.calls, []);
});
