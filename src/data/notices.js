// What the scroll on the menu says, in the owner's own plain words to the players. Two or three short lines
// at most: take an old one out when a new one goes in. Whenever the `line` of the first one changes, the parchment pulses for every
// player until they open it.
export const TIDINGS = [
  { title: 'Leaderboards Active!', line: 'Leaderboards are now active. Claim a name and set your score!' },
  { title: 'New: Side Quests', line: 'Play them to earn extra gold.' },
];

// What the page for tips says, the owner's words too.
export const GIFT = 'This game is free, and awesome! If you enjoy it, you can leave a gift.';

// What Pay says until there is a way to pay.
export const GIFT_LATER = "Yeah.. this isn't implemented yet, but you have a good heart. Thank you!";

// What it says when the store takes its time with a payment, and when it cannot be reached.
export const GIFT_SLOW = 'Your gift is on its way. Thank you!';
export const GIFT_AWAY = 'The store cannot be reached. Try again soon.';

// What a tip to the maker is called, from the least to the most. The `id` is its name in both stores, and never changes. The owner's prices are $1, $4 and
// $8; they are entered in the stores, which turn them into each country's money.
export const TIPS = [{ id: 'gift_crust', name: 'A crust', art: 'crust' }, { id: 'gift_pie', name: 'A pie', art: 'pie' }, { id: 'gift_feast', name: 'A feast', art: 'feast' }];
