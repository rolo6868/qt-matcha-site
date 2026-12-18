/* First visit. Draw directly at the window's aspect ratio. Texture, foam
   and bubble highlights are cached. Only the beads drift after the pour. */
(() => {
  const {PI, min, max, sin, cos, hypot, pow, exp} = Math;
  const tau = 2*PI;
  const clamp = n => min(1,max(0,n));
  const ease = n => {n=clamp(n);return n*n*(3-2*n);};
  function palette(g,colors){
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function start(canvas,{onFull,style='velvet'}){
    const c=canvas.getContext('2d');
    let id, W,H,S,D, last=-1,finished=false;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const poolImage=style==='velvet' ? document.createElement('canvas') : null;
    let elapsed=0, previous=0;
    let seed=182;
    function rnd(){seed=seed*16807%2147483647;return seed/2147483647;}
    const specks=Array.from({length:150},()=>[rnd(),rnd(),rnd(),rnd()]);
    function texture(size,make){
      const tile=document.createElement('canvas');
      tile.width=tile.height=size;
      const brush=tile.getContext('2d');
      make(brush,size);
      return tile;
    }
    const grain=texture(256,(g,s)=>{
      const pixels=g.createImageData(s,s);
      for(let i=0;i<pixels.data.length;i+=4){
        const v=rnd()<.5?0:255;
        pixels.data.set([v,v,v,rnd()*14],i);
      }
      g.putImageData(pixels,0,0);
    });
    const tint=c.createPattern(grain,'repeat');
    // A meniscus: shadow on the upper edge, a bright refracted lower rim.
    const bead=texture(80,g=>{
      let grad=g.createRadialGradient(43,47,0,40,40,39);
      ['#8eae4522','#8ca54520','#d5e79074','#f9fed1bb','#617429b8','#374b1edb','#faf9c795']
      .forEach((v,i)=>grad.addColorStop([0,.46,.64,.76,.84,.93,1][i],v));
      g.fillStyle=grad;g.beginPath();g.arc(40,40,39,0,tau);g.fill();
      g.lineWidth=5;g.lineCap='round';g.strokeStyle='#fffdeedf';
      g.beginPath();g.arc(40,40,28,3.65,4.68);g.stroke();
      g.fillStyle='#fff';g.beginPath();g.arc(56,24,3,0,tau);g.fill();
    });
    const micro=texture(1024,(g,s)=>{
      for(let i=0;i<35000;i++){
        const x=rnd()*s,y=rnd()*s;
        const density=sin(x*tau/s*3+sin(y*tau/s*3))*cos(y*tau/s*2)+sin(y*tau/s*4+cos(x*tau/s*3))*.35;
        if(rnd()>.5+density*.46)continue;
        const r=1+pow(rnd(),6)*(density>.6?8:3);
        g.globalAlpha=.12+rnd()*.46;
        if(x<r||x>s-r||y<r||y>s-r)continue;
        g.drawImage(bead,x-r,y-r,2*r,2*r);
      }
    });
    const foam=c.createPattern(micro,'repeat');
    function measure(){
      const w=canvas.clientWidth, h=canvas.clientHeight;
      if(!w || !h || (W===w && H===h))return;
      W=w; H=h;
      S=min(W,H);D=hypot(W,H);
      const ratio=min(1.65,devicePixelRatio,1800/max(W,H));
      canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
      c.setTransform(ratio,0,0,ratio,0,0);
      if(finished) {
        if(poolImage) cachePool();
        else draw(1);
      } else if(last>=0) {
        // Resizing clears the bitmap. Repaint before the next animation tick.
        draw(last);
      }
    }
    measure();
    const bubble=(x,y,r)=>c.drawImage(bead,x-r,y-r,r*2,r*2);
    function glitter(x,y,r,color){
      c.beginPath();c.moveTo(x,y-r);
      for(let j=0;j<4;j++){
        const a=(j-1)*PI/2,b=a+PI/2;
        c.bezierCurveTo(x+cos(a)*r*.23,y+sin(a)*r*.23,x+cos(b)*r*.23,y+sin(b)*r*.23,x+cos(b)*r,y+sin(b)*r);
      }
      c.fillStyle=color;c.fill();
    }
    function finishLayer(t,withFoam=true){
      c.save();c.globalCompositeOperation='source-atop';
      c.translate(0,-t*H*.58);
      c.fillStyle=tint;c.fillRect(0,0,W,H*2);
      if(withFoam){c.globalAlpha=.7;c.fillStyle=foam;c.fillRect(0,0,W,H*2);}
      c.restore();
    }
    function beads(t,seconds){
      // Carry the last bit of momentum into a slower current. Each bubble
      // wraps beyond the edge of the glass, with no shared restart frame.
      const coast=.22*(1-exp(-seconds/.22));
      for(const [a,b,d,q] of specks){
        const f=(b+2-.29*t*(1+d))%1;
        const x=a*W+8*sin(d*18+t*4.55+seconds*(.48+q*.42));
        const r=1+pow(d,4)*S*.016;
        const pad=r+.022*S, cycle=H+2*pad;
        const speed=(8+19*d+4*q)*min(1.5,S/400);
        const rise=H*.29*(1+d)*coast/1.88 + speed*(seconds-coast);
        const y=H*f-rise+pad;
        const top=y-cycle*Math.floor(y/cycle)-pad;
        bubble(x,top,r);
        if(q>.7)bubble(x+S*.014,top-S*.016,1+q*S*.004);
      }
    }
    function velvet(t){
      const level=ease((t-.105)/.9), time=t*13;
      const mid=W*(.5+.077*sin(t*5-.7)+.042*cos(t*9));
      const h=H+S*.034-(H+S*.264)*level;
      const u=S*.057, amp=S*(.04+.014*sin(time)),start=ease((t-.10)*8);
      function height(x){
        const z=(x-mid)/S;
        return h+amp*start*(sin(z*7+time)*.5+sin(z*13-time*.64)*.36+sin(z*22+time*.65)*.14)
          +start*u*(.8*exp(-z*z*180)-.94*exp(-((Math.abs(z)-.115)**2)*420));
      }
      const impact=height(mid);
      function pool(offset){
        c.beginPath();c.moveTo(-S*.05,H+S*.06);
        for(let x=-S*.05;x<W+S*.06;x+=4)c.lineTo(x,height(x)+offset);
        c.lineTo(W+S*.05,H+S*.06);c.closePath();
      }
      c.save();
      pool(0);c.clip();
      c.fillStyle=palette(c.createLinearGradient(0,h-S*.05,0,max(H,h+S*.8)),['#eff3b6','#aec755','#93b240','#779530','#527127','#314f21']);
      c.fillRect(0,0,W,H+3);
      const gleam=c.createRadialGradient(W*.22,h+S*.2,0,W*.22,h+S*.2,S*.8);
      gleam.addColorStop(0,'#feffb584');gleam.addColorStop(1,'#f5ffb000');
      c.fillStyle=gleam;c.fillRect(0,0,W,H);
      for(let j=0;j<8;j++){
        const x=(j/7+.04*sin(time*.27+j))*W;
        c.fillStyle=palette(c.createLinearGradient(x-S*.17,0,x+S*.17,0),['#efffa000',j%2?'#efffa017':'#2b45001a','#efffa000']);
        c.fillRect(x-S*.17,0,S*.34,H);
      }
      if(t<1) beads(t,0);
      c.restore();
      if(h>-S*.12){
        for(const [dy,width,color] of [[.014,.026,'#78922955'],[.009,.016,'#e5ec9a'],[.002,.006,'#ffffd0']]){
          pool(S*dy);c.lineWidth=width*S;c.strokeStyle=color;c.stroke();
        }
        // Separate foam clusters and ballistic drops near the impact point.
        specks.forEach(([a,b,d,q],i)=>{
          const x=a*W, y=height(x)+S*(.003+b*b*.046);
          const r=S*(.0018+.009*pow(d,4));
          bubble(x,y,r);
          if(i<42 && start>0){
            const age=(b+3*t)%1;
            const dx=(i%2?1:-1)*(.04+age*(.12+.19*d));
            const X=mid+S*dx,Y=impact-S*start*age*(1-age)*(.2+.57*q);
            if(Y<height(X))bubble(X,Y,r*1.3);
          }
        });
      }
      if(impact>0){
        const fall=min(impact+u*.25,H*(t/.143)**2);
        const pts=[];
        for(let j=0;j<=54;j++){
          const v=j/54, y=v*fall;
          const x=mid+S*((1-v)*(.115*sin(time*.38-.6)-.05)+.009*sin(v*9-time)*sin(PI*v));
          const width=u*(1.22-.58*v+.035*sin(19*v-time*2)+.85*pow(v,12)*start);
          pts.push({x,y,width});
        }
        for(const [at,scale,colors] of [[0,1,['#455b20','#90ae40','#d7e788','#aac447','#77992e','#526925','#a9c25c']],[-.56,.085,['#ffffff22','#ffffd9a0','#ffffff00']],[.62,.06,['#ffffff00','#ffffcc66','#ffffff00']]]){
          const X=pts[0].x+at*pts[0].width,X2=mid+at*pts[54].width;
          const g=c.createLinearGradient(X-u*scale,0,X+u*scale,2*u*scale*(X-X2)/max(1,fall));
          c.fillStyle=palette(g,colors);
          c.beginPath();
          for(const k of pts)c.lineTo(k.x+k.width*(at-scale),k.y-2);
          c.quadraticCurveTo(mid,fall+u*.68,mid+pts[54].width*(at+scale),fall-2);
          for(let j=54;j>=0;j--){const k=pts[j];c.lineTo(k.x+k.width*(at+scale),k.y-2);}
          c.closePath();c.fill();
        }
        if(start>0){
          c.save(); c.translate(mid,impact); c.scale(1,.28);
          for(let k=0;k<3;k++){
            const f=(t*6+k/3)%1;
            c.strokeStyle='rgba(255,255,214,'+(.8*(1-f))+')';c.lineWidth=S*.009;
            c.beginPath();c.arc(0,0,u*(1+f*3),-.38,3.53);c.stroke();
          }
          c.restore();
          specks.slice(0,48).forEach(([a,b,d])=>bubble(mid+u*(a-.5)*3.3,impact+u*(b-.54),u*(.04+.19*d)));
        }
      }
      finishLayer(t);
    }
    // Top-down marbled latte. Each ribbon has its own angular velocity and thickness.
    function marble(t){
      const p=ease(t),r=D*(.004+p*.66),x=W*.5,y=H*.49;
      c.save();c.translate(x,y);c.rotate(t*2.4);
      c.beginPath();
      for(let j=0;j<=224;j++){
        const a=j*tau/224,rad=r*(1+.034*sin(a*5-t*6)+.052*sin(a*3+2)+.017*cos(a*9+3*t));
        c.lineTo(rad*cos(a),rad*sin(a));
      }
      c.clip();c.fillStyle=palette(c.createRadialGradient(0,0,0,0,0,r),['#4d711e','#8cad37','#afc960','#638723','#48611e']);
      c.fillRect(-D,-D,D*2,D*2);
      for(let j=0;j<13;j++){
        const a=j*2.4,sz=r*(j===0?.23:j%3===0?.085:.018+.01*sin(a));
        const end=r*(.75+.42*sin(j*32+1.5)), seed=(j%3===0?0.5:j);
        function spiral(u,side){
          const rho=.024*r+u*end;
          const b=a+(.72-u)*(3.9+1.1*t)+sin(u*6+t*5+seed)*.28;
          const dist=rho+side*sz*(.1+sin(PI*u)**1.4)*(.8+.2*cos(t*6+u*11));
          c.lineTo(cos(b)*dist,sin(b)*dist);
        }
        c.beginPath();
        for(let k=0;k<=100;k++)spiral(k*.01,1);
        for(let k=100;k>=0;k--)spiral(k*.01,-1);
        c.closePath();
        c.fillStyle=palette(c.createRadialGradient(0,0,0,0,0,end),j%4===0?['#729634','#e1ed9d','#fff5dc','#ffc5cb','#f77396']:j%3===0?['#c8dc67','#fff5cf','#fffce9','#ffb4b1','#ff96ab']:['#54762677','#527d20aa','#c7d87e99','#ffffcc66','#fffdda00']);
        c.fill();c.strokeStyle='#fffdd053';c.lineWidth=S*.0022;c.stroke();
      }
      specks.forEach(([a,b,d,q])=>{bubble((a-.5)*r*2,(b-.5)*r*2,1+q**4*S*.012);});
      c.restore();finishLayer(t);
    }
    // The packaging wave, poured in three fruit colors, then deep green.
    function ribbon(t){
      const offsets=[0,.067,.124,.195,.266];
      const colors=['#fff7de','#ffd749','#ff996e','#f45a99','#afcd43'];
      offsets.forEach((off,j)=>{
        const f=clamp((t-off)/.74), h=(H+S*.55)*ease(f)-S*.26;
        if(h< -S*.25)return;
        const y=x=>h+S*(.082*cos(x/W*7.3-j*.66-6*t)+.045*sin(x/W*12-5*t+j*.65)+.075*exp(-((x/W-.36)**2)*90));
        c.beginPath();c.moveTo(-2,-2);
        for(let x=-2;x<=W+5;x+=3)c.lineTo(x,y(x));
        c.lineTo(W+4,-2);c.closePath();
        c.fillStyle=j===4?palette(c.createLinearGradient(0,0,W*.6,H),['#c7e852','#b2d343','#8db530']):colors[j];c.fill();
        if(j===4){
          specks.slice(0,33).forEach(([a,b,d,q],i)=>{
            if(h-H*b<0)return;
            const x=a*W,Y=h-H*b;
            if(i%3===0)glitter(x,Y,S*(.01+d*.022),'#f8f6bc');
            else {c.strokeStyle='#fbffe399';c.lineWidth=2;c.beginPath();c.arc(x,Y,S*(.004+.008*q),0,tau);c.stroke();}
          });
        }
      });finishLayer(t,false);
    }
    const draw=t=>{
      c.clearRect(0,0,W,H);
      if(style==='marble')marble(t);else if(style==='ribbon')ribbon(t);else velvet(t);
    };
    // Keep the textured matcha surface at its final resolution. Avoid
    // recalculating gradients, foam and the pour geometry during the offer.
    function cachePool(){
      draw(1);
      poolImage.width=canvas.width;
      poolImage.height=canvas.height;
      poolImage.getContext('2d').drawImage(canvas,0,0);
      beads(1,elapsed);
    }
    function drift(time){
      if(time-previous>=1000/24-1){
        elapsed+=min(100,time-previous)/1000;
        previous=time;
        c.drawImage(poolImage,0,0,W,H);
        beads(1,elapsed);
      }
      id=requestAnimationFrame(drift);
    }
    function syncDrift(){
      if(!finished || !poolImage)return;
      cancelAnimationFrame(id);
      if(document.hidden || motion.matches || navigator.connection?.saveData)return;
      previous=performance.now();
      id=requestAnimationFrame(drift);
    }
    const duration=style==='marble'?1740:style==='ribbon'?1440:1880;
    const began=performance.now();
    function frame(time){
      const t=clamp((time-began)/duration);
      if(t<1){
        if(t-last>.012){draw(t);last=t;}
        id=requestAnimationFrame(frame);
        return;
      }
      finished=true;
      if(poolImage)cachePool();
      else draw(1);
      syncDrift();
      onFull();
    }
    document.addEventListener('visibilitychange',syncDrift);
    motion.addEventListener('change',syncDrift);
    const observer=window.ResizeObserver && new ResizeObserver(measure);
    if(observer) observer.observe(canvas);
    else window.addEventListener('resize',measure);
    id=requestAnimationFrame(frame);
    return ()=>{
      cancelAnimationFrame(id);
      observer?.disconnect();
      window.removeEventListener('resize',measure);
      document.removeEventListener('visibilitychange',syncDrift);
      motion.removeEventListener('change',syncDrift);
      if(poolImage)poolImage.width=poolImage.height=0;
    };
  }
  window.qtPour={start};
})();
