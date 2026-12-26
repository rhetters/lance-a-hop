// A race: friends on one course at the same time. Both the game and the server go by these.
import { CONTINUE, QUEST, WORLD } from './config.js';
import { COURSES, DAILY, RANGE } from './dailies.js';
import { WORLDS } from './worlds.js';

export const RACE = {
  // Goes up whenever a change would make a course or a hop come out differently, so that all in a race have the same game.
  rules: 3,
  most: 4,
  // Seconds from Begin until they are off.
  count: 4,
  // Once the first is in, how long the others still have, and how long a race can take at the most.
  after: 45,
  longest: 300,
  // Seconds. A friend whose phone lost the way keeps their place for `wait`. After `idle` without anything the race closes.
  wait: 20,
  idle: 15 * 60,
};

// What friends can do together, by the word that the game and the server know it by: the quest, the horses, each course of
// the Daily, and each stage of the map. `last` is how many platforms, or carrots, come after the first.
const HORSES = {
  id: 'race', name: 'Horses', step: 'Carrot', last: DAILY.last,
  line: 'First to the last carrot wins. Every good landing makes your horse faster.',
};

// The quest itself, ridden together: the friends take turns and share the gold. It can take an hour.
const TOGETHER = {
  id: 'quest', name: 'The Quest', together: true, step: 'Platform', last: QUEST.last, longest: 3600,
  line: 'You take turns. When one falls, the next rides on. The gold is split evenly.',
};
// The most continues that can be free.
export const MOST_FREE = CONTINUE.prices.length;

// What makes each course what it is, in a few words for the menu.
const HOW = { tower: 'Hop up round the wall', logs: 'Logs that drift past', lantern: 'The lights go out', targets: `First to ${RANGE.goal} points` };

// The horses are a Daily too, and have a place of their own in the menu.
const dailies = COURSES.filter(({ id }) => id !== HORSES.id).map(({ id, name }) => (id === 'targets'
  ? { id, name, how: HOW[id], step: 'Points', last: RANGE.goal, line: `First to ${RANGE.goal} points wins. The far targets are worth the most.` }
  : { id, name, how: HOW[id], step: 'Platform', last: DAILY.last, line: 'First to the end wins. A fall only costs time.' }));

const stages = WORLDS.map(({ name }, stage) => {
  const next = WORLDS[stage + 1];
  return {
    id: `stage${stage + 1}`, stage, short: name, name: `Stage ${stage + 1} \u00b7 ${name}`, step: 'Platform',
    last: next ? WORLD.platformsPerWorld : QUEST.last - stage * WORLD.platformsPerWorld,
    line: `First to ${next ? `the ${next.name}` : 'the Holy Grail'} wins. A fall only costs time.`,
  };
});

export const RACE_ON = { quest: TOGETHER, horses: HORSES, dailies, stages };
const ALL = new Map([TOGETHER, HORSES, ...dailies, ...stages].map((k) => [k.id, k]));
export const isRaceKind = (id) => ALL.has(id);
export const raceKind = (id) => ALL.get(id) || HORSES;
