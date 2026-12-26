// A race among friends, run in place of a side quest and with the same parts to it: its loop, the finger, and leaving.
// Everyone rides the same course on their own phone. Only hops are sent, and each friend's hero is ridden again here.
// The quest among friends goes the same way, but for what is in together.js.
import { TICK } from './data/config.js';
import { heroById } from './data/heroes.js';
import { RACE, raceKind } from './data/race.js';
import { nameOf } from './data/names.js';
import { hearCourse } from './daily.js';
import { joinRace } from './platform/race.js';
import { openRace } from './platform/board.js';
import { CourseField } from './render/course-field.js';
import { RangeField } from './render/range-field.js';
import { StageField } from './render/stage-field.js';
import { createCountdown } from './sim/countdown.js';
import { freeContinues } from './sim/progress.js';
import { createRival, createRun } from './sim/rival.js';
import { createTogether } from './together.js';

const SORRY = {
  away: 'The herald cannot be reached. Try again soon.',
  gone: 'This race is over. Open a new one.',
  begun: 'This race has begun without you. Try again when they are in.',
  full: `There are ${RACE.most} in this race already.`,
  friend: 'Only friends of the one who opened this race can join it.',
  old: 'One of you has an older game. Close it, open it again, and then try once more.',
  lost: 'The way to your friends was lost.',
};
const PLACES = ['1st', '2nd', '3rd', '4th'];
const called = (player) => nameOf(player.name).name;
const clock = (ticks) => `${(ticks * TICK).toFixed(1)} s`;

