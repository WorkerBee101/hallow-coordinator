// ---------- the snowman game: neighbors steal an inflatable snowman; whoever has it when the game ends wins ----------
// A "take" is one post: who has the snowman, since when, with a photo. Everything else (timers, ranking) is worked out from the takes.
const SNOW_CHANNEL='snowman';
let SNOW_READY=true; // false on a hosted site whose database doesn't have the snowman tables yet
const snowGame=()=>[...D.snowman_games].sort((a,b)=>String(b.starts_at).localeCompare(a.starts_at))[0]||null;
const snowHome=t=>t.home_id?byId('homes',t.home_id):null;
const snowName=t=>(snowHome(t)||{}).name||t.holder_name||'A neighbor';
const snowKey=t=>t.home_id?'h:'+t.home_id:'n:'+String(t.holder_name||'').trim().toLowerCase();
const snowPic=t=>t&&t.path?photoSrc(t):'';
// Where to draw a take. A home's own spot is used as shared, so an "area" home stays a blurred circle.
function snowSpot(t){const h=snowHome(t);if(h&&h.lat!=null)return {lat:h.lat,lon:h.lon,area:h.mode==='area',drawn:true};
 return t.lat!=null?{lat:t.lat,lon:t.lon,area:true,radius_m:t.radius_m}:null;}
const canEditTake=t=>!!ME&&(isMod()||(t.reported_by===ME.id&&!snowOver()));
const snowOver=(g=snowGame())=>!!g&&Date.now()>=+new Date(g.ends_at);

// Turn the posts into stints (a stretch at one home) and totals per home. A second post from the same home keeps its clock running.
function snowState(now=Date.now()){const g=snowGame();if(!g)return null;
 const start=+new Date(g.starts_at),stop=+new Date(g.ends_at),end=Math.min(now,stop),stints=[];
 const takes=D.snowman_takes.filter(t=>t.game_id===g.id).sort((a,b)=>new Date(a.taken_at)-new Date(b.taken_at)||String(a.created_at).localeCompare(b.created_at));
 takes.forEach(t=>{const at=Math.max(start,+new Date(t.taken_at)),last=stints[stints.length-1];if(at>end)return;
  if(last&&last.key===snowKey(t)){last.takes.push(t);return;}
  if(last)last.to=at;stints.push({key:snowKey(t),from:at,to:end,takes:[t]});});
 const by={};stints.forEach(s=>{const b=by[s.key]=by[s.key]||{key:s.key,total:0,steals:0};b.total+=s.to-s.from;b.steals++;b.take=s.takes[s.takes.length-1];});
 const cur=stints[stints.length-1]||null;
 return {g,start,stop,over:now>=stop,early:now<start,takes,stints,cur,prev:stints[stints.length-2]||null,board:Object.values(by).sort((a,b)=>b.total-a.total),before:cur?by[cur.key].total-(cur.to-cur.from):0};}

// ---------- clocks ----------
const two=n=>String(n).padStart(2,'0');
function dur(ms,long){let s=Math.max(0,Math.floor(ms/1000));const d=Math.floor(s/86400);s%=86400;const h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60);s%=60;
 if(long)return `${d?d+'d ':''}${d||h?two(h)+'h ':''}${two(m)}m ${two(s)}s`;
 return d?`${d}d ${h}h`:h?`${h}h ${m}m`:m?`${m}m`:'under 1m';}
// counts up from `since` on top of `base`, stopping at the end of the game
const upClock=(base,since,stop,long)=>`<span data-up="${base}|${since}|${stop}|${long?1:''}">${dur(base+Math.min(Date.now(),stop)-since,long)}</span>`;
const downClock=to=>`<span data-down="${to}">${dur(to-Date.now(),true)}</span>`;
let snowWasOver=null,snowLast;
function snowTick(){const now=Date.now();
 $$('[data-up]').forEach(e=>{const [b,s,x,l]=e.dataset.up.split('|');e.textContent=dur(+b+Math.min(now,+x)-s,l);});
 $$('[data-down]').forEach(e=>{e.textContent=dur(e.dataset.down-now,true);});
 const o=snowOver();if(snowWasOver!==null&&o!==snowWasOver)changed('snowman_games');snowWasOver=o;}
