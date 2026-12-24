// ---------- sheet & modal ----------
function sheet(title,html,after,keep){if(!keep)SHEET={kind:'other'};$('#shTitle').textContent=title;$('#shBody').innerHTML=html;$('#sheet').classList.add('on');$('#shBody').scrollTop=0;after&&after($('#shBody'));}
function closeSheet(){$('#sheet').classList.remove('on');SHEET=null;}
function modal(html,after){$('#modal .box').innerHTML=html;$('#modal').classList.add('on');after&&after($('#modal .box'));}
function closeModal(){$('#modal').classList.remove('on');}
let SHEET=null; // {kind:'home',id,tab}
const statusPill=s=>`<span class="pill s-${s||'maybe'}">${esc(STATUS[s]||STATUS.maybe)}</span>`;
const featChips=f=>(f||[]).length?`<div class="chips">${f.map(k=>`<span class="chip">${esc(FL[k]||k)}</span>`).join('')}</div>`:'';
const needMe=()=>{if(!ME){toast('Join first to do that');return false;}return true;};

// ---------- homes list ----------
const HL={q:'',sort:'status',feat:''};
function renderHomes(){
 const el=$('#vHomes');if(!el.dataset.init){el.dataset.init=1;
  el.innerHTML=`<div class="scrollv"><div class="wrap"><div class="toolbar"><input id="hQ" placeholder="Search names, themes, streets" aria-label="Search homes">
  <select id="hSort" aria-label="Sort"><option value="status">Decorating first</option><option value="busy">Busiest last year</option><option value="name">Name</option><option value="new">Recently updated</option></select>
  <select id="hFeat" aria-label="Feature"><option value="">Any feature</option>${FEATURES.map(([k,l])=>`<option value="${k}">${esc(l)}</option>`).join('')}</select>
  <span class="sp" style="flex:1"></span><button class="b p" id="hMine">My home</button></div><div class="grid" id="hGrid"></div></div></div>`;
  $('#hQ').oninput=e=>{HL.q=e.target.value.toLowerCase();renderHomes();};$('#hSort').onchange=e=>{HL.sort=e.target.value;renderHomes();};$('#hFeat').onchange=e=>{HL.feat=e.target.value;renderHomes();};
  $('#hMine').onclick=()=>{const h=myHome();h?openHome(h.id):editHome();};
  $('#hGrid').onclick=e=>{const c=e.target.closest('[data-h]');if(c)openHome(c.dataset.h);};}
 const so={yes:0,maybe:1,no:2};
 let hs=D.homes.filter(h=>!HL.q||[h.name,h.theme,showAddr(h),h.about].join(' ').toLowerCase().includes(HL.q)).filter(h=>!HL.feat||(h.features||[]).includes(HL.feat));
 const busy=h=>{const s=D.seasons.find(x=>x.home_id===h.id&&x.year===LAST_YEAR);return s?(+s.tot_count||0):-1;};
 hs.sort(HL.sort==='name'?(a,b)=>a.name.localeCompare(b.name):HL.sort==='busy'?(a,b)=>busy(b)-busy(a):HL.sort==='new'?(a,b)=>String(b.updated_at||'').localeCompare(a.updated_at||''):(a,b)=>(so[a.status]??1)-(so[b.status]??1)||a.name.localeCompare(b.name));
 $('#hGrid').innerHTML=hs.length?hs.map(h=>{const ph=photosOf(h.id)[0],ls=lastSeason(h.id);
  return `<button class="hc" data-h="${esc(h.id)}">${ph?`<img src="${esc(photoSrc(ph))}" alt="">`:''}<div class="in"><h3>${esc(h.name)}</h3>${statusPill(h.status)}
  <div class="meta">${h.theme?esc(h.theme)+' · ':''}${h.mode==='area'?'General area':esc(showAddr(h)||'House shown on map')}${ls?`<br>${ls.year}: ${esc(TURNOUT[ls.intensity]?.[0]||'')} turnout${ls.tot_count?`, about ${(+ls.tot_count).toLocaleString()} kids`:''}${ls.rained?', rained':''}`:''}</div>
  ${featChips((h.features||[]).slice(0,5))}</div></button>`;}).join(''):`<p class="muted">No homes match.</p>`;
}

// ---------- one home ----------
function openHome(id,tab){const h=byId('homes',id);if(!h)return;SHEET={kind:'home',id,tab:tab||SHEET?.tab||'about'};if(SHEET.id!==id)SHEET.tab='about';
 const mine=ME&&h.member_id===ME.id,T=SHEET.tab;
 const tabs=[['about','About'],['years','Past years'],['photos','Photos'],['chat','Chat'],['links','Links']];
 let body=`<div class="tabs2">${tabs.map(([k,l])=>`<button data-t="${k}" class="${k===T?'on':''}">${l}${k==='chat'?` (${D.messages.filter(m=>m.home_id===id).length})`:''}</button>`).join('')}</div>`;
 if(T==='about'){const ph=photosOf(id)[0];
  body+=`${ph?`<div class="photos" style="grid-template-columns:1fr;margin-bottom:12px"><img src="${esc(photoSrc(ph))}" alt=""></div>`:''}
  <p>${statusPill(h.status)} <span class="muted">in ${NEXT_YEAR}</span></p>${h.theme?`<h3 style="font-size:20px;margin:8px 0">${esc(h.theme)}</h3>`:''}
  ${h.about?`<p style="white-space:pre-wrap">${esc(h.about)}</p>`:''}${featChips(h.features)}
  <p class="muted small">${h.mode==='area'?`Shared a general area (about ${h.houses||5} houses), not an exact address.`:(showAddr(h)?esc(showAddr(h))+' <span class="muted">· street number visible only to you and admins</span>':'Exact house shown on the map. Street numbers are private.')}<br>Neighbor: ${esc(memberName(h.member_id))}</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="b" data-a="fly">Show on map</button>${mine||isAdmin()?`<button class="b p" data-a="edit">Edit${mine?' my home':''}</button>`:''}${isAdmin()&&!mine?`<button class="b ghost" data-a="rm">Remove</button>`:''}</div>`;}
 if(T==='years'){const ss=seasonsOf(id);
  body+=ss.length?`<div class="yrs">${ss.map(s=>`<div class="yr"><div class="y">${s.year}</div><div><div>${esc(TURNOUT[s.intensity]?.[0]||'?')} turnout${s.rained?' · rained':''}</div><div class="bar"><i style="width:${(TURNOUT[s.intensity]?.[1]||0)/3*100}%"></i></div>
   ${featChips(s.features)}${s.notes?`<div class="small muted" style="white-space:pre-wrap">${esc(s.notes)}</div>`:''}</div><div style="text-align:right"><b style="font-size:20px">${s.tot_count?(+s.tot_count).toLocaleString():'?'}</b><div class="small muted">kids</div></div></div>`).join('')}</div>`:`<p class="muted">No past years logged yet.</p>`;
  if(mine)body+=`<p><button class="b p" data-a="edit-years">Add or edit years</button></p>`;}
 if(T==='photos'){const ps=photosOf(id);
  body+=ps.length?`<div class="photos">${ps.map(p=>`<figure><img src="${esc(photoSrc(p))}" alt="${esc(p.caption||'')}"><figcaption>${p.year?p.year+' · ':''}${esc(p.caption||'')}</figcaption>${mine||isAdmin()?`<button class="b sm del" data-del="${esc(p.id)}">Delete</button>`:''}</figure>`).join('')}</div>`:`<p class="muted">No photos yet.</p>`;
  if(mine)body+=`<p><button class="b p" data-a="edit-photos">Add photos</button></p>`;}
 if(T==='chat'){body+=`<div id="hMsgs"></div><div class="compose" id="hComp" style="padding:10px 0;border:0"></div>`;}
 if(T==='links'){body+=linksPanel(id);}
 sheet(h.name,body,el=>{
  el.querySelector('.tabs2').onclick=e=>{const b=e.target.closest('[data-t]');if(b){SHEET.tab=b.dataset.t;openHome(id,b.dataset.t);}};
  el.onclick=async e=>{const a=e.target.closest('[data-a]')?.dataset.a,d=e.target.closest('[data-del]')?.dataset.del;
   if(a==='fly'){go('map');flyToHome(h);if(narrow())closeSheet();}
   if(a==='edit')editHome(h.id);if(a==='edit-years')editHome(h.id,2);if(a==='edit-photos')editHome(h.id,3);
   if(a==='rm'){if(await confirmBox(`Remove ${h.name} from the map? Their chat messages stay.`)){Store.del('homes',h.id).then(closeSheet,fail);}}
   if(d){const p=byId('photos',d);if(p&&await confirmBox('Delete this photo?'))delPhoto(p).then(()=>openHome(id,'photos'),fail);}
   const lk=e.target.closest('[data-unlink]');if(lk){Store.del('links',lk.dataset.unlink).then(()=>openHome(id,'links'),fail);}
   const op=e.target.closest('[data-open]');if(op)openHome(op.dataset.open);};
  if(T==='chat'){drawMsgs($('#hMsgs'),D.messages.filter(m=>m.home_id===id&&!m.parent_id),{home:true});composer($('#hComp'),{placeholder:`Say something about ${h.name}'s decorations`,where:{home_id:id}});}
  if(T==='links')wireLinkForm(el,id,()=>openHome(id,'links'));},true);
}
const narrow=()=>matchMedia('(max-width:800px)').matches;
function confirmBox(q){return new Promise(r=>modal(`<p style="font-size:18px">${esc(q)}</p><div class="navrow"><button class="b" data-n>Cancel</button><button class="b p" data-y>Yes</button></div>`,el=>{el.querySelector('[data-n]').onclick=()=>{closeModal();r(false);};el.querySelector('[data-y]').onclick=()=>{closeModal();r(true);};}));}

