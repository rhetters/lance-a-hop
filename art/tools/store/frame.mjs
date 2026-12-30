// Sets pictures from play.mjs in the gold frame of the store page, with the words above. Pick the
// pictures and their words in the list below.
import { S, browser, sleep } from './cdp.mjs';
import { copyFileSync, writeFileSync } from 'node:fs';
for (const [from, to] of [['src/assets/fonts/grenze-gotisch-latin-700-normal.woff2','title.woff2'],['art/paintings/menu-background.jpg','menu-background.jpg']]) copyFileSync(from, `${S}/shots/${to}`);
const list=[['menu_0','Hear ye!<br>Camelot needs you'],['dragon_7','Slay<br>the dragon'],['road5_0','Venture into<br>the wild woods','-228px 0 0 -141px'],['town_0','Build a mighty<br>kingdom'],['joust_3','Unhorse<br>your rivals','-352px 0 0 -92px'],['road8_5','Brave the<br>frozen peaks','-222px 0 0 -146px'],['map_0','Find the<br>Holy Grail']];
const b=await browser(9351);
await Promise.all(list.map(async([f,h,z],i)=>{
 const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>@font-face{font-family:T;src:url(title.woff2)}*{margin:0;box-sizing:border-box}body{width:440px;height:956px;overflow:hidden;background:url(menu-background.jpg) center top/auto 1150px;position:relative}
 h1{position:absolute;top:0;left:0;right:0;height:196px;display:flex;align-items:center;justify-content:center;text-align:center;font:700 ${h.length>30?52:58}px/1.02 T;color:#1c2b45;text-shadow:0 0 14px #fff6d8,0 0 26px #fff6d8,0 2px 0 #e0aa45}
 .p{position:absolute;left:37px;top:196px;width:366px;height:796px;border-radius:34px;border:6px solid #d9a23c;box-shadow:0 0 0 3px #6b3f16,0 16px 34px rgba(50,28,6,.55);overflow:hidden;background:#000}
 img{width:100%;display:block}</style><h1><span>${h}</span></h1><div class=p><img src="${f}.png" style="${z?`width:150%;margin:${z}`:``}"></div>`;
 writeFileSync(`${S}/shots/f${i+1}.html`,html);
 const t=await b.tab(`file:///${S}/shots/f${i+1}.html`); await sleep(2500); await t.shot(`store_${i+1}`);
}));
b.close(); process.exit();
