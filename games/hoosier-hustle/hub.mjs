// Runs after the game is built. Points the join code at the hub and reports the winner.
import fs from 'fs';
const F = 'public/index.html'; let s = fs.readFileSync(F, 'utf8');
const sw = (a, b) => { if (s.split(a).length !== 2) throw 'hub link: cannot find ' + a; s = s.replace(a, () => b); };
const hub = "/[?&]hub/.test(location.search)";
sw('location.origin+location.pathname+"?r="', `location.origin+(${hub}?"/":location.pathname)+"?r="`);
sw('location.host+location.pathname.replace(', `location.host+(${hub}?"":location.pathname).replace(`);
sw('fetch("voice.json")', 'fetch("/hoosier-hustle/voice.json")'); sw('fetch("voice.bin")', 'fetch("/hoosier-hustle/voice.bin")');
sw('</body></html>', "<script>if(parent!==window){let o='';setInterval(()=>{const e=window.__E;if(!e)return;if(e.ph==='end'&&o!=='end')parent.postMessage({hub:'won',id:e.d.w},location.origin);o=e.ph},400)}</script></body></html>");
fs.writeFileSync(F, s); console.log('hoosier-hustle joined to the hub');
