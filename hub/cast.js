// "Cast to a TV": asks a Chromecast to open the TV page by itself, so this phone stays free to be a controller.
// DashCast (84912283) is a free public receiver that opens any web page on a Chromecast.
const APP = '84912283', NS = 'urn:x-cast:com.madmod.dashcast', w = window; let ready = 0, ses = null;
export const canTry = /Android/.test(navigator.userAgent), chromeLink = () => `intent://${location.host}/#Intent;scheme=https;package=com.android.chrome;end`, usable = () => ready === 1;
export function loadCast(done) {
  w.__onGCastApiAvailable = ok => {
    if (!ok || !w.chrome || !chrome.cast) { ready = -1; return done(); }
    const c = chrome.cast, bye = () => { ready = -1; done(); };
    try { c.initialize(new c.ApiConfig(new c.SessionRequest(APP), s => { ses = s; }, () => { }, c.AutoJoinPolicy.PAGE_SCOPED), () => { ready = 1; done(); }, bye); } catch (e) { bye(); }
  };
  const s = document.createElement('script'); s.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js'; s.onerror = () => { ready = -1; done(); }; document.head.appendChild(s);
}
// force swaps the receiver's whole page for ours, which helps on TVs that show nothing the normal way.
export const sendTV = (url, force, bad) => { if (!ses) return bad(); try { ses.sendMessage(NS, { url, force: !!force, reload: false, reload_time: 0 }, () => { }, bad); } catch (e) { bad(); } };
export const pickTV = (ok, bad) => chrome.cast.requestSession(s => { ses = s; ok(); }, e => bad(e && e.code || ''));
