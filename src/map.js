// ---------- map ----------
const HOOD_LL=GEO.hood.map(p=>[p[1],p[0]]);
const HOOD_BOUNDS=()=>L.latLngBounds(HOOD_LL);
const RSTYLE={primary:[7,'#3a2f47'],secondary:[7,'#3a2f47'],tertiary:[6,'#3a2f47'],motorway:[8,'#3a2f47'],residential:[4,'#332a40'],unclassified:[4,'#332a40'],living_street:[4,'#332a40'],unknown:[3,'#332a40'],footway:[1.5,'#4d6a45'],cycleway:[2,'#4d6a45'],path:[1.5,'#4d6a45'],rail:[2,'#55485f']};
// Draw the neighborhood itself: streets, every house, the boundary. Works with no tile server at all.
function baseLayers(m,opts={}){
 const rend=L.canvas({padding:.3});
 L.polygon(HOOD_LL,{renderer:rend,stroke:false,fillColor:'#1d1626',fillOpacity:1,interactive:false}).addTo(m);
 GEO.roads.forEach(r=>{const s=RSTYLE[r.c]||RSTYLE.unknown;L.polyline(r.p.map(p=>[p[1],p[0]]),{renderer:rend,color:s[1],weight:s[0],opacity:1,interactive:false,dashArray:/foot|cycle|path/.test(r.c)?'4 5':null,lineCap:'round'}).addTo(m);});
 GEO.near.forEach(h=>L.polygon(h.map(p=>[p[1],p[0]]),{renderer:rend,stroke:false,fillColor:'#231c2d',fillOpacity:1,interactive:false}).addTo(m));
 const houses=GEO.houses.map((h,i)=>{const pg=L.polygon(h.map(p=>[p[1],p[0]]),{renderer:rend,color:'#ff7a1a',weight:0,fillColor:'#3b3048',fillOpacity:1,interactive:!!opts.onHouse});
  if(opts.onHouse)pg.on('click',e=>{L.DomEvent.stopPropagation(e);opts.onHouse(i,e.latlng);});return pg.addTo(m);});
 L.polygon(HOOD_LL,{renderer:rend,color:'#ff7a1a',weight:2,opacity:.75,dashArray:'7 7',fill:false,interactive:false}).addTo(m);
 // street names, once per street, at the middle of its longest piece
 const best={};GEO.roads.forEach(r=>{if(!r.n||/foot|cycle|path|rail/.test(r.c))return;const len=r.p.length;const mid=r.p[Math.floor(len/2)];
  if(!HOOD_BOUNDS().pad(.05).contains([mid[1],mid[0]]))return;const d=meters([r.p[0][1],r.p[0][0]],[r.p[len-1][1],r.p[len-1][0]]);if(!best[r.n]||best[r.n].d<d)best[r.n]={d,mid};});
 const lab=L.layerGroup();Object.entries(best).forEach(([n,b])=>{if(b.d<90)return;L.tooltip({permanent:true,direction:'center',className:'st'}).setLatLng([b.mid[1],b.mid[0]]).setContent(esc(n.replace(/^(North|South|East|West) /,s=>s[0]+' ').replace(/ Avenue$/,' Ave').replace(/ Drive$/,' Dr').replace(/ Road$/,' Rd'))).addTo(lab);});
 const showLab=()=>{if(m.getZoom()>=16.5)lab.addTo(m);else lab.remove();};m.on('zoomend',showLab);showLab();
 m.attributionControl.setPrefix(false);m.attributionControl.addAttribution('Streets &amp; houses: Overture Maps / OpenStreetMap (ODbL)');
 return {houses};
}
const MAPF={status:'all',feat:''};
let MAP=null,MB=null,homeLayer=null,tileLayer=null;
function initMap(){
 MAP=L.map('map',{zoomControl:false,zoomSnap:.25,minZoom:14.5,maxZoom:20,maxBounds:HOOD_BOUNDS().pad(1.2)}).fitBounds(HOOD_BOUNDS(),{padding:narrow()?[4,4]:[30,30]});
 L.control.zoom({position:'bottomright'}).addTo(MAP);MB=baseLayers(MAP);homeLayer=L.layerGroup().addTo(MAP);
 $('#mStatus').onclick=e=>{const b=e.target.closest('button');if(!b)return;MAPF.status=b.dataset.v;$$('#mStatus button').forEach(x=>x.classList.toggle('on',x===b));drawHomes();};
 $('#mFeat').innerHTML='<option value="">Any feature</option>'+FEATURES.map(([k,l])=>`<option value="${k}">${esc(l)}</option>`).join('');
 $('#mFeat').onchange=e=>{MAPF.feat=e.target.value;drawHomes();};
 if(LIVE){$('#mTiles').hidden=false;$('#mTiles').onclick=()=>{if(tileLayer){tileLayer.remove();tileLayer=null;}else{tileLayer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:20,maxNativeZoom:19,opacity:.55,attribution:'&copy; OpenStreetMap'}).addTo(MAP);tileLayer.bringToBack();}};}
 drawHomes();
}
const passMap=h=>(MAPF.status==='all'||h.status===MAPF.status)&&(!MAPF.feat||(h.features||[]).includes(MAPF.feat)||seasonsOf(h.id).some(s=>(s.features||[]).includes(MAPF.feat)));
function drawHomes(){if(!MAP)return;homeLayer.clearLayers();MB.houses.forEach(p=>p.setStyle({fillColor:'#3b3048',weight:0}));
 const hs=D.homes.filter(h=>h.lat!=null);
 hs.forEach(h=>{const on=passMap(h),c=SCOL[h.status]||SCOL.maybe,op=on?1:.18;
  if(h.mode==='area'){L.circle(homePt(h),{radius:h.radius_m||40,color:c,weight:2,dashArray:'5 5',opacity:op,fillColor:c,fillOpacity:on?.18:.04}).on('click',()=>openHome(h.id)).bindTooltip(esc(h.name)+' · general area',{className:'ht'}).addTo(homeLayer);}
  else{const i=nearestHouses(homePt(h),1)[0];if(i!=null&&meters(homePt(h),HOUSES[i])<35&&on)MB.houses[i].setStyle({fillColor:c,weight:0});}
  const ic=L.divIcon({className:'',iconSize:[26,26],html:`<div class="mpin" style="background:${c};--glow:${c};opacity:${op};color:#120e18">${esc(initials(h.name))}</div>`});
  L.marker(homePt(h),{icon:ic,opacity:1,zIndexOffset:on?100:0}).on('click',()=>openHome(h.id)).bindTooltip(esc(h.name),{className:'ht',direction:'top',offset:[0,-12]}).addTo(homeLayer);});
 // numbers for the strip at the bottom
 const yes=D.homes.filter(h=>h.status==='yes').length,maybe=D.homes.filter(h=>h.status==='maybe').length;
 const last=D.seasons.filter(s=>s.year===LAST_YEAR),tot=last.reduce((s,x)=>s+(+x.tot_count||0),0),rain=last.filter(s=>s.rained).length;
 $('#mStats').innerHTML=`<div><b class="o">${yes}</b>decorating in ${NEXT_YEAR}</div><div><b>${maybe}</b>maybe</div><div><b>${D.homes.length}</b>of ${HOUSES.length} houses joined</div><div><b>${tot.toLocaleString()}</b>trick-or-treaters counted in ${LAST_YEAR}${rain?` · ${rain} saw rain`:''}</div>`;
 drawSnow();
}
function flyToHome(h){if(MAP&&h.lat!=null)MAP.flyTo(homePt(h),Math.max(MAP.getZoom(),17.5),{duration:.5});}