// ---------- add / edit a home ----------
function editHome(id,step){
 if(!needMe())return;
 const h=id?byId('homes',id):myHome();
 const W={step:step||0,v:h?{...h,features:[...(h.features||[])]}:{name:ME.name?`${ME.name}'s place`:'',mode:'exact',status:'yes',features:[],theme:'',about:''},loc:h&&h.lat!=null?{mode:h.mode,lat:h.lat,lon:h.lon,radius_m:h.radius_m,address:addrOf(h),houses:h.houses}:null};
 const steps=['Where you live','This year','Past years','Photos'];
 function draw(){
  let b=`<div class="steps">${steps.map((s,i)=>`<button data-s="${i}" class="${i===W.step?'on':''}">${i+1}. ${s}</button>`).join('')}</div>`;
  if(W.step===0)b+=`<label class="f"><span>Name on the map (a family name or a fun name works)</span><input id="eName" value="${esc(W.v.name)}" placeholder="The Garcias" maxlength="60"></label>
   <div class="f"><span class="muted small">How much do you want to share?</span><div class="seg" id="eMode" style="display:flex;margin-top:4px"><button data-m="exact" class="${W.v.mode==='exact'?'on':''}">Exact address</button><button data-m="area" class="${W.v.mode==='area'?'on':''}">Just my area</button></div></div>
   <div id="eExact" ${W.v.mode==='exact'?'':'hidden'}><label class="f"><span>Type your address, or tap your house on the map</span><input id="eAddr" list="addrList" value="${esc(W.loc?.address||'')}" placeholder="Start typing a street number" autocomplete="off"></label></div>
   <div id="eArea" ${W.v.mode==='area'?'':'hidden'}><p class="small muted" style="margin:8px 0">Tap near your house. We save a circle that covers your house and the houses around it, never the spot you tapped.</p>
    <div class="seg" id="eK" style="margin-bottom:8px">${[5,9,15].map(k=>`<button data-k="${k}" class="${(W.loc?.houses||5)===k?'on':''}">~${k} houses</button>`).join('')}</div></div>
   <div class="minimap" id="eMap"></div><p class="small" id="eLocMsg">${W.loc?locText(W.loc):'<span class="muted">Nothing picked yet.</span>'}</p>`;
  if(W.step===1)b+=`<div class="f"><span class="muted small">Are you decorating for Halloween ${NEXT_YEAR}?</span><div class="seg" id="eStat" style="display:flex;margin-top:4px">${Object.entries(STATUS).map(([k,l])=>`<button data-v="${k}" class="${W.v.status===k?'on':''}">${l}</button>`).join('')}</div></div>
   <label class="f"><span>Theme or idea (optional)</span><input id="eTheme" value="${esc(W.v.theme||'')}" placeholder="Mad scientist lab" maxlength="80"></label>
   <div class="f"><span class="muted small">What will you have? Tick all that apply</span><div class="checks" id="eFeat" style="margin-top:6px">${FEATURES.map(([k,l])=>`<label><input type="checkbox" value="${k}" ${W.v.features.includes(k)?'checked':''}>${esc(l)}</label>`).join('')}</div></div>
   <label class="f"><span>Anything else neighbors should know</span><textarea id="eAbout" maxlength="1500" placeholder="Starting at 5:30. Fog machine on the driveway, please keep little ones on the sidewalk side.">${esc(W.v.about||'')}</textarea></label>`;
  if(W.step===2)b+=yearsEditor();
  if(W.step===3)b+=photosEditor();
  b+=`<div class="navrow"><button class="b" id="eBack" ${W.step?'':'hidden'}>Back</button><span></span>${W.step<3?`<button class="b p" id="eNext">${W.step===0&&!h?'Save and continue':'Save and next'}</button>`:`<button class="b p" id="eDone">Done</button>`}</div>`;
  sheet(h?'Edit '+h.name:'Add your home',b,wire);}
 const locText=l=>l.mode==='area'?`Saving a general area about ${Math.round(l.radius_m*2)} m across, covering ~${l.houses||5} houses.`:`Saving <b>${esc(l.address||'this house')}</b>.`;
 const homeId=()=>(id&&byId('homes',id))?id:(myHome()||{}).id;
 function yearsEditor(){const hid=homeId();if(!hid)return '<p class="muted">Save step 1 first.</p>';const ss=seasonsOf(hid);
  return `<p class="muted small">Log past Halloweens. It helps everyone plan candy, parking and timing.</p>
  ${ss.map(s=>`<div class="yr" style="margin-bottom:8px"><div class="y">${s.year}</div><div>${esc(TURNOUT[s.intensity]?.[0]||'')} turnout${s.rained?' · rained':''}${s.tot_count?` · ~${(+s.tot_count).toLocaleString()} kids`:''}<div class="small muted">${(s.features||[]).map(k=>esc(FL[k]||k)).join(', ')}</div></div><button class="b sm" data-ydel="${esc(s.id)}">Remove</button></div>`).join('')}
  <div class="card" style="margin-top:10px"><h3 style="font-size:18px">Add a year</h3>
  <label class="f"><span>Year</span><select id="yYear">${PAST_YEARS.filter(y=>!ss.some(s=>s.year===y)).map(y=>`<option>${y}</option>`).join('')}</select></label>
  <div class="f"><span class="muted small">How busy was it?</span><div class="seg" id="yInt" style="display:flex;margin-top:4px">${Object.entries(TURNOUT).map(([k,[l]])=>`<button data-v="${k}" class="${k==='medium'?'on':''}">${l}</button>`).join('')}</div></div>
  <label class="f"><span>About how many trick-or-treaters?</span><input id="yTot" type="number" min="0" max="20000" inputmode="numeric" placeholder="350"></label>
  <label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="yRain" style="width:20px;height:20px;accent-color:var(--pump)"> It rained</label>
  <div class="f"><span class="muted small">What did you have that year?</span><div class="checks" id="yFeat" style="margin-top:6px">${FEATURES.map(([k,l])=>`<label><input type="checkbox" value="${k}">${esc(l)}</label>`).join('')}</div></div>
  <label class="f"><span>Notes</span><textarea id="yNotes" placeholder="Ran out of candy by 7:45. Fire truck came at 6:30."></textarea></label>
  <button class="b p" id="yAdd">Add year</button></div>`;}
 function photosEditor(){const hid=homeId();if(!hid)return '<p class="muted">Save step 1 first.</p>';const ps=photosOf(hid);
  return `<p class="muted small">Photos of past setups help neighbors get ideas. They are only visible to people in the neighborhood.</p>
  <div class="photos" style="margin-bottom:12px">${ps.map(p=>`<figure><img src="${esc(photoSrc(p))}" alt=""><figcaption>${p.year||''} ${esc(p.caption||'')}</figcaption><button class="b sm del" data-pdel="${esc(p.id)}">Delete</button></figure>`).join('')}</div>
  <div class="card"><label class="f"><span>Year</span><select id="pYear">${[NEXT_YEAR,...PAST_YEARS].map(y=>`<option ${y===LAST_YEAR?'selected':''}>${y}</option>`).join('')}</select></label>
  <label class="f"><span>Caption (optional)</span><input id="pCap" maxlength="120" placeholder="Fog graveyard, front yard"></label>
  <label class="b p" style="display:inline-flex;align-items:center">Choose photos<input type="file" id="pFile" accept="image/*" multiple hidden></label> <span id="pMsg" class="muted small"></span></div>`;}
 async function saveStep(){
  if(W.step===0){const name=$('#eName').value.trim();if(!name){toast('Add a name for the map');return false;}if(!W.loc){toast('Pick your house or area on the map');return false;}
   const row={name,mode:W.loc.mode,address:W.loc.mode==='exact'?(W.loc.address||null):null,lat:W.loc.lat,lon:W.loc.lon,radius_m:W.loc.radius_m||null,houses:W.loc.mode==='area'?(W.loc.houses||5):null,updated_at:new Date().toISOString()};
   const addr=row.address;if(LIVE)delete row.address;
   let hid=homeId();if(hid)await Store.upd('homes',hid,row);else{const r=await Store.ins('homes',{...row,member_id:ME.id,status:'yes',features:[]});id=hid=r.id;}
   if(LIVE){const q=addr?SB.from('home_addresses').upsert({home_id:hid,address:addr}):SB.from('home_addresses').delete().eq('home_id',hid);const {error}=await q;if(error)throw error;if(addr)ADDR[hid]=addr;else delete ADDR[hid];changed('homes');}
   W.v.name=name;return true;}
  if(W.step===1){const hid=homeId();await Store.upd('homes',hid,{status:W.v.status,theme:$('#eTheme').value.trim(),about:$('#eAbout').value.trim(),features:$$('#eFeat input:checked').map(i=>i.value),updated_at:new Date().toISOString()});return true;}
  return true;}
 function wire(el){
  el.querySelector('.steps').onclick=async e=>{const b=e.target.closest('[data-s]');if(!b)return;const to=+b.dataset.s;if(to>0&&!homeId()){toast('Save step 1 first');return;}if(W.step<2&&to!==W.step){try{if(!(await saveStep()))return;}catch(er){fail(er);return;}}W.step=to;draw();};
  $('#eBack')&&($('#eBack').onclick=()=>{W.step--;draw();});
  $('#eNext')&&($('#eNext').onclick=async()=>{try{if(await saveStep()){W.step++;draw();}}catch(er){fail(er);}});
  $('#eDone')&&($('#eDone').onclick=()=>{const hid=homeId();toast('Saved');hid?openHome(hid,'about'):closeSheet();});
  if(W.step===0){const pk=picker($('#eMap'),W.loc||{mode:W.v.mode},l=>{W.loc=l;$('#eLocMsg').innerHTML=l?locText(l):'<span class="muted">Nothing picked yet.</span>';if(l&&l.mode==='exact')$('#eAddr').value=l.address||'';});
   $('#eMode').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;W.v.mode=b.dataset.m;$$('#eMode button').forEach(x=>x.classList.toggle('on',x===b));$('#eExact').hidden=W.v.mode!=='exact';$('#eArea').hidden=W.v.mode!=='area';W.loc=null;pk.setMode(W.v.mode);};
   $('#eK').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;pk.setK(+b.dataset.k);$$('#eK button').forEach(x=>x.classList.toggle('on',x===b));toast('Tap the map again to redraw your area');};
   $('#eAddr').onchange=e=>{const a=GEO.addr.find(x=>x[0].toLowerCase()===e.target.value.trim().toLowerCase());if(a)pk.pickAddr(a);else toast('Pick an address from the list, or tap your house');};}
  if(W.step===1){$('#eStat').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;W.v.status=b.dataset.v;$$('#eStat button').forEach(x=>x.classList.toggle('on',x===b));};}
  if(W.step===2&&$('#yAdd')){let int='medium';$('#yInt').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;int=b.dataset.v;$$('#yInt button').forEach(x=>x.classList.toggle('on',x===b));};
   $('#yAdd').onclick=()=>{const y=+$('#yYear').value;if(!y)return;Store.ins('seasons',{home_id:homeId(),year:y,intensity:int,rained:$('#yRain').checked,tot_count:$('#yTot').value?Math.max(0,+$('#yTot').value):null,features:$$('#yFeat input:checked').map(i=>i.value),notes:$('#yNotes').value.trim()}).then(()=>{toast(y+' added');draw();},fail);};
   el.querySelectorAll('[data-ydel]').forEach(b=>b.onclick=()=>Store.del('seasons',b.dataset.ydel).then(draw,fail));}
  if(W.step===3&&$('#pFile')){$('#pFile').onchange=async e=>{const fs=[...e.target.files];for(const [i,f] of fs.entries()){$('#pMsg').textContent=`Uploading ${i+1} of ${fs.length}…`;try{await addPhoto(f,homeId(),+$('#pYear').value,$('#pCap').value.trim());}catch(er){fail(er);}}draw();};
   el.querySelectorAll('[data-pdel]').forEach(b=>b.onclick=()=>{const p=byId('photos',b.dataset.pdel);p&&delPhoto(p).then(draw,fail);});}}
 draw();
}

