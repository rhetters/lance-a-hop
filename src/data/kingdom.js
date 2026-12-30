// Expand the Kingdom: what all players fill together, one step after another, once their own Camelot is done.
// A full quest with every works standing brings a good player about 2,000 to 3,700 gold, 235 wood, 245 stone and 45
// prestige. The amounts of each step stand to one another nearly as those do, so that all four fill at a like pace.
// `until` is when the countdown of a step runs out, in UTC. What it opens does not come before then, and giving goes on after.
export const KINGDOM = [
  { opens: 'New Daily', art: 'grows-daily', until: Date.UTC(2027, 1, 1), needs: { gold: 500_000, wood: 50_000, stone: 50_000, prestige: 10_000 } },
  { opens: 'New Character', art: 'grows-person', unknown: true, needs: { gold: 2_500_000, wood: 250_000, stone: 250_000, prestige: 50_000 } },
  { opens: 'New Quest', art: 'grows-quest', needs: { gold: 10_000_000, wood: 1_000_000, stone: 1_000_000, prestige: 200_000 } },
];

// The least that one press gives.
export const HANDFUL = { gold: 25, wood: 5, stone: 5, prestige: 1 };

// What the server takes from one player at most. It goes by their rides: wood and stone for `each` platform, and all of it
// `times` over, as it does not see the quests among friends. `spare` is for what was earned before they had a name, and
// only for those it has seen find the Grail, so that a new name brings nothing.
export const EARNED = { each: 0.65, times: 2, spare: { gold: 5_000, wood: 1_000, stone: 1_000, prestige: 200 } };
