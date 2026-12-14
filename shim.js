/* Backend adapter for the GitHub Pages copy.
   Provides the same claude.use('db') / claude.use('user') interface the page uses on claude.ai,
   backed by a Google Apps Script web app (config.js → API) or, if API is empty, by this browser only. */
(()=>{
const C=window.CEP_CONFIG||{},API=(C.API||'').trim(),LOCAL=!API;
const SK='cep-session-v1',DK='cep-local-db-v1';
const rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
let sess=rd(SK,null),cache={cols:{},people:[]},loaded=false;const subs=[];
function uidOf(email){let h1=0x811c9dc5,h2=0x1b873593;const s=email.trim().toLowerCase();for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,16777619);h2=Math.imul(h2^c,2246822507)}return 'u_'+(h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')}
function snap(c){return {metadata:{fromCache:false},docs:(cache.cols[c]||[]).map(x=>({id:x.id,exists:true,data:()=>JSON.parse(JSON.stringify(x.data))}))}}
async function fetchAll(){
  try{
    if(LOCAL){const d=rd(DK,{docs:{},people:{}}),cols={};for(const k in d.docs){const [c,id]=k.split('/');(cols[c]=cols[c]||[]).push({id,data:d.docs[k]})}
      cache={cols,people:Object.entries(d.people).map(([id,p])=>({id,name:p.name,role:p.role}))}}
    else{const r=await fetch(API+'?op=all&t='+Date.now());const j=await r.json();if(!j.ok)throw new Error(j.error||'Load failed');cache=j}
    loaded=true;status('');subs.forEach(([c,cb])=>{try{cb(snap(c))}catch(e){}})
  }catch(e){status('Could not reach the data service. Retrying…')}
}
async function post(b){
  if(LOCAL){const d=rd(DK,{docs:{},people:{}});
    if(b.op==='signin'){const p=d.people[b.uid];if(p&&p.pin!==b.pin)throw new Error('Wrong PIN for this email.');
      if(b.role==='coordinator'&&b.code!==(C.LOCAL_COORD_CODE||'dean'))throw new Error('Wrong coordinator access code.');
      if(b.role==='mentor'&&b.code!==(C.LOCAL_MENTOR_CODE||'mentor'))throw new Error('Wrong mentor access code.');
      d.people[b.uid]={name:b.name,role:b.role,pin:b.pin};wr(DK,d);return {ok:true,role:b.role}}
    const me=d.people[b.uid];if(!me||me.pin!==b.pin)throw new Error('Sign in again.');
    const [c,id]=String(b.path).split('/');if(c==='alloc'?me.role!=='coordinator':(id!==b.uid&&me.role!=='coordinator'))throw new Error('Not allowed.');
    if(b.op==='set')d.docs[b.path]=b.data;else delete d.docs[b.path];if(!wr(DK,d))throw new Error('Browser storage is full or blocked.');return {ok:true}}
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(b)});const j=await r.json();if(!j.ok)throw new Error(j.error||'Request failed');return j}
const cred=()=>({uid:sess&&sess.uid,pin:sess&&sess.pin});
const db={collection:c=>({onSnapshot:(cb)=>{subs.push([c,cb]);if(loaded)setTimeout(()=>cb(snap(c)),0);return ()=>{}}}),
  doc:p=>({set:async v=>{await post(Object.assign({op:'set',path:p,data:v},cred()));await fetchAll()},
           delete:async()=>{await post(Object.assign({op:'delete',path:p},cred()));await fetchAll()}})};
const person=i=>cache.people.find(x=>x.id===i);
const user={id:async()=>sess.uid,isOwner:async()=>sess.role==='coordinator',canEdit:async()=>sess.role==='coordinator',can:async()=>true,
  me:async()=>({id:sess.uid,name:sess.name}),
  profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:(person(i)||{}).name||''}])),
  search:async q=>{q=(q||'').toLowerCase();return cache.people.filter(p=>p.role!=='student'&&String(p.name).toLowerCase().includes(q)).slice(0,10).map(p=>({id:p.id,name:p.name}))}};
let resolveReady;const ready=new Promise(r=>resolveReady=r);
window.claude={use:async n=>{await ready;if(!sess)return null;return n==='db'?db:n==='user'?user:null}};

