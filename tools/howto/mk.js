const fs=require('fs');const R=JSON.parse(fs.readFileSync('boxes.json'));
const {chromium}=require('playwright');
const SC=1.3,PX=60,PY=230; // phone position & scale (screenshots are 390x844 css px)
const pt=(b,ax=.5,ay=.5)=>[PX+(b.x+b.w*ax)*SC, PY+(b.y+b.h*ay)*SC];
function slide(n,title,sub,img,notes,extra=''){
 // notes: [{text, at:[x,y] bubble pos, to:[x,y] point, ring:box}]
 const arrows=notes.map(o=>{const [x1,y1]=o.from,[x2,y2]=o.to;const mx=(x1+x2)/2+40,my=(y1+y2)/2-50;
  return `<path d="M${x1},${y1} Q${mx},${my} ${x2},${y2}" fill="none" stroke="#ff6a00" stroke-width="7" stroke-linecap="round" marker-end="url(#ah)"/>`+(o.ring?`<rect x="${PX+o.ring.x*SC-8}" y="${PY+o.ring.y*SC-8}" width="${o.ring.w*SC+16}" height="${o.ring.h*SC+16}" rx="18" fill="none" stroke="#ff6a00" stroke-width="6" stroke-dasharray="14 9"/>`:'')}).join('');
 const bubbles=notes.map((o,i)=>`<div class="bub" style="left:${o.at[0]}px;top:${o.at[1]}px;width:${o.w||330}px"><i>${o.n||''}</i>${o.text}</div>`).join('');
 return `<!doctype html><html><head><meta charset="utf8"><link href="https://fonts.googleapis.com/css2?family=Nunito:wght@700;800;900&display=swap" rel="stylesheet"><style>
 body{margin:0;width:1080px;height:1350px;font-family:Nunito,sans-serif;background:radial-gradient(circle at 80% 10%,#fff3d6,#ffe3c2 60%,#ffd2a8);position:relative;overflow:hidden;color:#3a2816}
 h1{position:absolute;left:60px;top:48px;margin:0;font-size:64px;font-weight:900;letter-spacing:-1px}h1 span{display:inline-grid;place-items:center;width:84px;height:84px;border-radius:26px;background:#ff8a1f;color:#fff;margin-right:18px;vertical-align:middle;font-size:52px;box-shadow:0 6px 0 #d96a00}
 p.sub{position:absolute;left:60px;top:150px;margin:0;font-size:30px;font-weight:800;color:#8a6a4a}
 .ph{position:absolute;left:${PX-14}px;top:${PY-14}px;width:${390*SC+28}px;height:${844*SC+28}px;border-radius:64px;background:#2b2118;box-shadow:0 30px 60px rgba(80,40,0,.3)}
 .ph img{position:absolute;left:14px;top:14px;width:${390*SC}px;height:${844*SC}px;border-radius:52px}
 svg{position:absolute;inset:0;width:1080px;height:1350px}
 .bub{box-sizing:border-box;position:absolute;background:#fff;border-radius:28px;padding:22px 24px 22px 24px;font-size:30px;font-weight:900;line-height:1.25;box-shadow:0 8px 0 #f0c99a,0 16px 30px rgba(120,60,0,.18)}
 .bub i{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:14px;background:#2fb45c;color:#fff;font-style:normal;margin-right:10px;font-size:26px;vertical-align:middle}
 .bub small{display:block;font-size:24px;color:#8a6a4a;font-weight:800;margin-top:6px}
 ${extra.css||''}
 </style></head><body><h1><span>${n}</span>${title}</h1><p class="sub">${sub}</p><div class="ph"><img src="file:///tmp/pr/${img}"></div>${extra.html||''}
 <svg><defs><marker id="ah" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#ff6a00"/></marker></defs>${arrows}</svg>${bubbles}</body></html>`}
const S1=slide(1,'Відкрий Смаколики','Справжні солодощі за твої гривні 🍬','s1.png',[
 {n:'1',text:'Натисни «Крамниця» внизу',at:[640,1100],w:380,from:[640,1150],to:pt(R.s1.nav,.5,.15),ring:R.s1.nav},
 {n:'2',text:'Перемкнись на «🍬 Смаколики»',at:[640,330],w:380,from:[700,420],to:pt(R.s1.seg,.75,1.1),ring:R.s1.seg}]);
const S2=slide(2,'Обери смаколик','Склади в кошик стільки, скільки хочеш','s2.png',[
 {n:'+',text:'Додай у кошик<small>«−» прибирає один</small>',at:[680,560],w:360,from:[690,620],to:pt(R.s2.plus,1.1,.5),ring:R.s2.plus},
 {n:'🔍',text:'Натисни на фото — <br>роздивишся ближче',at:[680,250],w:360,from:[690,330],to:pt(R.s2.photo,.9,.4)},
 {n:'🧺',text:'Кошик і сума — тут',at:[680,1210],w:360,from:[690,1250],to:pt(R.s2.cart,.8,.2),ring:R.s2.cart}],
 {css:`.ins{box-sizing:border-box;position:absolute;left:680px;top:820px;width:360px;background:#fff;border-radius:24px;padding:14px;box-shadow:0 8px 0 #f0c99a}.ins img{width:100%;border-radius:14px;display:block}.ins b{display:block;font-size:24px;margin:8px 4px 0}`,
  html:`<div class="ins"><img src="file:///tmp/pr/lock.png"><b>Не вистачає? Смужка покаже, скільки ще зібрати 🌾</b></div>`});
const S3=slide(3,'Оплати','Гроші спишуться з твого балансу','s3.png',[
 {n:'✓',text:'Перевір кошик і натисни «Оплатити»',at:[650,560],w:400,from:[700,680],to:pt(R.s3.pay,.85,0),ring:R.s3.pay}],
 {css:`.done{box-sizing:border-box;position:absolute;left:650px;top:1000px;width:400px;background:#2fb45c;color:#fff;border-radius:28px;padding:26px;font-size:32px;font-weight:900;line-height:1.25;box-shadow:0 8px 0 #1f7a3f}.done small{display:block;font-size:25px;font-weight:800;opacity:.9;margin-top:8px}`,
  html:`<div class="done">🎉 Готово!<small>Тато отримає повідомлення, що тобі видати. Поки не видав — у Смаколиках буде «⏳ Чекає видачі».</small></div>`});
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
 for(const [i,h] of [[1,S1],[2,S2],[3,S3]]){fs.writeFileSync(`/tmp/pr/sl${i}.html`,h);await p.goto(`file:///tmp/pr/sl${i}.html`);await p.waitForTimeout(1200);await p.screenshot({path:`/home/claude/smakolyky_${i}.png`})}
 await b.close()})();
