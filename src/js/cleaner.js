/* Data cleaner: finds books the stats skip and lets you fix them.
   Fixes are stored in localStorage ("gr-fixes"), keyed by Goodreads Book Id. */
const cleanOpen=new Set(['rereads','nodate']);
const ckey=b=>b.id||b.title;
const iso=d=>d.toISOString().slice(0,10);
const okDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&+v.slice(0,4)>=1900&&+v.slice(0,4)<=NOW.getUTCFullYear()+1;

function applyFixes(){
  const out=[];
  [...raw,...mineLoad()].forEach(b=>{
    const f=fixes[ckey(b)];
    if(!f){out.push(b);return}
    const o={...b};
    if(f.read)o.read=new Date(f.read+'T00:00:00Z');
    if(f.pages!=null)o.pages=f.pages;
    if(f.rating!=null)o.rating=f.rating;
    if(f.review!=null)o.review=f.review;
    if(f.shelf)o.shelf=f.shelf;
    if(f.hide)return;
    out.push(o);
    (f.extra||[]).forEach(d=>out.push({...o,read:new Date(d+'T00:00:00Z'),reread:true,shelf:'read'}));
  });
  return out;
}

const normT=s=>(s||'').toLowerCase().replace(/\(.*?\)|:.*$/g,'').replace(/[^a-z0-9]/g,'');

function cleanIssues(){
  const isRead=b=>b.shelf==='read',seen={},dups=[];
  books.forEach(b=>{if(b.reread)return;const k=normT(b.title)+'|'+normT(b.author);if(seen[k])dups.push(b);else seen[k]=1});
  return[
    ['nodate','Read, but no read date','Counted in All time only. Add a date so they show up in months and years.',books.filter(b=>isRead(b)&&!b.read&&!b.rawDate),'date'],
    ['baddate','Read date in an unreadable format','Skipped from every period.',books.filter(b=>isRead(b)&&!b.read&&b.rawDate),'date'],
    ['oddyear','Suspicious read dates','In the future or before 1950, so they land in a strange year.',books.filter(b=>b.read&&(b.read>NOW||b.read.getUTCFullYear()<1950)),'date'],
    ['shelf','Have a read date but are not on the read shelf','Skipped from all stats.',books.filter(b=>b.read&&!isRead(b)),'shelf'],
    ['odd','On a custom shelf (like DNF) with no read date','Goodreads treats these as exclusive shelves, so they are not counted anywhere.',books.filter(b=>!SYS.includes(b.shelf)&&!b.read),'shelf'],
    ['pages','Read, but no page count','Left out of pages, length and pace stats.',books.filter(b=>isRead(b)&&!b.pages),'pages'],
    ['rating','Read, but not rated','Left out of rating averages and best-book picks.',books.filter(b=>isRead(b)&&!b.rating),'rating'],
    ['dups','Possible duplicates','Same title and author more than once. Hide the extra copy.',dups,'none']
  ];
}

function ctrl(b,t){
  const ok=b.added&&!isNaN(b.added);
  let c='';
  if(t==='date')c=`<input type="date" data-f="date" value="${b.read?iso(b.read):''}" aria-label="Read date" min="1900-01-01"><button class="btn sm" data-act="setdate">Set</button>${ok?'<button class="btn alt sm" data-act="useadded">Use date added</button>':''}`;
  if(t==='shelf')c='<button class="btn alt sm" data-act="markread">Mark as read</button>';
  if(t==='pages')c='<input type="number" min="1" data-f="pages" placeholder="Pages" style="width:90px" aria-label="Pages">';
  if(t==='rating')c='<input data-f="rating" inputmode="decimal" placeholder="0-5" style="width:80px" aria-label="Rating">';
  return c+'<button class="btn alt sm" data-act="hide" title="Hide from all stats">Hide</button>';
}

const cleanRow=(b,html)=>`<div class="row" data-id="${esc(ckey(b))}">${cov(b)}<div class="t"><b>${esc(b.title)}</b><small>${esc(b.author)}, ${esc(b.shelf||'no shelf')}${b.rawDate?', '+esc(b.rawDate):''}${b.reads>1?', read '+b.reads+'x':''}</small></div><div class="fx">${html}</div></div>`;