/* ---- UI: status chip in the tab bar and sign-in dialog ---- */
const css=document.createElement('style');
css.textContent=`#cepAuth{margin-left:auto;display:flex;align-items:center;gap:8px;flex:none;font-size:14px;padding-left:10px}
#cepAuth button{border:2px solid var(--ink);background:var(--bg);color:var(--ink);border-radius:999px;padding:6px 14px;min-height:40px;font-weight:700}
#cepBan{background:#ffb400;color:#111;font-size:14px;padding:6px 18px;text-align:center}
#cepDlg{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:50;display:none;overflow-y:auto;padding:30px 12px}#cepDlg.on{display:block}
#cepDlg form{max-width:440px;margin:0 auto;background:var(--bg);border:3px solid var(--ink);border-radius:16px;padding:22px}
#cepDlg label{display:block;font-weight:600;font-size:15px;margin:12px 0 4px}
#cepDlg input,#cepDlg select{width:100%;border:2px solid var(--line);background:var(--card);border-radius:10px;padding:10px 12px;font-size:16px;min-height:44px}
#cepDlg .r{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}#cepDlg .e{color:#e6261f;font-size:14px;margin-top:8px;min-height:1em}`;
document.head.appendChild(css);
const bar=document.querySelector('.tabs .w');const chip=document.createElement('div');chip.id='cepAuth';bar&&bar.appendChild(chip);
const ban=document.createElement('div');ban.id='cepBan';ban.hidden=true;document.body.prepend(ban);
function status(t){if(LOCAL){ban.hidden=false;ban.textContent='Demo mode: data is saved in this browser only. Set the API address in config.js to share data across users.';return}ban.hidden=!t;ban.textContent=t}
function drawChip(){chip.innerHTML='';const b=document.createElement('button');
  if(sess){const s=document.createElement('span');s.textContent=sess.name+' · '+sess.role;chip.appendChild(s);b.textContent='Sign out';b.onclick=()=>{localStorage.removeItem(SK);location.reload()}}
  else{b.textContent='Sign in';b.onclick=()=>dlg.classList.add('on')}chip.appendChild(b)}
const dlg=document.createElement('div');dlg.id='cepDlg';dlg.setAttribute('role','dialog');dlg.setAttribute('aria-modal','true');
dlg.innerHTML=`<form novalidate><h2 style="font-size:28px">Sign in</h2><p class="mut" style="font-size:15px">Use your institutional email. The first time, choose a PIN; use the same PIN on any device afterwards.</p>
<label for="aN">Full name</label><input id="aN" maxlength="60" autocomplete="name">
<label for="aE">Email</label><input id="aE" type="email" maxlength="100" autocomplete="email">
<label for="aR">I am a</label><select id="aR"><option value="student">Student</option><option value="mentor">Faculty mentor</option><option value="coordinator">Coordinator</option></select>
<div id="aCw" hidden><label for="aC">Access code from the coordinator</label><input id="aC" maxlength="40" autocomplete="off"></div>
<label for="aP">PIN (4–8 digits)</label><input id="aP" inputmode="numeric" maxlength="8" autocomplete="current-password" type="password">
<div class="e" id="aX" aria-live="polite"></div>
<div class="r"><button class="btn" type="submit" id="aGo">Sign in</button><button class="btn2" type="button" id="aBr">Browse only</button></div></form>`;
document.body.appendChild(dlg);
const $a=id=>document.getElementById(id);
$a('aR').onchange=()=>{$a('aCw').hidden=$a('aR').value==='student'};
$a('aBr').onclick=()=>{dlg.classList.remove('on');resolveReady()};
dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();
  const name=$a('aN').value.trim(),email=$a('aE').value.trim(),role=$a('aR').value,pin=$a('aP').value.trim(),code=$a('aC').value.trim();
  if(name.length<2)return $a('aX').textContent='Enter your name.';
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return $a('aX').textContent='Enter a valid email.';
  if(!/^\d{4,8}$/.test(pin))return $a('aX').textContent='PIN must be 4 to 8 digits.';
  $a('aGo').disabled=true;$a('aX').textContent='Checking…';
  try{const uid=uidOf(email);const j=await post({op:'signin',uid,name,role,pin,code});
    sess={uid,name,role:j.role||role,pin};wr(SK,sess);location.reload()}
  catch(err){$a('aX').textContent=err.message;$a('aGo').disabled=false}};
drawChip();status('');
fetchAll().then(()=>{if(sess)resolveReady();else{dlg.classList.add('on');}});
setInterval(()=>{if(document.visibilityState==='visible')fetchAll()},15000);
})();
