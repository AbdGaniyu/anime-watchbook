import {GOAL,YEAR,PICKS,BADGES,hash,ink,iso,day,nice,slug,same,total,plural,dayNo,pace as paceOn,byDate,watched,genres,months,rated,favourites,average,badges,challenge,monthName} from './data.js';

const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const mem=(k,v)=>{try{if(v===undefined)return localStorage.getItem('hundred.'+k);v===null?localStorage.removeItem('hundred.'+k):localStorage.setItem('hundred.'+k,v)}catch{return null}};
const memJ=(k,or)=>{try{return JSON.parse(mem(k))??or}catch{return or}};
let demo=false;
const now=()=>demo?new Date(YEAR,4,14,20):new Date();
const pace=n=>paceOn(n,now());
const live=()=>pace(0).phase==='on';

/* ---------- where the data lives ---------- */
const cfg=window.HUNDRED||{};
const fail=m=>Object.assign(new Error(m),{code:m});
const MSG={BAD_CODE:"That invite code isn't right. Check it with whoever invited you.",NAME_TAKEN:'Someone in the group already has that name. If it\'s you, choose "I already have a card".',BAD_NAME:'Use a name of 1 to 24 characters.',FULL:'This group is full.',LIST_FULL:'Your list is full at 500 titles. Remove some first.',BAD_DATE:'Pick a date in 2027, no later than today.',
  BAD_PIN:'Use exactly 6 digits.',WEAK_PIN:'That PIN is too easy to guess. Pick another.',NO_MATCH:"That name and PIN don't match.",NO_PIN:'That card has no PIN yet. Open it where you first joined and add one from your profile.',LOCKED:'Too many wrong tries. Wait 15 minutes, then try again.',BAD_REACTION:"That reaction couldn't be saved."};
const say=e=>MSG[e.code]||"Couldn't reach the shared card. Check your connection and try again.";

function supa(){
  let pics=memJ('pics',{}),rev='',wanted; // pictures are fetched once, then only when they change
  const tok=()=>mem('token');
  const call=async(fn,body)=>{
    let r,t;
    try{r=await fetch(cfg.url.replace(/\/+$/,'')+'/rest/v1/rpc/hundred_'+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:cfg.key},body:JSON.stringify(body),signal:AbortSignal.timeout?.(20000)});t=await r.text()}catch{throw fail('NET')}
    let j=null;try{j=JSON.parse(t)}catch{}
    if(!r.ok)throw fail(r.status>=500||r.status===429?'NET':j?.message||'HTTP');return j;
  };
  const enter=(r,name)=>{if(mem('name')?.toLowerCase()!==name.toLowerCase())mem('out',null);mem('board',null);mem('token',r.token);mem('name',name);rev=''};
  const fill=b=>{b.players.forEach(p=>p.pic=p.v&&pics[p.id]?.v===p.v?pics[p.id].src:'');return b};
  return{kind:'shared',needCode:true,keep:true,
    async start(cb){
      if(!tok())return false;
      const pull=async()=>{
        if(wanted)return wanted;
        return wanted=(async()=>{try{
          for(let i=0;i<4;i++){
            const n=writes,r=await call('sync',{p_token:tok(),p_rev:rev});online(true);if(r.same)return;
            if(n!==writes||sending)continue; // something was saved meanwhile, so this answer is already old
            rev=r.rev;mem('board',JSON.stringify(r.data));mem('name',r.data.players.find(p=>p.id===r.data.me)?.name||null);cb(fill(r.data));
            const need=r.data.players.filter(p=>p.v&&!p.pic).map(p=>p.id);
            if(need.length){for(const a of await call('avatars',{p_token:tok(),p_ids:need}))pics[a.id]={v:a.v,src:a.image};mem('pics',JSON.stringify(pics));cb(fill(r.data))}
            return;
          }
        }catch(e){if(e.code==='NET')online(false);throw e}finally{wanted=null}})();
      };
      this.pull=pull;
      const beat=()=>{if(document.hidden||store!==this)return;flush();pull().catch(e=>{if(e.code==='BAD_TOKEN'){mem('token',null);start(this)}})};
      const saved=memJ('board');
      if(saved){rev='';cb(fill(saved));setTimeout(beat)}
      else try{await pull()}catch(e){if(e.code==='BAD_TOKEN'){mem('token',null);return false}throw e}
      if(!this.t){this.t=setInterval(beat,45e3);document.addEventListener('visibilitychange',beat);addEventListener('online',beat);addEventListener('offline',()=>online(false))}
      return true;
    },
    async join(name,code,pin){enter(await call('join',{p_code:code,p_name:name}),name);if(pin)await this.setPin(pin).catch(()=>{})}, // without a PIN the card still works, and the app asks again
    async login(name,code,pin){const r=await call('login',{p_code:code,p_name:name,p_pin:pin});if(r.error)throw fail(r.error);enter(r,name)},
    async save(puts,dels,quiet){if(puts.length)await call('put',{p_token:tok(),p_entries:puts,p_quiet:quiet});for(const k of dels)await call('remove',{p_token:tok(),p_key:k})},
    react:(owner,key,e)=>call('react',{p_token:tok(),p_owner:owner,p_key:key,p_emoji:e}),
    setPic:src=>call('set_avatar',{p_token:tok(),p_image:src}),
    setPin:pin=>call('set_pin',{p_token:tok(),p_pin:pin}),
    link:()=>here()+'#me-'+tok()};
}
function local(){
  let b=memJ('local');const save=()=>mem('local',JSON.stringify(b));
  return{kind:'phone',async start(f){if(!b)return false;f(structuredClone(b));return true},
    async join(name){b={me:'me',players:[{id:'me',name}],entries:[],reactions:[]};save()},
    async setPic(pic){b.players[0].pic=pic;save()},
    async save(puts,dels){for(const e of puts){const old=b.entries.find(x=>x.key===e.key);b.entries=b.entries.filter(x=>x.key!==e.key).concat({...e,player:'me',started:e.want?null:old?.started||new Date().toISOString(),stamped:e.finished?old?.stamped||new Date().toISOString():null})}b.entries=b.entries.filter(x=>!dels.includes(x.key));save()},
    async react(){}};
}
function sample(){ // the example: made-up players, as if it were mid-May
  const lines=['Cried on the bus','That last episode','Watch this one first','Better than I expected','Slow start, worth it','The music alone'],ids=['me','a','b','c'];
  const mk=(player,n,off)=>Array.from({length:n},(_,i)=>{const p=PICKS[(i*7+off)%PICKS.length],d=iso(new Date(YEAR,0,3+Math.floor(i*131/n))),h=hash(player+p.key);
    return{...p,player,done:p.eps,finished:d,stamped:new Date(+day(d)+(9+h%12)*36e5).toISOString(),rating:h%5?6+h%5:null,review:h%4===1?lines[h%lines.length]:''}});
  const mine=mk('me',34,0),used=new Set(mine.map(e=>e.key)),left=PICKS.filter(p=>!used.has(p.key)),long=left.filter(p=>p.eps>5).slice(0,2);
  const entries=[...mine,...long.map((p,i)=>({...p,player:'me',done:p.eps-1-i*4,finished:null,started:new Date(YEAR,4,10+i,18).toISOString()})),...left.filter(p=>!long.includes(p)).slice(0,1).map(p=>({...p,player:'me',done:0,want:true})),...mk('a',39,3),...mk('b',28,5),...mk('c',12,9)];
  const reactions=entries.filter(e=>e.finished>='2027-04-15').flatMap(e=>ids.filter(i=>i!==e.player&&hash(i+e.key)%3===0).map(i=>({by:i,owner:e.player,key:e.key,e:Object.keys(EMO)[hash(e.key+i)%6],at:e.stamped})));
  const b={me:'me',has_pin:true,players:[{id:'me',name:'You'},{id:'a',name:'Player two'},{id:'b',name:'Player three'},{id:'c',name:'Player four'}],entries,reactions};
  return{kind:'demo',async start(f){f(b);return true},async setPic(){},async save(){},async react(){}};
}

