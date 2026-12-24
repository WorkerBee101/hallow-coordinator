// ---------- navigation ----------
const VIEWS={map:'#vMap',homes:'#vHomes',links:'#vLinks',chat:'#vChat',events:'#vEvents',snowman:'#vSnow'};
let VIEW='map';
function go(v){if(!VIEWS[v]||(v==='snowman'&&!SNOW_READY))v='map';VIEW=v;$$('.view').forEach(x=>x.classList.remove('on'));$(VIEWS[v]).classList.add('on');$$('nav [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
 try{if(location.hash!=='#'+v)history.replaceState(null,'','#'+v);}catch(e){}
 if(v==='map'){if(!MAP)initMap();else{MAP.invalidateSize();drawHomes();}}
 if(v==='homes')renderHomes();if(v==='links')renderGraph();if(v==='chat')renderChat();if(v==='events')renderEvents();if(v==='snowman')renderSnow();}
function rerender(d){
 if(VIEW==='map')drawHomes();if(VIEW==='homes')renderHomes();if(VIEW==='chat')renderChat();if(VIEW==='events')renderEvents();if(VIEW==='snowman')renderSnow();if(d.has('snowman_takes'))snowNews();
 if(VIEW==='links'&&[...d].some(t=>t!=='messages'||G.show.chat)){drawGraph(false);graphInfo();}
 if(SHEET&&SHEET.kind==='home'&&$('#sheet').classList.contains('on')&&[...d].some(t=>t!=='members')){
  const typing=document.activeElement&&$('#shBody').contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if(SHEET.tab==='chat'&&d.has('messages')){const h=byId('homes',SHEET.id);if(h)drawMsgs($('#hMsgs'),D.messages.filter(m=>m.home_id===SHEET.id&&!m.parent_id),{home:true});}
  else if(!typing&&byId('homes',SHEET.id))openHome(SHEET.id,SHEET.tab);}
 banner();navBadge();bellBadge();}
function banner(){const b=$('#banner');if(ME&&!myHome()){b.hidden=false;}else b.hidden=true;}

function shell(){
 $('#hoodName').textContent=HOOD_NAME;$('#cntDays').textContent=daysTo();$('#cntYear').textContent=NEXT_YEAR;
 $('nav').onclick=e=>{const b=e.target.closest('[data-v]');if(b)go(b.dataset.v);};
 $('#navInvite').onclick=shareBox;$('#navBell').onclick=bellBox;$('#navMe').onclick=meBox;$('#shClose').onclick=closeSheet;
 $('#modal').onclick=e=>{if(e.target.id==='modal'&&!$('#modal').dataset.locked)closeModal();};
 $('#bannerGo').onclick=()=>editHome();
 addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#modal').classList.contains('on')){if(!$('#modal').dataset.locked)closeModal();}else closeSheet();}});
 $('#navRules').onclick=()=>termsBox(false);
 addEventListener('hashchange',()=>{if(snowLinkOpened())return;const v=location.hash.slice(1);if(VIEWS[v]&&v!==VIEW)go(v);});
 $('#addrList').innerHTML=GEO.addr.map(a=>`<option value="${esc(a[0])}">`).join('');
 addEventListener('claude:export',e=>e.detail?.setRows?.('#hGrid',D.homes.map(h=>({Name:h.name,Status:STATUS[h.status]||'',Theme:h.theme||'',Features:(h.features||[]).map(k=>FL[k]).join(', '),Location:h.mode==='area'?'General area':(h.address||'')}))));
 $('#navSnow').hidden=!SNOW_READY;$('#app').hidden=false;$('#authBox').hidden=true;
 if(!snowLinkOpened())go(VIEWS[location.hash.slice(1)]?location.hash.slice(1):'map');snowNews();banner();navBadge();bellBadge();
 if(ME&&!ME.agreed_at)termsBox(true);}

// ---------- demo (no database configured) ----------
function samplePic(seed,hue){const r=n=>{seed=(seed*9301+49297)%233280;return seed/233280*n;};
 const w=640,h=420,houses=[];const sky=`hsl(${hue},45%,12%)`;let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${sky}"/><circle cx="${480+r(100)}" cy="${60+r(40)}" r="34" fill="#f3e6c4"/>`;
 for(let i=0;i<30;i++)s+=`<circle cx="${r(w)}" cy="${r(180)}" r="${r(1.6)+.4}" fill="#fff" opacity=".7"/>`;
 const hx=140+r(120);s+=`<path d="M${hx} 330 V200 L${hx+130} 110 L${hx+260} 200 V330Z" fill="#0b0810"/>`;
 [[hx+40,220],[hx+170,220],[hx+105,165]].forEach(([x,y])=>s+=`<rect x="${x}" y="${y}" width="44" height="40" fill="hsl(${25+r(20)},100%,${50+r(15)}%)"/>`);
 s+=`<rect x="${hx+105}" y="265" width="48" height="65" fill="#ff7a1a" opacity=".85"/><rect x="0" y="330" width="${w}" height="90" fill="#140f19"/>`;
 for(let i=0;i<5;i++){const x=40+i*120+r(40),y=350+r(30),z=14+r(14);s+=`<ellipse cx="${x}" cy="${y}" rx="${z*1.25}" ry="${z}" fill="#ff7a1a"/><rect x="${x-2}" y="${y-z-6}" width="4" height="8" fill="#4d6a45"/><path d="M${x-8} ${y-3}l4-5 4 5zM${x+4} ${y-3}l4-5 4 5z" fill="#2a1504"/>`;}
 for(let i=0;i<3;i++){const x=r(w),y=330+r(10);s+=`<path d="M${x} ${y}v-34a12 12 0 0 1 24 0v34z" fill="#57506a"/>`;}
 if(r(1)>.5)s+=`<path d="M60 0 v120" stroke="#bbb" stroke-width="1"/><circle cx="60" cy="126" r="9" fill="#111"/>`;
 if(r(1)>.4)s+=`<ellipse cx="${w/2}" cy="372" rx="${w/1.7}" ry="22" fill="#cfc6dd" opacity=".18"/>`;
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s+'</svg>');}
function seedDemo(){
 let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return (sd-1)/2147483646;};const pick=a=>a[Math.floor(rnd()*a.length)];
 const H=[['The Okafors','Mad scientist lab','yes',['fog','lights','animatronics','fullsize']],['Rivera family','Día de los Muertos altar','yes',['lights','photoop','cocoa','kid']],['Hendersons','Haunted carnival','yes',['band','inflatables','foodtruck','costume']],
  ['Lin & Marco','Monster drive-in','yes',['projector','movie','cocoa','firepit']],['The Patels','Pumpkin patch','yes',['kid','teal','photoop','inflatables']],['Casa Morales','Zombie hospital','yes',['scary','walkthrough','fog','animatronics']],
  ['Beth & Dave','Witches\' garden','maybe',['graveyard','fog','cocoa']],['The Nguyens','Spider lair','yes',['inflatables','fog','teal','kid']],['Grandpa Joe\'s','Classic graveyard','yes',['graveyard','fullsize','firepit']],
  ['Sullivan crew','Rock-and-roll skeletons','yes',['band','lights','adult','costume']],['The Kowalskis','Alien landing','maybe',['projector','lights','fog']],['Aunt Ruth\'s','Candy station','yes',['fullsize','teal','cocoa']],
  ['Haunted Hollow','Victorian ghosts','yes',['walkthrough','scary','fog','projector','lights']],['The Brooks','Pirate cove','maybe',['inflatables','photoop','kid']],['Tanaka house','Glowing lanterns','yes',['lights','kid','photoop']],
  ['Jenna & Sam','','no',[]],['The Fieldings','Haunted circus','yes',['band','costume','foodtruck','adult']],['Murphy\'s','Firehouse Halloween','yes',['firetruck','kid','fullsize','cocoa']],['The Abernathys','','maybe',['fullsize']],['Kim family','Space station','yes',['projector','lights','teal']]];
 const first=['Ada','Ben','Carla','Dev','Erin','Frank','Gia','Hank','Iris','Jon','Kemi','Lou','Mia','Nate','Opal','Pete','Quinn','Rosa','Sid','Tess'];
 const n=HOUSES.length;D.channels=[{id:'general',name:'general-chatter',about:'Anything Halloween in the neighborhood',sort:1},{id:'lessons',name:'lessons-learned',about:'What worked and what didn\'t last year',sort:2},{id:'next-year',name:'next-year-planning',about:`Plans for Halloween ${NEXT_YEAR}`,sort:3}];
 H.forEach(([name,theme,status,features],i)=>{const mid='m'+i,hid='h'+i;D.members.push({id:mid,name:first[i],role:i===0||i===2?'admin':'neighbor',created_at:new Date(NOW-864e5*(60-i)).toISOString()});
  const hi=Math.floor((i*0.618034*n+i*7)%n);const exact=i%3!==1;const c=HOUSES[hi];
  const loc=exact?{mode:'exact',lat:+c[0].toFixed(6),lon:+c[1].toFixed(6),address:null,radius_m:null}:{mode:'area',...blurArea(c,i%2?9:5)};
  D.homes.push({id:hid,member_id:mid,name,theme,status,features,about:status==='yes'?pick(['Starting around 5:30. Come say hi!','Full-size bars until they run out.','Please keep little ones on the sidewalk side of the fog.','Driveway walk-through, about 3 minutes. Not for tiny kids.','We hand out glow sticks too.']):'',...loc,updated_at:new Date(NOW-864e5*i).toISOString()});
  [LAST_YEAR,LAST_YEAR-1,LAST_YEAR-2].forEach((y,k)=>{if(status==='no'&&k===0)return;if(rnd()<.25&&k>0)return;const int=pick(['light','medium','heavy','heavy']);
   D.seasons.push({id:hid+'-'+y,home_id:hid,year:y,intensity:int,rained:y===LAST_YEAR-1&&rnd()<.7,tot_count:Math.round({light:120,medium:280,heavy:520}[int]*(0.7+rnd()*.7)),features:features.filter(()=>rnd()<.8),notes:k===0?pick(['Ran out of candy at 7:40. Buy double.','Fog set off the neighbor\'s porch light sensor all night.','Biggest crowd ever, line down the sidewalk.','Quiet until 6:15, then nonstop.','']):''});});
  if(status!=='no')D.photos.push({id:hid+'-p',home_id:hid,year:LAST_YEAR,caption:'Sample picture',path:samplePic(i*37+11,250+i*5)});});
 const L2=[['h0','h5','team','Sharing the fog machines and a generator'],['h2','h9','party','Band and costume contest at the corner'],['h2','h16','party','Circus + carnival block party'],['h3','h10','gear','Projector swap'],['h3','h19','theme','Space and drive-in movie night'],
  ['h17','h11','team','Fire truck stop then candy station'],['h12','h5','inspired','Walk-through ideas'],['h4','h7','team','Little-kid friendly corner'],['h1','h14','theme','Lanterns and altar lights'],['h8','h6','gear','Tombstones and fog'],['h16','h9','gear','Shared sound system']];
 L2.forEach(([a,b,type,note],i)=>D.links.push({id:'l'+i,a,b,type,note,created_by:'m0'}));
 const t0=+NOW-864e5*40;const M=[['general','m3','Anyone else still finding fake spiderweb in their hedges?'],['general','m9','We have 6 extra hay bales if anyone wants them. Free.'],['general','m1','Thank you all, the kids are still talking about it.'],
  ['lessons','m0','Lesson 1: buy twice the candy. We were out at 7:40.'],['lessons','m17','The fire truck came at 6:30. Next year, cones out at 6:00 so there is room to park it.'],['lessons','m12','Our walk-through line blocked the sidewalk. Going to run it down the side yard instead.'],['lessons','m7','Rain plan: two pop-up canopies over the candy table saved us.'],
  ['next-year','m2',`Who wants to do a real block party on E Lester for ${NEXT_YEAR}? Band at the corner, food truck, costume contest.`],['next-year','m16','In. We can host the circus side and share the sound system with the Sullivans.'],['next-year','m4','Can we make a printable map for families, marking the little-kid friendly houses?'],['next-year','m0','Started a sign-up for the block party. Put your name down!']];
 M.forEach(([ch,a,body],i)=>D.messages.push({id:'c'+i,channel:ch,author:a,body,mentions:[],created_at:new Date(t0+i*864e5*2.3).toISOString()}));
 // a thread under the block party idea, with @mentions
 const tp=D.messages.find(m=>m.id==='c7');[['m9','@Carla could your band do two sets? We would chip in for the food truck.',['m2']],['m2','Yes! Two 30-minute sets, 6:00 and 7:30. 🎸',[]],['m17','I can ask the station to park the fire truck at the party end of the block. @You want to help me with the cones? 🚒',['me']],['m11','Costume contest judges: I nominate @Ada and @Dev 🎃',['m0','m3']],['m4','@Quinn can we borrow your sound system for the costume contest?',['m16']],['m2','',[]]]
  .forEach(([a,body,men],i)=>D.messages.push({id:'r'+i,channel:'next-year',parent_id:'c7',author:a,body,mentions:men,gif_url:body?null:'sticker:pumpkin',created_at:new Date(+new Date(tp.created_at)+36e5*(3+i*5)).toISOString()}));
 [['h12','m3','The fog tunnel was incredible. What fog juice do you use?'],['h12','m12','Thanks! Low-lying fog chiller and a cooler of ice. Happy to lend it.'],['h17','m4','My son wants to know if the fire truck is coming again 🙂'],['h17','m17','Already asked the station. Fingers crossed.'],['h3','m19','Your projector setup gave us the idea for space station. Mind if we copy the screen frame?'],['h3','m3','Go for it, I\'ll post plans in the planning channel soon.']]
  .forEach(([h,a,body],i)=>D.messages.push({id:'hm'+i,home_id:h,author:a,body,created_at:new Date(t0+864e5*(10+i*3)).toISOString()}));
 const ev=[{id:'e1',title:'Block party on E Lester Ave',starts_at:new Date(NEXT_YEAR,9,31,17).toISOString(),place:'Corner of Lester and Colfax',home_id:'h2',details:'Band at the corner, food truck, costume contest at 7.',slots:[{label:'Grill',need:2},{label:'Candy table',need:4},{label:'Traffic cones and safety',need:3},{label:'Cleanup',need:4}],created_by:'m0'},
  {id:'e2',title:'Printable map for families',starts_at:new Date(NEXT_YEAR,9,1,18).toISOString(),place:'Online',details:'A one-page map marking decorated and little-kid friendly houses.',slots:[{label:'Design the map',need:1},{label:'Print and drop at doors',need:4}],created_by:'m4'},
  {id:'e3',title:'Lessons-learned potluck',starts_at:new Date(NEXT_YEAR,8,12,16).toISOString(),place:'Haunted Hollow backyard',home_id:'h12',details:'Share what worked, swap gear, plan the night.',slots:[{label:'Bring a main',need:4},{label:'Bring dessert',need:3},{label:'Bring drinks',need:2}],created_by:'m12'}];
 D.events=ev;[['e1','Grill','m9'],['e1','Candy table','m11'],['e1','Candy table','m4'],['e1','Traffic cones and safety','m17'],['e1','Cleanup','m1'],['e2','Design the map','m4'],['e3','Bring a main','m0'],['e3','Bring dessert','m6']].forEach(([e,s,m],i)=>D.signups.push({id:'s'+i,event_id:e,slot:s,member_id:m}));
 seedSnow();
 // you: a new neighbor who has not added a home yet
 D.members.push({id:'me',name:'You',role:'owner'});
 D.members.push({id:'mq',name:'Morgan',role:'pending',note:'New on E Loyola Ave, got the flyer',created_at:new Date(NOW-36e5*5).toISOString()});
 D.members.push({id:'mz',name:'Mr. Spooky',role:'pending',nickname_only:true,note:'Somewhere on Audubon',created_at:new Date(NOW-36e5*9).toISOString()});
 D.channel_requests=[{id:'cr1',name:'pumpkin-carving',about:'Swapping carving templates and tools',requested_by:'m5',status:'pending',created_at:new Date(NOW-36e5*20).toISOString()}];
 D.invites=[{code:'LESTER2027',note:'Flyer for Lester Ave',uses:3,max_uses:10,expires_at:new Date(NOW.getTime()+20*864e5).toISOString(),active:true,created_by:'me'}];}
