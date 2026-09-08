/* ===========================================================
   DeVoS — app.js
   Pencere yönetimi, saat, ve uygulamalar (Notepad / Calc / Files)
   =========================================================== */

/* ---------- System sounds (synthesized, no external files) ---------- */
const SoundFX=(()=>{
  let ctx=null;
  function getCtx(){
    if(!ctx){
      try{ ctx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ ctx=null; }
    }
    return ctx;
  }
  function tone(freq,start,duration,type='sine',vol=0.14){
    const ac=getCtx();
    if(!ac) return;
    const osc=ac.createOscillator();
    const gain=ac.createGain();
    osc.type=type;
    osc.frequency.value=freq;
    gain.gain.setValueAtTime(0,ac.currentTime+start);
    gain.gain.linearRampToValueAtTime(vol,ac.currentTime+start+0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001,ac.currentTime+start+duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(ac.currentTime+start);
    osc.stop(ac.currentTime+start+duration+0.02);
  }
  return{
    boot(){ tone(392,0,0.18); tone(523.25,0.14,0.22); tone(659.25,0.30,0.35); },
    open(){ tone(587.33,0,0.09); tone(880,0.06,0.13); },
    close(){ tone(660,0,0.08); tone(440,0.06,0.12); },
    click(){ tone(740,0,0.06,'triangle',0.09); },
    error(){ tone(220,0,0.10,'square',0.08); tone(180,0.09,0.14,'square',0.08); },
    startmenu(){ tone(494,0,0.07); tone(659.25,0.05,0.11); },
    notify(){ tone(880,0,0.07); tone(1046.5,0.07,0.12); }
  };
})();
// Unlock audio context on first user gesture (browser autoplay policies)
window.addEventListener('pointerdown',()=>{ SoundFX; },{once:true});

/* ---------- Boot screen ---------- */
window.addEventListener('load',()=>{
  setTimeout(()=>SoundFX.boot(),150);
  setTimeout(()=>{
    const boot=document.getElementById('boot-screen');
    if(boot) boot.classList.add('hidden');
  },2200);
});

/* ---------- Clock & uptime ---------- */
const timeEl=document.getElementById('time');
const dateEl=document.getElementById('date');
const uptimeEl=document.getElementById('uptime');
const bootTime=Date.now();
const days=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const months=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];