/* ---------- AniList ---------- */
const cache=new Map(),FMT={TV:'Series',TV_SHORT:'Series',MOVIE:'Film',OVA:'OVA',ONA:'Series',SPECIAL:'Special'};
const MEDIA='id title{romaji english} episodes duration format seasonYear startDate{year} genres isAdult coverImage{large}';
async function ani(query,variables){
  let r;try{r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query,variables})})}catch{throw fail('NET')}
  if(r.status===429)throw fail('LIMIT');if(r.status===404)throw fail('NONE');if(!r.ok)throw fail('HTTP');return(await r.json()).data;
}
const media=m=>({key:'a'+m.id,title:m.title.english||m.title.romaji||'Untitled',alt:m.title.romaji||'',eps:m.episodes||null,mins:m.duration||null,fmt:FMT[m.format]||'',year:m.startDate?.year||m.seasonYear||null,genres:m.genres||[],cover:m.coverImage?.large||''});
async function anilist(s){
  const k=s.toLowerCase();if(cache.has(k))return cache.get(k);
  const d=await ani(`query($s:String){Page(perPage:8){media(search:$s,type:ANIME,isAdult:false,sort:SEARCH_MATCH){${MEDIA}}}}`,{s});
  const out=(d?.Page?.media||[]).filter(m=>m.format!=='MUSIC').map(media);cache.set(k,out);return out;
}
const canSearch=()=>store.kind==='shared'||store.kind==='phone';
const looked=new Set();
async function enrich(){ // fills in genres and years for titles added before the app kept them
  const ids=mine().filter(e=>/^a\d+$/.test(e.key)&&!e.genres?.length&&!looked.has(e.key)).slice(0,50).map(e=>+e.key.slice(1));
  if(!ids.length||!canSearch())return;ids.forEach(i=>looked.add('a'+i));
  try{const d=await ani(`query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){${MEDIA}}}}`,{ids});
    for(const m of(d?.Page?.media||[]).map(media)){const e=mine().find(x=>x.key===m.key);if(e&&m.genres.length)set(e.key,{...e,genres:m.genres,year:m.year,eps:e.eps||m.eps,mins:e.mins||m.mins},true)}}catch{}
}

/* ---------- state, with a queue that survives a lost connection ---------- */
let store,base={me:'',players:[],entries:[],reactions:[]},board=base,view='',writes=0,sending=false,fresh='',offset=0,out={},net=true,wait=0;
const mine=()=>board.entries.filter(e=>e.player===board.me);
const finished=p=>board.entries.filter(e=>e.player===p&&e.finished).sort(byDate);
const friends=()=>board.entries.filter(e=>e.player!==board.me);
const isAni=k=>/^a\d+$/.test(k);
const sameTitle=(a,b)=>a.key===b.key||same(a.title,b.title)&&!(isAni(a.key)&&isAni(b.key));
const have=t=>mine().find(e=>sameTitle(e,t));
const clean=e=>({key:e.key,title:e.title,cover:e.cover||'',fmt:e.fmt||'',eps:e.eps||null,done:e.done||0,mins:e.mins||null,finished:e.finished||null,rating:e.rating||null,review:e.review||'',want:!!e.want&&!e.finished,genres:e.genres||[],year:e.year||null});
const over=b=>{const k=Object.keys(out);return k.length?{...b,entries:b.entries.filter(e=>e.player!==b.me||!(e.key in out)).concat(k.filter(x=>out[x].v).map(x=>out[x].v))}:b};
function take(b){base={reactions:[],...b};board=over(base);if(!$('play').hidden)draw()}
function keep(){if(store.keep)mem('out',Object.keys(out).length?JSON.stringify(out):null);status()}
function online(v){if(net!==v){net=v;status()}}
function status(){const n=Object.keys(out).length;$('net').textContent=store?.kind!=='shared'||net?'':n?`Offline. ${plural(n,'change')} saved here, and will sync later.`:'Offline. Showing your last saved copy.'}
async function flush(){
  if(sending||!Object.keys(out).length||store.kind==='shared'&&!mem('token'))return;sending=true;const s=store;let size=50;
  try{while(store===s&&Object.keys(out).length){
    const first=Object.values(out)[0],batch=Object.entries(out).filter(([,o])=>o.quiet===first.quiet).slice(0,size);
    try{await s.save(batch.filter(([,o])=>o.v).map(([,o])=>clean(o.v)),batch.filter(([,o])=>!o.v).map(([k])=>k),first.quiet)}
    catch(e){
      if(e.code==='NET'){online(false);break}if(e.code==='BAD_TOKEN')break;
      if(batch.length>1){size=1;continue} // find the one that was refused, and keep the rest
      delete out[batch[0][0]];keep();writes++;board=over(base);draw();toast(say(e));continue;
    }
    writes++;online(true);
    base={...base,entries:base.entries.filter(e=>e.player!==base.me||!batch.some(([k])=>k===e.key)).concat(batch.filter(([,o])=>o.v).map(([,o])=>o.v))};
    for(const[k,o]of batch)if(out[k]===o)delete out[k];keep();
  }}finally{sending=false}
  if(net)s.pull?.().catch(()=>{});
}
function set(key,val,quiet=false){
  const old=mine().find(e=>e.key===key),at=now().toISOString();
  out[key]={v:val&&{...clean(val),player:board.me,started:old?.started||(val.want?null:at),stamped:val.finished?old?.stamped||at:null},quiet};
  writes++;board=over(base);keep();draw();clearTimeout(wait);wait=setTimeout(flush,demo?0:250); // a few quick taps become one save
}
let tt;
function toast(text,fn,label='Undo',stay){$('toastText').textContent=text;$('toast').hidden=false;$('undo').hidden=!fn;$('undo').textContent=label;$('undo').onclick=()=>{$('toast').hidden=true;fn()};clearTimeout(tt);if(!stay)tt=setTimeout(()=>$('toast').hidden=true,fn?8000:5000)}
const back=(key,was)=>()=>set(key,was||null);

function add(t,want){
  const h=have(t);
  if(h&&!h.want)return toast(h.finished?h.title+' is already on your card.':'You are already watching '+h.title+'.');
  if(h&&want)return toast(h.title+' is already on your want list.');
  const was=h&&{...h},e=h||{...t,done:0,finished:null,rating:null,review:''};
  set(e.key,{...e,want:!!want});$('q').value='';$('found').innerHTML='';toast(want?'Saved '+t.title+' for later':'Added '+t.title,back(e.key,was));
}
function step(e,n){const done=Math.max(0,e.done+n);if(e.eps&&done>=e.eps)return finish(e);set(e.key,{...e,done})}
function finish(e){if(!live())return;const was={...e};fresh=e.key;set(e.key,{...e,done:e.eps||e.done,finished:iso(now()),want:false});rate(e.key,was)}
function drop(e){set(e.key,null);toast('Removed '+e.title,back(e.key,e))}

