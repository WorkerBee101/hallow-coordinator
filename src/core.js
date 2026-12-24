// ---------- basics ----------
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GEO=JSON.parse(document.getElementById('geo').textContent);
const CFG=window.HUB_CONFIG||{};
const LIVE=!!(CFG.url&&!/YOUR-PROJECT/.test(CFG.url)&&window.supabase);
const HOOD_NAME=CFG.name||'Shepherd & Friant';
const uid=()=>crypto.randomUUID?crypto.randomUUID():'id'+Math.random().toString(36).slice(2)+Date.now().toString(36);
let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>t.style.display='none',2600);}

// Halloween dates: the next one, and the past ones people log.
const NOW=new Date();
let NEXT_YEAR=NOW.getFullYear();if(NOW>new Date(NEXT_YEAR,9,31,23,59))NEXT_YEAR++;
const LAST_YEAR=NEXT_YEAR-1;
const PAST_YEARS=Array.from({length:8},(_,i)=>LAST_YEAR-i);
const daysTo=()=>Math.ceil((new Date(NEXT_YEAR,9,31)-new Date(NOW.getFullYear(),NOW.getMonth(),NOW.getDate()))/864e5);

const FEATURES=[
 ['band','Live band / DJ'],['firetruck','Fire trucks'],['projector','Projector show'],['lights','Light show to music'],
 ['fog','Fog machine'],['animatronics','Animatronics'],['walkthrough','Haunted walk-through'],['inflatables','Giant inflatables'],
 ['graveyard','Graveyard'],['fullsize','Full-size candy bars'],['teal','Allergy-friendly (teal pumpkin)'],['cocoa','Hot cocoa / snacks'],
 ['adult','Drinks for grown-ups'],['foodtruck','Food truck'],['photoop','Photo spot'],['costume','Costume contest'],
 ['kid','Little-kid friendly'],['scary','Extra scary'],['movie','Outdoor movie'],['firepit','Fire pit']];
