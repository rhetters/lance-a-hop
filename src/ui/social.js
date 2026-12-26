// The Friends pages of the scroll: who they are, how to ask someone, and how to answer.
import { nameOf } from '../data/names.js';
import { leaf, make, ribbon } from './leaves.js';

const AWAY = 'The herald cannot be reached. Try again soon.';

// The page itself belongs to the scroll, which lends it what it needs.
export function createSocial({ fill, rider, look, handlers, model, turn, choose, shut, open }) {
  const word = (words) => make('p', 'board-word', words);
  const head = (words) => ribbon(words, 'has-leaves is-wide');

  function race(code) {
    shut();
    handlers.onRace(code);
  }

  // The races that friends have open. They come and go while one waits, so it looks again, less and less often.
  function racesOf(friends, box, mine, wait = 4000) {
    box.replaceChildren(...friends.filter((f) => f.race).map((f) => leaf(`Join ${nameOf(f.name).name}`, () => race(f.race), 'leaf beckons')));
    if (box.childElementCount) box.prepend(word('A race is open'));
    setTimeout(async () => {
      if (mine !== turn() || !open()) return;
      const { friends: now } = document.hidden ? {} : await handlers.onFriends();
      if (mine === turn() && open()) racesOf(now || friends, box, mine, Math.min(30_000, wait * 1.2));
    }, wait);
  }

  async function show() {
    const list = make('ol', 'board');
    const foot = make('div', 'board-foot');
    const box = make('div', 'races');
    fill(head('Your friends'), box, list, foot);
    if (!model().name) {
      foot.append(word('Friends see each other by name, so choose yours first.'), leaf('Choose a name', () => choose(show)), make('br', ''), leaf('I have a code', type));
      return;
    }
    foot.append(leaf('Invite a friend', invite), make('br', ''), leaf('I have a code', type));
    const mine = turn();
    const { error, friends, fresh } = await handlers.onFriends();
    if (mine !== turn()) return;
    if (error) return void list.before(word(AWAY));
    if (!friends.length) list.before(word('No friends here yet. Invite one, and you will see each other here and on the leaderboard.'));
    else {
      foot.prepend(leaf('Race', () => race()), make('br', ''));
      racesOf(friends, box, mine);
    }
    for (const f of friends) {
      const row = rider({ ...f, friend: true }, () => look(f, show, make('div', 'spans', leaf('Remove friend', () => part(f)))));
      if (fresh.includes(f.pair)) row.querySelector('.champion b').append(make('em', '', 'New'));
      list.append(row);
    }
  }

  async function invite() {
    const said = word('One moment.');
    fill(head('Invite a friend'), said);
    const mine = turn();
    const { error, code } = await handlers.onInvite();
    if (mine !== turn()) return;
    if (error) return void fill(head('Invite a friend'), word(AWAY), make('div', 'spans', leaf('Back', show)));
    const after = word('It works once, and for 7 days.');
    const send = leaf('Send it', async () => {
      const how = await handlers.onSendInvite(code);
      if (how) after.textContent = how === 'copied' ? 'The link is copied. Paste it in a message to your friend.' : 'Sent. You will be friends once they accept.';
    });
    fill(
      head('Invite a friend'), word('Send this to one friend, or read them the code.'), make('p', 'code', code), after,
      make('div', 'spans', leaf('Back', show), send),
    );
  }

  function type() {
    const box = make('input', 'code');
    Object.assign(box, { maxLength: 6, autocomplete: 'off', spellcheck: false, ariaLabel: 'The code' });
    box.setAttribute('autocapitalize', 'characters');
    const go = () => {
      const code = box.value.trim().toUpperCase();
      if (code.length === 6) answer(code);
      else box.focus();
    };
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') go();
    });
    fill(head('I have a code'), word('Type the 6 letters your friend gave you.'), box, make('div', 'spans', leaf('Back', show), leaf('Go on', go)));
    box.focus();
  }

  // Someone's code has come, by link or by hand.
  async function answer(code) {
    const title = 'A new friend';
    const stop = (words) => fill(head(title), word(words), make('div', 'spans', leaf('Your friends', show)));
    const failed = (error) => stop(error === 'away' ? AWAY : 'This code was used already, or is too old. Ask for a new one.');
    fill(head(title), word('One moment.'));
    let mine = turn();
    const from = await handlers.onInvited(code);
    if (mine !== turn()) return;
    if (from.error) return void failed(from.error);
    if (from.mine) return void stop('This code is your own. Send it to a friend.');
    const { name, place } = nameOf(from.name);
    if (from.already) return void stop(`You and ${name} are friends already.`);
    const accept = async () => {
      fill(head(title), word('One moment.'));
      mine = turn();
      const { error } = await handlers.onAccept(code);
      if (mine !== turn()) return;
      if (error) failed(error);
      else show();
    };
    const who = make('ol', 'board', rider({ name: from.name, party: from.party }));
    fill(
      head(title), who, word(`${name} ${place} wants to be your friend. You will see each other's scores, level and achievements.`),
      make('div', 'spans', leaf('Not now', show), leaf('Accept', () => (model().name ? accept() : choose(accept)))),
    );
  }

  function part(friend) {
    const said = word(`You and ${nameOf(friend.name).name} will no longer see each other as friends.`);
    const remove = leaf('Remove', async () => {
      remove.disabled = true;
      const { error } = await handlers.onUnfriend(friend.pair);
      if (error) said.textContent = AWAY;
      else show();
    });
    fill(head('Remove friend'), said, make('div', 'spans', leaf('Keep', show), remove));
  }

  return { show, answer };
}