// ---------- chat ----------
// Owner only: remove someone for breaking the rules, and take down their messages.
async function removeMember(id){const nm=memberName(id);if(!(await confirmBox(`Remove ${nm} from the neighborhood and delete all their messages? Their home comes off the map. They'd need a new invite and your approval to come back.`)))return;
 try{for(const m of D.messages.filter(x=>x.author===id))await Store.del('messages',m.id);await Store.del('members',id);if(!LIVE){const h=homeOfMember(id);if(h)await Store.del('homes',h.id);}toast(nm+' removed');}catch(e){fail(e);}}
// ---------- sign-ups ----------
function renderEvents(){const el=$('#vEvents');
 const evs=[...D.events].sort((a,b)=>String(a.starts_at||'9').localeCompare(b.starts_at||'9'));
 el.innerHTML=`<div class="scrollv"><div class="wrap"><div class="toolbar"><div style="flex:1"><h2 style="font-size:28px">Sign-ups for ${NEXT_YEAR}</h2><p class="muted" style="margin:4px 0 0">Parties, volunteer jobs and things to bring. Tap a slot to put your name down.</p></div><button class="b p" id="evNew">New sign-up</button></div>
 <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(360px,100%),1fr))">${evs.map(ev=>{const host=ev.home_id&&byId('homes',ev.home_id);
  return `<div class="ev"><h3>${esc(ev.title)}</h3><div class="when">${esc(fmtWhen(ev.starts_at))}</div><div class="muted small">${esc(ev.place||'')}${host?` · hosted by ${esc(host.name)}`:''}</div>${ev.details?`<p style="white-space:pre-wrap">${esc(ev.details)}</p>`:''}
  ${(ev.slots||[]).map(s=>{const su=D.signups.filter(x=>x.event_id===ev.id&&x.slot===s.label),mine=ME&&su.find(x=>x.member_id===ME.id),full=s.need&&su.length>=s.need;
   return `<div class="slot"><div><b>${esc(s.label)}</b> <span class="muted small">${su.length}${s.need?' of '+s.need:''}</span><div class="who">${su.map(x=>esc(memberName(x.member_id))).join(', ')||'Nobody yet'}</div><div class="bar" style="max-width:220px"><i style="width:${s.need?Math.min(100,su.length/s.need*100):su.length?100:0}%"></i></div></div>
   ${mine?`<button class="b sm" data-leave="${esc(mine.id)}">Leave</button>`:`<button class="b sm ${full?'':'p'}" data-join="${esc(ev.id)}" data-slot="${esc(s.label)}" ${full?'disabled':''}>${full?'Full':'Sign up'}</button>`}</div>`;}).join('')}
  ${ME&&(ev.created_by===ME.id||isAdmin())?`<p style="margin:10px 0 0"><button class="b sm ghost" data-evdel="${esc(ev.id)}">Delete sign-up</button></p>`:''}</div>`;}).join('')||'<p class="muted">No sign-ups yet.</p>'}</div></div></div>`;
 el.onclick=async e=>{const j=e.target.closest('[data-join]'),l=e.target.closest('[data-leave]'),d=e.target.closest('[data-evdel]');
  if(e.target.id==='evNew')newEvent();
  if(j&&needMe())Store.ins('signups',{event_id:j.dataset.join,slot:j.dataset.slot,member_id:ME.id}).catch(fail);
  if(l)Store.del('signups',l.dataset.leave).catch(fail);
  if(d&&await confirmBox('Delete this sign-up and everyone on it?'))Store.del('events',d.dataset.evdel).catch(fail);};
}
function newEvent(){if(!needMe())return;const mh=myHome();
 sheet('New sign-up',`<label class="f"><span>What is it?</span><input id="nT" placeholder="Block party on E Lester Ave" maxlength="100"></label>
 <label class="f"><span>When</span><input id="nW" type="datetime-local" value="${NEXT_YEAR}-10-31T17:00"></label>
 <label class="f"><span>Where</span><input id="nP" placeholder="Corner of Lester and Colfax" maxlength="120"></label>
 ${mh?`<label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="nH" style="width:20px;height:20px;accent-color:var(--pump)"> Hosted at ${esc(mh.name)}</label>`:''}
 <label class="f"><span>Details</span><textarea id="nD"></textarea></label>
 <label class="f"><span>Slots, one per line. Add "x3" for how many people you need</span><textarea id="nS">Grill x2\nCandy table x4\nTraffic cones and safety x3\nCleanup x4</textarea></label>
 <button class="b p" id="nGo">Post sign-up</button>`,()=>{$('#nGo').onclick=()=>{const t=$('#nT').value.trim();if(!t){toast('Give it a name');return;}
  const slots=$('#nS').value.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>{const m=s.match(/^(.*?)\s*[x×]\s*(\d+)$/i);return m?{label:m[1].trim(),need:+m[2]}:{label:s,need:null};});
  Store.ins('events',{title:t,starts_at:$('#nW').value?new Date($('#nW').value).toISOString():null,place:$('#nP').value.trim(),details:$('#nD').value.trim(),slots,home_id:$('#nH')?.checked?mh.id:null,created_by:ME.id}).then(()=>{closeSheet();go('events');},fail);};});}

