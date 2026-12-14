(()=>{
const key='berlin-plan-v1',panel=$('planner'),bar=$('recordBar'),aside=panel.parentElement;
const modes={foot:'步行',bike:'骑行',car:'驾车',transit:'公交'};
let state='off',plan={ids:[],notes:{},start:'featured-0',mode:'foot',date:'',time:'09:00'},index;
let route=null,version=0,controller,delay,lastCall=0,warning='',memory=false;
try{
 const saved=JSON.parse(localStorage.getItem(key));
 if(saved&&Array.isArray(saved.ids)&&saved.notes&&Object.hasOwn(modes,saved.mode))plan=saved;
}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(plan))}catch{memory=true}};
const by=id=>index.get(id),path=()=>[plan.start,...plan.ids.filter(id=>id!==plan.start),plan.start].map(by);
const enabled=()=>plan.ids.some(id=>id!==plan.start);
const overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
overlay.id='planOverlay';overlay.setAttribute('aria-hidden','true');$('map').after(overlay);
let frame;
window.paintPlan=()=>{
 cancelAnimationFrame(frame);
 if(state==='off'){overlay.replaceChildren();return}
 frame=requestAnimationFrame(()=>{
  const project=pair=>active&&city?city.project(pair):map.latLngToContainerPoint([pair[1],pair[0]]);
  const points=path(),line=route?.geometry.coordinates||points.map(p=>[p.lon,p.lat]);
  const coords=line.map(pair=>{const p=project(pair);return Math.round(p.x)+','+Math.round(p.y)}).join(' ');
  const dots=points.slice(0,-1).map((p,i)=>{
   const {x,y}=project([p.lon,p.lat]);
   return '<g transform="translate('+x+' '+y+')"><circle r="13" fill="'+(i?'#b53920':'#13473d')+'" stroke="white" stroke-width="2.5"/><text y="4">'+(i||'起')+'</text></g>';
  });
  overlay.innerHTML=(enabled()?'<polyline points="'+coords+'" stroke="#ffffffcf" stroke-width="7"/><polyline points="'+coords+'" stroke="#af381f" stroke-width="3.5" '+(route?'':'stroke-dasharray="7 6"')+'/>':'')+dots.join('');
 });
};
map.on('move resize zoom',paintPlan);
function fit(){
 const coords=route?.geometry.coordinates||path().map(p=>[p.lon,p.lat]);
 const bounds=L.latLngBounds(coords.map(([x,y])=>[y,x]));
 if(active&&city)city.fitBounds([[bounds.getWest(),bounds.getSouth()],[bounds.getEast(),bounds.getNorth()]],{padding:54,pitch:0,bearing:0,maxZoom:16});
 else map.fitBounds(bounds,{padding:[45,45],maxZoom:17});
}
window.refreshPlanRows=()=>{
 const order=state==='record'?path().slice(0,-1).map(p=>p.id):[];
 document.querySelectorAll('.place').forEach(b=>{
  const n=order.indexOf(b.dataset.place);
  if(n>=0)b.dataset.stop=n||'起';else delete b.dataset.stop;
 });
};
function updateBar(message){
 $('recordStatus').textContent=message||('记录中 · 已选 '+(path().length-2)+' 站　点击地图标记或列表添加');
 $('finishPlan').disabled=!enabled();$('undoStop').disabled=!enabled();
 refreshPlanRows();paintPlan();save();
}
window.planPick=p=>{
 if(state==='off')return false;
 if(state==='edit')return true;
 const n=path().findIndex(q=>q.id===p.id);
 if(n>=0){updateBar(p.name+(n?' 已在第 '+n+' 站':' 是往返起点'));return true}
 plan.ids.push(p.id);
 updateBar('✓ 第 '+(path().length-2)+' 站 · '+p.name);return true
};
function enter(next){
 if(!places.length){$('planStart').textContent='地点加载中，请稍后再点';return}
 index??=new Map(places.map(p=>[p.id,p]));
 plan.ids=[...new Set(plan.ids.filter(id=>index.has(id)))];
 if(!index.has(plan.start))plan.start='featured-0';
 clearPlaceDetail();state=next;
 if(active&&wrap.classList.contains('clean')&&state==='record')$('clean3').click();
 document.body.dataset.plan=state;requestAnimationFrame(()=>{map.invalidateSize();if(active)city.resize();paintPlan()});
 $('planStart').textContent=state==='off'?(enabled()?'我的计划 · '+(path().length-2)+' 站':'＋ 生成计划表'):state==='edit'?'收起计划表':'记录中';
 bar.hidden=state!=='record';panel.hidden=state!=='edit';
 version++;clearTimeout(delay);controller?.abort();route=null;
 if(state==='record'){updateBar();if(innerWidth<=850)bar.scrollIntoView({block:'start'})}
 if(state==='edit'){edit();calculate();if(enabled())fit();aside.scrollTop=0;if(innerWidth<=850)aside.scrollIntoView({block:'start'})}
 if(state==='off')save();
 refreshPlanRows();paintPlan();
}
$('planStart').textContent=plan.ids.length?'我的计划':'＋ 生成计划表';
$('planStart').onclick=()=>enter(state==='off'?(enabled()?'edit':'record'):'off');
$('finishPlan').onclick=()=>enter('edit');
$('pausePlan').onclick=()=>enter('off');
$('undoStop').onclick=()=>{const last=path().at(-2);plan.ids=plan.ids.filter(id=>id!==last.id);updateBar('已撤销 · '+last.name)};
const directions=(a,b)=>'https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:a.lat+','+a.lon,destination:b.lat+','+b.lon,travelmode:({foot:'walking',bike:'bicycling',car:'driving',transit:'transit'})[plan.mode]});
function edit(){
 const stops=path().slice(1,-1);
 panel.innerHTML=`<div class="planHead"><h2>我的计划 <small>${stops.length} 站</small></h2><button data-do="exit">收起</button></div>
 <div class="planInputs"><label>游览日期<input type="date" id="tripDate" value="${esc(plan.date)}"></label><label>柏林出发时间<input id="tripTime" type="time" value="${esc(plan.time)}"></label>
 <label>往返起点<select id="startAt">${['featured-0',...plan.ids.filter(id=>id!=='featured-0')].map(id=>'<option value="'+esc(id)+'" '+(plan.start===id?'selected':'')+'>'+esc(by(id).name)+'</option>').join('')}</select></label>
 <label>交通方式<select id="way">${Object.entries(modes).map(([id,title])=>'<option value="'+id+'" '+(plan.mode===id?'selected':'')+'>'+title+'</option>').join('')}</select></label></div>
 <div class="planActions"><button data-do="add">＋ 继续选点</button><button data-do="fit">查看全程</button></div>
 <div id="routeInfo" role="status"></div>
 <div id="stopRows"></div>
 <div class="planActions"><button data-do="html">导出路线图网页版</button><button data-do="print">打印 / 存为 PDF</button></div>
 <button data-do="csv">仅导出表格 CSV</button><p class="fine">${memory?'浏览器存储不可用，请及时导出。':'自动保存到本浏览器。'}步行、骑行和驾车的坐标会发送至 <a target="_blank" rel="noopener" href="https://routing.openstreetmap.de/about.html">OSRM · FOSSGIS</a> 计算。道路数据 © OpenStreetMap 贡献者 · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">纠错</a>。预计时间不含停留，营业时间请另行核对。</p>
 <button data-do="clear">清空计划</button>`;
 $('tripDate').oninput=e=>{plan.date=e.target.value;save()};
 $('tripTime').oninput=e=>{plan.time=e.target.value;save();timeline()};
 $('way').onchange=e=>{plan.mode=e.target.value;save();calculate()};
 $('startAt').onchange=e=>{plan.start=e.target.value;enter(enabled()?'edit':'record')};
}
function schedule(){
 let minutes=plan.time?Number(plan.time.slice(0,2))*60+Number(plan.time.slice(3)):null;
 return path().map((p,i,all)=>{
  const leg=route?.legs[i-1],travel=leg?Math.ceil(leg.duration/60):null;
  if(i)minutes=travel===null||minutes===null?null:minutes+travel;
  const time=minutes===null?'':(minutes>=1440?'+'+Math.floor(minutes/1440)+'天 ':'')+String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  const stay=i&&i<all.length-1?(plan.notes[p.id]?.stay??0):0;
  if(minutes!==null)minutes+=stay;
  return {p,i,time,stay,travel,km:leg?(leg.distance/1000).toFixed(2):'',label:!i?'出发':i===all.length-1?'返回':i,link:i?directions(all[i-1],p):'',memo:!i||i===all.length-1?'':plan.notes[p.id]?.memo||''};
 });
}
function timeline(){
 schedule().forEach(row=>{const t=$('eta'+row.i);if(t)t.textContent=row.time});
}
function rows(){
 const items=schedule();
 $('stopRows').innerHTML=items.map(({p,i,time,stay,travel,km,label,link,memo})=>`
 ${i?`<a class="leg" target="_blank" rel="noopener" href="${esc(link)}">↓ ${modes[plan.mode]} ${km?km+' km · 约 '+travel+' 分钟':''}　导航 ↗</a>`:''}
 <div class="stop" data-id="${esc(p.id)}"><div class="stopTitle"><b>${label}</b><strong>${esc(p.name)}</strong><time id="eta${i}">${time}</time></div>
 ${i&&i<items.length-1?`<div class="order"><label>停留 <input class="stay" type="number" min="0" max="1440" value="${stay}"> 分</label>
 <button aria-label="上移" data-do="up" ${i===1?'disabled':''}>↑</button><button aria-label="下移" data-do="down" ${i===items.length-2?'disabled':''}>↓</button><button data-do="remove">移除</button></div>
 <input class="memo" placeholder="备注（选填）" aria-label="备注" value="${esc(memo)}">`:''}</div>`).join('');
}
function calculate(){
 clearTimeout(delay);controller?.abort();const ticket=++version;
 route=null;rows();paintPlan();
 const info=$('routeInfo'),points=path();
 info.textContent=plan.mode==='transit'?'公交请逐段查询班次，虚线仅表示顺序。':'正在计算往返路线…';
 if(plan.mode==='transit')return;
 const url='https://routing.openstreetmap.de/routed-'+plan.mode+'/route/v1/driving/'+points.map(p=>p.lon+','+p.lat).join(';')+'?overview=simplified&geometries=geojson';
 delay=setTimeout(async()=>{
  controller=new AbortController();lastCall=Date.now();
  const job=controller,timeout=setTimeout(()=>job.abort(),16000);
  try{
   const response=await fetch(url,{signal:job.signal});
   if(!response.ok)throw Error();
   const data=await response.json(),r=data.routes?.[0];
   if(!r||r.legs.length!==points.length-1)throw Error();
   if(ticket!==version)return;
   route=r;
   info.textContent='往返 '+(r.distance/1000).toFixed(2)+' 公里 · '+modes[plan.mode]+'约 '+r.legs.reduce((n,l)=>n+Math.ceil(l.duration/60),0)+' 分钟（不含停留）';
   const input=document.activeElement,prior=aside.scrollTop;
   const focus=input.closest('.stop')?.dataset.id,kind=input.className,pos=input.selectionStart;
   rows();paintPlan();
   if(focus&&(kind==='memo'||kind==='stay')){
    const field=Array.from(panel.querySelectorAll('.stop')).find(el=>el.dataset.id===focus)?.querySelector('.'+kind);
    field?.focus({preventScroll:true});if(kind==='memo'&&field)field.setSelectionRange(pos,pos);
   }
   aside.scrollTop=prior;
  }catch{
   if(ticket===version)info.innerHTML='未能计算道路路线。虚线仅表示顺序，可逐段导航。 <button data-do="retry">重试</button>';
  }finally{clearTimeout(timeout)}
 },Math.max(500,1150-(Date.now()-lastCall)));
}
panel.addEventListener('input',e=>{
 const el=e.target,id=el.closest('.stop')?.dataset.id;if(!id)return;
 const obj=plan.notes[id]??={};
 if(el.className==='stay'){obj.stay=Math.max(0,Math.min(1440,Math.round(+el.value||0)));if(el.value&&+el.value!==obj.stay)el.value=obj.stay;timeline()}
 if(el.className==='memo')obj.memo=el.value;
 save();
});
panel.addEventListener('click',e=>{
 const act=e.target.closest('button')?.dataset.do;if(!act)return;
 if(act==='exit')return enter('off');
 if(act==='add')return enter('record');
 if(act==='fit'){fit();if(innerWidth<=850)wrap.scrollIntoView({block:'center'});return}
 if(act==='retry')return calculate();
 if(act==='clear'){
  if(confirm('清空当前计划、日期和备注？')){plan={ids:[],notes:{},mode:'foot',start:'featured-0',date:'',time:'09:00'};enter('off')}
  return;
 }
 if(act==='csv'||act==='print'||act==='html')return output(act);
 const id=e.target.closest('.stop')?.dataset.id;
 const ids=plan.ids.filter(x=>x!==plan.start),i=ids.indexOf(id);
 if(i<0)return;
 if(act==='remove')ids.splice(i,1);
 else{const j=i+(act==='up'?-1:1);if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]]}
 plan.ids=plan.start==='featured-0'?ids:[plan.start,...ids];
 const scroll=aside.scrollTop;
 enter(enabled()?'edit':'record');aside.scrollTop=scroll;
});
async function exportMap(points,road){
 const W=1000,H=550,pad=55;
 const line=road?.geometry.coordinates||points.map(p=>[p.lon,p.lat]);
 const ll=points.map(p=>[p.lon,p.lat]);
 const world=([x,y])=>map.options.crs.latLngToPoint(L.latLng(y,x),0);
 const bounds=L.bounds([...ll,...line].map(world)),mid=bounds.getCenter(),size=bounds.getSize();
 const scale=Math.min((W-pad*2)/(size.x||1e-9),(H-pad*2)/(size.y||1e-9),2**19);
 function xy(pt){const a=world(pt);return [W/2+(a.x-mid.x)*scale,H/2+(a.y-mid.y)*scale]}
 const coords=line.map(xy),centerLL=map.options.crs.pointToLatLng(mid,0);
 const bg=await baseImage(centerLL,Math.log2(scale)-1,W,H);
 const fmt=pts=>pts.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ');
 let split=coords.length-2;
 if(road){
  // Find the snapped final stop while following the itinerary in order.
  split=0;
  for(const stop of ll.slice(1,-1)){
   const [x,y]=xy(stop);let nearest=Infinity,best=split;
   for(let k=split;k<coords.length-1;k++){
    const distance=Math.hypot(coords[k][0]-x,coords[k][1]-y);
    if(distance<nearest){nearest=distance;best=k}
   }
   split=best;
  }
 }
 function stroke(pts,color,weight,dash=''){
  return '<polyline points="'+fmt(pts)+'" fill="none" stroke="'+color+'" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>'
 }
 const used=[];
 const pins=ll.slice(0,-1).map((coord,i)=>{
  const [x,y]=xy(coord);let a=x,b=y;
  for(let n=0;n<120&&used.some(v=>Math.hypot(v[0]-a,v[1]-b)<39);n++){
    a=Math.max(22,Math.min(W-22,x+Math.cos(n*2.4)*(40+n*.9)));
    b=Math.max(22,Math.min(H-32,y+Math.sin(n*2.4)*(40+n*.9)));
  }
  used.push([a,b]);
  return `<path d="M${x} ${y} L${a} ${b}" stroke="#243a39" stroke-width="2"/><circle cx="${x}" cy="${y}" r="4" fill="#163e3b"/><circle cx="${a}" cy="${b}" r="17" stroke="white" stroke-width="3" fill="${i?'#a33b20':'#144c43'}"/><text x="${a}" y="${b+6}" fill="white" font-size="17" font-weight="bold" text-anchor="middle">${i||'起'}</text>`
 }).join('');
 const metresPerPx=156543.03*Math.cos(centerLL.lat*Math.PI/180)/scale;
 const unit=10**Math.floor(Math.log10(160*metresPerPx)),distance=([5,2,1].find(n=>n*unit<=160*metresPerPx)||1)*unit;
 return `<div class="mapbox"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" aria-label="计划往返路线图">
 <defs><pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#f3f6f2"/><path d="M0 50V0H50" fill="none" stroke="#c6d7d2"/></pattern></defs>
 <rect width="100%" height="100%" fill="url(#grid)"/>${bg?'<image width="1000" height="550" href="'+bg+'"/>':''}
 ${stroke(coords,'#ffffff',10)}${stroke(coords.slice(0,split+1),'#126659',7,road?'':'10 9')}${stroke(coords.slice(split),'#d54723',5,'12 8')}
 ${pins}
 <g transform="translate(28 27)"><circle r="23" fill="white"/><text text-anchor="middle" y="-3" font-size="13">北</text><path fill="#ac3823" d="M0 0 -7 15 0 11 7 15Z"/></g>
 <rect x="8" y="510" width="192" height="36" rx="6" fill="white"/><path d="M18 532v6h${distance/metresPerPx}v-6" fill="none" stroke="#173734" stroke-width="2"/><text x="18" y="527" font-size="14">${distance>=1000?distance/1000+' km':distance+' m'}</text></svg>
 <div class="legend"><strong>起 · 出发与返回</strong>　① 站点顺序　<span style="color:#126659">━ 去程</span>　<span style="color:#c44220">┄ 返程</span>　${road?'沿道路估算':'顺序示意，非实际道路'}${bg?'':' · 街道底图不可用'}</div>
 <small>${bg?'底图 © OpenFreeMap · OpenMapTiles · ':''}© OpenStreetMap 贡献者 · OSRM / FOSSGIS</small></div>`
}
async function baseImage(centerLL,zoom,width,height){
 let holder,m,timer;
 try{
  if(!window.maplibregl)await new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='maplibre.js';s.onload=resolve;s.onerror=reject;
    timer=setTimeout(reject,8000);document.head.append(s);
  });
  clearTimeout(timer);
  holder=document.createElement('div');
  holder.style.cssText='position:fixed;left:-2000px;top:0;width:'+width+'px;height:'+height+'px;pointer-events:none';
  document.body.append(holder);
  m=new maplibregl.Map({container:holder,style:'https://tiles.openfreemap.org/styles/liberty',center:[centerLL.lng,centerLL.lat],zoom,interactive:false,attributionControl:false,transformStyle:(_,style)=>({...style,layers:style.layers.filter(l=>l.id!=='building-3d'&&!l.id.startsWith('poi_r')).map(l=>l.id==='building'?{...l,maxzoom:24}:l)}),pixelRatio:1.5,canvasContextAttributes:{preserveDrawingBuffer:true}});
  await new Promise((resolve,reject)=>{
   timer=setTimeout(reject,15000);m.once('idle',resolve);m.on('error',e=>{if(!m.getStyle()||e.tile)reject(e)});
  });
  return m.getCanvas().toDataURL('image/jpeg',.92);
 }catch{return ''}finally{clearTimeout(timer);m?.remove();holder?.remove()}
}

