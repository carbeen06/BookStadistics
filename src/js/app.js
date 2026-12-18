const $=s=>document.querySelector(s);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const FULL=['January','February','March','April','May','June','July','August','September','October','November','December'];
const WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const PAL=['#8b6fd6','#f4a6d0','#9fdcc2','#fbc99a','#9cc9f2','#f6e08f','#c3b1f2','#f7b9b9','#b5e3e8','#d9c2f0'];
const SOFT=['#e4d9fb','#fbdcee','#d4f1e3','#fde5cf','#d8eafb','#fbf3c8'];
const SYS=['read','to-read','currently-reading'];
const DAY=864e5;
let raw=[],fixes={},skipped=0,books=[],period='',charts=[],tags={},goals={},bests={},lib={q:'',shelf:'all',sort:'date',limit:80},curView='wrapped',story_blob=null;
const ls=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){toast('This device could not save your change (storage is full).')}if(window.onSave)window.onSave(k)};
function toast(t){const e=document.getElementById('toast');if(!e)return;e.textContent=t;e.classList.remove('hide');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add('hide'),8000)}
/* ratings can have decimals (4.5, 3.74) */
const fmtR=r=>String(+(+r).toFixed(2));
const parseR=v=>{const t=String(v==null?'':v).trim().replace(',','.');if(!/^(\d+\.?\d*|\.\d+)$/.test(t))return null;const n=+t;return n>5?null:Math.round(n*100)/100};
const wc=t=>((t||'').trim().match(/\S+/g)||[]).length;
const STOP=new Set('para como pero este esta esto estos estas porque cuando donde sobre entre desde hasta tiene tienen muy mas más tambien también solo sólo fue son estan están hace hacer cada todo toda todos todas otro otra otros ese esa eso aunque tanto menos mucho mucha libro that this with have from they were what when your about would there their which will been into more than them some very just like book also its was the and for are but not you all can had her one our out has his how who did get him she too any these those'.split(' '));
/* keep the library on this device in a compact form (instead of the whole CSV text) */
const rawJson=()=>JSON.stringify(raw.map(b=>({...b,read:b.read&&!isNaN(b.read)?b.read.toISOString().slice(0,10):null,added:b.added&&!isNaN(b.added)?b.added.toISOString().slice(0,10):null})));
function saveRawLocal(){try{localStorage.setItem('gr-raw',rawJson());localStorage.removeItem('gr-csv');return true}catch(e){toast('Could not save your library on this device (storage is full).');return false}}
tags=ls('gr-tags',{});goals=ls('gr-goals',{});bests=ls('gr-best',{});fixes=ls('gr-fixes',{});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clean=v=>(v||'').replace(/^="?|"?$/g,'');
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const count=a=>{const m={};a.forEach(x=>m[x]=(m[x]||0)+1);return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const cov=(b,c='')=>`<div class="cov ${c}" style="background:${SOFT[b.title.length%6]}"><span>${esc(b.title.charAt(0))}</span>${b.isbn?`<img loading="lazy" alt="" src="https://covers.openlibrary.org/b/isbn/${b.isbn}-M.jpg?default=false" onerror="this.remove()">`:''}</div>`;

/* Reviews: Goodreads stores them as HTML-ish text in "My Review". We keep plain text with real line breaks. */
const decRev=h=>(h||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>/gi,'\n').replace(/<\/?(?:i|b|em|strong|a|p|div|span|u|s|blockquote|ul|ol|li|h[1-6])(?:\s[^>]*)?>/gi,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').trim();
const encRev=t=>(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\r?\n/g,'<br/>');
function norm(r){
  const d=r['Date Read']?new Date(r['Date Read'].replace(/\//g,'-')):null;
  return{review:decRev(r['My Review']),reads:+r['Read Count']||0,id:r['Book Id']||((r['Title']||'')+'|'+(r['Author']||'')),rawDate:r['Date Read']||'',added:r['Date Added']?new Date(r['Date Added'].replace(/\//g,'-')):null,title:r['Title']||'',author:r['Author']||'',rating:parseR(r['Exact Rating'])||+r['My Rating']||0,avg:+r['Average Rating']||0,
    pages:+r['Number of Pages']||0,pub:+(r['Original Publication Year']||r['Year Published'])||0,
    read:d&&!isNaN(d)?d:null,shelf:r['Exclusive Shelf'],
    shelves:(r['Bookshelves']||'').split(',').map(s=>s.trim()).filter(Boolean),isbn:clean(r['ISBN13'])||clean(r['ISBN'])};
}
function load(text,remember=true){
  const rows=Papa.parse(text,{header:true,skipEmptyLines:true}).data;raw=rows.map(norm).filter(b=>b.title);skipped=rows.length-raw.length;books=applyFixes();
  if(!raw.length){alert('No books found. Is this the Goodreads export CSV?');return}
  if(remember)saveRawLocal();
  if(remember&&window.onSave)window.onSave('raw');
  start();
}
function demo(){
  const gn=['Fantasy','Sci-fi','Romance','Mystery','Non-fiction','Classics'],an=['Brandon','Ana','Lucia','Marco','Priya','Elena'];
  const t=['Moon Garden','Paper Towns of Salt','The Quiet Orchard','Glass Rivers','A Map of Small Hours','Velvet Engines','Lavender Hours','Night Library','The Last Greenhouse','Salt & Honey','Tidewater','Orbit of Doves'];
  const now=new Date(),y=now.getUTCFullYear();books=[];
  for(let i=0;i<50;i++){
    const d=i<14?new Date(now-Math.random()*60*DAY):new Date(Date.UTC(i<38?y:y-1,Math.floor(Math.random()*12),1+Math.floor(Math.random()*27)));
    books.push({title:t[i%12]+(i>11?' '+(Math.floor(i/12)+1):''),author:an[i%6]+' '+['Hale','Rivera','Okoye','Lind'][i%4],rating:Math.max(2,Math.min(5,Math.round(3.4+Math.random()*2))),
      avg:+(3.3+Math.random()*1.4).toFixed(2),pages:150+Math.floor(Math.random()*500),pub:1960+Math.floor(Math.random()*64),read:d>now?now:d,shelf:'read',shelves:[gn[i%6]],isbn:''});
  }
  ['Dune Gardens','Winter Atlas','The Tin Orchard'].forEach(x=>books.push({title:x,author:'Sample Author',rating:0,avg:4,pages:300,pub:2020,read:null,shelf:'to-read',shelves:[],isbn:''}));
  books.push({title:'Currently Reading Sample',author:'Sample Author',rating:0,avg:4,pages:280,pub:2022,read:null,shelf:'currently-reading',shelves:[],isbn:''});raw=books;books=applyFixes();
  start();
}

/* ---------- periods ---------- */
const NOW=new Date();
const prevMonth=()=>new Date(Date.UTC(NOW.getUTCFullYear(),NOW.getUTCMonth()-1,1));
const isLong=p=>p==='all'||/^\d+$/.test(p);
function inP(d,p){
  const Y=NOW.getUTCFullYear(),M=NOW.getUTCMonth(),y=d.getUTCFullYear(),m=d.getUTCMonth();
  if(p==='thismonth')return y===Y&&m===M;
  if(p==='lastmonth'){const l=prevMonth();return y===l.getUTCFullYear()&&m===l.getUTCMonth()}
  if(p==='last30')return NOW-d<=30*DAY&&d<=NOW;
  return y===+p;
}
function pName(p){
  if(p==='all')return'All time';if(p==='last30')return'Last 30 days';
  if(p==='thismonth')return FULL[NOW.getUTCMonth()]+' '+NOW.getUTCFullYear();
  if(p==='lastmonth'){const l=prevMonth();return FULL[l.getUTCMonth()]+' '+l.getUTCFullYear()}
  return p;
}
function pDays(p){
  if(p==='all')return 0;if(p==='last30')return 30;
  if(p==='thismonth')return NOW.getUTCDate();
  if(p==='lastmonth')return new Date(Date.UTC(NOW.getUTCFullYear(),NOW.getUTCMonth(),0)).getUTCDate();
  return +p===NOW.getUTCFullYear()?Math.floor((NOW-new Date(Date.UTC(+p,0,0)))/DAY):365;
}
const genresOf=b=>(tags[b.isbn]&&tags[b.isbn].length)?tags[b.isbn]:b.shelves.filter(s=>!SYS.includes(s)).map(cap);

function stats(p){
  const rd=books.filter(b=>b.shelf==='read'&&(p==='all'||(b.read&&inP(b.read,p))));
  const s={rd,n:rd.length,pages:rd.reduce((a,b)=>a+b.pages,0)};
  const rated=rd.filter(b=>b.rating);
  s.avg=rated.length?rated.reduce((a,b)=>a+b.rating,0)/rated.length:0;
  s.byMonth=Array(12).fill(0);s.pgMonth=Array(12).fill(0);s.wd=Array(7).fill(0);
  rd.filter(b=>b.read).forEach(b=>{const m=b.read.getUTCMonth();s.byMonth[m]++;s.pgMonth[m]+=b.pages;s.wd[(b.read.getUTCDay()+6)%7]++});
  s.topMonth=s.byMonth.indexOf(Math.max(...s.byMonth));
  s.topDay=s.wd.indexOf(Math.max(...s.wd));
  s.authors=count(rd.map(b=>b.author));
  s.genres=count(rd.flatMap(genresOf));
  s.ratings=Array(10).fill(0);rd.forEach(b=>{if(b.rating>0)s.ratings[Math.min(9,Math.max(0,Math.round(b.rating*2)-1))]++});
  s.five=rd.filter(b=>b.rating>=4.75);
  const wp=rd.filter(b=>b.pages>0).sort((a,b)=>b.pages-a.pages);
  s.longest=wp[0];s.shortest=wp[wp.length-1];
  s.cands=rated.slice().sort((a,b)=>b.rating-a.rating||b.avg-a.avg).filter((b,i,x)=>x.findIndex(y=>y.title===b.title)===i).slice(0,8);
  s.best=s.cands.find(b=>b.title===bests[p])||s.cands[0];
  s.re=rd.filter(b=>b.reread||b.reads>1).length;
  const seenR=new Set();s.revs=rd.filter(b=>b.review&&!seenR.has(ckey(b))&&seenR.add(ckey(b)));
  s.todo=books.filter(b=>b.shelf==='to-read').length;
  s.now=books.filter(b=>b.shelf==='currently-reading').length;
  return s;
}

/* ---------- views ---------- */
const sl=(c,h)=>`<section class="slide ${c}">${h}</section>`;
function wrappedHtml(s){
  const pn=pName(period);
  if(!s.n)return sl('s1',`<h1>Nothing here yet</h1><p>No finished books in ${esc(pn)}. Try another period.</p>`);
  const d=pDays(period),top=s.genres.slice(0,3),au=s.authors[0],gy=isLong(period)&&period!=='all'?+period:0,goal=gy&&goals[gy];
  const busy=isLong(period)
    ?sl('s3',`<h2>Busiest month</h2><div class="big" style="font-size:clamp(3rem,16vw,6.5rem)">${FULL[s.topMonth]}</div><p>${s.byMonth[s.topMonth]} books finished.</p>`)
    :sl('s3',`<h2>Favorite reading day</h2><div class="big" style="font-size:clamp(3rem,16vw,6.5rem)">${WD[s.topDay]}</div><p>${s.wd[s.topDay]} finished on that day.</p>`);
  return[
    sl('s0',`<h2>${esc(pn)}</h2><h1>You turned the page ${s.n} times.</h1><p style="opacity:.8">Scroll down ↓</p>`),
    sl('s1',`<h2>Books finished</h2><div class="big">${s.n}</div><p>${d?`That's a new book about every ${Math.max(1,Math.round(d/s.n))} days.`:'Everything on your read shelf.'}</p>`),
    sl('s2',`<h2>Pages read</h2><div class="big">${s.pages.toLocaleString()}</div><p>About ${Math.round(s.pages/40)} hours of reading, at 40 pages an hour.</p>`),
    busy,
    top.length?sl('s4',`<h2>What you read most</h2><div class="rank">${top.map((g,i)=>`<div><b>${i+1}</b>${esc(g[0])}<span style="margin-left:auto;opacity:.8">${g[1]}</span></div>`).join('')}</div>`):'',
    sl('s5',`<h2>Most-read author</h2><h1 style="color:var(--purple)">${esc(au[0])}</h1><p>${au[1]} book${au[1]>1?'s':''}.</p>`),
    s.avg?sl('s6',`<h2>Your average rating</h2><div class="big">${s.avg.toFixed(1)}<span style="font-size:.35em">★</span></div><p>${s.five.length} five-star read${s.five.length===1?'':'s'}.</p>`):'',
    s.best?sl('s9',`<h2>Your best book</h2><div class="bestrow">${cov(s.best,'lg')}<div><h1 style="font-size:clamp(1.6rem,6vw,2.6rem)">${esc(s.best.title)}</h1><p>${esc(s.best.author)}<br>${'★ '+fmtR(s.best.rating)}</p></div></div>`):'',
    s.revs.length?sl('s3',`<h2>Your reviews</h2><div class="big">${s.revs.length}</div><p>${s.revs.reduce((a,b)=>a+wc(b.review),0).toLocaleString()} words written.</p>`):'',
    s.longest?sl('s7',`<h2>Longest and shortest</h2><p><b>${esc(s.longest.title)}</b><br>${s.longest.pages} pages</p><p><b>${esc(s.shortest.title)}</b><br>${s.shortest.pages} pages</p>`):'',
    goal?sl('s2',`<h2>Your ${gy} goal</h2><div class="big">${s.n}<span style="font-size:.35em">/${goal}</span></div><p>${s.n>=goal?'Goal reached. Well done!':`${goal-s.n} to go.`}</p>`):'',
    sl('s8',`<h1>That's a wrap.</h1><p>Share it or dig into the details.</p><p><button class="btn alt" id="mkstory">📱 Create story image</button> <button class="btn alt" data-go="stats">See stats</button></p>`)
  ].join('');
}

const revHtml=b=>b.review?`<details class="rev"><summary>📝 Review</summary><div>${esc(b.review)}</div></details>`:'';
const bookRow=b=>`<div class="row${b.review?' hasrev':''}">${cov(b)}<div class="t"><b>${b.reread?'↻ ':''}${esc(b.title)}</b><small>${esc(b.author)}</small></div><div class="r">${b.rating?'★ '+fmtR(b.rating)+'<br>':''}${b.read?b.read.toISOString().slice(0,10):cap(b.shelf||'')}${b.shelf==='to-read'?`<br><button class="btn alt sm" data-start="${esc(ckey(b))}">Start</button>`:b.shelf==='currently-reading'?`<br><button class="btn sm" data-fin="${esc(ckey(b))}">Finish</button>`:b.shelf==='read'?`<br><button class="btn alt sm" data-rev="${esc(ckey(b))}">${b.review?'Edit review':'Rate / review'}</button>`:''}</div>${revHtml(b)}</div>`;

function mostRe(){
  const m={};
  books.filter(b=>b.shelf==='read').forEach(b=>{const o=m[b.title]||(m[b.title]={t:b.title,n:0,r:0});o.n++;o.r=Math.max(o.r,b.reads||0)});
  const l=Object.values(m).map(o=>({t:o.t,x:Math.max(o.n,o.r)})).filter(o=>o.x>1).sort((a,b)=>b.x-a.x).slice(0,6);
  return l.map(o=>`<div>${esc(o.t)}<span>${o.x}×</span></div>`).join('')||'<div class="muted">No rereads yet. Add them in Clean, then Rereads.</div>';
}
function reviewsCard(s){
  const rv=s.revs;
  if(!rv.length)return`<div class="card"><h3>Your reviews</h3><div class="empty">No reviews in ${esc(pName(period))} yet. Use the Rate / review button on any book you've read.</div></div>`;
  const w=rv.map(b=>wc(b.review)),tot=w.reduce((a,b)=>a+b,0),mx=Math.max(...w),long=rv[w.indexOf(mx)];
  const nb=new Set(s.rd.map(ckey)).size;
  const emo=count(rv.flatMap(b=>b.review.match(/\p{Extended_Pictographic}/gu)||[])).slice(0,5);
  const words=count(rv.flatMap(b=>b.review.toLowerCase().match(/\p{L}{4,}/gu)||[]).filter(x=>!STOP.has(x))).slice(0,8);
  const wide='style="white-space:normal;text-align:right"';
  return`<div class="card"><h3>Your reviews</h3><div class="list">
   <div>Reviews written<span>${rv.length} of ${nb} books (${Math.round(rv.length/nb*100)}%)</span></div>
   <div>Words written<span>${tot.toLocaleString()}</span></div>
   <div>Average length<span>${Math.round(tot/rv.length)} words</span></div>
   <div>Longest review<span ${wide}>${esc(long.title)}, ${mx} words</span></div>
   ${emo.length?`<div>Favorite emojis<span>${emo.map(e=>e[0]+' x'+e[1]).join('  ')}</span></div>`:''}
   ${words.length?`<div>Most used words<span ${wide}>${words.map(x=>esc(x[0])+' ('+x[1]+')').join(', ')}</span></div>`:''}
  </div></div>
  <div class="card"><h3>Words per review</h3><div class="cv"><canvas id="c9"></canvas></div></div>`;
}
function statsHtml(s){
  if(!s.n)return'<div class="page empty">No finished books in this period.</div>';
  const d=pDays(period);
  const kp=[['Books',s.n],['Pages',s.pages.toLocaleString()],['Avg rating',s.avg?s.avg.toFixed(2)+' ★':'–'],['Avg length',Math.round(s.pages/s.n)+' pp'],d?['Pages / day',Math.round(s.pages/d)]:['To read',s.todo],['Reading now',s.now]];
  const long=isLong(period);
  return`<div class="page"><div class="kpis">${kp.map((k,i)=>`<div class="kpi" style="background:${SOFT[i%6]}"><b>${k[1]}</b><span>${k[0]}</span></div>`).join('')}</div>
  <div class="grid">
   ${s.best?`<div class="card"><h3>Best book of ${esc(pName(period))}</h3><div class="row" style="border:0">${cov(s.best,'lg')}<div class="t" style="white-space:normal"><b style="white-space:normal;font-size:1.2rem">${esc(s.best.title)}</b><small>${esc(s.best.author)}</small><br>${'★ '+fmtR(s.best.rating)}<br><br><select id="bestsel" aria-label="Change best book">${s.cands.map(b=>`<option ${b===s.best?'selected':''}>${esc(b.title)}</option>`).join('')}</select></div></div></div>`:''}
   <div class="card"><h3>${long?'Books per month':'Books by weekday'}</h3><div class="cv"><canvas id="c1"></canvas></div></div>
   <div class="card"><h3>${long?'Pages per month':'Pages per book'}</h3><div class="cv"><canvas id="c2"></canvas></div></div>
   <div class="card"><h3>Your ratings (nearest half star)</h3><div class="cv"><canvas id="c3"></canvas></div></div>
   <div class="card"><h3>Genres</h3><div class="cv"><canvas id="c4"></canvas></div>
     <p class="muted" style="margin-top:10px;font-size:.85rem">Goodreads exports have no genres, so these come from your shelves. <button class="btn alt" style="padding:6px 12px" id="enrich">✨ Fetch real genres</button> <span id="prog"></span></p></div>
   <div class="card"><h3>Book length</h3><div class="cv"><canvas id="c5"></canvas></div></div>
   <div class="card"><h3>Publication decade</h3><div class="cv"><canvas id="c6"></canvas></div></div>
   <div class="card"><h3>First reads vs. rereads</h3><div class="cv"><canvas id="c7"></canvas></div></div>
   <div class="card"><h3>Books per year (all time)</h3><div class="cv"><canvas id="c8"></canvas></div></div>
   ${reviewsCard(s)}
   <div class="card"><h3>Top authors</h3><div class="list">${s.authors.slice(0,8).map(a=>`<div>${esc(a[0])}<span>${a[1]}</span></div>`).join('')}</div></div>
   <div class="card"><h3>Most reread books (all time)</h3><div class="list">${mostRe()}</div></div>
   <div class="card wide"><h3>Books in ${esc(pName(period))} (${s.n})</h3>${s.rd.slice().sort((a,b)=>(b.read||0)-(a.read||0)).slice(0,150).map(bookRow).join('')}</div>
  </div></div>`;
}

function libHtml(){
  const sh=[...new Set(books.flatMap(b=>b.shelves))].filter(x=>!SYS.includes(x)).sort();
  return`<div class="page"><h2 style="font-family:Fraunces,serif;margin-bottom:10px;color:var(--deep)">Library <span class="muted" id="libn"></span></h2>
  <div class="ctrl"><input type="search" id="lq" placeholder="Search title or author">
   <select id="lshelf"><option value="all">All books</option><option value="reviewed">With a review</option><option value="read">Read</option><option value="to-read">To read</option><option value="currently-reading">Currently reading</option>${sh.map(x=>`<option value="c:${esc(x)}">Shelf: ${esc(x)}</option>`).join('')}</select>
   <select id="lsort"><option value="date">Newest read</option><option value="title">Title A-Z</option><option value="author">Author A-Z</option><option value="rating">My rating</option><option value="pages">Longest</option></select></div>
  <div class="card" id="llist"></div></div>`;
}
function libList(){
  const q=lib.q.toLowerCase();
  let r=books.filter(b=>(lib.shelf==='all'||(lib.shelf==='reviewed'?!!b.review:lib.shelf.startsWith('c:')?b.shelves.includes(lib.shelf.slice(2)):b.shelf===lib.shelf))&&(b.title+' '+b.author+' '+(b.review||'')).toLowerCase().includes(q));
  const f={date:(a,b)=>(b.read||0)-(a.read||0),title:(a,b)=>a.title.localeCompare(b.title),author:(a,b)=>a.author.localeCompare(b.author),rating:(a,b)=>b.rating-a.rating,pages:(a,b)=>b.pages-a.pages}[lib.sort];
  r.sort(f);
  $('#libn').textContent=`(${r.length})`;
  $('#llist').innerHTML=r.slice(0,lib.limit).map(bookRow).join('')+(r.length>lib.limit?'<p style="text-align:center;margin-top:12px"><button class="btn alt" id="more">Show more</button></p>':'')||'<div class="empty">No books match.</div>';
}

function goalHtml(){
  const gy=isLong(period)&&period!=='all'?+period:NOW.getUTCFullYear();
  const g=goals[gy],n=books.filter(b=>b.shelf==='read'&&b.read&&b.read.getUTCFullYear()===gy).length;
  let body='<p class="muted" style="margin:12px 0">Set how many books you want to finish and track your pace.</p>';
  if(g){
    const cur=gy===NOW.getUTCFullYear(),day=pDays(String(gy)),exp=cur?g*day/365:g,diff=n-exp,left=Math.max(0,g-n),dl=cur?365-day:0;
    const proj=cur&&day?Math.round(n/day*365):n,C=2*Math.PI*80;
    body=`<svg class="ring" width="200" height="200" viewBox="0 0 200 200"><circle cx="100" cy="100" r="80" fill="none" stroke="#e4d9fb" stroke-width="20"/><circle cx="100" cy="100" r="80" fill="none" stroke="#8b6fd6" stroke-width="20" stroke-linecap="round" stroke-dasharray="${Math.min(1,n/g)*C} ${C}" transform="rotate(-90 100 100)"/><text x="100" y="108" text-anchor="middle" font-family="Fraunces" font-weight="900" font-size="40" fill="#4a3a7c">${n}/${g}</text><text x="100" y="132" text-anchor="middle" font-size="14" fill="#7d70a3">${Math.round(Math.min(1,n/g)*100)}%</text></svg>
    <div class="kpis">
     <div class="kpi" style="background:${SOFT[0]}"><b>${n>=g?'Done 🎉':diff>=0.5?`${Math.round(diff)} ahead`:diff<=-0.5?`${Math.round(-diff)} behind`:'On track'}</b><span>vs. schedule</span></div>
     <div class="kpi" style="background:${SOFT[1]}"><b>${left}</b><span>books to go</span></div>
     ${cur?`<div class="kpi" style="background:${SOFT[2]}"><b>${proj}</b><span>projected total</span></div><div class="kpi" style="background:${SOFT[3]}"><b>${left&&dl?Math.max(1,Math.round(dl/left)):'–'}</b><span>days per book to finish</span></div>`:''}
    </div><div class="card"><h3>Progress vs. target pace</h3><div class="cv"><canvas id="g1"></canvas></div></div>`;
  }
  return`<div class="page" style="max-width:640px"><h2 style="font-family:Fraunces,serif;color:var(--deep)">${gy} reading goal</h2>${body}
   <div class="ctrl" style="margin-top:14px"><input type="number" min="1" id="gin" placeholder="Books" value="${g||24}"> <button class="btn" id="gsave">${g?'Update goal':'Set goal'}</button></div></div>`;
}

/* ---------- charts ---------- */
function mk(id,type,labels,data,col){
  const el=document.getElementById(id);if(!el)return;const dn=type==='doughnut';
  charts.push(new Chart(el,{type,data:{labels,datasets:[{data,backgroundColor:col||PAL[0],borderColor:type==='line'?PAL[0]:'#fff',borderWidth:dn?3:type==='line'?3:0,borderRadius:dn?0:8,fill:type==='line',tension:.4,pointRadius:type==='line'?3:0}]},
   options:{maintainAspectRatio:false,plugins:{legend:{display:dn,position:'bottom'}},scales:dn?{}:{y:{beginAtZero:true,grid:{color:'#efe9fb'},ticks:{precision:0}},x:{grid:{display:false},ticks:{maxRotation:0,autoSkip:true}}}}}));
}
function draw(s){
  Chart.defaults.font.family='Nunito';Chart.defaults.color='#7d70a3';
  if(s.n){
    const long=isLong(period);
    if(long){mk('c1','bar',MON,s.byMonth,PAL[0]);mk('c2','line',MON,s.pgMonth,'#8b6fd633')}
    else{mk('c1','bar',WD,s.wd,PAL[0]);const bp=s.rd.filter(b=>b.pages);mk('c2','bar',bp.map(b=>b.title.slice(0,12)),bp.map(b=>b.pages),PAL[4])}
    mk('c3','bar',['½','1','1½','2','2½','3','3½','4','4½','5'],s.ratings,[PAL[7],PAL[7],PAL[3],PAL[3],PAL[5],PAL[5],PAL[2],PAL[2],PAL[0],PAL[0]]);
    const g=s.genres.slice(0,8);mk('c4','doughnut',g.map(x=>x[0]),g.map(x=>x[1]),PAL);
    const bk=[['<200',0,200],['200-300',200,300],['300-400',300,400],['400-500',400,500],['500+',500,1e5]];
    mk('c5','bar',bk.map(b=>b[0]),bk.map(b=>s.rd.filter(x=>x.pages>b[1]&&x.pages<=b[2]).length+(b[1]===0?s.rd.filter(x=>x.pages>0&&x.pages<=0).length:0)),PAL[4]);
    const dec=count(s.rd.filter(b=>b.pub).map(b=>Math.floor(b.pub/10)*10+'s')).sort((a,b)=>parseInt(a[0])-parseInt(b[0]));
    mk('c6','bar',dec.map(d=>d[0]),dec.map(d=>d[1]),PAL[1]);
    mk('c7','doughnut',['First reads','Rereads'],[s.n-s.re,s.re],[PAL[0],PAL[1]]);
    const yrs=count(books.filter(b=>b.shelf==='read'&&b.read).map(b=>b.read.getUTCFullYear())).sort((a,b)=>a[0]-b[0]);
    mk('c8','bar',yrs.map(y=>y[0]),yrs.map(y=>y[1]),PAL[3]);
    const rv=s.revs.slice().sort((a,b)=>(b.read||0)-(a.read||0)).slice(0,12).reverse();
    mk('c9','bar',rv.map(b=>b.title.length>12?b.title.slice(0,11)+'…':b.title),rv.map(b=>wc(b.review)),PAL[1]);
  }
  const gy=isLong(period)&&period!=='all'?+period:NOW.getUTCFullYear(),g=goals[gy],el=document.getElementById('g1');
  if(g&&el){
    const per=Array(12).fill(0);books.filter(b=>b.shelf==='read'&&b.read&&b.read.getUTCFullYear()===gy).forEach(b=>per[b.read.getUTCMonth()]++);
    let c=0;const cum=per.map(x=>(c+=x));const lim=gy===NOW.getUTCFullYear()?NOW.getUTCMonth():11;
    charts.push(new Chart(el,{type:'line',data:{labels:MON,datasets:[{label:'You',data:cum.map((v,i)=>i<=lim?v:null),borderColor:PAL[0],backgroundColor:'#8b6fd633',fill:true,tension:.3,borderWidth:3},{label:'Target pace',data:MON.map((_,i)=>+(g*(i+1)/12).toFixed(1)),borderColor:PAL[1],borderDash:[6,6],pointRadius:0,borderWidth:3}]},options:{maintainAspectRatio:false,plugins:{legend:{position:'bottom'}},scales:{y:{beginAtZero:true,grid:{color:'#efe9fb'}},x:{grid:{display:false}}}}}));
  }
}

/* ---------- story image (1080x1920) ---------- */
function loadImg(src){return new Promise(r=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src})}
async function story(){
  const s=stats(period),W=1080,H=1920,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  try{await Promise.all([document.fonts.load('900 80px Fraunces'),document.fonts.load('800 40px Nunito')])}catch(e){}
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#b79cf0');g.addColorStop(.55,'#8b6fd6');g.addColorStop(1,'#6a4fc0');x.fillStyle=g;x.fillRect(0,0,W,H);
  [[960,180,300,'#f4a6d055'],[60,1560,360,'#9fdcc255'],[980,1780,260,'#fbc99a55'],[120,420,180,'#9cc9f244']].forEach(([a,b,r,col])=>{x.fillStyle=col;x.beginPath();x.arc(a,b,r,0,7);x.fill()});
  const rr=(a,b,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(a,b,w,h,r):x.rect(a,b,w,h)};
  const wrap=(t,y,max,lh,mx)=>{const w=t.split(' ');let l='',n=0;for(const k of w){const tt=l?l+' '+k:k;if(x.measureText(tt).width>max&&l){x.fillText(l,W/2,y+n*lh);l=k;n++;if(n>=mx-1)break}else l=tt}
    x.fillText(l,W/2,y+n*lh);return n};
  x.fillStyle='#fff';x.textAlign='center';
  x.font='800 50px Nunito';x.fillText(pName(period)+' in books',W/2,170);
  x.font='900 340px Fraunces';x.fillText(s.n,W/2,520);
  x.font='800 56px Nunito';x.fillText('books finished',W/2,600);
  x.font='700 46px Nunito';x.globalAlpha=.9;x.fillText(s.pages.toLocaleString()+' pages'+(s.avg?'   ·   '+s.avg.toFixed(1)+' ★ average':''),W/2,680);x.globalAlpha=1;
  if(s.best){
    x.font='800 44px Nunito';x.fillText('MY BEST BOOK',W/2,810);
    const cw=300,ch=450,cx=(W-cw)/2,cy=850,img=s.best.isbn?await loadImg(`https://covers.openlibrary.org/b/isbn/${s.best.isbn}-L.jpg?default=false`):null;
    x.save();rr(cx,cy,cw,ch,22);x.shadowColor='#2b215088';x.shadowBlur=40;x.shadowOffsetY=16;x.fillStyle=SOFT[s.best.title.length%6];x.fill();x.restore();
    x.save();rr(cx,cy,cw,ch,22);x.clip();
    if(img)x.drawImage(img,cx,cy,cw,ch);else{x.fillStyle='#8b6fd6';x.font='900 160px Fraunces';x.fillText(s.best.title.charAt(0),W/2,cy+270)}
    x.restore();x.fillStyle='#fff';
    x.font='900 58px Fraunces';const n=wrap(s.best.title,1380,880,66,2);
    x.font='700 40px Nunito';x.fillText(s.best.author+'   '+'★ '+fmtR(s.best.rating),W/2,1380+n*66+64);
  }
  const tg=s.genres.slice(0,3).map(a=>a[0]);
  x.font='800 40px Nunito';
  if(tg.length){x.fillText('TOP GENRES',W/2,1640);x.font='700 46px Nunito';x.fillText(tg.join('  ·  '),W/2,1705)}
  x.font='900 44px Fraunces';x.globalAlpha=.85;x.fillText('📚 Reading Wrapped',W/2,1840);x.globalAlpha=1;
  c.toBlob(b=>{story_blob=b;const u=URL.createObjectURL(b);$('#simg').src=u;$('#sdl').href=u;$('#modal').classList.remove('hide');
    $('#sshare').classList.toggle('hide',!(navigator.canShare&&navigator.canShare({files:[new File([b],'wrapped.png',{type:'image/png'})]})))},'image/png');
}

/* ---------- genres from Open Library ---------- */
async function enrich(){
  const todo=[...new Set(stats(period).rd.map(b=>b.isbn).filter(i=>i&&!(i in tags)))];
  if(!todo.length){$('#prog').textContent='Nothing new to fetch.';return}
  let i=0,done=0;
  const ok=s=>s.length<28&&!/accessible|daisy|lending|library|protected|open library|large type|reading level|new york times|^nyt/i.test(s);
  const w=async()=>{while(i<todo.length){const k=todo[i++];
    try{const j=await(await fetch(`https://openlibrary.org/search.json?isbn=${k}&fields=subject&limit=1`)).json();tags[k]=((j.docs&&j.docs[0]&&j.docs[0].subject)||[]).filter(ok).slice(0,5).map(cap)}catch(e){}
    $('#prog').textContent=`${++done}/${todo.length}`}};
  await Promise.all([w(),w(),w(),w()]);sv('gr-tags',tags);render();
}

/* ---------- app ---------- */
function view(v){
  curView=v;['wrapped','stats','lib','goal','clean'].forEach(k=>$('#'+k).classList.toggle('hide',k!==v));
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  setTimeout(()=>charts.forEach(c=>c.resize()),60);
}
function render(){
  charts.forEach(c=>c.destroy());charts=[];
  const s=stats(period),keep=$('#stats').scrollTop;
  $('#wrapped').innerHTML=wrappedHtml(s);
  $('#stats').innerHTML=statsHtml(s);
  $('#lib').innerHTML=libHtml();$('#lq').value=lib.q;$('#lshelf').value=lib.shelf;$('#lsort').value=lib.sort;libList();
  $('#goal').innerHTML=goalHtml();$('#clean').innerHTML=cleanHtml();
  draw(s);$('#stats').scrollTop=keep;
}
function start(){
  const ys=[...new Set(books.filter(b=>b.shelf==='read'&&b.read).map(b=>b.read.getUTCFullYear()))].sort((a,b)=>b-a);
  $('#period').innerHTML=`<optgroup label="Recent"><option value="thismonth">This month</option><option value="lastmonth">Last month</option><option value="last30">Last 30 days</option></optgroup><optgroup label="Years">${ys.map(y=>`<option>${y}</option>`).join('')}<option value="all">All time</option></optgroup>`;
  period=ys.includes(NOW.getUTCFullYear())?String(NOW.getUTCFullYear()):ys.length?String(ys[0]):'all';
  $('#period').value=period;
  ['land'].forEach(k=>$('#'+k).classList.add('hide'));$('#hd').classList.remove('hide');$('#nv').classList.remove('hide');
  render();view('wrapped');
}
$('#period').onchange=e=>{period=e.target.value;render()};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>view(b.dataset.v));
if($('#reset'))$('#reset').onclick=()=>{try{localStorage.removeItem('gr-csv');localStorage.removeItem('gr-raw')}catch(e){}location.reload()};
$('#file').onchange=e=>e.target.files[0]&&e.target.files[0].text().then(t=>load(t));
$('#demo').onclick=demo;
document.body.addEventListener('click',e=>{
  const t=e.target,id=t.id;
  if(id==='mkstory')story();
  else if(t.dataset.go)view(t.dataset.go);
  else if(id==='enrich')enrich();
  else if(id==='more'){lib.limit+=100;libList()}
  else if(id==='sclose')$('#modal').classList.add('hide');
  else if(id==='sshare')navigator.share({files:[new File([story_blob],'my-reading-wrapped.png',{type:'image/png'})]}).catch(()=>{});
  else if(id==='gsave'){const v=+$('#gin').value;if(v>0){const gy=isLong(period)&&period!=='all'?+period:NOW.getUTCFullYear();goals[gy]=v;sv('gr-goals',goals);render();view('goal')}}
});
document.body.addEventListener('input',e=>{
  if(e.target.id==='lq'){lib.q=e.target.value;lib.limit=80;libList()}
});
document.body.addEventListener('change',e=>{
  const id=e.target.id;
  if(id==='lshelf'){lib.shelf=e.target.value;lib.limit=80;libList()}
  else if(id==='lsort'){lib.sort=e.target.value;libList()}
  else if(id==='bestsel'){bests[period]=e.target.value;sv('gr-best',bests);render();view('stats')}
});
const dz=$('#drop');
['dragover','dragenter'].forEach(n=>dz.addEventListener(n,e=>{e.preventDefault();dz.classList.add('over')}));
['dragleave','drop'].forEach(n=>dz.addEventListener(n,e=>{e.preventDefault();dz.classList.remove('over')}));
dz.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];f&&f.text().then(t=>load(t))});
try{
  const saved=localStorage.getItem('gr-csv'),lr=localStorage.getItem('gr-raw');
  if(saved){load(saved,false);saveRawLocal()}
  else if(lr){raw=JSON.parse(lr).map(b=>({...b,read:b.read?new Date(b.read):null,added:b.added?new Date(b.added):null}));books=applyFixes();start()}
  else if(ls('gr-mine',[]).length){raw=[];books=applyFixes();start()}
}catch(e){}
