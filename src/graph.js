// ---------- link analysis ----------
// Manual links people add (teaming up, block party...) plus links the app finds: shared features, next door, chatted.
const AUTO={feat:['Shared features (2+)','#7fd1b9'],near:['Next door / same block','#8a8296'],chat:['Talked in chat','#e8e2d6'],has:['Has this feature','#ff7a1a55']};
const G={show:{team:1,party:1,gear:1,theme:1,inspired:1,feat:1,near:0,chat:1},featNodes:false,sel:null,pos:{},sim:null,t:null};
function linkColor(t){return (LINKT[t]||AUTO[t]||['','#888'])[1];}
function linkLabel(t){return (LINKT[t]||AUTO[t]||[t])[0];}
function graphEdges(){const E=[],hs=D.homes,ids=new Set(hs.map(h=>h.id));
 D.links.forEach(l=>{if(ids.has(l.a)&&ids.has(l.b)&&G.show[l.type])E.push({source:l.a,target:l.b,type:l.type,id:l.id,note:l.note});});
 const feats=h=>new Set([...(h.features||[]),...seasonsOf(h.id).flatMap(s=>s.features||[])]);
 const F=new Map(hs.map(h=>[h.id,feats(h)]));
 for(let i=0;i<hs.length;i++)for(let j=i+1;j<hs.length;j++){const a=hs[i],b=hs[j];
  if(G.show.feat&&!G.featNodes){const sh=[...F.get(a.id)].filter(k=>F.get(b.id).has(k));if(sh.length>=2)E.push({source:a.id,target:b.id,type:'feat',w:sh.length,note:sh.map(k=>FL[k]).join(', ')});}
  if(G.show.near&&a.lat!=null&&b.lat!=null){const d=meters(homePt(a),homePt(b))-(a.radius_m||0)-(b.radius_m||0);if(d<70)E.push({source:a.id,target:b.id,type:'near',note:Math.max(0,Math.round(d))+' m apart'});}}
 if(G.show.chat){const seen=new Map();D.messages.forEach(m=>{if(!m.home_id)return;const mine=homeOfMember(m.author);if(!mine||mine.id===m.home_id||!ids.has(m.home_id))return;const k=[mine.id,m.home_id].sort().join('|');seen.set(k,(seen.get(k)||0)+1);});
  seen.forEach((n,k)=>{const [a,b]=k.split('|');E.push({source:a,target:b,type:'chat',w:n,note:n+' message'+(n>1?'s':'')});});}
 if(G.featNodes)hs.forEach(h=>F.get(h.id).forEach(k=>E.push({source:h.id,target:'f:'+k,type:'has'})));
 return E;}
function renderGraph(){const el=$('#vLinks');
 if(!el.dataset.init){el.dataset.init=1;
  el.innerHTML=`<div class="gwrap"><svg id="gsvg" role="img" aria-label="Link chart of homes"></svg><div class="gside"><div id="gInfo"></div>
  <h3 style="font-size:16px;margin:18px 0 6px">Show links</h3><div class="gopts" id="gOpts">${[...Object.entries(LINKT),...Object.entries(AUTO).filter(([k])=>k!=='has')].map(([k,[l,c]])=>`<label><input type="checkbox" data-k="${k}" ${G.show[k]?'checked':''}><i style="background:${c}"></i>${esc(l)}</label>`).join('')}
  <label style="margin-top:8px"><input type="checkbox" id="gFN">Show features as their own dots</label></div>
  <p class="small muted">Drag dots to arrange. Tap a home to see who it connects to. Scroll or pinch to zoom.</p><button class="b sm" id="gFit">Fit to screen</button></div></div>`;
  $('#gOpts').onchange=e=>{const k=e.target.dataset.k;if(k)G.show[k]=e.target.checked;if(e.target.id==='gFN')G.featNodes=e.target.checked;drawGraph(true);};
  $('#gFit').onclick=fitGraph;
  const svg=d3.select('#gsvg');svg.append('g').attr('id','gRoot');
  G.zoom=d3.zoom().scaleExtent([.2,4]).on('zoom',e=>{G.t=e.transform;d3.select('#gRoot').attr('transform',e.transform);});svg.call(G.zoom).on('dblclick.zoom',null);
  svg.on('click',e=>{if(e.target.id==='gsvg'){G.sel=null;highlight();graphInfo();}});
  new ResizeObserver(()=>{if(G.sim){G.sim.force('center',d3.forceCenter(...gsize().map(v=>v/2)));G.sim.alpha(.1).restart();}}).observe($('#gsvg'));}
 drawGraph(false);graphInfo();}
