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
function metres(a,b,leg){
 return leg?.distance??L.latLng(a.lat,a.lon).distanceTo([b.lat,b.lon]);
}
function distanceSummary(){
 const pts=path();
 const sum=pts.slice(1).reduce((s,p,i)=>s+metres(pts[i],p),0);
 return '各段直线合计 '+(sum/1000).toFixed(2)+' 公里 · 非实际行驶里程';
}
// Use the same ordered legs for the table, drawing and label anchors.
function segments(pts,road){
 return pts.slice(1).map((p,i)=>{
  const a=pts[i],leg=road?.legs[i],d=metres(a,p,leg);
  return {line:leg?.line||[[a.lon,a.lat],[p.lon,p.lat]],km:(d/1000).toFixed(2),back:i===pts.length-2};
 });
}
function routeDrawing(pts,road,project,w,h,pins,print){
 const k=print?1:.76,hw=43*k,hh=14*k;
 const occupied=pins.map(([x,y])=>[x,y,20*k,20*k]);
 if(print)occupied.push([30,28,27,27],[100,h-24,100,24]);
 else occupied.push([w/2,30,w/2,30],[54,h-80,55,55],[w-80,h-45,85,45]);
 const lines=[],leaders=[],labels=[];
 const paths=segments(pts,road).map(s=>({...s,points:s.line.map(project)}));
 const edges=print?paths.flatMap(s=>s.points.slice(1).map((p,i)=>[s.points[i],p])):[];
 function intersects(x,y){
  return edges.some(([a,b])=>{
   if(Math.max(a[0],b[0])<x-hw||Math.min(a[0],b[0])>x+hw||Math.max(a[1],b[1])<y-hh||Math.min(a[1],b[1])>y+hh)return false;
   const dx=b[0]-a[0],dy=b[1]-a[1];
   return Math.abs((x-a[0])*dy-(y-a[1])*dx)<=Math.abs(dx)*hh+Math.abs(dy)*hw;
  });
 }
 for(const {points:path,km,back} of paths){
  const color=back?'#bd4222':'#095f54';
  const coords=path.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ');
  const width=(back?5:7)*k;
  lines.push('<polyline points="'+coords+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+(back?'12 8':road?'none':'9 7')+'"/>');
  const sums=[0];
  for(let i=1;i<path.length;i++)sums.push(sums[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  let best;
  for(const fraction of [.5,.38,.62,.25,.75,.1,.9]){
   const target=fraction*sums.at(-1),j=Math.max(1,sums.findIndex(t=>t>=target));
   const a=path[j-1],b=path[j]||a,t=(target-sums[j-1])/(sums[j]-sums[j-1]||1);
   const x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]);
   if(!print&&(x<0||y<0||x>w||y>h))continue;
   for(let n=0;n<85;n++){
    const angle=n*2.4+(back?1.57:-1.57),r=(22+10*Math.floor(n/6))*k;
    const cx=x+r*Math.cos(angle),cy=y+r*Math.sin(angle);
    if(cx<hw+3||cx>w-hw-3||cy<hh+3||cy>h-hh-3)continue;
    const score=(print&&intersects(cx,cy)?140:0)+r+Math.abs(fraction-.5)*85+occupied.reduce((s,[px,py,pw,ph])=>s+(Math.abs(cx-px)<pw+hw+3&&Math.abs(cy-py)<ph+hh+3?1000:0),0);
    if(!best||score<best.score)best={x,y,cx,cy,score};
    if(score<24*k)break;
   }
   if(best?.score<24*k)break;
  }
  if(!best)continue;
  const {x,y,cx,cy}=best;
  occupied.push([cx,cy,hw,hh]);
  leaders.push(`<path d="M${x} ${y} L${cx} ${cy}" stroke="${color}" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="3" fill="${color}" stroke="white"/>`);
  labels.push(`<g class="leg-distance" transform="translate(${cx} ${cy}) scale(${k})"><rect x="-43" y="-14" width="86" height="28" rx="9" fill="white" stroke="${color}" stroke-width="1.7"/><text y="5" text-anchor="middle" style="font:bold 15px system-ui;fill:${color}">${km} km</text></g>`);
 }
 return lines.join('')+leaders.join('')+labels.join('');
}