const FL=Object.fromEntries(FEATURES);
const TURNOUT={light:['Light',1],medium:['Medium',2],heavy:['Heavy',3]};
const STATUS={yes:'Decorating',maybe:'Maybe',no:'Not this year'};
const SCOL={yes:'#ff7a1a',maybe:'#b48cff',no:'#6b6475'};
const LINKT={team:['Teaming up','#ff7a1a'],party:['Block party together','#ffd23f'],gear:['Sharing gear','#5cc8ff'],theme:['Matching theme','#b48cff'],inspired:['Inspired by','#ff5c8a']};
const AVC=['#ff7a1a','#b48cff','#7fd1b9','#ffd23f','#ff5c8a','#5cc8ff','#ffb066','#c9e66b'];
const avColor=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return AVC[h%AVC.length];};
const initials=n=>(n||'?').replace(/^the\s+/i,'').split(/[\s&]+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');

// ---------- geometry ----------
const centroid=r=>{let x=0,y=0;r.forEach(p=>{x+=p[0];y+=p[1];});return [y/r.length,x/r.length];}; // [lat,lon]
const HOUSES=GEO.houses.map(centroid);
const meters=(a,b)=>{const dx=(b[1]-a[1])*Math.cos(a[0]*Math.PI/180)*111320,dy=(b[0]-a[0])*110540;return Math.hypot(dx,dy);};
const nearestHouses=(p,k)=>HOUSES.map((h,i)=>[meters(p,h),i]).sort((a,b)=>a[0]-b[0]).slice(0,k).map(x=>x[1]);
const nearestAddr=p=>{let best=null,bd=1e9;GEO.addr.forEach(a=>{const d=meters(p,[a[2],a[1]]);if(d<bd){bd=d;best=a;}});return best;};
// Blur a dropped pin into an area that covers k houses. Only the area is kept, never the pin.
function blurArea(p,k){const ids=nearestHouses(p,k),pts=ids.map(i=>HOUSES[i]);
 let lat=pts.reduce((s,x)=>s+x[0],0)/pts.length,lon=pts.reduce((s,x)=>s+x[1],0)/pts.length;
 let r=Math.max(...pts.map(x=>meters([lat,lon],x)))+14;
 const a=Math.random()*Math.PI*2,j=r*.25*Math.random();lat+=j*Math.sin(a)/110540;lon+=j*Math.cos(a)/(111320*Math.cos(lat*Math.PI/180));r+=j;
 return {lat:+lat.toFixed(6),lon:+lon.toFixed(6),radius_m:Math.round(r),houses:k};}
const homePt=h=>[h.lat,h.lon];

// ---------- data ----------
const TABLES=['members','homes','seasons','photos','links','channels','messages','events','signups','channel_requests','snowman_games','snowman_takes'];
const D=Object.fromEntries(TABLES.map(t=>[t,[]]));D.audit=[];D.invites=[];D.text_posts=[];D.text_senders=[]; // the last two are only loaded for the organizer
const ADDR={}; // live mode: street addresses this person may see (their own; all for admins)
let ME=null,SB=null;
const byId=(t,id)=>D[t].find(r=>r.id===id);
const memberName=id=>(byId('members',id)||{}).name||'A neighbor';
const homeOfMember=id=>D.homes.find(h=>h.member_id===id);
const myHome=()=>ME&&homeOfMember(ME.id);
const isMod=()=>ME&&ME.role==='owner';
const isAdmin=()=>ME&&(ME.role==='owner'||ME.role==='admin');
const addrOf=h=>LIVE?ADDR[h.id]:h.address;
// Street numbers show only to the home's own neighbor and admins. The database enforces this in the hosted version.
const showAddr=h=>ME&&(h.member_id===ME.id||isAdmin())?(addrOf(h)||''):'';
const seasonsOf=hid=>D.seasons.filter(s=>s.home_id===hid).sort((a,b)=>b.year-a.year);
const photosOf=hid=>D.photos.filter(p=>p.home_id===hid).sort((a,b)=>(b.year||0)-(a.year||0));
const lastSeason=hid=>seasonsOf(hid)[0];
const PHOTO_URL={};
const photoSrc=p=>p.path.startsWith('data:')?p.path:(PHOTO_URL[p.path]||'');

function upsertLocal(t,row){const i=D[t].findIndex(r=>r.id===row.id);if(i<0)D[t].push(row);else D[t][i]=row;}
function removeLocal(t,id){D[t]=D[t].filter(r=>r.id!==id);}
const DEMO_KEY='hallow-demo-v5';
function saveDemo(){if(LIVE)return;try{localStorage.setItem(DEMO_KEY,JSON.stringify({D,me:ME&&ME.id}));}catch(e){}}
let auditN=0;function demoLog(tbl,op,o,n){D.audit.unshift({id:Date.now()*10+(auditN++%10),tbl,row_id:(n||o).id,op,old_row:o?JSON.parse(JSON.stringify(o)):null,new_row:n?JSON.parse(JSON.stringify(n)):null,by_member:ME&&ME.id,at:new Date().toISOString()});D.audit.length=Math.min(D.audit.length,300);}
const Store={
 async ins(t,row){
  if(!LIVE){row={id:uid(),created_at:new Date().toISOString(),...row};if(t==='messages')row.body=maskWords(row.body);if(t==='channel_requests'){row.name=maskWords(row.name);row.about=maskWords(row.about);}D[t].push(row);demoLog(t,'INSERT',null,row);saveDemo();changed(t);return row;}
  const {data,error}=await SB.from(t).insert(row).select().single();if(error)throw error;upsertLocal(t,data);changed(t);return data;},
 async upd(t,id,patch){
  if(!LIVE){const r=byId(t,id);const o=JSON.parse(JSON.stringify(r));Object.assign(r,patch);demoLog(t,'UPDATE',o,r);saveDemo();changed(t);return r;}
  const {data,error}=await SB.from(t).update(patch).eq('id',id).select().single();if(error)throw error;upsertLocal(t,data);changed(t);return data;},
 async del(t,id){
  if(!LIVE){const o=byId(t,id);removeLocal(t,id);if(o)demoLog(t,'DELETE',o,null);if(t==='homes'){['seasons','photos','links'].forEach(c=>{D[c]=D[c].filter(r=>r.home_id!==id&&r.a!==id&&r.b!==id);});D.snowman_takes.forEach(r=>{if(r.home_id===id)Object.assign(r,{home_id:null,holder_name:'A former neighbor',path:null,note:null});});}if(t==='messages')D.messages=D.messages.filter(r=>r.parent_id!==id);saveDemo();changed(t);return;}
  const {error}=await SB.from(t).delete().eq('id',id);if(error)throw error;removeLocal(t,id);if(t==='messages')D.messages=D.messages.filter(r=>r.parent_id!==id);changed(t);}
};
const fail=e=>{console.error(e);toast('That did not save: '+(e.message||e));};

// re-render whatever is on screen when data changes
let rT;const dirty=new Set();
function changed(t){dirty.add(t);clearTimeout(rT);rT=setTimeout(()=>{const d=new Set(dirty);dirty.clear();rerender(d);},60);}

// photos: shrink before saving
function shrink(file,max){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);
 img.onload=()=>{const s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>res({blob:b,url:c.toDataURL('image/jpeg',.82)}),'image/jpeg',.82);};
 img.onerror=()=>rej(new Error('Could not read that image'));img.src=u;});}
