let photoRequest=0;
const cachedPhotos=photoJson('photo-cache.json?v=brand3').catch(()=>({}));
const cleanPhotoFile=f=>String(f||'').split('#')[0].replace(/_/g,' ').trim();
async function photoJson(url){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
  const r=await fetch(url,{signal:controller.signal});
  if(!r.ok)throw Error('HTTP '+r.status);
  const j=await r.json();if(j.error)throw Error(j.error.info);return j;
  }finally{clearTimeout(timer)}
}
let extras;
function nearbyPhoto(p,cache){
  let choice=null,limit=250;
  for(const other of places){
    if(other===p||other.cat==='纪念地'||(!cache[other.id]&&!/\.(jpe?g|png|webp)(#.*)?$/i.test(other.photoFile)))continue;
    const dy=(other.lat-p.lat)*111195,dx=(other.lon-p.lon)*67750;
    if(Math.abs(dx)>limit||Math.abs(dy)>limit)continue;
    const distance=Math.hypot(dx,dy);
    if(distance<limit&&distance>1){limit=distance;choice={other,distance:Math.round(distance)}}
  }
  return choice
}
async function loadPhoto(p,existing,near=null){
  const ticket=++photoRequest,host=existing||document.createElement('figure');
  host.classList?.toggle('context-photo',!!near);host.hidden=false;host.style.margin='12px 0';host.textContent=near?'正在加载周边照片…':'正在加载地点照片…';if(!existing)document.getElementById('detail').append(host);
  const current=()=>ticket===photoRequest&&host.isConnected;
  const plain=s=>new DOMParser().parseFromString(s||'','text/html').body.textContent||'';
  const subject=near?.other||p;
  let file=cleanPhotoFile(subject.photoFile),source=file?'https://commons.wikimedia.org/wiki/'+encodeURIComponent(file):subject.wikidata?'https://www.wikidata.org/wiki/'+encodeURIComponent(subject.wikidata):null;
  function fallback(message,retryable=true){
    if(!current())return;host.replaceChildren();
    const text=document.createElement('p');text.textContent=message;host.append(text);
    if(source){const a=document.createElement('a');a.textContent='查看照片来源';a.href=source;a.target='_blank';a.rel='noopener';host.append(a)}
    if(retryable){const retry=document.createElement('button');retry.textContent='重试照片';retry.onclick=()=>{loadPhoto(p,host)};host.append(retry)}
  }
  try{
    const cache=await cachedPhotos;
    let info=cache[subject.id];if(!current())return;
    if(!info&&!file&&typeof places!=='undefined'){
      extras??=photoJson('photo-extra.json').catch(()=>({}));
      const extra=(await extras)[subject.id];if(!current())return;
      file=cleanPhotoFile(extra?.photoFile);
      if(extra?.album&&!near){
        const actions=document.querySelector('.photo-actions');
        if(actions&&!actions.querySelector('.album')){
          const link=document.createElement('a');link.className='album';link.href=extra.album;
          link.target='_blank';link.rel='noopener';link.textContent='查看地点公开相册 ↗';actions.append(link)
        }
      }
    }
    function missing(){
      if(!near&&typeof places!=='undefined'){
        const candidate=nearbyPhoto(p,cache);
        if(candidate)return loadPhoto(p,host,candidate)
      }
      fallback('暂无关联照片',false)
    }
    if(!info){
      if(!file&&p.wikidata){
        const j=await photoJson('https://www.wikidata.org/w/api.php?origin=*&action=wbgetentities&format=json&props=claims&ids='+encodeURIComponent(p.wikidata));
        const value=j.entities?.[p.wikidata]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
        if(value)file=cleanPhotoFile('File:'+value);if(!current())return;
      }
      if(!file)return missing()
      source='https://commons.wikimedia.org/wiki/'+encodeURIComponent(file);
      const q=new URLSearchParams({origin:'*',action:'query',format:'json',redirects:'1',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'640',titles:file});
      const j=await photoJson('https://commons.wikimedia.org/w/api.php?'+q);if(!current())return;
      const i=Object.values(j.query?.pages||{}).find(x=>x.imageinfo?.length)?.imageinfo?.[0];
      if(!i)return missing()
      info={url:i.thumburl||i.url,source:i.descriptionurl,artist:i.extmetadata?.Artist?.value,license:i.extmetadata?.LicenseShortName?.value};
    }
    if(!current())return;source=info.source||source;
    const img=document.createElement('img');img.alt=subject.name+'的关联照片';
    const caption=document.createElement('figcaption');caption.style.fontSize='12px';caption.textContent=plain(info.artist)+' · '+plain(info.license)+' ';
    if(source){const a=document.createElement('a');a.textContent='照片来源与许可';a.href=source;a.target='_blank';a.rel='noopener';caption.append(a)}
    const timeout=setTimeout(()=>{img.onerror=null;fallback('照片加载超时。')},15000);
    img.onload=()=>clearTimeout(timeout);
    img.onerror=()=>{clearTimeout(timeout);fallback('图片服务器暂时无法访问。可重试或打开来源。')};
    host.replaceChildren(img,caption);
    if(near){
      const label=document.createElement('div');label.className='nearby';
      label.textContent='周边参考 · '+subject.name+'（约 '+near.distance+' 米）';
      host.prepend(label);img.alt='附近的'+subject.name;
    }
    img.src=info.url;
  }catch{fallback('无法连接照片信息服务。地图与文字仍可使用。')}
}