const gsize=()=>{const r=$('#gsvg').getBoundingClientRect();return [r.width||800,r.height||600];};
function drawGraph(reheat){const [W,H]=gsize();
 const old=new Map((G.nodes||[]).map(n=>[n.id,n]));
 const nodes=D.homes.map(h=>{const o=old.get(h.id);return {id:h.id,kind:'home',h,x:o?.x??W/2+(Math.random()-.5)*300,y:o?.y??H/2+(Math.random()-.5)*300,fx:o?.fx,fy:o?.fy};});
 const edges=graphEdges();
 if(G.featNodes){const used=new Set(edges.filter(e=>e.type==='has').map(e=>e.target));FEATURES.filter(([k])=>used.has('f:'+k)).forEach(([k,l])=>{const o=old.get('f:'+k);nodes.push({id:'f:'+k,kind:'feat',label:l,x:o?.x??W/2+(Math.random()-.5)*200,y:o?.y??H/2+(Math.random()-.5)*200});});}
 G.nodes=nodes;G.edges=edges;
 const root=d3.select('#gRoot');
 const ls=root.selectAll('line.lk').data(edges,d=>d.type+(d.id||'')+(d.source.id||d.source)+'>'+(d.target.id||d.target));
 ls.exit().remove();
 const lsE=ls.enter().insert('line','g').attr('class','lk');lsE.filter(d=>LINKT[d.type]).raise();lsE.append('title');
 const lines=lsE.merge(ls).attr('stroke',d=>linkColor(d.type)).attr('stroke-width',d=>d.type==='feat'?Math.min(4,d.w-.5):d.type==='has'?1.2:d.type==='chat'?1.5+Math.min(3,d.w/2):4.5).attr('stroke-opacity',d=>d.type==='feat'?.45:1).attr('stroke-dasharray',d=>d.type==='near'?'4 4':d.type==='chat'?'2 4':null).attr('stroke-linecap','round');
 lines.select('title').text(d=>linkLabel(d.type)+(d.note?': '+d.note:''));
 const ns=root.selectAll('g.nd').data(nodes,d=>d.id);ns.exit().remove();
 const nE=ns.enter().append('g').attr('class',d=>'nd'+(d.kind==='feat'?' f':''));
 nE.append('circle');nE.append('text').attr('text-anchor','middle');
 const all=nE.merge(ns);
 all.select('circle').attr('r',d=>d.kind==='feat'?7:homeR(d.h)).attr('fill',d=>d.kind==='feat'?'#120e18':(SCOL[d.h.status]||SCOL.maybe)).attr('stroke',d=>d.kind==='feat'?'#ff7a1a':'#120e18').attr('stroke-width',d=>d.kind==='feat'?2.5:2);
 all.select('text').attr('dy',d=>d.kind==='feat'?-12:homeR(d.h)+14).text(d=>d.kind==='feat'?d.label:d.h.name);
 all.on('click',(e,d)=>{e.stopPropagation();G.sel=d.id;highlight();graphInfo();})
  .call(d3.drag().on('start',(e,d)=>{if(!e.active)G.sim.alphaTarget(.2).restart();d.fx=d.x;d.fy=d.y;}).on('drag',(e,d)=>{d.fx=e.x;d.fy=e.y;}).on('end',(e,d)=>{if(!e.active)G.sim.alphaTarget(0);}));
 if(G.sim)G.sim.stop();
 G.sim=d3.forceSimulation(nodes).force('link',d3.forceLink(edges).id(d=>d.id).distance(d=>d.type==='has'?70:d.type==='feat'?130-d.w*8:90).strength(d=>d.type==='feat'?.15:d.type==='near'?.3:.5))
  .force('charge',d3.forceManyBody().strength(d=>d.kind==='feat'?-260:-220)).force('center',d3.forceCenter(W/2,H/2)).force('collide',d3.forceCollide(d=>d.kind==='feat'?30:homeR(d.h)+18))
  .force('x',d3.forceX(W/2).strength(.03)).force('y',d3.forceY(H/2).strength(.04))
  .on('tick',()=>{lines.attr('x1',d=>d.source.x).attr('y1',d=>d.source.y).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);all.attr('transform',d=>`translate(${d.x},${d.y})`);});
 G.sim.alpha(reheat||old.size===0?1:.3).restart();
 if(old.size===0)setTimeout(fitGraph,1600);
 highlight();}
function homeR(h){const s=lastSeason(h.id);return 9+(s?(TURNOUT[s.intensity]?.[1]||0)*3:0);}
function fitGraph(){const ns=G.nodes||[];if(!ns.length)return;const [W,H]=gsize();const xs=ns.map(n=>n.x),ys=ns.map(n=>n.y);const x0=Math.min(...xs)-60,x1=Math.max(...xs)+60,y0=Math.min(...ys)-50,y1=Math.max(...ys)+60;
 const k=Math.min(2,Math.min(W/(x1-x0),H/(y1-y0)));d3.select('#gsvg').transition().duration(400).call(G.zoom.transform,d3.zoomIdentity.translate(W/2-k*(x0+x1)/2,H/2-k*(y0+y1)/2).scale(k));}
