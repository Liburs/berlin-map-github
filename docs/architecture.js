import * as T from './three.module.js';

// Positions are in local metres. Only the camera matrix uses world coordinates.
const vertexShader=`
attribute vec4 panel;
attribute vec3 tint;
varying vec4 v;
varying vec3 col;
void main(){
 v=panel;col=tint;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform float dusk;
varying vec4 v;
varying vec3 col;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453);}
void main(){
 vec3 c=col;
 if(v.z<0.){c=mix(c,v.z< -2.5?c*vec3(1.,.81,.54):v.z< -1.5?vec3(.32,.58,.72)*(.6+.5*c.g):vec3(1.,.76,.38)*(.8+.2*c.b),dusk);}else if(v.z>0.){
   vec2 st=fract(v.xy);
   vec2 aa=max(fwidth(v.xy),vec2(.002));
   float fade=1.-smoothstep(.28,.83,max(aa.x,aa.y));
   float win=(smoothstep(.18-aa.x,.18+aa.x,st.x)-smoothstep(.82-aa.x,.82+aa.x,st.x))
            *(smoothstep(.23-aa.y,.23+aa.y,st.y)-smoothstep(.84-aa.y,.84+aa.y,st.y));
   float seed=hash(floor(v.xy)+v.w);
   float glow=smoothstep(.56,.64,seed);
   vec3 glass=mix(vec3(.21,.32,.39),vec3(.69,.79,.81),.35*seed+.45*st.y);
   glass=mix(glass,mix(vec3(.055,.12,.21),vec3(1.,.57+.25*seed,.27),glow),dusk);
   c=mix(c,vec3(.155,.225,.33)*(.6+.65*v.z),dusk);
   c*=1.-.15*fade*(1.-smoothstep(.0,.09,st.y));
   c=mix(c,glass,fade*win*.93);
   c*=.81+.19*smoothstep(0.,1.3,v.y);
 }else{
   c=mix(c,c*vec3(.21,.30,.47),dusk);
 }
 gl_FragColor=vec4(c,1.);
}`;

