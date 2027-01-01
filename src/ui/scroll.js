// The Hear ye scroll on the menu: tidings, achievements, the leaderboard, and gifts, with a place to tell the maker something.
import { GIFT, GIFT_AWAY, GIFT_BADGE, GIFT_FREE, GIFT_LATER, GIFT_SLOW, REVIEW_LATER, TIDINGS, TIPS } from '../data/notices.js';
import { nameOf } from '../data/names.js';
import { placed } from '../sim/news.js';
import { timeLeft } from '../sim/kingdom.js';
import { DEEDS } from '../data/deeds.js';
import { WORLDS } from '../data/worlds.js';
import { deedsDone, standing } from '../sim/record.js';
import { worldOf } from '../sim/generation.js';
import { createStanding, deposit } from './deposit.js';
import { shower, sparkle } from './grail-banner.js';
import { contributor, leaf, make, marked, patient, pic, ribbon, titled } from './leaves.js';
import { levelMark, tok } from './parts.js';
import { createNote } from './note.js';
import { createSocial } from './social.js';

const $ = (id) => document.getElementById(id);

const AWAY = 'The herald cannot be reached. Try again soon.';

export function createScroll(el, handlers, isCalm) {
  const body = $('notice-body');
  const tabs = $('notice-tabs');
  // Above the whole scroll, for what flies across it.
  const layer = make('div', 'motes');
  el.notice.append(layer);
  let model = null;
  let span = 'week';
  // Whether the leaderboard shows only the player and their friends.
  let friendsOnly = false;
  // Goes up with every page shown, so an answer that comes late is not put on the wrong one.
  let turn = 0;

  function fill(...parts) {
    turn += 1;
    layer.replaceChildren();
    body.replaceChildren(...parts);
    body.scrollTop = 0;
  }

  function tidings() {
    const line = () => make('i', 'line');
    const cards = TIDINGS.map((t, i) => make('li', 'card', ribbon(t.title, i ? 'is-star' : 'is-seal'), make('p', '', t.line)));
    fill(ribbon('Tidings', 'has-leaves'), line(), make('ul', 'tidings', ...cards), line());
    count(handlers.onHeard());
  }

  function counts(record, own) {
    const { farthest, gold, streak, runs, perfects, grails, people, levels } = record;
    const list = make('dl', 'box');
    for (const [name, value] of [
      ['Farthest platform', farthest],
      ['Farthest stage', `${worldOf(farthest) + 1}. ${WORLDS[worldOf(farthest)].name}`],
      ['Most gold in one quest', gold],
      ['Longest streak', streak],
      ['Perfect landings', perfects],
      ['Quests ridden', runs],
      ['Grails found', grails],
      ...(own ? [['People in Camelot', people]] : []),
      ['Hero levels gained', levels],
    ]) list.append(make('dt', '', name), make('dd', '', String(value)));
    return list;
  }

  // Those done come first, and then how far along the others are.
  // `fresh` is given each new one and its row.
  function deedList(record, own, fresh = []) {
    const done = deedsDone(record);
    const isNew = (d) => own && !model.seen.includes(d.id);
    done.sort((a, b) => isNew(b) - isNew(a));
    const list = make('ul', 'deeds');
    for (const d of own ? [...done, ...DEEDS.filter((o) => !done.includes(o))] : done) {
      const has = done.includes(d);
      const row = make('li', has ? 'is-done' : '', make('i', d.points > 99 ? 'gem is-big' : 'gem', String(d.points)), make('span', '', make('b', '', d.name), make('small', '', d.how)));
      if (has && isNew(d)) {
        row.append(make('em', '', 'New'));
        fresh.push({ node: row, deed: d });
      }
      if (!has && d.goal > 1) row.append(make('small', 'so-far', `${record[d.count]}/${d.goal}`));
      list.append(row);
    }
    return make('div', 'deed-box', ribbon(`Achievements, ${done.length} of ${DEEDS.length}`, 'is-long'), list);
  }

  function deeds() {
    const rows = [];
    const list = deedList(model.record, true, rows);
    const from = standing(model.record).points - rows.reduce((sum, { deed }) => sum + deed.points, 0);
    const own = createStanding(from);
    fill(own.node, make('p', 'board-word is-small', 'Achievements and hero levels raise your own level.'), counts(model.record, true), list);
    count(handlers.onDeedsRead());
    if (rows.length) deposit({ standing: own, rows, from, body, layer, isCalm, onTaken, handlers });
  }

  // How much is new behind each tab.
  function count(news) {
    PAGES.forEach(([, , what], i) => {
      tabs.children[i]?.querySelector('small')?.remove();
      if (tabs.children[i] && news[what]) marked(tabs.children[i], news[what]);
    });
  }

  // One that has paid in is no longer new on the page. The others still pay in when the player turns back to it.
  const onTaken = ({ id }) => model.seen.push(id);

  // Another player, or oneself as others see it.
  // `back` is where it was opened from, and `more` stands at the foot.
  function look({ name, hero, party, record, badge }, back = board, ...more) {
    const { name: called, place } = nameOf(name);
    fill(
      make('div', 'spans', leaf('Back', back)), band(party || [hero]), make('p', 'board-name', titled(called, badge), place),
      createStanding(standing(record).points).node, counts(record, false), deedList(record, false), ...more,
    );
  }

  // Whoever led the quest stands in front, and the rest of the party behind on either side.
  function band(party) {
    const box = make('div', 'pic band');
    for (const id of party) {
      box.prepend(pic(`hero-${id}`));
    }
    return box;
  }

  function rider(shown, open = () => look(shown)) {
    const { rank: at, name, hero, party, record, score, hops, me, friend, badge } = shown;
    const { name: called, place } = nameOf(name);
    const who = make('span', 'champion', titled(called, badge), make('small', '', place));
    const won = span === 'endless' ? make('span', 'won-gold', make('b', '', String(hops)), make('small', '', 'Platforms')) : make('span', 'won-gold', make('b', '', ...(span === 'daily' ? [] : [tok('gold')]), String(score)), make('small', '', 'Platform', make('i', '', String(hops))));
    const riders = band(party || [hero]);
    const shield = at ? [make('b', `rank rank-${Math.min(at, 4)}`, String(at))] : [];
    const row = make(record ? 'button' : 'div', at ? 'row' : 'row is-unranked', ...shield, riders, who, ...(score ? [won] : []));
    // Their level stands by the party, and a touch shows all they have done.
    if (record) {
      row.type = 'button';
      riders.append(levelMark(standing(record).level));
      row.addEventListener('click', open);
    }
    return make('li', me ? 'is-me' : friend ? 'is-friend' : '', row);
  }

  async function board() {
    const spans = make('div', 'spans is-boards', ...[['daily', 'Daily\nChallenge'], ['week', 'This\nWeek'], ['all', 'All\nTime'], ['endless', 'Endless\nMode']].map(([id, label]) => {
      const b = leaf(label, () => {
        span = id;
        board();
      }, 'plate');
      b.setAttribute('aria-pressed', String(id === span));
      return b;
    }));
    const list = make('ol', 'board');
    const foot = make('div', 'board-foot is-held');
    fill(ribbon('Leaderboard', 'has-cups'), spans, list, foot);
    if (model.name) {
      const { name, place } = nameOf(model.name);
      const banner = ribbon(`You are ${name}`, `is-long is-name${model.badge() ? ' has-badge' : ''}`);
      // Beside the badge the two run on, so that the longest still takes two lines.
      const where = make('small', '', ` ${place}`);
      if (model.badge()) {
        banner.firstChild.append(where);
        banner.append(contributor('large'));
      } else banner.append(where);
      foot.append(banner, make('div', 'spans', leaf('Change name', () => chooseName()), leaf('Remove name', leave)));
    } else foot.append(make('p', 'not-here', 'Your name is not here yet'), marked(leaf('Choose a name', () => chooseName())));
    if (model.name) {
      const only = leaf('Friends only', () => {
        friendsOnly = !friendsOnly;
        board();
      }, 'plate is-only');
      only.setAttribute('aria-pressed', String(friendsOnly));
      spans.after(only);
    }
    if (span === 'daily') list.before(make('p', 'strip', make('b', '', model.course), ' · The course changes every 3 days.'));
    const mine = turn;
    const answer = handlers.onBoard(span, friendsOnly && !!model.name);
    count(handlers.onNews());
    const { error, top, me } = await patient(list, answer);
    if (mine !== turn) return;
    if (error) return void list.before(make('p', 'board-word', AWAY));
    if (friendsOnly && model.name && !top.some((row) => row.friend)) {
      list.after(make('p', 'board-word', 'None of your friends has a score here yet.'), make('div', 'spans', leaf('Add a friend', social.show)));
      if (!top.length) return;
    }
    if (!top.length) {
      const rows = [1, 2, 3].map((n) => make('li', '', `Rank ${n}`));
      return void list.replaceWith(make('div', 'nobody', pic('scroll-empty'), make('b', '', 'No scores here yet. Be the first!'), make('ol', '', ...rows)));
    }
    let rank = 0;
    top.forEach((row, i) => {
      if (!i || row.score < top[i - 1].score) rank = i + 1;
      list.append(rider({ rank, ...row }));
    });
    // Below the last of them, how the player stands.
    if (me && !top.some((row) => row.me)) foot.prepend(make('p', 'board-mine', `You are ${placed(me)}, with ${me.score} ${{ daily: 'points', endless: 'platforms' }[span] || 'gold'}`));
  }

  // Names the server has just found free. `then` is what to go on with once there is a name.
  let offered = [];
  function chooseName(then = board) {
    offered = [];
    choose(then);
  }

  // A name can only be changed once a day.
  function tooSoon(wait) {
    fill(ribbon('Change your name', 'has-leaves is-wide'), make('p', 'board-word', `You can change your name once a day. You can do it again in ${timeLeft(wait, 0)}.`), make('div', 'spans', leaf('Back', board)));
  }

  const FIRST = 'Everyone can see this name, your scores, your level and your achievements. We never ask who you are.';
  const OTHER = 'You keep your scores, level and friends. You can change your name once a day.';

  async function choose(then, said = model.name ? OTHER : FIRST) {
    let name = offered.shift();
    const shown = make('p', 'board-name');
    const word = make('p', 'board-word', said);
    const another = leaf('Another', () => choose(then));
    const take = leaf('Take it', async () => {
      take.disabled = true;
      const mine = turn;
      const { name: has, wrong, wait } = await handlers.onTakeName(name);
      if (has) model.name = has;
      if (mine !== turn) return;
      if (wrong === 'wait') return void tooSoon(wait);
      // Only when somebody took it since it was offered.
      if (wrong === 'taken') return void choose(then, 'Another player took that name just now. How about this one?');
      take.disabled = false;
      if (wrong) word.textContent = AWAY;
      else then();
    });
    const show = () => {
      const { name: called, place } = nameOf(name);
      shown.replaceChildren(make('b', '', called), place);
    };
    if (name) show();
    else shown.append(make('b', '', '\u00a0'), '\u00a0');
    another.disabled = take.disabled = !name;
    const keep = model.name ? [make('div', 'spans', leaf('Keep my name', board))] : [];
    fill(ribbon(model.name ? 'Change your name' : 'Choose your name', 'has-leaves is-wide'), shown, make('div', 'spans', another, take), word, ...keep);
    if (name) return;
    const mine = turn;
    const { names, wait } = await handlers.onNames();
    if (mine !== turn) return;
    if (wait) return void tooSoon(wait);
    another.disabled = false;
    if (!names?.length) return void (word.textContent = AWAY);
    [name, ...offered] = names;
    take.disabled = false;
    show();
  }

  function leave() {
    const remove = leaf('Remove it', async () => {
      remove.disabled = true;
      if (await handlers.onDropName()) {
        model.name = null;
        board();
      } else {
        word.textContent = AWAY;
        remove.disabled = false;
      }
    });
    const word = make('p', 'board-word', 'Your name, scores and friends will be taken off the leaderboard.');
    fill(ribbon('Remove your name', 'has-leaves is-wide'), word, make('div', 'spans', leaf('Keep it', board), remove));
  }

  async function tips() {
    const row = make('div', 'tips');
    const word = make('p', '', GIFT);
    let picked = 0;
    const pay = leaf('Give Gift', async () => {
      pay.disabled = true;
      const how = model.shop.closed ? 'given' : await model.shop.give(picked);
      pay.disabled = false;
      if (how === 'kept' || mine !== turn) return;
      if (how !== 'given') return void (word.textContent = how === 'later' ? GIFT_SLOW : GIFT_AWAY);
      handlers.onGift(true);
      // The shorter words take up as much room, so that nothing moves.
      word.style.minHeight = `${word.offsetHeight}px`;
      word.classList.add('is-thanks');
      word.replaceChildren(...(model.shop.closed ? [GIFT_LATER] : ['You have a good heart.', make('br', ''), 'Thank you!']));
    }, 'plate pay give');
    pay.prepend(pic('scroll-heart-coin'));
    pay.disabled = true;
    const sparks = make('span', 'pay-sparks');
    sparkle(sparks, 22, 0);
    pay.append(sparks);
    const review = leaf('Rate Game', async () => {
      if (!(await handlers.onReview())) word.textContent = REVIEW_LATER;
    });
    review.append(make('span', 'stars', ...[1, 2, 3, 4, 5].map(() => make('i'))));
    const feedback = leaf('Send Feedback', note.open);
    feedback.prepend(pic('scroll-quill'));
    const [unlocks, where] = GIFT_BADGE;
    const badge = make('div', 'card unlocks', make('b', '', unlocks), make('div', '', contributor('large'), make('span', '', where)));
    const foot = make('div', 'gift-foot', pay, make('em', '', GIFT_FREE));
    fill(ribbon('Give a Gift', 'has-leaves is-wide'), make('i', 'line over-gift'), make('div', 'gift', make('h4', '', 'What it takes'), word), badge, row, foot, make('div', 'spans tell', review, feedback));
    const mine = turn;
    const prices = await model.shop.prices();
    if (mine !== turn) return;
    if (!prices) {
      foot.remove();
      row.remove();
      word.textContent = GIFT_AWAY;
      return;
    }
    const pick = (n) => {
      if (n === TIPS.length - 1) shower(pay, 34);
      picked = n;
      pay.dataset.gift = n;
      [...row.children].forEach((card, i) => card.setAttribute('aria-pressed', String(i === n)));
    };
    TIPS.forEach((tip, i) => {
      const card = leaf(tip.name, () => pick(i), 'tip');
      card.append(pic(`scroll-gift-${tip.art}`), make('b', '', prices[i]), make('small', '', tip.line));
      row.append(card);
    });
    pick(0);
    pay.disabled = false;
  }

  const note = createNote(handlers.onNote);
  const social = createSocial({ fill, rider, look, handlers, shut: () => (el.notice.hidden = true), open: () => !el.notice.hidden, model: () => model, turn: () => turn, choose: chooseName });

  // What each tab says, what it opens, and which news it tells of (`scrollNews`).
  const PAGES = [['Tidings', tidings, 'tidings'], ['Achievements', deeds, 'deeds'], ['Leaderboard', board, 'board'], ['Gift', tips]];

  function turnTo(page) {
    // Opened again, the achievements would stop paying in.
    if (page[1] === deeds && tabs.querySelector('[aria-pressed="true"]')?.firstChild.data === page[0]) return;
    handlers.onGift(false);
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.firstChild.data === page[0]));
    page[1]();
  }

  return {
    // On the achievements, on the gift, among friends, or on the leaderboard with the span that `at` names.
    open(next, at = '') {
      model = next;
      note.close();
      const amongFriends = at === 'social';
      el.notice.classList.toggle('is-social', amongFriends);
      $('notice-title').textContent = amongFriends ? 'Social' : 'Hear ye';
      el.notice.hidden = false;
      if (amongFriends) return void (model.invited ? social.answer(model.invited) : social.show());
      const first = { '': tidings, deeds, gift: tips }[at] || board;
      if (first === board) span = at;
      tabs.replaceChildren(...PAGES.map((p) => leaf(p[0], () => turnTo(p), 'tab')));
      count(handlers.onNews());
      turnTo(PAGES.find((p) => p[1] === first));
    },
  };
}