// ---------- invites ----------
const INV_DAYS=[[7,'1 week'],[30,'1 month'],[90,'3 months'],[null,'No end date']],INV_USES=[[1,'1 person'],[10,'10 people'],[50,'50 people'],[null,'No limit']];
async function myInvites(){if(!LIVE)return D.invites.filter(v=>v.active);const {data}=await SB.from('invites').select('*').eq('active',true).order('created_at',{ascending:false});return data||[];}
const invState=v=>{if(v.expires_at&&new Date(v.expires_at)<new Date())return 'expired';if(v.max_uses&&v.uses>=v.max_uses)return 'used up';return `${v.uses||0}${v.max_uses?' of '+v.max_uses:''} joined${v.expires_at?' · ends '+new Date(v.expires_at).toLocaleDateString([],{month:'short',day:'numeric'}):''}`;};
async function inviteBox(){if(!needMe())return;const list=await myInvites();
 modal(`<h2 style="font-size:26px;margin-bottom:6px">Invite neighbors</h2><p class="muted" style="margin-top:0">New people wait for an admin to approve them before they see anything. Shorter, smaller invites are safer: a flyer QR can travel further than you think.</p>
 <label class="f"><span>Works for</span><select id="iDays">${INV_DAYS.map(([v,l],i)=>`<option value="${v??''}" ${i===1?'selected':''}>${l}</option>`).join('')}</select></label>
 <label class="f"><span>How many people can join with it</span><select id="iUses">${INV_USES.map(([v,l],i)=>`<option value="${v??''}" ${i===1?'selected':''}>${l}</option>`).join('')}</select></label>
 <label class="f"><span>Who it's for (only you and admins see this)</span><input id="iNote" maxlength="80" placeholder="Flyer for Lester Ave"></label>
 <button class="b p" id="iMake">Make invite</button>
 ${list.length?`<h3 style="font-size:16px;margin:18px 0 4px">Open invites</h3>${list.map(v=>`<div class="conn"><span><b>${esc(v.code)}</b> ${esc(v.note||'')}<br><span class="small muted">${esc(invState(v))}</span></span><button class="b sm" data-show="${esc(v.code)}">Show</button><button class="b sm ghost" data-cancel="${esc(v.code)}">Cancel</button></div>`).join('')}`:''}
 <div class="navrow"><span></span><button class="b" id="iClose">Close</button></div>`,el=>{
  $('#iClose').onclick=closeModal;
  $('#iMake').onclick=async()=>{const days=$('#iDays').value?+$('#iDays').value:null,uses=$('#iUses').value?+$('#iUses').value:null,note=$('#iNote').value.trim()||null;let code;
   if(LIVE){const {data,error}=await SB.rpc('create_invite',{note,days,max_uses:uses});if(error){fail(error);return;}code=data;}
   else{code=Math.random().toString(36).slice(2,12).toUpperCase();D.invites.unshift({code,note,uses:0,max_uses:uses,expires_at:days?new Date(Date.now()+days*864e5).toISOString():null,active:true,created_by:ME.id});saveDemo();}
   showInvite(code);};
  el.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>showInvite(b.dataset.show));
  el.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{const c=b.dataset.cancel;if(LIVE){const {error}=await SB.from('invites').update({active:false}).eq('code',c);if(error){fail(error);return;}}else{const v=D.invites.find(x=>x.code===c);if(v)v.active=false;saveDemo();}toast('Invite cancelled. Its link and QR no longer work.');inviteBox();});});}
