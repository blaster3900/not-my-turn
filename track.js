// Anonymous play stats. A random number stands for the player; no name, address, contacts or place is read or sent.
// TRACK.ev(name, facts) queues an event. Events go to our own server (/e), or to the artifact's own store when played on claude.ai.
(function (root) {
  const KEY = 'nmt-stats', V = 2, now = () => Date.now(), rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');
  const dayNo = () => Math.floor((now() - new Date().getTimezoneOffset() * 60000) / 864e5), nav = navigator;
  const nowhere = /\.github\.io$/.test(location.hostname) || location.protocol === 'file:'; // copies without a server of their own record nothing at all
  const no = nowhere || nav.globalPrivacyControl === true || nav.doNotTrack === '1';
  let me = null, sid, seq, t0, q = [], sent = [], part = 0, busy = false, hidAt = 0, sink = null, on = !no, timer = 0;
  try { me = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  if (me && me.on === false) on = false; if (me && me.on === true && !nowhere) on = true;
  if (!me || !me.id) me = { id: rid(16), first: dayNo(), n: 0, last: 0, grp: Math.random() < .5 ? 'levels' : 'endless', on: me ? me.on : undefined };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(on ? me : { on: false, grp: me.grp, id: '' })); } catch (e) { } };

  function device() {
    const u = nav.userAgent, W = Math.min(screen.width, screen.height), touch = nav.maxTouchPoints > 1, ipad = /iPad/.test(u) || (/Macintosh/.test(u) && touch);
    const m = (re, d = '') => (re.exec(u) || [])[1] || d, os = ipad ? 'iPadOS' : /iPhone/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'macOS' : /CrOS/.test(u) ? 'ChromeOS' : /Linux/.test(u) ? 'Linux' : 'other';
    const inapp = /Instagram/.test(u) ? 'Instagram' : /FBAN|FBAV/.test(u) ? 'Facebook' : /TikTok|musical_ly|BytedanceWebview/i.test(u) ? 'TikTok' : /Snapchat/.test(u) ? 'Snapchat' : '';
    const br = inapp || (/SamsungBrowser/.test(u) ? 'Samsung' : /EdgA?\//.test(u) ? 'Edge' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'other');
    return { dev: ipad || (os === 'Android' && W >= 600) ? 'tablet' : os === 'iOS' || os === 'Android' ? 'phone' : 'desktop', os, osv: os === 'Android' ? m(/Android (\d+)/) : m(/OS (\d+)_\d/), br, w: innerWidth, h: innerHeight, dpr: +(devicePixelRatio || 1).toFixed(2), lang: (nav.language || '').slice(0, 5) };
  }
  function ev(name, p = {}) { if (!on) return; q.push([seq++, now() - t0, name, p]); clearTimeout(timer); timer = setTimeout(flush, name === 'run' || name === 'open' ? 400 : 6000); }
  async function open() {
    sid = rid(16); seq = 0; t0 = now(); part = 0; sent = [];
    if (!on) return; const gap = me.last ? Math.round((now() - me.last) / 36e4) / 10 : null; me.n++; keep(); // hours since they last played, to a tenth
    const p = Object.assign({ v: V, n: me.n, day: dayNo() - me.first, first: new Date(me.first * 864e5).toISOString().slice(0, 10), gap, grp: me.grp, via: /^#pile-/.test(location.hash) ? 'friend link' : 'plain' }, device());
    try { const h = document.referrer && new URL(document.referrer).hostname; p.ref = h && h !== location.hostname ? h : ''; } catch (e) { p.ref = ''; }
    if (/[?&]test=1/.test(location.search) || nav.webdriver) p.test = 1;
    ev('open', p);
    try { const d = nav.userAgentData && await nav.userAgentData.getHighEntropyValues(['model']); if (d && d.model) ev('model', { model: d.model.slice(0, 40) }); } catch (e) { } // Android only, e.g. "Pixel 8"
  }
  // ---- where events go ----
  async function pickSink() {
    if (root.claude && root.claude.use) { const db = await root.claude.use('db').catch(() => null); return db ? { art: db } : null; }
    return /^https?:$/.test(location.protocol) ? { url: '/e' } : null;
  }
  async function flush(last) {
    if (!on || !q.length || (busy && last !== true)) return; if (sink === null) { busy = true; sink = await pickSink() || false; busy = false; } if (!sink) { q.length = 0; return; }
    if (sink.url) {
      const send = q.slice(0, 60), body = JSON.stringify({ pid: me.id, sid, e: send });
      if (last === true && nav.sendBeacon) { if (nav.sendBeacon(sink.url, new Blob([body], { type: 'application/json' }))) q = q.slice(send.length); return; }
      busy = true; let done = false; try { const r = await fetch(sink.url, { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: body.length < 6e4 }); done = r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429); } catch (e) { }
      busy = false; if (done) { const top = send[send.length - 1][0]; q = q.filter(x => x[0] > top); if (q.length) flush(); } else { q = q.slice(-300); clearTimeout(timer); timer = setTimeout(flush, 15000); }
    } else {
      busy = true; const take = q.splice(0), id = sid + '-' + part, at = t0; sent = sent.concat(take);
      try { await sink.art.doc('plays/' + id).set({ pid: me.id, sid, at, e: JSON.stringify(sent) }); if (sent.length > 50) { part++; sent = []; } } catch (e) { } // a viewer who may not save simply isn't counted
      busy = false; if (q.length) flush();
    }
  }
  let where = () => ({});
  function hide() { if (hidAt) return; hidAt = now(); me.last = now(); if (on) keep(); ev('hide', where()); flush(true); }
  function show() { if (!hidAt) return; const away = now() - hidAt; hidAt = 0; if (away > 30 * 60000) open(); else ev('show', { away: Math.round(away / 1000) }); }
  addEventListener('visibilitychange', () => document.visibilityState === 'hidden' ? hide() : show()); addEventListener('pagehide', hide); addEventListener('pageshow', show);
  let errs = 0; const oops = m => { if (errs++ < 5) ev('error', { m: String(m).slice(0, 160) }); };
  addEventListener('error', e => oops((e.message || 'load failed: ' + ((e.target && (e.target.src || e.target.href)) || '?').split('/').pop()) + (e.lineno ? ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno : '')), true);
  addEventListener('unhandledrejection', e => oops('promise: ' + ((e.reason && e.reason.message) || e.reason)));
  root.TRACK = {
    ev, flush, nowhere, get on() { return on; }, get group() { return me.grp; }, get id() { return me.id; }, where: f => { where = f; },
    set(v) { if (v === on || nowhere) return; if (!v) { on = false; q.length = 0; me = { grp: me.grp, id: '' }; keep(); } else { on = true; me = { id: rid(16), first: dayNo(), n: 0, last: 0, grp: me.grp, on: true }; keep(); open(); } },
  };
  keep(); open();
})(window);