async function output(kind){
 const title='柏林计划表 · '+(plan.date||'日期待定')+' · '+modes[plan.mode];
 const header=['顺序','地点','德文名','类型','地址','柏林时间','停留(分)','本段公里','本段分钟','备注','分段导航'];
 const table=schedule().map(r=>[r.label,r.p.name,r.p.de||'',r.p.cat,r.p.address||'',r.time,r.stay||'',r.km,r.travel??'',r.memo,r.link]);
 const status=route?$('routeInfo').textContent:'路线时间未计算，可按顺序逐段导航';
 if(kind!=='csv'){
  const action=panel.querySelector('[data-do="'+kind+'"]');
  const label=action.textContent,ticket=version,before=JSON.stringify(plan);
  action.disabled=true;action.textContent='正在生成路线图…';
  let figure;
  try{
   if(!route&&plan.mode!=='transit'&&$('routeInfo').textContent.includes('正在')){
    alert('路线正在计算，请稍后导出。');return
   }
   figure=await exportMap(path(),route);
   if(ticket!==version||JSON.stringify(plan)!==before){alert('计划已更改，请重新导出。');return}
  }finally{action.disabled=false;action.textContent=label}

  const html=table.map(r=>'<tr>'+[0,1,4,5,6,7,8,9].map(j=>'<td>'+esc(r[j])+'</td>').join('')+'<td>'+(r[10]?'<a href="'+esc(r[10])+'">导航</a>':'')+'</td></tr>').join('');
  $('printPlan').innerHTML='<h1>'+esc(title)+'</h1><p>'+esc(status)+'</p>'+figure+'<table><thead><tr>'+[0,1,4,5,6,7,8,9,10].map(j=>'<th>'+header[j]+'</th>').join('')+'</tr></thead><tbody>'+html+'</tbody></table><p>时间为估算，单位为分钟。路线 © OpenStreetMap 贡献者 · OSRM / FOSSGIS</p>';
  if(kind==='print'){await Promise.all(Array.from($('printPlan').querySelectorAll('image')).map(image=>new Promise(resolve=>{const img=new Image();img.onload=img.onerror=resolve;img.src=image.getAttribute('href')})));window.print();return}
  const a=document.createElement('a');
  const pageHTML='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><style>body{max-width:1050px;margin:24px auto;padding:0 14px;color:#163e3a;font:15px/1.6 system-ui}svg{border-radius:14px}table{border-collapse:collapse;width:100%;font-size:14px;margin-top:15px}td,th{padding:8px;border:1px solid #d4e4de}th{background:#e3eee8;white-space:nowrap}tr{break-inside:avoid}small{color:#536763}a{color:#16574b}.mapbox{break-inside:avoid}h1{font-size:22px}section{overflow:auto}@media print{section{overflow:visible}table{font-size:10px}}</style><body>'+$('printPlan').innerHTML.replace('<table>','<section><table>').replace('</table>','</table></section>')+'</body></html>';
  a.href=URL.createObjectURL(new Blob([pageHTML],{type:'text/html;charset=utf-8'}));a.download='柏林路线-'+(plan.date||'待定')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return;
 }
 const cell=v=>{let s=String(v);if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const data=[['日期','交通方式',...header],...table.map(r=>[plan.date,modes[plan.mode],...r]),[status],['道路数据 © OpenStreetMap 贡献者 · OSRM / FOSSGIS']];
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\uFEFF',data.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 a.download='柏林计划表-'+(plan.date||'待定')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
})();
