// Plays the game by itself and takes pictures of it. `npm run dev` must be running on port 5199 (`npm run dev -- --port 5199`). From the repo root:
// node art/tools/store/play.mjs 9340 road:5:8:500 joust dragon village   (kind:stage:pictures:pause:lead)
import { browser, sleep } from './cdp.mjs';
import { openGame, setOut } from './pilot.mjs';
const [port, ...jobs] = process.argv.slice(2);
const b = await browser(+port);
for (const job of jobs) {
  const [kind, arg, n = 8, gap = 500, lead = 3500] = job.split(':');
  const t = await openGame(b, kind, arg);
  if (kind === 'menu') { await t.js(`document.head.insertAdjacentHTML('beforeend','<style>small.count,.count,.to-gift .count{display:none!important}</style>')`); await t.press('#to-people'); await sleep(1500); await t.press('#people-back'); await sleep(2000); await t.shot(`menu_0`); await t.press('#to-village'); await sleep(2500); await t.shot('town_0'); await t.press('#village-back'); await sleep(1800); await t.press('#to-quest'); await sleep(2500); await t.js(`document.querySelectorAll('.spot')[0].click();document.head.insertAdjacentHTML('beforeend','<style>#map-endless,#map-daily{display:none!important}</style>')`); await sleep(1500); await t.shot('map_0'); continue; }
  await setOut(t, kind);
  await sleep(+lead);
  for (let i = 0; i < +n; i++) { await t.shot(`${kind}${arg || ''}_${i}`); await sleep(+gap); }
  console.log(job, JSON.stringify(await t.js(`const c=document.querySelector('#stage');return [c.width, lah.sim.mode, lah.sim.cur, lah.side?.run?.mode, window.pilotError]`)));
  await t.send('Page.close');
}
b.close(); process.exit();
