// The Hear ye scroll on the menu: tidings and deeds, the leaderboard, and tips to the maker.
import { TIDINGS, TIPS } from '../data/notices.js';
import { nameOf, pickName } from '../data/names.js';
import { art } from '../assets/art.js';
import { DEEDS } from '../data/deeds.js';
import { WORLDS } from '../data/worlds.js';
import { deedsDone, standing } from '../sim/record.js';
import { worldOf } from '../sim/generation.js';
import { levelMark, tok } from './parts.js';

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
function marked(button, n = 1) {
  button.append(make('small', '', String(n)));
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
    fill(make('h3', '', 'Tidings'), make('ul', 'tidings', ...TIDINGS.map((line) => make('li', '', line))));
  }

  // The player's own level, on a shield, with how far it is to the next.
  function rank(record) {
    const { level, u } = standing(record);
    const bar = make('i', 'rank-bar');
    bar.style.setProperty('--u', u);
    return make('div', 'standing', levelMark(level), make('div', '', make('b', '', `Level ${level}`), bar));
  }

  function counts(record) {
    const { farthest, gold, streak, runs, perfects, grails, people, levels } = record;
    const list = make('dl');
    for (const [name, value] of [
      ['Farthest platform', farthest],
      ['Farthest stage', `${worldOf(farthest) + 1}. ${WORLDS[worldOf(farthest)].name}`],
      ['Most gold in one quest', gold],
      ['Longest streak', streak],
      ['Perfect landings', perfects],
      ['Quests ridden', runs],
      ['Grails found', grails],
      ['People in Camelot', people],
      ['Hero levels gained', levels],
    ]) list.append(make('dt', '', name), make('dd', '', String(value)));
    return list;
  }

  // Those done come first, and then how far along the others are.
  function deedList(record, own) {
    const done = deedsDone(record);
    const isNew = (d) => own && !model.seen.includes(d.id);
    done.sort((a, b) => isNew(b) - isNew(a));
    const list = make('ul', 'deeds');
    for (const d of own ? [...done, ...DEEDS.filter((o) => !done.includes(o))] : done) {
      const has = done.includes(d);
      const row = make('li', has ? 'is-done' : '', d.points ? levelMark(d.points) : make('i', 'at-home'), make('span', '', make('b', '', d.name), make('small', '', d.how)));
      if (has && isNew(d)) row.append(make('em', '', 'New'));
      if (!has && d.goal > 1) row.append(make('small', 'so-far', `${record[d.count]}/${d.goal}`));
      list.append(row);
    }
    return [make('h3', '', `Deeds, ${done.length} of ${DEEDS.length}`), list];
  }

  function deeds() {
    fill(rank(model.record), make('p', 'board-word', 'Deeds with a number and hero levels raise your own level.'), counts(model.record), ...deedList(model.record, true));
    handlers.onDeeds();
  }

  // Another player, or oneself as others see it.
  function look({ name, hero, party, record }) {
    const { name: called, place } = nameOf(name);
    fill(
      make('div', 'spans to-board', leaf('Back', board)), band(party || [hero]), make('p', 'board-name', make('b', '', called), place),
      rank(record), counts(record), ...deedList(record, false),
    );
    el.notice.querySelector('.scroll-page').scrollTop = 0;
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

  function rider({ rank: at, name, hero, party, record, score, hops, me }) {
    const { name: called, place } = nameOf(name);
    const who = make('span', 'champion', make('b', '', called), make('small', '', place));
    const won = make('span', 'won-gold', make('b', '', ...(span === 'daily' ? [] : [tok('gold')]), String(score)), make('small', '', `Platform ${hops}`));
    const riders = band(party || [hero]);
    const row = make(record ? 'button' : 'div', 'row', make('b', 'rank', String(at)), riders, who, won);
    // Their level stands by the party, and a touch shows all they have done.
    if (record) {
      row.type = 'button';
      riders.append(levelMark(standing(record).level));
      row.addEventListener('click', () => look({ name, hero, party, record }));
    }
    return make('li', me ? 'is-me' : '', row);
  }

  async function board() {
    const spans = make('div', 'spans', ...[['daily', 'Daily'], ['week', 'This week'], ['all', 'All time']].map(([id, label]) => {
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
    if (span === 'daily') list.before(make('p', 'board-word', `${model.course}. The course changes every 3 days.`));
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
    if (me && !top.some((row) => row.me)) foot.prepend(make('p', 'board-mine', `Number ${me.rank}, with ${me.score} ${span === 'daily' ? 'points' : 'gold'}`));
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
      make('p', 'board-word', 'Everyone can see this name, your best quests, your level and your deeds. Nothing else about you is kept.'),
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

  const PAGES = [['Tidings', tidings, () => true], ['Deeds', deeds, () => true], ['Leaderboard', board, () => true], ['Gift', tips, () => !!model.shop]];

  function turnTo(page) {
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.firstChild.data === page[0]));
    for (const b of tabs.children) if (b.firstChild.data === page[0]) b.querySelector('small')?.remove();
    page[1]();
  }

  return {
    // On the leaderboard of the Daily, if `at` says so.
    open(next, at = '') {
      model = next;
      if (at) span = at;
      const pages = PAGES.filter((p) => p[2]());
      tabs.replaceChildren(...pages.map((p) => {
        const tab = leaf(p[0], () => turnTo(p));
        if (p[1] === board && model.newBoard) return marked(tab);
        const fresh = p[1] === deeds ? deedsDone(model.record).filter((d) => !model.seen.includes(d.id)).length : 0;
        return fresh ? marked(tab, fresh) : tab;
      }));
      tabs.hidden = pages.length < 2;
      turnTo(at ? pages.find((p) => p[1] === board) : pages[0]);
      el.notice.hidden = false;
    },
  };
}