/* ---------- drawing ---------- */
const safe=u=>/^https:\/\//.test(u||'');
const img=e=>safe(e.cover)?`<img src="${esc(e.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'';
const pic=(e,x='')=>`<span class="th" style="--c:${ink(e.title)}">${esc([...e.title][0])}${img(e)}${x}</span>`;
const len=e=>e.eps===1?(e.mins?`about ${e.mins} min`:'1 episode'):e.eps?`${e.eps} episodes`:'Episodes not known yet';
const size=p=>`${p.eps===1?'Film':p.eps+' episodes'}, about ${total(p.eps*(p.mins||24))}`;
const initials=n=>{const w=n.trim().split(/\s+/);return(w.length>1?[...w[0]][0]+[...w.at(-1)][0]:[...n].slice(0,2).join('')).toUpperCase()};
const okPic=u=>/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(u||'');
const who=id=>board.players.find(p=>p.id===id)||{id,name:'Someone'};
const face=(p,big='')=>`<span class="av${big&&' big'}" style="--c:${ink(p.id+p.name)}" aria-hidden="true">${esc(initials(p.name))}${okPic(p.pic)?`<img src="${esc(p.pic)}" alt="">`:''}</span>`;
const score=e=>e.rating?`<span class="sc">${e.rating}/10</span>`:'';
const quote=e=>e.review?`<span class="q">“${esc(e.review)}”</span>`:'';
const seal=(b,c)=>`<span class="seal${b.got?'':' no'}" style="--c:${c||ink(b.id)}" aria-hidden="true">${esc(b.mark)}</span>`;
const TABS=['card','race','activity','finished','stats'];
const hashTab=()=>TABS.includes(location.hash.slice(1))?location.hash.slice(1):'';
let tab=hashTab()||'card',period='year',order='new';
const here=()=>location.href.split('#')[0].split('?')[0];
function go(t,w=''){tab=t;view=w;draw();scrollTo(0,0);if(!/^#(join|me)-/.test(location.hash))try{history.replaceState(null,'','#'+t)}catch{}}
addEventListener('hashchange',()=>{if(hashTab()&&!$('play').hidden){tab=hashTab();view='';draw()}});
function since(p){const d=now();return p==='month'?iso(new Date(d.getFullYear(),d.getMonth(),1)):p==='week'?iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()-6)):''}
function ranked(p='year'){
  const from=since(p),rows=board.players.map(x=>{const all=board.entries.filter(e=>e.player===x.id&&!e.want),f=all.filter(e=>e.finished);
    return{...x,year:f.length,n:f.filter(e=>e.finished>=from).length,w:all.length-f.length,eps:all.reduce((a,e)=>a+e.done,0),mins:watched(all)}}).sort((a,b)=>b.n-a.n||b.year-a.year);
  rows.forEach(r=>r.rank=1+rows.filter(o=>o.n>r.n).length);return rows;
}
const likes=id=>board.reactions.filter(r=>r.owner===id).length;
const badgesOf=id=>badges(finished(id),{today:dayNo(now()),likes:likes(id)});
const diffTag=(d,on)=>!on?'<span class="soft">Not yet</span>':d===0?'<span>On it</span>':`<span class="${d>0?'up':'dn'}">${d>0?'+':'−'}${Math.abs(d)}<i class="tri"></i></span>`;

function draw(){
  const id=view||board.me,me=id===board.me,f=finished(id),P=pace(f.length),name=who(id).name,on=P.phase==='on',all100=f.length>=GOAL;
  for(const t of TABS)$('v-'+t).hidden=t!==tab;
  document.querySelectorAll('[data-t]').forEach(b=>b.dataset.t===(me?tab:'race')?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  document.querySelector('nav .inv').hidden=store.kind!=='shared';
  const R=ranked(),mineR=R.find(r=>r.id===board.me),mp=pace(mineR?.year||0);
  $('pills').innerHTML=mineR?`<span class="pill"><b>${mineR.year}</b> finished</span>${mp.phase==='on'?`<span class="pill ${mp.diff<0?'dn':'up'}"><b>${mp.diff?Math.abs(mp.diff):'On'}</b> ${mp.diff<0?'behind':mp.diff>0?'ahead':'pace'}</span>`:''}${R.length>1&&mineR.year?`<span class="pill"><b>#${mineR.rank}</b> of ${R.length}</span>`:''}`:'';
  $('meBtn').hidden=!mineR;if(mineR)$('meBtn').innerHTML=face(mineR)+(okPic(mineR.pic)?'':'<u><svg class="i"><use href="#i-plus"/></svg></u>');
  if(tab==='activity')seen();const u=unseen();$('unseen').hidden=!u;$('unseen').textContent=u>9?'9+':u;
  if(tab==='card'){
    $('viewFace').innerHTML=me?'':face(who(id));$('viewing').hidden=me;$('viewName').textContent=name;$('shareBtn').hidden=!me;$('side').hidden=!me;$('theirs').hidden=me;
    $('count').innerHTML=f.length+'<small>of 100</small>';
    const d=Math.abs(P.diff),wk=on?(GOAL-f.length)/(P.left/7):0;
    $('pace').innerHTML=P.phase==='before'?`<b>${P.days===1?'Starts tomorrow':'Starts in '+P.days+' days'}</b>${me?'Line up your first anime':'Warming up'}`
      :all100?`<b class="up">All 100 done</b>${on?P.left+' days to spare':'Challenge complete'}`
      :P.phase==='after'?`<b>2027 is over</b>${GOAL-f.length} short`
      :`<b class="${P.diff<0?'dn':'up'}">${P.diff===0?'On pace':d+(P.diff>0?' ahead':' behind')}</b>${plural(P.left,'day')} left${P.left>=7?'<br>'+wk.toFixed(1).replace('.0','')+' a week to finish':''}`;
    $('stamps').innerHTML=Array.from({length:GOAL},(_,i)=>{const e=f[i],t=on&&i+1===P.due?' today':'';
      return e?`<div class="s on${t}${e.key===fresh?' new':''}" title="${esc(e.title)}"><i style="--c:${ink(e.title)};--r:${safe(e.cover)?0:hash(e.title)%24-12}deg">${i+1}</i>${img(e)}</div>`:`<div class="s${t}">${i+1}</div>`}).join('');
    fresh='';
    $('todayKey').hidden=!on||!P.due||all100;$('todayKey').textContent=me?'Where you should be today':'Today\'s target';
    if(me){drawMine(P,on);setup()}else drawTheirs(id,f);
  }
  if(tab==='race')drawRace(on);
  if(tab==='activity')drawFeed();
  if(tab==='finished')drawWall(finished(board.me),P);
  if(tab==='stats')drawStats(finished(board.me));
}
function drawMine(P,can){
  const w=mine().filter(e=>!e.finished&&!e.want).sort((a,b)=>((a.eps||99)-a.done)*(a.mins||24)-((b.eps||99)-b.done)*(b.mins||24)),want=mine().filter(e=>e.want);
  $('watching').innerHTML=w.map(e=>`<div class="it" data-k="${esc(e.key)}">${pic(e)}<div><b>${esc(e.title)}</b><span class="soft">${e.eps===1?esc(len(e)):`${e.done} of ${e.eps||'?'} episodes`}</span>${e.eps>1?`<div class="bar"><i style="width:${Math.min(100,100*e.done/e.eps)}%"></i></div>`:''}</div>${e.eps===1?`<button type="button" data-a="fin" ${can?'':'disabled'}>Finished</button>`:`<button type="button" data-a="up" ${can?'':'disabled'} aria-label="One more episode of ${esc(e.title)}">+1</button>`}<div class="more">${e.eps!==1&&can?`${e.done?'<button type="button" class="text" data-a="down">Take one off</button>':''}<button type="button" class="text" data-a="fin">Finished it</button>`:''}<button type="button" class="text" data-a="drop">Remove</button></div></div>`).join('')
    ||'<p class="soft">Nothing yet. Search a title above, or start with a quick finish below.</p>';
  if(w.length&&P.phase==='before')$('watching').insertAdjacentHTML('beforeend','<p class="soft">You can log episodes from 1 January.</p>');
  $('wantSec').hidden=!want.length;
  $('want').innerHTML=want.map(e=>`<div class="it" data-k="${esc(e.key)}">${pic(e)}<div><b>${esc(e.title)}</b><span class="soft">${esc(e.eps?size(e):e.fmt||'Saved for later')}</span></div><button type="button" class="line" data-a="begin" aria-label="Start ${esc(e.title)}">Start</button><div class="more"><button type="button" class="text" data-a="drop">Remove</button></div></div>`).join('');
  const recs=loved();$('recSec').hidden=!recs.length;
  $('recs').innerHTML=recs.map((r,i)=>`<div class="it" data-rec="${i}">${pic(r)}<div><b>${esc(r.title)}</b><span class="soft">${esc(who(r.player).name)} gave it ${r.rating}/10${r.more?` and ${plural(r.more,'other')} agreed`:''}</span>${quote(r)}</div><button type="button" class="line" data-a="rec" aria-label="Save ${esc(r.title)} for later">Save</button></div>`).join('');
  const pool=PICKS.filter(p=>!have(p)).sort((a,b)=>hash(a.title)-hash(b.title)),n=Math.min(4,pool.length);
  const show=Array.from({length:n},(_,i)=>pool[(offset+i)%pool.length]).sort((a,b)=>a.eps*a.mins-b.eps*b.mins);
  $('pickSec').hidden=!n||P.phase==='after';
  $('pickWhy').textContent=P.phase==='on'&&P.diff<0?`You're ${-P.diff} behind. These are short.`:'Films and short series for busy weeks.';
  $('picks').innerHTML=show.map(p=>`<div class="it" data-p="${esc(p.key)}">${pic(p)}<div><b>${esc(p.title)}</b><span class="soft">${size(p)}</span></div><button type="button" class="line" data-a="pick" aria-label="Add ${esc(p.title)}">Add</button></div>`).join('');
}
function loved(){ // what friends rated 8 or higher that isn't on my list
  const found=[];
  for(const e of friends().filter(e=>e.finished&&e.rating>=8).sort((a,b)=>b.rating-a.rating||byDate(b,a))){const h=found.find(x=>sameTitle(x,e));if(h)h.more++;else if(!have(e))found.push({...e,more:0})}
  return found.sort((a,b)=>b.rating-a.rating||b.more-a.more).slice(0,3);
}
function drawTheirs(id,f){
  const got=badgesOf(id).filter(b=>b.got),w=board.entries.filter(e=>e.player===id&&!e.finished&&!e.want);
  $('theirBadges').hidden=!got.length;$('theirEarned').innerHTML=got.map(b=>`<span title="${esc(b.name)}: ${esc(b.how)}">${seal(b)}</span>`).join('');
  $('theirWatch').innerHTML=w.map(e=>`<div class="it">${pic(e)}<div><b>${esc(e.title)}</b><span class="soft">${e.eps===1?'Film':`${e.done} of ${e.eps||'?'} episodes`}</span></div></div>`).join('')||'<p class="soft">Nothing right now.</p>';
  $('theirList').innerHTML=f.slice().reverse().map(e=>`<div class="it">${pic(e)}<div><b>${esc(e.title)}</b><span class="soft">${nice(e.finished)}</span>${quote(e)}</div>${score(e)}</div>`).join('')||'<p class="soft">No stamps yet.</p>';
}
function drawRace(on){
  const rows=ranked(period);
  document.querySelectorAll('[data-p2]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p2===period));
  $('race').innerHTML=rows.map(r=>`<button type="button" class="g p${r.id===board.me?' me':r.rank<=3&&r.n?' top':''}" data-v="${esc(r.id)}"><span class="rk">#${r.rank}</span><span class="nm">${face(r)}<span>${esc(r.name)}</span>${r.id===board.me&&r.name!=='You'?'<em>You</em>':''}</span><span class="wide">${r.w}</span><span class="wide">${Math.round(r.mins/60)}</span><strong>${r.n}</strong>${diffTag(pace(r.year).diff,on)}</button>`).join('');
  $('inviteRow').innerHTML=store.kind==='shared'?'<button type="button" data-a="invite">Copy invite link</button>':store.kind==='demo'?'':'<p class="soft">Friends show up here once the shared version is set up.</p>';
  const top=rows.slice().sort((a,b)=>b.mins-a.mins)[0];$('epCard').hidden=!top?.mins;
  if(top?.mins)$('topEps').innerHTML=`<div class="lead" style="--k:var(--cy)">${face(top,'big')}<div class="grow"><b>${esc(top.name)}</b><span class="soft">${plural(top.eps,'episode')}</span></div><div class="num">${total(top.mins)}</div></div>`;
  const m=now().getMonth();$('chalSec').hidden=!on;if(!on)return;
  const all=board.players.map(p=>({p,c:challenge(m,finished(p.id),board.entries.filter(e=>e.player!==p.id&&e.finished))})),c=all.find(x=>x.p.id===board.me)?.c||all[0].c,won=all.filter(x=>x.c.done);
  const end=new Date(YEAR,m+1,0).getDate()-now().getDate();
  $('chalSec').innerHTML=`<h3>${monthName(m)} challenge</h3><div class="cq"><span class="seal${c.done?'':' no'}" style="--c:${ink('m'+m)}" aria-hidden="true">${c.done?'Done':c.n+'/'+c.need}</span><div><b style="font-weight:600;font-size:17px">${esc(c.name)}</b><p>${esc(c.how)} this month.</p><p class="soft" style="font-size:14px">${c.done?'You did it.':end?plural(end,'day')+' left.':'Last day.'}${c.tagged&&!c.done?' Titles added by hand don\'t count for this one.':''}</p></div></div>${won.length?`<div class="faces">${won.map(x=>face(x.p)).join('')}<span class="soft">${won.length===1?esc(won[0].p.name)+' has done it':won.length+' have done it'}</span></div>`:''}`;
}

/* ---------- activity ---------- */
const EMO={fire:'🔥',love:'❤️',laugh:'😂',cry:'😭',clap:'👏',mind:'🤯'};
const at=s=>+new Date(s||0),OPEN=Date.UTC(2026,11,25);
function events(){
  const ev=[];
  for(const e of board.entries){if(e.want)continue;const t=at(e.finished?e.stamped:e.started);if(t>OPEN)ev.push({t,e,p:e.player,kind:e.finished?'done':'start'})}
  for(const p of board.players)if(at(p.joined)>OPEN)ev.push({t:at(p.joined),p:p.id,kind:'join'});
  return ev.sort((a,b)=>b.t-a.t);
}
const ago=t=>{const s=(now()-t)/1e3,d=new Date(t);return s<60?'Just now':s<3600?Math.floor(s/60)+' min ago':s<86400&&iso(d)===iso(now())?Math.floor(s/3600)+' h ago':iso(d)===iso(new Date(now()-864e5))?'Yesterday':d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})};
function unseen(){if(demo)return 0;const s=+mem('seen')||0;return events().filter(x=>x.p!==board.me&&x.t>s).length+board.reactions.filter(r=>r.owner===board.me&&at(r.at)>s).length}
function seen(){if(demo)return;const t=Math.max(0,...events().map(x=>x.t),...board.reactions.map(r=>at(r.at)));if(t>(+mem('seen')||0))mem('seen',String(t))}
let pal='';
function drawFeed(){
  const list=events().slice(0,60),wk=weekly();
  $('recapCol').hidden=!live();$('recapText').textContent=wk.n?`${plural(wk.n,'anime','anime')} finished by the group, ${total(wk.mins)} of watching.`:'Nothing finished yet this week. The first stamp starts the recap.';$('recapBtn').hidden=!wk.n;
  $('feed').innerHTML=list.map(x=>{
    const p=who(x.p),me=x.p===board.me,n=me?'You':esc(p.name),e=x.e;
    if(x.kind==='join')return`<div class="ev">${face(p)}<div><p><b>${n}</b> joined the race</p><time>${ago(x.t)}</time></div></div>`;
    const id=x.p+'|'+e.key,rs=board.reactions.filter(r=>r.owner===x.p&&r.key===e.key),my=rs.find(r=>r.by===board.me)?.e,open=pal===id;
    const chips=Object.keys(EMO).map(k=>[k,rs.filter(r=>r.e===k)]).filter(([,l])=>l.length).map(([k,l])=>`<button type="button" ${me?`data-who="${esc(l.map(r=>who(r.by).name).join(', '))}"`:`data-e="${k}" aria-pressed="${my===k}"`} aria-label="${k}, ${esc(l.map(r=>r.by===board.me?'you':who(r.by).name).join(', '))}">${EMO[k]} ${l.length}</button>`).join('');
    const more=me?'':open?Object.entries(EMO).filter(([k])=>!rs.some(r=>r.e===k)).map(([k,v])=>`<button type="button" class="pal" data-e="${k}" aria-label="React with ${k}">${v}</button>`).join(''):`<button type="button" class="ask" data-open="1">${rs.length?'+':'React'}</button>`;
    return`<div class="ev" data-id="${esc(id)}">${face(p)}<div><p><b>${n}</b> ${x.kind==='done'?'finished':'started'} <b>${esc(e.title)}</b> ${x.kind==='done'?score(e):''}</p><time>${ago(x.t)}</time>${x.kind==='done'?quote(e):''}</div>${pic(e)}${chips||more?`<div class="rx">${chips}${more}</div>`:''}</div>`}).join('')||'<p class="soft" style="margin-top:14px">When someone starts or finishes an anime, it shows up here.</p>';
}
$('feed').addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;const id=b.closest('[data-id]').dataset.id;
  if(b.dataset.who)return toast(b.dataset.who);
  if(b.dataset.open){pal=id;return drawFeed()}
  const i=id.indexOf('|'),owner=id.slice(0,i),key=id.slice(i+1),was=base.reactions,old=was.find(r=>r.by===board.me&&r.owner===owner&&r.key===key),e=old?.e===b.dataset.e?'':b.dataset.e,s=store;
  const rest=was.filter(r=>r!==old);base={...base,reactions:e?[...rest,{by:board.me,owner,key,e,at:now().toISOString()}]:rest};board=over(base);pal='';writes++;draw();
  s.react(owner,key,e).then(()=>{writes++;s.pull?.().catch(()=>{})},x=>{writes++;if(store===s){base={...base,reactions:was};board=over(base);draw();toast(say(x))}});
});
function weekly(){const from=since('week'),f=board.entries.filter(e=>e.finished&&e.finished>=from);return{from,f,n:f.length,mins:watched(f)}}