export function createRace({ view, store, audio, ui, open, leave, gain, rose }) {
  // One for each course, made when it is first wanted. All stages of the quest are on the one road.
  const fields = {};
  const road = new StageField(view);
  let field = null;
  let kind = raceKind('race');
  let run = null;
  let line = null;
  let code = '';
  let players = [];
  let host = null;
  let me = null;
  let seed = null;
  // null before the first race, then 'racing', and 'over' once all are in.
  let phase = null;
  // On the clock of performance.now, and by the time of day, which goes on while a phone sleeps.
  let goAt = 0;
  let goDate = 0;
  let endAt = null;
  let countdown = null;
  let asked = false;
  // How many ticks of the race have been shown, and how many hops sent.
  let seen = 0;
  let sent = 0;
  let rivals = new Map();
  // Who came in, and in how many ticks.
  let came = new Map();
  let order = null;
  // Who set out, in their order, and how many continues are free in the quest.
  let party = [];
  let free = 0;
  // While the player is choosing what comes next, the panel waits.
  let choosing = false;
  const quest = createTogether({ view, store, audio, ui, gain, rose, hearRoad });

  const passed = () => (performance.now() - goAt) / 1000;
  const lead = () => Math.max(0, Math.min(TICK * 3, passed() - run.ticks * TICK));
  // Alone nobody could hear of a hop in the quest, so it waits for the line.
  const on = () => phase === 'racing' && !run.over && passed() >= 0 && (!kind.together || line?.open) && (endAt === null || performance.now() < endAt);

  const fieldOf = () => {
    if (kind.together || kind.stage !== undefined) return road;
    fields[kind.id] ||= kind.id === 'targets' ? new RangeField(view) : new CourseField(view, kind);
    return fields[kind.id];
  };

  function setOut(next) {
    seed = next;
    const hero = heroById(store.party[0]);
    if (field !== fieldOf()) field?.away?.();
    field = fieldOf();
    field.resize();
    // Feet sound as the ground does.
    audio.setWorld(kind.stage ?? 0);
    ui().questOn(!!kind.together);
    // The arrows of a horse race before this one.
    ui().setSpeed(null);
    sent = 0;
    came = new Map();
    order = null;
    endAt = null;
    asked = false;
    seen = 0;
    rivals = new Map();
    if (kind.together) {
      const those = party.length ? party : players.length ? players : [{ n: me ?? 0, name: store.boardName, hero: hero.id }];
      quest.setOut(seed, { field, party: those, me, free }, (i, hop) => line?.say({ t: 'hop', i, hop }));
      ({ run } = quest);
      return;
    }
    const laneOf = (n) => Math.max(0, (party.length ? party : players).findIndex((p) => p.n === n));
    run = createRun(kind.id, seed, laneOf(me));
    field.fresh(hero);
    const others = players.filter((p) => p.n !== me);
    field.bring(others.map((p) => heroById(p.hero)));
    others.forEach((p, i) => rivals.set(p.n, { ...createRival(kind.id, seed, laneOf(p.n)), player: p, place: i }));
  }

  // The panel, as things stand.
  function show() {
    if (choosing) return undefined;
    const leads = me === host;
    const lead1 = players.find((p) => p.n === host);
    const here = players.filter((p) => p.here).length;
    if (phase === 'racing' && !run.over) return kind.together ? undefined : ui().showRace(null);
    const row = (p, note, place) => ({ hero: p.hero, name: called(p), me: p.n === me, away: !p.here, note, place });
    const begin = { go: phase === 'over' ? 'Again' : 'Begin', can: leads && here > 1, call: true };
    const waits = leads ? '' : ` ${lead1 ? called(lead1) : 'Your friend'} begins the ${phase === 'over' ? 'next' : kind.together ? 'quest' : 'race'}.`;
    if (kind.together && phase) {
      const { title, line: how, note } = quest.ending();
      const rows = players.map((p) => row(p, party.some((q) => q.n === p.n) ? note : 'Ready', ''));
      if (phase === 'racing') return ui().showRace({ title, line: how, rows });
      return ui().showRace({ title, on: kind.name, change: true, line: `${how}${waits}`, rows, ...begin });
    }
    if (phase === 'racing') {
      const done = players.filter((p) => came.has(p.n)).sort((a, b) => came.get(a.n) - came.get(b.n));
      const rest = players.filter((p) => !came.has(p.n) && p.n !== me);
      return ui().showRace({
        title: done[0]?.n === me ? 'You won the race' : 'You made it',
        line: 'Your friends are still riding.',
        rows: [...done.map((p, i) => row(p, clock(came.get(p.n)), PLACES[i])), ...rest.map((p) => row(p, 'Riding', ''))],
      });
    }
    if (phase === 'over') {
      const mine = order.findIndex((o) => o.n === me);
      const rows = order.map((o, i) => [players.find((p) => p.n === o.n), o, i]).filter(([p]) => p);
      // Whoever came to watch the end of it is there too.
      const fresh = players.filter((p) => !order.some((o) => o.n === p.n));
      return ui().showRace({
        title: mine === 0 ? 'You won the race' : `You came ${PLACES[mine] || 'late'}`,
        on: kind.name,
        change: true,
        line: waits.trim(),
        rows: [...rows.map(([p, o, i]) => row(p, o.ticks === null ? `${kind.step} ${o.at}` : clock(o.ticks), PLACES[i])), ...fresh.map((p) => row(p, 'Ready', ''))],
        ...begin,
      });
    }
    return ui().showRace({
      title: kind.together ? 'Quest' : 'Race',
      on: kind.name,
      change: true,
      line: here > 1 ? `${kind.line}${waits}` : 'Your friends can join you under Social. You can also send them the link.',
      rows: players.map((p) => row(p, p.here ? 'Ready' : 'Away', '')),
      ...begin,
    });
  }

  function sorry(why) {
    if (kind.together) quest.pay();
    shutChoice();
    line = null;
    phase = null;
    ui().showRace({ title: 'Race', line: SORRY[why] || SORRY.gone, rows: [] });
  }

  function shutChoice() {
    if (!choosing) return;
    choosing = false;
    ui().chooseRace(null);
  }

  function hear(m) {
    if (m.t === 'you') me = m.n;
    if (m.t === 'room') {
      ({ host, players } = m);
      if (m.phase === 'waiting') phase = null;
      if (phase !== 'racing' && m.kind !== kind.id) {
        kind = raceKind(m.kind);
        party = [];
        setOut(1);
      }
      ui().setTrack(track());
      // At the end of a race the places come right after this. Whoever joins between two races has none to wait for.
      if (m.phase !== 'over' || order || phase !== 'racing') show();
    }
    if (m.t === 'go') {
      shutChoice();
      ({ party, free } = m);
      if (seed !== m.seed || !phase || kind.id !== m.kind) {
        kind = raceKind(m.kind);
        setOut(m.seed);
      }
      // The horses have the music of the Town Builder. Everything else has its own.
      audio.setScene(kind.id === 'race' ? 'camelot' : kind.stage === undefined && !kind.together ? 'sidequests' : 'stage');
      phase = 'racing';
      ui().showRace(null);
      if (kind.together) quest.begin();
      goAt = performance.now() + m.in;
      goDate = Date.now() + m.in;
      countdown = createCountdown(RACE.count);
      ui().setTrack(track());
      show();
      if (run.finished) line.say({ t: 'in', ticks: run.ticks });
    }
    if (kind.together && m.t === 'hop') run.hear(m.i, m.hop);
    if (kind.together && m.t === 'all') run.hearAll(m.hops);
    if (m.t === 'hop') rivals.get(m.n)?.hear(m.i, m.hop);
    if (m.t === 'all') rivals.get(m.n)?.hearAll(m.hops);
    if (m.t === 'again') line.say({ t: 'all', hops: run.told });
    if (m.t === 'in' && !kind.together) {
      for (const { n, ticks } of m.in) {
        if (!came.has(n) && n !== me) audio.chime();
        came.set(n, ticks);
      }
      endAt = performance.now() + m.left;
      show();
    }
    if (m.t === 'over') {
      ({ order } = m);
      phase = 'over';
      audio.chargeStop();
      if (kind.together) {
        quest.pay();
        ui().askToGoOn(null);
      } else audio.results(order[0].n === me);
      show();
    }
    if (m.t === 'sorry') sorry(m.why);
    if (m.t === 'lost' && m.forGood) sorry('lost');
  }

  // How far along each is, for the line at the top.
  const track = () => players.map((p) => ({ n: p.n, hero: p.hero, me: p.n === me, away: !p.here }));

  function handle(e) {
    field.onEvent(e);
    // Only The Targets are won by points.
    hearCourse(e, { audio, field, ui: ui(), pays: kind.id === 'targets' ? 'score' : '' });
    if (kind.stage !== undefined) hearRoad(e);
    if (e.type !== 'over') return;
    cameIn();
  }

  function cameIn() {
    came.set(me, run.ticks);
    line?.say({ t: 'in', ticks: run.ticks });
    show();
  }

  // What only happens on the quest's road.
  function hearRoad(e) {
    if (e.type === 'strain') audio.strain(e.how, e.quarter);
    if (e.type === 'gaveWay') audio.giveWay(e.how);
    if (e.type === 'relay') audio.relay();
    if (e.type === 'splash' && !e.wet) audio.splash(view.groundAt(e));
  }

  // Tells the friends of every hop not told of yet.
  function tell() {
    for (; sent < run.told.length; sent++) line?.say({ t: 'hop', i: sent, hop: run.told[sent] });
  }

  function count() {
    const left = countdown(passed());
    if (left === null) return;
    ui().countDown(left ? String(left) : 'Go');
    if (left) audio.tick();
    else audio.cue('tucket');
  }

  // A race that everybody has just left may close while this leads back to it. Then there is a new one to be had.
  async function openOwn(mine, on, again) {
    const { code: made } = await openRace({ ...store, hero: store.party[0] });
    // Left while it was still being asked for.
    if (line !== mine) return;
    if (!made) return void sorry('away');
    code = made;
    const own = joinRace(code, { ...store, hero: store.party[0], kind: on }, (m) => {
      if (!again || me !== null || !(m.t === 'lost' || m.why === 'gone')) return void hear(m);
      own.leave();
      line = mine;
      openOwn(mine, on, false);
    });
    line = own;
  }

  return {
    // Into the race with that code, or into a new one.
    async enter(into = '', on = 'race') {
      kind = raceKind(on);
      players = [];
      me = null;
      host = null;
      phase = null;
      party = [];
      choosing = false;
      setOut(1);
      open();
      field.resize();
      ui().raceOn(true);
      ui().questOn(!!kind.together);
      ui().showRace({ title: 'Race', line: 'One moment.', rows: [] });
      const mine = {};
      line = mine;
      code = into;
      if (into) line = joinRace(code, { ...store, hero: store.party[0] }, hear);
      else await openOwn(mine, on, true);
    },

    begin() {
      line?.say({ t: 'go', free: freeContinues(store) });
    },

    // Anyone can choose what they do next, without anybody leaving.
    change() {
      ui().showRace(null);
      choosing = true;
      const done = () => {
        choosing = false;
        show();
      };
      ui().chooseRace({
        heroId: store.party[0],
        pick(on) {
          if (on !== kind.id) line?.say({ t: 'kind', kind: on });
          done();
        },
        back: done,
      });
    },

    // To whether the quest goes on.
    answer(yes) {
      quest.answer(yes);
    },

    quit() {
      if (kind.together) quest.pay();
      line?.leave?.();
      line = null;
      phase = null;
      audio.chargeStop();
      ui().askToGoOn(null);
      ui().showRace(null);
      ui().raceOn(false);
      field.away?.();
      audio.setWorld(0);
      leave();
    },

    code: () => code,

    down() {
      if (on() && run.press(lead())) audio.chargeStart();
    },

    up() {
      if (!on() || !run.release(lead())) return;
      audio.chargeStop();
      if (!kind.together) tell();
    },

    cancel() {
      run.cancel();
      audio.chargeStop();
    },

    // Nobody waits, so there is only the way out. Out of sight, the hero stands still until the player is back.
    pause(hidden = false) {
      this.cancel();
      return !hidden && !run.over && phase === 'racing';
    },

    resume() {},

    frame(dt, now) {
      if (phase === 'racing') {
        // A phone that slept may have stopped the finer clock.
        const slept = Date.now() - goDate - (performance.now() - goAt);
        if (Math.abs(slept) > 400) {
          goAt -= slept;
          if (endAt !== null) endAt -= slept;
        }
        count();
        const until = Math.floor(passed() / TICK);
        if (kind.together) {
          if (until > 0 && !run.over) {
            const leader = (players.find((p) => p.n === host && p.here) || players.find((p) => p.here))?.n;
            quest.step(until, leader, players);
            if (run.over) cameIn();
          }
          return void quest.render(dt, now, passed());
        }
        while (run.ticks < until && on()) run.step();
        if (endAt !== null && performance.now() >= endAt && !run.over && !asked) {
          asked = true;
          this.cancel();
          line?.say({ t: 'at', at: run.reached });
        }
        tell();
        run.drain(handle);
        if (until > seen) {
          // Whoever is in goes on being glad.
          for (let n = Math.min(8, until - seen); n > 0 && run.over; n--) run.step();
          for (const rival of rivals.values()) rival.step(until);
          seen = until;
        }
      }
      if (kind.together) return void quest.render(dt, now, 0);
      for (const rival of rivals.values()) rival.run.drain((e) => field.onRival(rival.place, e));
      const alpha = phase === 'racing' && !run.over ? Math.max(0, Math.min(1, passed() / TICK - run.ticks)) : 1;
      field.company = [...rivals.values()].map((r) => ({ run: r.run, alpha: phase === 'racing' ? Math.max(0, passed() / TICK - seen) : 1, hidden: players.every((p) => p.n !== r.player.n) }));
      // Whoever is in looks on: at the one who is farthest of those still riding.
      const riding = [...rivals].filter(([n, r]) => !came.has(n) && !r.run.over && players.some((p) => p.n === n && p.here));
      riding.sort(([, a], [, b]) => b.run.reached - a.run.reached);
      field.watch = phase === 'racing' && run.over && riding.length ? riding[0][1].run : null;
      field.render(run, dt, now, alpha);
      ui().moveTrack([[me, run.reached / kind.last], ...[...rivals].map(([n, r]) => [n, came.has(n) ? 1 : r.run.reached / kind.last])]);
      ui().setTags([...rivals.values()].map((r) => ({ name: called(r.player), at: phase ? field.over(r.place) : null, up: r.place })));
      ui().setSpeed(on() && kind.id === 'race' ? run.speed : null);
      ui().setClock(phase === 'racing' && endAt !== null ? Math.max(0, (endAt - performance.now()) / 1000) : null);
    },

    resize() {
      field?.resize();
    },

    isDaily: () => false,
    hops: () => (kind.together && phase ? run.reached : 0),
    lesson: () => [''],
    gold: () => (kind.together && phase ? run.sim.score.total : 0),
    charge: () => run?.charge || 0,
    streak: () => (phase === 'racing' && !run.over ? run.streak : 0),
    owed: () => (kind.together && phase === 'racing' ? quest.owed() : 0),
    get field() {
      return field;
    },
    get run() {
      return run;
    },
  };
}