// Saves a photo and returns its path. Re-saving it as a new JPEG drops hidden GPS location.
async function uploadPhoto(file){
 if(!LIVE)return (await shrink(file,900)).url;
 const {blob}=await shrink(file,1600);const path=`${ME.id}/${uid()}.jpg`;
 const {error}=await SB.storage.from('photos').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;
 await signPhotos([path]);return path;}
async function addPhoto(file,hid,year,caption){return Store.ins('photos',{home_id:hid,year,caption,path:await uploadPhoto(file)});}
async function signPhotos(paths){paths=paths.filter(p=>p&&!p.startsWith('data:')&&!PHOTO_URL[p]);if(!LIVE||!paths.length)return;
 const {data}=await SB.storage.from('photos').createSignedUrls(paths,60*60*24);(data||[]).forEach(d=>{if(d.signedUrl)PHOTO_URL[d.path]=d.signedUrl;});}
async function delPhoto(p){if(LIVE&&!p.path.startsWith('data:'))await SB.storage.from('photos').remove([p.path]);await Store.del('photos',p.id);}

// ---------- chat privacy: mask curse words, hide phone numbers and emails until tapped ----------
const BAD=new RegExp('(^|[^a-z0-9])((m[o0][t7]h[e3]rf[u*v]ck[e3]r|d[o0][u*v]ch[e3]b[a@4][g9]|b[u*v]ll[s$5]h[i1!][t7]|d[i1!]ckh[e3][a@4]d|[a@4][s$5][s$5]h[o0]l[e3]|b[a@4][s$5][t7][a@4]rd|j[a@4]ck[a@4][s$5][s$5]|d[u*v]mb[a@4][s$5][s$5]|w[e3][t7]b[a@4]ck|d[o0][u*v]ch[e3]|w[a@4]nk[e3]r|f[a@4][g9][g9][o0][t7]|n[i1!][g9][g9][e3]r|r[e3][t7][a@4]rd|[t7]r[a@4]nny|b[e3][a@4]n[e3]r|b[i1!][t7]ch|p[u*v][s$5][s$5]y|wh[o0]r[e3]|pr[i1!]ck|n[i1!][g9][g9][a@4]|ch[i1!]nk|f[u*v]ck|[s$5]h[i1!][t7]|c[u*v]n[t7]|c[o0]ck|[s$5]l[u*v][t7]|[t7]w[a@4][t7]|p[i1!][s$5][s$5]|k[i1!]k[e3]|[g9][o0][o0]k|dyk[e3]|f[a@4][g9])(s|es|ed|ing|in|er|ers|y|ty)?)(?![a-z0-9])','gi');
const maskWords=t=>String(t||'').replace(BAD,(m,pre,w)=>pre+w[0]+'*'.repeat(w.length-1));
const PII=/(\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b|[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const hasPII=t=>{PII.lastIndex=0;const r=PII.test(t);PII.lastIndex=0;return r;};
// message text as safe HTML: words masked, phone numbers and emails behind a tap
function bodyHtml(t){t=maskWords(t);let out='',i=0;PII.lastIndex=0;let m;
 while((m=PII.exec(t))){out+=esc(t.slice(i,m.index));const isMail=m[0].includes('@');out+=`<button class="pii" data-pii="${esc(m[0])}" title="Tap to show">${isMail?'Email hidden':'Phone number hidden'} · tap to show</button>`;i=m.index+m[0].length;}
 return out+esc(t.slice(i));}
const plainPreview=t=>maskWords(t).replace(PII,s=>s.includes('@')?'[email hidden]':'[phone hidden]');
const clip=(s,n)=>{s=String(s||'');if(s.length<=n)return s;const c=s.slice(0,n);const sp=c.lastIndexOf(' ');return (sp>n*.6?c.slice(0,sp):c).replace(/[\s,.;:]+$/,'')+'…';};
const chanName=c=>c?(c.id==='next-year'?`${NEXT_YEAR}-planning`:c.name):'';
const chanAbout=c=>c?(c.id==='next-year'?`Plans for Halloween ${NEXT_YEAR}`:(c.about||'')):'';
const fmtTime=s=>{const d=new Date(s),t=new Date();const same=d.toDateString()===t.toDateString();
 return same?d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):d.toLocaleDateString([],{month:'short',day:'numeric'})+(d.getFullYear()!==t.getFullYear()?', '+d.getFullYear():'')+' '+d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});};
const fmtWhen=s=>s?new Date(s).toLocaleString([],{weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'Date to be decided';