// Picker used when someone says where they live
function picker(el,init,onPick){
 const m=L.map(el,{zoomSnap:.25,minZoom:14.5,maxZoom:20}).fitBounds(HOOD_BOUNDS(),{padding:[10,10]});
 const st={mode:init.mode||'exact',k:init.houses||5,sel:null,lay:L.layerGroup().addTo(m)};
 const base=baseLayers(m,{onHouse:(i,ll)=>{if(st.mode==='exact')pickHouse(i);else pickArea([ll.lat,ll.lng]);}});
 function show(v){st.lay.clearLayers();base.houses.forEach(p=>p.setStyle({fillColor:'#3b3048'}));if(!v)return;
  if(v.mode==='exact'){const i=nearestHouses([v.lat,v.lon],1)[0];base.houses[i].setStyle({fillColor:'#ff7a1a'});L.circleMarker([v.lat,v.lon],{radius:7,color:'#120e18',weight:2,fillColor:'#ff7a1a',fillOpacity:1}).addTo(st.lay);}
  else L.circle([v.lat,v.lon],{radius:v.radius_m,color:'#ff7a1a',weight:2,dashArray:'5 5',fillColor:'#ff7a1a',fillOpacity:.2}).addTo(st.lay);}
 function pickHouse(i){const a=nearestAddr(HOUSES[i]);const near=a&&meters(HOUSES[i],[a[2],a[1]])<45;
  st.sel={mode:'exact',lat:+HOUSES[i][0].toFixed(6),lon:+HOUSES[i][1].toFixed(6),address:near?a[0]:'',radius_m:null};show(st.sel);onPick(st.sel);}
 function pickAddr(a){const i=nearestHouses([a[2],a[1]],1)[0];st.sel={mode:'exact',lat:+HOUSES[i][0].toFixed(6),lon:+HOUSES[i][1].toFixed(6),address:a[0],radius_m:null};show(st.sel);m.flyTo([a[2],a[1]],18,{duration:.4});onPick(st.sel);}
 function pickArea(p){st.sel={mode:'area',address:null,...blurArea(p,st.k)};show(st.sel);onPick(st.sel);}
 m.on('click',e=>{if(st.mode==='area')pickArea([e.latlng.lat,e.latlng.lng]);});
 if(init.lat!=null){st.sel={...init};show(st.sel);}
 setTimeout(()=>m.invalidateSize(),50);
 return {setMode(md){st.mode=md;st.sel=null;show(null);onPick(null);},setK(k){st.k=k;},pickAddr,map:m};
}
