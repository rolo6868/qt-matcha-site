(() => {
  const main=document.getElementById('packet');
  const art=main.querySelector('.qt-stage');
  const picks=main.querySelector('.qt-picks');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const flavors=['strawberry','peach','yuzu'];
  const titles=['Strawberry','White Peach','Lemon Yuzu'];
  let current=0;
  function mark(i){
    main.dataset.chosen=flavors[i];
    [...picks.children].forEach((b,n)=>b.setAttribute('aria-pressed',n===i));

  }
  mark(current);
  const animate=(el,frames,duration,delay=0)=>{
    if(!el||reduced.matches||navigator.connection?.saveData||!el.animate)return;
    el.animate(frames,{duration,delay,easing:'cubic-bezier(.2,.78,.26,1)',fill:'backwards'});
  };
  function appear(){
    animate(art.querySelector('.qt-single'),[{opacity:.25,translate:'0 6%',rotate:'-6deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],760);
    [...main.querySelectorAll('.draw')].filter(el=>el.getClientRects().length).forEach((el,i)=>animate(el,[{strokeDasharray:'1 1',strokeDashoffset:1},{strokeDasharray:'1 1',strokeDashoffset:0}],770,110+i*60));
    main.querySelectorAll('.benefit,.spark path').forEach((el,i)=>animate(el,[{opacity:0,scale:'.9'},{opacity:1,scale:'1'}],510,150+(i%5)*72));
  }
  let seen=false;
  new IntersectionObserver(([e])=>{
    main.dataset.active=String(e.isIntersecting);
    if(e.isIntersecting&&!seen){seen=true;appear();}
  },{threshold:0}).observe(main);
  let serial=0;
  async function select(i){
    if(i<0||i>2||!Number.isInteger(i))return;
    const seq=++serial;
    if(i===current)return;
    const holder=art.querySelector('.qt-single');
    if(holder){
      const el=holder.firstElementChild.cloneNode();
      el.loading='eager';el.src='motion/stick-'+flavors[i]+'.webp';
      el.alt=titles[i]+' qt matcha packet';
      try{await el.decode()}catch{return}
      if(seq!==serial)return;
      holder.replaceChildren(el);
      animate(holder,[{opacity:.3,translate:'0 6%',rotate:'-10deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],530);
    }
    current=i;mark(i);
  }
  [...picks.children].forEach((b,i)=>b.addEventListener('click',()=>select(i)));
})();
