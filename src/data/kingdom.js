// Expand the Kingdom: what all players fill together, one step after another, once their own Camelot is done.
// A full quest with every works standing brings a good player about 2,000 to 3,700 gold, 235 wood, 245 stone and 45
// prestige. The amounts of each step stand to one another nearly as those do, so that all four fill at a like pace.
// `until` is when the countdown of a step runs out, in UTC. What it opens does not come before then, and giving goes on after.
export const KINGDOM = [
  { opens: 'New Stage', art: 'grows-stage', until: Date.UTC(2027, 1, 1), needs: { gold: 50_000, wood: 5_000, stone: 5_000, prestige: 1_000 } },
  { opens: 'New Person', art: 'grows-person', unknown: true, needs: { gold: 250_000, wood: 25_000, stone: 25_000, prestige: 5_000 } },
  // `reserved` stands in the place of the four until the game is in the stores.
  { opens: 'New Quest', art: 'grows-quest', needs: { gold: 1_000_000, wood: 100_000, stone: 100_000, prestige: 20_000 }, reserved: 'This is reserved for the official app, not testing.' },
];

// The least that one press gives.
export const HANDFUL = { gold: 25, wood: 5, stone: 5, prestige: 1 };

// What the server takes from one player at most. It goes by their rides: wood and stone for `each` platform, and all of it
// `times` over, as it does not see the quests among friends. `spare` is for what was earned before they had a name, and
// only for those it has seen find the Grail, so that a new name brings nothing.
export const EARNED = { each: 0.65, times: 2, spare: { gold: 5_000, wood: 1_000, stone: 1_000, prestige: 200 } };
