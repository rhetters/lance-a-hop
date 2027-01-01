// Takes the rides that wait for the leaderboard to its server, one after the other, in the order they were ridden.

// `send` takes one ride there, `keep` writes down what still waits, and `told` gets each answer that was not "later".
export function createPost({ store, rides, send, keep, told }) {
  let sending = null;

  async function sendAll() {
    // One that the server breaks on, as on a very long one, must not hold up all the others. It goes to the back and waits for
    // the next time. At a second one the server itself is most likely in trouble.
    let broke = null;
    while (rides.length && store.boardKey && rides[0] !== broke) {
      const [next] = rides;
      const answer = await send(store, next);
      const away = answer.error === 'away';
      if (away && (broke || !answer.broke)) return;
      if (rides[0] === next) rides.shift();
      if (away) {
        broke = next;
        rides.push(next);
      }
      keep(rides);
      if (!away) told(answer);
    }
  }

  // Whoever comes while they are being sent waits for the same.
  return () => {
    sending ||= sendAll().finally(() => {
      sending = null;
    });
    return sending;
  };
}