/* ---------- finished and stats ---------- */
function drawWall(f,P){
  document.querySelectorAll('[data-o]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.o===order));$('order').hidden=!rated(f).length;
  const avg=average(f);$('doneSum').textContent=f.length?`${plural(f.length,'anime','anime')}, ${plural(f.reduce((a,e)=>a+e.done,0),'episode')}, ${total(watched(f))} of watching${avg?`, rated ${avg} on average`:''}.`:P.phase==='before'?'Your first stamp lands here after 1 January.':'No stamps yet. Finish something on your card and it lands here.';
  const l=f.map((e,i)=>({...e,no:i+1})).reverse();if(order==='top')l.sort((a,b)=>(b.rating||0)-(a.rating||0));
  $('wall').innerHTML=l.map(e=>`<div class="ps" data-k="${esc(e.key)}">${pic(e,`<span class="no">${e.no}</span>${score(e)}`)}<b>${esc(e.title)}</b><span class="soft">${esc([e.fmt,nice(e.finished)].filter(Boolean).join(', '))}</span>${quote(e)}<button class="text" type="button" data-a="edit" aria-label="Edit ${esc(e.title)}">${e.rating?'Edit':'Rate it'}</button></div>`).join('');
}
function drawStats(f){
  const all=mine().filter(e=>!e.want),avg=average(f),m=months(f),top=Math.max(1,...m),g=genres(f).slice(0,6),bs=badgesOf(board.me);
  $('figs').innerHTML=[[total(watched(all)),'watched'],[all.reduce((a,e)=>a+e.done,0).toLocaleString('en-GB'),'episodes'],[f.filter(e=>e.fmt==='Film').length,'films finished'],[avg||'–',avg?'average rating':'no ratings yet']].map(([n,t])=>`<div class="fig"><b>${n}</b><span>${t}</span></div>`).join('');
  $('mo').innerHTML=m.map((n,i)=>`<div class="${n?'':'z'}"><b>${n||''}</b><i style="height:${Math.round(96*n/top)}px"></i>${monthName(i)[0]}</div>`).join('');$('mo').setAttribute('aria-label',m.map((n,i)=>monthName(i)+' '+n).join(', '));
  $('geSec').hidden=!g.length;$('ge').innerHTML=g.map(([n,c])=>`<div class="ge"><span>${esc(n)}</span><i style="width:${100*c/g[0][1]}%"></i><b>${c}</b></div>`).join('');
  $('bdN').textContent=`${bs.filter(b=>b.got).length} of ${bs.length}`;
  $('bd').innerHTML=bs.slice().sort((a,b)=>b.got-a.got).map(b=>`<div>${seal(b)}<b>${esc(b.name)}</b><span>${esc(b.how)}</span>${!b.got&&b.need>1?`<div class="bar mini"><i style="width:${100*b.n/b.need}%"></i></div><span>${b.n} of ${b.need}</span>`:''}</div>`).join('');
  const end=iso(now())>='2027-12-15';$('wrapTitle').textContent=end?'Your 2027, wrapped':'Your 2027 so far';
  const ready=f.length>=3;$('wrapText').textContent=ready?'Your hours, genres, favourites and how you compare with your friends.':`Unlocks at 3 finished. ${plural(3-f.length,'more','more')} to go.`;$('wrapOpen').hidden=!ready;
}
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.id!=='shareImg')e.target.remove()},true);

