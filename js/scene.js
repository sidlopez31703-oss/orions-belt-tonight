// Draws the night scene on Tonight. Star positions come from sky.js;
// Orion itself is cut from real sky survey photos.
import { place, ALNILAM } from './sky.js';
const R=Math.PI/180;
/* soft noise, used for clouds and nebulas */
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)},sm=t=>t*t*(3-2*t),cl01=t=>Math.max(0,Math.min(1,t));
const noise=(x,y)=>{const a=Math.floor(x),b=Math.floor(y),u=sm(x-a),v=sm(y-b);return(hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v};
const fbm=(x,y)=>{let t=0,a=.5;for(let i=0;i<5;i++){t+=a*noise(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return t/.97};
const tex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)d.data.set(f(x/w*2-1,y/h*2-1).map((v,i)=>i<3?v:v*255),(y*w+x)*4);g.putImageData(d,0,0);return c};
const cloudTex=tex(512,256,(u,v)=>{const n=fbm(u*3.2+5,v*6+2),m=fbm(u*8+31,v*11);const e=cl01((1-Math.abs(u))*5)*cl01((1-Math.abs(v))*2.5);return[126+m*60,142+m*58,184+m*46,cl01((n*.8+m*.2-.4)*4.2)*e]});
// name: right ascension (hours), declination (degrees), size
const O={be:[5.9195,7.407,3.6,'#ffc9a0'],be2:[5.4189,6.35,2.6],me:[5.5856,9.934,1.7],al:[5.6793,-1.943,3.1],an:[5.6036,-1.202,3.3],mi:[5.5334,-.299,2.8],sa:[5.7959,-9.67,2.6],ri:[5.2423,-8.202,3.8]};
const OL=['me be','me be2','be be2','be al','be2 mi','al an','an mi','al sa','mi ri','sa ri'].map(s=>s.split(' '));
// bright stars around the sky, for company
const cat=[[6.752,-16.72,3,'Sirius'],[7.655,5.22,2.2,'Procyon'],[4.599,16.51,2.1,'Aldebaran'],[5.278,46,2.4,'Capella'],[7.577,31.89,1.8],[7.755,28.03,2],[10.139,11.97,1.8],[6.399,-52.7,2.6],[1.629,-57.24,2.2],[22.961,-29.62,1.9],[2.12,23.46,1.6],[3.038,4.09,1.3],[3.405,49.86,1.6],[3.136,40.96,1.5],[5.438,28.61,1.7],[6.977,-28.97,1.7],[7.14,-26.39,1.6],[9.46,-8.66,1.6],[13.42,-11.16,2],[14.261,19.18,2.5,'Arcturus'],[18.616,38.78,2.6,'Vega'],[19.846,8.87,2.2,'Altair'],[20.69,45.28,1.8],[11.818,14.57,1.5],[3.79,24.1,1.5],[1.162,35.62,1.5],[.14,29.09,1.5],[.726,-17.99,1.5],[6.629,16.4,1.6],[6.378,-17.96,1.6],[5.661,-34.07,1.3],[5.545,-17.82,1.3],[3.967,-13.51,1.2],[16.49,-26.43,2,'Antares'],[12.443,-63.1,2.1],[14.66,-60.83,2.5],[17.582,12.56,1.5],[18.921,-26.3,1.6],[23.079,15.21,1.4],[21.736,9.88,1.4],[4.476,15.87,1.1],[8.158,-47.34,1.6],[9.22,-69.72,1.6],[3.063,53.5,1.3],[0.438,-42.3,1.5],[22.137,-46.96,1.6]];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),rgb=a=>`rgb(${a.map(Math.round)})`;
const tones={day:[[32,74,134],[66,112,170],[168,190,214]],dusk:[[20,34,82],[74,76,130],[226,148,108]],night:[[6,11,30],[15,27,66],[45,64,116]]};
const orion=new Image(),stars=new Image();
/** Paint one moment. `s` holds the place, the night's path, the moment and the cloud. */
export function drawScene(cv, s, words) {const W=cv.clientWidth,Hh=cv.clientHeight;if(!W)return;const k=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(W*k)||cv.height!==Math.round(Hh*k)){cv.width=W*k;cv.height=Hh*k}
 const g=cv.getContext('2d');g.setTransform(k,0,0,k,0,0);const now=s.path[s.i],sunAlt=now.sun,sid=now.sid,hz=Hh-(W<760?74:120),small=W<760;
 const tone=[0,1,2].map(i=>sunAlt>-3?mix(tones.dusk[i],tones.day[i],Math.min(1,(sunAlt+3)/9)):mix(tones.night[i],tones.dusk[i],Math.max(0,(sunAlt+15)/12)));
 let gr=g.createLinearGradient(0,0,0,hz);gr.addColorStop(0,rgb(tone[0]));gr.addColorStop(.6,rgb(tone[1]));gr.addColorStop(1,rgb(tone[2]));g.fillStyle=gr;g.fillRect(0,0,W,Hh);
 const vis=Math.max(0,Math.min(1,(-sunAlt-3)/9)),north=s.spot.lat<-1.2;
 const day=s.path;
 const peak=Math.max(50,...day.map(p=>p.alt)),topY=words[1].getBoundingClientRect().bottom-cv.getBoundingClientRect().top+(small?62:-20),sc=(hz-(topY+(small?0:12)))/peak;
 const wr=words[1].getBoundingClientRect(),ar=words[0].getBoundingClientRect(),txt={b:wr.bottom-cv.getBoundingClientRect().top,r:Math.max(wr.right,ar.right)};const X=az=>{const a=north?(az+180)%360:az;return W*(a-68)/224},Y=a=>hz-a*sc,b=now,bx=X(b.az),by=Y(b.alt),pd=Math.max(W/224,small?6.6:8.2);
 g.textAlign='center';
 for(const[r,d,z,n]of cat){const p=place({ra:r+s.drift,dec:d},s.spot.lat,s.spot.lon,sid),x=X(p.az),y=Y(p.alt);if(p.alt<0||y<8||(y<txt.b+6&&x<txt.r+14)||Math.hypot(x-bx,y-by)<pd*13)continue;g.globalAlpha=vis*Math.min(1,.35+p.alt/30);g.fillStyle='#dfe8ff';g.beginPath();g.arc(x,y,z*.72,0,7);g.fill();if(n&&!small&&vis>.7&&y>topY&&x<W-50){g.globalAlpha=vis*.75;g.font='14px Barlow,sans-serif';g.fillText(n,x,y+20)}}
 g.globalAlpha=1;
 const line=(pts,col,w,dash)=>{g.strokeStyle=col;g.lineWidth=w;g.setLineDash(dash||[]);g.beginPath();let on=0;for(const p of pts){if(p.alt<-3){on=0;continue}const x=X(p.az),y=Y(p.alt);on?g.lineTo(x,y):g.moveTo(x,y);on=1}g.stroke();g.setLineDash([])};
 line(day,'rgba(200,215,255,.42)',1.5,[2,7]);
 for(const run of s.gold)line(day.slice(run[0],run[1]+1),'#f5b554',2.5);
 /* Orion: a real sky survey photo, true tilt, shown larger than life */
 const P={};for(const n in O){const[r,d]=O[n],e=(r-ALNILAM[0])*15*Math.cos(d*R),v=d-ALNILAM[1],q=b.tilt;P[n]=[bx+pd*(v*Math.sin(q)-e*Math.cos(q)),by+pd*(-v*Math.cos(q)-e*Math.sin(q))]}
 g.globalAlpha=vis;g.strokeStyle='rgba(170,195,255,.38)';g.lineWidth=1;for(const[a,c]of OL){g.beginPath();g.moveTo(...P[a]);g.lineTo(...P[c]);g.stroke()}
 if(orion.complete&&orion.naturalWidth){g.save();g.globalCompositeOperation='lighter';g.translate(bx,by);g.rotate(b.tilt);const w=pd*27;g.drawImage(orion,-w/2,-w/2,w,w);g.restore()}
 if(stars.complete&&stars.naturalWidth){g.save();g.globalCompositeOperation='lighter';g.globalAlpha=vis;['be','be2','me','al','an','mi','sa','ri'].forEach((n,i)=>{const w=O[n][2]*(small?1:1.25)*(i==7?4.6:i>2&&i<6?4.4:6),[x,y]=P[n];g.drawImage(stars,i*160,0,160,160,x-w/2,y-w/2,w,w)});g.restore()}
 g.globalAlpha=1;
 const cc=(s.cloud??0)/100;
 if(cc>.04){g.globalAlpha=Math.min(.92,cc*1.1);const cw=Math.max(W*1.5,900),cy=txt.b-6,ch=hz-cy+30,dx=-(s.i/s.path.length)*(cw-W);g.drawImage(cloudTex,dx,cy,cw,ch);if(cc>.6)g.drawImage(cloudTex,dx*.6-cw*.2,cy+ch*.12,cw*1.2,ch*.85);g.globalAlpha=1}
 /* land */
 const land=(f,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,Hh);for(let x=0;x<=W+6;x+=6)g.lineTo(x,f(x));g.lineTo(W,Hh);g.fill()};
 const u=small?.62:1,far=x=>hz-6*u-22*u*Math.sin(x/(210*u)+1)-9*u*Math.sin(x/(71*u)),mid=x=>hz+20*u-13*u*Math.sin(x/(260*u)+3)-5*u*Math.sin(x/(60*u)),near=x=>hz+54*u-20*u*Math.sin(x/(W*.36)+.4);
 land(far,rgb(mix(tone[2],[14,24,58],.68)));land(mid,rgb(mix(tone[2],[9,16,40],.86)));
 const pine=(x,y,h)=>{g.beginPath();for(let i=0;i<4;i++){const t=y-h+i*h*.21,w=h*(.1+i*.065);g.moveTo(x,t);g.lineTo(x-w,t+h*.31);g.lineTo(x+w,t+h*.31)}g.rect(x-1.5,y-h*.1,3,h*.14);g.fill()};
 g.fillStyle='#070c20';for(let i=0;i<13;i++){const x=W*(.02+.017*i)*(small?1.3:1)+((i*17)%9);pine(x,near(x)+3,(26+(i*29)%30)*u)}for(let i=0;i<7;i++){const x=W*(.88+.02*i);pine(x,near(x)+3,(30+(i*23)%26)*u)}
 land(near,'#070c20');
 const hx=W*.72,hy=near(hx)+4;g.fillStyle='#050919';g.fillRect(hx-19*u,hy-20*u,38*u,24*u);g.beginPath();g.moveTo(hx-25*u,hy-19*u);g.lineTo(hx,hy-36*u);g.lineTo(hx+25*u,hy-19*u);g.fill();g.fillStyle='#f5b554';g.fillRect(hx-11*u,hy-13*u,8*u,9*u);g.fillRect(hx+4*u,hy-13*u,8*u,9*u);
 if(b.alt>0){g.strokeStyle='rgba(230,238,255,.5)';g.lineWidth=1;g.setLineDash([3,5]);g.beginPath();g.moveTo(bx,Math.min(hz,by+pd*2.4));g.lineTo(bx,Hh-36);g.stroke();g.setLineDash([])}
 g.font='500 16px Barlow,sans-serif';for(const[n,a]of[['North',0],['East',90],['South',180],['West',270]]){const x=X(a);if(x<12||x>W-12)continue;g.fillStyle='#d3def8';g.fillText(n,Math.max(24,Math.min(W-24,x)),Hh-14)}
}

/** Load Orion's photos, then call back to repaint. */
export function loadPhotos(done){for(const[i,f]of[[orion,'orion'],[stars,'stars']]){i.onload=done;i.src=`photos/${f}.jpg`}}
