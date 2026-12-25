let C,bus,mus,mode='',nxt=0,st=0,hook,V,cur,last={},said=0;const hz=m=>440*2**((m-69)/12),R=Math.random;
export const unlock=()=>{if(!C)try{C=new(window.AudioContext||window.webkitAudioContext)();const l=C.createDynamicsCompressor();l.threshold.value=-10;l.ratio.value=12;l.connect(C.destination);[bus,mus]=[.7,.5].map(v=>{const g=C.createGain();g.gain.value=v;g.connect(l);return g;});setInterval(tick,60);}catch(e){}if(C)C.resume();};
const env=(s,t,d,v,out,f)=>{const g=C.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0006,t+d);if(f){s.connect(f);f.connect(g);}else s.connect(g);g.connect(out);s.start(t);s.stop(t+d+.02);},slide=(p,a,b,t,d)=>{p.setValueAtTime(a,t);if(b)p.exponentialRampToValueAtTime(b,t+d);},filt=(type,q)=>{const b=C.createBiquadFilter();b.type=type;b.Q.value=q;return b;};
const tone=(f,t,d,v,type='sine',to=0,out=bus,cut=0)=>{const o=C.createOscillator(),b=cut&&filt('lowpass',5);o.type=type;slide(o.frequency,f,to,t,d);if(b)slide(b.frequency,cut,cut/4,t,d);env(o,t,d,v,out,b);};
let NB;const hiss=(t,d,v,f,q=1,out=bus,to)=>{if(!NB){NB=C.createBuffer(1,C.sampleRate,C.sampleRate);const a=NB.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=R()*2-1;}const s=C.createBufferSource(),b=filt('bandpass',q);s.buffer=NB;s.loop=true;slide(b.frequency,f,to,t,d);env(s,t,d,v,out,b);};
const bell=(m,t,v,out=bus,d=.7)=>{const f=hz(m);tone(f,t,d,v,'sine',0,out);tone(f*3.98,t,d*.35,v*.3,'sine',0,out);tone(f*1.006,t,d,v*.4,'triangle',0,out);};
const CH={mall:[[60,64,67,71],[57,60,64,67],[65,69,72,76],[67,71,74,77]],roam:[[57,60,64,71],[53,57,60,67],[50,53,57,64],[52,56,59,62]],talk:[[57,60,64,67],[57,60,64,67],[53,57,60,64],[52,56,59,64]]},BPM={mall:116,roam:84,talk:96,alarm:132},write=()=>hook=[0,1].map(()=>Array.from({length:16},(_,i)=>R()<(i%4?i%2?.22:.45:.7)?R()*6|0:-1));
export const music=m=>{if(m!==mode){mode=m;st=nxt=0;write();}};
function tick(){
if(!mode)return;const n=C.currentTime,e=15/BPM[mode],pop=mode==='mall';if(nxt<n)nxt=n+.05;
for(;nxt<n+.25;nxt+=e,st++){
const t=nxt,i=st%16,bar=st>>4,c=(CH[mode]||CH.talk)[bar%4],h=hook[bar%2][i],lead=[...c,c[0]+12,c[1]+12][h]+12;if(st%128===127)write();
if(mode==='alarm'){if(i%4===0){tone(i%8?440:587,t,.2,.16,'square',0,mus,1800);tone(90,t,.13,.5,'sine',45,mus);}if(i%2===0)tone(hz(33+bar%2),t,.12,.3,'sawtooth',0,mus,700);continue;}
if(i===0)c.forEach(m=>[-1,1].forEach(x=>tone(hz(m+x*(pop?.06:.18)),t,e*17,.04,'sawtooth',0,mus,pop?1500:800)));if(pop?i%2===0:i===0||i===10)tone(hz(c[0]-(pop&&i%4===2?12:24)),t,pop?.17:.8,.32,'sawtooth',0,mus,pop?900:350);
if(pop){if(i%8===0||i===10)tone(130,t,.15,.6,'sine',42,mus);if(i%8===4){hiss(t,.2,.42,1700,.6,mus);tone(200,t,.1,.25,'triangle',120,mus);}hiss(t,.03,i%4===2?.14:.05,9000,1,mus);if(h>=0)bell(lead,t,.13,mus,.5);}
else{if(i%8===0){tone(62,t,.16,.4,'sine',38,mus);tone(56,t+.22,.14,.25,'sine',36,mus);}if(mode==='talk'&&i%4===0)hiss(t,.04,.2,i%8?2600:3400,9,mus);if(h>=0&&i%2===0)bell(lead-.2*R(),t,.07,mus,1.6);}
}
}
export const sfx=k=>{
if(!C)return;const t=C.currentTime+.01,seq=(d,v,...a)=>a.forEach((m,i)=>bell(m,t+i*d,v)),F={
tap:()=>tone(620,t,.06,.15,'triangle',380),tick:()=>hiss(t,.03,.3,3000,4),bad:()=>tone(170,t,.22,.22,'square',110,bus,900),coin:()=>seq(.07,.28,83,88),blip:()=>tone(500+R()*500,t,.06,.14,'square'),skate:()=>hiss(t,.16,.4,900,1,bus,2600),note:()=>bell(72+(R()*4|0)*4,t,.2),done:()=>seq(.06,.28,72,76,79,84),
join:()=>seq(.07,.35,67,71,74),pa:()=>seq(.24,.3,79,75,72),work:()=>bell(84,t,.1),found:()=>{[45,46,51,57].forEach(m=>tone(hz(m),t,2.2,.26,'sawtooth',0,bus,2400));hiss(t,1,.6,300);},dark:()=>{tone(420,t,1.6,.35,'sawtooth',30,bus,1800);hiss(t,.2,.7,1200);},lit:()=>{hiss(t,.08,.6,3000);hiss(t+.14,.08,.6,3000);tone(110,t+.2,.8,.22,'sawtooth',220,bus,1400);},lock:()=>{hiss(t,.07,.8,1800,2);hiss(t+.13,.1,.8,700,2);},mess:()=>{hiss(t,1.4,1,260,.6);tone(120,t,1,.6,'sine',32);},
toy0:()=>{tone(1900,t,.3,.16,'sine',2500);tone(2500,t+.3,.4,.16,'sine',1700);},toy1:()=>seq(.1,.25,60,67,63,70),boo0:()=>{for(let i=0;i<6;i++)tone(520-i*45,t+i*.15,.13,.22,'triangle',400-i*40);},boo1:()=>[0,.5,1].forEach(d=>hiss(t+d,.3,.6,420,3)),boo2:()=>seq(.3,.2,84,83,80,76),vote:()=>tone(240,t,.1,.4,'triangle',160),drum:()=>{for(let i=0;i<26;i++)hiss(t+i*.07,.06,.15+i*.015,420);},win:()=>seq(.09,.35,60,64,67,72,76,79,84),lose:()=>seq(.26,.35,64,60,57,52,45),stamp:()=>{tone(90,t,.2,.8,'sine',40);hiss(t,.1,.7,900);},
};if(F[k])F[k]();
};
export const loadVoice=async()=>{try{const[i,b]=await Promise.all(['json','bin'].map(x=>fetch('/mall-after-dark/voice.'+x).then(r=>x==='bin'?r.arrayBuffer():r.json())));V={i,b};}catch(e){console.warn('No voice',e);}},talk={last:''};
export const say=(lines,k,show,weak)=>{
const L=lines[k];if(!L||(weak&&cur))return;const old=last[k]||[],o=L.map((_,i)=>i).filter(i=>!old.includes(i)),i=o[R()*o.length|0],id=++said,n=talk.last=k+'_'+i,end=()=>id===said&&show('');last[k]=[...old,i].slice(-(L.length>>1)||L.length);show(L[i].replace(/'/g,'’'));if(!C||!V||!V.i[n])return setTimeout(end,4500);
const[a,l]=V.i[n];C.decodeAudioData(V.b.slice(a,a+l),b=>{if(id!==said)return;if(cur)cur.stop();const s=C.createBufferSource(),g=C.createGain(),h=filt('highpass',.7);h.frequency.value=260;s.buffer=b;g.gain.value=1.25;s.connect(h);h.connect(g);g.connect(C.destination);s.start();cur=s;mus.gain.setTargetAtTime(.16,C.currentTime,.05);s.onended=()=>{if(cur===s){cur=null;mus.gain.setTargetAtTime(.5,C.currentTime,.2);end();}};},end);
};