function pad(n){return n.toString().padStart(2,'0');}
function tick(){
  const now=new Date();
  timeEl.textContent=`${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  dateEl.textContent=`${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  const up=Math.floor((Date.now()-bootTime)/1000);
  const h=Math.floor(up/3600), m=Math.floor((up%3600)/60), s=up%60;
  uptimeEl.textContent=`${pad(h)}:${pad(m)}:${pad(s)}`;
  const smClock=document.getElementById('start-clock');
  const smDate=document.getElementById('start-date');
  if(smClock) smClock.textContent=timeEl.textContent;
  if(smDate) smDate.textContent=`${now.getDate()} ${months[now.getMonth()]}`;
}
tick();
setInterval(tick,1000);

/* ---------- Window manager ---------- */
let zTop=20;
const openWindows={};

function bringFront(win){
  zTop++; win.style.zIndex=zTop;
  document.querySelectorAll('.task-chip').forEach(c=>c.classList.remove('active'));
  const chip=document.querySelector(`.task-chip[data-app="${win.dataset.app}"]`);
  if(chip) chip.classList.add('active');
}

function makeDraggable(win){
  const head=win.querySelector('.win-head');
  let sx,sy,ox,oy,dragging=false;
  head.addEventListener('mousedown',e=>{
    if(e.target.closest('.wbtn'))return;
    dragging=true; sx=e.clientX; sy=e.clientY;
    ox=win.offsetLeft; oy=win.offsetTop;
    bringFront(win);
  });
  window.addEventListener('mousemove',e=>{
    if(!dragging)return;
    win.style.left=Math.max(0,ox+(e.clientX-sx))+'px';
    win.style.top=Math.max(0,oy+(e.clientY-sy))+'px';
  });
  window.addEventListener('mouseup',()=>dragging=false);
}

function makeResizable(win){
  const handle=win.querySelector('.resize-handle');
  let sx,sy,ow,oh,resizing=false;
  handle.addEventListener('mousedown',e=>{
    resizing=true; sx=e.clientX; sy=e.clientY;
    ow=win.offsetWidth; oh=win.offsetHeight;
    e.stopPropagation();
  });
  window.addEventListener('mousemove',e=>{
    if(!resizing)return;
    win.style.width=Math.max(320,ow+(e.clientX-sx))+'px';
    win.style.height=Math.max(220,oh+(e.clientY-sy))+'px';
  });
  window.addEventListener('mouseup',()=>resizing=false);
}

function addTaskChip(app,title){
  const bar=document.getElementById('task-chips');
  const chip=document.createElement('div');
  chip.className='task-chip active';
  chip.dataset.app=app;
  chip.textContent=title;
  chip.addEventListener('click',()=>{
    const win=openWindows[app];
    if(win){
      win.style.display='flex';
      bringFront(win);
    }
  });
  bar.appendChild(chip);
  return chip;
}

function removeTaskChip(app){
  const chip=document.querySelector(`.task-chip[data-app="${app}"]`);
  if(chip) chip.remove();
}

function createWindow(app,title,contentEl,w,h){
  if(openWindows[app]){
    openWindows[app].style.display='flex';
    bringFront(openWindows[app]);
    return openWindows[app];
  }
  const win=document.createElement('div');
  win.className='win';
  win.dataset.app=app;
  const winW=w||420, winH=h||320;
  win.style.width=winW+'px';
  win.style.height=winH+'px';
  const offset=Object.keys(openWindows).length*28;
  const maxLeft=Math.max(10, window.innerWidth-winW-16);
  const maxTop=Math.max(10, window.innerHeight-winH-64);
  win.style.left=Math.min(280+offset,maxLeft)+'px';
  win.style.top=Math.min(50+offset,maxTop)+'px';

  win.innerHTML=`
    <div class="win-head">
      <span class="wdot"></span>${title}
      <div class="win-controls">
        <div class="wbtn min">–</div>
        <div class="wbtn close">×</div>
      </div>
    </div>
    <div class="win-body"></div>
    <div class="resize-handle"></div>
  `;
  win.querySelector('.win-body').appendChild(contentEl);
  document.body.appendChild(win);

  win.querySelector('.close').addEventListener('click',()=>{
    SoundFX.close();
    win.remove();
    delete openWindows[app];
    removeTaskChip(app);
  });
  win.querySelector('.min').addEventListener('click',()=>{
    SoundFX.click();
    win.style.display='none';
  });

  win.addEventListener('mousedown',()=>bringFront(win));
  makeDraggable(win);
  makeResizable(win);
  bringFront(win);

  openWindows[app]=win;
  addTaskChip(app,title);
  SoundFX.open();
  return win;
}

/* ---------- In-memory file system (per session) ----------
   node: {id, name, type:'file'|'folder', ext, content, created,
          parent: id|null, location:'files'|'desktop'}
------------------------------------------------------------ */
let nodeSeq=1;
const nodes=[]; // flat list of all files/folders
let currentFolder=null; // id of folder currently open in Files app (null = root)

function makeId(){ return 'n'+(nodeSeq++); }

function addNode(node){
  node.id=makeId();
  node.created=new Date();
  nodes.push(node);
  return node;
}

function childrenOf(folderId,location){
  return nodes.filter(n=>n.parent===folderId && (location?n.location===location:true));
}

function pathTo(folderId){
  const path=[];
  let cur=folderId;
  while(cur){
    const f=nodes.find(n=>n.id===cur);
    if(!f) break;
    path.unshift(f);
    cur=f.parent;
  }
  return path;
}

function extIcon(ext){
  if(ext==='html') return '🌐';
  if(ext==='txt') return '📄';
  return '📄';
}

/* ---------- Notepad app ---------- */
function openNotepad(node){
  const body=document.createElement('div');
  body.style.height='100%';
  const startName = node ? node.name : 'yeni-not.txt';
  const startContent = node ? node.content : '';
  const startType = node ? node.ext : 'txt';

  body.innerHTML=`
    <div class="notepad-toolbar">
      <input type="text" class="np-name" placeholder="dosya-adi" value="${startName.replace(/\.(txt|html)$/,'')}">
      <select class="np-type">
        <option value="txt" ${startType==='txt'?'selected':''}>.txt (Metin)</option>
        <option value="html" ${startType==='html'?'selected':''}>.html (HTML)</option>
      </select>
      <div class="btn np-save">Kaydet</div>
    </div>
    <div class="loc-choice np-loc" ${node?'style="display:none"':''}>
      Nereye kaydedilsin?
      <label><input type="radio" name="np-location" value="files" checked> Dosyalar</label>
      <label><input type="radio" name="np-location" value="desktop"> Ana Sayfa (Masaüstü)</label>
    </div>
    <textarea class="notepad-area" placeholder="Yazmaya başlayın...">${startContent}</textarea>
    <div class="np-preview-wrap">
      <div class="np-preview-bar"><span>👁️ Canlı Önizleme</span></div>
      <iframe class="np-preview-frame"></iframe>
    </div>
  `;
  const win=createWindow('notepad-'+(node?node.id:'new'),'Not Defteri',body,520,420);

  const typeSelect=win.querySelector('.np-type');
  const toolbar=win.querySelector('.notepad-toolbar');
  const textarea=win.querySelector('.notepad-area');
  const previewWrap=win.querySelector('.np-preview-wrap');
  const previewFrame=win.querySelector('.np-preview-frame');
  let previewing=false;

  function ensurePreviewBtn(){
    let btn=win.querySelector('.np-preview-btn');
    if(typeSelect.value==='html' && !btn){
      btn=document.createElement('div');
      btn.className='btn np-preview-btn';
      btn.textContent='Önizle';
      toolbar.insertBefore(btn, win.querySelector('.np-save'));
      btn.addEventListener('click',()=>{
        previewing=!previewing;
        if(previewing){
          previewFrame.srcdoc=textarea.value;
          textarea.style.display='none';
          previewWrap.style.display='flex';
          btn.textContent='Düzenle';
        } else {
          textarea.style.display='block';
          previewWrap.style.display='none';
          btn.textContent='Önizle';
        }
      });
    } else if(typeSelect.value!=='html' && btn){
      btn.remove();
      previewing=false;
      textarea.style.display='block';
      previewWrap.style.display='none';
    }
  }
  typeSelect.addEventListener('change',ensurePreviewBtn);
  ensurePreviewBtn();

  win.querySelector('.np-save').addEventListener('click',()=>{
    let name=win.querySelector('.np-name').value.trim()||'isimsiz';
    const ext=win.querySelector('.np-type').value;
    name=name.replace(/\.(txt|html)$/,'')+'.'+ext;
    const content=textarea.value;

    if(node){
      node.name=name; node.ext=ext; node.content=content;
    } else {
      const locRadio=win.querySelector('input[name="np-location"]:checked');
      const location=locRadio?locRadio.value:'files';
      node=addNode({name,ext,content,type:'file',parent: location==='files'?currentFolder:null, location});
      const locRow=win.querySelector('.np-loc');
      if(locRow) locRow.style.display='none';
    }
    if(previewing) previewFrame.srcdoc=content;
    renderFiles();
    renderDesktopIcons();
    flashSave(win.querySelector('.np-save'));
  });
}

function flashSave(btn){
  SoundFX.notify();
  const original=btn.textContent;
  btn.textContent='Kaydedildi ✓';
  setTimeout(()=>btn.textContent=original,1000);
}

/* ---------- Calculator app ---------- */
function openCalc(){
  const body=document.createElement('div');
  body.className='calc';
  body.innerHTML=`
    <div class="calc-screen">0</div>
    <div class="calc-grid">
      <button class="clear" data-k="C">C</button>
      <button class="op" data-k="(">(</button>
      <button class="op" data-k=")">)</button>
      <button class="op" data-k="/">÷</button>

      <button data-k="7">7</button>
      <button data-k="8">8</button>
      <button data-k="9">9</button>
      <button class="op" data-k="*">×</button>

      <button data-k="4">4</button>
      <button data-k="5">5</button>
      <button data-k="6">6</button>
      <button class="op" data-k="-">−</button>

      <button data-k="1">1</button>
      <button data-k="2">2</button>
      <button data-k="3">3</button>
      <button class="op" data-k="+">+</button>

      <button data-k="0">0</button>
      <button data-k=".">.</button>
      <button class="op" data-k="back">⌫</button>
      <button class="eq" data-k="=">=</button>
    </div>
  `;
  const win=createWindow('calc','Hesap Makinesi',body,300,360);
  const screen=win.querySelector('.calc-screen');
  let expr='';
  function render(){ screen.textContent = expr===''?'0':expr; }
  win.querySelectorAll('.calc-grid button').forEach(btn=>{
    btn.addEventListener('click',()=>{
      SoundFX.click();
      const k=btn.dataset.k;
      if(k==='C'){ expr=''; }
      else if(k==='back'){ expr=expr.slice(0,-1); }
      else if(k==='='){
        try{
          if(!/^[0-9+\-*/(). ]+$/.test(expr)) throw new Error('geçersiz');
          const result=Function('"use strict";return ('+expr+')')();
          expr=String(Math.round(result*1e10)/1e10);
        }catch(e){ expr='Hata'; SoundFX.error(); }
      } else {
        expr = (expr==='Hata') ? k : expr+k;
      }
      render();
    });
  });
  render();
}

/* ---------- Files app ---------- */
function openFiles(){
  const body=document.createElement('div');
  body.style.height='100%';
  body.innerHTML=`
    <div class="files-crumbs"></div>
    <div class="files-toolbar">
      <input type="text" class="new-file-name" placeholder="isim">
      <select class="new-file-type">
        <option value="folder">📁 Klasör</option>
        <option value="txt">📄 .txt</option>
        <option value="html">🌐 .html</option>
      </select>
      <div class="btn new-file-btn">+ Oluştur</div>
    </div>
    <div class="loc-choice new-file-loc">
      Nereye kaydedilsin?
      <label><input type="radio" name="ff-location" value="files" checked> Dosyalar</label>
      <label><input type="radio" name="ff-location" value="desktop"> Ana Sayfa (Masaüstü)</label>
    </div>
    <div class="file-list"></div>
  `;
  const win=createWindow('files','Dosyalar',body,460,420);

  win.querySelector('.new-file-btn').addEventListener('click',()=>{
    const input=win.querySelector('.new-file-name');
    let name=input.value.trim();
    const type=win.querySelector('.new-file-type').value;
    const location=win.querySelector('input[name="ff-location"]:checked').value;
    if(!name) return;

    if(type==='folder'){
      if(childrenOf(currentFolder).some(n=>n.name===name && n.type==='folder')){
        alert('Bu isimde bir klasör zaten var: '+name); return;
      }
      addNode({name,type:'folder',parent: location==='files'?currentFolder:null, location});
    } else {
      const fullName=name.replace(/\.(txt|html)$/,'')+'.'+type;
      if(childrenOf(currentFolder).some(n=>n.name===fullName && n.type==='file')){
        alert('Bu isimde bir dosya zaten var: '+fullName); return;
      }
      addNode({name:fullName, ext:type, content: type==='html' ? '<!DOCTYPE html>\n<html>\n<head><title>Yeni Sayfa</title></head>\n<body>\n  \n</body>\n</html>' : '', type:'file', parent: location==='files'?currentFolder:null, location});
    }
    input.value='';
    renderFiles();
    renderDesktopIcons();
  });

  renderFiles();
}

function crumbHtml(){
  const path=pathTo(currentFolder);
  let html='<span class="crumb" data-nav="root">🗂️ Dosyalar</span>';
  path.forEach(f=>{
    html+=`<span class="sep">›</span><span class="crumb" data-nav="${f.id}">${f.name}</span>`;
  });
  return html;
}

function renderFiles(){
  const list=document.querySelector('.file-list');
  const crumbs=document.querySelector('.files-crumbs');
  if(!list) return;

  if(crumbs){
    crumbs.innerHTML=crumbHtml();
    crumbs.querySelectorAll('.crumb').forEach(c=>{
      c.addEventListener('click',()=>{
        currentFolder = c.dataset.nav==='root' ? null : c.dataset.nav;
        renderFiles();
      });
    });
  }

  const items=childrenOf(currentFolder,'files');
  if(items.length===0){
    list.innerHTML='<div class="empty-note">Bu klasör boş. Yukarıdan yeni dosya veya klasör oluşturun.</div>';
    return;
  }
  list.innerHTML='';
  items.slice().sort((a,b)=>{
    if(a.type!==b.type) return a.type==='folder'?-1:1;
    return b.created-a.created;
  }).forEach(n=>{
    const row=document.createElement('div');
    row.className='file-row'+(n.type==='folder'?' folder':'');
    const icon = n.type==='folder' ? '📁' : extIcon(n.ext);
    row.innerHTML=`
      <span class="ftype-icon">${icon}</span>
      <span class="fname">${n.name}</span>
      <span class="fmeta">${n.created.toLocaleTimeString('tr-TR')}</span>
      <span class="fdel">✕</span>
    `;
    row.addEventListener('click',(e)=>{
      if(e.target.classList.contains('fdel')){
        removeNode(n);
        renderFiles();
        renderDesktopIcons();
        return;
      }
      if(n.type==='folder'){
        currentFolder=n.id;
        renderFiles();
      } else {
        openNotepad(n);
      }
    });
    list.appendChild(row);
  });
}

function removeNode(n){
  // remove node and any descendants
  const toRemove=new Set([n.id]);
  let changed=true;
  while(changed){
    changed=false;
    nodes.forEach(x=>{
      if(x.parent && toRemove.has(x.parent) && !toRemove.has(x.id)){
        toRemove.add(x.id); changed=true;
      }
    });
  }
  for(let i=nodes.length-1;i>=0;i--){
    if(toRemove.has(nodes[i].id)) nodes.splice(i,1);
  }
}

/* ---------- Desktop icons for user-created files/folders ---------- */
function renderDesktopIcons(){
  document.querySelectorAll('.icon.user-file, .icon.user-folder').forEach(el=>el.remove());
  const desktop=document.getElementById('desktop');
  const items=childrenOf(null,'desktop');
  items.forEach(n=>{
    const icon=document.createElement('div');
    icon.className='icon '+(n.type==='folder'?'user-folder':'user-file');
    const glyph = n.type==='folder' ? '📁' : extIcon(n.ext);
    icon.innerHTML=`
      <span class="fdel-desktop">✕</span>
      <div class="glyph">${glyph}</div>
      <div class="label">${n.name}</div>
    `;
    icon.addEventListener('click',(e)=>{
      if(e.target.classList.contains('fdel-desktop')){
        removeNode(n);
        renderDesktopIcons();
        renderFiles();
        return;
      }
      if(n.type==='folder'){
        currentFolder=n.id;
        openFiles();
      } else {
        openNotepad(n);
      }
    });
    desktop.appendChild(icon);
  });
}

/* ---------- Devdex app (external site in iframe) ---------- */
const DEVDEX_URL='https://mazda984.github.io/devdex2.9/';
function openDevdex(){
  const body=document.createElement('div');
  body.className='devdex-wrap';
  body.innerHTML=`
    <div class="devdex-bar">
      <span>🌐</span>
      <span class="devdex-url">${DEVDEX_URL}</span>
      <a class="br-newtab" href="${DEVDEX_URL}" target="_blank" rel="noopener">Yeni sekmede aç ↗</a>
    </div>
    <iframe class="devdex-frame" src="${DEVDEX_URL}"></iframe>
  `;
  createWindow('devdex','Devdex',body,760,560);
}

/* ---------- Background / Wallpaper app ---------- */
const PRESET_WALLPAPERS=[
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1600&q=80',
  'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1600&q=80',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1600&q=80',
  'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1600&q=80'
];

function applyWallpaper(url,onError){
  const wp=document.getElementById('wallpaper');
  if(!url){
    wp.classList.remove('active');
    wp.style.backgroundImage='';
    return;
  }
  const test=new Image();
  test.onload=()=>{
    wp.style.backgroundImage=`url("${url}")`;
    wp.classList.add('active');
  };
  test.onerror=()=>{
    if(onError) onError();
  };
  test.src=url;
}

function openBackground(){
  const body=document.createElement('div');
  body.className='bg-panel';
  body.innerHTML=`
    <div class="bg-row">
      <input type="text" class="bg-url" placeholder="Görsel URL yapıştırın (https://...)">
      <div class="btn bg-apply">Uygula</div>
    </div>
    <div class="bg-hint">Herhangi bir görsel bağlantısını arkaplan olarak ayarlayabilirsiniz.</div>
    <div class="bg-preview">Önizleme burada görünecek</div>
    <div class="bg-error"></div>
    <div class="bg-hint">Hazır arkaplanlar:</div>
    <div class="bg-swatches"></div>
    <div class="bg-actions">
      <div class="btn bg-reset">Varsayılana Dön</div>
    </div>
  `;
  const win=createWindow('background','Arkaplan',body,420,420);

  const urlInput=win.querySelector('.bg-url');
  const preview=win.querySelector('.bg-preview');
  const swatchWrap=win.querySelector('.bg-swatches');
  const errorBox=win.querySelector('.bg-error');

  function setPreview(url){
    errorBox.textContent='';
    if(url){
      preview.style.backgroundImage=`url("${url}")`;
      preview.textContent='';
    } else {
      preview.style.backgroundImage='';
      preview.textContent='Önizleme burada görünecek';
    }
  }

  const currentWp=document.getElementById('wallpaper');
  if(currentWp.classList.contains('active')){
    const m=currentWp.style.backgroundImage.match(/url\("(.+)"\)/);
    if(m){ urlInput.value=m[1]; setPreview(m[1]); }
  }

  PRESET_WALLPAPERS.forEach(url=>{
    const sw=document.createElement('div');
    sw.className='bg-swatch';
    sw.style.backgroundImage=`url("${url}")`;
    sw.addEventListener('click',()=>{
      urlInput.value=url;
      setPreview(url);
      applyWallpaper(url,()=>{ errorBox.textContent='Görsel yüklenemedi.'; });
    });
    swatchWrap.appendChild(sw);
  });

  win.querySelector('.bg-apply').addEventListener('click',()=>{
    const url=urlInput.value.trim();
    if(!url) return;
    setPreview(url);
    applyWallpaper(url,()=>{ errorBox.textContent="Görsel yüklenemedi. URL'nin doğrudan bir resim dosyasına (jpg/png/webp) işaret ettiğinden emin olun."; });
  });

  win.querySelector('.bg-reset').addEventListener('click',()=>{
    urlInput.value='';
    setPreview('');
    applyWallpaper('');
  });
}

/* ---------- Browser app (custom-built, DuckDuckGo powered) ---------- */
const BROWSER_HOME='https://duckduckgo.com/';
function ddgSearchUrl(query){
  return 'https://duckduckgo.com/?q='+encodeURIComponent(query);
}
function normalizeUrl(input){
  input=input.trim();
  if(!input) return BROWSER_HOME;
  const looksLikeUrl = /^https?:\/\//i.test(input) || /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(input);
  if(looksLikeUrl){
    return /^https?:\/\//i.test(input) ? input : 'https://'+input;
  }
  return ddgSearchUrl(input);
}

function openBrowser(){
  const body=document.createElement('div');
  body.className='browser-wrap';
  body.innerHTML=`
    <div class="browser-chrome">
      <div class="browser-btn br-back" title="Geri">◀</div>
      <div class="browser-btn br-fwd" title="İleri">▶</div>
      <div class="browser-btn br-reload" title="Yenile">⟳</div>
      <div class="browser-btn br-home" title="Ana Sayfa">⌂</div>
      <input type="text" class="browser-address" placeholder="Ara veya adres yazın…" value="${BROWSER_HOME}">
      <div class="btn browser-go">Git</div>
    </div>
    <div class="browser-status">
      <span class="br-status-text">Hazır</span>
      <a class="br-newtab" href="${BROWSER_HOME}" target="_blank" rel="noopener">Yeni sekmede aç ↗</a>
    </div>
    <div class="browser-frame-wrap">
      <iframe class="browser-frame" src="${BROWSER_HOME}"></iframe>
      <div class="browser-blocked-note">
        Bu site tarayıcı penceresi içinde görüntülenmeyi engelliyor olabilir.
        <br>Yukarıdaki <b>“Yeni sekmede aç”</b> bağlantısını kullanabilirsiniz.
      </div>
    </div>
  `;
  const win=createWindow('browser','Tarayıcı',body,800,600);

  const addressInput=win.querySelector('.browser-address');
  const goBtn=win.querySelector('.browser-go');
  const reloadBtn=win.querySelector('.br-reload');
  const homeBtn=win.querySelector('.br-home');
  const backBtn=win.querySelector('.br-back');
  const fwdBtn=win.querySelector('.br-fwd');
  const frame=win.querySelector('.browser-frame');
  const newTabLink=win.querySelector('.br-newtab');
  const statusText=win.querySelector('.br-status-text');
  const blockedNote=win.querySelector('.browser-blocked-note');

  const history=[BROWSER_HOME];
  let historyIndex=0;
  let loadTimer=null;

  function navigate(url,pushHistory=true){
    const target=normalizeUrl(url);
    addressInput.value=target;
    newTabLink.href=target;
    statusText.textContent='Yükleniyor…';
    blockedNote.classList.remove('show');
    frame.src=target;
    if(pushHistory){
      history.splice(historyIndex+1);
      history.push(target);
      historyIndex=history.length-1;
    }
    clearTimeout(loadTimer);
    loadTimer=setTimeout(()=>{
      // If the frame never fires load (or loaded but is empty due to X-Frame-Options),
      // gently surface the fallback hint.
      try{
        const doc=frame.contentDocument;
        if(!doc || !doc.body || doc.body.innerHTML.trim()===''){
          blockedNote.classList.add('show');
          statusText.textContent='Site içerik göstermedi';
        }
      }catch(e){
        // Cross-origin: can't inspect, assume it's fine and loaded.
        statusText.textContent='Yüklendi';
      }
    },1800);
  }

  frame.addEventListener('load',()=>{
    statusText.textContent='Yüklendi';
  });

  goBtn.addEventListener('click',()=>navigate(addressInput.value));
  addressInput.addEventListener('keydown',e=>{
    if(e.key==='Enter') navigate(addressInput.value);
  });
  reloadBtn.addEventListener('click',()=>navigate(addressInput.value,false));
  homeBtn.addEventListener('click',()=>navigate(BROWSER_HOME));
  backBtn.addEventListener('click',()=>{
    if(historyIndex>0){ historyIndex--; navigate(history[historyIndex],false); }
  });
  fwdBtn.addEventListener('click',()=>{
    if(historyIndex<history.length-1){ historyIndex++; navigate(history[historyIndex],false); }
  });
}

/* ---------- Paint app ---------- */
function openPaint(){
  const body=document.createElement('div');
  body.className='paint-wrap';
  const colors=['#274248','#e6604f','#e6a35e','#f4d35e','#3fae6a','#2fb6c9','#3f7ae6','#a15ee6','#ffffff'];
  body.innerHTML=`
    <div class="paint-toolbar">
      <div class="paint-colors">
        ${colors.map((c,i)=>`<div class="paint-swatch${i===0?' selected':''}" style="background:${c}" data-color="${c}"></div>`).join('')}
      </div>
      <input type="color" class="paint-custom-color" value="#274248" title="Özel renk">
      <span style="font-size:10.5px;color:var(--ink-soft);">Kalınlık</span>
      <input type="range" class="paint-size" min="1" max="40" value="4">
      <div class="paint-tool-btn ptool active" data-tool="pen">✏️ Kalem</div>
      <div class="paint-tool-btn ptool" data-tool="eraser">🧽 Silgi</div>
      <div class="paint-tool-btn" id="paint-clear">🗑️ Temizle</div>
      <div class="btn" id="paint-save">Kaydet</div>
    </div>
    <div class="paint-canvas-wrap">
      <canvas class="paint-canvas"></canvas>
    </div>
  `;
  const win=createWindow('paint','Paint',body,620,480);
  const canvas=win.querySelector('.paint-canvas');
  const ctx2d=canvas.getContext('2d');

  function resizeCanvas(){
    const rect=canvas.parentElement.getBoundingClientRect();
    const prev=ctx2d.getImageData ? canvas.toDataURL() : null;
    canvas.width=rect.width;
    canvas.height=rect.height;
    ctx2d.fillStyle='#ffffff';
    ctx2d.fillRect(0,0,canvas.width,canvas.height);
    if(prev){
      const img=new Image();
      img.onload=()=>ctx2d.drawImage(img,0,0);
      img.src=prev;
    }
  }
  resizeCanvas();
  new ResizeObserver(resizeCanvas).observe(canvas.parentElement);

  let color='#274248';
  let size=4;
  let tool='pen';
  let drawing=false;
  let lastX=0,lastY=0;

  win.querySelectorAll('.paint-swatch').forEach(sw=>{
    sw.addEventListener('click',()=>{
      win.querySelectorAll('.paint-swatch').forEach(s=>s.classList.remove('selected'));
      sw.classList.add('selected');
      color=sw.dataset.color;
    });
  });
  win.querySelector('.paint-custom-color').addEventListener('input',e=>{
    color=e.target.value;
    win.querySelectorAll('.paint-swatch').forEach(s=>s.classList.remove('selected'));
  });
  win.querySelector('.paint-size').addEventListener('input',e=>{ size=+e.target.value; });
  win.querySelectorAll('.ptool').forEach(btn=>{
    btn.addEventListener('click',()=>{
      win.querySelectorAll('.ptool').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      tool=btn.dataset.tool;
    });
  });
  win.querySelector('#paint-clear').addEventListener('click',()=>{
    ctx2d.fillStyle='#ffffff';
    ctx2d.fillRect(0,0,canvas.width,canvas.height);
    SoundFX.click();
  });
  win.querySelector('#paint-save').addEventListener('click',()=>{
    const dataUrl=canvas.toDataURL('image/png');
    const name='cizim-'+Date.now()+'.png';
    const a=document.createElement('a');
    a.href=dataUrl; a.download=name;
    a.click();
    SoundFX.notify();
  });

  function pos(e){
    const rect=canvas.getBoundingClientRect();
    return {x:(e.clientX-rect.left), y:(e.clientY-rect.top)};
  }
  function startDraw(e){
    drawing=true;
    const p=pos(e);
    lastX=p.x; lastY=p.y;
  }
  function draw(e){
    if(!drawing) return;
    const p=pos(e);
    ctx2d.strokeStyle = tool==='eraser' ? '#ffffff' : color;
    ctx2d.lineWidth = tool==='eraser' ? size*3 : size;
    ctx2d.lineCap='round';
    ctx2d.lineJoin='round';
    ctx2d.beginPath();
    ctx2d.moveTo(lastX,lastY);
    ctx2d.lineTo(p.x,p.y);
    ctx2d.stroke();
    lastX=p.x; lastY=p.y;
  }
  function endDraw(){ drawing=false; }

  canvas.addEventListener('mousedown',startDraw);
  canvas.addEventListener('mousemove',draw);
  window.addEventListener('mouseup',endDraw);
}

/* ---------- TTube app (social media, iframe) ---------- */
const TTUBE_URL='https://medcell.tr/ttube';
function openTTube(){
  const body=document.createElement('div');
  body.className='devdex-wrap';
  body.innerHTML=`
    <div class="devdex-bar">
      <span>📺</span>
      <span class="devdex-url">${TTUBE_URL}</span>
      <a class="br-newtab" href="${TTUBE_URL}" target="_blank" rel="noopener">Yeni sekmede aç ↗</a>
    </div>
    <div class="devdex-frame-wrap">
      <iframe class="devdex-frame" src="${TTUBE_URL}"></iframe>
      <div class="browser-blocked-note ttube-note">
        TTube bu pencere içinde görüntülenemiyor olabilir (site bunu engelliyor olabilir).
        <br>Yukarıdaki <b>“Yeni sekmede aç”</b> bağlantısını kullanın.
      </div>
    </div>
  `;
  const win=createWindow('ttube','TTube',body,780,600);
  const frame=win.querySelector('.devdex-frame');
  const note=win.querySelector('.ttube-note');
  const timer=setTimeout(()=>{
    try{
      const doc=frame.contentDocument;
      if(!doc || !doc.body || doc.body.innerHTML.trim()===''){
        note.classList.add('show');
      }
    }catch(e){
      // cross-origin load succeeded; can't inspect but that's fine
    }
  },2200);
  frame.addEventListener('load',()=>{
    // give it a brief moment then re-check emptiness for same-origin cases
  });
}

/* ---------- Start Menu ---------- */
const APP_REGISTRY=[
  {app:'files',icon:'🗂️',label:'Dosyalar'},
  {app:'notepad',icon:'📝',label:'Not Defteri'},
  {app:'calc',icon:'🧮',label:'Hesap Mak.'},
  {app:'devdex',icon:'🌐',label:'Devdex'},
  {app:'background',icon:'🖼️',label:'Arkaplan'},
  {app:'browser',icon:'🔎',label:'Tarayıcı'},
  {app:'paint',icon:'🎨',label:'Paint'},
  {app:'ttube',icon:'📺',label:'TTube'}
];

function buildStartMenu(){
  const wrap=document.getElementById('start-apps');
  wrap.innerHTML='';
  APP_REGISTRY.forEach(a=>{
    const item=document.createElement('div');
    item.className='start-app-item';
    item.innerHTML=`<div class="sai-glyph">${a.icon}</div><div class="sai-label">${a.label}</div>`;
    item.addEventListener('click',()=>{
      SoundFX.click();
      launch(a.app);
      closeStartMenu();
    });
    wrap.appendChild(item);
  });
}

function toggleStartMenu(){
  const menu=document.getElementById('start-menu');
  const isOpen=menu.classList.contains('open');
  if(isOpen){ closeStartMenu(); }
  else{
    menu.classList.add('open');
    SoundFX.startmenu();
  }
}
function closeStartMenu(){
  document.getElementById('start-menu').classList.remove('open');
}
document.getElementById('start-orb').addEventListener('click',(e)=>{
  e.stopPropagation();
  toggleStartMenu();
});
document.addEventListener('click',(e)=>{
  const menu=document.getElementById('start-menu');
  if(menu.classList.contains('open') && !menu.contains(e.target) && e.target.id!=='start-orb'){
    closeStartMenu();
  }
});
buildStartMenu();

/* ---------- Launchers ---------- */
function launch(app){
  try{
    if(app==='notepad') openNotepad();
    else if(app==='calc') openCalc();
    else if(app==='files') openFiles();
    else if(app==='devdex') openDevdex();
    else if(app==='background') openBackground();
    else if(app==='browser') openBrowser();
    else if(app==='paint') openPaint();
    else if(app==='ttube') openTTube();
  }catch(err){
    console.error('DeVoS uygulama açma hatası ('+app+'):',err);
    alert('Uygulama açılırken bir hata oluştu: '+app+'\n'+(err && err.message ? err.message : err));
  }
}
document.querySelectorAll('[data-app]').forEach(el=>{
  el.addEventListener('click',()=>{ SoundFX.click(); launch(el.dataset.app); });
  el.addEventListener('dblclick',()=>launch(el.dataset.app));
});

/* Open Files by default */
openFiles();
renderDesktopIcons();
