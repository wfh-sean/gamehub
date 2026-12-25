import './phone-io.js'; import './screens/sketch.js'; import './screens/play.js'; import './screens/board-play.js'; import './screens/minigames-play.js';
const awake = async () => { try { await navigator.wakeLock.request('screen'); } catch (e) { } }; awake(); document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });
