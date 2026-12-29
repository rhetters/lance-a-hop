// The names players may take on the leaderboard. Nobody types one, so there is never a rude name or a
// real one. A name is saved as its places in these lists: title, name, place and the word before them all. Those from
// before there was such a word have only three. Add to the ends, never move or remove.
const WORDS = [
  'Bold', 'Mighty', 'Lowly', 'Humble', 'Brave', 'Merry', 'Jolly', 'Gentle', 'Noble', 'Loyal',
  'Swift', 'Nimble', 'Sturdy', 'Steady', 'Quick', 'Quiet', 'Proud', 'Sleepy', 'Dizzy', 'Dusty',
  'Muddy', 'Rusty', 'Shiny', 'Golden', 'Silver', 'Iron', 'Wooden', 'Royal', 'Rustic', 'Rainy',
  'Sunny', 'Snowy', 'Windy', 'Foggy', 'Stormy', 'Frosty', 'Lucky', 'Hasty', 'Hungry', 'Thirsty',
  'Weary', 'Wary', 'Wise', 'Clever', 'Crafty', 'Daring', 'Dapper', 'Dainty', 'Dandy', 'Earnest',
  'Fabled', 'Famous', 'Fancy', 'Fearless', 'Fierce', 'Fiery', 'Forgetful', 'Friendly', 'Gallant', 'Giddy',
  'Glad', 'Gleaming', 'Grand', 'Great', 'Grumpy', 'Happy', 'Hardy', 'Hearty', 'Heroic', 'Honest',
  'Hopeful', 'Jaunty', 'Joyful', 'Keen', 'Kindly', 'Lanky', 'Leaping', 'Little', 'Lively', 'Lofty',
  'Lonely', 'Lost', 'Loud', 'Mellow', 'Mild', 'Modest', 'Mossy', 'Nervous', 'Patient', 'Peckish',
  'Peppery', 'Plucky', 'Polite', 'Portly', 'Prickly', 'Prudent', 'Puzzled', 'Quaint', 'Quirky', 'Ragged',
  'Rambling', 'Ready', 'Restless', 'Roaming', 'Rosy', 'Rowdy', 'Rugged', 'Salty', 'Secret', 'Shaggy',
  'Sheepish', 'Shy', 'Silent', 'Simple', 'Singing', 'Skipping', 'Sleek', 'Sly', 'Smiling', 'Sneezing',
  'Soggy', 'Solemn', 'Sparkling', 'Spirited', 'Spotted', 'Springy', 'Spry', 'Stately', 'Stout', 'Striped',
  'Stubborn', 'Sudden', 'Tall', 'Tidy', 'Timid', 'Tiny', 'Tireless', 'Trusty', 'Tumbling', 'Upright',
  'Valiant', 'Velvet', 'Vigilant', 'Wandering', 'Watchful', 'Whistling', 'Wild', 'Willing', 'Witty', 'Wobbly',
  'Worthy', 'Yawning', 'Young', 'Zealous', 'Cosy', 'Bashful', 'Bouncing', 'Bright', 'Cheerful', 'Curious',
];

const TITLES = ['Sir', 'Dame', 'Lord', 'Lady', 'Squire', 'Friar', 'Captain', 'Master'];

const NAMES = [
  'Hopwell', 'Leapold', 'Boundric', 'Springate', 'Vaultimer', 'Skipwith', 'Jumperdink', 'Bouncewick',
  'Hopkin', 'Lancelyn', 'Tumblewick', 'Prancibald', 'Frogmore', 'Hareward', 'Galopin', 'Steppington',
  'Lightfoot', 'Longshanks', 'Turnipseed', 'Buttercask', 'Barleycorn', 'Puddifoot', 'Merriweather', 'Oatley',
  'Thistlewood', 'Honeywell', 'Crumpet', 'Dumpling', 'Pottage', 'Quillfeather', 'Ironkettle', 'Featherstone',
  'Appleby', 'Birdwhistle', 'Bramblewood', 'Butterfield', 'Cobbleton', 'Cornhill', 'Dewberry', 'Elderwood',
  'Fernsby', 'Fiddlewood', 'Figgins', 'Goodfellow', 'Gooseberry', 'Greenleaf', 'Haycock', 'Hazelnut',
  'Jumpwell', 'Larkspur', 'Mapleton', 'Mossworth', 'Muffinger', 'Nettlebed', 'Nutkin', 'Peabody',
  'Pepperpot', 'Pipwell', 'Plumtree', 'Radish', 'Shortbread', 'Skylark', 'Windmere', 'Woolsey',
];

const PLACES = [
  'Dunmere', 'Oxbridge', 'Little Barrow', 'Great Barrow', 'Mudford', 'Goosegate', 'Applewick', 'Stonehay',
  'the Marsh', 'the Mill', 'the Long Field', 'the High Tower', 'Hollybrook', 'Candleford', 'Pigeonholt', 'Cheddarby',
  'Muckleton', 'Fernhollow', 'Ravenstoke', 'Bramblehurst', 'the Old Bridge', 'the Lower Moat', 'Cabbagetown', 'Millstone',
  'Foxcombe', 'Otterburn', 'Nettleham', 'Puddlecote', 'Wickerby', 'Snowdrop Hill', 'the Back Stairs', 'Hogsdale',
  'Acorn Hall', 'Barnaby Green', 'Bellbrook', 'Berrywick', 'Briarwood', 'Clayton Mead', 'Cloverfield', 'Copperhill',
  'Daisy Bank', 'Duckpond', 'Eastmarch', 'Elmstead', 'Gatherwick', 'Hedgerow', 'Heron Isle', 'Honeybourne',
  'Kettleby', 'Larkhill', 'Longmeadow', 'Marrowby', 'Northwick', 'Oldcastle', 'Orchard End', 'Owlsbury',
  'Pebbleford', 'Rookery Hill', 'Sheepwash', 'Southmere', 'Swanbridge', 'Thornbury', 'Westerley', 'Willowbrook',
];

const LISTS = [TITLES, NAMES, PLACES, WORDS];

export const isName = (name) => Array.isArray(name) && [3, 4].includes(name.length) && name.every((n, i) => Number.isInteger(n) && n >= 0 && n < LISTS[i].length);

// How many letters the word and the title may have together, so that a name takes two lines on the smallest phone.
const MOST_LETTERS = 13;
export const wordsFor = (title) => WORDS.flatMap((word, i) => (word.length + TITLES[title].length > MOST_LETTERS ? [] : [i]));

export function pickName(pick) {
  const [title, name, place] = [TITLES, NAMES, PLACES].map((list) => Math.floor(pick() * list.length));
  const words = wordsFor(title);
  return [title, name, place, words[Math.floor(pick() * words.length)]];
}

// `short` goes without the word before, for where there is little room.
export function nameOf([title, name, place, word]) {
  const short = `${TITLES[title]} ${NAMES[name]}`;
  return { name: word === undefined ? short : `${WORDS[word]} ${short}`, short, place: `of ${PLACES[place]}` };
}
