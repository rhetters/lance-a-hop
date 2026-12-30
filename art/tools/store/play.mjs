// Plays the game by itself and takes pictures of it. `npm run dev` must be running on port 5199 (`npm run dev -- --port 5199`). From the repo root:
// node art/tools/store/play.mjs 9340 road:5:8:500 joust dragon village   (kind:stage:pictures:pause:lead)
import { browser, sleep } from './cdp.mjs';
const [port, ...jobs] = process.argv.slice(2);
const b = await browser(+port);
const PILOT = `
const J=await import('/src/sim/jump.js'); const C=await import('/src/data/config.js'); const Q=await import('/src/data/side-quests.js');
const {JUMP,TICK}=C, V=Q.VILLAGE, B=Q.BRIGADE, K=Q.JOUST; let hold=0, wait=0, tapped=0, was=null, faced=0, prev=performance.now();
const step=()=>{ requestAnimationFrame(step); const now=performance.now(), dt=(now-prev)/1000; prev=now; const s=lah.sim, r=lah.side&&lah.side.run;
 if(window.stopPilot) return;
 try{
 if(window.kind==='road'){ if(s.mode==='idle'){ if((wait-=dt)<=0){const n=s.gen.get(s.cur+1); hold=J.chargeForDistance(Math.min(JUMP.Dmax,Math.hypot(n.x-s.pos.x,n.z-s.pos.z)))*JUMP.chargeTime; s.pressStart(0); wait=.12;} } else if(s.mode==='charging'&&s.holdTime+dt/2>=hold) s.pressEnd(0); return; }
 if(!r) return;
 if(window.kind==='joust'){ const x=r.rival; if(x&&!x.past){const left=(x.d-r.d-K.mark)/x.pace; if(r.held===null&&left<1&&left>.2) r.press(0); else if(r.held!==null&&left<=dt/2) r.release(0);} }
 if(window.kind==='village'){ if(r.reach===null){ if(r.logs.some(l=>l.d<V.stand+V.far-1&&l.d>V.stand+.5)) r.press(0);} else if(r.target){const f=V.flight[0]+V.flight[1]*(r.reach/V.far); if(r.reach>=Math.min(V.far-.5,r.target.d-r.target.pace*f-V.stand)) r.release(0);} }
 if(window.kind==='brigade'){ faced=r.target===was?faced+dt:0; was=r.target; if(r.reach===null){ if(r.target&&faced>.25&&r.press(0)){hold=r.distance(r.target)/B.far*B.reach; wait=0;} } else if((wait+=dt)>=hold) r.release(0); }
 if(window.kind==='dragon'){ if(r.posted()){ if((wait-=dt)<=0){r.press(0);r.release(0);wait=.14;} } else if(r.move==='idle'){ if((wait-=dt)<=0){const t=r.ways[r.part][r.cur+1]; hold=J.chargeForDistance(Math.hypot(t.x-r.pos.x,t.z-r.pos.z))*JUMP.chargeTime; tapped=0; r.press(0);} } else if(r.move==='charging'&&(tapped+=dt)>=hold){r.release(0);wait=.15;} }
 }catch(e){window.pilotError=String(e)} }; step();`;
for (const job of jobs) {
  const [kind, arg, n = 8, gap = 500, lead = 3500] = job.split(':');
  const t = await b.tab(`http://localhost:5199/?kingdom&debug${kind === 'road' ? `&world=${arg}` : kind === 'last' ? `&world=10&last` : ''}`);
  for (let i = 0; i < 60 && !(await t.js('return !!window.lah')); i++) await sleep(250);
  await t.js(`document.head.insertAdjacentHTML('beforeend','<style>#debug{display:none!important}</style>');
   const s=lah.store; Object.assign(s,{gold:12480,wood:860,stone:740,prestige:310,sound:false}); for(const h of s.recruited) s.xp[h]=20000; lah.view.renderer.setPixelRatio(3); dispatchEvent(new Event('resize'));`);
  await sleep(2500);
  for (const type of ['touchStart', 'touchEnd']) await t.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: 220, y: 200 }] : [] });
  await sleep(1200);
  await t.js(`window.kind='${kind === 'last' ? 'road' : kind}'; ${PILOT}`);
  if (kind === 'menu') { await t.js(`document.head.insertAdjacentHTML('beforeend','<style>small.count,.count,.to-gift .count{display:none!important}</style>')`); await t.press('#to-people'); await sleep(1500); await t.press('#people-back'); await sleep(2000); await t.shot(`menu_0`); await t.press('#to-village'); await sleep(2500); await t.shot('town_0'); await t.press('#village-back'); await sleep(1800); await t.press('#to-quest'); await sleep(2500); await t.js(`document.querySelectorAll('.spot')[0].click();document.head.insertAdjacentHTML('beforeend','<style>#map-endless,#map-daily{display:none!important}</style>')`); await sleep(1500); await t.shot('map_0'); continue; }
  if (kind === 'road' || kind === 'last') { await t.press('#to-quest'); await sleep(1200); await t.press('#map-back'); }
  else { await t.press('#to-side'); await sleep(900); console.log(await t.js(`const n=${JSON.stringify({ joust: 'Joust', village: 'City', brigade: 'Bucket', dragon: 'Dragon' }[kind])}; const x=[...document.querySelectorAll('#pick-list button')].find(b=>b.innerText.includes(n)); x&&x.click(); return x?x.innerText:document.querySelector('#pick-list').innerHTML.slice(0,300)`)); await sleep(1200); await t.press('#side-go'); }
  await sleep(+lead);
  for (let i = 0; i < +n; i++) { await t.shot(`${kind}${arg || ''}_${i}`); await sleep(+gap); }
  console.log(job, JSON.stringify(await t.js(`const c=document.querySelector('#stage');return [c.width, lah.sim.mode, lah.sim.cur, lah.side?.run?.mode, window.pilotError]`)));
  await t.send('Page.close');
}
b.close(); process.exit();
