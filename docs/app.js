const $=id=>document.getElementById(id),center=[52.5125,13.3269];let active=false,city,ready=false;let places=[],filtered=[],mode='all',shown=40,selected=null;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=x=>{try{const u=new URL(x);return /^https?:$/.test(u.protocol)?u.href:null}catch{return null}};
const palette=['#277e67','#526ec3','#b55d4d','#a45b97','#a07826','#46828f','#7a6b9f'];let color={};
const map=L.map('map',{preferCanvas:true}).setView(center,12);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);L.control.scale({imperial:false}).addTo(map);
const ring=L.circle(center,{radius:20000,color:'#255a48',weight:2,dashArray:'7 7',fillOpacity:.025}).addTo(map);L.marker(center,{icon:L.divIcon({className:'school',html:'校',iconSize:[34,34],iconAnchor:[17,17]}),zIndexOffset:1000,title:'柏林工业大学主校区'}).on('click',()=>{if(places.length)detail(places[0])}).addTo(map);
const clusters=L.markerClusterGroup({chunkedLoading:false,maxClusterRadius:45,showCoverageOnHover:false,removeOutsideVisibleBounds:true}).addTo(map);const markerById=new Map();
const cuisineNames={
 sandwich:'三明治',pastry:'酥点',pasta:'意面',italian:'意大利菜',pizza:'披萨',kebab:'烤肉',coffee_shop:'咖啡',asian:'亚洲菜',vietnamese:'越南菜',burger:'汉堡',german:'德国菜',sushi:'寿司',turkish:'土耳其菜',indian:'印度菜',chinese:'中餐',regional:'地方菜',ice_cream:'冰淇淋',cake:'蛋糕',japanese:'日本料理',greek:'希腊菜',breakfast:'早餐',korean:'韩国料理',thai:'泰国菜',mexican:'墨西哥菜',international:'国际菜',chicken:'鸡肉',french:'法国菜',arab:'阿拉伯菜',mediterranean:'地中海菜',sausage:'香肠',steak_house:'牛排',lebanese:'黎巴嫩菜',salad:'沙拉',spanish:'西班牙菜',bubble_tea:'珍珠奶茶',african:'非洲菜',falafel:'炸豆丸子',tea:'茶饮',croatian:'克罗地亚菜',austrian:'奥地利菜',donut:'甜甜圈',barbecue:'烧烤',seafood:'海鲜',tapas:'西班牙小吃',american:'美式餐饮',persian:'波斯菜',ramen:'拉面',fries:'薯条',waffle:'华夫饼'
};
function placeIcon(type){
 const paths={
  food:'M4 3v6q0 3 3 3t3-3V3M7 3v18M19 3q-5 2-5 11h5m0-11v18',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  shop:'M4 8h16l1 13H3ZM8 10V6a4 4 0 1 1 8 0v4',
  museum:'M2 9l10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
  photo:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  street:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
  route:'M5 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm14-14a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 19h9a3.5 3.5 0 1 0 0-7H8a3.5 3.5 0 1 1 0-7h9',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4'
 };
 return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[type]}"/></svg>`;
}
function detail(p){
 if(window.planPick?.(p))return;
 const panel=document.querySelector('aside'),root=$('detail');
 if(!selected)listOffset=panel.scrollTop;
 selected=p;markSelection();$('back').hidden=false;panel.classList.add('reading');
 const icon=/餐|美食|咖啡|酒吧/.test(p.cat)?'food':/购物|店|商场|市集|手礼|药/.test(p.cat)?'shop':/馆|人文|校园|历史|展览/.test(p.cat)?'museum':'pin';
 const tags=(p.note?.match(/菜系标签：([^。]+)/)?.[1]||'').split(';').filter(Boolean).map(t=>cuisineNames[t.trim()]||t.trim().replaceAll('_',' '));
 const address=p.address&&!p.address.includes('未收录')?p.address:'';
 const nav='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((p.de||p.name)+' '+(address||p.lat+','+p.lon)+' Berlin');
 const link=(url,title)=>safe(url)?`<a target="_blank" rel="noopener" href="${esc(safe(url))}">${title}</a>`:'';
 const distance=p.km===0?(p.lat===center[0]&&p.lon===center[1]?'学校中心':'距校不足 100 米'):p.km<1?'距校约 '+Math.round(p.km*1000)+' 米':'距校约 '+Number(p.km).toFixed(1)+' 公里';
 root.innerHTML=`
 <section class="overview">
   <div class="identity"><strong>${placeIcon(icon)}${esc(p.cat)}</strong><span>${distance} · 直线</span></div>
   <h2>${esc(p.name)}</h2>
   ${p.de&&p.de!==p.name?'<div class="local-name">'+esc(p.de)+'</div>':''}
   ${tags.length?'<div class="flavours">'+esc(tags.join(' · '))+'</div>':''}
   <figure></figure>
   <div class="photo-actions">${link(nav,placeIcon('photo')+'Google 地图照片 ↗')}${link('https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+p.lat+','+p.lon,placeIcon('street')+'附近街景 ↗')}</div>
   ${p.featured&&p.note?'<p>'+esc(p.note.split('。')[0])+'。</p>':''}
   <div class="address">${placeIcon('pin')}<span>${esc(address||'暂无街道地址 · 导航使用坐标')}</span></div>
   ${p.hours?'<p>营业时间 · '+esc(p.hours)+'<br><small>地图记录，实际时间以现场为准</small></p>':''}
   ${p.access?'<p>访问限制 · '+esc(p.access)+'</p>':''}
   ${link(p.website,'地点官网 ↗')}
 </section>
 <details class="fold" id="journey"><summary>${placeIcon('route')}路线与交通预算</summary></details>
 <details class="fold"><summary>${placeIcon('info')}地点资料与来源</summary>
 <div class="records"><p>${p.featured?'中文介绍':'公开地图记录'} · ${esc(p.cat)}</p><p>${esc(p.note)}</p>
 <p>${esc(p.address||'地址未收录')}<br>${p.lat}, ${p.lon}</p>
 ${p.hours?'<p>原始营业时间 · '+esc(p.hours)+'<br>非2027年1月确认安排。</p>':''}
 ${link(p.source,'查看原始资料 ↗')}</div></details>`;
 loadPhoto(p,root.querySelector('figure'));
 renderTravel(p);
 const travel=root.querySelector('.travel');
 travel.querySelector('h3')?.remove();$('journey').append(travel);
 panel.scrollTop=0;
 if(innerWidth<=850)panel.scrollIntoView({block:'center'});
}

