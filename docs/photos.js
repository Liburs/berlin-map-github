let photoRequest=0;
const cachedPhotos=fetch('photo-cache.json',{signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():{}).catch(()=>({}));
const cleanPhotoFile=f=>String(f||'').split('#')[0].replace(/_/g,' ').trim();
async function photoJson(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  const j=await r.json();if(j.error)throw Error(j.error.info);return j;
}
async function loadPhoto(p){
  const ticket=++photoRequest,host=document.createElement('figure');
  host.style.margin='12px 0';host.textContent='正在加载地点照片…';document.getElementById('detail').append(host);
  const current=()=>ticket===photoRequest&&host.isConnected;
  const plain=s=>new DOMParser().parseFromString(s||'','text/html').body.textContent||'';
  let file=cleanPhotoFile(p.photoFile),source=file?'https://commons.wikimedia.org/wiki/'+encodeURIComponent(file):p.wikidata?'https://www.wikidata.org/wiki/'+encodeURIComponent(p.wikidata):null;
  function fallback(message,retryable=true){
    if(!current())return;host.replaceChildren();
    const text=document.createElement('p');text.textContent=message;host.append(text);
    if(source){const a=document.createElement('a');a.textContent='查看照片来源';a.href=source;a.target='_blank';a.rel='noopener';host.append(a)}
    if(retryable){const retry=document.createElement('button');retry.textContent='重试照片';retry.onclick=()=>{host.remove();loadPhoto(p)};host.append(retry)}
  }
  try{
    let info=(await cachedPhotos)[p.id];if(!current())return;
    if(!info){
      if(!file&&p.wikidata){
        const j=await photoJson('https://www.wikidata.org/w/api.php?origin=*&action=wbgetentities&format=json&props=claims&ids='+encodeURIComponent(p.wikidata));
        const value=j.entities?.[p.wikidata]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
        if(value)file=cleanPhotoFile('File:'+value);if(!current())return;
      }
      if(!file){fallback('该地点暂无关联照片，并非加载故障。',false);return}
      source='https://commons.wikimedia.org/wiki/'+encodeURIComponent(file);
      const q=new URLSearchParams({origin:'*',action:'query',format:'json',redirects:'1',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'640',titles:file});
      const j=await photoJson('https://commons.wikimedia.org/w/api.php?'+q);if(!current())return;
      const i=Object.values(j.query?.pages||{}).find(x=>x.imageinfo?.length)?.imageinfo?.[0];
      if(!i){fallback('来源中未找到此照片，文件可能已移动或删除。');return}
      info={url:i.thumburl||i.url,source:i.descriptionurl,artist:i.extmetadata?.Artist?.value,license:i.extmetadata?.LicenseShortName?.value};
    }
    if(!current())return;source=info.source||source;
    const img=document.createElement('img');img.alt=p.name+'的关联照片';img.style.cssText='width:100%;max-height:270px;object-fit:cover;border-radius:8px';
    const caption=document.createElement('figcaption');caption.style.fontSize='12px';caption.textContent=plain(info.artist)+' · '+plain(info.license)+' ';
    if(source){const a=document.createElement('a');a.textContent='照片来源与许可';a.href=source;a.target='_blank';a.rel='noopener';caption.append(a)}
    const timeout=setTimeout(()=>fallback('图片加载超时，可能无法连接图片服务器。'),15000);
    img.onload=()=>clearTimeout(timeout);
    img.onerror=()=>{clearTimeout(timeout);fallback('图片服务器暂时无法访问。可重试或打开来源。')};
    host.replaceChildren(img,caption);img.src=info.url;
  }catch{fallback('无法连接照片信息服务。地图与文字仍可使用。')}
}
