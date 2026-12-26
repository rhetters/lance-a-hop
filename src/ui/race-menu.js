// What friends do together: the quest, or a race on horses, a course of the Daily, or a stage of the map, which opens the
// painted map itself.
import { RACE_ON } from '../data/race.js';
import { picture } from './parts.js';

const $ = (id) => document.getElementById(id);

const PICTURES = { tower: 'b-tower', logs: 'o-log', lantern: 'm-mooring', targets: 'daily-challenge' };

export function createRaceMenu({ show, sheetMode, map }) {
  // `pick` is told what was chosen, and `back` that nothing was.
  let now = null;

  function shut() {
    show($('race-pick'), false);
    sheetMode(false);
    now = null;
  }

  function option(art, name, line, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'opt pick';
    const text = document.createElement('span');
    const small = document.createElement('small');
    small.textContent = line;
    text.append(name, small);
    b.append(picture(art, false), text);
    b.addEventListener('click', fn);
    return b;
  }

  function fill(title, options, back) {
    $('race-pick-title').textContent = title;
    $('race-pick-list').replaceChildren(...options);
    $('race-pick-back').onclick = back;
    show($('race-pick'), true);
    sheetMode(true);
  }

  function choose(id) {
    const { pick } = now;
    shut();
    pick(id);
  }

  function first() {
    fill('Play together', [
      option('side-joust', 'Race', 'All at once, first to the end wins', races),
      option('grail', 'Quest', 'Take turns and split the gold', () => choose(RACE_ON.quest.id)),
    ], () => {
      const { back } = now;
      shut();
      back?.();
    });
  }

  function races() {
    fill('Race', [
      option('side-joust', 'Horses', 'Carrots on a tournament track', () => choose(RACE_ON.horses.id)),
      option('daily-challenge', 'Dailies', 'Any of the other courses', dailies),
      option('map', 'Map', 'Any of the ten stages', stages),
    ], first);
  }

  function dailies() {
    fill('Dailies', RACE_ON.dailies.map(({ id, name, how }) => option(PICTURES[id], name, how, () => choose(id))), races);
  }

  function stages() {
    show($('race-pick'), false);
    const { heroId } = now;
    map.showRaces({
      heroId,
      names: RACE_ON.stages.map((s) => s.short),
      lines: RACE_ON.stages.map((s) => s.line),
      pick: (stage) => choose(RACE_ON.stages[stage].id),
      back: races,
    });
  }

  return {
    // Or null, when it is too late to choose.
    chooseRace(how) {
      if (!how) {
        shut();
        map.showRaces(null);
        return;
      }
      now = how;
      first();
    },
  };
}