function show(p){if(window.planPick?.(p))return;detail(p);if(active){focusPlace(p);return}const m=markerById.get(p.id);if(m&&clusters.hasLayer(m))clusters.zoomToShowLayer(m,()=>{if(selected===p&&markerById.get(p.id)===m)positionPin()});else map.setView([p.lat,p.lon],16)}
function list(){const frag=document.createDocumentFragment();filtered.slice(0,shown).forEach(p=>{const b=document.createElement('button');b.className='place';b.dataset.place=p.id;b.setAttribute('aria-pressed',String(selected===p));b.innerHTML=`<strong>${esc(p.name)}</strong><span><i class="swatch" style="background:${color[p.cat]}"></i>${esc(p.cat)} · ${Number(p.km).toFixed(1)} km${p.featured?' · 中文介绍':''}</span>`;b.onclick=()=>show(p);frag.append(b)});$('list').replaceChildren(frag);window.refreshPlanRows?.();$('more').hidden=shown>=filtered.length;if(!filtered.length)$('list').textContent='没有匹配地点。试试扩大半径、切换全部地点或换个关键词。'}
let listOffset=0;
$('back').onclick=()=>{clearPlaceDetail();document.querySelector('aside').scrollTop=listOffset};
function clearPlaceDetail(){document.querySelector('aside').classList.remove('reading');$('back').hidden=true;selected=null;markSelection();photoRequest++;map.closePopup();$('detail').replaceChildren();const panel=document.querySelector('aside');if(panel)panel.scrollTop=0;}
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
  const x=w/2+dx*factor,y=h/2+dy*factor;
  bearing.style.left=(y>h-135&&x<125?Math.min(150,w/2):x)+'px';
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
