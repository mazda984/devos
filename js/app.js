/* ===========================================================
   DeVoS — app.js
   Pencere yönetimi, saat, ve uygulamalar (Notepad / Calc / Files)
   =========================================================== */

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
  win.style.width=(w||420)+'px';
  win.style.height=(h||320)+'px';
  win.style.left=(280+Object.keys(openWindows).length*28)+'px';
  win.style.top=(50+Object.keys(openWindows).length*24)+'px';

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
    win.remove();
    delete openWindows[app];
    removeTaskChip(app);
  });
  win.querySelector('.min').addEventListener('click',()=>{
    win.style.display='none';
  });

  win.addEventListener('mousedown',()=>bringFront(win));
  makeDraggable(win);
  makeResizable(win);
  bringFront(win);

  openWindows[app]=win;
  addTaskChip(app,title);
  return win;
}

/* ---------- In-memory file store (per session) ---------- */
const fileStore=[];

/* ---------- Notepad app ---------- */
function openNotepad(prefillName,prefillContent){
  const body=document.createElement('div');
  body.style.height='100%';
  body.innerHTML=`
    <div class="notepad-toolbar">
      <input type="text" class="np-name" placeholder="dosya-adi.txt" value="${prefillName||'yeni-not.txt'}">
      <div class="btn np-save">Kaydet</div>
    </div>
    <textarea class="notepad-area" placeholder="Yazmaya başlayın...">${prefillContent||''}</textarea>
  `;
  const win=createWindow('notepad','Not Defteri',body,460,340);
  win.querySelector('.np-save').addEventListener('click',()=>{
    const name=win.querySelector('.np-name').value.trim()||'isimsiz.txt';
    const content=win.querySelector('.notepad-area').value;
    const existing=fileStore.find(f=>f.name===name);
    if(existing){ existing.content=content; }
    else{ fileStore.push({name,content,created:new Date()}); }
    renderFiles();
    flashSave(win.querySelector('.np-save'));
  });
}

function flashSave(btn){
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
      const k=btn.dataset.k;
      if(k==='C'){ expr=''; }
      else if(k==='back'){ expr=expr.slice(0,-1); }
      else if(k==='='){
        try{
          if(!/^[0-9+\-*/(). ]+$/.test(expr)) throw new Error('geçersiz');
          const result=Function('"use strict";return ('+expr+')')();
          expr=String(Math.round(result*1e10)/1e10);
        }catch(e){ expr='Hata'; }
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
    <div class="files-toolbar">
      <input type="text" class="new-file-name" placeholder="yeni-dosya.txt">
      <div class="btn new-file-btn">+ Oluştur</div>
    </div>
    <div class="file-list"></div>
  `;
  const win=createWindow('files','Dosyalar',body,440,360);
  win.querySelector('.new-file-btn').addEventListener('click',()=>{
    const input=win.querySelector('.new-file-name');
    let name=input.value.trim();
    if(!name) return;
    if(!name.includes('.')) name+='.txt';
    if(fileStore.some(f=>f.name===name)){ alert('Bu isimde bir dosya zaten var: '+name); return; }
    fileStore.push({name,content:'',created:new Date()});
    input.value='';
    renderFiles();
  });
  renderFiles();
}

function renderFiles(){
  const list=document.querySelector('.file-list');
  if(!list) return;
  if(fileStore.length===0){
    list.innerHTML='<div class="empty-note">Henüz dosya yok. Yukarıdan yeni bir dosya oluşturun.</div>';
    return;
  }
  list.innerHTML='';
  fileStore.slice().sort((a,b)=>b.created-a.created).forEach(f=>{
    const row=document.createElement('div');
    row.className='file-row';
    row.innerHTML=`
      <span>📄</span>
      <span class="fname">${f.name}</span>
      <span class="fmeta">${f.created.toLocaleTimeString('tr-TR')}</span>
      <span class="fdel">✕</span>
    `;
    row.addEventListener('click',(e)=>{
      if(e.target.classList.contains('fdel')){
        const idx=fileStore.indexOf(f);
        fileStore.splice(idx,1);
        renderFiles();
        return;
      }
      openNotepad(f.name,f.content);
    });
    list.appendChild(row);
  });
}

/* ---------- Launchers ---------- */
function launch(app){
  if(app==='notepad') openNotepad();
  else if(app==='calc') openCalc();
  else if(app==='files') openFiles();
}
document.querySelectorAll('[data-app]').forEach(el=>{
  el.addEventListener('click',()=>launch(el.dataset.app));
  el.addEventListener('dblclick',()=>launch(el.dataset.app));
});

/* Open Files by default */
openFiles();