/* ---------- search ---------- */
let st,sn=0,results=[];
const item=(t,i)=>{const h=have(t),on=h&&!h.want;return`<div class="it">${pic(t)}<div><b>${esc(t.title)}</b><span class="soft">${esc([t.fmt,t.year,len(t)].filter(Boolean).join(', '))}</span></div><button type="button" data-r="${i}" ${on?'disabled':''}>${on?'Added':'Add'}</button>${h?'':`<div class="more"><button type="button" class="text" data-l="${i}">Save for later</button></div>`}</div>`};
const manual=q=>`<form class="manual" id="man"><p class="soft">Not listed? Add it yourself.</p><input id="mt" value="${esc(q)}" maxlength="200" aria-label="Title" required><input id="mn" type="number" inputmode="numeric" min="1" max="5000" placeholder="Episodes" aria-label="Number of episodes" style="padding-inline:8px"><button class="line">Add this title</button></form>`;
async function search(){
  const q=$('q').value.trim(),n=++sn;if(q.length<2){$('found').innerHTML='';return}
  let msg='';results=PICKS.filter(p=>slug(p.title).includes(slug(q)));
  if(canSearch())try{
    if(!results.length)$('found').innerHTML='<p class="soft" style="padding:12px 0">Searching</p>';
    results=await anilist(q);
  }catch(e){msg=e.code==='LIMIT'?'Too many searches at once. Try again in a minute, or add it yourself.':"Couldn't reach AniList. You can still add it yourself."}
  if(n!==sn)return;
  $('found').innerHTML=(msg?`<p class="err" style="padding-top:12px">${msg}</p>`:'')+results.map(item).join('')+manual(q);
}
$('q').addEventListener('input',()=>{clearTimeout(st);st=setTimeout(search,450)});
$('found').addEventListener('click',e=>{const b=e.target.closest('[data-r],[data-l]');if(b)add(results[b.dataset.r??b.dataset.l],b.dataset.l!==undefined)});
$('found').addEventListener('submit',e=>{e.preventDefault();const t=$('mt').value.trim(),n=parseInt($('mn').value,10);if(t)add({key:slug(t),title:t,eps:n>0?n:null,mins:null,fmt:'',cover:''})});
async function addPick(p){ // use AniList's cover when the title is an exact match
  if(canSearch())try{const m=(await anilist(p.title)).find(x=>(same(x.title,p.title)||same(x.alt,p.title))&&x.eps===p.eps);if(m)p=m}catch{}
  add(p);
}

/* ---------- buttons ---------- */
$('play').addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.t)return go(d.t);
  if(d.v!==undefined)return go('card',d.v===board.me?'':d.v);
  if(d.p2){period=d.p2;return draw()}
  if(d.o){order=d.o;return draw()}
  const a=d.a,e=mine().find(x=>x.key===b.closest('[data-k]')?.dataset.k);
  if(a==='pick'){b.disabled=true;addPick(PICKS.find(p=>p.key===b.closest('[data-p]').dataset.p))}
  else if(a==='rec'){const r=loved()[b.closest('[data-rec]').dataset.rec];if(r)add({key:r.key,title:r.title,cover:r.cover,fmt:r.fmt,eps:r.eps,mins:r.mins,genres:r.genres,year:r.year},true)}
  else if(a==='invite')copy(here()+'#join-'+board.code,'Invite link copied');
  else if(!e)return;
  else if(a==='up')step(e,1);else if(a==='down')step(e,-1);else if(a==='fin')finish(e);else if(a==='drop')drop(e);else if(a==='begin')add(e);else if(a==='edit')rate(e.key);
});
async function copy(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch{toast(t)}}
$('back').onclick=()=>go('race');
$('shuffle').onclick=()=>{offset+=4;draw()};
document.addEventListener('click',e=>{if(e.target.closest('[data-close]'))e.target.closest('dialog').close()});

/* ---------- rate and edit a stamp ---------- */
let rt=null;
function rate(key,was){
  const e=mine().find(x=>x.key===key);if(!e)return;rt={key,was,r:e.rating||null};
  $('rtTitle').textContent=was?`Stamp ${finished(board.me).findIndex(x=>x.key===key)+1}. How was it?`:'Edit this stamp';$('rtClose').textContent=was?'Skip':'Close';
  $('rtItem').innerHTML=`<div class="it">${pic(e)}<div><b>${esc(e.title)}</b><span class="soft">${esc([e.fmt,len(e)].filter(Boolean).join(', '))}</span></div></div>`;
  $('rtText').value=e.review||'';$('rtDate').value=e.finished;$('rtDate').min='2027-01-01';$('rtDate').max=iso(now())<'2027-12-31'?iso(now()):'2027-12-31';$('rtErr').textContent='';ten();$('rate').showModal();
}
function ten(){$('ten').innerHTML='<legend>Your rating out of 10</legend>'+Array.from({length:10},(_,i)=>`<button type="button" data-n="${i+1}" aria-pressed="${rt.r===i+1}">${i+1}</button>`).join('')}
$('ten').onclick=e=>{const n=+e.target.closest('button')?.dataset.n;if(n){rt.r=rt.r===n?null:n;ten();$('ten').querySelector(`[data-n="${n}"]`).focus()}};
$('rtSave').onclick=()=>{
  const e=mine().find(x=>x.key===rt.key),d=$('rtDate').value;if(!e)return $('rate').close();
  if(!d||d<$('rtDate').min||d>$('rtDate').max)return $('rtErr').textContent=MSG.BAD_DATE;
  set(e.key,{...e,rating:rt.r,review:$('rtText').value.trim(),finished:d});$('rate').close();toast('Saved');
};
$('rtUndo').onclick=()=>{const e=mine().find(x=>x.key===rt.key),was=rt.was;$('rate').close();if(e){set(e.key,was||{...e,finished:null,done:e.eps?e.eps-1:e.done});toast(e.title+' is back in Watching now',()=>set(e.key,e))}};
$('rtClose').onclick=()=>$('rate').close();

