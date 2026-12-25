// At the end of a Daily: what the score is made of, counted up one after another, with the time that was left running out
// into it.
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function row(name, value) {
  const li = document.createElement('li');
  const label = document.createElement('span');
  const worth = document.createElement('b');
  label.textContent = name;
  worth.textContent = value;
  li.append(label, worth);
  return li;
}

const seconds = (n) => `${n} ${n === 1 ? 'second' : 'seconds'} left`;

// `sum` is what the course tells of it. Stops as soon as `current` says that something else is shown.
export async function countSum(box, score, { landed, prize, spare, whole, bonus }, { calm, current, onScore, onTick }) {
  const total = landed + prize + bonus;
  const end = row('Finished', `+${prize}`);
  const time = row(seconds(spare), `+${bonus}`);
  const [left, worth] = time.children;
  const sand = document.createElement('i');
  sand.style.setProperty('--u', spare / whole);
  time.append(sand);
  time.className = 'is-time';
  box.replaceChildren(row('Landings', String(landed)), end, ...(bonus ? [time] : []));
  const write = (n) => {
    score.textContent = `Score ${n}`;
    onScore(n);
  };
  if (calm) return write(total);
  end.classList.add('is-coming');
  time.classList.add('is-coming');
  worth.textContent = '+0';
  write(landed);
  await wait(700);
  if (!current()) return undefined;
  end.classList.remove('is-coming');
  write(landed + prize);
  onTick(0);
  if (!bonus) return undefined;
  await wait(500);
  if (!current()) return undefined;
  time.classList.remove('is-coming');
  await wait(450);
  const long = Math.min(1800, 500 + spare * 40);
  const begun = performance.now();
  let told = 0;
  const count = (now) => {
    if (!current()) return;
    const u = Math.min(1, Math.max(0, now - begun) / long);
    const gone = Math.round(u * spare);
    sand.style.setProperty('--u', ((1 - u) * spare) / whole);
    left.textContent = seconds(spare - gone);
    worth.textContent = `+${Math.round(u * bonus)}`;
    write(landed + prize + Math.round(u * bonus));
    if (gone > told) {
      told = gone;
      onTick(u);
    }
    if (u < 1) return void requestAnimationFrame(count);
    left.textContent = seconds(spare);
  };
  requestAnimationFrame(count);
  return undefined;
}
