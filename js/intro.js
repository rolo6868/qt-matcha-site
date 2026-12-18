(() => {
  const page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '');
  if (document.body.dataset.page==='404'||['waitlist','packaging','privacy','terms','accessibility','404','contact'].includes(page)) return;
  const params = new URLSearchParams(location.search);
  const forced = params.get('intro') === '1', key='qt_intro_seen';
  if(params.get('intro') === '0'||(!forced && window.self!==window.top))return;
  try { if(!forced && localStorage.getItem(key)) return; } catch {}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const el=document.createElement('dialog');
  el.className='qt-intro';
  el.setAttribute('aria-labelledby','intro-title');
  el.hidden=true;
  el.innerHTML=`
    <button type="button" class="skip-pour" data-dismiss>Skip intro ×</button>
    <div class="intro-stage">
      <div class="intro-card" inert>
        <button type="button" aria-label="Close offer" class="offer-x" data-dismiss>×</button>
        <div class="offer-pic"><img alt="Iced matcha with a Strawberry qt packet" src="images/lifestyle/qt-lifestyle-30-960.webp" loading="lazy"><div class="saving" aria-hidden="true">15%<br>off</div></div>
        <div class="offer-copy">
          <p class="eyebrow">FIRST BATCH · EARLY ACCESS</p>
          <h2 id="intro-title">First sip, <br>15% off.</h2>
          <p>Get 15% off your first order and an email when our first batch drops.</p>
          <form class="news-form intro-form" data-tags="waitlist,first-batch,intro" data-success="You're in, qt. Watch your inbox for the first pour.">
            <label for="intro-email" class="sr-only">Email address</label>
            <input id="intro-email" name="email" type="email" placeholder="Your email address" autocomplete="email" required>
            <button class="btn" type="submit">Join the list →</button>
          </form>
          <p class="intro-fine">By signing up, you agree to receive qt matcha emails. Unsubscribe anytime.</p>
          <button type="button" class="browse" data-dismiss>Just browsing</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(el);
  const card=el.querySelector('.intro-card');
  const canvas=document.createElement('canvas');
  canvas.className='pour-canvas';
  canvas.setAttribute('aria-hidden','true');
  function placeCanvas(){
    canvas.style.top=Math.max(0,window.scrollY)+'px';
    canvas.style.setProperty('--pour-screen',window.screen.height+'px');
  }
  let stop,closing=false,opened=false,timer,oldOverflow='';
  function notify(){document.dispatchEvent(new Event('qt:intro'));}
  function finish(){
    if(closing)return;
    document.body.classList.add('qt-pour-filled');
    card.inert=false;el.classList.add('is-full');
    el.querySelector('.skip-pour').hidden=true;
    el.querySelector('.offer-x').focus({preventScroll:true});
  }
  function open(){
    if(opened||document.hidden)return;
    if(!forced && (scrollY>50||document.querySelector('dialog[open]')||location.hash))return;
    opened=true;
    el.hidden=false;
    oldOverflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    // Keep the canvas out of the fixed dialog, including on desktop.
    document.body.appendChild(canvas);
    el.showModal();
    placeCanvas();
    window.addEventListener('scroll',placeCanvas,{passive:true});
    window.addEventListener('resize',placeCanvas);
    notify();
    if(reduce.matches||!window.qtPour){finish();return;}
    try{stop=window.qtPour.start(canvas,{onFull:finish,style:(page==='index'?'velvet':'marble')});}
    catch {finish();}
  }
  function close(){
    if(closing||!opened)return;
    closing=true;stop?.();
    try {if(!forced)localStorage.setItem(key,String(Date.now()));} catch{}
    window.removeEventListener('scroll',placeCanvas);
    window.removeEventListener('resize',placeCanvas);
    document.body.classList.remove('qt-pour-filled');
    canvas.classList.add('leave');
    el.classList.add('leave');
    document.dispatchEvent(new Event('qt:intro-dismiss'));
    setTimeout(()=>{
      canvas.remove();el.close();el.remove();
      document.documentElement.style.overflow=oldOverflow;
      notify();
    },reduce.matches?0:360);
  }
  el.addEventListener('click',e=>{if(e.target.closest('[data-dismiss]')||e.target===el||e.target.matches('.intro-stage'))close();});
  el.addEventListener('cancel',e=>{e.preventDefault();close();});
  el.querySelector('.intro-form').addEventListener('qt:subscribed',()=>{
    try { if(!forced) localStorage.setItem(key,'subscribed'); } catch {}
    setTimeout(close,2200);
  });
  // Do not interrupt someone who already started shopping.
  let engaged=false;
  if(!forced)for(const type of ['pointerdown','keydown','wheel','touchstart','qt:subscribed']){
    document.addEventListener(type,()=>{engaged=true;clearTimeout(timer);},{once:true,passive:true});
  }
  function schedule(){
    clearTimeout(timer);
    if(!engaged&&!opened&&!document.hidden)timer=setTimeout(open,forced?450:4000);
  }
  document.addEventListener('visibilitychange',schedule);schedule();
})();
