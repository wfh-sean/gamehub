import { ready } from './tv.js'; import './screens/music.js'; import './screens/audio.js'; import './screens/narrator.js'; import './screens/sketch.js'; import './screens/fx.js';
ready.then(async () => { await import('./screens/host.js'); await import('./screens/board-host.js'); await import('./screens/board3d.js'); });
