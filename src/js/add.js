/* Add and track your own books. Saved on this device in localStorage ("gr-mine"),
   merged with the CSV books by applyFixes() in cleaner.js. */
let addState={isbn:'',pub:0,editId:null,results:[]};
const today=()=>new Date().toISOString().slice(0,10);
const mineLoad=()=>ls('gr-mine',[]).map(o=>({...o,read:o.read?new Date(o.read):null,added:o.added?new Date(o.added):null}));

function openAdd(b){
  addState={isbn:b?b.isbn:'',pub:b?b.pub:0,editId:b?ckey(b):null,results:[]};
  $('#addt').textContent=b?'Finish this book':'Add a book';
  $('#asrow').classList.toggle('hide',!!b);
  $('#at').value=b?b.title:'';$('#aa').value=b?b.author:'';
  $('#at').readOnly=$('#aa').readOnly=!!b;
  $('#ap').value=b&&b.pages?b.pages:'';
  $('#as').value='read';$('#ar').value=b&&b.rating?fmtR(b.rating):'';$('#ad').value=today();$('#arv').value=b&&b.review?b.review:'';
  $('#asq').value='';$('#asres').innerHTML='';
  $('#adone').classList.remove('hide');
  $('#addm').classList.remove('hide');
}
const closeAdd=()=>$('#addm').classList.add('hide');

async function searchOL(){
  const q=$('#asq').value.trim();if(!q)return;
  $('#asres').innerHTML='<p class="muted">Searching…</p>';
  try{
    const p=/^[\d-]{10,17}$/.test(q)?'isbn='+q.replace(/-/g,''):'q='+encodeURIComponent(q);
    const j=await(await fetch(`https://openlibrary.org/search.json?${p}&fields=title,author_name,number_of_pages_median,first_publish_year,isbn&limit=6`)).json();
    addState.results=j.docs||[];
    $('#asres').innerHTML=addState.results.map((d,i)=>`<div class="sr" data-sr="${i}"><div><b>${esc(d.title)}</b><br><small class="muted">${esc((d.author_name||[])[0]||'')}${d.first_publish_year?', '+d.first_publish_year:''}</small></div></div>`).join('')||'<p class="muted">No results. Type it in below.</p>';
  }catch(e){$('#asres').innerHTML='<p class="muted">Search failed. Type it in below.</p>'}
}
function pickSr(el){
  const d=addState.results[+el.dataset.sr];if(!d)return;
  $('#at').value=d.title;$('#aa').value=(d.author_name||[])[0]||'';
  $('#ap').value=d.number_of_pages_median||'';
  addState.isbn=(d.isbn||[]).find(i=>i.length===13)||(d.isbn||[])[0]||'';
  addState.pub=d.first_publish_year||0;
  $('#asres').innerHTML='';
}

function saveAdd(){
  const title=$('#at').value.trim(),shelf=$('#as').value,date=$('#ad').value,pages=+$('#ap').value||0;
  const rating=shelf==='read'?(parseR($('#ar').value)||0):0,review=shelf==='read'?$('#arv').value.trim():'';
  if(!title){alert('Please add a title.');return}
  if(shelf==='read'&&$('#ar').value.trim()&&parseR($('#ar').value)===null){alert('The rating must be a number from 0 to 5, like 4.5 or 3.74.');return}
  if(shelf==='read'&&!okDate(date)){alert('Please enter a complete read date with a valid year, like 2026-03-15.');return}
  const read=shelf==='read'?date:null,m=ls('gr-mine',[]);
  if(addState.editId){
    const id=addState.editId,i=m.findIndex(x=>x.id===id);
    if(i>=0){Object.assign(m[i],{shelf,rating,read,review,pages:pages||m[i].pages});sv('gr-mine',m)}
    else{fixes[id]={...(fixes[id]||{}),shelf,...(read?{read}:{}),...(rating?{rating}:{}),...(review?{review}:{}),...(pages?{pages}:{})};sv('gr-fixes',fixes)}
  }else{
    m.push({id:'my-'+Date.now(),title,author:$('#aa').value.trim(),rating,avg:0,pages,pub:addState.pub||0,read,shelf,shelves:[],isbn:addState.isbn||'',reads:0,review,added:today(),mine:true});
    sv('gr-mine',m);
  }
  closeAdd();books=applyFixes();lib.q=title;lib.shelf='all';render();view('lib');
}
function setShelf(id,shelf){
  const m=ls('gr-mine',[]),i=m.findIndex(x=>x.id===id);
  if(i>=0){m[i].shelf=shelf;sv('gr-mine',m)}
  else{fixes[id]={...(fixes[id]||{}),shelf};sv('gr-fixes',fixes)}
  books=applyFixes();render();view(curView);
}

document.body.addEventListener('click',e=>{
  const t=e.target,id=t.id,sr=t.closest&&t.closest('.sr');
  if(id==='fab')openAdd();
  else if(id==='acancel')closeAdd();
  else if(id==='asave')saveAdd();
  else if(id==='asgo')searchOL();
  else if(id==='empty'){raw=[];books=applyFixes();start();view('lib');openAdd()}
  else if(sr)pickSr(sr);
  else if(t.dataset&&t.dataset.fin){const b=books.find(x=>ckey(x)===t.dataset.fin);if(b)openAdd(b)}
  else if(t.dataset&&t.dataset.rev){const b=books.find(x=>ckey(x)===t.dataset.rev);if(b)openRev(b)}
  else if(id==='revsave')saveRev();
  else if(id==='revcancel')$('#revm').classList.add('hide');
  else if(t.dataset&&t.dataset.start)setShelf(t.dataset.start,'currently-reading');
});
document.body.addEventListener('keydown',e=>{if(e.target.id==='asq'&&e.key==='Enter'){e.preventDefault();searchOL()}});
document.body.addEventListener('change',e=>{if(e.target.id==='as')$('#adone').classList.toggle('hide',e.target.value!=='read')});

/* Reviews: no length limit, any text and emojis. Stored in the book (own books) or in fixes (CSV books). */
let revId=null;
function openRev(b){
  revId=ckey(b);
  $('#revt').textContent='Review: '+b.title;
  $('#revtx').value=b.review||'';
  $('#revr').value=b.rating?fmtR(b.rating):'';
  $('#revm').classList.remove('hide');
  setTimeout(()=>$('#revtx').focus(),50);
}
function saveRev(){
  const v=$('#revtx').value.trim(),rt=$('#revr').value.trim()?parseR($('#revr').value):0;
  if(rt===null){alert('The rating must be a number from 0 to 5, like 4.5 or 3.74.');return}
  const m=ls('gr-mine',[]),i=m.findIndex(x=>x.id===revId);
  if(i>=0){m[i].review=v;m[i].rating=rt;sv('gr-mine',m)}
  else{fixes[revId]={...(fixes[revId]||{}),review:v,rating:rt};sv('gr-fixes',fixes)}
  $('#revm').classList.add('hide');
  books=applyFixes();render();view(curView);
}
