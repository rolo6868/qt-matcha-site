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

  // Hold a crisp still between plays. Load moving assets only in view.
  document.querySelectorAll('.reel').forEach(root => {
    const vid = root.querySelector('video');
    const replay = root.querySelector('button');
    const lid = root.dataset.reel === 'lineup';
    if (lid && root.closest('.hero')) {
      cycleLids(root,vid,replay);
      return;
    }
    const label = replay.getAttribute('aria-label');
    if(root.id==='gallery-trio'){
      new MutationObserver(()=>{
        if(!root.hidden)return;
        vid.pause();
        if(vid.readyState)vid.currentTime=0;
        first=true;resume=false;
        root.classList.remove('paused');
        paint(false);
      }).observe(root,{attributes:true,attributeFilter:['hidden']});
    }
    let inView = false, first = true, resume = false;
    const paint = running => {
      root.classList.toggle('running',running);
      replay.setAttribute('aria-label',running?'Pause animation':label);
      replay.title = running?'Pause animation':'Play animation';
    };
    function play(restart) {
      first = false;
      if(!vid.getAttribute('src')) vid.src = vid.dataset.file;
      if(restart && vid.readyState) vid.currentTime = 0;
      vid.muted = true;
      vid.play().catch(() => { if(vid.paused) paint(false); });
    }
    vid.onplaying = () => {
      paint(true);
      if(lid)root.querySelector('picture source')?.remove();
    };
    vid.onended = () => paint(false);
    vid.onerror = () => { paint(false); replay.hidden = true; };
    // Settle with the lids lifted on the opening play.
    let stopAtPeak = lid;
    vid.ontimeupdate = () => {
      if(stopAtPeak && vid.currentTime >= 1.95) {
        vid.pause(); stopAtPeak = false; paint(false);
      }
    };
    function sync(){
      const visible = inView && !document.hidden && !document.querySelector('.qt-intro:not([hidden])');
      if(!visible && !vid.paused){vid.pause();resume=true;}
      if(visible && (resume || (first && !conserve && !reduce.matches))){
        resume=false; play(false);
      }
    }
    new IntersectionObserver(entries => {
      inView = entries[0].intersectionRatio >= .25; sync();
    },{threshold:[0,.25]}).observe(root);
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('qt:intro',sync);
    reduce.addEventListener('change',()=>{if(reduce.matches){vid.pause();paint(false);resume=false;}});
    replay.addEventListener('click',()=>{
      if(!vid.paused){vid.pause(); root.classList.remove('running');root.classList.add('paused');replay.setAttribute('aria-label','Resume animation'); replay.title='Resume animation';}
      else {
        const paused=root.classList.contains('paused');
        root.classList.remove('paused'); if(!paused) stopAtPeak = lid;
        play(!paused);
      }
    });
  });

  // Play the original open-and-close render. Idle time belongs to the
  // animation, so Pause works even when a lid is holding still.
  function cycleLids(root, vid, button) {
    let enabled = !reduce.matches && !conserve, visible = false;
    const scene = root.closest('.showcase');
    let held = false, timer = 0, remaining = 0, until = 0;
    const active = () => enabled && visible && !document.hidden && !document.querySelector('dialog[open]');
    function sync(){
      scene.classList.toggle('is-playing',active() && !reduce.matches && !conserve);
      if (!active()) {
        if (timer) {
          clearTimeout(timer);
          timer = 0;
          remaining = Math.max(0,until-performance.now());
        }
        vid.pause();
        return;
      }
      if (timer) return;
      if (remaining > 0) {
        until = performance.now()+remaining;
        timer = setTimeout(()=>{timer=remaining=0;sync();},remaining);
        return;
      }
      if (!vid.hasAttribute('src')) vid.src = vid.dataset.file;
      if (vid.ended) vid.currentTime = 0;
      vid.muted = true;
      vid.play().catch(error=>{if(error.name !== 'AbortError') pause();});
    }
    function pause(){
      enabled=false;
      sync();
      if(root.classList.contains('running'))root.classList.add('paused');
      root.classList.remove('running');
      button.title='Play animation';
      button.setAttribute('aria-label','Play lid animation');
    }
    function hold(ms){
      remaining=ms;
      vid.pause();
      sync();
    }
    vid.onplaying=()=>{
      if(!active()){sync();return;}
      root.classList.add('running');
      root.classList.remove('paused');
      button.title='Pause animation';
      button.setAttribute('aria-label','Pause animation');
    };
    vid.ontimeupdate=()=>{
      if(!held && vid.currentTime>=2 && vid.currentTime<2.9){
        held=true;
        hold(2700);
      }
    };
    vid.onended=()=>{held=false;hold(1100);};
    vid.onerror=()=>{pause();root.classList.remove('paused');root.querySelector('picture source')?.remove();button.hidden=true;};
    button.onclick=()=>{
      if(enabled)pause();
      else {enabled=true;remaining=0;sync();}
    };
    new IntersectionObserver(([entry])=>{
      visible=entry.intersectionRatio>=.25;
      sync();
    },{threshold:[0,.25]}).observe(root);
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('qt:intro',sync);
    for(const el of document.querySelectorAll('dialog')){
      new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['open']});
    }
    reduce.addEventListener('change',()=>{if(reduce.matches)pause();});
  }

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