/* ---------- images to share ---------- */
let blob,shot='';
const big=s=>`400 ${s}px "Dela Gothic One",system-ui,sans-serif`,txt=(s,w=600)=>`${w} ${s}px Lexend,system-ui,sans-serif`;
async function paper(w,h){await Promise.all([document.fonts.load(big(40),'100'),document.fonts.load(txt(40),'a')]).catch(()=>{});const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#0c0a10';x.fillRect(0,0,w,h);x.fillStyle='#f7f3fb';return[c,x]}
const png=c=>new Promise(r=>c.toBlob(r,'image/png'));
function fit(x,t,w){if(x.measureText(t).width<=w)return t;let a=[...t];while(a.length&&x.measureText(a.join('')+'…').width>w)a.pop();return a.join('').trimEnd()+'…'}
async function portrait(x,p,cx,cy,r){
  x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();x.fillStyle=ink(p.id+p.name);x.fillRect(cx-r,cy-r,2*r,2*r);
  let done=false;if(okPic(p.pic)){const im=new Image();im.src=p.pic;try{await im.decode();x.drawImage(im,cx-r,cy-r,2*r,2*r);done=true}catch{}}
  if(!done){x.fillStyle='#fff';x.font=txt(r*.75);x.textAlign='center';x.textBaseline='middle';x.fillText(initials(p.name),cx,cy+r*.04)}
  x.restore();
}
function stamp(x,cx,cy,r,mark,c,tilt){x.save();x.translate(cx,cy);x.rotate(tilt*Math.PI/180);x.fillStyle=c;x.beginPath();x.arc(0,0,r,0,7);x.fill();x.lineWidth=r/16;x.strokeStyle='#fff';x.beginPath();x.arc(0,0,r*.875,0,7);x.stroke();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font=big(r*.7);x.fillText(mark,0,r*.05);x.restore()}
async function shareCard(){
  const[c,x]=await paper(1080,1920),f=finished(board.me),P=pace(f.length);
  x.font=big(54);x.fillText('100 anime in 2027',80,190);
  x.font=big(250);x.fillText(f.length,72,460);const w=x.measureText(String(f.length)).width;x.font=big(64);x.fillText('of 100',72+w+28,460);
  const line=P.phase==='before'?'Starts 1 January':f.length>=GOAL?'All 100 done':P.phase==='after'?'Final score':P.diff===0?'On pace':Math.abs(P.diff)+(P.diff>0?' ahead of pace':' behind pace');
  x.fillStyle=P.diff<0?'#ff6fa8':'#45dcf2';x.font=txt(52);x.fillText(line,80,550);
  if(okPic(who(board.me).pic)){await portrait(x,who(board.me),904,250,96);x.strokeStyle='#45dcf2';x.lineWidth=6;x.beginPath();x.arc(904,250,105,0,7);x.stroke()}
  const X=80,Y=620,S=92,H=100;x.fillStyle='#1d1923';x.beginPath();x.roundRect(X-24,Y-24,968,1048,48);x.fill();
  for(let i=0;i<GOAL;i++){const cx=X+S*(i%10)+S/2,cy=Y+H*Math.floor(i/10)+H/2,e=f[i];
    if(e)stamp(x,cx,cy,40,i+1,ink(e.title),hash(e.title)%24-12);else{x.textAlign='center';x.textBaseline='middle';x.fillStyle='#968ca4';x.font=txt(26);x.fillText(i+1,cx,cy)}}
  x.textAlign='left';x.textBaseline='alphabetic';
  const last=f.at(-1);if(last){x.fillStyle='#ada4ba';x.font=txt(38);x.fillText('Latest stamp',80,1724);x.fillStyle='#f7f3fb';x.font=txt(50);x.fillText(fit(x,last.title,920),80,1790)}
  return png(c);
}
async function recap(){
  const wk=weekly(),rows=ranked('week').filter(r=>r.n).slice(0,5),[c,x]=await paper(1080,1350),best=favourites(wk.f,1)[0];
  x.font=big(54);x.fillText('Our week in anime',80,140);x.fillStyle='#ada4ba';x.font=txt(36,400);x.fillText(nice(wk.from)+' to '+nice(iso(now())),80,196);
  x.fillStyle='#f7f3fb';x.font=big(190);x.fillText(wk.n,74,400);const w=x.measureText(String(wk.n)).width;x.font=txt(44);x.fillText('finished',74+w+30,340);x.fillStyle='#ada4ba';x.font=txt(40,400);x.fillText(total(wk.mins)+' of watching',74+w+30,396);
  let y=470;for(const r of rows){await portrait(x,r,126,y+46,46);x.fillStyle='#f7f3fb';x.font=txt(40);x.fillText(fit(x,r.name,620),200,y+34);x.fillStyle='#1d1923';x.beginPath();x.roundRect(200,y+56,700,24,8);x.fill();x.fillStyle=r.rank===1?'#45dcf2':'#1a74c4';x.beginPath();x.roundRect(200,y+56,Math.max(24,700*r.n/rows[0].n),24,[0,8,8,0]);x.fill();x.fillStyle='#f7f3fb';x.font=big(52);x.textAlign='right';x.fillText(r.n,1000,y+74);x.textAlign='left';y+=128}
  if(best){const top=Math.max(y+20,1130);x.fillStyle='#421630';x.beginPath();x.roundRect(56,top,968,150,36);x.fill();x.fillStyle='#ff6fa8';x.font=txt(32);x.fillText('Top rated this week',96,top+56);x.fillStyle='#f7f3fb';x.font=txt(42);x.fillText(fit(x,best.title,660),96,top+112);x.textAlign='right';x.font=big(50);x.fillText(best.rating+'/10',984,top+98);x.textAlign='left'}
  return png(c);
}
async function yearImage(){
  const f=finished(board.me),[c,x]=await paper(1080,1920),g=genres(f).slice(0,3),fav=favourites(f),p=who(board.me),bs=badgesOf(board.me).filter(b=>b.got).slice(-5);
  await portrait(x,p,136,176,56);x.font=big(50);x.fillText(iso(now())>='2027-12-15'?'My 2027 in anime':'My 2027 so far',220,194);
  x.font=big(300);x.fillText(f.length,70,520);const w=x.measureText(String(f.length)).width;x.fillStyle='#45dcf2';x.font=txt(50);x.fillText('finished',70+w+34,430);x.fillStyle='#ada4ba';x.font=txt(44,400);x.fillText(total(watched(f)),70+w+34,500);
  let y=650;const head=t=>{x.fillStyle='#ada4ba';x.font=txt(36,400);x.fillText(t,80,y);y+=64};
  if(g.length){head('Top genres');for(const[n,k]of g){x.fillStyle='#45dcf2';x.beginPath();x.roundRect(80,y-34,Math.max(40,560*k/g[0][1]),44,[0,10,10,0]);x.fill();x.fillStyle='#f7f3fb';x.font=txt(42);x.fillText(n,80+Math.max(40,560*k/g[0][1])+24,y+4);y+=72}y+=40}
  if(fav.length){head('Favourites');for(const e of fav){x.fillStyle='#1d1923';x.beginPath();x.roundRect(56,y-50,968,104,28);x.fill();x.fillStyle='#f7f3fb';x.font=txt(44);x.fillText(fit(x,e.title,700),96,y+16);x.textAlign='right';x.font=big(44);x.fillText(e.rating+'/10',984,y+18);x.textAlign='left';y+=124}y+=30}
  if(bs.length){head('Badges');bs.forEach((b,i)=>stamp(x,150+i*190,y+62,78,b.mark,ink(b.id),hash(b.id)%16-8))}
  x.fillStyle='#ada4ba';x.font=txt(34,400);x.fillText('100 anime in 2027',80,1850);return png(c);
}
async function openShare(title,make,name,alt,hint){
  blob=await make();shot=name+'.png';if($('shareImg').src)URL.revokeObjectURL($('shareImg').src);$('shareImg').src=URL.createObjectURL(blob);$('shareImg').alt=alt;
  $('shTitle').textContent=title;$('shHint').textContent=hint;$('shSave').textContent=canShare()?'Share':'Save image';$('share').showModal();
}
const file=()=>new File([blob],shot,{type:'image/png'});
const canShare=()=>{try{return !window.HUNDRED_SAVE&&!!navigator.canShare?.({files:[file()]})}catch{return false}};
$('shareBtn').onclick=()=>openShare('Share your card',shareCard,'100-anime-in-2027','Your progress card','Sized for WhatsApp Status.');
$('recapBtn').onclick=()=>openShare('Share the week',recap,'our-week-in-anime','This week in your group','Good for your group chat.');
$('shSave').onclick=async()=>{
  if(window.HUNDRED_SAVE)return $('shHint').textContent=await window.HUNDRED_SAVE(shot,blob);
  if(canShare())return navigator.share({files:[file()]}).catch(()=>{});
  const a=document.createElement('a');a.href=$('shareImg').src;a.download=shot;a.click();
};
$('shClose').onclick=()=>$('share').close();

/* ---------- the year as a story ---------- */
let slides=[],sl=0;
function story(){
  const f=finished(board.me),m=watched(f),days=m/1440,g=genres(f).slice(0,4),fav=favourites(f),mo=months(f),bm=mo.indexOf(Math.max(...mo)),R=ranked(),r=R.find(x=>x.id===board.me),films=f.filter(e=>e.fmt==='Film').length,end=iso(now())>='2027-12-15',got=badgesOf(board.me).filter(b=>b.got);
  const twin=board.players.filter(p=>p.id!==board.me).map(p=>({p,n:finished(p.id).filter(e=>f.some(x=>sameTitle(x,e))).length})).sort((a,b)=>b.n-a.n)[0];
  const s=(c,h)=>({c,h});
  slides=[
    s('#d92455',`<h2>${end?'You finished':'So far you have finished'}</h2><div class="huge">${f.length}</div><p>${plural(films,'film')} and ${f.length-films} series or specials${f.length>=GOAL?'. That is the whole card.':`. That is ${f.length}% of the card.`}</p>`),
    s('#1a74c4',`<h2>That took you</h2><div class="huge" style="font-size:clamp(64px,22vw,110px)">${total(m)}</div><p>${days>=1?`That is ${days.toFixed(1).replace('.0','')} full days with no sleep.`:'Less than a day so far.'} ${plural(f.reduce((a,e)=>a+e.done,0),'episode')} in all.</p>`),
    g.length?s('#8440cc',`<h2>You kept going back to ${esc(g[0][0])}</h2>${g.map(([n,c])=>`<div class="gr"><span>${esc(n)}, ${c}</span><i style="width:${100*c/g[0][1]}%"></i></div>`).join('')}`):0,
    fav.length?s('#bd4f12',`<h2>${fav.length>1?'Your favourites':'Your favourite'}</h2>${fav.map(e=>`<div class="fv">${pic(e)}<b>${esc(e.title)}</b><strong>${e.rating}</strong></div>`).join('')}`):0,
    s('#0b7f76',`<h2>${monthName(bm)} was your biggest month</h2><div class="huge">${mo[bm]}</div><p>Finished in ${monthName(bm)} alone.</p>`),
    R.length>1?s('#1a74c4',`<h2>${r.rank===1?'You lead the race':`You are #${r.rank} of ${R.length}`}</h2><p>${r.rank===1?`${esc(R.find(x=>x.id!==board.me).name)} is next, with ${R.find(x=>x.id!==board.me).n}.`:`${esc(R[0].name)} leads with ${R[0].n}.`}</p>${twin?.n?`<p>Your closest match is ${esc(twin.p.name)}. You have ${twin.n} of the same anime on your cards.</p>`:''}`):0,
    s('#d92455',`<h2>${got.length?plural(got.length,'badge')+' earned':'No badges yet'}</h2><div class="earned">${got.map(b=>seal(b,'#8d0f31')).join('')}</div><p>${end?'See you in the next one.':'The rest of the year is still open.'}</p><button type="button" id="wrShare" style="background:#fff;color:#8d0f31;align-self:flex-start">Make an image to share</button>`),
  ].filter(Boolean);
  sl=0;$('wrWho').textContent=who(board.me).name;$('dots').innerHTML=slides.map(()=>'<i></i>').join('');turn(0);$('wrap').showModal();
}
function turn(n){if(sl+n>=slides.length)return $('wrap').close();sl=Math.max(0,sl+n);$('story').style.setProperty('--c',slides[sl].c);$('slide').innerHTML=slides[sl].h;[...$('dots').children].forEach((d,i)=>d.className=i<=sl?'on':'');$('wrPrev').disabled=!sl;$('wrNext').textContent=sl===slides.length-1?'Done':'Next'}
$('wrapOpen').onclick=story;$('wrNext').onclick=()=>turn(1);$('wrPrev').onclick=()=>turn(-1);$('wrClose').onclick=()=>$('wrap').close();
$('wrap').addEventListener('keydown',e=>{if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1)});
$('slide').onclick=e=>{if(e.target.id==='wrShare')openShare('Share your year',yearImage,'my-2027-in-anime','Your year in anime','Sized for WhatsApp Status.')};

/* ---------- import from AniList ---------- */
let im=null;
$('impOpen').onclick=()=>openImport();
function openImport(){im=null;$('imFound').innerHTML='';$('imErr').textContent='';$('imGo').textContent='Find my list';$('imGo').disabled=false;$('imHelp').hidden=false;$('imUser').value=mem('ani')||'';$('imp').showModal()}
$('imUser').oninput=()=>{im=null;$('imFound').innerHTML='';$('imGo').textContent='Find my list'};
const fuzzy=d=>d?.year&&d.month&&d.day?`${d.year}-${String(d.month).padStart(2,'0')}-${String(d.day).padStart(2,'0')}`:'';
async function readList(user){
  const d=await ani(`query($u:String){MediaListCollection(userName:$u,type:ANIME,status_in:[CURRENT,PLANNING,COMPLETED]){lists{entries{status progress score(format:POINT_10) completedAt{year month day} media{${MEDIA}}}}}}`,{u:user});
  const all=new Map();for(const l of d?.MediaListCollection?.lists||[])for(const e of l.entries||[])if(e.media&&!e.media.isAdult&&e.media.format!=='MUSIC')all.set(e.media.id,e);
  const r={done:[],now:[],want:[]},today=iso(now());
  for(const e of all.values()){const m=media(e.media),on=fuzzy(e.completedAt),old=have(m);
    if(e.status==='COMPLETED'){if(on>='2027-01-01'&&on<='2027-12-31'&&on<=today&&!old?.finished)r.done.push({...(old||m),done:m.eps||e.progress||old?.done||0,finished:on,want:false,rating:old?.rating||Math.round(e.score)||null})}
    else if(e.status==='CURRENT'){if(!old||old.want||!old.finished&&e.progress>old.done)r.now.push({...(old||m),want:false,done:Math.max(old?.done||0,m.eps?Math.min(e.progress||0,m.eps-1):e.progress||0)})}
    else if(!old)r.want.push({...m,done:0,want:true})}
  return r;
}
$('imForm').onsubmit=async ev=>{
  ev.preventDefault();const u=$('imUser').value.trim();if(!u)return;$('imErr').textContent='';
  if(im){
    const pick=['done','now','want'].filter(k=>$('ck-'+k)?.checked).flatMap(k=>im[k]);if(!pick.length)return $('imErr').textContent='Tick at least one.';
    const space=500-mine().length;if(pick.length>space)return $('imErr').textContent=`That is ${pick.length} titles, and your list has room for ${space}. Untick one of them.`;
    writes++;for(const e of pick){const old=have(e);out[e.key]={quiet:true,v:{...clean(e),player:board.me,started:old?.started||'2000-01-01T00:00:00Z',stamped:e.finished?e.finished+'T12:00:00Z':null}}}
    board=over(base);keep();draw();flush();$('imp').close();return toast('Imported '+plural(pick.length,'title'));
  }
  $('imGo').disabled=true;$('imGo').textContent='Looking';
  try{im=await readList(u);mem('ani',u);$('imHelp').hidden=true;
    const row=(k,t,on)=>im[k].length?`<label class="ck"><input type="checkbox" id="ck-${k}" ${on?'checked':''}><span>${t}</span></label>`:'',n=im.done.length+im.now.length+im.want.length;
    $('imFound').innerHTML=n?`<div style="margin-top:14px">${row('done',plural(im.done.length,'anime','anime')+' finished in 2027',1)}${row('now',plural(im.now.length,'anime','anime')+" you're watching",1)}${row('want',plural(im.want.length,'anime','anime')+' you plan to watch',im.want.length<=60)}</div>`:'<p style="margin-top:14px">Nothing new to bring in. Everything from 2027 is already on your card.</p>';
    $('imGo').textContent=n?'Import':'Find my list';if(!n)im=null;
  }catch(e){im=null;$('imGo').textContent='Find my list';$('imErr').textContent=e.code==='NONE'?"Couldn't find a public list with that username. Check the spelling, or your privacy setting on AniList.":e.code==='LIMIT'?'AniList is busy. Try again in a minute.':"Couldn't reach AniList. Try again later."}
  finally{$('imGo').disabled=false}
};

/* ---------- PIN and home screen ---------- */
let prompt=null;const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const canInstall=()=>store?.kind==='shared'&&!installed()&&(!!prompt||ios);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;if(!$('play').hidden)draw()});
function openPin(){$('pdPin').value='';$('pdErr').textContent='';$('pdUser').value=who(board.me).name;$('pdTitle').textContent=board.has_pin?'Change your PIN':'Set your PIN';$('pinD').showModal()}
$('pdForm').onsubmit=async e=>{
  e.preventDefault();const b=e.submitter;b.disabled=true;$('pdErr').textContent='';
  try{if(!/^\d{6}$/.test($('pdPin').value))throw fail('BAD_PIN');await store.setPin($('pdPin').value);base={...base,has_pin:true};board=over(base);writes++;$('pinD').close();draw();if($('prof').open)profile();toast('PIN saved')}
  catch(x){$('pdErr').textContent=say(x)}finally{b.disabled=false;$('pdPin').value=''}
};
function openInstall(){
  $('inGo').hidden=!prompt;
  $('inText').innerHTML=prompt?'<p>It gets its own icon and opens even when your connection is bad.</p>':ios?`<p>1. Tap the Share button in Safari.</p><p>2. Choose "Add to Home Screen", then Add.</p><p class="soft">The first time you open it there, sign in with your name, invite code <b style="color:var(--ink)">${esc(board.code||'')}</b> and PIN.${board.has_pin?'':' Set a PIN first.'}</p>`:'<p>Open your browser\'s menu and choose "Install app" or "Add to Home screen".</p>';
  $('inst').showModal();
}
$('inGo').onclick=async()=>{const p=prompt;prompt=null;$('inst').close();await p.prompt();draw()};
function setup(){ // one nudge at a time, each can be put off for a week
  const put=k=>+mem('later.'+k)>Date.now(),k=store.kind!=='shared'?'':!board.has_pin&&!put('pin')?'pin':canInstall()&&!put('install')?'install':'';
  $('setup').hidden=!k;if(!k)return;const pin=k==='pin';
  $('setupTitle').textContent=pin?'Add a PIN to your card':'Put this on your home screen';$('setupText').textContent=pin?'If your browser is cleared, a PIN is how you get back in.':'It gets its own icon and opens even on a bad connection.';$('setupGo').textContent=pin?'Set a PIN':'Show me how';
  $('setupGo').onclick=pin?openPin:openInstall;$('setupNo').onclick=()=>{mem('later.'+k,String(Date.now()+6048e5));draw()};
}
$('opts').onclick=e=>{const d=e.target.closest('button')?.dataset.do;if(d==='pin')openPin();if(d==='install')openInstall();if(d==='import'){$('prof').close();openImport()}if(d==='link'){$('prof').close();copy(store.link(),'Private link copied. Anyone who has it can edit your card.')}};