function highlight(){const s=G.sel;if(!s){d3.selectAll('g.nd').style('opacity',1);d3.selectAll('line.lk').style('opacity',.85);return;}
 const nb=new Set([s]);(G.edges||[]).forEach(e=>{const a=e.source.id||e.source,b=e.target.id||e.target;if(a===s)nb.add(b);if(b===s)nb.add(a);});
 d3.selectAll('g.nd').style('opacity',d=>nb.has(d.id)?1:.15);d3.selectAll('line.lk').style('opacity',e=>(e.source.id===s||e.target.id===s)?1:.06);}
function connectionsOf(id){return (G.edges||graphEdges()).filter(e=>(e.source.id||e.source)===id||(e.target.id||e.target)===id).map(e=>({e,other:(e.source.id||e.source)===id?(e.target.id||e.target):(e.source.id||e.source)}));}
function graphInfo(){const el=$('#gInfo');if(!el)return;const s=G.sel;
 if(!s){const n=D.homes.length,m=D.links.length;const deg=new Map();(G.edges||[]).forEach(e=>{[e.source.id||e.source,e.target.id||e.target].forEach(x=>deg.set(x,(deg.get(x)||0)+1));});
  const top=[...deg.entries()].filter(([k])=>!String(k).startsWith('f:')).sort((a,b)=>b[1]-a[1]).slice(0,5);
  el.innerHTML=`<h2 style="font-size:22px">Who's connected</h2><p class="muted small">${n} homes, ${m} links people added. Bigger dots had busier Halloweens. Orange is decorating, lilac is maybe.</p>
  ${top.length?`<h3 style="font-size:16px;margin:12px 0 4px">Most connected</h3>${top.map(([k,v])=>{const h=byId('homes',k);return h?`<div class="conn"><span>${esc(h.name)}</span><b>${v}</b></div>`:'';}).join('')}`:''}`;return;}
 if(s.startsWith('f:')){const k=s.slice(2),hs=connectionsOf(s).map(c=>byId('homes',c.other)).filter(Boolean);
  el.innerHTML=`<h2 style="font-size:22px">${esc(FL[k])}</h2><p class="muted small">${hs.length} home${hs.length===1?'':'s'}</p>${hs.map(h=>`<div class="conn"><span>${esc(h.name)}</span><button class="b sm" data-open="${esc(h.id)}">Open</button></div>`).join('')}`;
  el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openHome(b.dataset.open));return;}
 const h=byId('homes',s);if(!h)return;
 el.innerHTML=`<h2 style="font-size:22px">${esc(h.name)}</h2><p>${statusPill(h.status)} ${h.theme?`<span class="muted small">${esc(h.theme)}</span>`:''}</p><button class="b sm p" data-open="${esc(h.id)}">Open home</button>${linksPanel(s)}`;
 el.querySelector('[data-open]').onclick=()=>openHome(s);wireLinkForm(el,s,()=>{drawGraph(false);graphInfo();});
 el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openHome(b.dataset.open));}
function linksPanel(id){const cs=connectionsOf(id).filter(c=>!String(c.other).startsWith('f:'));const others=D.homes.filter(h=>h.id!==id).sort((a,b)=>a.name.localeCompare(b.name));
 return `<h3 style="font-size:16px;margin:16px 0 4px">Connections (${cs.length})</h3>${cs.map(({e,other})=>{const o=byId('homes',other);const can=e.id&&ME&&(isAdmin()||(byId('links',e.id)||{}).created_by===ME.id);
  return o?`<div class="conn"><i style="background:${linkColor(e.type)}"></i><span><b>${esc(o.name)}</b><br><span class="small muted">${esc(linkLabel(e.type))}${e.note?': '+esc(e.note):''}</span></span><button class="b sm" data-open="${esc(o.id)}">Open</button>${can?`<button class="b sm ghost" data-unlink="${esc(e.id)}">Remove</button>`:''}</div>`:'';}).join('')||'<p class="muted small">No connections yet.</p>'}
 ${ME?`<div class="card" style="margin-top:12px"><h3 style="font-size:16px">Add a link</h3><label class="f"><span>With</span><select data-lf="b">${others.map(o=>`<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}</select></label>
 <label class="f"><span>How they're connected</span><select data-lf="type">${Object.entries(LINKT).map(([k,[l]])=>`<option value="${k}">${esc(l)}</option>`).join('')}</select></label><label class="f"><span>Note (optional)</span><input data-lf="note" maxlength="140" placeholder="Sharing the fog machine and a generator"></label><button class="b p sm" data-lf="go">Add link</button></div>`:''}`;}
function wireLinkForm(el,id,after){const go=el.querySelector('[data-lf=go]');if(go)go.onclick=()=>{const b=el.querySelector('[data-lf=b]').value;if(!b)return;
  Store.ins('links',{a:id,b,type:el.querySelector('[data-lf=type]').value,note:el.querySelector('[data-lf=note]').value.trim(),created_by:ME.id}).then(()=>{toast('Link added');after();},fail);};
 el.querySelectorAll('[data-unlink]').forEach(b=>b.onclick=e=>{e.stopPropagation();Store.del('links',b.dataset.unlink).then(after,fail);});}
