// The People page: the party at the top, and under it everyone who could ride.
import { action, levelMark, picture, price, words } from './parts.js';

const PLACE = ['first', 'second', 'third'];

export function createPeoplePage(el, handlers) {
  let model = null;
  // Who has been picked to join a full party, until it is said whose place they take.
  let joining = '';
  // Who has just been recruited. The row says so for a while.
  let welcome = '';
  let timer = 0;

  function draw() {
    const { rows, slots, have, beckon, small: few } = model;
    const riding = slots.filter((s) => s.id);
    const room = slots.some((s) => !s.id && !s.wants);
    const names = Object.fromEntries(rows.map((r) => [r.id, r.name]));
    el.partyBar.classList.toggle('is-choosing', !!joining);
    el.partyLine.textContent = joining ? `Who should ${names[joining]} replace?` : few ? 'A smaller party is a braver party' : 'Your party. If one falls, the next rides on';
    el.party.replaceChildren();
    slots.forEach((slot, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'place';
      b.disabled = !slot.id;
      if (slot.id) {
        const pic = picture(`hero-${slot.id}`, false);
        pic.append(levelMark(slot.level));
        b.append(pic);
        b.setAttribute('aria-label', joining ? `Replace ${names[slot.id]}` : `${names[slot.id]} to the front`);
        b.addEventListener('click', () => {
          const who = joining;
          joining = '';
          if (who) handlers.onSwap(who, slot.id);
          else handlers.onLead(slot.id);
        });
      } else b.append(slot.wants ? picture('lock', false) : '');
      const small = document.createElement('small');
      small.textContent = slot.wants || (slot.id ? ['1st', '2nd', '3rd'][i] : 'Open');
      li.classList.toggle('is-shut', !slot.id);
      li.append(b, small);
      el.party.append(li);
    });
    el.roster.replaceChildren();
    for (const r of rows) {
      const joined = r.state === 'recruited';
      const li = document.createElement('li');
      li.classList.toggle('is-locked', !joined);
      li.classList.toggle('is-riding', r.place >= 0);
      let line = r.place >= 0 ? `Rides ${PLACE[r.place]}` : 'At your service';
      if (r.state === 'locked') line = r.wants;
      else if (!joined) line = 'Wants to join you';
      if (r.id === welcome) {
        li.classList.add('is-welcome');
        line = r.place >= 0 ? 'Rides with you' : 'Has joined you';
      }
      const pic = picture(`hero-${r.id}`, !joined);
      const who = words(r.name, line);
      if (joined) {
        pic.append(levelMark(r.level));
        const bar = document.createElement('i');
        bar.className = 'bar';
        bar.style.setProperty('--grown', r.u);
        who.append(bar);
      }
      li.append(pic, who);
      if (r.place >= 0) {
        // The whole line is the button.
        const pick = document.createElement('button');
        pick.type = 'button';
        pick.className = 'pick';
        pick.setAttribute('aria-label', `${r.name} to the front`);
        pick.setAttribute('aria-pressed', String(r.place === 0));
        pick.addEventListener('click', () => {
          joining = '';
          handlers.onLead(r.id);
        });
        li.append(pick);
        if (riding.length > 1) {
          const out = action('Remove', true, () => {
            joining = '';
            handlers.onRemove(r.id);
          });
          out.classList.add('leaves');
          li.append(out);
        } else {
          const t = document.createElement('i');
          t.className = 'riding';
          li.append(t);
        }
      } else if (joined) {
        const add = action(joining === r.id ? 'Not now' : 'Add to party', true, () => {
          if (room) {
            handlers.onJoin(r.id);
            return;
          }
          // With only one place there is nobody else to ask about.
          if (riding.length === 1) {
            handlers.onSwap(r.id, riding[0].id);
            return;
          }
          joining = joining === r.id ? '' : r.id;
          draw();
        });
        add.classList.toggle('adds', joining !== r.id);
        li.append(add);
      } else {
        const b = action('Recruit', r.state === 'ready', () => handlers.onRecruit(r.id));
        b.classList.toggle('beckons', beckon === r.id);
        li.append(price(r.cost, have), b);
      }
      el.roster.append(li);
    }
  }

  return {
    render(next, recruited = '') {
      model = next;
      if (recruited) {
        welcome = recruited;
        clearTimeout(timer);
        timer = setTimeout(() => {
          welcome = '';
          draw();
        }, 3000);
      }
      draw();
    },
    forget() {
      clearTimeout(timer);
      welcome = '';
      joining = '';
    },
  };
}
