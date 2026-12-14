const $=id=>document.getElementById(id),center=[52.5125,13.3269];let active=false,city,ready=false;let places=[],filtered=[],mode='all',shown=40,selected=null;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=x=>{try{const u=new URL(x);return /^https?:$/.test(u.protocol)?u.href:null}catch{return null}};
const palette=['#277e67','#526ec3','#b55d4d','#a45b97','#a07826','#46828f','#7a6b9f'];let color={};
const map=L.map('map',{preferCanvas:true}).setView(center,12);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);L.control.scale({imperial:false}).addTo(map);
const ring=L.circle(center,{radius:20000,color:'#255a48',weight:2,dashArray:'7 7',fillOpacity:.025}).addTo(map);L.marker(center,{icon:L.divIcon({className:'school',html:'校',iconSize:[34,34],iconAnchor:[17,17]}),zIndexOffset:1000,title:'柏林工业大学主校区'}).on('click',()=>{if(places.length)detail(places[0])}).addTo(map);
const clusters=L.markerClusterGroup({chunkedLoading:false,maxClusterRadius:45,showCoverageOnHover:false,removeOutsideVisibleBounds:true}).addTo(map);const markerById=new Map();
function detail(p){if(!selected)listOffset=document.querySelector('aside').scrollTop;selected=p;markSelection();$('back').hidden=false;const source=safe(p.source),web=safe(p.website);const nav='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((p.de||p.name)+' '+(p.address&&!p.address.includes('未收录')?p.address:`${p.lat},${p.lon}`)+' Berlin');$('detail').innerHTML=`<span class="chosen">✓ 已选中</span> <span class="tag">${esc(p.cat)} · ${p.featured?'中文介绍':'公开地图记录'}</span><h2>${esc(p.name)}</h2>${p.de&&p.de!==p.name?'<p>'+esc(p.de)+'</p>':''}<p>距学校约 ${Number(p.km).toFixed(1)} 公里（直线）</p><p>${esc(p.address||'未提供街道地址，请结合地图点位核对入口')}</p><p>${esc(p.note?.replace('坐标为近似位置；','')||'公开地图收录地点；未逐家核实当前运营状态或适合程度。')}</p>${p.hours?'<p>地图原始营业时间：'+esc(p.hours)+'<br>非2027年1月确认安排。</p>':''}${p.access?'<p>访问标记：'+esc(p.access)+'</p>':''}<p><a href="${nav}" target="_blank" rel="noopener">在 Google 地图查看照片和地点</a>${source?' · <a href="'+esc(source)+'" target="_blank" rel="noopener">查看来源</a>':''}${web?' · <a href="'+esc(web)+'" target="_blank" rel="noopener">地点网站</a>':''}</p>`;loadPhoto(p);const photo=$('detail').querySelector('figure');$('detail').querySelector('h2').after(photo);const links=$('detail').querySelector('a').parentElement;const google=links.querySelector('a');google.textContent='Google 地图照片 ↗';const tools=document.createElement('div');tools.className='photo-actions';tools.append(google);const street=document.createElement('a');street.textContent='附近街景 ↗';street.href='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+p.lat+','+p.lon;street.target='_blank';street.rel='noopener';tools.append(street);photo.after(tools);if(links.firstChild?.nodeType===3)links.firstChild.remove();renderTravel(p);const panel=document.querySelector('aside');panel.scrollTop=0;if(innerWidth<=850)panel.scrollIntoView({block:'center'});}
function show(p){detail(p);if(active){move3(geo(p));return}const m=markerById.get(p.id);if(m&&clusters.hasLayer(m))clusters.zoomToShowLayer(m,()=>{if(selected===p&&markerById.get(p.id)===m)positionPin()});else map.setView([p.lat,p.lon],16)}
function list(){const frag=document.createDocumentFragment();filtered.slice(0,shown).forEach(p=>{const b=document.createElement('button');b.className='place';b.dataset.place=p.id;b.setAttribute('aria-pressed',String(selected===p));b.innerHTML=`<strong>${esc(p.name)}</strong><span><i class="swatch" style="background:${color[p.cat]}"></i>${esc(p.cat)} · ${Number(p.km).toFixed(1)} km${p.featured?' · 中文介绍':''}</span>`;b.onclick=()=>show(p);frag.append(b)});$('list').replaceChildren(frag);$('more').hidden=shown>=filtered.length;if(!filtered.length)$('list').textContent='没有匹配地点。试试扩大半径、切换全部地点或换个关键词。'}
let listOffset=0;
$('back').onclick=()=>{clearPlaceDetail();document.querySelector('aside').scrollTop=listOffset};
function clearPlaceDetail(){$('back').hidden=true;selected=null;markSelection();photoRequest++;map.closePopup();$('detail').replaceChildren();const panel=document.querySelector('aside');if(panel)panel.scrollTop=0;}
let pendingMarkers;
function render(){cancelAnimationFrame(pendingMarkers);clearPlaceDetail();const q=$('search').value.trim().toLowerCase().replace(/ß/g,"ss"),cat=$('category').value,r=Number($('radius').value);filtered=places.filter(p=>(mode==='all'||p.featured)&&(!cat||p.cat===cat)&&p.km<=r&&(!q||[p.name,p.de,p.address,p.cat,p.note].join(' ').toLowerCase().replace(/ß/g,'ss').includes(q))).sort((a,b)=>a.km-b.km);shown=40;clusters.clearLayers();markerById.clear();let next=0;
function addBatch(){const ms=filtered.slice(next,next+800).map(p=>{const m=L.marker([p.lat,p.lon],{icon:L.divIcon({className:'poi',html:'',iconSize:p.featured?[15,15]:[10,10]}),title:p.name}).on('add',()=>{if(m.getElement())m.getElement().style.background=color[p.cat]}).on('click',()=>detail(p));markerById.set(p.id,m);return m});clusters.addLayers(ms);next+=ms.length;if(next<filtered.length)pendingMarkers=requestAnimationFrame(addBatch)}
addBatch();$('summary').textContent=`${mode==='all'?'全部地点':'中文介绍'} · 当前匹配 ${filtered.length.toLocaleString()} 个 / 共 ${places.length.toLocaleString()} 个收录点（按距学校排序）`;$('featured').classList.toggle('active',mode==='featured');$('all').classList.toggle('active',mode==='all');$('featured').setAttribute('aria-pressed',mode==='featured');$('all').setAttribute('aria-pressed',mode==='all');list();if(active)sync3()}
$('featured').onclick=()=>{mode='featured';render()};$('all').onclick=()=>{mode='all';render()};$('category').onchange=render;$('radius').onchange=render;let timer;$('search').oninput=()=>{clearTimeout(timer);timer=setTimeout(render,200)};$('more').onclick=()=>{shown+=40;list()};$('campus').onclick=()=>map.setView(center,15);$('extent').onclick=()=>map.fitBounds(ring.getBounds());$('reset').onclick=()=>{mode='all';$('category').value='';$('radius').value='20';$('search').value='';$('detail').replaceChildren();map.setView(center,12);render()};$('about').onclick=()=>$('info').showModal();$('close').onclick=()=>$('info').close();
Promise.all([fetch('data.json?v=info2').then(r=>{if(!r.ok)throw Error('地点加载失败');return r.json()}),fetch('meta.json').then(r=>r.ok?r.json():{}).catch(()=>({}))]).then(([d,m])=>{places=d.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&p.km<=20);places.forEach(p=>{if(p.cat==='暂不安排')p.cat='博物馆'});[...new Set(places.map(p=>p.cat))].sort().forEach((c,i)=>{color[c]=palette[i%palette.length];$('category').add(new Option(c,c))});$('stamp').textContent='数据快照：'+(m.osmTimestamp||'日期未知');$('scope').textContent=typeof m.scope==='string'?m.scope:'全部地点来源为OpenStreetMap公开标记，中文介绍另附官方旅游或商家来源；收录范围受公开资料完整性限制。';render()}).catch(e=>{$('summary').textContent='地点数据加载失败，请刷新重试。'+e.message});