function bootDemo(){let saved=null;try{saved=JSON.parse(localStorage.getItem(DEMO_KEY)||'null');}catch(e){}
 if(saved&&saved.D){TABLES.forEach(t=>D[t]=saved.D[t]||[]);D.audit=saved.D.audit||[];D.channel_requests=saved.D.channel_requests||[];D.invites=saved.D.invites||[];}else seedDemo();
 ME=byId('members','me');shell();
 $('#demoTag').hidden=false;
 if(/\/demo(\.html)?$/.test(location.pathname)){const b=document.createElement('div');b.className='demobar';
  b.innerHTML='<span>👻 <b>Demo:</b> made-up neighbors. Nothing you do here is shared or saved online.</span><button class="b" id="dbReset">Start over</button><a class="b p" href="./">Sign in for real</a>';
  document.body.prepend(b);$('#dbReset').onclick=()=>{try{localStorage.removeItem(DEMO_KEY);}catch(e){}location.reload();};}}

// ---------- live (Supabase) ----------
function authBox(html,after){$('#authBox').innerHTML=`<div class="auth"><div class="brand">Hallow Coordinator</div><p class="muted" style="margin-top:0">${esc(HOOD_NAME)} · Halloween ${NEXT_YEAR}</p>${html}</div>`;$('#authBox').hidden=false;$('#app').hidden=true;after&&after();}
async function bootLive(){
 const q=new URLSearchParams(location.search);if(q.get('invite')){try{localStorage.setItem('hallow-invite',q.get('invite'));}catch(e){}}
 const invite=(()=>{try{return localStorage.getItem('hallow-invite');}catch(e){return q.get('invite');}})();
 SB=supabase.createClient(CFG.url,CFG.key);
 const {data:{session}}=await SB.auth.getSession();
 SB.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_IN'&&s&&!ME)startLive(s,invite);if(ev==='SIGNED_OUT')location.replace(location.pathname);});
 if(session)return startLive(session,invite);
 authBox(`${invite?'<p style="font-size:18px">A neighbor invited you. Enter your email and we\'ll send a sign-in link.</p>':'<p>Sign in with your email. New here? Ask a neighbor for the invite link or QR code.</p>'}
 <form id="aF"><label class="f"><span>Email</span><input id="aE" type="email" required autocomplete="email" placeholder="you@example.com"></label><button class="b p">Send sign-in link</button></form><p id="aMsg" class="muted"></p>
 <form id="cF" hidden><label class="f"><span>Or type the 6-digit code from the email</span><input id="cC" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label><button class="b p">Sign in</button></form>
 <a class="b tryDemo" href="demo.html">Just looking? Try the demo, no sign-up</a>
 <p class="demo-note">New neighbors are approved by an admin before they see anything. Neighbors see your name and what you share, never your email or phone. You can delete your data any time.</p>
 ${invite?`<details id="nickBox" style="margin-top:18px"><summary class="small muted" style="cursor:pointer;text-decoration:underline">No email? Join with just a nickname</summary>
  <div class="card" style="margin-top:10px"><p class="small" style="margin-top:0"><b>Before you choose this:</b> a nickname account is kept only on this phone or computer. If you clear your browser or get a new phone, it's gone and you'll need a new invite. Nickname accounts are also <b>reviewed last</b>, after neighbors who join with their email and name.</p>
  <form id="nF"><label class="f"><span>Nickname neighbors will see</span><input id="nN" required maxlength="50" placeholder="Mr. Spooky"></label>
  <label class="f"><span>Phone (optional, only the organizer and admins see it)</span><input id="nP" type="tel" maxlength="30" autocomplete="tel" placeholder="Leave blank if you like"></label>
  <label style="display:flex;gap:10px;align-items:flex-start;margin:8px 0 12px"><input type="checkbox" id="nOk" required style="width:22px;height:22px;flex:none;accent-color:var(--pump)"> <span class="small">I understand this account lives only on this device and will be reviewed last. I can add an email later under <b>You</b>.</span></label>
  <button class="b">Join with nickname</button></form></div></details>`:''}`,()=>{
  let email='';$('#aF').onsubmit=async e=>{e.preventDefault();email=$('#aE').value.trim().toLowerCase();$('#aMsg').textContent='Sending…';
   const {error}=await SB.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});
   $('#aMsg').textContent=error?'Could not send: '+error.message:'Check your email. Tap the link, or type the code below.';if(!error)$('#cF').hidden=false;};
  $('#cF').onsubmit=async e=>{e.preventDefault();const {error}=await SB.auth.verifyOtp({email,token:$('#cC').value.trim(),type:'email'});if(error)$('#aMsg').textContent='That code did not work: '+error.message;};
  $('#nF')&&($('#nF').onsubmit=async e=>{e.preventDefault();const nick=$('#nN').value.trim();if(!nick)return;
   try{localStorage.setItem('hallow-nick',nick);localStorage.setItem('hallow-phone',$('#nP').value.trim());}catch(x){}
   $('#aMsg').textContent='Joining…';const {error}=await SB.auth.signInAnonymously();if(error)$('#aMsg').textContent='Could not join: '+error.message;});});}
