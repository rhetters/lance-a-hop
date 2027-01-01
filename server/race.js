// One race and those in it, as a Durable Object: Cloudflare keeps one of these for each code, and it sleeps, at no cost,
// whenever nobody says anything. It passes on what each player does and says who came in when. A race gives no points,
// so it takes a player's word for how they hopped, but not for how long it took them.
import { QUEST, TICK } from '../src/data/config.js';
import { MOST_FREE, RACE, isRaceKind, raceKind } from '../src/data/race.js';
import { isName } from '../src/data/names.js';
import { friendsOf, idOf, isHero } from './riders.js';

// Longer than all hops of a long race told at once.
const MAX_WORDS = 90_000;
const MAX_HOPS = 1500;
// Nobody says this much in an hour. Whoever does is shown out.
const MAX_SAID = 6000;
// What is written down costs more: joining, choosing and beginning count as much as so many hops.
const WRITTEN = 50;
// Sockets, with room for some that come back before the old one is known to be gone.
const MAX_SOCKETS = 12;
// How far a player's own clock may be from this one, in seconds: the way there, and a phone that thinks a while.
const SLOW = 5;

// How long it was held, or what else was done as in shared-quest.js, from where, and then ticks, as in rival.js.
const isHop = (h) => Array.isArray(h) && (h.length === 4 || h.length === 5) && Number.isFinite(h[0]) && h[0] >= -4 && h[0] < 60 && isSpot(h[1]) && h.slice(2).every(isTick);
const isTick = (n) => Number.isInteger(n) && n >= 0 && n <= (raceKind('quest').longest + 60) / TICK;
const isSpot = (n) => Number.isInteger(n) && n >= 0 && n <= QUEST.last;