function cleanHtml(){
  const is=cleanIssues(),s=stats(period),hidden=raw.filter(b=>(fixes[ckey(b)]||{}).hide);
  const sum=[['Rows in file',raw.length+skipped],['On read shelf',books.filter(b=>b.shelf==='read').length],['Counted in '+pName(period),s.n],['Hidden by you',hidden.length]];
  return`<div class="page" style="max-width:760px">
  <h2 style="font-family:Fraunces,serif;color:var(--deep);margin-bottom:6px">Clean your data</h2>
  <p class="muted" style="margin-bottom:14px">Stats for a month or year only count books on your <b>read</b> shelf that have a valid <b>Date Read</b>. These are the books that get skipped, and why. Fixes are saved on this device and apply instantly. Goodreads also keeps one row per book, so re-reads count once.</p>
  <div class="kpis">${sum.map((k,i)=>`<div class="kpi" style="background:${SOFT[i]}"><b>${k[1]}</b><span>${k[0]}</span></div>`).join('')}</div>
  ${skipped?`<p class="muted" style="margin-bottom:12px">${skipped} rows had no title and were ignored.</p>`:''}
  ${rereadHtml()}
  ${is.map(([k,t,why,list,type])=>`<details class="card" data-k="${k}" ${cleanOpen.has(k)?'open':''} style="margin-bottom:12px"><summary><b>${t}</b><span class="pill2">${list.length}</span></summary>
    <p class="muted" style="margin:8px 0">${why}</p>
    ${list.slice(0,60).map(b=>cleanRow(b,ctrl(b,type==='none'?'':type))).join('')||'<p class="muted">All clean ✓</p>'}
    ${list.length>60?`<p class="muted" style="margin-top:8px">Showing 60 of ${list.length}. Fix some and the rest will appear.</p>`:''}</details>`).join('')}
  <div class="card"><h3>Your fixes</h3>
    <p class="muted" style="margin-bottom:10px">${Object.keys(fixes).length} book${Object.keys(fixes).length===1?'':'s'} changed. Download a cleaned CSV to load the same fixes on another device.</p>
    ${hidden.map(b=>cleanRow(b,'<button class="btn alt sm" data-act="restore">Restore</button>')).join('')}
    <div class="ctrl" style="margin:12px 0 0"><button class="btn" data-act="export">Download cleaned CSV</button><button class="btn alt" data-act="resetfixes">Reset all fixes</button><label class="btn alt" style="cursor:pointer">Replace CSV<input type="file" accept=".csv" id="newcsv" hidden></label></div></div></div>`;
}

function refreshClean(){
  const y=$('#clean').scrollTop;
  books=applyFixes();render();view('clean');$('#clean').scrollTop=y;
}
function fixBook(id,p){
  fixes[id]={...(fixes[id]||{}),...p};sv('gr-fixes',fixes);refreshClean();
}
function exportCsv(){
  const d=x=>x&&!isNaN(x)?iso(x).replace(/-/g,'/'):'';
  const rows=books.map(b=>({'Book Id':b.id,Title:b.title,Author:b.author,'My Rating':Math.round(b.rating||0),'Exact Rating':b.rating||0,'Average Rating':b.avg,'Number of Pages':b.pages,'Original Publication Year':b.pub||'','Date Read':d(b.read),'Date Added':d(b.added),Bookshelves:b.shelves.join(', '),'My Review':encRev(b.review),'Exclusive Shelf':b.shelf,ISBN13:b.isbn?`="${b.isbn}"`:''}));
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+Papa.unparse(rows)],{type:'text/csv;charset=utf-8'}));
  a.download='goodreads_cleaned.csv';a.click();
}

document.addEventListener('toggle',e=>{
  const d=e.target;
  if(d.dataset&&d.dataset.k)d.open?cleanOpen.add(d.dataset.k):cleanOpen.delete(d.dataset.k);
},true);

