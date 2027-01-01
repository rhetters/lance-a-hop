// What the scroll on the menu says, in plain words from the owner to the players. Two or three short lines
// at most: take an old one out when a new one goes in. Whenever the `line` of the first one changes, the parchment pulses for every
// player until they open it.
export const TIDINGS = [
  { title: 'The Quest Begins', line: 'Welcome, and thank you for being here from the start. The Holy Grail is out there, and Sir Lance-a-Hop needs your help to find it.' },
  { title: 'Bring Your Friends', line: 'Choose a name and take your place on the leaderboard. Then share a code and race a friend.' },
  { title: 'Fair Play', line: 'No ads, and nothing for sale that helps you win. Just you, your thumb and a brave knight.' },
];

// What the page for gifts says, the owner's words too.
// The sum goes up with what the game costs him.
export const GIFT = 'One person makes this game, and it will always be free. The tools and the app store cost about $75 a month. Every gift helps.';
export const GIFT_BADGE = ['Unlocks your Contributor Badge', 'Displayed next to your name on the leaderboards'];
export const GIFT_FREE = 'No pressure at all. Thank you for making the realm possible.';

// What Give Gift says until there is a way to pay.
export const GIFT_LATER = "Yeah.. this isn't implemented yet, but you have a good heart. Thank you!";

// What it says when the store takes its time with a payment, and when it cannot be reached.
export const GIFT_SLOW = 'Your gift is on its way. Thank you!';
export const GIFT_AWAY = 'The store cannot be reached. Try again soon.';

// What Rate Game says where there is no store to go to.
export const REVIEW_LATER = 'Reviews open once the game is in the app stores. Thank you for asking.';

// When rides could not be counted: in an old game after an update is out, and in the new one for those that still waited from before.
// On the ribbon: the small line, and the large one of 13 letters at most.
export const OLD_GAME = ['A new version awaits', 'Please Update'];
export const OLD_RIDES = ['The rules have changed', 'Ride Again'];

// The most letters that fit in a note to the maker. The server holds to it too.
export const NOTE_MOST = 500;

// What a gift is called, from the least to the most. The `id` is its name in both stores, and never changes. The owner's prices are $1, $4 and
// $8; they are entered in the stores, which turn them into each country's money.
export const TIPS = [
  { id: 'gift_crust', name: 'A Crust', art: 'crust', line: 'A warm thank you' },
  { id: 'gift_pie', name: 'A Pie', art: 'pie', line: 'Helps with the upkeep' },
  { id: 'gift_feast', name: 'A Feast', art: 'feast', line: 'Top Supporter' },
];
