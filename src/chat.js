// ---------- chat: channels, threads, emoji, GIFs and stickers, @mentions, notifications ----------
const CH={cur:'general',thread:null};
const EMOJI=[['🎃','pumpkin jack halloween'],['👻','ghost boo'],['💀','skull'],['☠️','skull crossbones pirate'],['🕷️','spider'],['🕸️','web spider'],['🦇','bat'],['🧙','witch wizard'],['🧛','vampire dracula'],['🧟','zombie'],['🧌','troll'],['👽','alien'],['🤖','robot'],['🍬','candy'],['🍭','lollipop candy'],['🍫','chocolate candy'],['🍩','donut'],['🌕','moon full'],['🌙','moon night'],['⭐','star'],['🔥','fire'],['🕯️','candle'],['⚰️','coffin'],['🪦','grave tombstone'],['🧹','broom'],['🐈‍⬛','cat black'],['🦉','owl'],['🐺','wolf werewolf'],['🎭','mask costume theater'],['👑','crown'],['🎸','guitar band music'],['🥁','drum band'],['🎤','mic singing'],['🎶','music notes'],['📽️','projector movie'],['🎬','movie'],['🚒','fire truck'],['🚓','police car'],['💡','light idea'],['🔦','flashlight'],['🌫️','fog'],['🎉','party tada'],['🎊','confetti party'],['🎈','balloon'],['📸','camera photo'],['🌭','hot dog food'],['🍕','pizza'],['🍔','burger'],['🌮','taco'],['☕','coffee cocoa'],['🍺','beer'],['🍷','wine'],['🧃','juice'],['🌧️','rain'],['☔','umbrella rain'],['❄️','cold snow'],['🗓️','calendar date'],['⏰','alarm time clock'],['📍','pin location'],['🏠','house home'],['🏡','house garden'],['🚗','car'],['🚧','cones construction'],['🦺','vest safety'],['❤️','heart love'],['🧡','orange heart'],['💜','purple heart'],['🖤','black heart'],['👍','thumbs up yes'],['👎','thumbs down no'],['👏','clap'],['🙌','hooray hands'],['🙏','thanks please'],['🤝','handshake deal'],['💪','strong'],['👀','eyes look'],['😀','smile grin'],['😂','laugh lol'],['🤣','rofl'],['😊','blush happy'],['😍','love eyes'],['😎','cool'],['🤩','star struck'],['🥳','party face'],['😱','scream scared'],['😨','fear scared'],['😈','devil'],['🤡','clown'],['😴','sleep'],['🤔','thinking'],['🙃','upside'],['😅','sweat'],['😭','cry'],['😬','grimace oops'],['🥶','cold'],['🤯','mind blown'],['✅','check done'],['❓','question'],['❗','exclamation'],['💯','100'],['🏆','trophy winner'],['🥇','gold first']];
// Built-in animated stickers: work everywhere, even with no GIF service.
const STK=(()=>{const w=(b,a='')=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="18" fill="#1d1626"/>${b}${a}</svg>`);
 const an=(attr,vals,dur)=>`<animate attributeName="${attr}" values="${vals}" dur="${dur}s" repeatCount="indefinite"/>`;
 const at=(type,vals,dur)=>`<animateTransform attributeName="transform" type="${type}" values="${vals}" dur="${dur}s" repeatCount="indefinite"/>`;
 return {
  ghost:['Boo ghost',w(`<g>${at('translate','0 6;0 -6;0 6',2)}<path d="M50 120V70a30 30 0 0 1 60 0v50l-10-8-10 8-10-8-10 8-10-8z" fill="#f3ece0"/><circle cx="70" cy="72" r="5" fill="#120e18"/><circle cx="90" cy="72" r="5" fill="#120e18"/><ellipse cx="80" cy="90" rx="6" ry="8" fill="#120e18"/></g><text x="80" y="148" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="22" fill="#ff7a1a">BOO!</text>`)],
  pumpkin:['Glowing pumpkin',w(`<ellipse cx="80" cy="92" rx="52" ry="42" fill="#ff7a1a"/><rect x="76" y="40" width="8" height="16" rx="3" fill="#4d6a45"/><g fill="#ffd23f">${an('opacity','1;.45;1;.7;1',1.4)}<path d="M55 80l10-12 10 12zM85 80l10-12 10 12z"/><path d="M52 100q28 22 56 0l-8 4-6-6-8 6-6-6-8 6-6-6z"/></g>`)],
  bat:['Flapping bat',w(`<g>${at('translate','0 0;0 -8;0 0',1)}<g fill="#120e18" stroke="#b48cff" stroke-width="2"><path d="M80 78c-6 0-10 6-10 10 0 6 4 10 10 10s10-4 10-10c0-4-4-10-10-10z"/><path d="M70 88c-20-16-40-10-50-2 10 2 16 10 18 16 6-8 18-10 32-14z">${an('d','M70 88c-20-16-40-10-50-2 10 2 16 10 18 16 6-8 18-10 32-14z;M70 88c-20 4-40 14-46 28 10-4 20-2 24 2 6-12 14-22 22-30z;M70 88c-20-16-40-10-50-2 10 2 16 10 18 16 6-8 18-10 32-14z',.5)}</path><path d="M90 88c20-16 40-10 50-2-10 2-16 10-18 16-6-8-18-10-32-14z">${an('d','M90 88c20-16 40-10 50-2-10 2-16 10-18 16-6-8-18-10-32-14z;M90 88c20 4 40 14 46 28-10-4-20-2-24 2-6-12-14-22-22-30z;M90 88c20-16 40-10 50-2-10 2-16 10-18 16-6-8-18-10-32-14z',.5)}</path></g><circle cx="76" cy="86" r="2" fill="#ffd23f"/><circle cx="84" cy="86" r="2" fill="#ffd23f"/></g>`)],
  spider:['Dropping spider',w(`<line x1="80" y1="0" x2="80" y2="70" stroke="#9d90ad" stroke-width="2">${an('y2','40;95;40',2.4)}</line><g>${at('translate','0 -28;0 26;0 -28',2.4)}<g stroke="#120e18" stroke-width="4" fill="none"><path d="M70 80l-18-10M70 86l-20 0M70 92l-18 10M90 80l18-10M90 86l20 0M90 92l18 10"/></g><circle cx="80" cy="86" r="14" fill="#120e18" stroke="#ff7a1a" stroke-width="2"/><circle cx="75" cy="83" r="3" fill="#ff5c6a"/><circle cx="85" cy="83" r="3" fill="#ff5c6a"/></g>`)],
  candy:['Candy!',w(`<g>${at('rotate','-12 80 80;12 80 80;-12 80 80',1.2)}<path d="M40 64l-22-14v60l22-14zM120 64l22-14v60l22-14z" fill="#b48cff"/><path d="M120 64l22-14v60l-22-14z" fill="#b48cff"/><rect x="40" y="56" width="80" height="48" rx="24" fill="#ff7a1a"/><path d="M58 56l-8 48M78 56l-8 48M98 56l-8 48M118 60l-8 44" stroke="#ffd23f" stroke-width="6"/></g>`)],
  firetruck:['Fire truck!',w(`<g>${at('translate','-6 0;6 0;-6 0',1.6)}<rect x="22" y="70" width="96" height="40" rx="6" fill="#e23b3b"/><rect x="118" y="80" width="26" height="30" rx="4" fill="#e23b3b"/><rect x="124" y="84" width="14" height="10" fill="#bfe3ff"/><path d="M30 64h80" stroke="#ddd" stroke-width="5"/><path d="M34 58v12M50 58v12M66 58v12M82 58v12M98 58v12" stroke="#ddd" stroke-width="3"/><circle cx="46" cy="114" r="11" fill="#120e18" stroke="#888" stroke-width="3"/><circle cx="122" cy="114" r="11" fill="#120e18" stroke="#888" stroke-width="3"/><circle cx="128" cy="72" r="6" fill="#5cc8ff">${an('fill','#5cc8ff;#ff5c6a;#5cc8ff',.6)}</circle></g>`)]};})();
const gifSrc=u=>{if(!u)return '';if(u.startsWith('sticker:'))return (STK[u.slice(8)]||[])[1]||'';return /^https:\/\/media\d*\.giphy\.com\//.test(u)?u:'';};
const activeMembers=()=>D.members.filter(m=>m.role!=='pending'&&m.name);
function mentionsIn(body){const b=body.toLowerCase();return activeMembers().filter(m=>b.includes('@'+m.name.toLowerCase())).map(m=>m.id);}
function withMentions(html){const ns=activeMembers().map(m=>m.name).sort((a,b)=>b.length-a.length);
 for(const n of ns){const e='@'+esc(n);if(!html.includes(e))continue;html=html.split(e).join(`<span class="mention${ME&&n===ME.name?' me':''}">${e}</span>`);}return html;}
const repliesTo=id=>D.messages.filter(m=>m.parent_id===id).sort((a,b)=>String(a.created_at).localeCompare(b.created_at));

function msgHtml(m,opts={}){const nm=m.take_id&&(byId('snowman_takes',m.take_id)||{}).via==='text'?'Group text':memberName(m.author),hh=homeOfMember(m.author),rs=opts.noReplies?[]:repliesTo(m.id),g=gifSrc(m.gif_url);
 return `<div class="msg" data-mid="${esc(m.id)}"><div class="av" style="background:${avColor(m.author)}">${esc(initials(nm))}</div><div><div class="who">${esc(nm)}${hh?`<small>${esc(hh.name)}</small>`:''}<small>${esc(fmtTime(m.created_at))}</small>
 <span class="acts">${!opts.noReplies&&!m.parent_id?`<button data-thread="${esc(m.id)}">Reply</button>`:''}${ME&&(m.author===ME.id||isMod())?`<button data-mdel="${esc(m.id)}">Delete</button>`:''}${isMod()&&m.author&&m.author!==ME.id&&byId('members',m.author)?`<button class="ban" data-mban="${esc(m.author)}">Remove user</button>`:''}</span></div>
 ${takeCard(m.take_id)||(m.body?`<div class="tx">${withMentions(bodyHtml(m.body))}</div>`:'')}${g?`<img class="gif" src="${esc(g)}" alt="GIF" loading="lazy">`:''}
 ${rs.length?`<button class="rcount" data-thread="${esc(m.id)}"><span class="avs">${[...new Set(rs.map(r=>r.author))].slice(0,3).map(a=>`<i style="background:${avColor(a)}">${esc(initials(memberName(a)))}</i>`).join('')}</span>${rs.length} repl${rs.length===1?'y':'ies'}<span class="muted"> · last ${esc(fmtTime(rs[rs.length-1].created_at))}</span></button>`:''}</div></div>`;}
function drawMsgs(el,ms,opts={}){ms=[...ms].sort((a,b)=>String(a.created_at).localeCompare(b.created_at));
 el.innerHTML=ms.length?ms.map(m=>msgHtml(m,opts)).join(''):`<p class="muted">${opts.empty||'No messages yet. Start the conversation.'}</p>`;
 el.querySelectorAll('[data-mdel]').forEach(b=>b.onclick=async()=>{if(repliesTo(b.dataset.mdel).length&&!(await confirmBox('Delete this message and its replies?')))return;Store.del('messages',b.dataset.mdel).then(()=>{if(CH.thread===b.dataset.mdel)closeThread();},fail);});
 el.querySelectorAll('[data-snowgo]').forEach(b=>b.onclick=()=>go('snowman'));
 el.querySelectorAll('.pii').forEach(b=>b.onclick=()=>{b.textContent=b.dataset.pii;b.classList.add('shown');b.onclick=null;});
 el.querySelectorAll('[data-mban]').forEach(b=>b.onclick=()=>removeMember(b.dataset.mban));
 el.querySelectorAll('[data-thread]').forEach(b=>b.onclick=()=>{const m=byId('messages',b.dataset.thread);if(!m)return;if(opts.home){closeSheet();CH.cur='h:'+m.home_id;go('chat');}openThread(m.id);});}

// ---------- composer: text, emoji, GIFs, @mentions, / commands ----------
function composer(wrap,o){
 wrap.classList.add('compose');
 wrap.innerHTML=`<div class="cpop" hidden></div><div class="ctools"><button type="button" data-tool="emoji" title="Emoji" aria-label="Emoji">🙂</button><button type="button" data-tool="gif" title="GIF or sticker" aria-label="GIF">GIF</button><button type="button" data-tool="at" title="Mention someone" aria-label="Mention">@</button>${SNOW_READY?'<button type="button" data-tool="snowman" title="I\'ve got the snowman" aria-label="Post the snowman">⛄</button>':''}</div><textarea placeholder="${esc(o.placeholder||'Message')}" aria-label="Message"></textarea><button class="b p" data-send>Send</button>`;
 const ta=wrap.querySelector('textarea'),pop=wrap.querySelector('.cpop');let picks=[];
 const close=()=>{pop.hidden=true;pop.innerHTML='';picks=[];};
 const insert=(txt,replaceLen=0)=>{const p=ta.selectionStart;ta.value=ta.value.slice(0,p-replaceLen)+txt+ta.value.slice(ta.selectionEnd);const q=p-replaceLen+txt.length;ta.setSelectionRange(q,q);ta.focus();};
 const send=(extra={})=>{if(!needMe())return;const body=ta.value.trim();if(!body&&!extra.gif_url)return;
  if(hasPII(body))toast('Phone numbers and emails are hidden until someone taps them.');
  const where=typeof o.where==='function'?o.where():o.where;ta.value='';close();
  Store.ins('messages',{...where,author:ME.id,body,mentions:mentionsIn(body),...extra}).catch(e=>{ta.value=body;fail(e);});};
 function list(items,label){picks=items;pop.hidden=!items.length;pop.innerHTML=items.length?`${label?`<div class="cpl">${label}</div>`:''}${items.map((it,i)=>`<button type="button" data-pick="${i}" class="${i?'':'hi'}">${it.html}</button>`).join('')}`:'';}
 function emojiGrid(q){const es=EMOJI.filter(([e,k])=>!q||k.includes(q));pop.hidden=false;
  pop.innerHTML=`<div class="cpl">Emoji${q?` matching "${esc(q)}"`:''}</div><div class="egrid">${es.map(([e,k])=>`<button type="button" data-emoji="${e}" title="${esc(k)}">${e}</button>`).join('')||'<span class="muted small">None found</span>'}</div>`;}
 function suggest(){const pre=ta.value.slice(0,ta.selectionStart);let m;
  if((m=pre.match(/^\/(\w*)$/))){list([['emoji','Pick an emoji'],['gif','Search GIFs and stickers'],['sticker','Halloween stickers'],...(SNOW_READY?[['snowman','Post that you have the snowman']]:[])].filter(([c])=>c.startsWith(m[1])).map(([c,d])=>({html:`<b>/${c}</b> <span class="muted">${d}</span>`,go:()=>{ta.value='';cmd(c,'');}})),'Commands');return;}
  if((m=pre.match(/^\/(gif|emoji|sticker|snowman)\s+(.*)$/))){return;}
  if((m=pre.match(/(^|\s)@([^\s@]*)$/))){const q=m[2].toLowerCase();list(activeMembers().filter(x=>x.id!==ME?.id&&x.name.toLowerCase().includes(q)).slice(0,8).map(x=>({html:`<i class="mini" style="background:${avColor(x.id)}">${esc(initials(x.name))}</i>${esc(x.name)}${homeOfMember(x.id)?` <span class="muted">${esc(homeOfMember(x.id).name)}</span>`:''}`,go:()=>insert('@'+x.name+' ',m[2].length+1)})),'Mention a neighbor');return;}
  if((m=pre.match(/(^|\s):([a-z]{2,})$/))){const q=m[2];list(EMOJI.filter(([e,k])=>k.split(' ').some(w=>w.startsWith(q))).slice(0,8).map(([e,k])=>({html:`<span style="font-size:20px">${e}</span> <span class="muted">:${esc(k.split(' ')[0])}</span>`,go:()=>insert(e+' ',q.length+1)})),'Emoji');return;}
  if(pop.querySelector('[data-pick]'))close();}
 function cmd(c,arg){if(c==='snowman'){takeForm();return;}if(c==='emoji')emojiGrid(arg);else gifPicker(arg,c==='sticker',(u)=>send({gif_url:u}));}
 ta.addEventListener('input',suggest);ta.addEventListener('click',suggest);
 ta.onkeydown=e=>{if(!pop.hidden&&picks.length&&(e.key==='Enter'||e.key==='Tab')){e.preventDefault();const f=picks[0].go;close();f();return;}
  if(e.key==='Escape'&&!pop.hidden){e.preventDefault();e.stopPropagation();close();return;}
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();const m=ta.value.trim().match(/^\/(gif|emoji|sticker|snowman)\s*(.*)$/);if(m){ta.value='';cmd(m[1],m[2]);return;}send();}};
 wrap.querySelector('[data-send]').onclick=()=>{const m=ta.value.trim().match(/^\/(gif|emoji|sticker|snowman)\s*(.*)$/);if(m){ta.value='';cmd(m[1],m[2]);return;}send();};
 wrap.querySelector('.ctools').onclick=e=>{const t=e.target.closest('[data-tool]')?.dataset.tool;if(!t)return;
  if(t==='emoji'){if(!pop.hidden&&pop.querySelector('.egrid'))close();else emojiGrid('');}
  if(t==='gif'||t==='snowman')cmd(t,'');if(t==='at'){insert((/\s$|^$/.test(ta.value.slice(0,ta.selectionStart))?'':' ')+'@');suggest();}};
 pop.onclick=e=>{const p=e.target.closest('[data-pick]'),em=e.target.closest('[data-emoji]');if(p){const f=picks[+p.dataset.pick].go;close();f();}if(em){insert(em.dataset.emoji);}};
 return {ta,focus:()=>ta.focus()};}

// GIF search (GIPHY, family-friendly only) plus the built-in stickers
async function gifPicker(q,stickersOnly,onPick){const key=CFG.giphyKey;const canSearch=LIVE&&key&&!stickersOnly;
 modal(`<h2 style="font-size:24px;margin-bottom:8px">${stickersOnly?'Halloween stickers':'GIFs and stickers'}</h2>${canSearch?`<input id="gQ" placeholder="Search GIFs" value="${esc(q||'')}" aria-label="Search GIFs"><p class="small muted" style="margin:4px 0 10px">Family-friendly GIFs only (rated G). Powered by GIPHY.</p>`:''}
 <div class="ggrid" id="gStk">${Object.entries(STK).map(([k,[l,u]])=>`<button type="button" data-g="sticker:${k}" title="${esc(l)}"><img src="${u}" alt="${esc(l)}"></button>`).join('')}</div>
 ${canSearch?'<div class="ggrid" id="gRes" style="margin-top:10px"></div>':(stickersOnly?'':`<p class="small muted">${LIVE?'GIF search turns on when a free GIPHY key is added to config.js.':'In the demo you get the built-in stickers. GIF search works on your hosted site once a free GIPHY key is added.'}</p>`)}
 <div class="navrow"><span></span><button class="b" id="gX">Cancel</button></div>`,el=>{
  $('#gX').onclick=closeModal;el.onclick=e=>{const b=e.target.closest('[data-g]');if(b){closeModal();onPick(b.dataset.g);}};
  if(!canSearch)return;let t;const run=async()=>{const s=$('#gQ').value.trim();const url=`https://api.giphy.com/v1/gifs/${s?'search':'trending'}?api_key=${encodeURIComponent(key)}&limit=24&rating=g&lang=en${s?'&q='+encodeURIComponent(s):''}`;
   try{const r=await fetch(url);const j=await r.json();$('#gRes').innerHTML=(j.data||[]).map(g=>{const im=g.images||{},full=(im.fixed_height||{}).url||'',sm=(im.fixed_height_small||im.fixed_height||{}).url||'';return gifSrc(full)&&gifSrc(sm)?`<button type="button" data-g="${esc(full.split('?')[0])}"><img src="${esc(sm)}" alt="${esc(g.title||'GIF')}" loading="lazy"></button>`:'';}).join('')||'<p class="muted">No GIFs found.</p>';}catch(e){$('#gRes').innerHTML='<p class="muted">Could not reach the GIF library.</p>';}};
  $('#gQ').oninput=()=>{clearTimeout(t);t=setTimeout(run,350);};run();$('#gQ').focus();});}