function showInvite(code){
 const link=location.origin+location.pathname+'?invite='+code;
 const msg=`You're invited to ${HOOD_NAME} Halloween! Neighbors are mapping who's decorating, swapping ideas and planning next year's party. Join here: ${link}`;
 let svg='';try{const q=qrcode(0,'M');q.addData(link);q.make();svg=q.createSvgTag({cellSize:4,margin:2,scalable:true});}catch(e){svg='<span style="color:#000">QR unavailable</span>';}
 modal(`<h2 style="font-size:26px;margin-bottom:6px">Invite ${esc(code)}</h2><p class="muted" style="margin-top:0">Print the QR on a flyer, or send the link by text or email. You can cancel it any time from Invite.</p>
 <div class="inv"><div class="qr">${svg}</div><div><label class="f"><span>Invite link</span><input id="iLink" readonly value="${esc(link)}"></label>
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="b p" id="iCopy">Copy link</button><a class="b" href="sms:?&body=${encodeURIComponent(msg)}">Text</a><a class="b" href="mailto:?subject=${encodeURIComponent(HOOD_NAME+' Halloween')}&body=${encodeURIComponent(msg)}">Email</a></div></div></div>
 <label class="f"><span>Message to send</span><textarea id="iMsg">${esc(msg)}</textarea></label><button class="b" id="iCopyMsg">Copy message</button> <button class="b" id="iFly">QR flyer</button>
 ${LIVE?'':'<p class="demo-note">This is the demo, so the link and code are examples. In your hosted version they really let people join.</p>'}
 <div class="navrow"><button class="b" id="iBack">All invites</button><button class="b" id="iClose">Close</button></div>`,()=>{
  const cp=(t,w)=>navigator.clipboard.writeText(t).then(()=>toast(w+' copied'),()=>toast('Select the text and copy it'));
  $('#iCopy').onclick=()=>cp(link,'Link');$('#iCopyMsg').onclick=()=>cp($('#iMsg').value,'Message');$('#iClose').onclick=closeModal;$('#iBack').onclick=inviteBox;$('#iFly').onclick=()=>{closeModal();flyer(link);};});}

// ---------- change log (admins) ----------
const OPW={INSERT:'added',UPDATE:'changed',DELETE:'deleted'},TBLW={members:'neighbor',homes:'home',home_addresses:'address',seasons:'past year',photos:'photo',links:'link',messages:'message',events:'sign-up',signups:'sign-up slot',invites:'invite',snowman_games:'snowman game',snowman_takes:'snowman post'};
function auditLabel(a){const r=a.new_row||a.old_row||{};return r.name||r.title||r.body||r.caption||(r.year?String(r.year):'')||r.slot||r.code||r.address||r.holder_name||r.note||'';}
async function changeLog(){if(!isAdmin())return;let rows;
 if(LIVE){const {data,error}=await SB.from('audit').select('*').order('at',{ascending:false}).limit(200);if(error){fail(error);return;}rows=data;}else rows=D.audit;
 sheet('Change log',`<p class="muted small">Every add, change and delete, newest first. Undo puts things back the way they were. Deleted photo files can't come back, only their entries.</p>
 ${rows.map(a=>`<div class="conn"><span><b>${esc(memberName(a.by_member))}</b> ${OPW[a.op]||a.op} a ${esc(TBLW[a.tbl]||a.tbl)}${auditLabel(a)?`: <span class="muted">${esc(String(auditLabel(a)).slice(0,60))}</span>`:''}<br><span class="small muted">${esc(fmtTime(a.at))}</span></span><button class="b sm" data-undo="${esc(a.id)}">Undo</button></div>`).join('')||'<p class="muted">Nothing yet.</p>'}`,el=>{
  el.querySelectorAll('[data-undo]').forEach(b=>b.onclick=async()=>{const id=+b.dataset.undo;
   if(LIVE){const {error}=await SB.rpc('undo_change',{change_id:id});if(error){fail(error);return;}location.reload();return;}
   const a=D.audit.find(x=>x.id===id);if(!a)return;const t=a.tbl;
   if(a.op==='INSERT')removeLocal(t,a.row_id);else if(a.op==='DELETE')D[t].push(a.old_row);else upsertLocal(t,a.old_row);
   D.audit=D.audit.filter(x=>x.id!==id);saveDemo();changed(t);toast('Undone');changeLog();});});}

