// What each film shows. The words tell the story and never what is on the screen; great moments have none (docs/marketing.md).
// kind, arg: what is played, as in play.mjs, or `camelot`. hero: who rides. lead: seconds of play before the camera runs.
// zoom: from, to, and the point it closes in on, in percent. same: the words of the scene before stay. white: when it starts to fade to white, in seconds.
// cuts: for each song, the second at which each scene begins, on its beats; then the card, and the end.
export const SONGS = {
  sun: { file: 'sun-explodes-492714.mp3', cuts: [0, 3.4, 5.9, 8.4, 10.2, 12, 13.72, 15.43, 17.05, 19.2, 22.3] },
  devotion: { file: 'devotion-388145.mp3', cuts: [0, 2.8, 5.2, 7.6, 9.4, 11.2, 13, 14.8, 17.2, 19.6, 23.1] },
};
const SOON = { title: 'Lance-a-Hop', line: 'Quest for the Holy Grail', when: 'Soon on iPhone' };
export const FILMS = {
  quest: {
    songs: ['sun', 'devotion'],
    scenes: [
      { kind: 'road', arg: 1, lead: 4, words: 'Calling all knights,<br>princes and princesses', size: 42 },
      { kind: 'camelot', words: 'Camelot<br>needs you!', zoom: [2.1, 2.25, 50, 0] },
      { kind: 'road', arg: 4, hero: 'arthur', lead: 4, words: 'Gather<br>your heroes' },
      { kind: 'road', arg: 6, hero: 'guinevault', lead: 4, words: 'Ride through<br>marsh and mine' },
      { kind: 'road', arg: 7, hero: 'merlin', lead: 4, words: 'Ride through<br>marsh and mine', same: true },
      { kind: 'road', arg: 8, hero: 'percivault', lead: 4, words: 'Over the roof<br>of the world' },
      { kind: 'road', arg: 9, lead: 4, words: 'And into<br>the fire' },
      { kind: 'dragon', lead: 11, zoom: [1.5, 1.8, 50, 32] },
      { kind: 'road', arg: 10, lead: 3, words: 'For what no one<br>has ever found', white: 1.3 },
    ],
    card: SOON,
  },
};