function blocks(map,anchor,scale,sun){
 const factor=Math.min(1.9,1/Math.max(.1,Math.sin(sun.altitude*Math.PI/180)));
 const dx=-sun.east*factor,dy=sun.north*factor;
 const points=[],panels=[],colors=[],shadows=[];
 const coord=ll=>{const m=maplibregl.MercatorCoordinate.fromLngLat(ll);return new T.Vector2((m.x-anchor.x)/scale,(m.y-anchor.y)/scale)};
 const emit=(a,h,u,v,n,k,c)=>{points.push(a.x,a.y,h);panels.push(u,v,n,k);colors.push(...c)};
 const reach=Math.min(3600,Math.max(600,1800*Math.pow(2,16.5-map.getZoom())));
 const seen=new Set();
 const replaced=new Set([2060016430,4963762852,2060046562,1208247612,3978916422,3267723292,2308189312,968804772,3049871742,3049871732,3049871722,3049871762]);
 const footprints=map.querySourceFeatures('openmaptiles',{sourceLayer:'building'});
 for(const f of footprints){
  if(replaced.has(f.id))continue;
  const meta=f.properties,h=Number(meta.render_height??8),bottom=Math.max(0,Number(meta.render_min_height)||0);
  if(!(h>bottom)||meta.hide_3d!=null)continue;
  const g=f.geometry;
  if(!['Polygon','MultiPolygon'].includes(g.type))continue;
  for(const shape of g.type==='Polygon'?[g.coordinates]:g.coordinates){
   const rings=shape.map(r=>r.slice(0,-1).map(coord)).filter(r=>r.length>=3);
   if(!rings.length)continue;
   const outer=rings[0],all=rings.flat();
   if(new T.Box2().setFromPoints(outer).distanceToPoint(new T.Vector2())>reach)continue;
   const key=[f.id,h,outer[0].x,outer[0].y,outer.length].join('/');
   if(seen.has(key))continue;
   seen.add(key);
   const seed=(Number(f.id)||Math.abs(Math.floor(outer[0].x)))%97;
   const wall=[[.95,.90,.81],[.94,.84,.72],[.84,.87,.85],[.93,.79,.67],[.9,.83,.76]][seed%5];
   const roof=seed%6===0?[.73,.45,.34]:seed%3===0?[.71,.76,.75]:[.86,.83,.77];
   const faces=T.ShapeUtils.triangulateShape(outer,rings.slice(1));
   for(const tri of faces){
    for(const i of tri){
     const a=all[i];emit(a,h,0,0,0,0,roof);
     shadows.push(a.x+h*dx,a.y+h*dy,.04);
    }
   }
   for(const ring of rings){
    const sign=(T.ShapeUtils.isClockWise(ring)?1:-1)*(ring===outer?1:-1);
    for(let i=0;i<ring.length;i++){
     const a=ring[i],b=ring[(i+1)%ring.length],len=a.distanceTo(b);
     if(len<.02)continue;
     const n=.78+sign*(.17*(b.y-a.y)+.11*(b.x-a.x))/len;
     const c=wall.map(x=>x*n),u=Math.max(1,Math.round(len/3.4)),floors=Math.max(1,Math.round((h-bottom)/3.6));
     const top=h-Math.min(.6,(h-bottom)*.1),glazed=(h-bottom>4&&len>2.6)?n:0;
     const edge=[.98,.94,.84];
     const band=(z,t,l,r,shade,material)=>{
      for(const [p,x,y,z0] of [[a,0,l,z],[b,u,l,z],[a,0,r,t],[b,u,l,z],[b,u,r,t],[a,0,r,t]])emit(p,z0,x,y,shade,seed,material);
     };
     band(bottom,top,0,floors,glazed,c);
     band(top,h,0,1,0,edge);
     if(bottom===0)shadows.push(a.x,a.y,.04,b.x,b.y,.04,a.x+h*dx,a.y+h*dy,.04,b.x,b.y,.04,b.x+h*dx,b.y+h*dy,.04,a.x+h*dx,a.y+h*dy,.04);
    }
   }
  }
 }
 landmarks(coord,emit,1800);
 groves(map,coord,emit);
 const geom=new T.BufferGeometry(),shade=new T.BufferGeometry();
 for(const [key,arr,size] of [['position',points,3],['panel',panels,4],['tint',colors,3]])geom.setAttribute(key,new T.Float32BufferAttribute(arr,size));
 shade.setAttribute('position',new T.Float32BufferAttribute(shadows,3));
 return {geom,shade,count:seen.size};
}
export function installArchitecture(map,night){
 if(!map.getLayer('building-3d'))return;
 const scene=new T.Scene(),camera=new T.Camera();
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{dusk:{value:night?1:0}}});
 const shadowMaterial=new T.MeshBasicMaterial({color:0x26313f,transparent:true,depthFunc:T.LessDepth,opacity:.11,side:T.DoubleSide,forceSinglePass:true});
 let attempts=0;
 let sun=berlinSun(new Date()),renderer,world,timer,dirty=true,disposed=false,visible=false;
 function native(on){
   if(visible===!on)return;
   visible=!on;
   map.setPaintProperty('building-3d','fill-extrusion-opacity',on ? .98 : 0);
 }
 function rebuild(){
  timer=null;if(disposed||!renderer||map.isMoving()||!dirty)return;
  if(!map.isSourceLoaded('openmaptiles')&&attempts++<15){timer=setTimeout(rebuild,300);return}
  attempts=0;
  dirty=false;
  if(map.getZoom()<15.45){native(true);return}
  try{
   const anchor=maplibregl.MercatorCoordinate.fromLngLat(map.getCenter()),scale=anchor.meterInMercatorCoordinateUnits();
   const {geom,shade,count}=blocks(map,anchor,scale,sun);
   if(!count){geom.dispose();shade.dispose();native(true);return}
   world=new T.Matrix4().makeTranslation(anchor.x,anchor.y,0).scale(new T.Vector3(scale,scale,scale));
   for(const obj of scene.children)obj.geometry.dispose();
   scene.clear();
   for(const mesh of [new T.Mesh(geom,material),new T.Mesh(shade,shadowMaterial)]){
    mesh.frustumCulled=false;scene.add(mesh);
   }
   native(false);map.triggerRepaint();
  }catch(error){native(true);console.warn('Building detail unavailable',error)}
 }
 function request(){dirty=true;if(!timer)timer=setTimeout(rebuild,140)}
 function idle(){if(dirty&&!timer)rebuild()}
 function tiles(e){if(e.sourceId==='openmaptiles'&&e.tile&&e.isSourceLoaded)request()}
 const layer={
  id:'architecture',type:'custom',renderingMode:'3d',
  onAdd(m,gl){
   renderer=new T.WebGLRenderer({canvas:m.getCanvas(),context:gl});
   renderer.autoClear=false;
   m.on('idle',idle);m.on('moveend',request);m.on('sourcedata',tiles);request();
  },
  render(gl,args){
   if(!visible||!world||map.getZoom()<14)return;
   camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(world);
   renderer.resetState();renderer.render(scene,camera);renderer.resetState();
  },
  onRemove(){
   disposed=true;clearTimeout(timer);
   map.off('idle',idle);map.off('moveend',request);map.off('sourcedata',tiles);
   for(const obj of scene.children)obj.geometry.dispose();
   material.dispose();shadowMaterial.dispose();renderer.dispose();
  }
 };
 map.addLayer(layer,'building-3d');
 return {setSun(value){
  const previous=sun;
  shadowMaterial.visible=!value.night;
  if(previous.night!==value.night||Math.abs(previous.east-value.east)>.015||Math.abs(previous.north-value.north)>.015){sun=value;request()}
 },setNight(value){material.uniforms.dusk.value=value?1:0;map.triggerRepaint()}};
}