/* ---------- profile picture ---------- */
let cr=null;const BOX=240;
function profile(){ // shows the saved picture, or the photo being positioned
  const p=who(board.me),has=okPic(p.pic),shared=store.kind==='shared';$('prName').textContent=p.name;
  $('profNow').hidden=!!cr;$('profNow').innerHTML=face(p);$('crop').hidden=$('zoomWrap').hidden=$('prSave').hidden=!cr;
  $('prPick').textContent=cr||has?'Choose another photo':'Choose a photo';$('prPick').className=cr?'line':'';$('prDrop').hidden=!!cr||!has;
  $('prHint').textContent=cr?'Drag to position it.':shared?'Everyone in your group can see your picture.':'';
  $('opts').hidden=!!cr||store.kind==='demo';for(const b of $('opts').children)b.hidden=b.dataset.do==='import'?!canSearch():b.dataset.do==='install'?!shared||installed():!shared;$('oPin').textContent=board.has_pin?'Change':'Set one';
  if(cr)cropTo($('crop'));
}
function cropTo(c){
  const g=c.getContext('2d'),k=c.width/BOX,S=BOX/Math.min(cr.w,cr.h)*cr.z,mx=(cr.w*S-BOX)/2,my=(cr.h*S-BOX)/2;
  cr.x=Math.max(-mx,Math.min(mx,cr.x));cr.y=Math.max(-my,Math.min(my,cr.y));
  g.fillStyle='#1d1923';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(cr.im,(cr.x-mx)*k,(cr.y-my)*k,cr.w*S*k,cr.h*S*k);
}
$('meBtn').onclick=()=>{cr=null;profile();$('prof').showModal()};
$('prClose').onclick=()=>$('prof').close();
$('prPick').onclick=()=>$('prFile').click();
$('prFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const url=URL.createObjectURL(f),im=new Image();im.src=url;
  try{await im.decode();if(!im.naturalWidth)throw 0;const q=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)),v=document.createElement('canvas');v.width=Math.max(1,im.naturalWidth*q);v.height=Math.max(1,im.naturalHeight*q);v.getContext('2d').drawImage(im,0,0,v.width,v.height);cr={im:v,w:v.width,h:v.height,z:1,x:0,y:0};$('zoom').value=1;profile()}
  catch{profile();$('prHint').textContent="That file couldn't be opened as a photo. Try a JPG or PNG."}
  finally{URL.revokeObjectURL(url)}
};
$('zoom').oninput=e=>{const z=+e.target.value;cr.x*=z/cr.z;cr.y*=z/cr.z;cr.z=z;cropTo($('crop'))};
{let last=null;const c=$('crop');
c.onpointerdown=e=>{last=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)};
c.onpointermove=e=>{if(!last||!cr)return;cr.x+=e.clientX-last[0];cr.y+=e.clientY-last[1];last=[e.clientX,e.clientY];cropTo(c)};
c.onpointerup=c.onpointercancel=()=>last=null;
c.onkeydown=e=>{const d={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key];if(d&&cr){e.preventDefault();cr.x+=d[0];cr.y+=d[1];cropTo(c)}}}
async function savePic(src,done){
  const s=store,b=[$('prSave'),$('prDrop'),$('prPick')];b.forEach(x=>x.disabled=true);writes++;
  try{await s.setPic(src);writes++;if(store===s){base={...base,players:base.players.map(p=>p.id===base.me?{...p,pic:src}:p)};board=over(base)}cr=null;$('prof').close();draw();toast(done);s.pull?.().catch(()=>{})}
  catch(e){$('prHint').textContent="Couldn't save your picture. Check your connection and try again."}
  finally{b.forEach(x=>x.disabled=false)}
}
$('prSave').onclick=()=>{const c=document.createElement('canvas');c.width=c.height=192;cropTo(c);savePic(c.toDataURL('image/jpeg',.82),'Picture saved')};
$('prDrop').onclick=()=>savePic('','Picture removed');

