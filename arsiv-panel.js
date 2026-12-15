"use strict";
function startPanel(props,exit){
 const web=props.field.get("name")==="seriler",type=web?"webtoon":"anime",name=web?"Webtoonlar":"Animeler";
 const clone=x=>JSON.parse(JSON.stringify(x)),base=clone(props.value);
 const states={"":"Belirtilmedi",izliyorum:web?"Okuyorum":"İzliyorum",bekliyorum:"Yeni bölüm bekliyorum",...(!web&&{sezon_bekliyorum:"Yeni sezon bekliyorum"}),bitirdim:"Bitirdim",biraktim:"Bıraktım",izleyecegim:web?"Okuyacağım":"İzleyeceğim"};
 const host=document.createElement("dialog");
 host.style.cssText="padding:0;border:0;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;background:#0c1019;color:#edf2ff";
 const mount=document.createElement('div');host.append(mount);const root=mount.attachShadow({mode:"open"});
 root.innerHTML='<link rel="stylesheet" href="/arsiv-panel.css?v=1"><div id="app"></div><div id="mask" hidden></div><div role="status" id="toast" hidden></div>';
 document.body.append(host);
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],app=$("#app"),mask=$("#mask");
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const paths={home:'M3 10 12 3l9 7v11h-7v-7H10v7H3Z',list:'M4 5h16M4 12h16M4 19h16',star:'m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1Z',history:'M3 12a9 9 0 1 0 3-6.7L3 8m0-6v6h6m3-1v5l3 2',image:'M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M16 7h.1',settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',plus:'M5 12h14M12 5v14',back:'M20 12H4m7-7-7 7 7 7',undo:'M3 10h12a6 6 0 0 1 0 12m-6-18-6 6 6 6',check:'m4 12 5 5 11-11',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',edit:'m4 16 13-13 4 4-13 13-5 1zM14 6l4 4',close:'M5 5l14 14M5 19 19 5',link:'M14 4h6v6M20 4 9 15m0-10H4v15h15v-5',mark:'M5 3h14v18l-7-5-7 5Z'};
 const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
 const btn=(a,t,c='',i='',extra='')=>`<button type="button" class="${c}" data-a="${a}" ${extra}>${i?icon(i):''}${t}</button>`;
 const opts=(obj,v)=>Object.entries(obj).map(([k,t])=>`<option value="${esc(k)}" ${String(v??'')===k?'selected':''}>${esc(t)}</option>`).join('');
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i');
 const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date());
 const dateText=s=>s?new Date(s.slice(0,10)+'T12:00:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
 const latest=x=>[x.son_izleme,...(x.gecmis||[]).map(y=>y.tarih)].filter(Boolean).sort().at(-1)||'';
 const score=x=>x.puan==null||x.puan===''?'—':String(x.puan).replace('.',',');
 const total=x=>web?Number(x.bolum_sayisi)||0:(x.sezonlar||[]).reduce((n,s)=>n+Number(s.bolum_sayisi),0);
 function position(x,n){
   let season=0,absolute=n;
   if(!web)for(const s of x.sezonlar||[]){
     if(!s.ozel)season++;
     if(n<=s.bolum_sayisi)return s.ozel?{bolum:absolute}:{sezon:season,bolum:n};
     n-=s.bolum_sayisi;
   }
   return {bolum:absolute};
 }
 const tag=y=>`${y?.sezon?'S'+Number(y.sezon)+' · ':''}${y?.bolum?Number(y.bolum)+'. bölüm':''}`;
 const safe=s=>typeof s==='string'&&/^(https:\/\/|\/(?![\\/])|blob:)/.test(s)?esc(s):'/assets/kapak/yedek.svg';
 const cover=x=>`<img class="cover" src="${safe(x.kapak_kucuk||x.kapak)}" loading="lazy" alt="">`;
 const badge=x=>`<span class="badge ${Object.hasOwn(states,x.durum)?x.durum:''}">${states[x.durum]||'Belirtilmedi'}</span>`;
 const progress=x=>`<div class="progress"><strong>${Number(x.izlendi_son)||0}</strong> / ${total(x)||'—'}<meter min="0" max="${total(x)||1}" value="${Number(x.izlendi_son)||0}"></meter></div>`;
 let rows=clone(base),view='home',filter='',q='',order='default',selected=new Set(),undo=[],draft,index,dirtyForm=false,saving=false,timer;
 const diff=()=>rows.map((x,i)=>JSON.stringify(x)!==JSON.stringify(base[i])?i:-1).filter(i=>i>=0);
 const label={home:'Genel bakış',list:name,star:'Favoriler',history:'Geçmiş',image:'Görseller',settings:'Ayarlar'};
 const pending=()=>dirtyForm||diff().length;
 function message(t){clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').hidden=true,3500)}
 function show(){
   const n=diff().length;
   app.innerHTML=`<aside><div class="brand"><b>${icon('mark')}</b>CenkSolac</div>
    <div class="switch">${btn('anime','Anime',web?'':'active')}${btn('webtoon','Webtoon',web?'active':'')}</div>
    <nav>${Object.entries(label).map(([k,t])=>btn(k,t,view===k?'current':'',k)).join('')}</nav>
    <a class="site" href="/${type}-arsivim" target="_blank" rel="noopener">${icon('link')}Arşivi gör</a>
    <a href="/admin">${icon('back')}Admin paneli</a></aside>
    <main><header><div><small>${web?'WEBTOON':'ANİME'} ARŞİVİ</small><h1>${label[view]}</h1></div>
    <div class="actions">${btn('undo','', 'square','undo',`aria-label="Geri al" ${!undo.length?'disabled':''}`)}
    ${btn('review',n?`İncele (${n})`:'Kaydet','save','check',n?'':'disabled')}${btn('add','Seri ekle','primary','plus')}</div></header>
    <div id="body"></div></main>`;
   let body=$('#body');
   if(view==='settings'){body.innerHTML=`<section><h2>Arşiv ayarları</h2><p>Tarihler İstanbul saatine göre kaydedilir. Notlar dahil tüm kayıtlar herkese açıktır.</p>
    <p>Anime ve webtoon arşivleri ayrı kaydedilir. Geçiş yapmadan önce değişikliklerini incele ve kaydet.</p>
    ${btn('backup','Yedek indir')} ${btn('cms','Sveltia ekranını aç')}</section>`;return}
   if(view==='history'){
     let logs=rows.flatMap((x,i)=>(x.gecmis||[]).map(y=>({x,i,y}))).sort((a,b)=>b.y.tarih.localeCompare(a.y.tarih));
     body.innerHTML=logs.map(({x,i,y})=>`<button class="record" data-a="edit:${i}">${cover(x)}<span>${esc(x.ad)}<small>${tag(y)}</small></span><time>${dateText(y.tarih)}</time></button>`).join('')||'<p>Henüz tarihli kayıt yok. Bir seride +1 ile bugünün kaydını oluşturabilirsin.</p>';return;
   }
   if(view==='home'){
     let active=rows.filter(x=>x.durum==='izliyorum');
     body.innerHTML=`<div class="stats">${[['','Toplam seri'],['izliyorum',states.izliyorum],['bekle','Beklemede'],['bitirdim','Bitirdim']].map(([key,t])=>btn('stat:'+key,`<small>${t}</small><b>${rows.filter(x=>matches(x,key)).length}</b>`)).join('')}</div>`;
     if(active.length)body.innerHTML+=`<h2>Kaldığım yer</h2><div class="rail">${active.sort((a,b)=>latest(b).localeCompare(latest(a))).map(x=>{let i=rows.indexOf(x);return `<article>${cover(x)}<div>${btn('edit:'+i,esc(x.ad),'title')}<small>${(x.izlendi_son||0)>=total(x)?'Güncel':tag(x.ilerleme?.bolum?x.ilerleme:position(x,(x.izlendi_son||0)+1))}</small></div>${plus(x,i)}</article>`}).join('')}</div><h2>Tüm seriler</h2>`;
   }
   body.innerHTML+=`<div class="tools"><label>${icon('search')}<input id="search" placeholder="Seri ara…" aria-label="Seri ara" value="${esc(q)}"></label>
    <select id="filter" aria-label="Durum">${opts({...states,'':'Tüm durumlar',bekle:'Tüm bekleyenler',empty:'Belirtilmedi'},filter)}</select>
    <select id="order" aria-label="Sıralama">${opts({default:'Arşiv sırası',name:'Ada göre',rate:'Puana göre',date:'Son tarihe göre'},order)}</select></div>
    <div id="bulk"></div><div id="results"></div>`;
   list();
 }
 function matches(x,k){return !k||(k==='bekle'?x.durum?.endsWith('bekliyorum'):k==='empty'?!x.durum:x.durum===k)}
 function plus(x,i){return btn('plus:'+i,'+1','quick','',`aria-label="${esc(x.ad)} bir bölüm ilerlet" ${(x.izlendi_son||0)>=total(x)?'disabled':''}`)}
 function bulk(){
   $('#bulk').innerHTML=!selected.size?'':`<strong>${selected.size} seçildi</strong><select id="bulkStatus" aria-label="Toplu durum">${opts({...states,'':'Durum seç'},'')}</select>${btn('apply','Uygula')}${btn('clear','Temizle')}`;
 }
 function list(){
   let items=rows.map((x,i)=>({x,i})).filter(({x})=>matches(x,filter)&&(view!=='star'||x.favorim)&&norm(x.ad+' '+(x.alternatif_ad||'')).includes(norm(q.trim())));
   if(order!=='default')items.sort(({x:a},{x:b})=>order==='rate'?(b.puan??-1)-(a.puan??-1):order==='date'?latest(b).localeCompare(latest(a)):a.ad.localeCompare(b.ad,'tr'));
   bulk();
   let changed=new Set(diff());
   $('#results').innerHTML=(!items.length?'<p>Eşleşen seri yok.</p>':view==='image'?`<div class="gallery">${items.map(({x,i})=>btn('edit:'+i,cover(x)+esc(x.ad))).join('')}</div>`:
    `<div class="table"><div class="row heading"><span></span><span>Seri · ${items.length}</span><span>İlerleme</span><span>Puan</span><span>Durum</span><span></span></div>`+items.map(({x,i})=>`<div class="row ${changed.has(i)?'changed':''}">
    <input type="checkbox" aria-label="${esc(x.ad)} seç" data-select="${i}" ${selected.has(i)?'checked':''}>
    <button class="series" data-a="edit:${i}">${cover(x)}<span>${esc(x.ad)}${x.favorim?' ★':''}<small>${dateText(latest(x))||(!web?x.sezonlar.length+' sezon':'Webtoon')}</small></span></button>
    ${progress(x)}<span class="rating">★ ${score(x)}</span>${badge(x)}
    <div class="actions">${plus(x,i)}${btn('edit:'+i,'','square','edit',`aria-label="${esc(x.ad)} düzenle"`)}</div></div>`).join('')+'</div>');
 }

 function snapshot(){undo.push(clone(rows));if(undo.length>40)undo.shift()}
 function openModal(title,content,action,submit){
   app.inert=true;mask.hidden=false;
   mask.innerHTML=`<form role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2>${btn('close','','square','close','aria-label="Kapat"')}</header><div class="inside">${content}</div><footer><small id="error" role="alert"></small>${btn('close','Vazgeç')}<button class="primary">${action}</button></footer></form>`;
   $('form').onsubmit=e=>{e.preventDefault();submit()};
   $('#mask button').focus();
 }
 function close(force=false){
   if(!force&&dirtyForm&&!confirm('Formdaki değişiklikler silinsin mi?'))return;
   mask.hidden=true;mask.innerHTML='';app.inert=false;dirtyForm=false;draft=null;
 }
 const field=(id,t,v='',extra='')=>`<label>${t}<input id="${id}" value="${esc(v)}" ${extra}></label>`;
 const rating='type="number" min="0" max="10" step="0.01" inputmode="decimal"';
 const count='type="number" min="1" max="10000" step="1" required';
 const num=id=>$(id).value===''?null:Number($(id).value);
 const source=web?'okuma_adresi':'animecix_adresi';
 function seasonRow(s,i){
   return `<div class="season">${field('sn'+i,'Sezon adı',s.ad,'required')}${field('sc'+i,'Bölüm',s.bolum_sayisi,count)}${field('sr'+i,'Puan',s.puan,rating)}</div>`;
 }
 function edit(i){
   index=i;
   const adding=i===rows.length;
   draft=adding?{id:'',ad:'',puan:null,durum:'',izlendi_son:null,ilerleme:null,gecmis:[],vitrin:false,favorim:false,bolumler:[],replikler:[],banner_odagi:'orta',...(web?{bolum_sayisi:1,banner_yerlesimi:'portre'}:{sezonlar:[{ad:'1. Sezon',bolum_sayisi:1,ozel:false}],sezonlu_duzen:true,tam_genis_banner:true,wallpaperlar:[]})}:clone(rows[i]);
   const x=draft;
   const link=field('source',web?'Okuma bağlantısı':'AnimeciX bağlantısı',x[source],'type="url" placeholder="https://…"');
   let si=0,ep=x.izlendi_son||0;
   if(!web)while(si<x.sezonlar.length-1&&ep>x.sezonlar[si].bolum_sayisi)ep-=x.sezonlar[si++].bolum_sayisi;
   const text=web?'okudum':'izledim';
   openModal(adding?'Seri ekle':'Seriyi düzenle',`
     ${adding?link+'<small>Seri bağlantısını yapıştırınca adı ve adres kodu önerilir. Bölüm bağlantısı son tamamlanan bölümü değiştirmez.</small>':''}
     <div class="identity">${cover(x)}<div>${field('name','Seri adı',x.ad,'required maxlength="180"')}<label class="check"><input type="checkbox" id="fav" ${x.favorim?'checked':''}>Favorilerimde göster</label></div></div>
     ${adding?field('slug','Adres kodu',x.id,'required pattern="[a-z0-9]+(?:-[a-z0-9]+)*"'):''}
     <div class="pair"><label>Durum<select id="status">${opts(states,x.durum)}</select></label>${field('rate','Genel puan / 10',x.puan,rating)}</div>
     <div class="pair">${web?field('total','Yayımlanan bölüm',total(x),count):`<label>Sezon<select id="season">${opts(x.sezonlar.map(s=>s.ad),si)}</select></label>`}
     ${field('episode','Son tamamlanan bölüm',ep,'type="number" required min="0" step="1"')}</div>
     <small id="hint"></small>
     <div class="pair">${field('when',web?'Okuma tarihi':'İzleme tarihi','','type="date" max="'+day()+'"')}${btn('today','Bugün '+text,'today')}</div>
     <small>Tarih seçersen ilerlemen geçmişe eklenir. 0 henüz başlamadığını belirtir.</small>
     ${web?'':`<details ${adding?'open':''}><summary>Sezonlar ve puanlar</summary><div id="seasons">${x.sezonlar.map(seasonRow).join('')}</div>${btn('seasonAdd','Sezon ekle','','plus')}</details>`}
     <details ${adding||view==='image'?'open':''}><summary>Kapak ve banner</summary>
      <label>Kapak yükle<input id="file" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <small>Kapak iki boyutta WebP olarak hazırlanır.</small>
      ${field('poster','Kapak adresi',x.kapak)}${field('banner','Banner adresi',x.banner)}
      <label>Banner yükle<input id="wide" type="file" accept="image/jpeg,image/png,image/webp"></label>
     </details>
     <details><summary>Seri bilgileri ve bağlantılar</summary>${adding?'':link}
      ${field('alt','Alternatif ad',x.alternatif_ad)}
      <label>Kısa açıklama<textarea id="intro">${esc(x.kisa_aciklama)}</textarea></label>
      <label class="check"><input type="checkbox" id="showcase" ${x.vitrin?'checked':''}>Vitrinde göster</label>
      ${adding?'':`<a target="_blank" rel="noopener" href="/${type}/seri/?seri=${encodeURIComponent(x.id)}">Sitede aç ↗</a>`}
     </details>
     <details ${view==='history'?'open':''}><summary>Geçmiş ve notlar</summary>
       <div id="logs"></div>
       <label>Genel notum · herkese açık<textarea id="note">${esc(x.not)}</textarea></label>
       <label class="check"><input type="checkbox" id="spoiler" ${x.not_spoiler?'checked':''}>Spoiler içeriyor</label>
     </details>`,adding?'Listeye ekle':'Uygula',submitEdit);
   function logs(){
     $('#logs').innerHTML=(x.gecmis||[]).map((y,j)=>`<div>${dateText(y.tarih)} · ${tag(y)} ${btn('removeLog:'+j,'Sil')}</div>`).join('');
     all('#logs button').forEach((b,j)=>b.onclick=()=>{x.gecmis.splice(j,1);dirtyForm=true;logs()});
   }
   logs();
   $('#source').oninput=()=>{
     if(!adding)return;
     try{
       const url=new URL($('#source').value);
       const m=web?/^\/([^/]+)/.exec(url.pathname):/^\/titles\/\d+\/([^/]+)/.exec(url.pathname);
       if(!m||!(web?/^(www\.)?okutoon\.net$/:/^(www\.)?animecix\.tv$/).test(url.hostname))return;
       const title=decodeURIComponent(m[1]).split('-').map(a=>a.charAt(0).toUpperCase()+a.slice(1)).join(' ');
       $('#name').value=title;$('#slug').value=slug(title);
       const found=url.pathname.match(/\/bolum-(\d+)/);
       if(web&&found)$('#total').value=Number(found[1]);
     }catch{}
   };
   if(adding)$('#name').oninput=()=>$('#slug').value=slug($('#name').value);
   function update(){
     let k=web?0:+$('#season').value;
     const max=web?num('#total'):num('#sc'+k);
     $('#episode').max=max;
     $('#hint').textContent=`${web?'Seride':'Sezonda'} ${max||0} bölüm var.`+($('#status').value==='bitirdim'?' Bitirdim seçimi tüm bölümleri tamamlar.':'');
   }
   $('form').oninput=()=>{dirtyForm=true;update()};
   if(!web){
     $('#season').onchange=()=>{$('#episode').value=0;update()};
     $('[data-a="seasonAdd"]').onclick=()=>{
       const j=all('.season').length,ad=(j+1)+'. Sezon';
       $('#seasons').insertAdjacentHTML('beforeend',seasonRow({ad,bolum_sayisi:1},j));
       $('#season').add(new Option(ad,j));dirtyForm=true;
     };
   }
   $('[data-a="today"]').onclick=()=>{$('#when').value=day();dirtyForm=true};
   update();
 }
 function cleanUrl(s){
   if(!s||/^\/(?![\\/])/.test(s))return s;
   const u=new URL(s);
   if(u.protocol!=='https:'||u.username||u.password)throw Error('Güvenli bir HTTPS adresi gir.');
   return u.href;
 }
 async function upload(file,id,width){
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15000000)throw Error('15 MB altında PNG, JPEG veya WebP seç.');
   const image=await createImageBitmap(file);
   const canvas=document.createElement('canvas');
   const ratio=Math.min(1,width/image.width,2200/image.height);
   canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
   const blob=await new Promise(r=>canvas.toBlob(r,'image/webp',.84));
   if(blob?.type!=='image/webp')throw Error('Bu tarayıcı WebP kaydedemiyor.');
   return props.addFile(new File([blob],id+'-'+width+'-'+Date.now()+'.webp',{type:blob.type}));
 }
 function log(x,date){
   if(!date||!x.izlendi_son)return;
   const entry={tarih:date,...position(x,x.izlendi_son)};
   x.gecmis??=[];
   const j=x.gecmis.findIndex(y=>y.tarih===date&&y.sezon===entry.sezon);
   if(j<0)x.gecmis.push(entry);else x.gecmis[j]=entry;
 }
 function progressTo(x,n,status){
   if(status==='bitirdim')n=total(x);
   if(status==='izleyecegim')n=0;
   if(n!==(x.izlendi_son||0)||status!==x.durum){
     x.ilerleme=null;
     for(const b of x.bolumler||[])if(b.durum==='izliyorum')delete b.durum;
     for(const a of x.durum_araliklari||[])if(a.durum==='izlemedim')a.baslangic=Math.max(a.baslangic,n+1);
     if(x.durum_araliklari)x.durum_araliklari=x.durum_araliklari.filter(a=>a.baslangic<=a.bitis);
   }
   x.izlendi_son=n||null;x.durum=status;
 }
 async function submitEdit(){
   let x=clone(draft),adding=!rows[index];
   const error=$('#error'),form=$('form');
   try{
     x.ad=$('#name').value.trim();
     if(adding)x.id=$('#slug').value.trim();
     if(!x.ad||rows.some((r,i)=>i!==index&&(r.id===x.id||norm(r.ad)===norm(x.ad))))throw Error('Seri adı boş veya kayıt zaten var.');
     if(web)x.bolum_sayisi=num('#total');
     else x.sezonlar=all('.season').map((_,i)=>({...x.sezonlar[i],ad:$('#sn'+i).value.trim(),bolum_sayisi:num('#sc'+i),puan:num('#sr'+i)}));
     if(total(x)>10000)throw Error('Bölüm sayısını kontrol et.');
     let n=num('#episode');
     if(!web)n+=x.sezonlar.slice(0,num('#season')).reduce((v,s)=>v+s.bolum_sayisi,0);
     const status=$('#status').value;
     if(status.endsWith('bekliyorum')&&n!==total(x))throw Error('Bekleme durumu için son yayımlanan bölüme kadar ilerle.');
     if(status==='izleyecegim'&&n>0)throw Error('Planlanan seri için bölümü sıfırla.');
     if(status==='bitirdim'&&n!==total(x)&&!confirm('Tüm bölümler tamamlandı olarak işaretlensin mi?'))return;
     progressTo(x,n,status);
     if($('#when').value&&!x.izlendi_son)throw Error('Tarih için son tamamlanan bölümü gir.');
     log(x,$('#when').value);
     x.puan=num('#rate');x.favorim=$('#fav').checked;x.vitrin=$('#showcase').checked;
     for(const [key,id] of [['alternatif_ad','alt'],['not','note'],['kisa_aciklama','intro']]){
       const v=$('#'+id).value;
       if(v!==(x[key]??''))x[key]=v;
     }
     if($('#spoiler').checked!==!!x.not_spoiler)x.not_spoiler=$('#spoiler').checked;
     let url=$('#source').value.trim();
     if(url!==(x[source]||'')){
       url=cleanUrl(url);
       if(web)url=url.replace(/^(https:\/\/(?:www\.)?okutoon\.net\/[^/?#]+).*$/,'$1');
       else url=url.replace(/\/season\/\d+\/episode\/\d+.*$/,'');
       x[source]=url;
     }
     const same=!x.banner||x.banner===x.kapak;
     if($('#banner').value!==(x.banner||''))x.banner=cleanUrl($('#banner').value.trim());
     if($('#poster').value!==(x.kapak||'')){x.kapak=cleanUrl($('#poster').value.trim());x.kapak_kucuk=x.kapak}
     const poster=$('#file').files[0],wide=$('#wide').files[0];
     if(poster||wide){
       form.inert=true;error.textContent='Görsel hazırlanıyor…';
       if(poster){x.kapak=await upload(poster,x.id,720);x.kapak_kucuk=await upload(poster,x.id,360)}
       if(wide)x.banner=await upload(wide,x.id,1440);
     }
     if(same&&x.banner===draft.banner&&web)x.banner=x.kapak;
     snapshot();rows[index]=x;close(true);show();message('Taslağa eklendi. Yayımlamak için İncele’ye dokun.');
   }catch(e){form.inert=false;error.textContent=e.message}
 }
 function review(){
   const summary=x=>x?`${esc(states[x.durum]||'—')} · ${x.izlendi_son||0}/${total(x)} · ★ ${score(x)}`:'Yeni seri';
   const changes=diff().map(i=>{
     const x=rows[i],a=base[i];
     const names={ad:'Ad',alternatif_ad:'Alternatif ad',kapak:'Kapak',banner:'Banner',sezonlar:'Sezonlar',gecmis:'Geçmiş',favorim:'Favori',vitrin:'Vitrin',not:'Not',not_spoiler:'Spoiler',kisa_aciklama:'Açıklama',animecix_adresi:'AnimeciX',okuma_adresi:'Okuma bağlantısı'};
     const fields=a?Object.keys(names).filter(k=>JSON.stringify(a[k])!==JSON.stringify(x[k])).map(k=>names[k]):[];
     return `<section><div class="identity">${cover(x)}<div><strong>${esc(x.ad)}</strong><small>${summary(a)}</small><p>→ ${summary(x)}</p>${fields.join(' · ')}</div></div></section>`;
   }).join('');
   openModal('Değişiklikleri incele',changes+'<p>Kaydettiğinde bu değişiklikler sitede herkese açık olacak.</p>','Kaydet ve yayımla',()=>{
     if(saving)return;
     saving=true;
     props.onChange(clone(rows));
     close(true);
     host.close();
     setTimeout(()=>{
       const button=document.querySelector('#nc-root button[aria-keyshortcuts$="+S" i]');
       if(button&&button.getAttribute('aria-disabled')!=='true'&&!button.disabled)button.click();
     },350);
   });
 }
 root.addEventListener('error',e=>{
   if(e.target.tagName==='IMG'&&!e.target.src.endsWith('/yedek.svg'))e.target.src='/assets/kapak/yedek.svg';
 },true);
 root.addEventListener('input',e=>{if(e.target.id==='search'){q=e.target.value;list()}});
 root.addEventListener('change',e=>{
   const t=e.target;
   if(t.id==='filter'){filter=t.value;list()}
   if(t.id==='order'){order=t.value;list()}
   if(t.dataset.select){const i=+t.dataset.select;if(t.checked)selected.add(i);else selected.delete(i);bulk()}
 });
 root.addEventListener('click',e=>{
   const b=e.target.closest('[data-a]');
   if(!b)return;
   const [a,v]=b.dataset.a.split(':'),i=Number(v);
   if(Object.hasOwn(label,a)||a==='stat'){
     view=a==='stat'?'list':a;q='';filter=v||'';selected.clear();show();host.scrollTop=0;
   }else if(a==='anime'||a==='webtoon'){
     if(a===type)return;
     if(pending())return message('Geçişten önce değişiklikleri kaydet veya geri al.');
     location.assign('/panel?arsiv='+a+'#/collections/arsiv/entries/'+a);
   }else if(a==='add'||a==='edit')edit(a==='add'?rows.length:i);
   else if(a==='close')close();
   else if(a==='review')review();
   else if(a==='undo'&&undo.length){rows=undo.pop();selected.clear();show();message('Son değişiklik geri alındı.')}
   else if(a==='clear'){selected.clear();list()}
   else if(a==='apply'){
     const s=$('#bulkStatus').value;
     if(!s)return message('Durum seç.');
     if(s==='izleyecegim'&&[...selected].some(j=>rows[j].izlendi_son))return message('İlerlemesi olan serileri önce ayrı düzenle.');
     if(s.endsWith('bekliyorum')&&[...selected].some(j=>rows[j].izlendi_son!==total(rows[j])))return message('Bekleme durumu yalnızca güncel seriler için.');
     if(s==='bitirdim'&&!confirm('Seçili serilerin tüm bölümleri tamamlandı olarak işaretlensin mi?'))return;
     snapshot();for(const j of selected)progressTo(rows[j],rows[j].izlendi_son||0,s);
     selected.clear();show();
   }else if(a==='plus'){
     const x=rows[i],n=(x.izlendi_son||0)+1;
     if(n>total(x))return;
     snapshot();progressTo(x,n,'izliyorum');log(x,day());show();
     message(x.ad+' · '+tag(position(x,n))+' taslağa eklendi.');
   }else if(a==='backup'){
     const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({[web?'seriler':'animeler']:rows},null,2)],{type:'application/json'}));
     link.download=type+'-'+day()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
   }else if(a==='cms'){
     if(pending())return message('Önce değişikliklerini kaydet veya geri al.');
     host.close();exit();
   }
 });
 host.addEventListener('cancel',e=>{e.preventDefault();if(!mask.hidden)close()});
 host.addEventListener('keydown',e=>{
   e.stopPropagation();
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(mask.hidden&&diff().length)review()}
 });
 function guard(e){if(!saving&&pending()){e.preventDefault();e.returnValue=''}}
 window.addEventListener('beforeunload',guard);
 const back=()=>{if(!saving&&pending()&&!confirm('Kaydedilmemiş değişiklikler silinsin mi?'))history.replaceState(null,'','#/collections/arsiv/entries/'+type)};
 window.addEventListener('popstate',back);
 show();host.showModal();
 return ()=>{clearTimeout(timer);host.remove();window.removeEventListener('beforeunload',guard);window.removeEventListener('popstate',back)};
}
function Archive(props){
 const React=CMS.React;
 const kind=props.field.get("name");
 const [opened,setOpened]=React.useState(true);
 const ready=Array.isArray(props.value)&&props.value.length>0;
 const latest=React.useRef(props);
 latest.current=props;
 React.useEffect(()=>{
   if(opened && Array.isArray(latest.current.value) && latest.current.value.length)
     return startPanel(latest.current,()=>setOpened(false));
 },[kind,opened,ready]);
 return React.createElement('div',null,
   React.createElement('p',null,opened?'Yayımlama için üstteki Kaydet düğmesini kullanabilirsin.':'Arşiv düzenleyicisi kapalı.'),
   React.createElement('button',{type:'button',onClick:()=>location.reload()},'Arşivi yeniden aç'));
}

CMS.registerFieldType('kitaplik', Archive);
CMS.init({config:{
 load_config_file:false, site_url:'https://cenksolac.com',
 backend:{name:'github',repo:'CenkSolac/cenksolac.github.io',branch:'main'},
 media_folder:'assets/kapak',public_folder:'/assets/kapak',
 collections:[{name:'arsiv',label:'Arşiv Yönetimi',editor:{preview:false},files:
   ['anime','webtoon'].map((type,i)=>({name:type,label:i?'Webtoonlar':'Animeler',file:'_data/'+type+'-arsivi.json',format:'json',
    fields:[{name:i?'seriler':'animeler',label:'Arşiv',widget:'kitaplik'}]}))}]
}});
