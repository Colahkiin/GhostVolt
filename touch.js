(() => {
  const mobile = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.maxTouchPoints > 0 && (navigator.platform === 'MacIntel'
        || (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches)));
  if (!mobile) return;
  const root = document.documentElement;
  const canvas = document.getElementById('unity-canvas');
  root.classList.add('mobile');
  canvas.setAttribute('aria-label','Ghost Volt. Move with your left thumb. Swipe to look. Hold Fire and drag to track.');
  document.getElementById('note').textContent = 'Move on the left. Swipe on the right to look. Hold Fire and drag to track.';

  const pad = document.createElement('div');
  pad.id = 'touch-pad';
  pad.setAttribute('role','group');
  pad.setAttribute('aria-label','Touch controls');
  document.body.appendChild(pad);
  const stick = document.createElement('div');
  stick.id = 'move-stick';
  stick.innerHTML = '<i></i>';
  pad.appendChild(stick);
  const knob = stick.firstChild;
  const tip = document.createElement('div');
  tip.id = 'touch-tip';
  tip.innerHTML = '<span>Move</span><span>Swipe to look</span>';
  pad.appendChild(tip);
  const rotate = document.createElement('section');
  rotate.id = 'rotate';
  rotate.setAttribute('aria-label','Landscape required');
  rotate.innerHTML = '<div><header>Ghost Volt</header><svg aria-hidden="true" width="114" height="108" viewBox="0 0 114 108" fill="none" stroke-width="4"><g stroke="#57f7ee"><rect x="12" y="43" width="90" height="51" rx="8"/><path d="M90 61v15"/></g><path stroke="#ff5388" d="M26 34a35 35 0 0 1 62-9m-1-17 2 18-18-1"/></svg><h2>Rotate your device</h2><p>Play in landscape. If the screen stays upright, turn off rotation lock.</p><button type="button">Enter landscape</button></div>';
  document.body.appendChild(rotate);
  const portrait = matchMedia('(orientation: portrait)');
  const full = () => document.fullscreenElement || document.webkitFullscreenElement;
  const canExpand = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  let attempted = false;
  async function lock() {
    try { await screen.orientation?.lock?.('landscape'); } catch { /* The rotate screen remains active in portrait. */ }
  }
  async function expand() {
    attempted = true;
    try {
      if (!full() && canExpand) {
        if (root.requestFullscreen) await root.requestFullscreen({navigationUI:'hide'});
        else root.webkitRequestFullscreen();
      }
    } catch { /* Inline landscape still works. */ }
    await lock();
  }
  const rotateButton = rotate.querySelector('button');
  rotateButton.hidden = !canExpand && !screen.orientation?.lock;
  rotateButton.onclick = async () => { await expand(); if (portrait.matches) rotateButton.hidden = true; };
  const icons = {
    fire:'M12 2v5m0 10v5M2 12h5m10 0h5M12 4a8 8 0 1 0 .01 0M12 11v2',
    aim:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M12 8a4 4 0 1 0 .01 0',
    jump:'M5 12l7-8 7 8M12 5v12M5 21h14',
    slide:'M12 5a2 2 0 1 0 .01 0M4 16l5-6 4 6 4-3 5 3M8 11l-6 1M3 20h18',
    dash:'M4 5l7 7-7 7m9-14 7 7-7 7',
    reload:'M20 10a8 8 0 1 0-1 7M20 4v7h-7',
    swap:'M3 7h17l-4-4M21 17H4l4 4',
    pause:'M8 5v14m8-14v14',
    screen:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
    exit:'M9 4v5H3m18 0h-6V4M3 15h6v5m6 0v-5h6'
  };
  const button = (id, label, group, icon) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.id = 'pad-' + id;
    el.dataset.key = id;
    el.className = group;
    el.setAttribute('aria-label',label);
    if (icon) el.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[id] + '"/></svg>';
    const text = document.createElement('span');
    text.textContent = label;
    el.appendChild(text);
    pad.appendChild(el);
    return el;
  };
  const action = {fire:1,aim:2,reload:4,swap:8,jump:16,slide:32,dash:64,pause:128,skip:256,model:512,next:1024,auto:2048,flex:4096};
  const buttons = {};
  for (const key of ['fire','aim','jump','slide','reload','swap','dash','pause','screen']) {
    buttons[key] = button(key, key==='screen'?'Fullscreen':key, 'round', true);
  }
  for (const [key,label] of Object.entries({model:'Models',next:'Next',auto:'Auto',flex:'Flex',skip:'Skip ›',up:'Pan +',down:'Pan −'}))
    buttons[key] = button(key,label,'pill',false);
  buttons.aim.setAttribute('aria-pressed','false');
  function fullscreenUI() {
    const el = buttons.screen;
    el.hidden = !canExpand;
    el.querySelector('path').setAttribute('d',full()?icons.exit:icons.screen);
    el.setAttribute('aria-label',full()?'Exit fullscreen':'Fullscreen');
    if (full()) lock();
  }
  fullscreenUI();
  for (const name of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(name,fullscreenUI);
  async function toggleScreen() {
    if (!full()) return expand();
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else document.webkitExitFullscreen();
    } catch { /* User can also leave fullscreen with the OS gesture. */ }
  }

  const fingers = new Map();
  let mode = -1, state = -1, pressed = 0, focused = false;
  let mx=0, my=0, dx=0, dy=0, ux=-1, uy=-1, zoom=0;
  const active = key => { for (const p of fingers.values()) if (p.key === key) return p; };
  function aim(on) {
    focused = on;
    buttons.aim.setAttribute('aria-pressed',String(on));
  }
  function clear(suspend = false) {
    fingers.clear();
    pressed = suspend ? 32768 : 0;
    mx=my=dx=dy=zoom=0;
    ux=uy=-1;
    aim(false);
    pad.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
    knob.style.transform = '';
    stick.style.left = stick.style.top = '';
  }
  function setMode(next, flags) {
    if (next !== mode) {
      clear();
      mode=next;
      pad.dataset.mode=['menu','play','range','lift','ready','film','viewer'][mode];
      buttons.model.lastChild.textContent=mode===6?'Return':'Models';
      buttons.swap.lastChild.textContent=mode===3?'Sidearm':'Swap';
      state=-1;
    }
    if (flags===state) return;
    state=flags;
    buttons.dash.classList.toggle('waiting',!!(flags&1));
    buttons.slide.classList.toggle('waiting',!!(flags&2));
    buttons.reload.classList.toggle('waiting',!!(flags&4));
    buttons.flex.hidden=!(flags&8);
    buttons.auto.setAttribute('aria-pressed',String(!!(flags&16)));
    buttons.up.hidden=buttons.down.hidden=!(flags&128);
    pad.classList.toggle('can-expand',!!(flags&96));
  }
  function menuPoint(e) {
    const r=canvas.getBoundingClientRect();
    ux=(e.clientX-r.left)/r.width;
    uy=(e.clientY-r.top)/r.height;
  }
  function move(e) {
    const p=fingers.get(e.pointerId);
    if (!p) return;
    const x=e.clientX,y=e.clientY;
    if (p.key==='stick') {
      const r=stick.offsetWidth*.39;
      const a=x-p.x0,b=y-p.y0,d=Math.hypot(a,b);
      const gain=Math.min(1,Math.max(0,(d/r-.09)/.91))/Math.max(1,d);
      mx=a*gain; my=-b*gain;
      knob.style.transform='translate('+(r*mx)+'px,'+(-r*my)+'px)';
    } else if (p.key==='look'||p.key==='fire'||p.key==='aim') {
      const other=mode===6 && [...fingers.values()].find(v=>v!==p&&v.key==='look');
      if (other) {
        zoom+=(Math.hypot(x-other.x,y-other.y)-Math.hypot(p.x-other.x,p.y-other.y))/pad.clientHeight*3;
      } else {
        const rate=74/Math.max(240,pad.clientHeight);
        dx+=(x-p.x)*rate;
        dy-=(y-p.y)*rate;
      }
    } else if (p.key==='menu') menuPoint(e);
    p.x=x; p.y=y;
  }
  pad.addEventListener('pointerdown', e=>{
    if (portrait.matches || e.button!==0) return;
    e.preventDefault();
    const x=e.clientX,y=e.clientY, r=pad.getBoundingClientRect();
    const control=e.target.closest('button');
    let key=control?.dataset.key;
    if (key==='screen') { toggleScreen(); return; }
    if (!key) {
      if (mode===0) key='menu';
      else if (mode===6) key='look';
      else if (mode>=1&&mode<=3) key=x<r.left+r.width*.42?'stick':'look';
      else return;
    }
    if (active(key)&&!(mode===6&&key==='look')) return;
    pad.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{key,x,y,x0:x,y0:y});
    if (key==='stick') {
      stick.classList.add('held');
      stick.style.left=(x-r.left)+'px';
      stick.style.top=(y-r.top)+'px';
    } else if (key==='menu') menuPoint(e);
    else if (key==='aim') aim(!focused);
    else pressed|=action[key]||0;
    control?.classList.add('held');
  });
  function release(e) {
    const p=fingers.get(e.pointerId);
    if (!p) return;
    const up=e.type==='pointerup';
    if (up) move(e);
    fingers.delete(e.pointerId);
    buttons[p.key]?.classList.remove('held');
    if (p.key==='stick') {
      mx=my=0;
      stick.classList.remove('held');
      stick.style.left=stick.style.top=knob.style.transform='';
    }
    if (!up) {
      if (p.key==='aim') aim(false);
      pressed&=~(action[p.key]||0);
    }
    if (up && p.key==='menu' && Math.hypot(e.clientX-p.x0,e.clientY-p.y0)<15) {
      pressed|=8192;
      if (!attempted) expand();
    }
  }
  pad.addEventListener('pointermove',move);
  for (const name of ['pointerup','pointercancel','lostpointercapture']) pad.addEventListener(name,release);
  pad.addEventListener('contextmenu',e=>e.preventDefault());
  for (const name of ['touchstart','touchmove','touchend']) pad.addEventListener(name,e=>e.preventDefault(),{passive:false});
  window.addEventListener('blur',()=>clear(true));
  window.addEventListener('pagehide',()=>clear(true));
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) clear(true); });
  if (portrait.addEventListener) portrait.addEventListener('change',()=>clear(true));
  else portrait.addListener(()=>clear(true));
  window.ghostVoltTouch = {
    read(heap,i,next,flags) {
      setMode(next,flags);
      if (portrait.matches) return 65536;
      heap[i]=mx; heap[i+1]=my; heap[i+2]=dx; heap[i+3]=dy;
      heap[i+4]=ux; heap[i+5]=uy; heap[i+6]=zoom;
      heap[i+7]=active('up')?1:active('down')?-1:0;
      const bits=pressed|(active('fire')?1:0)|(focused?2:0)|(active('menu')?16384:0);
      pressed=dx=dy=zoom=0;
      if (!active('menu')) ux=uy=-1;
      return bits;
    }
  };
})();