// ---------- the chat view ----------
function renderChat(){const el=$('#vChat');
 if(!el.dataset.init){el.dataset.init=1;el.innerHTML=`<div class="chat" id="chatBox"><div class="clist" id="cList"></div><div class="cpane"><div class="chead"><button class="b sm back" id="cBack">Back</button><div style="flex:1"><h3 id="cTitle"></h3><div class="small muted" id="cAbout"></div></div><button class="b sm" id="cHome" hidden>Open home</button><button class="b sm ghost" id="cRules">Chat rules</button></div><div class="msgs" id="cMsgs"></div><div id="cComp"></div></div>
  <div class="tpane" id="tPane" hidden><div class="chead"><div style="flex:1"><h3>Thread</h3><div class="small muted" id="tWhere"></div></div><button class="x" id="tX" aria-label="Close thread">×</button></div><div class="msgs" id="tMsgs"></div><div id="tComp"></div></div></div>`;
  $('#cList').onclick=e=>{if(e.target.closest('#cReq')){requestChannel();return;}const ap=e.target.closest('[data-creq-ok]'),dn=e.target.closest('[data-creq-no]');if(ap){approveChannel(ap.dataset.creqOk);return;}if(dn){Store.upd('channel_requests',dn.dataset.creqNo,{status:'declined'}).then(()=>toast('Request declined'),fail);return;}const b=e.target.closest('[data-c]');if(!b)return;CH.cur=b.dataset.c;closeThread(true);$('#chatBox').classList.add('open');renderChat();};
  $('#cBack').onclick=()=>$('#chatBox').classList.remove('open');$('#cRules').onclick=()=>termsBox(false);
  $('#cHome').onclick=()=>{if(CH.cur.startsWith('h:'))openHome(CH.cur.slice(2),'about');};
  $('#tX').onclick=()=>closeThread();
  composer($('#cComp'),{placeholder:'Message  ( / for commands, @ to mention, : for emoji )',where:()=>CH.cur.startsWith('h:')?{home_id:CH.cur.slice(2)}:{channel:CH.cur}});
  composer($('#tComp'),{placeholder:'Reply in thread',where:()=>{const p=byId('messages',CH.thread);return p?{parent_id:p.id,channel:p.channel||null,home_id:p.home_id||null}:{};}});}
 const chans=[...D.channels].sort((a,b)=>(a.sort||0)-(b.sort||0));
 const last=f=>{const ms=D.messages.filter(f);return ms.length?ms.reduce((a,b)=>a.created_at>b.created_at?a:b):null;};
 const hthreads=D.homes.map(h=>({h,l:last(m=>m.home_id===h.id)})).filter(x=>x.l).sort((a,b)=>b.l.created_at.localeCompare(a.l.created_at));
 const prev=l=>esc(memberName(l.author))+': '+esc(clip(l.body?plainPreview(l.body):'sent a GIF',48));
 $('#cList').innerHTML=`<h4>Planning channels</h4>${chans.map(c=>{const l=last(m=>m.channel===c.id);return `<button data-c="${esc(c.id)}" class="${CH.cur===c.id?'on':''}"><b># ${esc(chanName(c))}</b><small>${l?prev(l):esc(chanAbout(c))}</small></button>`;}).join('')}
  ${chanReqHtml()}<h4>Chat about a home's decorations</h4>${hthreads.map(({h,l})=>`<button data-c="h:${esc(h.id)}" class="${CH.cur==='h:'+h.id?'on':''}"><b>${esc(h.name)}</b><small>${prev(l)}</small></button>`).join('')||'<p class="small muted" style="padding:0 8px">Open any home and use its Chat tab.</p>'}`;
 const isH=CH.cur.startsWith('h:'),c=isH?null:byId('channels',CH.cur),h=isH?byId('homes',CH.cur.slice(2)):null;
 $('#cTitle').textContent=isH?(h?h.name:'Home'):'# '+chanName(c);$('#cAbout').textContent=isH?'Chat about their decorations':chanAbout(c);$('#cHome').hidden=!isH;$('#cComp [data-tool=snowman]')?.toggleAttribute('hidden',CH.cur!==SNOW_CHANNEL);
 const box=$('#cMsgs'),atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<80||!box.dataset.cur||box.dataset.cur!==CH.cur;box.dataset.cur=CH.cur;
 drawMsgs(box,D.messages.filter(m=>!m.parent_id&&(isH?m.home_id===CH.cur.slice(2):m.channel===CH.cur)));if(atEnd)box.scrollTop=1e9;
 drawThread();}