setInterval(snowTick,1000);
// Tell people on any screen when the snowman moves to another home.
function snowNews(){const s=snowState(),k=s&&s.cur?s.cur.key+s.cur.from:'';if(snowLast!==undefined&&k&&k!==snowLast)toast(`⛄ ${snowName(s.cur.takes[0])} ${s.over?'had':'has'} the snowman!`);snowLast=k;}

// ---------- on the map ----------
let snowLayer=null;
function drawSnow(){if(!MAP)return;if(!snowLayer){MAP.createPane('snow').style.zIndex=680;snowLayer=L.layerGroup().addTo(MAP);} // above the street names
 snowLayer.clearLayers();
 const s=SNOW_READY&&snowState();if(!s||!s.cur)return;
 $('#mStats').insertAdjacentHTML('afterbegin',`<button class="snowstat"><b>⛄ ${esc(clip(snowName(s.cur.takes[0]),22))}</b>${s.over?'won the snowman game':`has the snowman · ${upClock(0,s.cur.from,s.stop)}`}</button>`);
 const t=[...s.cur.takes].reverse().find(x=>x.path)||s.cur.takes[s.cur.takes.length-1],p=snowSpot(t);if(!p){$('.snowstat').onclick=()=>go('snowman');return;}
 if(p.area&&!p.drawn)L.circle([p.lat,p.lon],{radius:p.radius_m||50,color:'#9fe0ff',weight:2,dashArray:'5 5',fillColor:'#9fe0ff',fillOpacity:.12,interactive:false}).addTo(snowLayer);
 const pic=snowPic(t),ic=L.divIcon({className:'',iconSize:[150,112],iconAnchor:[75,124],html:`<div class="snowpin"><div class="ph">${pic?`<img src="${esc(pic)}" alt="">`:'<span>⛄</span>'}</div><div class="lb"><b>⛄ ${esc(clip(snowName(t),20))}</b>${s.over?'Winner!':upClock(0,s.cur.from,s.stop)}</div></div>`});
 $('.snowstat').onclick=()=>snowOnMap(t);L.marker([p.lat,p.lon],{icon:ic,pane:'snow',title:'The snowman is here',alt:'The snowman is here'}).on('click',()=>go('snowman')).addTo(snowLayer);}
function snowOnMap(t){const p=snowSpot(t);if(!p){toast('No map spot was given for that one');return;}closeSheet();go('map');MAP.flyTo([p.lat,p.lon],17.5,{duration:.5});}