document.body.addEventListener('change',e=>{
  const t=e.target,row=t.closest&&t.closest('#clean .row');
  if(!row||!t.dataset.f)return;
  const id=row.dataset.id,v=t.value;
  if(t.dataset.f==='pages'&&+v>0)fixBook(id,{pages:+v});
  else if(t.dataset.f==='rating'&&parseR(v)>0)fixBook(id,{rating:parseR(v)});
});

document.body.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('#clean [data-act]');
  if(!t)return;
  const a=t.dataset.act,row=t.closest('.row'),id=row&&row.dataset.id;
  if(a==='hide')fixBook(id,{hide:true});
  else if(a==='markread')fixBook(id,{shelf:'read'});
  else if(a==='useadded'){const b=raw.find(x=>ckey(x)===id);if(b&&b.added)fixBook(id,{read:iso(b.added)})}
  else if(a==='restore'){const f={...fixes[id]};delete f.hide;if(Object.keys(f).length)fixes[id]=f;else delete fixes[id];sv('gr-fixes',fixes);refreshClean()}
  else if(a==='resetfixes'){if(confirm('Remove all your fixes?')){fixes={};sv('gr-fixes',fixes);refreshClean()}}
  else if(a==='export')exportCsv();
  else if(a==='setdate'||a==='addextra'){
    const v=row.querySelector('input[type=date]').value;
    if(!okDate(v)){alert('Please enter a complete date with a valid year, like 2026-03-15.');return}
    if(a==='setdate')fixBook(id,{read:v});
    else{const f=fixes[id]||{};fixBook(id,{extra:[...new Set([...(f.extra||[]),v])].sort()})}
  }
});

/* Rereads: Goodreads exports only one Date Read per book, so extra reads are added here.
   Each extra date becomes its own entry and counts in that period's stats. */
function rrRow(b){
  const ex=(fixes[ckey(b)]||{}).extra||[];
  return cleanRow(b,ex.map(d=>`<button class="btn alt sm" data-act="rmextra" data-d="${esc(d)}">${esc(d)} ✕</button>`).join('')+'<input type="date" data-f="extra" aria-label="Add read date" min="1900-01-01"><button class="btn sm" data-act="addextra">Add</button>');
}
function rereadHtml(){
  const list=books.filter(b=>!b.reread&&(b.reads>1||((fixes[ckey(b)]||{}).extra||[]).length));
  return`<details class="card" data-k="rereads" ${cleanOpen.has('rereads')?'open':''} style="margin-bottom:12px"><summary><b>Rereads</b><span class="pill2">${list.length}</span></summary>
  <p class="muted" style="margin:8px 0">The Goodreads export only includes one Date Read per book. Add each other time you read a book (pick a date) and it counts in that period's stats. Books Goodreads says you read more than once are listed here.</p>
  <input type="search" id="rrq" placeholder="Find any other book to add a reread" style="width:100%;margin-bottom:8px"><div id="rrres"></div>
  ${list.slice(0,60).map(rrRow).join('')||'<p class="muted">No books with several reads found. Use the search above.</p>'}</details>`;
}
document.body.addEventListener('input',e=>{
  if(e.target.id!=='rrq')return;
  const q=e.target.value.toLowerCase().trim();
  $('#rrres').innerHTML=q.length<2?'':(books.filter(b=>!b.reread&&(b.title+' '+b.author).toLowerCase().includes(q)).slice(0,6).map(rrRow).join('')||'<p class="muted">No match.</p>');
});
document.body.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('#clean [data-act="rmextra"]');
  if(!t)return;
  const id=t.closest('.row').dataset.id,f=fixes[id]||{};
  fixBook(id,{extra:(f.extra||[]).filter(d=>d!==t.dataset.d)});
});

document.body.addEventListener('change',e=>{
  const f=e.target.id==='newcsv'&&e.target.files[0];
  if(f)f.text().then(t=>{if(confirm('Replace your Goodreads books with this file? Books you added and your fixes are kept.'))load(t)});
});
