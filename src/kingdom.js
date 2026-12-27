// Expand the Kingdom, between the page and the server. What is given leaves the purse at once and waits in the save until
// the server has answered, so that nothing is lost when the connection is, and nothing is counted twice.
import { RES, giveTo, newKingdom, nothing, withGifts } from './sim/kingdom.js';
import { newKey, readKingdom, sendGift } from './platform/board.js';
import { save } from './platform/save.js';

// While the page is open it looks again this often, for what the others give.
const LOOK_AGAIN = 30_000;

// `pretend` is a kingdom to look at without a server. `sendRides` comes first, as the server goes by them.
export function createKingdom({ store, page, sendRides, pretend = null }) {
  const kingdom = pretend || newKingdom();
  let known = !!pretend;
  let sending = null;
  let timer = 0;

  function hear(told) {
    known = true;
    Object.assign(kingdom, withGifts(told, store.gifts));
    page.sync();
  }

  // One after the other, in the order they were given.
  async function sendAll() {
    while (store.gifts.length && store.boardKey) {
      const [gift] = store.gifts;
      // From here on nothing may be added to it, as the server knows it by its mark.
      gift.sent = true;
      save(store);
      const { error, took, kingdom: told } = await sendGift(store, gift);
      if (error === 'away') return;
      if (store.gifts[0] !== gift) return;
      store.gifts.shift();
      for (const res of RES) store[res] += gift[res] - (took?.[res] || 0);
      save(store);
      if (told) hear(told);
      else await look();
    }
  }

  function send() {
    if (pretend) return Promise.resolve();
    sending ||= sendAll().finally(() => {
      sending = null;
    });
    return sending;
  }

  async function look() {
    const told = await readKingdom(store.boardKey || undefined);
    if (!told.error) hear(told);
    return !told.error;
  }

  async function lookAgain() {
    if (pretend || document.hidden) return;
    await send();
    // What is still waiting could be counted while the answer is on its way.
    if (!store.gifts.length) await look();
  }

  return {
    send,

    async open() {
      page.open(kingdom, store, known ? 'open' : 'asking');
      if (pretend) return;
      clearInterval(timer);
      timer = setInterval(lookAgain, LOOK_AGAIN);
      if (await look()) page.open(kingdom, store, 'open');
      else if (!known) return page.open(kingdom, store, 'away');
      await sendRides();
      await lookAgain();
    },

    closed: () => clearInterval(timer),

    give(res, amount) {
      const { step } = kingdom;
      const got = giveTo(kingdom, store, res, amount);
      if (got.given && !pretend) {
        let gift = store.gifts.at(-1);
        if (!gift || gift.sent || gift.step !== step) {
          gift = { mark: newKey(), step, sent: false, ...nothing() };
          store.gifts.push(gift);
        }
        gift[res] += got.given;
      }
      save(store);
      return got;
    },
  };
}
