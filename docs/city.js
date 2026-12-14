let school3,watchdog,loadId=0,revision=0;
const wrap=document.querySelector('.mapwrap'),msg=$('msg'),geo=p=>[p.lon,p.lat];
function note(s){msg.textContent=s;msg.hidden=!s}
function sync3(){
 if(!ready||!active)return;
 revision++;
 city.getSource('places').setData({type:'FeatureCollection',features:filtered.map((p,i)=>({type:'Feature',geometry:{type:'Point',coordinates:geo(p)},properties:{i,revision,c:color[p.cat]}}))})
}
function move3(c,z=16.5){city.easeTo({center:c,zoom:z,pitch:z>=14?55:15,duration:600})}
function toggle3(on){
 active=on;updateRose();requestAnimationFrame(()=>window.paintPlan?.());wrap.classList.toggle('is3',on);
 $('go3').setAttribute('aria-pressed',on);$('go2').setAttribute('aria-pressed',!on);
 clearTimeout(watchdog);note('');
 if(!on){
  if(city&&!ready){city.remove();city=null}
  if(city&&ready){city.stop();const c=city.getCenter();map.setView([c.lat,c.lng],Math.round(city.getZoom()+1),{animate:false})}
  map.invalidateSize();updateCampusBearing();positionPin();window.paintPlan?.();return
 }
 map.stop();const c=map.getCenter(),pos=[c.lng,c.lat],z=Math.max(16.45,map.getZoom()-1);
 map.closePopup();
 if(city){city.resize();updateRose();city.jumpTo({center:pos,zoom:z,pitch:55});sync3();return}
 note('正在加载柏林三维建筑…');
 try{
 city=new maplibregl.Map({container:'city',style:'https://tiles.openfreemap.org/styles/liberty',center:pos,zoom:z,pitch:57,bearing:-24,canvasContextAttributes:{antialias:true},maxPitch:75,maxZoom:19,attributionControl:false});
 city.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-left');
 city.addControl(new maplibregl.AttributionControl({compact:true}));
 watchdog=setTimeout(()=>{if(!ready&&active)fail3('三维底图超时，已返回 2D。请检查网络后重试。')},16000);
 const school=document.createElement('button');school.className='school3';school.textContent='柏林工大';school.onclick=()=>{if(places.length)detail(places[0]);move3([...center].reverse())};
 school3=new maplibregl.Marker({element:school,anchor:'bottom'}).setLngLat([...center].reverse()).addTo(city);
 city.on('rotate',updateRose);
 city.on('move',()=>{if(active){updateCampusBearing();positionPin();window.paintPlan?.()}});
 const instance=city;
 city.on('error',e=>{if(instance===city&&!ready&&!city.getStyle())fail3('三维地图加载失败，已返回 2D。')});
 city.on('load',()=>{
 if(instance!==city)return;
 clearTimeout(watchdog);
 const layer=city.getLayer('building-3d');
 if(layer){
 city.setPaintProperty('building-3d','fill-extrusion-opacity',.98);
 city.setPaintProperty('building-3d','fill-extrusion-color',['interpolate',['linear'],['coalesce',['get','render_height'],6],0,'#fff6df',20,'#ebd2b3',45,'#ce9376',90,'#994d42']);
 }
 city.addSource('places',{type:'geojson',data:{type:'FeatureCollection',features:[]},cluster:true,clusterRadius:36,clusterMaxZoom:15});
 city.addLayer({id:'dots',type:'circle',source:'places',paint:{'circle-radius':['case',['has','point_count'],13,5],'circle-color':['coalesce',['get','c'],'#165c54'],'circle-stroke-width':1.6,'circle-stroke-color':'white'}});
 city.addLayer({id:'count',type:'symbol',source:'places',filter:['has','point_count'],layout:{'text-field':'{point_count_abbreviated}','text-font':['Noto Sans Regular'],'text-size':11,'text-allow-overlap':true},paint:{'text-color':'#ffffff'}});
 // Use the same target for hover and click, including the margin around small dots.
 function pick(point,radius){
   if(wrap.classList.contains('clean'))return;const {x,y}=point;
   const hits=city.queryRenderedFeatures([[x-radius,y-radius],[x+radius,y+radius]],{layers:['dots']});
   let nearest=null,best=Infinity;
   for(const hit of hits){
     const props=hit.properties;
     if(!props.cluster&&props.revision!==revision)continue;
     const pixel=city.project(hit.geometry.coordinates);
     const distance=Math.hypot(pixel.x-x,pixel.y-y);
     if(distance<best){best=distance;nearest=hit}
   }
   return nearest;
 }
 city.on('click',e=>{
   const f=pick(e.point,matchMedia('(pointer: coarse)').matches?10:5);
   if(!f)return;
   if(f.properties.cluster)move3(f.geometry.coordinates,Math.min(18,city.getZoom()+2));
   else if(filtered[f.properties.i]){const p=filtered[f.properties.i];detail(p);if(selected===p)focusPlace(p)}
 });
 city.on('mousemove',e=>{
   const f=pick(e.point,5);
   city.getCanvas().style.cursor=!f?'':f.properties.cluster?'zoom-in':'crosshair';
 });
 city.on('dragstart',()=>city.getCanvas().style.cursor='grabbing');
 city.on('dragend',()=>city.getCanvas().style.cursor='');
 ready=true;sync3();if(typeof setupScene==='function')setupScene();note('');updateCampusBearing();positionPin()
 })
 }catch{fail3('无法开启 3D，请检查浏览器的 WebGL 或硬件加速。')}
}
function fail3(message){
 toggle3(false);note(message);
 watchdog=setTimeout(()=>note(''),6000)
}
$('go3').onclick=()=>{
 if(active)return;
 if(window.maplibregl)return toggle3(true);
 const id=++loadId;
 note('正在启动 3D…');
 const script=document.createElement('script');
 script.src='maplibre.js';
 script.onload=()=>{if(id===loadId)toggle3(true)};
 script.onerror=()=>{if(id===loadId)fail3('3D 组件加载失败，请重试。')};
 document.head.append(script);
};
$('go2').onclick=()=>{loadId++;toggle3(false)};
$('turnL').onclick=()=>city.rotateTo(city.getBearing()-35);
$('turnR').onclick=()=>city.rotateTo(city.getBearing()+35);
$('tilt').onclick=()=>city.easeTo({pitch:city.getPitch()>40?15:60});
$('campus').onclick=bearing.onclick=()=>active?move3([...center].reverse()):map.setView(center,15);
$('extent').onclick=()=>active?city.fitBounds([[13.03,52.332],[13.624,52.693]],{pitch:0,bearing:0,padding:12}):map.fitBounds(ring.getBounds());
$('reset').addEventListener('click',()=>{if(active)move3([...center].reverse())});

function updateRose(){
 const angle=active&&city?-city.getBearing():0;
 $('needle').setAttribute('transform','rotate('+angle+' 48 48)');
 $('rose').querySelectorAll('span').forEach((el,i)=>{
  const a=(angle+i*90)*Math.PI/180;
  el.style.left=(50+34*Math.sin(a))+'%';
  el.style.top=(50-34*Math.cos(a))+'%';
 });
}
$('rose').onclick=()=>{if(active&&city)city.rotateTo(0,{duration:400})};
updateRose();
function focusPlace(p){
 if(wrap.classList.contains('clean'))$('clean3').click();
 const views={'featured-1':[18.3,78,57],'featured-2':[17.1,65,54],'featured-9':[15.58,34,49]};
 const view=views[p.id];
 if(view){
   const [zoom,bearing,pitch]=view;
   city.easeTo({center:geo(p),zoom,bearing,pitch,offset:[0,city.getCanvas().clientHeight*(p.id==='featured-9' ? .34 : .10)],duration:750});
 }else move3(geo(p),Math.max(16.5,city.getZoom()));
}