let IS_ANON=false;
const savePhone=async phone=>{phone=(phone||'').trim();if(!phone){await SB.from('member_contacts').delete().eq('member_id',ME?ME.id:(await SB.auth.getUser()).data.user.id);return;}
 const {error}=await SB.from('member_contacts').upsert({member_id:(await SB.auth.getUser()).data.user.id,phone,updated_at:new Date().toISOString()});if(error)throw error;};
async function myPhone(){const {data}=await SB.from('member_contacts').select('phone').maybeSingle();return data?data.phone||'':'';}
let starting=false;
async function startLive(session,invite){if(starting||ME)return;starting=true;
 const uidv=session.user.id;IS_ANON=!!session.user.is_anonymous;let {data:me}=await SB.from('members').select('*').eq('id',uidv).maybeSingle();
 if(!me){const {data:role}=await SB.rpc('claim_owner');
  if(role!=='owner'){if(!invite){authBox('<p style="font-size:18px">You are signed in, but not part of the neighborhood yet. Open the invite link or scan the QR code a neighbor shared with you.</p><button class="b" id="so">Sign out</button>',()=>$('#so').onclick=()=>SB.auth.signOut());starting=false;return;}
   const {error}=await SB.rpc('join_neighborhood',{code:invite});if(error){authBox(`<p style="font-size:18px">That invite did not work: ${esc(error.message)}</p><p>Ask a neighbor for a fresh link.</p><button class="b" id="so">Sign out</button>`,()=>$('#so').onclick=()=>SB.auth.signOut());starting=false;return;}}
  ({data:me}=await SB.from('members').select('*').eq('id',uidv).maybeSingle());}
 if(me&&!!me.nickname_only!==IS_ANON){await SB.rpc('sync_nickname_only');me.nickname_only=IS_ANON;}
 try{localStorage.removeItem('hallow-invite');}catch(e){}
 {let nick='',ph='';try{nick=localStorage.getItem('hallow-nick')||'';ph=localStorage.getItem('hallow-phone')||'';}catch(e){}
  if(nick&&!me.name){await SB.from('members').update({name:nick}).eq('id',uidv);me.name=nick;}
  if(ph){try{await savePhone(ph);}catch(e){console.error(e);}}
  try{localStorage.removeItem('hallow-nick');localStorage.removeItem('hallow-phone');}catch(e){}}
 if(me.role==='pending'){authBox(`<p style="font-size:18px">You're on the list. An admin will approve you soon, then you'll see the map, homes and chat.</p>
  <label class="f"><span>Your name</span><input id="pN" value="${esc(me.name||'')}" maxlength="50"></label>
  <label class="f"><span>Help the admins place you (street, or who invited you)</span><input id="pT" value="${esc(me.note||'')}" maxlength="120" placeholder="Corner of Lester and Colfax, invited by Dana"></label>
  <label class="f"><span>Phone (optional, only the organizer and admins see it)</span><input id="pP" type="tel" maxlength="30" autocomplete="tel"></label>
  ${IS_ANON?`<div class="card" style="border-color:var(--pump);margin:12px 0"><p class="small" style="margin-top:0">You joined with a nickname, so you'll be reviewed after neighbors who joined with email, and your account only lives on this device. Add an email to move up the list and keep your account safe. Neighbors still only see your nickname.</p><label class="f"><span>Email</span><input id="pE" type="email" autocomplete="email"></label><button class="b" id="pES">Add email</button></div>`:''}
  <button class="b p" id="pS">Save</button> <button class="b" id="pR">Check again</button> <button class="b ghost" id="so">Sign out</button><p id="pM" class="muted"></p>`,()=>{
  myPhone().then(p=>{$('#pP').value=p;});
  $('#pS').onclick=async()=>{const {error}=await SB.from('members').update({name:$('#pN').value.trim(),note:$('#pT').value.trim()}).eq('id',me.id);let e2=null;try{await savePhone($('#pP').value);}catch(x){e2=x;}const er=error||e2;$('#pM').textContent=er?'Did not save: '+er.message:'Saved. Thanks!';};
  $('#pES')&&($('#pES').onclick=async()=>{const em=$('#pE').value.trim();if(!em)return;const {error}=await SB.auth.updateUser({email:em},{emailRedirectTo:location.origin+location.pathname});$('#pM').textContent=error?'Could not add: '+error.message:'Check that inbox and tap the link to confirm.';});
  $('#pR').onclick=()=>location.reload();$('#so').onclick=()=>SB.auth.signOut();});starting=false;return;}
 ME=me;history.replaceState(null,'',location.pathname+location.hash);
 await Promise.all(TABLES.map(async t=>{let qq=SB.from(t).select('*');if(t==='messages')qq=qq.order('created_at',{ascending:false}).limit(2000);const {data,error}=await qq;if(error){console.error(t,error);if(t.startsWith('snowman'))SNOW_READY=false;}D[t]=data||[];}));
 {const {data}=await SB.from('home_addresses').select('*');(data||[]).forEach(r=>ADDR[r.home_id]=r.address);}
 await signPhotos([...D.photos,...D.snowman_takes].map(p=>p.path));
 SB.channel('hallow').on('postgres_changes',{event:'*',schema:'public'},async p=>{const t=p.table;if(!D[t])return;
  if(p.eventType==='DELETE')removeLocal(t,p.old.id);else{if(t==='photos'||t==='snowman_takes'||t==='text_posts')await signPhotos([p.new.path]);upsertLocal(t,p.new);if(t==='members'&&p.new.id===ME.id)ME=p.new;}changed(t);}).subscribe();
 SB.from('members').update({last_seen:new Date().toISOString()}).eq('id',ME.id).then(()=>{});
 if(SNOW_READY)loadText().catch(console.error);
 const viaSnowLink=SNOW_READY&&location.hash==='#'+SNOW_LINK;
 shell();
 if(!ME.name)setTimeout(()=>{meBox();toast('Add your name so neighbors know who you are');},300);
 else if(!myHome()&&!viaSnowLink)setTimeout(()=>editHome(),300);}

addEventListener('DOMContentLoaded',()=>{if(LIVE)bootLive().catch(e=>authBox(`<p>Something went wrong: ${esc(e.message)}</p>`));else bootDemo();});
