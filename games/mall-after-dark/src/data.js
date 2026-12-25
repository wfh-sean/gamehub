export const COL=['#ff5a5f','#ffc53a','#39b8ff','#7ed957','#ff8fd0','#b48cff','#20d6b5','#ff9340','#f3e3c2','#6f8dff','#c6e84a','#e0573a','#8b9a6b','#d98bb0'];
export const{max,min,ceil,floor,sin,cos,hypot,abs,round,random:rnd}=Math,one=a=>a[rnd()*a.length|0],mix=a=>{a=[...a];for(let i=a.length;i--;){const j=rnd()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};
// name on the sign, job id, sign color, floor color, what the phone calls the job
export const ROOMS={
food:['Food Court','pretzel','#ffc53a','#c9654b','Stack the pretzels'],fount:['Wishing Fountain','coin','#5fd4ff','#c9a98a','Fish out the lucky coins'],sec:['Security Office','wires','#ff6b57','#5d6f78','Reconnect the wires'],
arc:['Quarter Moon Arcade','mash','#ff4fb4','#2b1d5c','Beat the high score'],rec:['Groove Cave Records','tape','#b48cff','#7a4a35','Rewind the cassette'],photo:['Blinky’s Photo','photo','#ffe35c','#2f6f73','Develop the photo'],
vid:['Moonlight Video','tape','#6fa8ff','#273f7a','Rewind the rentals'],rink:['Wheel Life Rink','skate','#20d6b5','#d9a860','Skate a lap'],hair:['Hair We Are Salon','radio','#ff8fd0','#e8b9c8','Find the salon’s station'],
dept:['Dabney’s Dept. Store','radio','#f3e3c2','#8a7a9c','Tune the radio'],toy:['Toy Attic','wires','#7ed957','#d4793c','Wire up the toy robot'],pet:['Fin & Fluff Pets','hamster','#ff9340','#6f9a5a','Catch the hamsters'],
};
export const ROLES={
man:['Mannequin','Blend in and do pretend jobs. Freeze people when you’re alone with one in the dark.'],kid:['Mall Kid','Do your jobs, get the power on, and work out who’s a mannequin.'],
sec:['Security Kid','Once per game, check one person in the room with you and learn the truth.'],gos:['Gossip','You’re a mall kid who hears a true rumor every time there’s a meeting. Hold here to read it.'],pra:['Prankster','Forget the power. You win if they vote you out. Act weird!'],
bff:['Best Friend','You and your best friend know you’re both human.'],jac:['Jacket Kid','Once per game, give someone in the room your warm jacket. It stops one freeze.'],
};
export const TWISTS={
roll:['Rolling Blackout','Shops keep going dark, one after another.'],laser:['Laser Tag Night','More of the mall starts dark, but mannequins recharge slower.'],arc:['Arcade Tournament','Jobs at the arcade count double.'],pret:['Free Pretzel Hour','Jobs at the food court count double.'],fog:['Fog Machine Accident','The cameras can’t tell who’s who.'],
wax:['Fresh Floor Wax','Everybody slides from shop to shop twice as fast.'],flash:['Dead Flashlights','In the dark, you can’t tell who’s with you.'],leak:['Leaky PA System','Every meeting starts with one true tip.'],early:['Early Bird Guard','Dawn comes sooner, but the power needs fewer jobs.'],
};
export const BAD={flood:['The fountain is flooding!','Turn the valve'],fuse:['The fuse box is sparking!','Flip the breaker'],corn:['The popcorn machine won’t stop!','Pull the plug'],esc:['The escalator is way too fast!','Stop button']};
export const DREAM=["You wonder if pretzels have feelings.","Your hair is holding up great.","That song is stuck in your head again.","Your left sneaker squeaks. Suspicious."];
// Light scrambling. k is the phone's own random key.
const xor=(s,k)=>[...s].map((c,i)=>String.fromCharCode(c.charCodeAt(0)^((k.charCodeAt(i%k.length)+i*7)&127))).join('');
export const veil=(o,k)=>btoa(xor(JSON.stringify(o).replace(/[^ -~]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')),k)),unveil=(s,k)=>JSON.parse(xor(atob(s),k));
export const esc=s=>String(s).replace(/[&<>'"]/g,c=>'&#'+c.charCodeAt(0)+';'),$=s=>document.querySelector(s);