function openThread(id){CH.thread=id;const m=byId('messages',id);if(m){const want=m.home_id?'h:'+m.home_id:m.channel;if(CH.cur!==want){CH.cur=want;}}if(VIEW!=='chat')go('chat');else renderChat();$('#chatBox').classList.add('open','threaded');$('#tPane').hidden=false;$('#tComp textarea').focus();}
function closeThread(quiet){CH.thread=null;const tp=$('#tPane');if(tp)tp.hidden=true;$('#chatBox')?.classList.remove('threaded');}
function drawThread(){if(!CH.thread||!$('#tPane'))return;const p=byId('messages',CH.thread);if(!p){closeThread();return;}
 $('#chatBox').classList.add('threaded');$('#tPane').hidden=false;
 $('#tWhere').textContent=p.home_id?(byId('homes',p.home_id)||{}).name||'':'# '+chanName(byId('channels',p.channel));
 const el=$('#tMsgs');el.innerHTML=`<div class="tparent"></div><div class="tdiv">${repliesTo(p.id).length} repl${repliesTo(p.id).length===1?'y':'ies'}</div><div class="treplies"></div>`;
 drawMsgs(el.querySelector('.tparent'),[p],{noReplies:true});drawMsgs(el.querySelector('.treplies'),repliesTo(p.id),{noReplies:true,empty:'No replies yet.'});el.scrollTop=1e9;}

