// The Hear ye scroll on the menu: tidings and deeds, the leaderboard, and tips to the maker.
import { TIDINGS, TIPS } from '../data/notices.js';
import { nameOf, pickName } from '../data/names.js';
import { art } from '../assets/art.js';
import { tok } from './parts.js';

const $ = (id) => document.getElementById(id);

function make(tag, name, ...inside) {
  const node = document.createElement(tag);
  if (name) node.className = name;
  node.append(...inside);
  return node;
}

function leaf(label, fn) {
  const b = make('button', 'leaf', label);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}

// With a red 1, for something still to be done there.
function marked(button) {
  button.append(make('small', '', '1'));
  return button;
}

export function createScroll(el, handlers) {
  const body = $('notice-body');
  const tabs = $('notice-tabs');
  let model = null;
  let span = 'week';
  // Goes up with every page shown, so an answer that comes late is not put on the wrong one.
  let turn = 0;

  function fill(...parts) {
    turn += 1;
    body.replaceChildren(...parts);
  }

  function tidings() {
    const deeds = make('dl');
    for (const [name, value] of model.deeds) deeds.append(make('dt', '', name), make('dd', '', value));
    fill(
      make('h3', '', 'Tidings'), make('ul', 'tidings', ...TIDINGS.map((line) => make('li', '', line))),
      make('h3', '', 'Your deeds'), deeds,
    );
  }

  // Whoever led the quest stands in front, and the rest of the party behind on either side.
  function band(party) {
    const box = make('div', 'pic band');
    for (const id of party) {
      const img = make('img', '');
      img.alt = '';
      img.src = art(`hero-${id}`);
      box.prepend(img);
    }
    return box;
  }

  function rider({ rank, name, hero, party, score, hops, me }) {
    const { name: called, place } = nameOf(name);
    const who = make('span', 'champion', make('b', '', called), make('small', '', place));
    const won = make('span', 'won-gold', make('b', '', tok('gold'), String(score)), make('small', '', `Platform ${hops}`));
    return make('li', me ? 'is-me' : '', make('b', 'rank', String(rank)), band(party || [hero]), who, won);
  }

  async function board() {
    const spans = make('div', 'spans', ...[['week', 'This week'], ['all', 'All time']].map(([id, label]) => {
      const b = leaf(label, () => {
        span = id;
        board();
      });
      b.setAttribute('aria-pressed', String(id === span));
      return b;
    }));
    const list = make('ol', 'board');
    const foot = make('div', 'board-foot');
    fill(spans, list, foot);
    if (model.name) {
      const { name, place } = nameOf(model.name);
      foot.append(make('p', '', `You are ${name} ${place}`), leaf('Remove my name', leave));
    } else foot.append(make('p', '', 'Your name is not here yet'), marked(leaf('Choose a name', () => choose())));
    const mine = turn;
    const { error, top, me } = await handlers.onBoard(span);
    if (mine !== turn) return;
    if (error) return void list.before(make('p', 'board-word', 'The herald cannot be reached. Try again soon.'));
    if (!top.length) return void list.before(make('p', 'board-word', 'No scores here yet. Be the first.'));
    let rank = 0;
    top.forEach((row, i) => {
      if (!i || row.score < top[i - 1].score) rank = i + 1;
      list.append(rider({ ...row, rank }));
    });
    // Below the last of them, how the player stands.
    if (me && !top.some((row) => row.me)) foot.prepend(make('p', 'board-mine', `Number ${me.rank}, with ${me.score} gold`));
  }

  function choose(name = pickName(Math.random)) {
    const { name: called, place } = nameOf(name);
    const take = leaf('Take it', async () => {
      take.disabled = true;
      model.name = name;
      await handlers.onJoin(name);
      board();
    });
    fill(
      make('h3', '', 'Choose your name'),
      make('p', 'board-name', make('b', '', called), place),
      make('div', 'spans', leaf('Another', () => choose()), take),
      make('p', 'board-word', 'Everyone can see this name and your best quests. Nothing else about you is kept.'),
    );
  }

  function leave() {
    const remove = leaf('Remove it', async () => {
      remove.disabled = true;
      if (await handlers.onUnjoin()) {
        model.name = null;
        board();
      } else word.textContent = 'The herald cannot be reached. Try again soon.';
    });
    const word = make('p', 'board-word', 'Your name and scores will be taken off the leaderboard.');
    fill(make('h3', '', 'Remove your name'), word, make('div', 'spans', leaf('Keep it', board), remove));
  }

  async function tips() {
    const row = make('div', 'tips');
    const word = make('p', 'board-word', 'This game is free, and made by one pair of hands. If you enjoy it, you can leave a small gift.');
    fill(make('h3', '', 'A gift for the maker'), word, row);
    const mine = turn;
    const prices = await model.shop.prices();
    if (mine !== turn) return;
    TIPS.forEach((name, i) => {
      const give = leaf(prices[i], async () => {
        give.disabled = true;
        const given = await model.shop.give(i);
        give.disabled = false;
        if (given && mine === turn) word.textContent = 'You have a good heart. The maker thanks you.';
      });
      row.append(make('div', '', make('b', '', name), give));
    });
  }

  const PAGES = [['Tidings', tidings, () => true], ['Leaderboard', board, () => true], ['Gift', tips, () => !!model.shop]];

  function turnTo(page) {
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.firstChild.data === page[0]));
    if (page[1] === board) tabs.querySelector('small')?.remove();
    page[1]();
  }

  return {
    open(next) {
      model = next;
      const pages = PAGES.filter((p) => p[2]());
      tabs.replaceChildren(...pages.map((p) => {
        const tab = leaf(p[0], () => turnTo(p));
        return p[1] === board && model.newBoard ? marked(tab) : tab;
      }));
      tabs.hidden = pages.length < 2;
      turnTo(pages[0]);
      el.notice.hidden = false;
    },
  };
}