// ---------- approvals ----------
const pending=()=>D.members.filter(m=>m.role==='pending');
function approvalsHtml(){const ps=pending().slice().sort((a,b)=>(!!a.nickname_only-!!b.nickname_only)||String(a.created_at).localeCompare(b.created_at));if(!isAdmin()||!ps.length)return '';
 return `<div class="card" style="border-color:var(--pump);margin-bottom:16px"><h3 style="font-size:18px">Waiting for approval (${ps.length})</h3><p class="small muted" style="margin:4px 0">Only approve people you can place in the neighborhood. Nickname-only requests are listed last.</p>
 ${ps.map(m=>`<div class="conn"><span><b>${esc(m.name||'(no name yet)')}</b><br>${m.nickname_only?' <span class="tag nick">Nickname only · no email</span>':''}<span class="small muted">${esc(m.note||'No note')} · asked ${esc(fmtTime(m.created_at))}</span></span><button class="b sm ${m.nickname_only?'':'p'}" data-approve="${esc(m.id)}">Approve</button><button class="b sm ghost" data-decline="${esc(m.id)}">Decline</button></div>`).join('')}</div>`;}
function wireApprovals(el,after){el.querySelectorAll('[data-approve]').forEach(b=>b.onclick=()=>Store.upd('members',b.dataset.approve,{role:'neighbor'}).then(()=>{toast('Approved');after();},fail));
 el.querySelectorAll('[data-decline]').forEach(b=>b.onclick=async()=>{if(await confirmBox('Decline this request? They will need a new invite to ask again.'))Store.del('members',b.dataset.decline).then(after,fail);});}
function navBadge(){const n=isAdmin()?pending().length:0;$('#navMe').textContent=n?`You (${n} waiting)`:'You';}

// ---------- me ----------
function meBox(){if(!ME)return;const h=myHome();
 const mem=D.members.filter(m=>m.role!=='pending').sort((a,b)=>a.name.localeCompare(b.name));
 sheet('You',`${approvalsHtml()}<label class="f"><span>Your name (shown in chat)</span><input id="meN" value="${esc(ME.name)}" maxlength="50"></label><button class="b" id="meSave">Save name</button>
 ${LIVE?`<label class="f" style="margin-top:14px"><span>Phone (optional, only the organizer and admins see it)</span><input id="meP" type="tel" maxlength="30" autocomplete="tel"></label><button class="b" id="mePS">Save phone</button>`:''}
 ${LIVE&&IS_ANON?`<div class="card" style="margin-top:16px;border-color:var(--pump)"><h3 style="font-size:18px">Keep your account safe</h3><p class="small" style="margin:6px 0">You joined with a nickname, so your account lives only on this device. Add an email and you can sign in anywhere. Neighbors still only see your nickname.</p><label class="f"><span>Email</span><input id="meE" type="email" autocomplete="email"></label><button class="b p" id="meES">Add email</button><p class="small muted" id="meEM"></p></div>`:''}
 <p style="margin-top:20px">${h?`Your home: <b>${esc(h.name)}</b> <button class="b sm" id="meHome">Edit</button>`:`<button class="b p" id="meHome">Add your home</button>`}</p>
 <p><button class="b" id="meInv">Invite settings</button> ${isAdmin()?'<button class="b" id="meLog">Change log</button>':''} ${LIVE?'<button class="b ghost" id="meOut">Sign out</button>':'<button class="b ghost" id="meReset">Reset demo</button>'}</p>
 <div class="card" style="margin-top:16px"><h3 style="font-size:18px">Your privacy</h3>
 <p class="small" style="margin:6px 0">Only approved neighbors can see anything here. They see your name, your home's name and spot on the map, what you're planning, your photos and your messages. Your street number shows only to you and the admins. Nobody sees your email. "Just my area" saves a blurred circle, never your house.</p>
 <button class="b sm ghost" id="meDel" style="border-color:var(--bad);color:var(--bad)">Delete my data</button></div>
 <h3 style="margin-top:24px;font-size:18px">Neighbors (${mem.length})</h3>${mem.map(m=>`<div class="conn"><span>${esc(m.name||'(no name)')} <span class="muted small">${esc(m.role)}${homeOfMember(m.id)?' · '+esc(homeOfMember(m.id).name):''}</span></span>
 ${ME.role==='owner'&&m.id!==ME.id?`<select data-role="${esc(m.id)}" style="width:auto;min-height:34px;padding:4px"><option ${m.role==='neighbor'?'selected':''}>neighbor</option><option ${m.role==='admin'?'selected':''}>admin</option></select>`:''}${isMod()&&m.id!==ME.id?`<button class="b sm ghost" data-mrm="${esc(m.id)}">Remove</button>`:''}</div>`).join('')}`,el=>{
  wireApprovals(el,meBox);
  $('#meSave').onclick=()=>{const n=$('#meN').value.trim();if(!n)return;Store.upd('members',ME.id,{name:n}).then(r=>{ME.name=r.name;toast('Saved');},fail);};
  if($('#meP')){myPhone().then(p=>{if($('#meP'))$('#meP').value=p;});$('#mePS').onclick=()=>savePhone($('#meP').value).then(()=>toast('Saved'),fail);}
  if($('#meES'))$('#meES').onclick=async()=>{const em=$('#meE').value.trim();if(!em)return;const {error}=await SB.auth.updateUser({email:em},{emailRedirectTo:location.origin+location.pathname});$('#meEM').textContent=error?'Could not add: '+error.message:'Check that inbox and tap the link to confirm. Then your account is saved.';};
  $('#meHome').onclick=()=>editHome();$('#meInv').onclick=inviteBox;$('#meLog')&&($('#meLog').onclick=changeLog);
  $('#meOut')&&($('#meOut').onclick=()=>SB.auth.signOut());
  $('#meReset')&&($('#meReset').onclick=async()=>{if(await confirmBox('Reset the demo back to the sample neighbors?')){try{localStorage.removeItem(DEMO_KEY);}catch(e){}location.reload();}});
  $('#meDel').onclick=deleteMe;
  el.querySelectorAll('[data-role]').forEach(s=>s.onchange=()=>Store.upd('members',s.dataset.role,{role:s.value}).then(()=>toast('Role changed'),fail));
  el.querySelectorAll('[data-mrm]').forEach(b=>b.onclick=()=>removeMember(b.dataset.mrm).then(meBox));});}
async function deleteMe(){
 if(!(await confirmBox('Delete everything you\'ve added: your home, past years, photos, messages, links and sign-ups, and your sign-in? This can\'t be undone.')))return;
 if(!LIVE){const h=myHome();if(h)await Store.del('homes',h.id);D.messages=D.messages.filter(m=>m.author!==ME.id);D.signups=D.signups.filter(x=>x.member_id!==ME.id);D.links=D.links.filter(l=>l.created_by!==ME.id);saveDemo();changed('homes');closeSheet();toast('Your demo data is deleted');return;}
 try{const {data:files}=await SB.storage.from('photos').list(ME.id,{limit:1000});if(files&&files.length){const {error}=await SB.storage.from('photos').remove(files.map(f=>ME.id+'/'+f.name));if(error)throw error;}
  const {error}=await SB.rpc('delete_me');if(error)throw error;await SB.auth.signOut();}catch(e){fail(e);}}

