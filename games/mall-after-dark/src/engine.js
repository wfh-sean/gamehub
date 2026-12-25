// Player state p.st: 0 playing, 'froz' frozen, 'out' voted out or gone home, 'late' joined after the start.
import{ROOMS,ROLES,TWISTS,BAD,DREAM,rnd,one,mix,max,min,ceil,floor,round}from'./data.js';
// By players: [jobs per human for full power, seconds until dawn, freeze recharge, share of shops lit]
export const BAL={4:[19,470,45],5:[17.7,440,38,.8],6:[16.5,378,38,.4],7:[17.3,470,73],8:[17,470,73],9:[17.6,470,67],10:[19,470,58],11:[18,440,42,.9],12:[18.5,440,30,.6]};
const PACE=22,GAP=16; // PACE: seconds a normal player needs per job.
// Small groups get mall staff: known humans who work slowly, can be frozen and don't vote.
const STAFF=[['Gary',12,'janitor'],['Deb',13,'pretzel lady']],TWICE={arc:'arc',pret:'food'},name=r=>ROOMS[r.k][0];
export const path=(R,a,b)=>{const d={[a]:a},q=[a];for(const i of q)R[i].nb.forEach(j=>{if(!(j in d)){d[j]=i;q.push(j);}});const p=[];if(b in d)while(b!==a){p.unshift(b);b=d[b];}return p;};
export function makeMall(n,tw){
const c=n<6?7:n===7||n===8?8:n>10?10:9,must=['food','fount','sec',...(tw==='arc'?['arc']:[])],ks=mix([...must,...mix(Object.keys(ROOMS).filter(k=>!must.includes(k))).slice(0,c-must.length)]),R=[],rows=[...one({7:['232','34','43','322'],8:['323','233','332','44'],10:['343','433','334'],9:['333','243','342','423']}[c])].map(Number),h=(812-GAP*(rows.length-1))/rows.length;
rows.forEach((m,y)=>{const w=Array.from({length:m},()=>.88+rnd()*.3),s=w.reduce((a,b)=>a+b);let x=30;w.forEach(v=>{v*=(1440-GAP*(m-1))/s;R.push({k:ks[R.length],x,y:128+y*(h+GAP),w:v,h,row:y,nb:[],off:0,lock:0});x+=v+GAP;});});
const D=[],add=([i,j])=>{R[i].nb.push(j);R[j].nb.push(i);},cut=(i,j)=>R[i].nb=R[i].nb.filter(x=>x!==j);R.forEach((a,i)=>R.forEach((b,j)=>{if(a.row===b.row?j===i+1:b.row===a.row+1&&min(a.x+a.w,b.x+b.w)-max(a.x,b.x)>110)D.push([i,j]);}));D.forEach(add);
mix(D).forEach(e=>{const[i,j]=e,a=R[i].nb.length,b=R[j].nb.length;if(a<3||b<3||(rnd()<.5&&a<5&&b<5))return;cut(i,j);cut(j,i);if(R.some((_,k)=>k&&!path(R,0,k).length))add(e);});return R;
}
export function Engine(g={ph:'lobby',left:0,len:0,P:[],R:[]}){
const ev=[];
function by(id){return g.P.find(p=>p.id===id);}
const live=()=>g.P.filter(p=>!p.st);
const men=()=>live().filter(p=>p.man);
const hum=()=>live().filter(p=>!p.man);
function emit(t,d){ev.push({t,...d});}
function set(ph,s){g.ph=ph;g.left=g.len=s;emit('phase',{ph});}
function add(id,n,c){let p=by(id);if(!p){g.P.push(p={id,c,st:g.ph==='lobby'?0:'late',cd:[],notes:[],trail:[],jn:0,away:0});if(p.st)job(p);}p.n=n;return p;}
function start(old=[]){
const P=g.P=g.P.filter(p=>!p.off&&!p.npc),n=P.length;if(!BAL[n])return;let[need,night,fz,lit=1]=BAL[n];const tw=one(Object.keys(TWISTS).filter(k=>!old.includes(k))),nm=n<7?1:2,R=makeMall(n,tw),food=R.findIndex(r=>r.k==='food'),who=mix(P);
if(tw==='early'){night*=.86;need*=.86;}if(tw==='laser')fz*=1.2;if(tw==='flash'){need*=.88;fz*=1.25;}need*={wax:.95,roll:.95,arc:1.07,pret:1.07}[tw]||1;
Object.assign(g,{tw,R,food,lit,need,night,fz,clock:0,pow:0,show:0,strikes:0,tips:[],dis:null,nextDis:70+rnd()*25,meets:0,phone:25,rollT:20,work:0,done:0,end:null,res:null});
STAFF.slice(0,[2,1,0,2,1][n-4]||0).forEach(([n,c],i)=>who.push(add('npc'+i,n,c)));who.forEach((p,i)=>Object.assign(p,{npc:i>=n,st:0,man:i<nm,role:i<nm?'man':'kid',cd:i<nm?[max(60,fz),60,20,40]:[0,0,0,0],notes:[],trail:[],jobs:0,away:0,r:food,mv:0,spook:0,ai:4}));who.forEach(p=>['used','found','jacket','called','vote','hint','hints','peek','seen','saw','prank','pal','gone','busy','job','wait'].forEach(k=>p[k]=0));
let i=nm;mix(Object.keys(ROLES).filter(k=>k!=='man'&&k!=='kid'&&(k!=='bff'||n>6))).slice(0,n<5?0:n<7?1:n<10?3:4).forEach(k=>{const a=who[i++];a.role=k;if(k==='bff'){const b=who[i++];b.role=k;a.pal=b.id;b.pal=a.id;}});
g.order=[food,...mix(R.map((_,i)=>i).filter(i=>i!==food))];lights(1);who.forEach(p=>job(p));set('intro',27);
}
function lights(quiet){const{tw,R,order,pow,lit}=g,l=tw==='laser',n=max(2,round(((l?.16:.3)+pow*(l?.46:.36))*R.length*lit));order.slice(0,n).forEach(i=>{if(!R[i].on){R[i].on=1;if(!quiet)emit('lit',{r:i});}});}
function dark(i){const r=g.R[i];return!r.on||r.off>0;}
function job(p){const{R}=g,o=p.job||{};if(p.st){p.job={k:one(Object.values(ROOMS).map(r=>r[1]).filter(k=>k!==o.k)),n:++p.jn,r:-1};return;}const r=one(R.map((_,i)=>i).filter(i=>i!==p.r&&o.r!==i&&path(R,p.r,i).length<4));p.job={k:ROOMS[R[r].k][1],n:++p.jn,r};}
function here(p){return g.P.filter(q=>q!==p&&!q.mv&&q.r===p.r&&(!q.st||(q.st==='froz'&&!q.found)));}
function time(c=g.clock){const m=floor(c/g.night*72)*5;return((m/60|0)||12)+':'+String(m%60).padStart(2,'0');}
// A tip is always about one person. True tips use a real mannequin, fake ones use whoever the mannequin picked.
function tip(x,kind=rnd()*3|0){
const{R}=g,L=live(),has=c=>L.filter(p=>p.n.toUpperCase().includes(c)).length,l=one([...x.n.toUpperCase()].filter(c=>/[A-Z]/.test(c)&&has(c)>1&&has(c)<L.length)),t=one(x.trail.filter(t=>t[0]!==g.food).slice(-4));
if(!kind&&l)return`A mannequin has the letter ${l} in its name.`;if(kind<2&&t)return`A mannequin was at ${name(R[t[0]])} around ${time(t[1])}.`;return`One of these is a mannequin: ${mix([x,...mix(L.filter(p=>p!==x)).slice(0,L.length>7?3:L.length>4?2:1)]).map(p=>p.n).join(', ')}.`;
}
function say(t){g.tips.push([t,g.meets]);emit('tip',{x:t});}
function credit(p){const H=g.P.filter(q=>q.role&&!q.man&&!q.npc).length,pace=g.done>H*2?max(.5,min(1.35,PACE*g.done/g.work)):1;let v=p.npc?.5:p.st?.4:1;if(!p.st&&TWICE[g.tw]===g.R[p.r].k)v*=2;g.pow=min(1,g.pow+v/(H*g.need*pace));lights();}
function input(id,m){
const p=by(id),r=p&&g.R[p.r],x=m.v&&by(m.v);if(!p)return;if(m.k==='peek')p.peek=1;
if(m.k==='vote'&&g.ph==='vote'&&!p.st&&!p.vote&&(m.v==='skip'||(x&&!x.st))){p.vote=m.v;emit('voted');}if(g.ph!=='roam')return;
if(m.k==='job'&&p.job&&m.n===p.job.n){if(p.st){if(p.wait>0)return;p.wait=3;}else{if(p.mv||p.r!==p.job.r)return;p.jobs++;if(!p.npc)g.done++;emit('work',{r:p.r});}if(!p.man)credit(p);job(p);}
if(m.k==='toy'&&!p.st&&!p.mv&&p.spook<=0){p.spook=5;emit('toy',{id,r:p.r,a:m.a?1:0});}if(m.k==='boo'&&p.st&&(p.found||p.st!=='froz')&&!(p.spook>0)){p.spook=25;emit('boo',{a:m.a|0});}
if(m.k==='hint'&&p.hint&&p.hint[m.i]){say(p.hint[m.i]);p.hint=0;p.hints=1;}if(p.st||p.mv)return;
if(m.k==='go'&&r.nb.includes(m.r)&&!r.lock&&!g.R[m.r].lock){p.from=p.r;p.to=m.r;p.mv=walk();}
if(m.k==='fix'&&g.dis){const d=g.dis,i=d.r.indexOf(p.r);if(i>=0&&!d.ok[i]){d.ok[i]=1;emit('fix');if(d.ok[0]&&d.ok[1]){g.dis=null;emit('fixed');}}}
if(m.k==='rep'){const b=here(p).find(q=>q.st);if(b)meet(p.n,b);}if(m.k==='call'&&r.k==='food'&&!p.called&&g.phone<=0&&!g.dis){p.called=1;meet(p.n);}if(m.k==='act')act(p,m.a,by(m.t));
}
const walk=()=>g.tw==='wax'?1.5:3;
function act(p,a,x){
const near=x&&!x.st&&!x.mv&&x.r===p.r&&x!==p,note=s=>{p.notes=[s,...p.notes].slice(0,4);};if(!(p.cd[a]<=0))return;
if(p.man){
if(a===0){const w=target(p);if(!w)return;p.cd[0]=g.fz;if(w.jacket){w.jacket=0;p.cd[0]*=.6;return note('Too warm! Your freeze didn’t work.');}w.st='froz';job(w);emit('freeze');wins();}
if(a===1){p.cd[1]=75;g.R.forEach(r=>{if(r.k!=='food')r.off=max(r.off,20);});emit('dark');}if(a===2){p.cd[2]=45;g.R[p.r].lock=12;emit('lock');}if(a===3&&x&&!x.found){p.cd[3]=80;say(tip(x));}return;
}
p.cd[a]=12;if(a===0){const r=g.R[p.r].nb.filter(i=>live().some(q=>!q.mv&&q.r===i));note(r.length?`You hear someone at ${r.map(i=>name(g.R[i])).join(' and ')}.`:'It’s dead quiet next door.');}if(a===1)note(`You’ve done ${p.jobs} job${p.jobs===1?'':'s'}. It’s ${time()}.`);if(a===2)note(one(DREAM));
if(a===3){if(p.role==='sec'&&!p.used&&near){p.used=1;note(`You checked ${x.n}: ${x.man?'MANNEQUIN!':'human.'}`);}else if(p.role==='jac'&&!p.used&&near){p.used=x.jacket=1;note(`${x.n} is wearing your jacket.`);}else note('You found half a pretzel. Yum.');}
}
function target(p){const h=here(p).filter(q=>!q.st&&!q.man);return!p.mv&&dark(p.r)&&h.length===1?h[0]:null;}
function meet(caller,body){
const L=live(),M=men(),cold=g.P.filter(p=>p.st==='froz'&&!p.found);if(g.tw==='leak')g.tips.push([tip(one(M)),g.meets]);
g.board={by:caller,call:!body,at:body?body.r:-1,x:body&&body.n,who:cold.map(p=>p.id),c:time(),cam:L.map(p=>[p.id,p.seen?`${name(g.R[p.seen[0]])}, ${time(p.seen[1])}`:'Not seen']),tips:g.tips.filter(t=>t[1]===g.meets).slice(-3).map(t=>t[0]),staff:L.filter(p=>p.npc&&p.saw).map(p=>`${p.n} the ${STAFF.find(s=>s[0]===p.n)[2]}: “I saw ${by(p.saw[0]).n} at ${name(g.R[p.saw[1]])} around ${time(p.saw[2])}.”`)};
g.meets++;cold.forEach(p=>p.found=1);g.dis=null;g.nextDis=max(g.nextDis,30);g.P.forEach(p=>{p.vote=0;if(p.role==='gos'&&!p.st)p.notes.unshift('Rumor: '+tip(one(M)));});set('found',6);
}
function tally(){
const V={},seq=live().filter(p=>!p.npc).map(p=>p.vote||'skip');seq.forEach(v=>V[v]=(V[v]||0)+1);const out=Object.keys(V).find(v=>v!=='skip'&&V[v]*2>seq.length),x=out&&by(out);
g.res={seq:mix(seq).sort((a,b)=>(a===out)-(b===out)),out,was:x&&(x.role==='pra'?'pra':x.man?'man':'hum')};set('tally',4+seq.length*.8+(out?6.5:3));
}
function back(){
const x=by(g.res.out);if(x){x.st='out';x.found=1;x.prank=x.role==='pra';job(x);}g.R.forEach(r=>{r.off=r.lock=0;});g.phone=30;if(wins())return;
g.P.forEach(p=>{if(p.st){if(p.role&&!p.npc&&!p.hints)p.hint=[0,1,2].map(k=>tip(one(p.man?hum():men()),k));return;}p.r=g.food;p.mv=p.saw=p.seen=p.busy=0;p.trail=[];p.ai=1+rnd()*4;if(p.job.r===p.r)job(p);if(p.man)p.cd=p.cd.map((c,i)=>max(c,i?12:g.fz*.75));});set('roam',0);
}
function wins(){const m=men().length,end=(win,why)=>{g.end={win,why,won:g.P.filter(p=>p.role&&!p.npc&&(p.role==='pra'?p.prank:(win==='man')===p.man)).map(p=>p.id)};set('end',0);};if(!m)end('hum','vote');else if(m>=hum().length)end('man','freeze');else if(g.pow>.9999)end('hum','power');else if(g.strikes>1)end('man','mess');else if(g.clock>=g.night)end('man','dawn');return g.ph==='end';}
function step(dt){
const{ph,R,dis}=g,L=live(),on=L.filter(p=>!p.off&&!p.npc);if(ph==='lobby'||ph==='end')return;g.left-=dt;const T=g.left<=0;let gone=0;
g.P.forEach(p=>{p.away=p.off?p.away+dt:0;if(!p.st&&p.away>75){p.st='out';p.found=p.gone=gone=1;job(p);emit('left');}});if(gone&&wins())return;
if(ph==='intro'&&T)set('role',40);if(ph==='role'){if(on.every(p=>p.peek)&&g.left>5)g.left=5;if(T)set('roam',0);}if(ph==='found'&&T)set('talk',35);if(ph==='talk'&&T)set('vote',45);if(ph==='vote'){if(on.every(p=>p.vote)&&g.left>1.5)g.left=1.5;if(T)tally();}if(ph==='tally'&&T)back();if(ph!=='roam')return;
for(const p of L)if(p.npc&&!p.mv&&(p.ai-=dt)<=0)staff(p);if(g.ph!=='roam')return;g.clock+=dt;g.phone-=dt;g.work+=dt*on.length;g.show+=(g.pow-g.show)*min(1,dt*.22); // the meter lags, so nobody can catch a fake job by watching it
g.P.forEach(p=>{
p.cd=p.cd.map(c=>max(0,c-dt));p.spook-=dt;if(p.wait>0)p.wait-=dt;if(p.mv&&(p.mv-=dt)<=0){p.mv=0;p.r=p.to;}if(p.st||p.mv)return;
const l=p.trail[p.trail.length-1],w=p.npc&&p.r!==g.food&&here(p).find(q=>!q.npc&&!q.st);if(w)p.saw=[w.id,p.r,g.clock];if(!l||l[0]!==p.r)p.trail.push([p.r,g.clock]);if(!dark(p.r)&&g.tw!=='fog')p.seen=[p.r,g.clock];
});
R.forEach((r,i)=>{if(r.lock>0&&(r.lock-=dt)<=0){r.lock=0;emit('unlock');}if(r.off>0&&(r.off-=dt)<=0){r.off=0;if(r.on)emit('lit',{back:1});}});
if(g.tw==='roll'&&(g.rollT-=dt)<=0){g.rollT=24;const r=one(R.filter(r=>r.on&&!r.off&&r.k!=='food'));if(r){r.off=18;emit('roll');}}
if(dis){if((dis.left-=dt)<=0){g.dis=null;g.strikes++;g.pow=max(0,g.pow-.06);emit('mess');}}else if((g.nextDis-=dt)<=0){g.nextDis=85+rnd()*40;const[a,...o]=mix(R.map((_,i)=>i)),b=o.find(i=>!R[a].nb.includes(i));g.dis={k:one(Object.keys(BAD)),r:[a,b==null?o[0]:b],ok:[0,0],left:42};emit('dis');}
if(wins())return;const b=g.P.find(p=>p.st==='froz'&&!p.found&&!dark(p.r));if(b)meet('The security cameras',b);
}
function staff(p){const see=here(p).some(q=>q.st),at=p.r===p.job.r;if(see&&!p.ooh){p.ooh=1;p.ai=4+rnd()*3;return;}p.ooh=0;p.ai=2+rnd()*2;if(see)return input(p.id,{k:'rep'});if(at&&!p.busy){p.busy=1;p.ai=12+rnd()*6;}else{p.busy=0;input(p.id,at?{k:'job',n:p.job.n}:{k:'go',r:path(g.R,p.r,p.job.r)[0]});}}
function view(p){
const{R,dis}=g,v={st:p.st,fd:p.found,role:p.role,r:p.r,notes:p.notes,job:p.job,vote:p.vote,pk:p.peek};if(g.ph==='lobby'||!p.role)return v;if(p.man||p.pal)v.mates=g.P.filter(q=>p.man?q.man&&q!==p:q.id===p.pal).map(q=>q.n);if(p.st)return{...v,hint:p.hint,wait:p.wait>0,sp:p.spook>0};
const unlit=dark(p.r),r=R[p.r],h=p.mv?[]:here(p),to=(dis?dis.r.filter((_,i)=>!dis.ok[i]):[p.job.r]).map(r=>path(R,p.r,r)).sort((a,b)=>a.length-b.length)[0];
return{...v,dark:unlit,mv:p.mv>0,to:p.to,who:h.filter(q=>!q.st).map(q=>unlit&&g.tw==='flash'?'?':q.id),ice:h.filter(q=>q.st).map(q=>q.id),nb:r.nb.map(i=>[i,R[i].lock>0]),lk:r.lock>0,goal:to.length?to[0]:-1,cd:p.cd.map(ceil),used:p.used,call:r.k==='food'&&!p.called&&!dis?g.phone>0?ceil(g.phone):-1:0,tr:p.trail.slice(-5).map(t=>t[0]),fz:!!(p.man&&target(p))};
}
return{g,ev,by,add,start,dark,time,input,step,view,walk,live,hum};
}
