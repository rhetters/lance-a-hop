// How to Play: the short road a newcomer learns on, what the ribbon says there, and what is told after it.

export const TUTORIAL = {
  // Every platform is this wide, wider than any on a quest.
  radius: 1.3,
  // From the middle of one platform to the next: a short hop, a long one, and from then on all the same.
  gaps: [3.1, 4.2],
  even: 3.4,
  // How many center landings in a row end it.
  streak: 3,
  // In seconds: how long a fallen hero lies there, how long one who missed the center stands there, how long a word of
  // praise stays, how long after it a tap is still taken as meant for it (and how soon after
  // a tap the cards come), and how long the last of them stays.
  lies: 0.1,
  stands: 0.4,
  praise: 1.3,
  late: 0.35,
  end: 1.6,
  // The scenery beside the road.
  seed: 11,
};

// Two short lines at most, as on every ribbon of the road.
export const TUTORIAL_WORDS = {
  hop: 'Press and hold the screen.\nLet go to jump.',
  far: 'The longer you hold,\nthe farther you jump.',
  center: 'Land in the center to\nget double score and XP.',
  streak: 'Now stay in the center.\nEach one in a row pays more.',
  well: 'Well jumped.',
  double: 'Well done.\nThat was double.',
  row: 'Well done.\nThat was a streak.',
  short: 'Too short.\nHold a little longer.',
  long: 'Too far.\nLet go a little sooner.',
  before: 'Just before the center.\nHold a little longer.',
  past: 'Just past the center.\nLet go a little sooner.',
};

// What all of it is for, one card after another.
export const TUTORIAL_CARDS = [
  { title: 'Build your kingdom', art: ['gold-bag', 'hall-2'], line: 'On a quest, your score is gold. Gold raises buildings, and they bring you new heroes and upgrades.' },
  { title: 'Grow your party', art: ['hero-galahop', 'hero-lance', 'hero-percivault'], line: 'In a bigger town, more heroes ride with you. When one falls, the next takes over. The best buildings give you free continues.' },
  { title: 'Find the Holy Grail', art: ['grail'], line: 'The Grail waits at the end of 10 stages. On the way, land by a trumpeter to win flags. They recruit new heroes.' },
];