// ---------- the Snowman page ----------
const snowDate=s=>new Date(s).toLocaleString([],{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
function renderSnow(){const el=$('#vSnow'),s=snowState();el.onclick=snowClick;
 const setup=isMod()?`<button class="b sm ghost" data-sn="game">${s?'Game settings':'Set up the game'}</button>`:'';
 if(!s){el.innerHTML=`<div class="scrollv"><div class="wrap snow"><div class="card snowempty"><div class="big">⛄</div><h2>No snowman game yet</h2><p class="muted">Neighbors steal an inflatable snowman from each other's lawns. Whoever has it when the game ends wins.</p>${isMod()?'<button class="b p" data-sn="game">Set up the game</button>':'<p class="muted">The organizer starts it here.</p>'}</div></div></div>`;return;}
 const {g,cur,prev}=s,t=cur&&cur.takes[cur.takes.length-1],pt=cur&&[...cur.takes].reverse().find(x=>x.path),pic=snowPic(pt),spot=t&&snowSpot(t);
 const top=s.board.length?Math.max(1,s.board[0].total):1;
 el.innerHTML=`<div class="scrollv"><div class="wrap snow">
 <div class="toolbar"><div style="flex:1 1 260px"><h2 style="font-size:28px">${esc(g.title)}</h2><p class="muted" style="margin:4px 0 0">${s.over?`The game ended ${esc(snowDate(g.ends_at))}.`:`Whoever has the snowman on ${esc(snowDate(g.ends_at))} wins.`}${g.prize?` Prize: <b style="color:var(--ink)">${esc(g.prize)}</b>`:''}</p></div>
 ${s.over?(isMod()?'<button class="b" data-sn="new">Start a new game</button>':''):`<button class="b p" data-sn="post">⛄ I've got the snowman!</button><button class="b" data-sn="link">Copy link for the group text</button>`}${setup}</div>
 <div class="snowtop"><div class="card snowhero">${cur?`${pic?`<img src="${esc(pic)}" alt="The snowman at ${esc(snowName(t))}">`:'<div class="nopic">⛄</div>'}<div class="in"><div class="k">${s.over?'Winner':'Who\'s got it now'}</div><h2>${esc(snowName(t))}</h2>
  <div class="clocks"><div><b>${upClock(0,cur.from,s.stop,true)}</b>at this home, since ${esc(snowDate(cur.from))}</div><div><b>${upClock(s.before,cur.from,s.stop,true)}</b>in total this game</div></div>
  ${pt&&pt.note?`<p>“${esc(plainPreview(pt.note))}”</p>`:''}${spot?`<button class="b sm" data-sn="map" data-id="${esc(t.id)}">Show on map</button>${spot.area?' <span class="small muted">General area only</span>':''}`:''}</div>`
  :`<div class="nopic">⛄</div><div class="in"><div class="k">Who's got it now</div><h2>${s.early?'Not started yet':'Nobody has posted yet'}</h2><p class="muted">${s.early?`Starts ${esc(snowDate(g.starts_at))}.`:'Post a photo with the snowman to get on the board.'}</p></div>`}</div>
 <div class="snowside"><div class="card"><div class="k">${s.over?'Ended':'Time left'}</div><b class="n">${s.over?esc(snowDate(g.ends_at)):downClock(s.stop)}</b></div>
  <div class="card"><div class="k">Who had it last</div>${prev?`<b class="n">${esc(snowName(prev.takes[0]))}</b><div class="small muted">kept it ${dur(prev.to-prev.from)}, lost it ${esc(snowDate(prev.to))}</div>`:'<b class="n">Nobody yet</b>'}</div></div></div>
 ${textCard()}<div class="snowcols"><section><h3>Longest total time</h3>${s.board.map((b,i)=>{const now=cur&&b.key===cur.key;return `<div class="rank${now?' now':''}"><div class="r">${i+1}</div><div><div class="nm"><b>${esc(snowName(b.take))}</b>${now?`<span class="pill ice">${s.over?'Winner':'Has it now'}</span>`:''}</div><div class="bar"><i style="width:${Math.max(1,b.total/top*100)}%"></i></div><div class="small muted">Had it ${b.steals===1?'once':b.steals+' times'}</div></div><div class="t">${now?upClock(s.before,cur.from,s.stop):dur(b.total)}</div></div>`;}).join('')||'<p class="muted">The ranking fills in as people post.</p>'}</section>
 <section><h3>Every move</h3>${[...s.takes].reverse().map(x=>{const im=snowPic(x),late=new Date(x.created_at)-new Date(x.taken_at)>9e5;
  return `<div class="move">${im?`<button class="th" data-sn="pic" data-id="${esc(x.id)}" aria-label="See the photo"><img src="${esc(im)}" alt="" loading="lazy"></button>`:'<div class="th">⛄</div>'}<div><b>${esc(snowName(x))}</b><div class="small muted">${esc(snowDate(x.taken_at))} · ${x.via==='text'?'from the group text':'posted by '+esc(memberName(x.reported_by))}${late?`, added ${esc(snowDate(x.created_at))}`:''}</div>${x.note?`<div class="small">${esc(plainPreview(x.note))}</div>`:''}</div>
  <div class="mv">${snowSpot(x)?`<button class="b sm ghost" data-sn="map" data-id="${esc(x.id)}">Map</button>`:''}${canEditTake(x)?`<button class="b sm ghost" data-sn="edit" data-id="${esc(x.id)}">Edit</button>`:''}</div></div>`;}).join('')||'<p class="muted">No posts yet.</p>'}</section></div></div></div>`;}
function snowClick(e){const b=e.target.closest('[data-sn]');if(!b)return;const a=b.dataset.sn,t=b.dataset.id&&byId('snowman_takes',b.dataset.id);
 if(a==='post')takeForm();if(a==='edit'&&t)takeForm(t);if(a==='map'&&t)snowOnMap(t);if(a==='game')gameForm(snowGame());if(a==='new')gameForm(null);
 if(a==='whose'){const p=D.text_posts.find(x=>x.id===b.dataset.id);if(p)textWhose(p);}if(a==='connect')textConnect();if(a==='senders')textSenders();
 if(a==='pic'&&t)modal(`<img src="${esc(snowPic(t))}" alt="The snowman at ${esc(snowName(t))}" style="width:100%;border-radius:12px;display:block"><div class="navrow"><b>${esc(snowName(t))}</b><button class="b" data-x>Close</button></div>`,el=>{el.querySelector('[data-x]').onclick=closeModal;});
 if(a==='link'){const url=location.origin+location.pathname+'#'+SNOW_LINK;
  (navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(()=>toast('Copied. Paste it in the group text.'),()=>modal(`<p>Copy this link into the group text:</p><input readonly value="${esc(url)}" aria-label="Link"><div class="navrow"><span></span><button class="b" data-x>Close</button></div>`,el=>{el.querySelector('input').select();el.querySelector('[data-x]').onclick=closeModal;}));}}
// This link opens straight to the "I've got the snowman" form.
const SNOW_LINK='i-have-it';
function snowLinkOpened(){if(location.hash!=='#'+SNOW_LINK)return false;if(!SNOW_READY)return false;go('snowman');if(ME&&!ME.agreed_at)return true;takeForm();return true;}

// ---------- post or fix a take ----------
const localInput=d=>{d=new Date(d);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);};
function takeForm(t){if(!needMe())return;const g=snowGame();
 if(!g){toast('The organizer hasn\'t started a snowman game yet');return;}
 if(Date.now()<+new Date(g.starts_at)){toast('The game starts '+snowDate(g.starts_at));return;}
 if(snowOver(g)&&!isMod()){toast('The game is over');return;}
 const mine=myHome(),homes=D.homes.filter(h=>!mine||h.id!==mine.id).sort((a,b)=>a.name.localeCompare(b.name)),sel=t?(t.home_id||'other'):(mine?mine.id:'other');
 let earlier=!!t||snowOver(g),file=null,spot=null,mapUp=false;
 sheet(t?'Fix this post':'Who has the snowman?',`<label class="f"><span>Who has it</span><select id="skW">${mine?`<option value="${esc(mine.id)}">We do! (${esc(mine.name)})</option>`:''}<option value="other">${mine?'Someone not on the map yet':'A home not on the map yet'}</option>${homes.map(h=>`<option value="${esc(h.id)}">${esc(h.name)}</option>`).join('')}</select></label>
 <div id="skO" hidden><label class="f"><span>Name to show (a nickname is fine)</span><input id="skN" maxlength="60" value="${esc(t?t.holder_name||'':mine?'':ME.name)}"></label>
  <p class="small muted" style="margin:0 0 6px">Tap near the house. The map shows a circle of about 5 houses, and the exact spot isn't saved.${t&&t.lat!=null?' Leave it alone to keep the current spot.':''}</p><div class="minimap" id="skM" style="height:260px"></div></div>
 <label class="f"><span>Photo of the snowman${t?' (leave empty to keep the current one)':''}</span><input type="file" id="skP" accept="image/*"></label><img id="skI" alt="Your photo" hidden style="width:100%;max-height:260px;object-fit:contain;border-radius:12px;background:var(--bg)">
 <p class="small muted" style="margin:4px 0 0">Every neighbor on the app can see it. Keep house numbers and license plates out of the shot.</p>
 <div class="f" style="margin:14px 0"><div class="small muted" style="margin-bottom:4px">When did they get it?</div><div class="seg" id="skS"><button type="button" data-v="0">Just now</button><button type="button" data-v="1">Earlier</button></div>
 <input type="datetime-local" id="skT" aria-label="When they got it" style="margin-top:8px" value="${localInput(t?t.taken_at:Date.now())}" min="${localInput(g.starts_at)}"></div>
 <label class="f"><span>Say something (optional)</span><input id="skC" maxlength="200" value="${esc(t?t.note||'':'')}" placeholder="Caught you sleeping!"></label>
 <div class="navrow"><button class="b p" id="skGo">${t?'Save':'Post it'}</button>${t?'<button class="b ghost" id="skD">Delete post</button>':''}</div>`,el=>{
  const who=$('#skW');who.value=sel;
  const showWho=()=>{const o=who.value==='other';$('#skO').hidden=!o;if(o&&!mapUp){mapUp=true;picker($('#skM'),{mode:'area',houses:5,...(t&&t.lat!=null?{lat:t.lat,lon:t.lon,radius_m:t.radius_m}:{})},v=>{spot=v;});}};who.onchange=showWho;showWho();
  const showWhen=()=>{el.querySelectorAll('#skS button').forEach(b=>b.classList.toggle('on',(b.dataset.v==='1')===earlier));$('#skT').hidden=!earlier;$('#skS').hidden=!!t;};showWhen();
  $('#skS').onclick=e=>{const b=e.target.closest('button');if(b){earlier=b.dataset.v==='1';showWhen();}};
  $('#skP').onchange=e=>{file=e.target.files[0]||null;const i=$('#skI');if(i.src)URL.revokeObjectURL(i.src);i.hidden=!file;if(file)i.src=URL.createObjectURL(file);};
  if(t)$('#skD').onclick=async()=>{if(await confirmBox('Delete this post? The timers and ranking will be worked out again without it.'))delTake(t).then(()=>{closeSheet();toast('Deleted');},fail);};
  $('#skGo').onclick=async()=>{const other=who.value==='other',name=$('#skN').value.trim(),btn=$('#skGo');
   if(other&&!name){toast('Add a name to show');return;}
   if(!t&&!earlier&&!file){toast('Add a photo of the snowman');return;}
   let at=null;if(earlier){at=new Date($('#skT').value);if(isNaN(at)){toast('Pick the date and time');return;}
    if(at>Date.now()){toast('That time hasn\'t happened yet');return;}if(at<Math.floor(new Date(g.starts_at)/6e4)*6e4){toast('That is before the game started');return;}if(at>=new Date(g.ends_at)){toast('That is after the game ended');return;}}
   const row={home_id:other?null:who.value,holder_name:other?name:null,note:$('#skC').value.trim()||null};
   if(!other)Object.assign(row,{lat:null,lon:null,radius_m:null});else if(spot)Object.assign(row,{lat:spot.lat,lon:spot.lon,radius_m:spot.radius_m});
   // keep the original seconds when the time wasn't touched
   if(at&&!(t&&localInput(t.taken_at)===$('#skT').value))row.taken_at=new Date(Math.max(at,new Date(g.starts_at))).toISOString();
   btn.disabled=true;btn.textContent='Saving…';
   try{if(file)row.path=await uploadPhoto(file);
    if(t){const old=t.path;await Store.upd('snowman_takes',t.id,row);if(file&&old)dropPhoto(old);}else await addTake({...row,game_id:g.id,reported_by:ME.id});
    closeSheet();go('snowman');toast(t?'Saved':'Posted! The clock is running.');}
   catch(e){fail(e);btn.disabled=false;btn.textContent=t?'Save':'Post it';}};});}
async function addTake(row){const r=await Store.ins('snowman_takes',LIVE?row:{taken_at:new Date().toISOString(),...row,note:row.note&&maskWords(row.note),holder_name:row.holder_name&&maskWords(row.holder_name)});
 if(LIVE)await signPhotos([r.path]);else await Store.ins('messages',{channel:SNOW_CHANNEL,author:r.reported_by,body:'⛄ Snowman update',mentions:[],take_id:r.id}); // the hosted database posts this itself
 changed('snowman_takes');return r;}
const dropPhoto=path=>{if(LIVE&&path&&!path.startsWith('data:'))SB.storage.from('photos').remove([path]).catch(()=>{});};
async function delTake(t){await Store.del('snowman_takes',t.id);D.messages=D.messages.filter(m=>m.take_id!==t.id);saveDemo();dropPhoto(t.path);}

// ---------- start or change the game (organizer only) ----------
function gameForm(g){if(!isMod())return;const y=new Date().getFullYear();
 sheet(g?'Game settings':'Set up the snowman game',`<label class="f"><span>Name</span><input id="sgT" maxlength="80" value="${esc(g?g.title:'The Great Snowman Heist')}"></label>
 <label class="f"><span>When it started (or starts)</span><input type="datetime-local" id="sgS" value="${localInput(g?g.starts_at:new Date(y,11,1))}"></label>
 <label class="f"><span>When it ends. Whoever has the snowman at this moment wins</span><input type="datetime-local" id="sgE" value="${localInput(g?g.ends_at:new Date(y+1,0,1))}"></label>
 <label class="f"><span>Prize (optional)</span><input id="sgP" maxlength="120" value="${esc(g?g.prize||'':'')}"></label>
 <p class="small muted">Already under way? Set the real start, then add the earlier steals with <b>I've got the snowman</b> and <b>Earlier</b>.</p><button class="b p" id="sgGo">${g?'Save':'Start the game'}</button>`,()=>{
  $('#sgGo').onclick=()=>{const a=new Date($('#sgS').value),b=new Date($('#sgE').value),title=$('#sgT').value.trim();
   if(!title||isNaN(a)||isNaN(b)){toast('Add a name, a start and an end');return;}if(b<=a){toast('The end has to be after the start');return;}
   const row={title,starts_at:a.toISOString(),ends_at:b.toISOString(),prize:$('#sgP').value.trim()||null};
   (g?Store.upd('snowman_games',g.id,row):Store.ins('snowman_games',{...row,created_by:ME.id})).then(()=>{closeSheet();go('snowman');toast('Saved');},fail);};});}