// ---------- rules & privacy (terms of use) ----------
function ownerName(){const o=D.members.find(m=>m.role==='owner');if(o&&ME&&o.id===ME.id)return 'you';return o&&o.name?o.name:'the owner';}
function termsHtml(){const org=esc(ownerName()),hood=esc(HOOD_NAME);return `
<p class="muted small" style="margin-top:0">${hood} Halloween is a private, volunteer-run space for neighbors. By using it you agree to these rules.</p>
<h3>Your information</h3>
<p>We take reasonable steps to protect what you share: only approved neighbors can see anything, you can join with just a nickname, your email and phone (both optional) are never shown to neighbors, your street number is visible only to you and the admins, and photos are kept private. No website can promise perfect security, so <b>please don't post private information</b>: phone numbers, when you'll be away, alarm or door codes, children's full names or schools, or anything you wouldn't want a stranger to see. You can delete your data any time from You &gt; Delete my data.</p>
<details class="tmore"><summary>How we protect your data, and what we can't promise</summary>
<p><b>What we do:</b></p>
<ul><li>You sign in with a one-time email code. There are no passwords to steal.</li>
<li>New neighbors join only with an invite, and the organizer approves each one before they can see anything.</li>
<li>The database itself decides who can see what, so even someone tinkering with the website can't read other people's information.</li>
<li>Your exact street number is visible only to you and the admins. You can share just a general area instead.</li>
<li>Photos are stored privately and shown only through short-lived links.</li>
<li>Phone numbers and emails in chat are hidden until tapped. Curse words are masked automatically.</li>
<li>If the organizer connects the neighborhood group text to the snowman game, only messages with a photo and the word "snowman" are copied here, to show who has it. The rest of the thread is never sent, and full phone numbers aren't saved.</li>
<li>All data travels encrypted. Changes are logged so mistakes or misuse can be undone.</li>
<li>You can delete everything you've shared at any time.</li></ul>
<p><b>What we can't promise:</b> this is a hobby project run by a volunteer neighbor, built on free and low-cost online services (Supabase for the database, GitHub for the website). It is not a company and has no security team. Data may be lost, exposed or stolen through a bug, a hack, a mistake, or a problem at one of those services, and the app may change or shut down at any time. We make <b>no guarantee or warranty</b> that your information will stay private, safe or available forever.</p>
<p>By using the app you accept that risk and agree that the organizer and volunteers aren't liable for any loss or harm from using it, to the fullest extent the law allows. The simplest protection is the one you control: <b>only share what you'd be OK with the whole neighborhood seeing.</b></p></details>
<h3>Be a good neighbor</h3>
<ul><li>Be kind. No bullying, harassment, insults, threats or personal attacks.</li>
<li>No racism, hate or discrimination based on race, ethnicity, religion, gender, sexual orientation, disability or age.</li>
<li>Nothing offensive: no sexual, violent or graphic content, and keep it family-friendly. Kids may be looking over a shoulder.</li>
<li>No spam, selling or advertising, and no political or religious campaigning.</li>
<li>Only post photos you took or have permission to share. Don't post photos of other people's children without their parents' OK.</li>
<li>Don't share other neighbors' information, and don't use anything here to bother someone off the app.</li>
<li>Nothing illegal or dangerous, and no impersonating anyone.</li></ul>
<h3>Moderation</h3>
<p>The organizer moderates the chat and may remove any post, photo or home, and may remove anyone's account, with or without warning, for breaking these rules or for anything that makes the space unwelcoming. Removed neighbors need a new invite and approval to return. If you see something wrong, tell the organizer directly.</p>
<h3>The fine print</h3>
<p>This is a neighborly tool, not a business. It's offered as-is, without guarantees (see “How we protect your data” above). Decorations, parties and events are organized by the neighbors who post them; you take part at your own risk and are responsible for what you post. These rules may change; we'll post in #general-chatter when they do.</p>`;}
function termsBox(gate){modal(`<h2 style="font-size:26px;margin-bottom:8px">Rules &amp; privacy</h2><div class="terms">${termsHtml()}</div>
 ${gate?`<label style="display:flex;gap:10px;align-items:center;min-height:44px;margin-top:8px"><input type="checkbox" id="tOk" style="width:22px;height:22px;accent-color:var(--pump)"> I agree to the rules</label><div class="navrow"><span></span><button class="b p" id="tGo" disabled>Continue</button></div>`:`<div class="navrow"><span class="muted small">${ME&&ME.agreed_at?'You agreed on '+esc(new Date(ME.agreed_at).toLocaleDateString()):''}</span><button class="b" id="tClose">Close</button></div>`}`,el=>{
  if(!gate){$('#tClose').onclick=closeModal;return;}
  $('#modal').dataset.locked='1';$('#tOk').onchange=e=>$('#tGo').disabled=!e.target.checked;
  $('#tGo').onclick=()=>Store.upd('members',ME.id,{agreed_at:new Date().toISOString()}).then(r=>{ME.agreed_at=r.agreed_at;delete $('#modal').dataset.locked;closeModal();},fail);});}

// ---------- share: one tap to text a link, or a QR flyer to print ----------
const FLYER_TEXT=()=>`This is our neighborhood's own little app. It's hyper-local, just for the homes in ${HOOD_NAME}. We use it to see who's decorating, plan Halloween events together, swap ideas and gear, and keep the spirit and happiness of the season going.`;
async function shareInvite(){ // reuse your newest open invite so flyers and texts share one link
 const ok=v=>v.active&&(!v.expires_at||new Date(v.expires_at)>new Date())&&(!v.max_uses||v.uses<v.max_uses);
 if(!LIVE){let v=D.invites.find(x=>ok(x)&&x.created_by===ME.id);if(!v){v={code:Math.random().toString(36).slice(2,12).toUpperCase(),note:'Shared link',uses:0,max_uses:50,expires_at:new Date(Date.now()+60*864e5).toISOString(),active:true,created_by:ME.id};D.invites.unshift(v);saveDemo();}return v;}
 const {data}=await SB.from('invites').select('*').eq('created_by',ME.id).eq('active',true).order('created_at',{ascending:false}).limit(10);
 let v=(data||[]).find(ok);if(v)return v;
 const {data:code,error}=await SB.rpc('create_invite',{note:'Shared link',days:60,max_uses:50});if(error)throw error;return {code,uses:0,max_uses:50,expires_at:new Date(Date.now()+60*864e5).toISOString()};}
