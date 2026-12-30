// The Explore page: real sky photos, lined up on one map you can move around.
import { $, calm, toast } from './page.js';
const R=Math.PI/180;
const c0=[84.0535*R,-2.9*R],loc=(r,d)=>{const a=r*15*R-c0[0],b=d*R,k=Math.sin(c0[1])*Math.sin(b)+Math.cos(c0[1])*Math.cos(b)*Math.cos(a);return[-Math.cos(b)*Math.sin(a)/k/R,-(Math.cos(c0[1])*Math.sin(b)-Math.sin(c0[1])*Math.cos(b)*Math.cos(a))/k/R]};
/* real photos: file, centre (hours, degrees), width in degrees */
const tiles=[['belt',84.0535/15,-2.9,9],['alnitak',85.25/15,-2.15,2],['alnilam',84.0535/15,-1.202,1.6],['mintaka',83.0017/15,-.299,1.6],['flame',85.43/15,-1.88,.9],['horse',85.245/15,-2.4585,.8],['m42',83.82/15,-5.39,1.8]].map(([f,r,d,w])=>({f,p:loc(r,d),w}));
const need=t=>{if(!t.i){t.i=new Image();t.i.onload=()=>{if(t.f==='belt')$('wait').hidden=true;else t.c=soften(t.i);drawMap()};t.i.onerror=()=>{if(t.f==='belt')$('wait').textContent='The photo did not load. Refresh to try again.'};t.i.src='photos/'+t.f+'.jpg'}};
/* fade a photo's edges so it blends into the wider one */
const soften=i=>{const n=Math.min(1500,i.naturalWidth),c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.drawImage(i,0,0,n,n);g.globalCompositeOperation='destination-in';for(const e of[[n,0],[0,n]]){const l=g.createLinearGradient(0,0,...e);l.addColorStop(0,'#0000');l.addColorStop(.14,'#000');l.addColorStop(.86,'#000');l.addColorStop(1,'#0000');g.fillStyle=l;g.fillRect(0,0,n,n)}return c};
const survey='Photo: Digitized Sky Survey, STScI/NASA. Colored by CDS.';
const stops=[
 {n:'The Belt',p:loc(5.608,-1.45),z:4.4,t:'Three giants, side by side',s:'The Belt stars look like neighbors, and all three are roughly 1,200 light-years away. Each is far hotter and brighter than the Sun, which is why we can see them from so far off.',f:[['Color','Blue-white'],['Length','About 3 degrees, or two fingers at arm\'s length']]},
 {n:'Alnitak',p:loc(5.6793,-1.943),z:1.5,t:'Alnitak is three stars in one',s:'What looks like a single point is a blue supergiant with two companions. The Flame Nebula sits right beside it in the sky.',f:[['Distance','About 1,260 light-years'],['Brightness','Magnitude 1.8'],['Name','From the Arabic for "girdle"']]},
 {n:'Alnilam',p:loc(5.6036,-1.202),z:1.1,t:'Alnilam shines alone, and brightest',s:'The middle star is a single blue supergiant. The light you see tonight left it about 1,250 years ago, in the 700s.',f:[['Distance','About 1,250 light-years'],['Brightness','Magnitude 1.7'],['Name','From the Arabic for "string of pearls"']]},
 {n:'Mintaka',p:loc(5.5334,-.299),z:1.1,t:'Mintaka dims every few days',s:'Two of its stars circle each other every 5.7 days. When one crosses in front of the other, the light we get drops by about a tenth.',f:[['Distance','About 1,200 light-years'],['Brightness','Magnitude 2.2'],['Name','From the Arabic for "belt"']]},
 {n:'Flame Nebula',p:loc(5.695,-1.86),z:.75,c:['hubble-flame','Hubble','Photo: NASA, ESA, CSA, STScI, M. Meyer, M. De Furio, M. Robberto, A. Pagan.','The dark, dusty heart of the Flame Nebula'],t:'The Flame is gas lit from within',s:'Dark dust branches across a glowing cloud and gives it the shape of a fire. A cluster of young stars hides behind the dust.',f:[['Where','Just east of Alnitak'],['See it with','A telescope and a dark sky']]},
 {n:'Horsehead Nebula',p:loc(5.683,-2.4585),z:.6,c:['hubble-horsehead','Hubble','Photo: NASA, ESA, and the Hubble Heritage Team (STScI/AURA). Taken in infrared light.','The Horsehead in infrared light, its dust glowing like folded cloth'],t:'The Horsehead is a shadow',s:'It is a cloud of cold dust standing in front of glowing hydrogen. We see its outline because it blocks the light behind it. Hubble\'s infrared close-up makes the dust itself visible.',f:[['Where','Just south of Alnitak'],['See it with','A large telescope, or a long-exposure photo']]},
 {n:'Orion Nebula',p:loc(5.588,-5.39),z:1.7,o:1,c:['hubble-orion','Hubble','Photo: NASA, ESA, M. Robberto (STScI/ESA) and the Hubble Orion Treasury Team.','The Orion Nebula, a pink and violet cloud around a bright center'],t:'New stars are forming here',s:'Below the Belt hangs a faint line of stars called the Sword. The fuzzy one in the middle is a cloud where stars are being born. Its center is so bright that the wide survey photo washes out, so Hubble\'s photo opens here.',f:[['Distance','About 1,300 light-years'],['See it with','Your eyes in a dark place, or any binoculars']]}];
