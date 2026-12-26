// A race: friends on one course at the same time. Both the game and the server go by these.
export const RACE = {
  // Goes up whenever a change would make a course or a hop come out differently, so that all in a race have the same game.
  rules: 1,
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