export class Race {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.db = env.DB;
    this.room = null;
    this.said = new Map();
    // Answered without waking up.
    ctx.setWebSocketAutoResponse?.(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  fetch(request) {
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response(null, { status: 429 });
    const [mine, theirs] = Object.values(new WebSocketPair());
    this.enter(mine, new URL(request.url).pathname.split('/').at(-1));
    return new Response(null, { status: 101, webSocket: theirs });
  }

  enter(ws, code) {
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ code, n: null });
  }

  // The room outlives the sleep of this object, which forgets all else.
  async load() {
    this.room ||= (await this.ctx.storage.get('room')) || null;
    return this.room;
  }

  async save() {
    await this.ctx.storage.put('room', this.room);
  }

  tell(message, except = null) {
    const words = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except || ws.deserializeAttachment()?.n === null) continue;
      try {
        ws.send(words);
      } catch { /* just gone */ }
    }
  }

  // The numbers of those who are connected.
  here() {
    return new Set(this.ctx.getWebSockets().map((ws) => ws.deserializeAttachment()?.n).filter((n) => n != null));
  }

  // Each is told who is there. Ids stay here.
  show() {
    const { host, phase, kind, players } = this.room;
    const here = this.here();
    this.tell({ t: 'room', phase, kind, host, players: players.map(({ n, name, hero }) => ({ n, name, hero, here: here.has(n) })) });
  }

  async webSocketMessage(ws, words, now = Date.now()) {
    let message = null;
    try {
      if (typeof words === 'string' && words.length <= MAX_WORDS) message = JSON.parse(words);
    } catch { /* shown out below */ }
    const said = (this.said.get(ws) || 0) + (['join', 'kind', 'go'].includes(message?.t) ? WRITTEN : 1);
    this.said.set(ws, said);
    if (!message || typeof message !== 'object' || said > MAX_SAID) return void ws.close(1008, 'no');
    const { code, n } = ws.deserializeAttachment();
    if (message.t === 'join') return void (await this.join(ws, code, message, now));
    await this.load();
    const player = this.room?.players.find((p) => p.n === n);
    if (!player) return void ws.close(1008, 'no');
    if (message.t === 'go') await this.go(player, now, message.free);
    else if (message.t === 'leave') await this.leave(ws, player, now);
    else if (message.t === 'kind') {
      this.choose(message.kind);
      await this.settle(now);
    }
    else if (this.room.phase === 'racing') await this.ride(ws, player, message, now);
  }

  // What they do next. Anyone may say, as they are all friends of whoever opened it. The places of the last race go with it.
  choose(kind) {
    const { room } = this;
    if (!isRaceKind(kind) || room.phase === 'racing' || kind === room.kind) return;
    Object.assign(room, { kind, phase: 'waiting' });
  }

  async join(ws, code, { key, name, hero, rules, kind }, now) {
    const sorry = (why) => {
      ws.send(JSON.stringify({ t: 'sorry', why }));
      ws.close(1000, why);
    };
    const id = await idOf(key);
    if (rules !== RACE.rules) return sorry('old');
    if (!id || !isName(name) || !isHero(hero)) return sorry('rider');
    // Gone again while the line above was looked up.
    if (ws.readyState > 1) return undefined;
    const open = await this.db.prepare('SELECT id FROM races WHERE code = ? AND until > ?').bind(code, now).first();
    if (!open) return sorry('gone');
    if (open.id !== id && !(await friendsOf(this.db, id)).includes(open.id)) return sorry('friend');
    await this.load();
    if (ws.readyState > 1) return undefined;
    this.room ||= { code, phase: 'waiting', kind: 'race', host: 0, next: 0, players: [], end: 0 };
    const { room } = this;
    let player = room.players.find((p) => p.id === id);
    if (player) {
      // Back again, or on another phone. The old way in is closed.
      for (const old of this.ctx.getWebSockets()) if (old !== ws && old.deserializeAttachment()?.n === player.n) this.forget(old);
      if (room.phase !== 'racing') Object.assign(player, { name, hero });
    } else {
      if (room.phase === 'racing') return sorry('begun');
      const here = this.here();
      if (room.players.length >= RACE.most) room.players = room.players.filter((p) => here.has(p.n) || p.n === room.host);
      if (room.players.length >= RACE.most) return sorry('full');
      player = { n: room.next, id, name, hero, ticks: null, at: 0 };
      room.next += 1;
      room.players.push(player);
    }
    // Whoever opens a race has chosen already.
    if (kind && (player.n === room.host || id === open.id)) this.choose(kind);
    ws.serializeAttachment({ code, n: player.n });
    ws.send(JSON.stringify({ t: 'you', n: player.n }));
    await this.settle(now);
    if (room.phase !== 'racing') return undefined;
    // Whoever comes back is told how it stands, and all tell their hops again.
    ws.send(JSON.stringify({ t: 'go', kind: room.kind, seed: room.seed, party: room.party, free: room.free, in: room.start - now, back: true }));
    this.tellIn(now, ws);
    this.tell({ t: 'again' });
    return undefined;
  }

  forget(ws) {
    ws.serializeAttachment({ code: null, n: null });
    ws.close(1000, 'elsewhere');
  }

  // `free` is how many continues cost nothing in the town of the one who leads.
  async go(player, now, free) {
    const { room } = this;
    const here = this.here();
    if (room.phase === 'racing' || player.n !== room.host || here.size < 2) return;
    room.players = room.players.filter((p) => here.has(p.n));
    for (const p of room.players) Object.assign(p, { ticks: null, at: 0 });
    Object.assign(room, { phase: 'racing', seed: crypto.getRandomValues(new Uint32Array(1))[0], start: now + RACE.count * 1000 });
    room.end = room.start + (raceKind(room.kind).longest || RACE.longest) * 1000;
    // Who set out, and in which order, whoever may leave on the way.
    room.party = room.players.map(({ n, name, hero }) => ({ n, name, hero }));
    room.free = Number.isInteger(free) ? Math.max(0, Math.min(MOST_FREE, free)) : 0;
    await this.settle(now);
    this.tell({ t: 'go', kind: room.kind, seed: room.seed, party: room.party, free: room.free, in: RACE.count * 1000 });
  }

  async ride(ws, player, message, now) {
    const { n } = player;
    if (message.t === 'hop' && isHop(message.hop) && Number.isInteger(message.i)) {
      [, player.at] = message.hop;
      this.tell({ t: 'hop', n, i: message.i, hop: message.hop }, ws);
    }
    if (message.t === 'all' && Array.isArray(message.hops) && message.hops.length <= MAX_HOPS && message.hops.every(isHop)) {
      this.tell({ t: 'all', n, hops: message.hops }, ws);
    }
    // Where they were when the time was up.
    if (message.t === 'at' && isSpot(message.at)) player.at = message.at;
    if (message.t === 'in' && player.ticks === null) await this.comeIn(player, message.ticks, now);
  }

  // Counted on the player's own phone, from when it was told to go, so that a slow line costs nobody their place.
  async comeIn(player, ticks, now) {
    const { room } = this;
    const most = (now - room.start) / 1000;
    if (most <= 0) return;
    const own = Number.isInteger(ticks) ? ticks * TICK : -1;
    player.ticks = own > most - SLOW && own < most + 1 ? ticks : Math.round(most / TICK);
    player.at = raceKind(room.kind).last;
    room.end = Math.min(room.end, now + RACE.after * 1000);
    if (room.players.every((p) => p.ticks !== null)) return void (await this.finish(now));
    await this.settle(now);
    this.tellIn(now);
  }

  tellIn(now, only = null) {
    const { players, end } = this.room;
    const those = players.filter((p) => p.ticks !== null).map(({ n, ticks }) => ({ n, ticks }));
    if (!those.length) return;
    const message = { t: 'in', in: those, left: end - now };
    if (only) only.send(JSON.stringify(message));
    else this.tell(message);
  }

  async finish(now) {
    const { room } = this;
    room.phase = 'over';
    const order = room.players.map(({ n, ticks, at }) => ({ n, ticks, at }));
    order.sort((a, b) => (a.ticks ?? Infinity) - (b.ticks ?? Infinity) || b.at - a.at);
    await this.settle(now);
    this.tell({ t: 'over', order });
  }

  async leave(ws, player, now) {
    this.room.players = this.room.players.filter((p) => p !== player);
    this.forget(ws);
    await this.settle(now);
  }

  async webSocketClose(ws, code, reason, clean, now = Date.now()) {
    this.said.delete(ws);
    try {
      ws.close();
    } catch { /* closed already */ }
    const n = ws.deserializeAttachment()?.n;
    if (n == null || !(await this.load())) return;
    ws.serializeAttachment({ code: null, n: null });
    await this.settle(now);
  }

  webSocketError(ws) {
    return this.webSocketClose(ws);
  }

  // After every change: who leads, whether there is anybody left, and when to look again.
  async settle(now) {
    const { room } = this;
    const here = this.here();
    if (!room.players.length) return void (await this.close());
    if (room.phase === 'racing' && room.players.every((p) => p.ticks !== null)) return void (await this.finish(now));
    if (!room.players.some((p) => p.n === room.host)) room.host = (room.players.find((p) => here.has(p.n)) || room.players[0]).n;
    const riding = room.players.some((p) => p.ticks === null && here.has(p.n));
    const away = room.players.some((p) => !here.has(p.n));
    const soon = now + RACE.wait * 1000;
    let next = away ? soon : now + RACE.idle * 1000;
    if (room.phase === 'racing') next = riding ? room.end + 1000 : Math.min(soon, room.end + 1000);
    await this.save();
    await this.ctx.storage.setAlarm(next);
    this.show();
    return undefined;
  }

  // Cloudflare calls this with a note of its own, not with the time.
  alarm() {
    return this.look(Date.now());
  }

  async look(now) {
    if (!(await this.load())) return void (await this.close());
    const { room } = this;
    const here = this.here();
    if (room.phase === 'racing') {
      if (!here.size) return void (await this.close());
      return void (await this.finish(now));
    }
    const left = room.players.filter((p) => here.has(p.n));
    // All there, and still nothing said for so long.
    if (left.length === room.players.length || !left.length) return void (await this.close());
    room.players = left;
    return void (await this.settle(now));
  }

  async close() {
    const code = this.room?.code;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.deserializeAttachment()?.n != null) ws.send(JSON.stringify({ t: 'sorry', why: 'gone' }));
      this.forget(ws);
    }
    this.room = null;
    if (code) await this.db.prepare('DELETE FROM races WHERE code = ?').bind(code).run();
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}
