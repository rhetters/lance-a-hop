// What each film shows. `lead`: how long the play runs before the camera does, in ms. `long`: seconds.
const SOON = { title: 'Lance-a-Hop', line: 'Your horse is saddled<br>Soon on iPhone', long: 3 };
export const FILMS = {
  quest: {
    scenes: [
      { kind: 'dragon', lead: 9000, long: 3.8, words: 'There is a dragon<br>to slay' },
      { kind: 'joust', lead: 6500, long: 3.6, words: 'A joust<br>to win' },
      { kind: 'village', lead: 14000, long: 3.4, words: 'A city<br>to save' },
      { kind: 'road', arg: 5, lead: 4000, long: 2.4, words: 'Through<br>dark forests' },
      { kind: 'road', arg: 8, lead: 4000, long: 2.2, words: 'Over frozen<br>peaks' },
      { kind: 'road', arg: 9, lead: 4000, long: 2.2, words: 'And a burning<br>castle' },
      { kind: 'last', lead: 1500, long: 3.4, words: 'To find<br>the Holy Grail' },
    ],
    card: SOON,
  },
};