// Stylized geometry at three known landmarks; all dimensions are illustrative.
function landmarks(coord,emit,reach){
 const lamp=[1,.77,.37],stone=[.91,.82,.65],dark=[.21,.39,.39],glass=[.44,.69,.78];
 function model(origin,warm=false){
  function point(x,y,z){return [new T.Vector2(origin.x+x,origin.y+y),z]}
  function face(a,b,c,d,col,shade=1,lit=0){
   const rgb=col.map(v=>v*shade);
   for(const [v,h] of [a,b,c,a,c,d])emit(v,h,0,0,lit|| (warm?-3:0),0,rgb);
  }
  function ring(x,y,base,top,r,s,color,count=24,lit=0,offset=0){
   const pt=(i,h,w)=>point(x+w*Math.cos(i*2*Math.PI/count+offset),y+w*Math.sin(i*2*Math.PI/count+offset),h);
   for(let i=0;i<count;i++){
    face(pt(i,base,r),pt(i+1,base,r),pt(i+1,top,s),pt(i,top,s),color,.83+.17*Math.sin(2*Math.PI*i/count-.8),lit);
   }
  }
  function box(x,y,z,w,d,h,c){
   const a=x-w/2,b=x+w/2,l=y-d/2,r=y+d/2;
   const corners=[[a,l],[b,l],[b,r],[a,r]];
   const bottom=corners.map(p=>point(...p,z)),top=corners.map(p=>point(...p,z+h));
   for(let i=0;i<4;i++){const j=(i+1)%4;face(bottom[i],bottom[j],top[j],top[i],c,[.75,.72,.97,.91][i])}
   face(...top,c);
  }
  return {ring,box};
 }
 const tv=coord([13.40942,52.52082]);
 if(tv.length()<reach){
  const {ring}=model(tv,true);
  ring(0,0,0,205,8,4.9,stone);
  for(let i=-15;i<15;i++){
   const radius=n=>Math.sqrt(Math.max(0,225-n*n));
   const band=i>=-6&&i<=0;
   ring(0,0,220+i,221+i,radius(i),radius(i+1),band?(i%3?glass:dark):[.86,.9,.91],36,band&&i%3?-1:0);
  }
  ring(0,0,234,259,4,2,stone);
  for(let i=0;i<4;i++)ring(0,0,236+i*5,237+i*5,7,7,dark);
  for(let i=0;i<14;i++)ring(0,0,259+i*7.8,259+(i+1)*7.8,2-i*.12,1.88-i*.12,i%2?[.94,.34,.22]:stone,10);
 }
 const dome=coord([13.376095,52.51859]);
 if(dome.length()<reach){
  const {ring}=model(dome);
  for(let i=0;i<16;i++){
   const radius=n=>19*Math.cos(n*Math.PI/35);
   const z=n=>25+23*Math.sin(n*Math.PI/35);
   ring(0,0,z(i),z(i+1),radius(i),radius(i+1),glass,48,-2);
   ring(0,0,z(i),z(i)+.27,radius(i)+.2,radius(i)+.2,stone,48);
  }
  ring(0,0,47.8,48,3,3,dark);
 }
 const gate=coord([13.377704,52.516275]);
 if(gate.length()<reach){
  const {ring,box}=model(gate,true);
  for(const x of [-5,5])for(const y of [-15,-9.5,-4,4,9.5,15]){
   ring(x,y,0,12,1.05,.82,stone,12);
   box(x,y,11.6,2.25,2.25,.6,stone);
   box(x,y,0,2.5,2.5,.7,stone);
  }
  box(0,0,12,14,34,3.5,stone);
  box(0,0,15.5,15,35,.7,[1,.94,.82]);
  box(0,0,16.2,13.5,33,2.7,stone);
  box(0,0,18.9,14.5,34,.6,[.96,.88,.75]);
  box(0,0,19.5,7,12,1.3,stone);
  for(const y of [-3,-1,1,3]){
   box(1,y,21.7,3,.8,1.2,dark);box(2.4,y,22.6,.8,.7,1.4,dark);
   for(const x of [0,2])box(x,y,20.8,.32,.37,1,dark);
  }
  ring(-1,0,20.8,24.8,1,.4,dark);ring(-1,0,24.8,26,.14,.14,lamp);
 }
}