const map=$('map');let cur=0,cam=null,anim=0;
const span0=()=>Math.min($('map').clientWidth,$('map').clientHeight*1.15);
function drawMap(){const cv=$('map'),W=cv.clientWidth,H=cv.clientHeight;if(!W)return;const k=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(W*k)||cv.height!==Math.round(H*k)){cv.width=W*k;cv.height=H*k}
 cam=clamp(cam||{x:stops[0].p[0],y:stops[0].p[1],z:stops[0].z});const g=cv.getContext('2d'),s=span0()/cam.z,X=x=>W/2+(x-cam.x)*s,Y=y=>H/2+(y-cam.y)*s;g.setTransform(k,0,0,k,0,0);
 g.fillStyle='#04060d';g.fillRect(0,0,W,H);g.imageSmoothingQuality='high';
 for(const t of tiles){const w=t.w*s,x=X(t.p[0])-w/2,y=Y(t.p[1])-w/2;if(x>W||y>H||x+w<0||y+w<0||(t.f!=='belt'&&cam.z>3))continue;need(t);const im=t.f==='belt'?t.i.complete&&t.i.naturalWidth&&t.i:t.c;if(im)g.drawImage(im,x,y,w,w)}
 g.font='500 16px Barlow,sans-serif';g.textAlign='center';g.fillStyle='#fff';g.shadowColor='#000';g.shadowBlur=7;
 const tag=(n,r,d,off)=>{const p=loc(r,d),x=X(p[0]),y=Y(p[1])+off;if(x>40&&x<W-40&&y>84&&y<H-104){g.fillText(n,x,y);g.fillText(n,x,y)}};
 const o=20+.13*s;tag('Alnitak',5.6793,-1.943,o);tag('Alnilam',5.6036,-1.202,o);tag('Mintaka',5.5334,-.299,o);
 if(cam.z<3){tag('Flame Nebula',5.695,-1.86,-.27*s);tag('Horsehead Nebula',5.683,-2.4585,.12*s+14)}tag('Orion Nebula',5.588,-5.39,.62*s+14);g.shadowBlur=0}
function clamp(c){const W=map.clientWidth||400,H=map.clientHeight||400,z=Math.max(.25,Math.min(c.z,8.9*span0()/Math.max(W,H))),s=span0()/z,hx=4.5-W/2/s,hy=4.5-H/2/s;return{x:Math.max(-hx,Math.min(hx,c.x)),y:Math.max(-hy,Math.min(hy,c.y)),z}}
function fly(to){cancelAnimationFrame(anim);const a={...cam},t0=performance.now();to=clamp(to);if(calm.matches||!cam){cam=to;drawMap();return}
 const f=now=>{const t=Math.min(1,Math.max(0,now-t0)/1100),e=t*t*(3-2*t);cam={x:a.x+(to.x-a.x)*e,y:a.y+(to.y-a.y)*e,z:Math.exp(Math.log(a.z)+(Math.log(to.z)-Math.log(a.z))*e)};drawMap();if(t<1)anim=requestAnimationFrame(f)};anim=requestAnimationFrame(f)}
let shut=0;
function near(on){const c=stops[cur].c,im=$('shot');clearTimeout(shut);$('close').hidden=!c;document.querySelector('.zoom').hidden=on;$('credit').textContent=on?c[2]:survey;
 if(on){im.alt=c[3];const show=()=>{if(near.on)im.classList.add('on')};im.onload=show;im.onerror=()=>{near(false);toast('That photo did not load.')};const u='photos/'+c[0]+'.jpg';if(im.getAttribute('src')!==u){im.classList.remove('on');im.src=u}else show()}else im.classList.remove('on');near.on=on;if(c)$('close').textContent=on?'Back to the wide sky':'See the '+c[1]+' close-up'}
$('close').onclick=()=>near(!near.on);
function go(i){cur=i;const s=stops[i];near(false);if(s.o)shut=setTimeout(()=>near(true),calm.matches?0:1500);$('story').innerHTML=`<h1 style="font-size:clamp(32px,3.4vw,44px)">${s.t}</h1><p>${s.s}</p><dl>${s.f.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p class="soft small">Draft text. Sources are still being added.</p><div class="step">${i?'<button class="quiet" id="prev">Back</button>':''}<button class="main" id="next">${i<stops.length-1?'Next: '+stops[i+1].n:'Start again'}</button></div>`;
 if(i)$('prev').onclick=()=>go(i-1);$('next').onclick=()=>go((i+1)%stops.length);
 const bar=$('stops');bar.innerHTML=stops.map((t,j)=>`<button ${j===i?'aria-current="true"':''} data-i="${j}">${t.n}</button>`).join('');const on=bar.children[i];bar.scrollLeft=on.offsetLeft-bar.clientWidth/2+on.clientWidth/2;
 if($('map').getBoundingClientRect().bottom<200)scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});
 fly({x:s.p[0],y:s.p[1],z:s.z})}
$('stops').onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.i)};
const zoom=f=>{fly({x:cam.x,y:cam.y,z:Math.max(.25,Math.min(9,cam.z*f))})};$('in').onclick=()=>zoom(.6);$('out').onclick=()=>zoom(1.65);
let grab=null;map.onpointerdown=e=>{cancelAnimationFrame(anim);grab={x:e.clientX,y:e.clientY,c:{...cam}}};
map.onpointermove=e=>{if(!grab||!e.buttons)return;const s=span0()/cam.z;cam=clamp({x:grab.c.x-(e.clientX-grab.x)/s,y:grab.c.y-(e.clientY-grab.y)/s,z:cam.z});drawMap()};
map.onpointerup=map.onpointercancel=()=>grab=null;

export function showExplore(){drawMap();if(!$('story').innerHTML)go(0)}
export{drawMap};
