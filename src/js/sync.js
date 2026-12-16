/* Cloud sync with Firebase (free Spark plan): email/password account + one Firestore document per user.
   Without a filled-in js/firebase-config.js the app simply keeps working locally. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {initializeFirestore,doc,onSnapshot,setDoc,getDocFromServer} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const cfg=window.FIREBASE_CONFIG;
if(cfg&&cfg.apiKey&&!String(cfg.apiKey).startsWith('PASTE'))initSync();
else window.__sync='noconfig';

function initSync(){
  const app=initializeApp(cfg),auth=getAuth(app),db=initializeFirestore(app,{experimentalAutoDetectLongPolling:true});
  let uid=null,unsub=null,first=true,timer=null,lastPush=0,wd=null,dirty=false,rawDirty=false;
  const info=t=>{$('#accinfo').textContent=t};
  const status=(t,bad)=>{
    $('#accstat').textContent=t;$('#accstat').style.color=bad?'#c0392b':'';
    const l=$('#landstat');if(l)l.textContent=t;
    $('#acct').style.background=bad?'#f7b9b9':(uid?'#c9b8f5':'');
    if(bad&&uid&&window.toast&&/^(Upload failed|Your library is too big)/.test(t))toast('Sync problem: '+t);
  };
  const HINT={'permission-denied':' Publish the Firestore rules (Firestore Database > Rules) and make sure they match firestore.rules.','unavailable':' No connection to Firebase.','failed-precondition':' Create the Firestore database first.','invalid-argument':' The library is too big for one document.','timeout':' Firebase did not answer. Press Test connection in the account window for the exact reason. Check that the Firestore database exists (Firestore Database > Data, ID (default)), that projectId in firebase-config.js is exact, and turn off ad blockers or VPN for this site.'};
  const errTxt=e=>(e.code||e.message)+(HINT[String(e.code||'').replace('firestore/','')]||'');
  let lastSnap=null;
  const ERR={'auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'Wrong email or password.','auth/email-already-in-use':'That email already has an account. Use Sign in.','auth/weak-password':'The password needs at least 6 characters.','auth/invalid-email':'That email does not look right.','auth/too-many-requests':'Too many attempts. Try again in a few minutes.','auth/network-request-failed':'No connection.'};
  const msg=e=>ERR[e.code]||('Error: '+(e.code||e.message));
  const revive=b=>({...b,read:b.read?new Date(b.read):null,added:b.added?new Date(b.added):null});
  const ser=b=>({...b,read:b.read&&!isNaN(b.read)?iso(b.read):null,added:b.added&&!isNaN(b.added)?iso(b.added):null});
  /* Cloud fields are gzip-compressed (prefix "gz:") so long reviews fit in the free 1 MB document. Old plain JSON is still read. */
  const canGz=typeof CompressionStream!=='undefined';
  const b64=u=>{let t='';for(let i=0;i<u.length;i+=0x8000)t+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(t)};
  const unb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
  async function pipe(data,stream){const w=stream.writable.getWriter();w.write(data);w.close();return new Uint8Array(await new Response(stream.readable).arrayBuffer())}
  async function pack(o){const j=JSON.stringify(o);return canGz?'gz:'+b64(await pipe(new TextEncoder().encode(j),new CompressionStream('gzip'))):j}
  async function unpack(t){
    if(!t)return null;
    try{
      if(t.startsWith('gz:'))return JSON.parse(new TextDecoder().decode(await pipe(unb64(t.slice(3)),new DecompressionStream('gzip'))));
      return JSON.parse(t);
    }catch(e){return null}
  }
  const parse=(d,k)=>unpack(d&&d[k]);

  $('#acct').classList.remove('hide');$('#signin').classList.remove('hide');

  /* ----- apply cloud data to the app ----- */
  function refresh(){
    const started=!$('#hd').classList.contains('hide'),p=period,v=curView;
    books=applyFixes();
    if(!raw.length&&!ls('gr-mine',[]).length&&!started)return;
    start();
    if(started){
      if([...$('#period').options].some(o=>o.value===p)){period=p;$('#period').value=p}
      render();view(v);
    }
  }
  function store(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  function setRaw(arr){
    raw=arr.map(revive);
    try{localStorage.setItem('gr-raw',JSON.stringify(arr));localStorage.removeItem('gr-csv')}catch(e){}
  }
  async function applyRemote(d){
    const r=await parse(d,'raw');if(r&&r.length&&!rawDirty)setRaw(r);
    store('gr-mine',(await parse(d,'mine'))||[]);
    fixes=(await parse(d,'fixes'))||{};store('gr-fixes',fixes);
    goals=(await parse(d,'goals'))||{};store('gr-goals',goals);
    bests=(await parse(d,'bests'))||{};store('gr-best',bests);
    refresh();
  }
  /* merge cloud data with this device (used on first sign-in, and whenever this device has changes not uploaded yet) */
  async function mergeFirst(d){
    const r=await parse(d,'raw');if(r&&r.length&&!rawDirty)setRaw(r);
    const m=ls('gr-mine',[]);((await parse(d,'mine'))||[]).forEach(x=>{if(!m.find(y=>y.id===x.id))m.push(x)});store('gr-mine',m);
    const cf=(await parse(d,'fixes'))||{},f={...cf};
    Object.entries(fixes).forEach(([k,v])=>{const c=cf[k]||{},ex=[...new Set([...(c.extra||[]),...(v.extra||[])])].sort();f[k]={...c,...v,...(ex.length?{extra:ex}:{})}});
    fixes=f;store('gr-fixes',fixes);
    goals={...((await parse(d,'goals'))||{}),...goals};store('gr-goals',goals);
    bests={...((await parse(d,'bests'))||{}),...bests};store('gr-best',bests);
    refresh();push();
  }

  /* ----- send local data to the cloud ----- */
  async function push(){
    if(!uid)return;
    if(raw.some(b=>!b.id)){status('Demo data is never uploaded.',true);return}
    if(!raw.length&&!ls('gr-mine',[]).length&&!Object.keys(fixes).length){status('Nothing to upload from this device yet.');return}
    const wasRaw=rawDirty;dirty=false;rawDirty=false;
    try{
      const data={raw:await pack(raw.map(ser)),mine:await pack(ls('gr-mine',[])),fixes:await pack(fixes),goals:await pack(goals),bests:await pack(bests)};
      const size=Object.values(data).reduce((a,t)=>a+t.length,0);
      if(size>1000000){dirty=true;rawDirty=wasRaw;status('Your library is too big for the free sync limit ('+Math.round(size/1000)+' KB of 1000 KB).',true);return}
      lastPush=Date.now();
      await Promise.race([setDoc(doc(db,'users',uid),{...data,updated:lastPush}),new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout'}),window.SYNC_TIMEOUT||15000))]);
      status('Uploaded '+raw.length+' books at '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'.');
    }catch(e){dirty=true;rawDirty=rawDirty||wasRaw;status('Upload failed: '+errTxt(e),true)}
  }
  window.onSave=k=>{if(k==='gr-tags'||!uid)return;dirty=true;if(k==='raw')rawDirty=true;clearTimeout(timer);timer=setTimeout(push,800)};

  async function onSnap(snap){
    if(snap.metadata.hasPendingWrites)return;
    const d=snap.exists()?snap.data():null,isFirst=first;
    first=false;lastSnap=d;
    const n=((await parse(d,'raw'))||[]).length;
    if(isFirst){clearTimeout(wd);status(d&&n?'Cloud has '+n+' books. Loading...':'Cloud is empty. Uploading this device...');await mergeFirst(d);return}
    if(d&&d.updated!==lastPush){
      status('Updated from another device ('+n+' books).');
      if(dirty)await mergeFirst(d);else await applyRemote(d);
    }
  }
  onAuthStateChanged(auth,u=>{
    uid=u?u.uid:null;
    if(unsub){unsub();unsub=null}
    first=true;
    $('#acct').style.background=u?'#c9b8f5':'';
    if(u){
      status('Connecting to the cloud...');clearTimeout(wd);
      wd=setTimeout(()=>{if(first)status('Cannot reach Firebase.'+HINT.timeout,true)},window.SYNC_TIMEOUT||15000);
      unsub=onSnapshot(doc(db,'users',u.uid),onSnap,e=>{clearTimeout(wd);status('Cannot read the cloud: '+errTxt(e),true)});
    }else{clearTimeout(wd);status('')}
    if(!$('#accm').classList.contains('hide'))showAcct();
  });

  /* ----- account window ----- */
  function showAcct(){
    const u=auth.currentUser;
    $('#accm').classList.remove('hide');
    $('#accin').classList.toggle('hide',!!u);$('#accout').classList.toggle('hide',!u);
    info(u?'Signed in as '+u.email+'. Your library syncs automatically between your devices.':'Create a free account, or sign in, to sync your books between your phone and computer.');
  }
  const closeAcct=()=>$('#accm').classList.add('hide');
  const creds=()=>[$('#aem').value.trim(),$('#apw').value];
  $('#acct').onclick=showAcct;$('#signin').onclick=showAcct;$('#aclose').onclick=closeAcct;
  $('#alogin').onclick=async()=>{const[e,p]=creds();try{await signInWithEmailAndPassword(auth,e,p)}catch(x){info(msg(x))}};
  $('#areg').onclick=async()=>{const[e,p]=creds();try{await createUserWithEmailAndPassword(auth,e,p)}catch(x){info(msg(x))}};
  $('#areset').onclick=async()=>{
    const e=$('#aem').value.trim();if(!e){info('Type your email first.');return}
    try{await sendPasswordResetEmail(auth,e);info('Password reset email sent. Check your inbox.')}catch(x){info(msg(x))}
  };
  $('#alogout').onclick=()=>signOut(auth).then(closeAcct);
  $('#aup').onclick=()=>{status('Uploading...');push()};
  $('#adown').onclick=async()=>{
    if(lastSnap&&((await parse(lastSnap,'raw'))||[]).length){dirty=false;rawDirty=false;await applyRemote(lastSnap);status('Loaded from the cloud.')}
    else status('The cloud has no library yet. Press Upload now on the device that has your books.',true);
  };

  async function restCheck(u){
    let r;
    try{
      const tok=await u.getIdToken();
      r=await fetch('https://firestore.googleapis.com/v1/projects/'+cfg.projectId+'/databases/(default)/documents/users/'+u.uid+'?key='+cfg.apiKey,{headers:{Authorization:'Bearer '+tok}});
    }catch(e){return{t:'Your browser cannot reach firestore.googleapis.com. Turn off ad blockers, VPN or Private Relay, or try another network.',bad:true}}
    if(r.ok)return{t:'Firestore works and your document exists in the cloud.'};
    let j={};try{j=await r.json()}catch(e){}
    const m=(j.error&&j.error.message)||'',st=(j.error&&j.error.status)||'';
    if(r.status===404&&/database/i.test(m)&&/does not exist/i.test(m))return{t:'The Firestore database (default) does not exist in project "'+cfg.projectId+'". Create it in Firestore Database > Create database (Standard edition, Native mode).',bad:true};
    if(r.status===404)return{t:'Firestore works. Your cloud document does not exist yet: press Upload now.'};
    if(/project/i.test(m)&&/not found|deleted/i.test(m))return{t:'Project "'+cfg.projectId+'" was not found. Check projectId in firebase-config.js.',bad:true};
    if(r.status===403&&/permission denied on the service/i.test(m))return{t:'Google blocks this key or project from using Firestore ("'+m+'"). This is not the rules. In Google Cloud > APIs & Services, check that Cloud Firestore API is enabled and that the API key starting with '+String(cfg.apiKey).slice(0,8)+' is not restricted to other APIs.',bad:true};
    if(r.status===403&&/has not been used|disabled/i.test(m))return{t:'The Cloud Firestore API is disabled for this project. Create the database in Firestore Database to enable it.',bad:true};
    if(r.status===403&&/insufficient permissions/i.test(m))return{t:'The Firestore rules refuse this account (server: "'+m+'"). In Firestore Database > Rules, press Publish, then check it in the Rules playground.',bad:true};
    if(r.status===400&&/api key/i.test(m))return{t:'The apiKey in firebase-config.js is wrong.',bad:true};
    if(r.status===401)return{t:'Your sign-in token was rejected (401: '+m+'). Sign out and in again, and check apiKey and projectId come from the same Firebase project.',bad:true};
    return{t:'Firestore answered '+r.status+' '+st+': '+m,bad:true};
  }
  $('#atest').onclick=async()=>{
    const u=auth.currentUser;if(!u)return;
    clearTimeout(wd);status('Testing the connection...');
    const res=await restCheck(u);
    let sdk='works';
    try{await Promise.race([getDocFromServer(doc(db,'users',u.uid)),new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout'}),window.SYNC_TIMEOUT||8000))])}
    catch(e){sdk=e.code||e.message}
    status(res.t+'  [App connection: '+sdk+']  [Your user id: '+u.uid+']',!!res.bad||sdk!=='works');
  };
  window.__sync='ok';
  /* offline start: library saved from the cloud on a previous visit */
  if(!raw.length){
    try{const lr=localStorage.getItem('gr-raw');if(lr){raw=JSON.parse(lr).map(revive);refresh()}}catch(e){}
  }
}