// Illustrative vegetation only inside mapped woodland polygons.
function groves(map,coord,emit){
 let total=0;
 const inside=(p,r)=>{let on=false;for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[i],b=r[j];
  if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)on=!on
 }return on};
 for(const f of map.querySourceFeatures('openmaptiles',{sourceLayer:'landcover',filter:['==','class','wood']})){
  const g=f.geometry;
  if(g.type!=='MultiPolygon'&&g.type!=='Polygon')continue;
  for(const poly of g.type==='Polygon'?[g.coordinates]:g.coordinates){
   const rings=poly.map(r=>r.map(coord)),bounds=new T.Box2().setFromPoints(rings[0]);
   if(bounds.distanceToPoint(new T.Vector2())>850)continue;
   const start=rings[0][0];
   for(let x=bounds.min.x;x<bounds.max.x;x+=11)for(let y=bounds.min.y;y<bounds.max.y;y+=11){
    if(total>=1350)return;
    if(Math.abs(x)>900||Math.abs(y)>900)continue;
    const seed=Math.abs(Math.sin((x-start.x)*13+(y-start.y)*7));
    const p=new T.Vector2(x+seed*7,y+4*Math.cos(x-start.x));
    if(!inside(p,rings[0])||rings.slice(1).some(r=>inside(p,r)))continue;
    total++;
    const r=2+seed*2.6,h=6+seed*6;
    for(let i=0;i<6;i++){
     const edge=k=>new T.Vector2(p.x+r*Math.cos(k*Math.PI/3),p.y+r*Math.sin(k*Math.PI/3));
     const c=[.21+seed*.11,.44+seed*.18,.34+seed*.08].map(v=>v*(.85+.15*Math.sin(i)));
     for(const [v,z] of [[edge(i),h*.47],[edge(i+1),h*.47],[p,h],[edge(i),h*.47],[edge(i+1),h*.47],[p,0]])emit(v,z,0,0,0,0,c);
    }
   }
  }
 }
}
