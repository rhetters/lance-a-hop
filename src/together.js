// The quest among friends, for race.js to run: whose turn it is, what is asked of whom, how it sounds, and who gets what.
import { TICK } from './data/config.js';
import { heroById } from './data/heroes.js';
import { nameOf } from './data/names.js';
import { RACE } from './data/race.js';
import { WORLDS } from './data/worlds.js';
import { hearCourse } from './daily.js';
import { buzz } from './platform/buzz.js';
import { worldOf } from './sim/generation.js';
import { learn } from './sim/levels.js';
import { createSharedQuest, shareOf } from './sim/shared-quest.js';

const gained = ({ gold, prestige }) => `${gold} gold${prestige ? ` and ${prestige} ${prestige > 1 ? 'flags' : 'flag'}` : ''}`;

// `gain` puts a share into the purse, `rose` tells of a hero's new level at a place on the screen, and `hearRoad` is what only happens on the road.
export function createTogether({ view, store, audio, ui, gain, rose, hearRoad }) {
  let run = null;
  let field = null;
  let party = [];
  let me = null;
  let seed = 0;
  // What this quest has given already, if the game was closed in the middle of it.
  let had = { gold: 0, prestige: 0 };
  let jumps = 0;
  // What the panel asks, and of whom.
  let offer = null;
  let asked = '';
  // Since when the rider has been away.
  let awaySince = null;

  const riderOf = (n) => party.find((p) => p.n === n) || party[0];
  const called = (n) => nameOf(riderOf(n).name).short;
  const heroOf = (n) => heroById(riderOf(n).hero);

  function dress() {
    field.fresh(heroOf(run.rider));
    faces();
  }

  function faces() {
    ui().setRiders(party.map((p) => p.hero), run.sim.rider);
  }

  function sign() {
    if (run.mine) ui().announce('Your turn', heroOf(me).name);
    else ui().announce('Now rides', called(run.rider));
  }

  // So that a quest left and come back to is not paid for twice.
  function due() {
    const { gold, prestige } = shareOf(run);
    return { gold: Math.max(0, gold - had.gold), prestige: Math.max(0, prestige - had.prestige) };
  }

  function pay() {
    if (!run?.sim.started) return;
    const now = due();
    if (!now.gold && !now.prestige) return;
    had = { gold: had.gold + now.gold, prestige: had.prestige + now.prestige };
    store.shared = { seed, ...had };
    gain(now);
  }

  function handle(e) {
    field.onEvent(e);
    hearCourse(e, { audio, field, ui: ui(), gold: true, felt: run.mine });
    hearRoad(e);
    if (e.type === 'land' && e.points > 0) {
      ui().earn(view.project(e.x, 1.1, e.z), e.points, e.kind === 'perfect');
      if (run.mine && learn(store, riderOf(me).hero, e.kind === 'perfect')) rose(riderOf(me).hero, run.sim.gen.get(e.index), view.project(e.x, -2, e.z));
    }
    if (e.type === 'relay') {
      field.hero = heroOf(run.rider);
      view.setHero(field.hero);
      faces();
      sign();
      if (run.mine) buzz('land');
    }
    if (e.type === 'arch') audio.fanfare();
    if (e.type === 'world') {
      audio.setWorld(e.world);
      audio.arrive();
      ui().announce(`Stage ${e.world + 1}`, WORLDS[e.world].name);
    }
    if (e.type === 'ask') offer = e;
    if (e.type === 'grail') {
      audio.setScene('grail');
      audio.triumph();
    }
    if (e.type === 'results') audio.setScene('results');
  }

  // Everybody has fallen. Whoever leads decides, and the others see who that is.
  function ask(leader) {
    const now = run.mode === 'asking' && offer ? `${leader} ${offer.price} ${offer.gold}` : '';
    if (now === asked) return;
    asked = now;
    ui().askToGoOn(null);
    ui().showRace(null);
    if (!now) return;
    if (leader === me) return void ui().askToGoOn(offer);
    const price = offer.price ? `for ${offer.price} of the ${offer.gold} gold` : 'for free';
    ui().showRace({ title: 'Ride on?', line: `Everyone has fallen. ${called(leader)} decides whether you rise again ${price}.`, rows: [] });
  }

  return {
    get run() { return run; },

    // `how` is the place to draw it, who rides, which of them this is, and the continues that are free.
    setOut(next, how, tell) {
      seed = next;
      ({ field, party, me } = how);
      run = createSharedQuest(seed, { party: party.map((p) => p.n), me, free: how.free, tell });
      jumps = 0;
      offer = null;
      asked = '';
      awaySince = null;
      had = store.shared?.seed === seed ? { gold: store.shared.gold, prestige: store.shared.prestige } : { gold: 0, prestige: 0 };
      dress();
    },

    begin: sign,

    // `until` is how many ticks have gone by, `leader` who decides, and `players` who is still there.
    step(until, leader, players) {
      run.step(until);
      if (run.jumps !== jumps) {
        jumps = run.jumps;
        audio.setWorld(worldOf(run.sim.cur));
        if (run.mode === 'asking') run.sim.askAgain();
        dress();
      }
      run.drain(handle);
      ask(leader);
      const rider = players.find((p) => p.n === run.rider);
      if (run.over || rider?.here) awaySince = null;
      else awaySince ??= performance.now();
      // Whoever has left is not waited for, and whoever lost the way for as long as in a race.
      if (awaySince !== null && leader === me && (!rider || performance.now() - awaySince > RACE.wait * 1000)) run.passOver();
    },

    answer(yes) {
      run.answer(yes);
      if (yes) audio.treasure();
    },

    render(dt, now, passed) {
      field.company = [];
      field.watch = null;
      const u = passed / TICK;
      field.render(run, dt, now, passed > 0 && !run.over ? u - Math.floor(u) : 1);
      ui().setTags(run.mine || run.over ? [] : [{ name: called(run.rider), at: field.overHero(), up: 0 }]);
    },

    pay,

    // What would be lost if the game were closed now. It is given when the game is opened again.
    owed() {
      if (!run?.sim.started) return 0;
      const now = due();
      store.shared = { seed, gold: had.gold + now.gold, prestige: had.prestige };
      return now.gold;
    },

    // For the panel at the end.
    ending() {
      const { score } = run.sim;
      const share = shareOf(run);
      return {
        title: run.finished ? 'You found the Holy Grail' : 'The quest is over',
        line: `You reached the ${WORLDS[worldOf(run.reached)].name} and won ${score.total} gold. Each of you gets ${gained(share)}.`,
        note: `+${share.gold}`,
      };
    },
  };
}