// ---------- the group text (organizer only) ----------
// A helper on the organizer's Mac (mac-helper/) sends in snowman photos from one group thread. Known numbers post by themselves;
// anything else waits here until the organizer says whose house it is.
let TEXT_READY=false,TEXT_STATUS=null;
const HELPER_LIVE=()=>TEXT_STATUS&&TEXT_STATUS.connected&&TEXT_STATUS.last_seen&&Date.now()-new Date(TEXT_STATUS.last_seen)<5*6e4;
async function loadText(){if(!LIVE||!isMod())return;
 const [a,b,c]=await Promise.all([SB.from('text_posts').select('*').eq('status','waiting'),SB.from('text_senders').select('*'),SB.rpc('text_status')]);
 TEXT_READY=!(a.error||b.error||c.error);if(!TEXT_READY)return;
 D.text_posts=a.data;D.text_senders=b.data;TEXT_STATUS=c.data;await signPhotos(a.data.map(p=>p.path));if(VIEW==='snowman')renderSnow();}
setInterval(()=>{if(LIVE&&TEXT_READY&&VIEW==='snowman'&&!document.hidden)loadText().catch(()=>{});},60000);
async function textDo(fn,args){const {data,error}=await SB.rpc(fn,args);if(error)throw error;return data;}
function textCard(){if(!isMod()||!TEXT_READY)return '';
 const wait=D.text_posts.filter(p=>p.status==='waiting').sort((a,b)=>new Date(a.sent_at)-new Date(b.sent_at)),on=TEXT_STATUS&&TEXT_STATUS.connected;
 const state=!on?'Not connected. A small helper on your Mac can post snowman photos from the group text for you.'
  :HELPER_LIVE()?'Connected. Texts with a photo and the word “snowman” post by themselves.'
  :`Your Mac hasn't checked in${TEXT_STATUS.last_seen?' since '+esc(snowDate(TEXT_STATUS.last_seen)):' yet'}. Texts will catch up when it's awake and the helper is open.`;
 return `<section class="card textcard"><div class="toolbar" style="margin:0"><div style="flex:1 1 260px"><h3>Group text</h3><p class="muted" style="margin:4px 0 0">${state}</p></div>
 ${D.text_senders.length?'<button class="b sm ghost" data-sn="senders">Saved numbers</button>':''}<button class="b sm${on?' ghost':''}" data-sn="connect">${on?'Connection':'Connect'}</button></div>
 ${wait.length?`<h4>${wait.length} waiting for you</h4>`+wait.map(p=>{const im=snowPic(p);return `<div class="move">${im?`<img class="th" src="${esc(im)}" alt="Photo from the group text">`:'<div class="th">⛄</div>'}<div><b>${esc(p.sender_label)}</b><div class="small muted">${esc(snowDate(p.sent_at))}</div>${p.body?`<div class="small">${esc(plainPreview(p.body))}</div>`:''}</div><div class="mv"><button class="b sm" data-sn="whose" data-id="${esc(p.id)}">Whose is it?</button></div></div>`;}).join(''):''}</section>`;}