const inviteLink=code=>location.origin+location.pathname+'?invite='+code;
const ICON={text:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H8l-4 4z"/></svg>',link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',qr:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v7M14 20h3"/></svg>',share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/></svg>'};
async function shareBox(){if(!needMe())return;let v;try{v=await shareInvite();}catch(e){fail(e);return;}
 const link=inviteLink(v.code),msg=`Hi neighbor! ${HOOD_NAME} has a little Halloween app just for our street: see who's decorating, plan events and team up. Join here: ${link}`;
 const canShare=!!navigator.share&&LIVE;
 modal(`<h2 style="font-size:28px;margin-bottom:4px">Share with a neighbor</h2><p class="muted" style="margin:0">Send a text, or put up a QR flyer. New people are approved before they see anything.</p>
 <div class="bigacts">
  <a class="b p" href="sms:?&body=${encodeURIComponent(msg)}">${ICON.text}<span>Send a text<small>Opens your messages with the link ready to go</small></span></a>
  ${canShare?`<button class="b" id="sShare">${ICON.share}<span>Share another way<small>WhatsApp, email, Nextdoor and more</small></span></button>`:''}
  <button class="b" id="sCopy">${ICON.link}<span>Copy the link<small>Paste it anywhere</small></span></button>
  <button class="b" id="sFly">${ICON.qr}<span>QR code flyer<small>Screenshot it or print it for doors and mailboxes</small></span></button>
 </div>
 <p class="small muted" style="word-break:break-all">${esc(link)}</p>
 ${LIVE?'':'<p class="demo-note">Demo: the link is an example. In your hosted version it really lets people join.</p>'}
 <div class="navrow"><button class="b ghost" id="sMore">Invite settings</button><button class="b" id="sClose">Close</button></div>`,()=>{
  $('#sClose').onclick=closeModal;$('#sMore').onclick=inviteBox;$('#sFly').onclick=()=>{closeModal();flyer(link);};
  $('#sCopy').onclick=()=>navigator.clipboard.writeText(link).then(()=>toast('Link copied'),()=>toast('Select the link above and copy it'));
  $('#sShare')&&($('#sShare').onclick=()=>navigator.share({title:HOOD_NAME+' Halloween',text:msg,url:link}).catch(()=>{}));});}
function flyer(link){let svg='';try{const q=qrcode(0,'Q');q.addData(link);q.make();svg=q.createSvgTag({cellSize:6,margin:0,scalable:true});}catch(e){}
 const art=`<svg viewBox="0 0 600 120" aria-hidden="true"><circle cx="575" cy="26" r="18" fill="#f3e6c4"/>${[[40,70],[150,60],[260,74],[370,62],[460,72]].map(([x,h],i)=>`<path d="M${x} 120V${120-h}l${45} -${30+i%2*8} ${45} ${30+i%2*8}V120z" fill="#2b2236"/><rect x="${x+22}" y="${128-h}" width="14" height="14" fill="#ff9a3c"/><rect x="${x+56}" y="${128-h}" width="14" height="14" fill="#ffd23f"/>`).join('')}${[70,190,300,420,540].map((x,i)=>`<ellipse cx="${x}" cy="112" rx="${12+i%3*3}" ry="${10+i%3*2}" fill="#ff7a1a"/>`).join('')}</svg>`;
 const el=$('#flyer');el.hidden=false;el.innerHTML=`<div class="fly-bar">${LIVE?'<button class="b p" id="fPrint">Print</button>':''}<button class="b" id="fClose">Close</button><span class="small" style="color:#fff">Tap any text to change it. Take a screenshot to save it${LIVE?', or print it':''}.</span></div>
 <div class="fly" id="flyCard"><div class="fly-top"><div class="k">${esc(HOOD_NAME)} · Halloween ${NEXT_YEAR}</div><h1>Hey, neighbor!</h1><div class="sub" contenteditable="true">Let's make Halloween on our street unforgettable.</div>${art}</div>
 <div class="fly-body"><div><p contenteditable="true">${esc(FLYER_TEXT())}</p>
 <ul><li>See who's decorating on a map of our street</li><li>Plan parties, block events and sign-ups</li><li>Share photos, ideas and lessons from last year</li><li>Share your exact house, or just your general area</li></ul></div>
 <div class="fly-qr"><div class="q">${svg}</div><b>Scan to join</b><small>${esc(link)}</small></div></div>
 <div class="fly-foot" contenteditable="true">Free and private. No ads, no selling. Run by neighbors, for neighbors.</div></div>`;
 $('#fClose').onclick=()=>{el.hidden=true;el.innerHTML='';};
 $('#fPrint')&&($('#fPrint').onclick=()=>{try{window.print();}catch(e){toast('Printing is off here. Take a screenshot instead.');}});
 el.onclick=e=>{if(e.target===el){el.hidden=true;el.innerHTML='';}};}

// ---------- channel requests: anyone can ask, only admins create. All channels are open to every neighbor. ----------
function chanReqHtml(){const reqs=D.channel_requests||[];const mine=ME?reqs.filter(r=>r.requested_by===ME.id&&r.status==='pending'):[];const open=isAdmin()?reqs.filter(r=>r.status==='pending'):[];
 return `<button id="cReq" class="reqbtn">+ Request a channel</button>
 ${open.length?`<h4>Channel requests (${open.length})</h4>${open.map(r=>`<div style="padding:6px 10px;font-size:14px"><b># ${esc(r.name)}</b> <span class="muted">from ${esc(memberName(r.requested_by))}</span>${r.about?`<div class="muted small">${esc(r.about)}</div>`:''}<div style="margin-top:4px"><button class="b sm p" data-creq-ok="${esc(r.id)}" style="display:inline-flex;width:auto">Create it</button> <button class="b sm ghost" data-creq-no="${esc(r.id)}" style="display:inline-flex;width:auto">Decline</button></div></div>`).join('')}`:''}
 ${!isAdmin()&&mine.length?`<p class="small muted" style="padding:0 10px">Waiting on an admin: ${mine.map(r=>'#'+esc(r.name)).join(', ')}</p>`:''}`;}
const slug=n=>n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);
function requestChannel(){if(!needMe())return;
 modal(`<h2 style="font-size:24px;margin-bottom:6px">Request a channel</h2><p class="muted" style="margin-top:0">Channels are open to every neighbor. There are no private channels or direct messages. An admin will look at your request.</p>
 <label class="f"><span>Channel name</span><input id="rqN" maxlength="40" placeholder="pumpkin-carving"></label>
 <label class="f"><span>What it's for</span><input id="rqA" maxlength="120" placeholder="Swapping carving templates and tools"></label>
 <div class="navrow"><button class="b" id="rqX">Cancel</button><button class="b p" id="rqGo">Send request</button></div>`,()=>{
  $('#rqX').onclick=closeModal;
  $('#rqGo').onclick=()=>{const n=slug($('#rqN').value);if(n.length<2){toast('Give the channel a name');return;}
   if(D.channels.some(c=>c.id===n||c.name===n)){toast('That channel already exists');return;}
   Store.ins('channel_requests',{name:n,about:$('#rqA').value.trim(),requested_by:ME.id,status:'pending'}).then(()=>{closeModal();toast('Request sent to the admins');},fail);};});}
async function approveChannel(id){const r=(D.channel_requests||[]).find(x=>x.id===id);if(!r)return;let cid=slug(r.name);if(byId('channels',cid))cid+='-'+Math.random().toString(36).slice(2,5);
 try{await Store.ins('channels',{id:cid,name:r.name,about:r.about||'',sort:Math.max(0,...D.channels.map(c=>c.sort||0))+1});await Store.upd('channel_requests',id,{status:'approved'});toast('#'+r.name+' created');}catch(e){fail(e);}}
