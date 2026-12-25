// Deeds: what there is to achieve, and how a player's own level is worked out from it. Each one is done once a
// count in the player's record (`recordOf` in src/sim/record.js) reaches its goal. The leaderboard's server uses this
// same list, so deploy it again after a change here.

// Those without `points` cannot be told again by the server, so they do not raise the player's level.
// The points go by how long simulated players of every skill needed for each: minutes for the first, dozens of hours of
// play for a streak of 50. All of them, with everyone at the top level, come to just enough for level RANK.most.
export const DEEDS = [
  // The road.
  { id: 'river', name: 'Wet Boots', how: 'Reach the River', points: 5, count: 'farthest', goal: 40 },
  { id: 'ramparts', name: 'Over the Moat', how: 'Reach the Ramparts', points: 10, count: 'farthest', goal: 120 },
  { id: 'marsh', name: 'Mud to the Knees', how: 'Reach the Marsh', points: 20, count: 'farthest', goal: 200 },
  { id: 'mountain', name: 'Thin Air', how: 'Reach the Mountain', points: 30, count: 'farthest', goal: 280 },
  { id: 'heavens', name: 'Above the Clouds', how: 'Reach the Heavens', points: 45, count: 'farthest', goal: 360 },
  { id: 'dry', name: 'Dry Boots', how: 'Reach the Fields, and nobody falls', points: 15, count: 'clean', goal: 80 },
  { id: 'light', name: 'Light Feet', how: 'Reach the Mine, and nobody falls', points: 90, count: 'clean', goal: 240 },
  // The Grail.
  { id: 'grail', name: 'The Cup Itself', how: 'Find the Holy Grail', points: 60, count: 'grails', goal: 1 },
  { id: 'grails', name: 'Five Cups', how: 'Find the Holy Grail 5 times', points: 90, count: 'grails', goal: 5 },
  { id: 'flawless', name: 'Not a Scratch', how: 'Find the Grail, and nobody falls', points: 160, count: 'cleanGrails', goal: 1 },
  { id: 'alone', name: 'Alone on the Road', how: 'Find the Grail with a party of one', points: 120, count: 'loneGrails', goal: 1 },
  // A steady thumb.
  { id: 'streak10', name: 'Steady Hand', how: 'A streak of 10', points: 25, count: 'streak', goal: 10 },
  { id: 'streak25', name: 'True Aim', how: 'A streak of 25', points: 130, count: 'streak', goal: 25 },
  { id: 'streak50', name: 'Dead Center', how: 'A streak of 50', points: 250, count: 'streak', goal: 50 },
  { id: 'perfect100', name: 'Well Practiced', how: '100 perfect landings', points: 10, count: 'perfects', goal: 100 },
  { id: 'perfect1000', name: 'A Thousand Times', how: '1000 perfect landings', points: 60, count: 'perfects', goal: 1000 },
  { id: 'flags', name: 'Banner Bearer', how: 'Win 100 flags', points: 30, count: 'flags', goal: 100 },
  { id: 'gold500', name: 'Heavy Purse', how: '500 gold in one quest', points: 20, count: 'gold', goal: 500 },
  { id: 'gold3000', name: 'Rich as a King', how: '3000 gold in one quest', points: 110, count: 'gold', goal: 3000 },
  { id: 'runs10', name: 'Well Traveled', how: 'Ride 10 quests', points: 5, count: 'runs', goal: 10 },
  { id: 'runs100', name: 'Old Boots', how: 'Ride 100 quests', points: 100, count: 'runs', goal: 100 },
  { id: 'hero10', name: 'Seasoned', how: 'A hero at level 10', points: 20, count: 'topLevel', goal: 10 },
  { id: 'hero25', name: 'Old Campaigner', how: 'A hero at level 25', points: 60, count: 'topLevel', goal: 25 },
  // The Daily and the side quests.
  { id: 'course', name: 'Fit for the Road', how: 'Finish a Daily', points: 20, count: 'courses', goal: 1 },
  { id: 'courses', name: 'Fully Trained', how: 'Finish all 5 Dailies', points: 120, count: 'courses', goal: 5 },
  { id: 'village', name: 'Village Watch', how: '100 gold at Save the Village', points: 55, count: 'village', goal: 100 },
  { id: 'joust', name: 'Champion of the Lists', how: '90 gold at The Joust', points: 80, count: 'joust', goal: 90 },
  { id: 'brigade', name: 'Fire Watch', how: '100 gold at Bucket Brigade', points: 60, count: 'brigade', goal: 100 },
  // Camelot and its people.
  { id: 'town', name: 'Market Day', how: 'Build a Town', count: 'tier', goal: 2 },
  { id: 'kingdom', name: 'Long Live Camelot', how: 'Build a Kingdom', count: 'tier', goal: 4 },
  { id: 'friends', name: 'Good Company', how: 'Recruit 3 people', count: 'people', goal: 3 },
  { id: 'table', name: 'A Full Table', how: 'Recruit everyone', count: 'people', goal: 9 },
];

// A level gained by a hero is worth so many points. The first level of the player takes `first`, each after it `more`, up to
// level `most`.
export const RANK = { hero: 2, first: 10, more: 5, most: 30 };
