// The names players may take on the leaderboard. Nobody types one, so there is never a rude name or a
// real one. A name is saved as three places in these lists: add to the ends, never move or remove.
const TITLES = ['Sir', 'Dame', 'Lord', 'Lady', 'Squire', 'Friar', 'Captain', 'Master'];

const NAMES = [
  'Hopwell', 'Leapold', 'Boundric', 'Springate', 'Vaultimer', 'Skipwith', 'Jumperdink', 'Bouncewick',
  'Hopkin', 'Lancelyn', 'Tumblewick', 'Prancibald', 'Frogmore', 'Hareward', 'Galopin', 'Steppington',
  'Lightfoot', 'Longshanks', 'Turnipseed', 'Buttercask', 'Barleycorn', 'Puddifoot', 'Merriweather', 'Oatley',
  'Thistlewood', 'Honeywell', 'Crumpet', 'Dumpling', 'Pottage', 'Quillfeather', 'Ironkettle', 'Featherstone',
];

const PLACES = [
  'Dunmere', 'Oxbridge', 'Little Barrow', 'Great Barrow', 'Mudford', 'Goosegate', 'Applewick', 'Stonehay',
  'the Marsh', 'the Mill', 'the Long Field', 'the High Tower', 'Hollybrook', 'Candleford', 'Pigeonholt', 'Cheddarby',
  'Muckleton', 'Fernhollow', 'Ravenstoke', 'Bramblehurst', 'the Old Bridge', 'the Lower Moat', 'Cabbagetown', 'Millstone',
  'Foxcombe', 'Otterburn', 'Nettleham', 'Puddlecote', 'Wickerby', 'Snowdrop Hill', 'the Back Stairs', 'Hogsdale',
];

const LISTS = [TITLES, NAMES, PLACES];

export const isName = (name) => Array.isArray(name) && name.length === 3 && LISTS.every((list, i) => Number.isInteger(name[i]) && name[i] >= 0 && name[i] < list.length);

export const pickName = (pick) => LISTS.map((list) => Math.floor(pick() * list.length));

export const nameOf = ([title, name, place]) => ({ name: `${TITLES[title]} ${NAMES[name]}`, place: `of ${PLACES[place]}` });
