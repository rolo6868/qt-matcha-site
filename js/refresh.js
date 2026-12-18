// The shop stays in prelaunch mode until commerce.js enables checkout.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const conserve = navigator.connection?.saveData;
  if (document.documentElement.dataset.checkout === 'off') {
    document.querySelectorAll('#add-to-bag, .product-card [data-signup]').forEach(btn => {
      btn.textContent = 'Notify me at launch →';
    });
    const bag = document.getElementById('bag-open');
    if (bag) { bag.textContent = 'Join the list'; bag.setAttribute('aria-label','Join the list'); }
  }

  // Keep motion tied to visibility, independent of how long the offer was open.
  document.querySelectorAll('.reel').forEach(root=>{
    const vid=root.querySelector('video');
    const button=root.querySelector('.replay');
    const scene=root.closest('.showcase');
    const packetFeature=root.dataset.reel==='trio' && root.id!=='gallery-trio';
    const name=root.dataset.reel==='lineup' ? 'lid' : 'packet';
    let visible=false, manual=null, active=false, generation=0;
    let useImage=false, image=null;
    vid.loop=true;
    vid.muted=true;
    vid.playsInline=true;

    function paint(playing, frozen=false){
      root.classList.toggle('running',playing);
      root.classList.toggle('paused',frozen);
      scene?.classList.toggle('is-playing',playing && !reduce.matches && !conserve);
      const action=playing ? 'Pause' : frozen ? 'Resume' : 'Play';
      button.title=action+' animation';
      button.setAttribute('aria-label',action+' '+name+' animation');
    }
    function stop(freeze=false){
      active=false;
      generation++;
      vid.pause();
      if(image){
        image.remove();
        image=null;
      }
      if(!freeze && vid.readyState && vid.currentTime)vid.currentTime=0;
      paint(false,freeze);
    }
    function fallback(){
      if(!active || image)return;
      useImage=true;
      const img=new Image();
      image=img;
      vid.pause();
      img.className='reel-fallback';
      img.alt='';
      img.onload=()=>{if(image===img)paint(true);};
      img.onerror=()=>{
        if(image!==img)return;
        stop();
        useImage=false;
      };
      vid.after(img);
      img.src=vid.dataset.file.replace('.mp4','-loop.webp');
    }
    function start(){
      active=true;
      const token=++generation;
      if(useImage){fallback();return;}
      if(!vid.hasAttribute('src'))vid.src=vid.dataset.file;
      vid.play().catch(()=>{
        // Ignore a promise from an earlier visit or a deliberate pause.
        if(generation===token && active)fallback();
      });
    }
    function sync(){
      const enabled=manual ?? (!reduce.matches && !conserve);
      const ready=enabled && visible && !root.hidden && !document.hidden &&
        !document.querySelector('dialog[open]:not(.qt-intro.leave)');
      if(ready && !active)start();
      if(!ready && active)stop();
    }

    vid.onplaying=()=>{
      if(!active || image){vid.pause();return;}
      paint(true);
    };
    // Some browsers pause muted playback after it has already started.
    // Deliberate stops clear active before pause() is called.
    vid.onpause=()=>{
      if(active && vid.paused && !image && !document.hidden)fallback();
    };
    vid.onerror=fallback;
    button.onclick=()=>{
      manual=!active;
      if(manual)start();
      else stop(!useImage && vid.readyState>=2);
    };
    new IntersectionObserver(([entry])=>{
      // Keep the packet spin continuous when scrolling across the start threshold.
      visible=entry.intersectionRatio>=.25 || (packetFeature && visible && entry.isIntersecting);
      sync();
    },{threshold:[0,.25]}).observe(root);
    if(root.id==='gallery-trio'){
      new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
    }
    for(const dialog of document.querySelectorAll('dialog')){
      new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
    }
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pageshow',sync);
    document.addEventListener('qt:intro',sync);
    document.addEventListener('qt:intro-dismiss',()=>{
      // Restart on the dismissing tap itself, before the dialog fade completes.
      if(active)stop();
      if(manual===false)return;
      if(vid.readyState)vid.currentTime=0;
      if(!vid.error)useImage=false;
      sync();
    });
    reduce.addEventListener('change',()=>{
      if(manual!==false)manual=null;
      sync();
    });
  });

  // Use 36 views in the grid. Fetch the interleaved views only for photo two.
  // If they load slowly, keep turning with the base sheet.
  const sheets = new Map();
  function load(flavor, detail=false) {
    const key=flavor+(detail?'-detail':'-spin');
    if(!sheets.has(key)){
      if(sheets.size>=2) sheets.delete(sheets.keys().next().value);
      const image = new Image();
      image.src='motion/'+key+'.webp';
      sheets.set(key,image.decode().then(()=>image).catch(()=>{sheets.delete(key);return null;}));
    }
    return sheets.get(key);
  }
  document.querySelectorAll('.spin').forEach((btn,index)=>{
    const canvas = btn.querySelector('canvas'), ctx = canvas.getContext('2d');
    const gallery = btn.closest('#tube-display');
    let gen=0, frame, start=0, current=0, drag=null, moved=false, lastTouch=0;
    function reset(){
      gen++; cancelAnimationFrame(frame);
      current=0; canvas.hidden=true; btn.classList.remove('moving'); drag=null;
    }
    function draw(image,f,extra){
      current=f;
      let i=(Math.round(f)%36+36)%36;
      if(extra){
        const half=(Math.round(f*2)%72+72)%72;
        i=Math.floor(half/2);
        if(half%2)image=extra;
      }
      ctx.clearRect(0,0,420,518);
      ctx.drawImage(image,(i%6)*420,Math.floor(i/6)*518,420,518,0,0,420,518);
      canvas.hidden=false; btn.classList.add('moving');
    }
    async function turn(manual=false,settle=false){
      if(!manual && (reduce.matches||conserve||!canvas.hidden))return;
      const token=++gen, from=current;
      cancelAnimationFrame(frame);
      const base=load(btn.dataset.spin);
      let extra;
      if(gallery && !conserve)load(btn.dataset.spin,true).then(sheet=>{extra=sheet;});
      const image=await base;
      if(!image || token!==gen)return;
      const delta=settle?Math.round(from/36)*36-from:36-(from%36);
      start=performance.now();
      function tick(t){
        const u=Math.max(0,Math.min(1,(t-start)/(settle?420:gallery?2600:1850)));
        if(u>=1 || !btn.getClientRects().length || document.hidden){reset();return;}
        draw(image,from+delta*(settle?1-(1-u)**3:u*u*(3-2*u)),extra);
        frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    }
    // The homepage photos are shop links. Never capture a tap or a scroll.
    if (btn.matches('.flavor-card a[data-select-flavor]')) {
      let visible=false, played=false, timer;
      function syncCard() {
        clearTimeout(timer);
        if (!visible || document.hidden || reduce.matches || conserve || document.querySelector('dialog[open]')) {
          reset();
          return;
        }
        if (played) return;
        // Offset neighboring tubes so they do not turn in lockstep.
        timer=setTimeout(()=>{
          played=true;
          turn();
        },index*125);
      }
      new IntersectionObserver(([entry])=>{
        // Require a full exit before replaying, to avoid jitter at the threshold.
        if (entry.intersectionRatio>=.38 && !visible) {
          visible=true;
          syncCard();
        } else if (!entry.isIntersecting && visible) {
          visible=played=false;
          syncCard();
        }
      },{threshold:[0,.38]}).observe(btn);
      btn.addEventListener('pointerenter',e=>{
        if(e.pointerType==='mouse' && visible && played && !document.hidden) turn();
      });
      document.addEventListener('visibilitychange',syncCard);
      document.addEventListener('qt:intro',syncCard);
      document.addEventListener('close',syncCard,true);
      reduce.addEventListener('change',syncCard);
      return;
    }
    btn.addEventListener('pointerenter', e=>{if(!gallery && e.pointerType==='mouse')turn();});
    btn.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      moved=false;
      if(e.pointerType!=='mouse')lastTouch=Date.now();
      if(gallery)return;
      drag={x:e.clientX,y:e.clientY,at:current};
      const d=drag;
      load(btn.dataset.spin).then(image=>{if(d===drag)d.image=image;});
      btn.setPointerCapture(e.pointerId);
    });
    btn.addEventListener('pointermove',e=>{
      if(!drag)return;
      const dx=e.clientX-drag.x;
      if(!moved && (Math.abs(dx)<7||Math.abs(dx)<Math.abs(e.clientY-drag.y)))return;
      if(!moved){gen++;cancelAnimationFrame(frame);}
      moved=true;
      if(drag.image)draw(drag.image, drag.at+dx*42/btn.clientWidth);
    });
    function release(e){
      if(!drag)return;
      drag=null;
      if(moved)turn(true,true);
      else if(e.pointerType!=='mouse' && e.type==='pointerup')turn(true);
    }
    btn.addEventListener('pointerup',release);btn.addEventListener('pointercancel',release);
    btn.addEventListener('click',e=>{
      if(gallery){if(canvas.hidden)turn(true);return;}
      if(!e.detail || (Date.now()-lastTouch>600 && !moved && canvas.hidden))turn(true);
      moved=false;
    });
    if(gallery){
      // Start once per visit to image two, including swipe and keyboard navigation.
      let inView=false, pending=false;
      function playSelection(){
        if(!pending || gallery.hidden || !inView || document.hidden || document.querySelector('dialog[open]'))return;
        pending=false;
        turn();
      }
      new MutationObserver(()=>{
        reset();
        pending=!gallery.hidden;
        playSelection();
      }).observe(gallery,{attributes:true,attributeFilter:['hidden']});
      new IntersectionObserver(([entry])=>{
        inView=entry.intersectionRatio>=.25;
        if(!inView)reset();
        else playSelection();
      },{threshold:[0,.25]}).observe(gallery);
      document.addEventListener('visibilitychange',playSelection);
      reduce.addEventListener('change',()=>{if(reduce.matches)reset();});
    }else new MutationObserver(reset).observe(btn,{attributes:true,attributeFilter:['data-spin']});
  });
})();
