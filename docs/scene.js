let night=false,architecture,cleanView=false;
function palette3(){
 const paints={
  background:['#eeeae0','#172333'],park:['#afd3ad','#1b4140'],landcover_wood:['#83b898','#184340'],
  landcover_grass:['#bee0ae','#244945'],landuse_school:['#ebe2cc','#253449'],landuse_residential:['#efeae1','#202c40'],
  landuse_cemetery:['#b7d4af','#24453e'],landuse_pitch:['#97cbb0','#285453'],landuse_hospital:['#efd5c9','#422e43'],
  water:['#6ab9c9','#09283c'],building:['#c6c4b8','#30435d'],landcover_sand:['#f4dfb4','#52463d']
 };
 for(const layer of city.getStyle().layers){
  const {id,type}=layer;
  if(id==='road_area_pattern'){
   city.setLayoutProperty(id,'visibility','none');continue;
  }
  if(id==='dots'||id==='count')continue;
  const pick=pair=>pair[Number(night)];
  if(paints[id])city.setPaintProperty(id,type+'-color',pick(paints[id]));
  if(type==='line'){
   const paint=/waterway/.test(id)?['#64b9c9','#0e374a']:/rail/.test(id)?['#a6a8a6','#445469']:/casing/.test(id)?['#d5cfc2','#253a52']:/primary|motorway/.test(id)?['#f7d099','#e9a45d']:/secondary|tertiary/.test(id)?['#f8e6bd','#aa7853']:/road|bridge|tunnel/.test(id)?['#fffdf7','#536278']:null;
   if(paint)city.setPaintProperty(id,'line-color',pick(paint))
  }
  if(type==='symbol'){
   const hidden=/^poi_r|one_way|highway-shield|highway-name-path/.test(id);
   city.setLayoutProperty(id,'visibility',hidden||cleanView?'none':'visible');
   if(layer.layout?.['text-field']){
    city.setPaintProperty(id,'text-color',pick(['#35525b','#e7e2ca']));
    city.setPaintProperty(id,'text-halo-color',pick(['#fffaf1','#142337']));
    city.setPaintProperty(id,'text-halo-width',1.4);
   }
  }
 }
 if(city.getLayer('building-3d'))city.setPaintProperty('building-3d','fill-extrusion-color',night?'#47607e':'#e2d3c2');
 architecture?.setNight(night);
}
function setupScene(){
 palette3();
 const current=city;
 import('./architecture.js').then(m=>{
  if(city===current){architecture=m.installArchitecture(current,night);updateSun()}
 }).catch(err=>console.warn('Using standard buildings',err));
}
$('clean3').onclick=()=>{
 if(!ready)return;
 cleanView=!cleanView;wrap.classList.toggle('clean',cleanView);$('clean3').setAttribute('aria-pressed',String(cleanView));
 $('clean3').textContent=cleanView?'显示标注':'隐藏标注';
 for(const id of ['dots','count'])city.setLayoutProperty(id,'visibility',cleanView?'none':'visible');
 palette3();
};
// NOAA solar coordinates, apparent sunrise/sunset at -0.833 degrees.
// UTC instants keep the solar calculation independent of the visitor's zone.
function berlinSun(date){
 const rad=Math.PI/180,sin=x=>Math.sin(x*rad),cos=x=>Math.cos(x*rad);
 const t=(date.getTime()/86400000-10957.5)/36525;
 const L=(280.46646+t*(36000.76983+.0003032*t))%360;
 const M=357.52911+t*(35999.05029-.0001537*t);
 const e=.016708634-t*(.000042037+.0000001267*t);
 const C=sin(M)*(1.914602-t*(.004817+.000014*t))+sin(2*M)*(.019993-.000101*t)+.000289*sin(3*M);
 const omega=125.04-1934.136*t;
 const lambda=L+C-.00569-.00478*sin(omega);
 const ob=23+(26+(21.448-t*(46.815+t*(.00059-.001813*t)))/60)/60+.00256*cos(omega);
 const dec=Math.asin(sin(ob)*sin(lambda))/rad;
 const y=Math.tan(ob*rad/2)**2;
 const equation=4/rad*(y*sin(2*L)-2*e*sin(M)+4*e*y*sin(M)*cos(2*L)-.5*y*y*sin(4*L)-1.25*e*e*sin(2*M));
 const lat=52.5125,lon=13.3269;
 const hour=(date.getUTCHours()*60+date.getUTCMinutes()+date.getUTCSeconds()/60+equation)/4+lon-180;
 const altitude=Math.asin(sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(hour))/rad;
 const east=-cos(dec)*sin(hour),north=cos(lat)*sin(dec)-sin(lat)*cos(dec)*cos(hour);
 return {altitude,night:altitude<-.833,east,north};
}
const clocks=['Asia/Shanghai','Europe/Berlin'].map(timeZone=>new Intl.DateTimeFormat('zh-CN',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
function drawClocks(now){
 clocks.forEach((formatter,i)=>{
  const prefix=i?'de':'cn',parts=Object.fromEntries(formatter.formatToParts(now).map(({type,value})=>[type,value]));
  $(prefix+'Date').textContent=parts.year+'.'+parts.month+'.'+parts.day+' '+parts.weekday;
  $(prefix+'Time').textContent=parts.hour+':'+parts.minute;
  $(prefix+'Time').dateTime=now.toISOString();
 });
}
let clockTimer;
function updateSun(){
 clearTimeout(clockTimer);
 const now=new Date(),sun=berlinSun(now),changed=night!==sun.night;
 night=sun.night;
 wrap.classList.toggle('night',night);
 drawClocks(now);$('light3').textContent=night?'☾':'☀';
 $('light3').title='柏林当地时间 · 按主校区日出日落自动切换'+(night?'夜景':'日景');
 if(ready&&changed)palette3();
 architecture?.setSun(sun);
 clockTimer=setTimeout(updateSun,10000-now.getTime()%10000);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateSun()});
window.addEventListener('pageshow',updateSun);
updateSun();
