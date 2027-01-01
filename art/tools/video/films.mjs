// What each film shows. The words tell a story and never what is on the screen; great moments have none (docs/marketing.md).
// kind, arg: what is played, as in play.mjs, or `camelot` with how far it is built (0 to 4). hero: who rides. lead: seconds of play before the camera runs.
// miss: the knight falls on the first hop after so many seconds. zoom: from, to, and the point it closes in on, in percent.
// same: the words of the scene before stay. size: of the words. white: when it starts to fade to white, in seconds.
// songs: for each, where in the song the film begins, and the second of the film at which each scene begins, on the beats; then the card, and the end.
export const SONGS = { sun: 'sun-explodes-492714.mp3', devotion: 'devotion-388145.mp3' };
const CARD = { title: 'Lance-a-Hop', line: 'Quest for the Holy Grail', when: 'Download on the<br>App Store' };
const NEAR = [2.1, 2.25, 50, 0], BEAST = [1.5, 1.8, 50, 32];
export const FILMS = {
  quest: {
    songs: { sun: { from: 0, cuts: [0, 3.4, 5.9, 8.4, 10.2, 12, 13.72, 15.43, 17.05, 19.2, 22.3] } },
    scenes: [
      { kind: 'road', arg: 1, lead: 4, words: 'Calling all knights,<br>princes and princesses', size: 42 },
      { kind: 'camelot', arg: 4, words: 'Camelot<br>needs you!', zoom: NEAR },
      { kind: 'road', arg: 4, hero: 'arthur', lead: 4, words: 'Gather<br>your heroes' },
      { kind: 'road', arg: 6, hero: 'guinevault', lead: 4, words: 'Ride through<br>marsh and mine' },
      { kind: 'road', arg: 7, hero: 'merlin', lead: 4, words: 'Ride through<br>marsh and mine', same: true },
      { kind: 'road', arg: 8, hero: 'percivault', lead: 4, words: 'Over the roof<br>of the world' },
      { kind: 'road', arg: 9, lead: 4, words: 'And into<br>the fire' },
      { kind: 'dragon', lead: 11, zoom: BEAST },
      { kind: 'road', arg: 10, lead: 3, words: 'For what no one<br>has ever found', white: 1.3 },
    ],
  },
  dragon: {
    songs: { sun: { from: 7.2, cuts: [0, 2.4, 4.8, 8.23, 12, 15.1] } },
    scenes: [
      { kind: 'road', arg: 3, lead: 4, words: 'They said the road<br>was quiet' },
      { kind: 'road', arg: 5, lead: 4, words: 'They said the road<br>was quiet', same: true },
      { kind: 'dragon', lead: 11.8, zoom: BEAST },
      { kind: 'dragon', lead: 20, words: 'They said<br>a lot of things', zoom: [1.1, 1.25, 50, 45] },
    ],
  },
  lands: {
    songs: { devotion: { from: 0, cuts: [0, 2.8, 5.2, 7.6, 10, 12.4, 14.8, 17.2, 19.6, 23.1] } },
    scenes: [
      { kind: 'road', arg: 1, lead: 5, words: 'Where does<br>this road end?' },
      { kind: 'road', arg: 2, hero: 'galahop', lead: 4, words: 'Where does<br>this road end?', same: true },
      { kind: 'road', arg: 4, hero: 'bounceivere', lead: 4, words: 'Ask anyone' },
      { kind: 'road', arg: 5, hero: 'uther', lead: 4, words: 'Some say<br>in the dark' },
      { kind: 'road', arg: 7, hero: 'lady', lead: 4, words: 'Some say<br>in the dark', same: true },
      { kind: 'road', arg: 8, hero: 'arthur', lead: 4, words: 'Some say<br>in the ice' },
      { kind: 'road', arg: 9, hero: 'merlin', lead: 4, words: 'Some say<br>in the fire' },
      { kind: 'road', arg: 10, lead: 3, words: 'Go and see', white: 1.5 },
    ],
  },
  fall: {
    songs: { devotion: { from: 10, cuts: [0, 3, 6, 9.6, 13.1] } },
    scenes: [
      { kind: 'road', arg: 3, lead: 4, miss: 0.2, words: 'A true knight<br>never stumbles' },
      { kind: 'road', arg: 8, lead: 4, miss: 0.2, words: 'A true knight<br>never falls' },
      { kind: 'road', arg: 9, lead: 4, words: 'A true knight<br>rides again' },
    ],
  },
  // The side quests are moments in a greater tale, never the tale itself (the owner, 2027-01-01).
  legend: {
    songs: { sun: { from: 0, cuts: [0, 3.4, 5.9, 8.4, 12, 13.72, 15.43, 19.2, 22.3] } },
    scenes: [
      { kind: 'road', arg: 2, lead: 4, words: 'Nobody is<br>born a legend' },
      { kind: 'road', arg: 5, lead: 4, words: 'Nobody is<br>born a legend', same: true },
      { kind: 'road', arg: 3, lead: 4, miss: 0.1, words: 'It takes<br>a fall or two' },
      { kind: 'joust', lead: 3.4, words: 'A little<br>courage' },
      { kind: 'village', lead: 12, words: 'A lot<br>of heart', zoom: [1, 1.08, 50, 60] },
      { kind: 'brigade', lead: 8, words: 'A lot<br>of heart', same: true },
      { kind: 'camelot', arg: 4, words: 'And one day<br>they tell your tale', zoom: NEAR },
    ],
  },
  camelot: {
    songs: { devotion: { from: 10, cuts: [0, 2.4, 4.8, 7.2, 9.6, 13.1] } },
    scenes: [
      { kind: 'camelot', arg: 0, words: 'Every kingdom<br>begins as a dream', zoom: NEAR },
      { kind: 'camelot', arg: 2, words: 'Every kingdom<br>begins as a dream', same: true, zoom: NEAR },
      { kind: 'camelot', arg: 3, words: 'What will<br>they sing of yours?', zoom: NEAR },
      { kind: 'camelot', arg: 4, words: 'What will<br>they sing of yours?', same: true, zoom: NEAR },
    ],
  },
};
for (const f of Object.values(FILMS)) f.card = CARD;
