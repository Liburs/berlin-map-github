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
async function loadPhoto(p,existing){
  const ticket=++photoRequest,host=existing||document.createElement('figure');
  host.style.margin='12px 0';host.textContent='正在加载地点照片…';if(!existing)document.getElementById('detail').append(host);
  const current=()=>ticket===photoRequest&&host.isConnected;
  const plain=s=>new DOMParser().parseFromString(s||'','text/html').body.textContent||'';
  let file=cleanPhotoFile(p.photoFile),source=file?'https://commons.wikimedia.org/wiki/'+encodeURIComponent(file):p.wikidata?'https://www.wikidata.org/wiki/'+encodeURIComponent(p.wikidata):null;
  function fallback(message,retryable=true){
    if(!current())return;host.replaceChildren();
    const text=document.createElement('p');text.textContent=message;host.append(text);
    if(source){const a=document.createElement('a');a.textContent='查看照片来源';a.href=source;a.target='_blank';a.rel='noopener';host.append(a)}
    if(retryable){const retry=document.createElement('button');retry.textContent='重试照片';retry.onclick=()=>{loadPhoto(p,host)};host.append(retry)}
  }
  try{
    let info=(await cachedPhotos)[p.id];if(!current())return;
    if(!info){
      if(!file&&p.wikidata){
        const j=await photoJson('https://www.wikidata.org/w/api.php?origin=*&action=wbgetentities&format=json&props=claims&ids='+encodeURIComponent(p.wikidata));
        const value=j.entities?.[p.wikidata]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
        if(value)file=cleanPhotoFile('File:'+value);if(!current())return;
      }
      if(!file){fallback('本站暂无关联照片，可在下方 Google 地图链接中查看。',false);return}
      source='https://commons.wikimedia.org/wiki/'+encodeURIComponent(file);
      const q=new URLSearchParams({origin:'*',action:'query',format:'json',redirects:'1',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'640',titles:file});
      const j=await photoJson('https://commons.wikimedia.org/w/api.php?'+q);if(!current())return;
      const i=Object.values(j.query?.pages||{}).find(x=>x.imageinfo?.length)?.imageinfo?.[0];
      if(!i){fallback('来源中未找到此照片，文件可能已移动或删除。');return}
      info={url:i.thumburl||i.url,source:i.descriptionurl,artist:i.extmetadata?.Artist?.value,license:i.extmetadata?.LicenseShortName?.value};
    }
    if(!current())return;source=info.source||source;
    const img=document.createElement('img');img.alt=p.name+'的关联照片';
    const caption=document.createElement('figcaption');caption.style.fontSize='12px';caption.textContent=plain(info.artist)+' · '+plain(info.license)+' ';
    if(source){const a=document.createElement('a');a.textContent='照片来源与许可';a.href=source;a.target='_blank';a.rel='noopener';caption.append(a)}
    const timeout=setTimeout(()=>{img.onerror=null;fallback('照片加载超时。')},15000);
    img.onload=()=>clearTimeout(timeout);
    img.onerror=()=>{clearTimeout(timeout);fallback('图片服务器暂时无法访问。可重试或打开来源。')};
    host.replaceChildren(img,caption);img.src=info.url;
  }catch{fallback('无法连接照片信息服务。地图与文字仍可使用。')}
}
