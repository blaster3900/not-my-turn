// Not My Turn: camera, input, sound, modes and screens.
{
  const { create, pack, unpack, KINDS, CUBE, RULES } = NMT, A = ART, $ = id => document.getElementById(id);
  const PAGE = window.claude || !/^https?:/.test(location.protocol) ? 'https://blaster3900.github.io/not-my-turn/' : location.origin + location.pathname.replace(/index\.html$/, '');
  const UNLOCK = [40, 110, 200, 320, 460, 640, 850, 1080, 1330, 1600, 1900, 2250]; // things piled in total that unlock kinds 9 to 20
  const TEAM = [['Player 1', '#ffd23f'], ['Player 2', '#ff9d8f'], ['Player 3', '#a7e4ff'], ['Player 4', '#b8f0a0']];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = $('c'), c = cv.getContext('2d');

  // saved on this device only
  const KEY = 'not-my-turn', store = { best: 0, total: 0, mute: false, daily: null, fresh: [], hints: {}, level: 1, fails: 0, runs: [], day: null, streak: null, plays: 0, stars: {} };
  try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } };
  const unlocked = () => 8 + UNLOCK.filter(n => store.total >= n).length;
  const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

  // ---------- levels ----------
  const N = NMT.LEVELS.length, base = n => n <= N ? n : N - 59 + (n - N - 1) % 60, def = n => NMT.LEVELS[base(n) - 1], heapOf = n => [...def(n).h].map(x => parseInt(x, 36)), ROOMS = A.ROOMS, room = n => Math.floor((n - 1) / 10) % ROOMS.length;
  const helpFor = f => f >= 6 ? 6 : f >= 4 ? 4 : f >= 2 ? 2 : 0; // stuck? Sam carries the widest things out
  function heap(n, k) { const h = heapOf(n); k = Math.min(k, h.length - 4); if (k <= 0) return h; const big = h.map((i, j) => [KINDS[i].w, j]).sort((a, b) => b[0] - a[0]).slice(0, k).map(q => q[1]); return h.filter((_, j) => !big.includes(j)); }
  // the first level a thing or a bin turns up in says a word about it
  const SAY = { pizza: 'Wide and flat.', banana: 'Slippery!', bottle: 'Tall and thin.', fish: 'Pointy at both ends.', boot: 'Heavy.', duck: 'It means well.', rind: 'It rocks like a cradle.', plunger: 'Tall and tippy.', cone: 'Wide at the bottom.', telly: 'Big and heavy.', ball: 'It bounces!', teddy: 'Soft, and it holds on.', cactus: 'It grips. Do not hug it.', pan: 'Heavy on one side.', skate: 'It rolls!', brolly: 'Wide, light, always in the way.' }, BINSAY = ['', 'A tall bin. Less room at the sides.', 'A low bin. Wide, but not deep.'], FIRST = {};
  for (let n = 1; n <= N; n++) { for (const i of heapOf(n)) FIRST['k' + i] = FIRST['k' + i] || n; const b = def(n).b; if (b) FIRST['b' + b] = FIRST['b' + b] || n; }
  function news(n) { const b = def(n).b; if (b && FIRST['b' + b] === n) return BINSAY[b]; const i = heapOf(n).find(q => FIRST['k' + q] === n && SAY[KINDS[q].id]); return i === undefined ? '' : `New trash: ${KINDS[i].name}. ${SAY[KINDS[i].id]}`; }
  // stars: how low the pile ends up. With things carried out by Sam it is two at most.
  const starsNow = () => { const s = def(lv).s; return !s ? 1 : Math.min(help ? 2 : 3, g.top <= s[0] ? 3 : g.top <= s[1] ? 2 : 1); }, sumStars = () => Object.values(store.stars).reduce((a, b) => a + b, 0);
  // ---------- endless goals: a personal best comes round too rarely, so aim at your usual, then today's, then the best ----------
  const usual = () => store.runs.length < 3 ? 0 : Math.round(store.runs.reduce((a, b) => a + b, 0) / store.runs.length), dayBest = () => store.day && store.day.d === today() ? store.day.n : 0;
  const goals = () => [[usual(), 'Your usual'], [dayBest(), "Today's best"], [store.best, 'Best']].filter((q, i, a) => q[0] > 0 && !a.slice(i + 1).some(z => z[0] === q[0]));
  const struggling = () => store.plays < 3 || (store.runs.length > 5 && store.runs.slice(-3).every(n => n < usual() * .6)), EASY = { startKinds: 4, addAt: [14, 28, 44, 60, 78, 98, 120, 140, 160] };
  const run = { on: false }, TR = window.TRACK || { nowhere: true, on: false, group: 'levels', ev() { } }, ev = (n, p) => TR.ev(n, p);

  let g, mode = 'title', aim = 0, down = false, usedKeys = false, W = 1, H = 1, dpr = 1, S = 60, camY = 0, viewH = 11, last = 0, acc = 0, T = 0;
  let mood = '', moodT = 0, squash = 0, shake = 0, look = [0, 5], bits = [], pops = [], samK = 0, overAt = 0, samDir = 1, culprit = null, shown = false, beaten = false, players = 1, turn = 0, lastBy = 0, startCount = 0, demoT = 0, glove = 0, hintUntil = 0, dropped = 0, lv = 1, help = 0, played = 0, trayH = 0, panelTop = 0, passed = [], wonAt = 0, panelAt = 0, titleY = .7, hadHeld = null, heldAt = 0;

  // ---------- sound ----------
  let ac, out, noise;
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => { }); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = store.mute ? 0 : .5; const cmp = ac.createDynamicsCompressor(); out.connect(cmp); cmp.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  function tone(f0, f1, dur, vol, type = 'sine', at = 0) { if (!ac || store.mute || mode === 'title') return; const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + .006); v.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(v); v.connect(out); o.start(t); o.stop(t + dur + .02); return o; }
  function hiss(freq, q, dur, vol, at = 0, to) { if (!ac || store.mute || mode === 'title') return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(v); v.connect(out); s.start(t, Math.random() * .8); s.stop(t + dur + .02); }
  const SOUND = { can: [1500, .12], bottle: [2300, .16], telly: [120, .2], boot: [140, .14], duck: [900, .12], plunger: [220, .1], fish: [700, .06], cone: [260, .1] };
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
  function land(k, v) { const p = Math.min(1, v / 9), s = SOUND[k.id] || [180, .08]; tone(s[0], s[0] * (k.id === 'duck' ? 1.5 : .7), s[1], .22 * p, k.id === 'can' ? 'triangle' : 'sine'); tone(110, 55, .1, .4 * p); hiss(900, .8, .07, .25 * p); }
  function crunch(n) { for (let i = 0; i < 4; i++) hiss(2600 - i * 500, 1.5, .05, .5, i * .028); const f = SCALE[Math.min(SCALE.length - 1, n - 1)]; tone(f, f, .22, .3, 'triangle', .03); tone(f * 2, f * 2, .16, .1, 'sine', .05); }
  const buzz = p => { try { navigator.vibrate && navigator.userActivation?.hasBeenActive && !store.mute && mode !== 'title' && navigator.vibrate(p); } catch (e) { } };

  // ---------- modes ----------
  function pool() { return KINDS.map((_, i) => i).filter(i => i < unlocked()); }
  function begin(m, o = {}) {
    if (run.on) endRun('quit'); mode = m; lv = m === 'level' && o.lv ? Math.min(o.lv, store.level) : store.level; help = m === 'level' && lv === store.level ? helpFor(store.fails) : 0; const easy = m === 'solo' && struggling(); const daily = m === 'daily', seed = daily ? today() : (Math.random() * 4294967296) >>> 0;
    g = create({ planck, seed, pool: daily || m === 'title' ? undefined : pool(), fresh: daily || m === 'title' ? [] : store.fresh, pile: o.pile, count: o.count, charge: o.charge, rules: easy ? EASY : undefined });
    if (m === 'level') g = create({ planck, seed: 7000 + base(lv), level: heap(lv, help), bin: def(lv).b });
    if (m === 'solo') { store.fresh = []; save(); }
    startCount = o.count || 0; players = o.players || 1; turn = lastBy = 0; mood = ''; samK = 0; shown = false; beaten = false; bits = []; pops = []; acc = 0; dropped = 0; aim = 0; glove = 0; hintUntil = 0; wonAt = 0; passed = []; heldAt = T;
    if (m !== 'title') Object.assign(run, { on: true, t: T, m, lv: m === 'level' ? lv : 0, tr: m === 'level' ? lv === store.level ? store.fails + 1 : 0 : 0, help, easy: easy ? 1 : 0, size: g.left ? g.left.length : 0, d: [], picks: 0, swaps: 0, pushes: 0, f: 0, slow: 0, since: panelAt ? Math.round((T - panelAt) * 10) / 10 : null }); panelAt = 0;
    $('title').hidden = m !== 'title'; $('hud').hidden = m === 'title'; $('over').hidden = $('pick').hidden = $('map').hidden = true; $('redo').hidden = m !== 'level'; got = 0;
    $('next').hidden = m === 'level'; $('hud').classList.toggle('lvl', m === 'level'); tray(); paintNext(); hud(); banner(); if (m === 'title') front();
    hint(m === 'title' ? '' : m === 'level' ? help ? `Sam carried ${help} things out for you.` : lv === 1 ? 'Get it all in the bin. Drag, then let go.' : lv < 4 ? 'You choose what goes next.' : news(lv) : m === 'pile' ? `Someone left you ${startCount} things. Add yours.` : 'Drag to aim. Let go to drop.');
  }
  function tray() { // the heap on the kitchen floor: one button per kind, with how many are left
    const el = $('mess'); el.hidden = mode !== 'level'; el.textContent = ''; trayH = 0; $('hud').style.setProperty('--tray', '0px'); if (el.hidden) return;
    for (const i of [...new Set(g.left.map(q => q.i))].sort((a, b) => KINDS[b].w - KINDS[a].w)) { const b = document.createElement('button'), cv = document.createElement('canvas'), n = document.createElement('b'); b.dataset.i = i; b.append(cv, n); b.addEventListener('click', () => { wake(); if (g.choose(i)) { run.picks++; heldAt = T; tone(440, 660, .09, .15, 'triangle'); marks(); if (hintUntil === 0 && lv < 4) hint(''); } }); el.append(b); icon(cv, KINDS[i], 44, 40); }
    marks(); trayH = el.offsetHeight + (innerHeight - el.getBoundingClientRect().bottom); $('hud').style.setProperty('--tray', trayH + 'px');
  }
  function marks() { if (!g.left) return; for (const b of $('mess').children) { const i = +b.dataset.i, n = g.left.filter(q => !q.used && q.i === i).length; b.lastChild.textContent = n > 1 ? '×' + n : ''; b.disabled = !n; b.setAttribute('aria-label', `${KINDS[i].name}, ${n} left`); b.setAttribute('aria-pressed', !!g.held && g.held.i === i); } }
  function endRun(end) {
    if (!run.on) return; run.on = false; const secs = T - run.t;
    ev('run', { m: run.m, lv: run.lv, tr: run.tr, help: run.help, easy: run.easy, size: run.size, end, n: g.count - startCount, left: g.left ? g.left.filter(q => !q.used).length : 0, secs: +secs.toFixed(1), cr: g.crushes, ch: g.bestChain, pu: g.pushes, pick: run.picks, sw: run.swaps, top: +g.top.toFixed(1), by: end === 'lost' && culprit ? culprit.id : '', fps: run.f ? Math.round(run.f / secs) : 0, slow: run.f ? Math.round(run.slow / run.f * 100) : 0, since: run.since, d: run.d.slice(0, 120).join(';') });
  }
  function front() { // what the title offers this player
    const first = TR.nowhere ? 'levels' : store.group || TR.group, lev = first === 'levels'; $('play').textContent = lev ? store.level > 1 ? `Level ${store.level}` : 'Play' : 'Play'; $('play').dataset.m = lev ? 'level' : 'solo'; $('other').textContent = lev ? 'Endless' : 'Levels'; $('other').dataset.m = lev ? 'solo' : 'level';
    const did = store.daily && store.daily.d === today(), s = store.streak; $('daily').textContent = did ? 'Daily: done' : 'Daily pile';
    $('lead').textContent = store.plays < 1 ? lev ? 'Get all the trash in the bin. If anything hits the floor, you take it out.' : 'Pile up the trash. If anything hits the floor, you take it out.' : !did && s && s.n > 1 && gapDays(s.d) <= 2 ? `Today's pile is up. That would be ${s.n + 1} days running.` : !did ? "Today's pile is up. Everyone gets the same one." : `Today's pile: ${store.daily.n} things. A new one lands at midnight.`;
    $('levels').innerHTML = `Levels <small>${STAR} ${sumStars()} of ${N * 3}</small>`; $('stats').hidden = !!TR.nowhere; if (!$('title').hidden) titleY = Math.max(.42, ($('play').getBoundingClientRect().top - 12) / H); $('stats').textContent = `Anonymous play stats: ${TR.on ? 'on' : 'off'}`;
  }
  // every level so far, ten to a kitchen, to play again for more stars
  const STAR = '<svg class="st" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7.200.8-5.400 4.900 1.600 7.100L12 17.800 5.600 21.400l1.600-7.100L1.800 9.400 9 8.600z"/></svg>', three = n => [1, 2, 3].map(i => i <= n ? STAR : STAR.replace('"st"', '"st no"')).join('');
  function map() {
    const el = $('rooms'), last = Math.max(N, store.level); el.textContent = '';
    for (let r = 0; r * 10 < last; r++) {
      const box = document.createElement('div'), open = r * 10 < store.level, rm = ROOMS[r % ROOMS.length]; box.className = 'room' + (open ? '' : ' shut'); box.style.background = rm[0]; const h = document.createElement('b'); h.textContent = `${r * 10 + 1} to ${r * 10 + 10}`; box.append(h); const grid = document.createElement('div'); box.append(grid);
      if (open) for (let n = r * 10 + 1; n <= r * 10 + 10; n++) { const b = document.createElement('button'), s = store.stars[n] || 0, done = n < store.level; b.innerHTML = `${n}<span>${done ? three(s) : ''}</span>`; b.disabled = n > store.level; b.className = n === store.level ? 'now' : ''; b.setAttribute('aria-label', `Level ${n}${done ? `, ${s} of 3 stars` : n === store.level ? ', next' : ', locked'}`); b.addEventListener('click', () => { wake(); begin('level', { lv: n }); }); grid.append(b); }
      el.append(box);
    }
    $('mapn').textContent = `${sumStars()} of ${N * 3} stars`; $('title').hidden = true; $('map').hidden = false; const now = el.querySelector('.now'); if (now) $('rooms').scrollTop = now.closest('.room').offsetTop - 40;
  }
  const gapDays = d => { const p = x => Date.UTC(Math.floor(x / 10000), Math.floor(x / 100) % 100 - 1, x % 100) / 864e5; return p(today()) - p(d); };
  function banner() { const t = $('turn'); t.hidden = players < 2 || g.over; if (!t.hidden) { t.textContent = TEAM[turn][0]; t.style.background = TEAM[turn][1]; } }
  function hint(s, secs = 0) { $('hint').textContent = s; hintUntil = secs ? T + secs : 0; }
  function once(id, s, secs = 3.5) { if (store.hints[id] || mode === 'title') return; store.hints[id] = 1; save(); hint(s, secs); }
  function hud() {
    const aimFor = mode === 'solo' && goals().filter(q => q[0] >= g.count).sort((a, b) => a[0] - b[0])[0], togo = g.left ? g.left.filter(q => !q.used).length : 0;
    $('num').textContent = g.left ? togo : g.count; $('sub').textContent = g.left ? `to go, level ${lv}` : mode === 'solo' && store.best ? beaten ? 'New best!' : aimFor ? `${aimFor[1]}: ${aimFor[0]}` : 'things' : g.count === 1 ? 'thing' : 'things'; marks();
    const r = g.charge >= RULES.pushCost; $('push').classList.toggle('ready', r); $('push').style.setProperty('--p', g.charge / RULES.pushCost); $('pl').textContent = r ? 'Push!' : `${g.charge}/${RULES.pushCost}`;
  }
  function icon(el, k, w, h) { const x = el.getContext('2d'), r = Math.min(3, devicePixelRatio || 1); el.width = w * r; el.height = h * r; const s = Math.min(w / (k.w * 2 + .25), h / 2.1) * r; x.translate(w * r / 2, h * r / 2); x.scale(s, -s); x.lineJoin = x.lineCap = 'round'; A.draw[k.id](x); }
  function paintNext() { const n = g.next; if (n) icon($('nc'), n.k, 72, 66); }

  // ---------- events from the rules ----------
  const col = k => A.TINT[k.id] || '#b9c0c9';
  function burst(x, y, color, n, v) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (.4 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, r: .05 + Math.random() * .1, a: a, c: color, t: .7 + Math.random() * .4 }); } }
  function pop(s, x, y, size = .6, color = '#fff') { pops.push({ s, x, y, size, c: color, t: 0 }); }
  function handle(e) {
    if (e.type === 'land') { land(e.kind, e.v); squash = Math.min(1, squash + e.v * .06); if (e.v > 5) burst(e.x, e.y - .3, 'rgba(255,255,255,.8)', 4, 1.6); buzz(6); }
    if (e.type === 'crush') {
      crunch(e.chain); buzz([10, 20, 18]); burst(e.x, e.y, col(e.kind), 12, 3.4); mood = 'happy'; moodT = .6; squash = 1;
      pop(e.chain > 1 ? `${e.chain} in a row!` : 'Crunch!', e.x, e.y + .7, .5 + Math.min(.45, e.chain * .08), e.chain > 1 ? '#ffd23f' : '#fff');
      once('crush', 'Two of the same crush into one.'); if (e.ready) once('push', 'Pile too high? Push it down!', 5);
    }
    if (e.type === 'push') { glove = 1; shake = calm ? 0 : .5; squash = 1; tone(150, 40, .35, .9); hiss(500, .7, .3, .8, 0, 120); for (let i = 0; i < 6; i++) hiss(2200 - i * 260, 1.4, .05, .4, .05 + i * .03); buzz(60); for (const q of e.gone) burst(q.x, q.y, col(q.kind), 5, 3); pop(`${e.gone.length} squashed`, 0, g.B.y1 + 1.3, .62, '#ffd23f'); }
    if (e.type === 'fall') { whistle = tone(980, 170, 1.15, .28, 'sine'); buzz(20); }
    if (e.type === 'saved') { try { whistle && whistle.stop(); } catch (x) { } mood = 'happy'; moodT = .9; pop('Saved!', e.x, e.y + 1.4, .75, '#ffd23f'); burst(e.x, e.y, '#ffd23f', 14, 3.5); [659, 880, 1175].forEach((f, i) => tone(f, f, .16, .24, 'triangle', i * .07)); buzz([15, 30, 15]); }
    if (e.type === 'won') { wonAt = T; mood = 'happy'; moodT = 9; squash = 1; got = mode === 'level' ? starsNow() : 0; pop('All in!', 0, g.B.y1 + 2.2, 1.05, '#ffd23f'); for (const x of [-1.6, 0, 1.6]) burst(x, g.B.y1 + 1, ['#ffd23f', '#fff', '#f0503c'][Math.round(x / 1.6) + 1], got > 2 ? 30 : 16, got > 2 ? 7.5 : 6); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .24, .26, 'triangle', i * .09)); buzz([20, 40, 20, 40, 60]); finish(); }
    if (e.type === 'over') { overAt = T; samDir = e.x > 0 ? -1 : 1; culprit = e.kind; mood = 'dead'; shake = calm ? 0 : .8; hiss(420, .6, .3, .9, 0, 120); tone(120, 40, .3, .8); [392, 370, 349, 262].forEach((f, i) => tone(f, f * (i === 3 ? .8 : .98), i === 3 ? .6 : .2, .2, 'triangle', .35 + i * .2)); buzz([80, 40, 120]); burst(e.x, .2, '#fff', 14, 4); finish(); }
    if (e.type === 'new' && mode === 'solo' && store.freshSeen !== e.kind.id && KINDS.indexOf(e.kind) >= 8 && !(store.met || (store.met = {}))[e.kind.id]) { store.met[e.kind.id] = 1; hint(`New trash: ${e.kind.name}!`, 3); }
  }
  let before = 0, whistle = null, was = [], got = 0, again3 = false;
  function finish() { // record the run at once, show the panel a moment later
    before = store.best; const n = g.count, added = n - startCount;
    if (mode === 'title') return; endRun(g.won ? 'won' : 'lost'); store.plays++; was = goals().sort((a, b) => a[0] - b[0]);
    if (mode === 'level') { const front = lv === store.level; again3 = !front; store.tries = front ? store.fails + 1 : 0; if (g.won) store.stars[lv] = Math.max(store.stars[lv] || 0, got); if (front) { if (g.won) { store.level = lv + 1; store.fails = 0; } else store.fails++; } }
    if (mode === 'solo') { store.runs = store.runs.concat(n).slice(-10); store.day = { d: today(), n: Math.max(dayBest(), n) }; }
    if (mode === 'daily') { const s = store.streak; store.streak = { d: today(), n: s && gapDays(s.d) <= 2 && gapDays(s.d) > 0 ? s.n + 1 : 1 }; } // one missed day is forgiven
    const had = unlocked(); store.total += added;
    if (mode === 'solo') store.best = Math.max(store.best, n);
    if (mode === 'daily') store.daily = { d: today(), n, chain: g.bestChain, pushes: g.pushes };
    for (let i = had; i < unlocked(); i++) store.fresh.push(i);
    save(); hint(''); banner();
  }
  function panel() {
    shown = true; panelAt = T; $('hud').hidden = true; const n = g.count, things = q => `${q} thing${q === 1 ? '' : 's'}`; let t = things(n), m = '';
    if (mode === 'level') { const left = g.left.filter(q => !q.used).length + 1; t = g.won ? `Level ${lv} done` : 'You take it out'; m = g.won ? (store.tries === 1 ? 'All in, first try.' : store.tries ? `All in, on try ${store.tries}.` : 'All in.') + (got === 3 ? ' And neat, too!' : help ? '' : ' Keep the pile lower for more stars.') : left <= 3 ? `So close: ${things(left)} from done.` : `${things(left)} still to go.`; }
    else if (mode === 'pass') { t = `${TEAM[lastBy][0]} takes it out`; m = `The pile fell at ${things(n)}.`; }
    else if (mode === 'pile') { t = `You added ${n - startCount}`; m = `The pile fell at ${things(n)}.`; }
    else if (mode === 'daily') m = `That was today's pile.${store.streak.n > 1 ? ` ${store.streak.n} days running.` : ''} A new one lands at midnight.`;
    else if (n > before) m = before ? `New best. The old one was ${before}.` : 'Your first pile. Now beat it.';
    else if (n === before) m = 'You matched your best. One more would have done it.';
    else { const miss = was.find(q => q[0] >= n) || [before, 'Best'], over = was.filter(q => q[0] < n).pop(); m = over ? `Better than ${over[1] === 'Your usual' ? 'your usual' : "today's best"}, ${over[0]}. ${before - n} short of your best.` : `${miss[0] - n + 1} more would have beaten ${miss[1] === 'Your usual' ? 'your usual' : miss[1] === 'Best' ? 'your best' : "today's best"}, ${miss[0]}.`; }
    if (mode !== 'daily' && !g.won) m += ` Blame the ${culprit.name}.`; $('ot').textContent = t; $('om').textContent = m; $('stars').hidden = mode !== 'level' || !g.won; $('stars').innerHTML = three(got); $('again').textContent = mode === 'level' ? g.won ? `Level ${lv + 1}` : 'Try again' : mode === 'daily' ? 'Play on' : 'Again';
    const u = unlocked(), fresh = store.fresh.length ? KINDS[store.fresh[store.fresh.length - 1]] : null, nx = KINDS[u];
    $('prog').hidden = mode === 'pass' || (mode !== 'level' && !fresh && !nx);
    if (mode === 'level' && again3) { const cv = $('pc'), x = cv.getContext('2d'); cv.width = 104; cv.height = 92; x.translate(52, 50); x.scale(1, -1); A.star(x, 0, 0, 40, '#ffd23f', 6); $('pt').textContent = `${sumStars()} of ${N * 3} stars`; $('bar').firstElementChild.style.width = sumStars() / N / 3 * 100 + '%'; }
    else if (mode === 'level') { const done = (store.level - 1) % 10 || (g.won ? 10 : 0), c2 = ROOMS[room(store.level + (done === 10 ? 0 : 10))], cv = $('pc'), x = cv.getContext('2d'); cv.width = 104; cv.height = 92; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = c2[(i + j) % 2]; x.fillRect(i * 26, j * 23, 26, 23); } x.strokeStyle = A.INK; x.lineWidth = 6; x.strokeRect(3, 3, 98, 86); $('pt').textContent = done === 10 ? `New kitchen! ${news(store.level)}` : `${10 - done} more level${done === 9 ? '' : 's'} to a new kitchen`; $('bar').firstElementChild.style.width = done * 10 + '%'; }
    else if (!$('prog').hidden) { icon($('pc'), fresh || nx, 52, 46); const to = UNLOCK[u - 8], from = u > 8 ? UNLOCK[u - 9] : 0; $('pt').textContent = fresh ? `Unlocked: ${fresh.name}. It turns up next game.` : `${to - store.total} more to unlock: ${nx.name}`; $('bar').firstElementChild.style.width = (fresh ? 100 : (store.total - from) / (to - from) * 100) + '%'; }
    $('acts').hidden = mode === 'level' && !g.won; $('send').hidden = !g.snap; $('retry').hidden = mode !== 'level' || got === 3; $('send').textContent = 'Send this pile'; $('copy').textContent = 'Copy result'; $('over').hidden = false; panelTop = Math.max(H * .3, $('over').offsetTop - 26);
  }
  async function clip(btn, text) {
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { } a.remove(); }
    btn.textContent = ok ? 'Copied!' : 'Copy blocked'; ev('share', { b: btn.id, m: mode, ok: ok ? 1 : 0, n: g.count });
  }

  // ---------- input ----------
  const toX = px => (px - W / 2) / S;
  function drop() { if (!g || g.over || mode === 'title') return; if (g.drop(aim)) { run.d.push([KINDS.indexOf(g.bodies[g.bodies.length - 1].getUserData().k), Math.round(aim * 100), Math.round((T - heldAt) * 10), Math.round(g.top * 10)].join()); hadHeld = null; lastBy = turn; dropped++; tone(520, 300, .09, .16, 'triangle'); if (dropped === (mode === 'level' ? 1 : 2) && !hintUntil && mode !== 'pile') hint(''); if (dropped === 1 && mode === 'pile') hint(''); if (dropped === 6 && mode !== 'level') once('swap', 'Tap the next thing to swap it.', 4); if (mode === 'solo' && !beaten && store.best && g.count > store.best) { beaten = true; pop('New best!', 0, g.holdY() + .9, .8, '#ffd23f'); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .18, .22, 'triangle', i * .08)); burst(0, g.holdY(), '#ffd23f', 22, 5); } if (mode === 'solo' && !beaten) for (const q of goals()) if (g.count > q[0] && q[0] < store.best && !passed.includes(q[1])) { passed.push(q[1]); pop(q[1] === 'Your usual' ? 'Above your usual!' : "Today's best!", 0, g.holdY() + .9, .55, '#ffd23f'); tone(784, 1047, .2, .2, 'triangle'); } if (players > 1) { turn = (turn + 1) % players; banner(); } const el = $('num'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); hud(); } }
  cv.addEventListener('pointerdown', e => { wake(); if (mode === 'title') { if (!$('pick').hidden || !$('map').hidden) return; begin($('play').dataset.m); } if (g.over) return; down = true; usedKeys = false; try { cv.setPointerCapture(e.pointerId); } catch (x) { } aim = g.clampX(toX(e.clientX)); });
  cv.addEventListener('pointermove', e => { if (mode !== 'title' && !g.over && (down || e.pointerType === 'mouse')) { aim = g.clampX(toX(e.clientX)); usedKeys = false; } });
  cv.addEventListener('pointerup', e => { if (!down) return; down = false; aim = g.clampX(toX(e.clientX)); drop(); });
  cv.addEventListener('pointercancel', () => { down = false; });
  const on = (id, f) => $(id).addEventListener('click', e => { wake(); f(e); });
  const push = () => { if (g.push()) hud(); }, swap = () => { if (g.swap()) { run.swaps++; paintNext(); tone(440, 660, .09, .15, 'triangle'); } };
  on('retry', () => begin('level', { lv })); on('redo', () => begin('level', { lv })); on('levels', map); on('mapback', () => { $('map').hidden = true; $('title').hidden = false; });
  on('push', push); on('next', swap); on('play', () => begin($('play').dataset.m)); on('other', () => begin($('other').dataset.m)); on('home', () => begin('title')); on('menu', () => { ev('tap', { b: 'menu' }); begin('title'); });
  on('stats', () => { TRACK.set(!TRACK.on); front(); $('lead').textContent = TRACK.on ? 'On: device type, country, taps and scores, under a random number. No name, no exact place.' : 'Off. Nothing is counted or sent.'; });
  on('snd', () => { store.mute = !store.mute; ev('tap', { b: store.mute ? 'mute' : 'unmute' }); if (out) out.gain.value = store.mute ? 0 : .5; save(); mutes(); });
  const mutes = () => { $('wav').style.display = store.mute ? 'none' : ''; $('snd').setAttribute('aria-pressed', store.mute); };
  on('daily', () => { if (store.daily && store.daily.d === today()) { $('lead').textContent = `Today's pile: ${store.daily.n} things. One try a day, back at midnight.`; return; } begin('daily'); });
  on('pass', () => { $('title').hidden = true; $('pick').hidden = false; }); on('back', () => { $('pick').hidden = true; $('title').hidden = false; });
  document.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => { wake(); begin('pass', { players: +b.dataset.n }); }));
  on('again', () => mode === 'level' ? begin('level', { lv: g.won ? lv + 1 : lv }) : mode === 'pass' ? begin('pass', { players }) : begin('solo'));
  on('send', e => { const n = parseInt(g.snap.slice(0, 3), 36); clip(e.target, `I left the trash at ${n} things. Your turn. ${PAGE}#pile-${g.snap}`); });
  on('copy', e => clip(e.target, mode === 'level' ? `I got all of level ${lv} in the bin${store.tries === 1 ? ' first try' : store.tries ? ` on try ${store.tries}` : ''}, ${got} of 3 stars. Your turn. ${PAGE}` : mode === 'daily' ? `Not My Turn, today's pile: ${g.count} things, best run of ${g.bestChain} crushes. ${PAGE}` : `I got ${g.count} things on one bin before it was my turn. ${PAGE}`));
  addEventListener('keydown', e => {
    if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; if (mode === 'title' || !g) return; wake();
    if (g.over) { if (shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); $('again').click(); } return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { aim = g.clampX(aim + (e.key === 'ArrowLeft' ? -.18 : .18)); usedKeys = true; e.preventDefault(); }
    if ((e.key === ' ' || e.key === 'ArrowDown') && !e.repeat) { drop(); e.preventDefault(); } if (e.key === 's' || e.key === 'ArrowUp') swap(); if (e.key === 'p') push();
  });

  // ---------- frame ----------
  function size() { W = innerWidth; H = innerHeight; dpr = Math.min(2.5, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; }
  addEventListener('resize', () => { size(); if (mode === 'title') front(); if (g && mode === 'level') { const el = $('mess'); trayH = el.offsetHeight + (innerHeight - el.getBoundingClientRect().bottom); $('hud').style.setProperty('--tray', trayH + 'px'); } }); size();
  function landing(x, hw) { let y = 0; for (const o of [-hw * .7, 0, hw * .7]) g.world.rayCast({ x: x + o, y: g.holdY() - .6 }, { x: x + o, y: 0 }, (f, p, n, fr) => { const u = f.getBody().getUserData(); if (u.k && !u.hit) return -1; y = Math.max(y, p.y); return fr; }); return y; }
  function update(dt) {
    T += dt; const slow = g.falling && !g.over ? .3 : 1; acc += Math.min(.05, dt) * slow;
    while (acc >= 1 / 60) { g.step(1 / 60); acc -= 1 / 60; const ev = g.events.splice(0); ev.forEach(handle); if (ev.length) hud(); }
    if (run.on) { run.f++; if (dt > .034) run.slow++; } if (g.held && g.held !== hadHeld) { heldAt = Math.max(heldAt, T); if (g.left) { hadHeld = g.held; marks(); } }
    if (g.next && g.held !== hadHeld) { hadHeld = g.held; paintNext(); }
    if (mode === 'title') { // the bin plays itself behind the title
      demoT -= dt; if (demoT <= 0 && g.held && !g.over) { let b = 0, by = 1e9; for (let x = -1.3; x <= 1.3; x += .26) { const y = landing(x, g.held.k.w) + Math.abs(x) * .3 + Math.random() * .5; if (y < by) { by = y; b = x; } } aim = b; demoT = 1.15; if (g.canPush() && g.top > 4.4) g.push(); else g.drop(b); }
      if (g.over && T - overAt > 1.6) begin('title');
    } else if (!shown && ((g.over && T - overAt > 1.05) || (g.won && T - wonAt > 1.15))) panel();
    if (hintUntil && T > hintUntil) hint('');
    if (moodT > 0 && (moodT -= dt) <= 0 && mood === 'happy') mood = ''; squash *= Math.exp(-dt * 9); shake *= Math.exp(-dt * 7); glove = Math.max(0, glove - dt * 2.4);
    if (g.over && mode !== 'title' && T - overAt > .35) samK = Math.min(1, samK + dt * 3.4);
    const f = g.falling && g.falling.getPosition ? g.falling.getPosition() : null, tx = f ? [f.x, f.y] : g.held ? [aim, g.holdY()] : [0, 5]; look[0] += (tx[0] - look[0]) * Math.min(1, dt * 14); look[1] += (tx[1] - look[1]) * Math.min(1, dt * 14);
    for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 14 * dt; b.a += dt * 8; } bits = bits.filter(b => b.t > 0); for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 1.1);
    const want = Math.max(10.2, g.holdY() + 4.3); viewH += (want - viewH) * Math.min(1, dt * 4); S = Math.min(W / 6.3, (trayH ? H - trayH - 14 : H * .88) / (viewH * .88));
  }
  function render() {
    const floorY = H * (mode === 'title' ? titleY : (g.over || g.won) && shown ? panelTop / H : trayH ? (H - trayH - 14) / H : .88), sx = (Math.random() - .5) * shake * 16, sy = (Math.random() - .5) * shake * 16; camY += (floorY - camY) * (camY ? .12 : 1);
    c.setTransform(dpr * S, 0, 0, -dpr * S, dpr * (W / 2 + sx), dpr * (camY + sy)); c.lineJoin = c.lineCap = 'round'; const hx = W / 2 / S + .5, top = camY / S + .5, rm = ROOMS[mode === 'title' ? room(store.level) : mode === 'level' ? room(lv) : room(store.level)];
    A.kitchen(c, -hx, hx, -(H - camY) / S - .5, top, mode === 'title', rm);
    if (mode === 'level' && !shown && def(lv).s) for (const [i, n] of help ? [[1, 2]] : [[1, 2], [0, 3]]) { const y = def(lv).s[i], ok = g.top <= y, x = Math.min(hx - .72, 3.5); c.save(); c.globalAlpha = ok ? 1 : .35; c.setLineDash([.1, .16]); A.line(c, [[g.B.top + .3, y], [x - (n - 1) * .27 - .26, y]], '#fffaf0', .06); c.setLineDash([]); for (let k = 0; k < n; k++) A.star(c, x + (k - n + 1) * .27, y, .16, ok ? '#ffd23f' : '#cbbfd6', .045); c.restore(); }
    const panic = g.over ? 0 : g.falling ? 1 : Math.min(1, Math.max(0, (g.top - g.B.y1 - .9) / 3.2) * .7 + (g.worst || 0) * .6);
    c.fillStyle = 'rgba(35,26,46,.22)'; c.beginPath(); c.ellipse(.15, -.08, 2.3, .2, 0, 0, 7); c.fill();
    if (g.held && !g.over && !g.falling && mode !== 'title') { const y = landing(aim, g.held.k.w), y1 = g.holdY() - .9; c.save(); c.setLineDash([.12, .2]); c.lineWidth = .07; c.strokeStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(aim, y1); c.lineTo(aim, y); c.stroke(); c.restore(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(aim, y + .03, g.held.k.w * .8, .09, 0, 0, 7); c.fill(); }
    const paint = b => { const u = b.getUserData(), p = b.getPosition(); c.save(); c.translate(p.x, p.y); c.rotate(b.getAngle()); if (u.die) { const k = Math.max(.4, (u.die - g.time) / .11); c.scale(1.15 - k * .15, k); } if (u.k === CUBE) { const age = Math.min(1, (g.time - u.born) / .16); c.scale(1.5 - age * .5, 1.5 - age * .5); A.cube(c, u.from >= 0 ? A.TINT[KINDS[u.from].id] : 0); } else A.draw[u.k.id](c); c.restore(); };
    const inside = [], above = []; for (const b of g.bodies) (b.getPosition().y < g.B.y1 - .1 && Math.abs(b.getPosition().x) < g.B.top + .05 ? inside : above).push(b);
    A.binBack(c, g.B); inside.forEach(paint); A.bin(c, g.B, panic, g.over ? 'dead' : mood, look, T, squash); above.forEach(paint);
    if (g.held && !g.over && !g.falling && g.wait <= 0 && mode !== 'title') { c.save(); c.translate(aim, g.holdY() + Math.sin(T * 4) * .05); c.rotate(g.held.a); A.draw[g.held.k.id](c); c.restore(); }
    if (glove > 0) { const y = g.B.y1 + .9 + Math.max(0, glove - .7) * 14; c.save(); c.translate(0, y); c.globalAlpha = Math.min(1, glove * 3); c.beginPath(); c.roundRect(-1.35, -.25, 2.7, 1.5, .5); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = .1; c.strokeStyle = A.INK; c.stroke(); for (const x of [-.67, 0, .67]) A.line(c, [[x, -.2], [x, .4]], A.INK, .08); c.beginPath(); c.roundRect(-.85, 1.2, 1.7, .5, .15); c.fillStyle = '#ef4338'; c.fill(); c.stroke(); c.fillStyle = '#fffaf0'; c.fillRect(-.65, 1.72, 1.3, 9); A.line(c, [[-.65, 1.72], [-.65, 10]], A.INK, .1); A.line(c, [[.65, 1.72], [.65, 10]], A.INK, .1); c.restore(); }
    for (const b of bits) { c.save(); c.globalAlpha = Math.min(1, b.t * 2); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = b.c; c.fillRect(-b.r, -b.r, b.r * 2, b.r * 2); c.restore(); }
    for (const p of pops) { const k = Math.min(1, p.t * 7), a = Math.min(1, (1.1 - p.t) * 3); c.save(); c.globalAlpha = a; c.translate(Math.max(-hx + 1.9, Math.min(hx - 1.9, p.x)), p.y + p.t * .9); c.scale(k, -k); c.font = `${p.size}px "Titan One",sans-serif`; c.textAlign = 'center'; c.lineWidth = p.size * .3; c.strokeStyle = A.INK; c.strokeText(p.s, 0, 0); c.fillStyle = p.c; c.fillText(p.s, 0, 0); c.restore(); }
    if (samK > 0 && mode !== 'title') A.sam(c, Math.min(hx - 1.4, 3.3), 1 - (1 - samK) ** 3, T, mode === 'pass' ? 'Not me!' : 'Your turn.', samDir);
  }
  function frame(t) { const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; update(dt); render(); requestAnimationFrame(frame); }

  // ---------- start ----------
  function fromLink() { const m = /^#pile-([0-9a-z]+)$/.exec(location.hash), p = m && unpack(m[1]); if (!p) return false; begin('pile', p); return true; }
  addEventListener('hashchange', fromLink);
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ mode, pile: g && !g.over && mode !== 'title' && mode !== 'pass' && mode !== 'level' ? pack(g) : '' }));
  if (window.TRACK) TRACK.where(() => ({ at: mode === 'title' ? 'title' : shown ? g.won ? 'won' : 'lost' : g.count === startCount ? 'before first drop' : 'mid-run', m: mode, lv: mode === 'level' ? lv : 0, n: g && mode !== 'title' ? g.count - startCount : 0 }));
  function start(d) { mutes(); $('om').textContent = ''; if (d && d.pile && d.mode === 'solo') { begin('solo', unpack(d.pile) || {}); startCount = g.count; } else if (!fromLink()) begin('title'); requestAnimationFrame(frame); }
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  window.nmt = { heap, run, get lv() { return lv; }, get trayH() { return trayH; }, get g() { return g; }, get mode() { return mode; }, get S() { return S; }, store, begin, update, render, landing, aim: x => { aim = g.clampX(x); }, drop, push, swap, panel };
}