function textWhose(p){const homes=[...D.homes].sort((a,b)=>a.name.localeCompare(b.name)),im=snowPic(p),known=D.text_senders.find(s=>s.key===p.sender_key);
 sheet('Who sent this?',`${im?`<img src="${esc(im)}" alt="Photo from the group text" style="width:100%;max-height:320px;object-fit:contain;border-radius:12px;background:var(--bg)">`:''}
 <p><b>${esc(p.sender_label)}</b> <span class="muted">${esc(snowDate(p.sent_at))}</span>${p.body?`<br>“${esc(plainPreview(p.body))}”`:''}</p>
 <label class="f"><span>Who has the snowman</span><select id="txW"><option value="">Pick a home</option>${homes.map(h=>`<option value="${esc(h.id)}">${esc(h.name)}</option>`).join('')}<option value="other">Someone not on the map yet</option></select></label>
 <label class="f" id="txO" hidden><span>Name to show (a nickname is fine)</span><input id="txN" maxlength="60"></label>
 <label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" id="txR" checked style="width:22px;height:22px;accent-color:var(--pump)"> Post this number's next snowman photos by themselves</label>
 <div class="navrow"><button class="b p" id="txGo">Post it</button><button class="b ghost" id="txNo">Not a steal, skip it</button></div>`,()=>{
  const w=$('#txW'),done=m=>{D.text_posts=D.text_posts.filter(x=>x.id!==p.id);closeSheet();renderSnow();toast(m);if(LIVE)loadText().catch(()=>{});};
  if(known){w.value=known.home_id||'other';$('#txN').value=known.holder_name||'';}
  w.onchange=()=>{$('#txO').hidden=w.value!=='other';};w.onchange();
  $('#txGo').onclick=async e=>{const other=w.value==='other',name=$('#txN').value.trim();if(!w.value){toast('Pick a home');return;}if(other&&!name){toast('Add a name to show');return;}
   e.target.disabled=true;try{await textDo('text_approve',{post:p.id,home:other?null:w.value,holder:other?name:null,remember:$('#txR').checked});done('Posted with the time it was texted');}catch(x){fail(x);e.target.disabled=false;}};
  $('#txNo').onclick=async e=>{e.target.disabled=true;try{await textDo('text_skip',{post:p.id});dropPhoto(p.path);done('Skipped');}catch(x){fail(x);e.target.disabled=false;}};});}