/* ---------- start ---------- */
let real,mode='new';
function note(text,btn,fn){$('note').hidden=!text;$('noteText').textContent=text||'';$('noteBtn').textContent=btn||'';$('noteBtn').onclick=fn}
const ALINK='<a href="https://anilist.co">AniList</a>',FOOT={shared:`Anime details and covers come from ${ALINK}.`,phone:`Saved in this browser only. Anime details come from ${ALINK}.`,preview:'Preview version. Cover art, search, PINs and AniList import work on the live site.',demo:'Example players, ratings and dates.'};
function gate(m=mode){
  mode=m;const again=m==='back',s=store.needCode;$('gcodeWrap').hidden=$('gpinWrap').hidden=$('gmode').hidden=!s;
  $('gtitle').textContent=again?'Welcome back':'Pick a name and get your card';$('gintro').textContent=again?'Sign in with the name, invite code and PIN you use on your other phone.':"Finish 100 anime between 1 January and 31 December 2027. A finished season or a film counts as one. Rewatches don't.";
  $('gpinLabel').textContent=again?'Your PIN':'Choose a 6-digit PIN';$('gpinHelp').hidden=again;$('gpin').autocomplete=again?'current-password':'new-password';$('gbtn').textContent=again?'Open my card':'Get my card';$('gmode').textContent=again?"I'm new here":'I already have a card';$('gerr').textContent='';
}
$('gmode').onclick=()=>gate(mode==='new'?'back':'new');
async function start(s){
  store=s;view='';out=s.keep?memJ('out',{}):{};sending=false;net=true;status();$('foot').innerHTML=FOOT[s.kind];$('load').hidden=false;$('load').textContent='Loading your card';$('gate').hidden=$('play').hidden=$('pills').hidden=$('meBtn').hidden=true;tab=hashTab()||'card';
  let ok;
  try{ok=await s.start(b=>{if(store===s)take(b)})}
  catch(e){$('load').textContent=say(e);const b=document.createElement('button');b.textContent='Try again';b.style.cssText='display:block;margin-top:12px';b.onclick=()=>start(s);$('load').append(b);return}
  if(store!==s)return;$('load').hidden=true;
  if(ok){$('play').hidden=$('pills').hidden=false;if(!demo&&/^#join-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search);board=over(base);draw();if(!demo){flush();setTimeout(enrich,4000)}}else{$('gate').hidden=false;gate(s.needCode&&mem('name')?'back':'new');if(mem('name'))$('gname').value=mem('name')}
  if(!demo)note(ok&&pace(0).phase==='before'?'Want to see it mid-year?':'','See an example',showDemo);
}
function showDemo(){demo=true;start(sample()).then(()=>note('Example, as if it were 14 May 2027.','Back to my card',()=>{demo=false;note();start(real)}));scrollTo(0,0)}
$('gdemo').onclick=showDemo;
$('gate').addEventListener('submit',async e=>{
  e.preventDefault();const n=$('gname').value.trim(),pin=$('gpin').value,s=store;if(!n)return;$('gbtn').disabled=true;$('gerr').textContent='';
  try{
    if(s.needCode&&!/^\d{6}$/.test(pin))throw fail('BAD_PIN');if(mode==='new'&&(/^(\d)\1{5}$/.test(pin)||['123456','654321','012345'].includes(pin)))throw fail('WEAK_PIN');
    await s[mode==='back'?'login':'join'](n,$('gcode').value.trim(),pin);$('gpin').value='';await start(s);
  }catch(x){$('gerr').textContent=say(x)}finally{$('gbtn').disabled=false}
});
(async()=>{
  const h=location.hash.slice(1);
  if(h.startsWith('join-'))$('gcode').value=h.slice(5);
  if(cfg.url&&cfg.key){if(/^me-[a-f0-9]{64}$/.test(h)){if(mem('token')!==h.slice(3)){mem('board',null);mem('out',null)}mem('token',h.slice(3));history.replaceState(null,'',location.pathname)}real=supa()}
  else real=await window.HUNDRED_STORE?.({busy:()=>sending||Object.keys(out).length>0,fail}).catch(()=>null)||local();
  start(real);
  let d=iso(new Date());setInterval(()=>{const t=iso(new Date());if((t!==d||tab==='activity')&&!$('play').hidden&&!document.querySelector('dialog[open]')){if(t!==d&&!demo)note();d=t;draw()}},30e3);
})();

/* ---------- saved copy of the app, so it opens without a connection ---------- */
if('serviceWorker'in navigator&&document.querySelector('link[rel=manifest]')){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='updated')document.hidden?location.reload():toast('A new version is ready.',()=>location.reload(),'Update',true)});
}