// Point from the viewport centre toward the campus, inside the map controls.
const bearing=document.createElement('button');
bearing.className='campus-bearing';
bearing.innerHTML='<span aria-hidden="true">↑</span> 学校';
bearing.title='点击回到柏林工业大学主校区';
bearing.setAttribute('aria-label',bearing.title);
$('map').after(bearing);
bearing.onclick=()=>{map.closePopup();map.setView(center,15)};
function updateCampusBearing(){
  const {x:w,y:h}=map.getSize();
  const p=active&&city?city.project([...center].reverse()):map.latLngToContainerPoint(center);
  bearing.hidden=!w||!h||(p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h);
  if(bearing.hidden)return;
  const dx=p.x-w/2,dy=p.y-h/2;
  const factor=Math.min((w/2-48)/Math.abs(dx),(h/2-(dy<0?96:82))/Math.abs(dy));
  bearing.style.left=(w/2+dx*factor)+'px';
  bearing.style.top=(h/2+dy*factor)+'px';
  bearing.firstElementChild.style.transform='rotate('+Math.atan2(dx,-dy)+'rad)';
}
map.on('move zoom resize viewreset',updateCampusBearing);
updateCampusBearing();

const pin=document.createElement('div');
pin.className='selection-pin';
pin.hidden=true;
pin.setAttribute('role','status');
pin.setAttribute('aria-live','polite');
$('map').after(pin);
function markSelection(){
  for(const row of $('list').querySelectorAll('.place')){
    row.setAttribute('aria-pressed',String(selected?.id===row.dataset.place));
  }
  const label=document.createElement('span');label.textContent=selected?'✓ '+selected.name:'';pin.replaceChildren(label);
  positionPin();
}
function positionPin(){
  if(!selected){pin.hidden=true;return}
  const point=active&&city?city.project([selected.lon,selected.lat]):map.latLngToContainerPoint(selected);
  const size=map.getSize();
  pin.hidden=point.x<0||point.y<0||point.x>size.x||point.y>size.y;
  if(pin.hidden)return;
  pin.style.left=point.x+'px';
  pin.style.top=point.y+'px';
  pin.classList.toggle('below',point.y<110);
  const half=pin.offsetWidth/2+5;
  pin.style.setProperty('--shift',Math.max(half-point.x,Math.min(0,size.x-half-point.x))+'px');
}
map.on('move zoom resize viewreset',positionPin);