async function textConnect(){const on=TEXT_STATUS&&TEXT_STATUS.connected;
 modal(`<h2 style="font-size:26px;margin-bottom:8px">Connect the group text</h2><p>In the helper on your Mac, choose <b>⛄ &gt; Connect to the app</b> and type this code. It works once, for 15 minutes.</p><p id="txC" style="font-size:30px;font-weight:700;letter-spacing:2px;text-align:center;font-variant-numeric:tabular-nums">…</p>
 <p class="small muted">The helper only sends photos from the one thread you pick, and only with the word “snowman”. Let the group know before you turn it on.${on?' A new code replaces the helper that is connected now.':''}</p>
 <div class="navrow">${on?'<button class="b ghost" id="txOff">Disconnect</button>':'<span></span>'}<button class="b" data-x>Close</button></div>`,el=>{el.querySelector('[data-x]').onclick=()=>{closeModal();loadText().catch(()=>{});};
  if(on)$('#txOff').onclick=()=>textDo('text_disconnect').then(()=>{closeModal();loadText();toast('Disconnected');},fail);});
 try{const c=await textDo('text_connect_code');if($('#txC'))$('#txC').textContent=c;}catch(e){closeModal();fail(e);}}
function textSenders(){modal(`<h2 style="font-size:26px;margin-bottom:8px">Saved numbers</h2><p class="muted" style="margin-top:0">Snowman photos from these numbers post by themselves.</p>${D.text_senders.map(s=>`<div class="navrow"><span><b>${esc((s.home_id&&(byId('homes',s.home_id)||{}).name)||s.holder_name||'A neighbor')}</b><br><span class="small muted">${esc(s.label)}</span></span><button class="b sm" data-forget="${esc(s.key)}">Forget</button></div>`).join('')}<div class="navrow"><span></span><button class="b" data-x>Close</button></div>`,el=>{
 el.querySelector('[data-x]').onclick=closeModal;el.querySelectorAll('[data-forget]').forEach(b=>b.onclick=async()=>{const {error}=await SB.from('text_senders').delete().eq('key',b.dataset.forget);if(error){fail(error);return;}await loadText();if(D.text_senders.length)textSenders();else closeModal();});});}