// ---------- notifications: @mentions and replies to your messages ----------
function notifs(){if(!ME)return [];const seen=ME.seen_at||'';const mine=new Set(D.messages.filter(m=>m.author===ME.id).map(m=>m.id));
 const inThread=new Set(D.messages.filter(m=>m.author===ME.id&&m.parent_id).map(m=>m.parent_id));
 return D.messages.filter(m=>m.author!==ME.id&&((m.mentions||[]).includes(ME.id)||(m.parent_id&&(mine.has(m.parent_id)||inThread.has(m.parent_id))))).sort((a,b)=>b.created_at.localeCompare(a.created_at)).map(m=>({m,unread:m.created_at>seen,why:(m.mentions||[]).includes(ME.id)?'mentioned you':'replied in a thread'}));}
let BELLN=null;
function bellBadge(){const b=$('#navBell');if(!b)return;const un=notifs().filter(x=>x.unread),n=un.length;
 if(BELLN!==null&&n>BELLN&&un[0])toast(`${memberName(un[0].m.author)} ${un[0].why}. Tap the bell to see it.`);BELLN=n;b.querySelector('.cnt').textContent=n||'';b.classList.toggle('has',!!n);b.setAttribute('aria-label',n?`${n} new notifications`:'Notifications');}
function bellBox(){if(!needMe())return;const ns=notifs().slice(0,40);
 sheet('Notifications',ns.length?ns.map(({m,unread,why})=>{const where=m.home_id?(byId('homes',m.home_id)||{}).name:'#'+chanName(byId('channels',m.channel));
  return `<button class="note${unread?' unread':''}" data-goto="${esc(m.id)}"><b>${esc(memberName(m.author))}</b> ${why} <span class="muted">in ${esc(where||'chat')} · ${esc(fmtTime(m.created_at))}</span><div class="small">${esc(clip(m.body?plainPreview(m.body):'sent a GIF',90))}</div></button>`;}).join(''):'<p class="muted">Nothing yet. When someone @mentions you or replies to you, it shows up here.</p>',el=>{
  el.onclick=e=>{const b=e.target.closest('[data-goto]');if(!b)return;const m=byId('messages',b.dataset.goto);if(!m)return;closeSheet();CH.cur=m.home_id?'h:'+m.home_id:m.channel;go('chat');openThread(m.parent_id||m.id);};});
 const now=new Date().toISOString();Store.upd('members',ME.id,{seen_at:now}).then(r=>{ME.seen_at=r.seen_at||now;bellBadge();}).catch(()=>{ME.seen_at=now;bellBadge();});}