let frame,preview=null;
function mapPlan(){
 return preview?.visible?preview:{points:path(),road:route}
}
window.paintPlan=()=>{
 cancelAnimationFrame(frame);
 if(state==='off'){overlay.replaceChildren();return}
 frame=requestAnimationFrame(()=>{
  const project=pair=>active&&city?city.project(pair):map.latLngToContainerPoint([pair[1],pair[0]]);
  const {points,road}=mapPlan();
  const dots=points.slice(0,-1).map((p,i)=>{
   const {x,y}=project([p.lon,p.lat]);
   return '<g transform="translate('+x+' '+y+')"><circle r="13" fill="'+(i?'#b53920':'#13473d')+'" stroke="white" stroke-width="2.5"/><text y="4">'+(i||'起')+'</text></g>';
  });
  const xy=pair=>{const p=project(pair);return [p.x,p.y]};
  const size=map.getSize();
  overlay.innerHTML=(enabled()?routeDrawing(points,road,xy,size.x,size.y,points.map(p=>xy([p.lon,p.lat])),false):'')+dots.join('');
 });
};
map.on('move resize zoom',paintPlan);
function fit(){
 const {points,road}=mapPlan();
 const coords=road?.geometry.coordinates||points.map(p=>[p.lon,p.lat]);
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
function enter(next,ready=null){
 stopOptimization();delayPending=false;
 if(!places.length){$('planStart').textContent='地点加载中，请稍后再点';return}
 index??=new Map(places.map(p=>[p.id,p]));
 plan.ids=[...new Set(plan.ids.filter(id=>index.has(id)))];
 if(!index.has(plan.start))plan.start='featured-0';
 clearPlaceDetail();state=next;
 if(active&&wrap.classList.contains('clean')&&state==='record')$('clean3').click();
 document.body.dataset.plan=state;requestAnimationFrame(()=>{map.invalidateSize();if(active)city.resize();paintPlan()});
 $('planStart').textContent=state==='off'?(enabled()?'生成我的计划 · '+(path().length-2)+' 站':'＋ 生成我的计划'):state==='edit'?'收起计划表':'记录中';
 bar.hidden=state!=='record';panel.hidden=state!=='edit';
 version++;clearTimeout(delay);controller?.abort();route=null;
 if(state==='record'){updateBar();if(innerWidth<=850)bar.scrollIntoView({block:'start'})}
 if(state==='edit'){edit();calculate(ready);if(enabled())fit();aside.scrollTop=0;if(innerWidth<=850)aside.scrollIntoView({block:'start'})}
 if(state==='off')save();
 refreshPlanRows();paintPlan();
}
$('planStart').textContent=plan.ids.length?'生成我的计划':'＋ 生成我的计划';
$('planStart').onclick=()=>enter(state==='off'?(enabled()?'edit':'record'):'off');
$('finishPlan').onclick=()=>enter('edit');
$('pausePlan').onclick=()=>enter('off');
$('undoStop').onclick=()=>{const last=path().at(-2);plan.ids=plan.ids.filter(id=>id!==last.id);updateBar('已撤销 · '+last.name)};
const directions=(a,b)=>'https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:a.lat+','+a.lon,destination:b.lat+','+b.lon,travelmode:({foot:'walking',bike:'bicycling',car:'driving',transit:'transit'})[plan.mode]});
function edit(){
 const stops=path().slice(1,-1);
 panel.innerHTML=`<div class="planHead"><h2>生成我的计划 <small>${stops.length} 站</small></h2><button data-do="exit">收起</button></div>
 <div class="planInputs"><label>游览日期<input type="date" id="tripDate" value="${esc(plan.date)}"></label><label>柏林出发时间<input id="tripTime" type="time" value="${esc(plan.time)}"></label>
 <label>往返起点<select id="startAt">${['featured-0',...plan.ids.filter(id=>id!=='featured-0')].map(id=>'<option value="'+esc(id)+'" '+(plan.start===id?'selected':'')+'>'+esc(by(id).name)+'</option>').join('')}</select></label>
 <label>交通方式<select id="way">${Object.entries(modes).map(([id,title])=>'<option value="'+id+'" '+(plan.mode===id?'selected':'')+'>'+title+'</option>').join('')}</select></label></div>
 <div class="planActions"><button data-do="add">＋ 继续选点</button><button data-do="fit">查看全程</button></div>
 <div id="routeInfo" role="status"></div>
 <section id="optimization"></section>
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
 // Round cumulative travel so the timetable and preview share the same total.
 let seconds=0;
 let minutes=plan.time?Number(plan.time.slice(0,2))*60+Number(plan.time.slice(3)):null;
 return path().map((p,i,all)=>{
  const leg=route?.legs[i-1],prior=Math.round(seconds/60);
  if(leg)seconds+=leg.duration;
  const travel=leg?Math.round(seconds/60)-prior:null;
  if(i)minutes=travel===null||minutes===null?null:minutes+travel;
  const time=minutes===null?'':(minutes>=1440?'+'+Math.floor(minutes/1440)+'天 ':'')+String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  const stay=i&&i<all.length-1?(plan.notes[p.id]?.stay??0):0;
  if(minutes!==null)minutes+=stay;
  return {p,i,time,stay,travel,km:i?(metres(all[i-1],p,leg)/1000).toFixed(2):'',label:!i?'出发':i===all.length-1?'返回':i,link:i?directions(all[i-1],p):'',memo:!i||i===all.length-1?'':plan.notes[p.id]?.memo||''};
 });
}
function timeline(){
 schedule().forEach(row=>{const t=$('eta'+row.i);if(t)t.textContent=row.time});
}
function stopLabel(n){
 const digits='零一二三四五六七八九';
 if(n<10)return '地点'+digits[n];
 if(n<100)return '地点'+(n<20?'':digits[Math.floor(n/10)])+'十'+(n%10?digits[n%10]:'');
 return '地点'+n;
}
function navigationCard(items,i){
 const {link,km,travel,p}=items[i],a=items[i-1].p;
 const from=i===1?'起点':stopLabel(i-1),to=i===items.length-1?'返回起点':stopLabel(i);
 const text=travel===null?'直线 '+km+' 公里':km+' 公里 · 约 '+travel+' 分钟';
 const description=a.name+' → '+p.name+' · '+modes[plan.mode]+' · '+text;
 return `<a class="leg" target="_blank" rel="noopener" href="${esc(link)}" title="${esc(description)}" aria-label="${esc(description)}，打开 Google 地图导航">
 <span class="leg-icon">${placeIcon('route')}</span>
 <span class="leg-info"><strong>${from} → ${to}</strong><span>${modes[plan.mode]} · ${text}</span></span>
 <span class="leg-action">打开导航 <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12 13 3M5 3h8v8"/></svg></span></a>`;
}

function rows(){
 const items=schedule();
 $('stopRows').innerHTML=items.map(({p,i,time,stay,travel,km,label,link,memo})=>`
 ${i?navigationCard(items,i):''}
 <div class="stop" data-id="${esc(p.id)}"><div class="stopTitle"><b>${label}</b><strong>${esc(p.name)}</strong><time id="eta${i}">${time}</time></div>
 ${i&&i<items.length-1?`<div class="order"><label>停留 <input class="stay" type="number" min="0" max="1440" value="${stay}"> 分</label>
 <button aria-label="上移" data-do="up" ${i===1?'disabled':''}>↑</button><button aria-label="下移" data-do="down" ${i===items.length-2?'disabled':''}>↓</button><button data-do="remove">移除</button></div>
 <input class="memo" placeholder="备注（选填）" aria-label="备注" value="${esc(memo)}">`:''}</div>`).join('');
}
let optimizationJob=null,proposal=null,matrixCache=null;
function clearPreview(){
 if(!preview)return;
 preview.job.abort();clearTimeout(preview.timer);preview=null;paintPlan();
}
function showPreview(visible){
 preview.visible=visible;
 for(const btn of panel.querySelectorAll('[data-do^="view-"]')){
  btn.setAttribute('aria-pressed',String(visible===(btn.dataset.do==='view-new')));
 }
 panel.querySelector('.optPath').textContent=mapPlan().points.map(p=>p.name).join(' → ');
 $('mapStatus').textContent=visible?preview.status:'地图显示原方案';
 fit();paintPlan();
}
function startPreview(direct){
 const item=preview={points:[by(plan.start),...proposal.map(by),by(plan.start)],road:null,job:new AbortController(),
  status:direct?'地图预览新方案 · 直线示意':'地图预览新方案 · 正在加载道路，暂用直线示意'};
 showPreview(true);
 if(direct)return;
 item.timer=setTimeout(async()=>{
  if(item!==preview)return;
  try{
   item.road=await fetchRoad(item.points,plan.mode,item.job);
   item.status='地图预览新方案 · 道路路线';
  }catch{item.status='道路加载失败 · 地图仅显示新方案直线示意'}
  if(item===preview&&item.visible){$('mapStatus').textContent=item.status;paintPlan()}
 },Math.max(0,1150-(Date.now()-lastCall)));
}
function stopOptimization(){
 clearPreview();
 optimizationJob?.abort();optimizationJob=null;proposal=null;
}
function canUndo(){
 return plan.before?.start===plan.start&&plan.before.ids.length===plan.ids.length&&plan.before.ids.every(id=>plan.ids.includes(id))
}
function setupOptimization(){
 stopOptimization();
 const count=path().length-2,transit=plan.mode==='transit';
 $('optimization').innerHTML=`<div class="optTitle">${placeIcon('route')}智能路线优化${canUndo()?'<button data-do="restore">恢复原顺序</button>':''}</div>
 ${count<2?'<p>再选一个地点，即可比较往返路线。</p>':`
 <div class="optButtons"><button data-do="distance">${transit?'按直线距离优化':'路程最短'}</button>${transit?'':'<button data-do="duration">用时最少</button>'}</div>
 <small>${transit?'未接入公交班次，仅按直线距离排序。':count>15?'站点较多，使用近似优化。':'按各站间道路数据计算，包含返程。'} 可预览后采用。</small>`}
 <div id="comparison" aria-live="polite"></div>`;
}
async function optimize(target){
 if(optimizationJob)return;
 const points=path().slice(0,-1),mode=plan.mode,box=$('comparison');
 const request=optimizationJob=new AbortController();
 const buttons=$('optimization').querySelectorAll('.optButtons button');
 buttons.forEach(btn=>btn.disabled=true);
 clearPreview();proposal=null;box.textContent='正在比较各站之间的往返路线…';
 let timer;
 try{
  const direct=mode==='transit'||target==='direct';
  if(!direct&&points.length>100)throw Error();
  const coordinates=points.map(p=>p.lon+','+p.lat).join(';');
  const cacheKey=mode+':'+coordinates;
  let matrix;
  if(direct)matrix={distances:points.map(a=>points.map(b=>metres(a,b)))};
  else if(matrixCache?.key===cacheKey)matrix=matrixCache.data;
  else{
   // Share the request interval with the route renderer.
   while(delayPending||Date.now()-lastCall<1150){
    await new Promise(resolve=>setTimeout(resolve,100));
    if(request.signal.aborted)return;
   }
   lastCall=Date.now();timer=setTimeout(()=>request.abort(),18000);
   const url='https://routing.openstreetmap.de/routed-'+mode+'/table/v1/driving/'+coordinates+'?annotations=distance,duration';
   const res=await fetch(url,{signal:request.signal});
   if(!res.ok)throw Error();
   matrix=await res.json();
   if(optimizationJob!==request)return;
   for(const table of [matrix.distances,matrix.durations]){
    if(table?.length!==points.length||!table.every(row=>row.length===points.length&&row.every(x=>Number.isFinite(x)&&x>=0)))throw Error()
   }
   matrixCache={key:cacheKey,data:matrix};
  }
  const cost=target==='duration'?matrix.durations:matrix.distances;
  const result=bestCircuit(cost);
  const before=points.map((_,i)=>i).slice(1);
  const summary=order=>{
   let km=0,seconds=0,last=0;
   for(const j of [...order,0]){
    km+=matrix.distances[last][j];seconds+=matrix.durations?.[last][j]||0;last=j
   }
   return (km/1000).toFixed(2)+' 公里'+(direct?'（直线）':' · 约 '+Math.round(seconds/60)+' 分钟')
  };
  const diff=result.original-result.score;
  const gain=target==='duration'?(diff<60?Math.round(diff)+' 秒':(diff/60).toFixed(1)+' 分钟'):(diff<1000?Math.round(diff)+' 米':(diff/1000).toFixed(2)+' 公里');
  const improved=diff>1e-6;
  const description=direct?'直线距离':target==='duration'?'预计交通时间':'道路距离';
  const msg=improved?(direct?'直线距离减少 ':'预计节省 ')+gain:result.exact?'按'+description+'，当前顺序已最优。':'未找到更好的顺序。';
  const names=[0,...result.order,0].map(i=>esc(points[i].name)).join(' → ');
  if(improved)proposal=result.order.map(i=>points[i].id);
  box.innerHTML=`<strong>${msg}</strong>${improved?`<div class="compareRoutes">
    <button data-do="view-old">原方案<span>${summary(before)}</span></button>
    <button data-do="view-new">新方案<span>${summary(result.order)}</span></button>
   </div><small id="mapStatus"></small>`:`<p>原顺序　${summary(before)}</p>`}
   ${improved?`<p class="optPath"></p>`:''}
   <small>${result.exact?'精确比较':'近似方案'} · ${direct?'不代表实际路程或公交用时。':'按分段估算，不含停留、实时路况或营业时间限制。采用后更新计划表。'}</small>
   <div class="optButtons">${improved?'<button data-do="apply">采用新顺序</button>':''}<button data-do="dismiss">${improved?'保留原顺序':'知道了'}</button></div>`;
  if(improved)startPreview(direct);
 }catch{
  if(optimizationJob===request)box.innerHTML='<p>未取得完整道路数据，原顺序已保留。</p><button data-do="direct">改按直线距离比较</button>';
 }finally{
  clearTimeout(timer);
  if(optimizationJob===request)optimizationJob=null;
  buttons.forEach(btn=>btn.disabled=false);
 }
}

let delayPending=false;
async function fetchRoad(points,mode,job){
 const url='https://routing.openstreetmap.de/routed-'+mode+'/route/v1/driving/'+points.map(p=>p.lon+','+p.lat).join(';')+'?overview=false&steps=true&geometries=geojson';
 lastCall=Date.now();
 const timeout=setTimeout(()=>job.abort(),16000);
  try{
   const response=await fetch(url,{signal:job.signal});
   if(!response.ok)throw Error();
   const data=await response.json(),r=data.routes?.[0];
   if(!r||r.legs.length!==points.length-1)throw Error();
   for(const leg of r.legs){
    leg.line=leg.steps.flatMap(step=>step.geometry.coordinates);
    if(leg.line.length<2||!Number.isFinite(leg.distance))throw Error();
   }
   r.geometry={coordinates:r.legs.flatMap(leg=>leg.line)};
   return r;
  }finally{clearTimeout(timeout)}
}
function calculate(ready=null){
 setupOptimization();delayPending=false;
 clearTimeout(delay);controller?.abort();const ticket=++version;
 route=null;rows();paintPlan();
 const info=$('routeInfo'),points=path();
 info.textContent=plan.mode==='transit'?distanceSummary()+'。公交用时请逐段查询。':'正在计算往返路线…';
 if(plan.mode==='transit')return;
 const update=r=>{
   route=r;
   info.textContent='往返 '+(r.distance/1000).toFixed(2)+' 公里 · '+modes[plan.mode]+'约 '+Math.round(r.legs.reduce((n,l)=>n+l.duration,0)/60)+' 分钟（不含停留）';
   const input=document.activeElement,prior=aside.scrollTop;
   const focus=input.closest('.stop')?.dataset.id,kind=input.className,pos=input.selectionStart;
   rows();paintPlan();
   if(focus&&(kind==='memo'||kind==='stay')){
    const field=Array.from(panel.querySelectorAll('.stop')).find(el=>el.dataset.id===focus)?.querySelector('.'+kind);
    field?.focus({preventScroll:true});if(kind==='memo'&&field)field.setSelectionRange(pos,pos);
   }
   aside.scrollTop=prior;
 };
 if(ready){update(ready);return}
 delayPending=true;delay=setTimeout(async()=>{
  delayPending=false;
  controller=new AbortController();
  try{
   const r=await fetchRoad(points,plan.mode,controller);
   if(ticket===version)update(r);
  }catch{
   if(ticket===version)info.innerHTML=distanceSummary()+'。未能计算道路路线。虚线仅表示顺序，可逐段导航。 <button data-do="retry">重试</button>';
  }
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
 if(['distance','duration','direct'].includes(act))return optimize(act);
 if(preview&&(act==='view-old'||act==='view-new')){
  showPreview(act==='view-new');
  if(innerWidth<=850)wrap.scrollIntoView({block:'center'});
  return;
 }
 if(act==='dismiss'){setupOptimization();fit();return}
 if(act==='apply'&&proposal){
  plan.before={ids:plan.ids.slice(),start:plan.start};
  plan.ids=plan.ids.includes(plan.start)?[plan.start,...proposal]:proposal.slice();
  return enter('edit',preview?.road);
 }
 if(act==='restore'&&canUndo()){
  plan.ids=plan.before.ids;delete plan.before;return enter('edit');
 }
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
 <polyline points="${fmt(coords)}" fill="none" stroke="white" stroke-width="10"/>${routeDrawing(points,road,xy,W,H,used,true)}
 ${pins}
 <g transform="translate(28 27)"><circle r="23" fill="white"/><text text-anchor="middle" y="-3" font-size="13">北</text><path fill="#ac3823" d="M0 0 -7 15 0 11 7 15Z"/></g>
 <rect x="8" y="510" width="192" height="36" rx="6" fill="white"/><path d="M18 532v6h${distance/metresPerPx}v-6" fill="none" stroke="#173734" stroke-width="2"/><text x="18" y="527" font-size="14">${distance>=1000?distance/1000+' km':distance+' m'}</text></svg>
 <div class="legend"><strong>起 · 出发与返回</strong>　① 站点顺序　<span style="color:#126659">━ 去程</span>　<span style="color:#c44220">┄ 返程</span>　${road?'沿道路估算':'直线距离，非行驶里程'}${bg?'':' · 街道底图不可用'}</div>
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
 const header=['顺序','地点','德文名','类型','地址','柏林时间','停留(分)',route?'本段公里':'直线公里','本段分钟','备注','分段导航'];
 const table=schedule().map(r=>[r.label,r.p.name,r.p.de||'',r.p.cat,r.p.address||'',r.time,r.stay||'',r.km,r.travel??(r.i?'待查':''),r.memo,r.link]);
 const status=route?$('routeInfo').textContent:distanceSummary()+'。用时请逐段查询。';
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

  const html=table.map(r=>'<tr>'+[0,1,4,5,6,7,8,9].map(j=>'<td>'+esc(r[j])+'</td>').join('')+'<td>'+(r[10]?'<a href="'+esc(r[10])+'" class="navLink">导航 ↗</a>':'')+'</td></tr>').join('');
  $('printPlan').innerHTML='<h1>'+esc(title)+'</h1><p>'+esc(status)+'</p>'+figure+'<table><thead><tr>'+[0,1,4,5,6,7,8,9,10].map(j=>'<th>'+header[j]+'</th>').join('')+'</tr></thead><tbody>'+html+'</tbody></table><p>时间为估算，单位为分钟。路线 © OpenStreetMap 贡献者 · OSRM / FOSSGIS</p>';
  if(kind==='print'){await Promise.all(Array.from($('printPlan').querySelectorAll('image')).map(image=>new Promise(resolve=>{const img=new Image();img.onload=img.onerror=resolve;img.src=image.getAttribute('href')})));window.print();return}
  const a=document.createElement('a');
  const pageHTML='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><style>body{max-width:1050px;margin:24px auto;padding:0 14px;color:#163e3a;font:15px/1.6 system-ui}svg{border-radius:14px}table{border-collapse:collapse;width:100%;font-size:14px;margin-top:15px}td,th{padding:8px;border:1px solid #d4e4de}th{background:#e3eee8;white-space:nowrap}tr{break-inside:avoid}small{color:#536763}a{color:#16574b}.navLink{white-space:nowrap;background:#16574b;color:white;padding:6px 9px;text-decoration:none;border-radius:6px;display:inline-block}.mapbox{break-inside:avoid}h1{font-size:22px}section{overflow:auto}@media print{section{overflow:visible}table{font-size:10px}}</style><body>'+$('printPlan').innerHTML.replace('<table>','<section><table>').replace('</table>','</table></section>')+'</body></html>';
  a.href=URL.createObjectURL(new Blob([pageHTML],{type:'text/html;charset=utf-8'}));a.download='柏林路线-'+(plan.date||'待定')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return;
 }
 const cell=v=>{let s=String(v);if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const data=[['日期','交通方式',...header],...table.map(r=>[plan.date,modes[plan.mode],...r]),[status],['道路数据 © OpenStreetMap 贡献者 · OSRM / FOSSGIS']];
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\uFEFF',data.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 a.download='柏林计划表-'+(plan.date||'待定')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
})();