// ---------- in chat: a take shows as a card with its photo ----------
function takeCard(id){const t=byId('snowman_takes',id);if(!t)return '';const pic=snowPic(t);
 return `<div class="tx"><b>⛄ ${esc(snowName(t))} got the snowman</b> <span class="small muted">${esc(snowDate(t.taken_at))}</span>${t.note?`<br>${bodyHtml(t.note)}`:''}</div>${pic?`<img class="gif snowshot" src="${esc(pic)}" alt="The snowman at ${esc(snowName(t))}" loading="lazy">`:''}<button class="b sm" data-snowgo style="margin-top:6px">See the timers</button>`;}

// ---------- sample game for the demo ----------
function snowPicDemo(n){const sky=['#16233d','#1b1a3a','#14303a','#251a38','#1a2a2a','#2a1d2c'][n%6];let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><rect width="640" height="420" fill="${sky}"/>`;
 for(let i=0;i<40;i++)s+=`<circle cx="${(i*97+n*53)%640}" cy="${(i*61+n*31)%330}" r="${1+i%3}" fill="#fff" opacity=".6"/>`;
 const hx=30+n*17%60;s+=`<path d="M${hx} 330V190l130-90 130 90v140z" fill="#0b0810"/><rect x="${hx+40}" y="215" width="50" height="44" fill="#ffc861"/><rect x="${hx+170}" y="215" width="50" height="44" fill="#ffc861"/><path d="M0 330q320-34 640 0v90H0z" fill="#dfeaf4"/>`;
 const x=400+n*23%90;s+=`<g fill="#fff"><circle cx="${x}" cy="312" r="62"/><circle cx="${x}" cy="222" r="46"/><circle cx="${x}" cy="150" r="35"/></g><rect x="${x-38}" y="112" width="76" height="9" rx="4" fill="#111"/><rect x="${x-25}" y="66" width="50" height="50" fill="#111"/><rect x="${x-25}" y="100" width="50" height="9" fill="#d33"/><circle cx="${x-12}" cy="144" r="4"/><circle cx="${x+12}" cy="144" r="4"/><path d="M${x} 152l34 7-34 6z" fill="#ff7a1a"/><path d="M${x-36} 180q36 20 72 0v14q-36 20-72 0z" fill="#d33"/><circle cx="${x}" cy="215" r="4"/><circle cx="${x}" cy="236" r="4"/><path d="M${x-44} 215l-46-34M${x+44} 215l46-38" stroke="#5b3d22" stroke-width="7"/>`;
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s+'</svg>');}
function seedSnow(){const h=36e5,ends=NOW.getMonth()===11?new Date(NOW.getFullYear()+1,0,1):new Date(+NOW+8*24*h);
 D.channels.push({id:SNOW_CHANNEL,name:'snowman-heist',about:'Steals, sightings and trash talk',sort:4});
 D.snowman_games=[{id:'sg1',title:'The Great Snowman Heist',starts_at:new Date(+NOW-12*24*h).toISOString(),ends_at:ends.toISOString(),prize:'Dinner for the household, on the block',created_by:'me'}];
 const far=blurArea(HOUSES[40],5);
 [['h0',286,'It begins.'],['h9',231,'Left the porch light on, amateurs.'],['h4',170,'The kids named him Gary.'],['h0',122,'Gary is home.'],[null,75,'We are not even on the app and we got him.'],['h9',41,'He plays drums now.'],['h12',17.4,'He haunts the Hollow now.']].forEach(([home,ago,note],i)=>{
  const at=new Date(+NOW-ago*h).toISOString(),by=home?byId('homes',home).member_id:'m9';
  D.snowman_takes.push({id:'st'+i,game_id:'sg1',home_id:home,holder_name:home?null:'The Garcias',...(home?{lat:null,lon:null,radius_m:null}:{lat:far.lat,lon:far.lon,radius_m:far.radius_m}),taken_at:at,note,path:snowPicDemo(i),reported_by:by,created_at:at});
  D.messages.push({id:'sm'+i,channel:SNOW_CHANNEL,author:by,body:'⛄ Snowman update',mentions:[],take_id:'st'+i,created_at:at});});}
