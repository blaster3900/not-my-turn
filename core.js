// Not My Turn: rules and physics. No drawing here, so bots can play it headless.
(function (root) {
  const TAU = Math.PI * 2;
  const box = (w, h, x = 0, y = 0, c = 0) => c
    ? { p: [[x - w / 2 + c, y - h / 2], [x + w / 2 - c, y - h / 2], [x + w / 2, y - h / 2 + c], [x + w / 2, y + h / 2 - c], [x + w / 2 - c, y + h / 2], [x - w / 2 + c, y + h / 2], [x - w / 2, y + h / 2 - c], [x - w / 2, y - h / 2 + c]] }
    : { p: [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]] };
  const ring = (r0, r1, a0, a1, n) => Array.from({ length: n }, (_, i) => {
    const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, P = (r, t) => [Math.cos(t) * r, Math.sin(t) * r + .5];
    return { p: [P(r0, a), P(r1, a), P(r1, b), P(r0, b)] };
  });

  // w = half width used for aiming. tilt = how crooked it may arrive.
  const KINDS = [
    { id: 'can', name: 'soda can', w: .36, tilt: .25, fr: .45, d: 1, f: [box(.72, 1.08, 0, 0, .1)] },
    { id: 'cup', name: 'coffee cup', w: .45, tilt: .25, fr: .5, d: .8, f: [{ p: [[-.31, -.55], [.31, -.55], [.45, .55], [-.45, .55]] }] },
    { id: 'paper', name: 'paper ball', w: .44, tilt: 3, fr: .7, d: .7, f: [{ p: [0, 1, 2, 3, 4, 5, 6].map(i => [Math.cos(i / 7 * TAU) * .45, Math.sin(i / 7 * TAU) * .45]) }] },
    { id: 'milk', name: 'milk carton', w: .43, tilt: .2, fr: .5, d: .9, f: [{ p: [[-.43, -.72], [.43, -.72], [.43, .32], [.2, .72], [-.2, .72], [-.43, .32]] }] },
    { id: 'pizza', name: 'pizza box', w: 1.1, tilt: .12, fr: .6, d: .7, f: [box(2.2, .34, 0, 0, .05)] },
    { id: 'banana', name: 'banana peel', w: .75, tilt: .3, fr: .08, d: .8, f: [{ p: [[-.2, .1], [.2, .1], [.13, .55], [-.13, .55]] }, { p: [[-.2, .1], [-.05, .3], [-.5, .12], [-.78, -.32], [-.6, -.36]] }, { p: [[.2, .1], [.6, -.36], [.78, -.32], [.5, .12], [.05, .3]] }, { p: [[-.16, .14], [-.1, -.42], [.1, -.42], [.16, .14]] }] },
    { id: 'bottle', name: 'bottle', w: .33, tilt: .25, fr: .3, d: 1.1, f: [box(.66, 1.05, 0, -.3, .08), { p: [[-.33, .2], [.33, .2], [.13, .5], [-.13, .5]] }, box(.26, .5, 0, .72)] },
    { id: 'fish', name: 'fish skeleton', w: 1, tilt: .4, fr: .4, d: .7, f: [{ p: [[-1, 0], [-.72, -.3], [-.42, -.24], [-.42, .24], [-.72, .3]] }, box(1.1, .16, .1, 0), { p: [[.55, 0], [.95, -.34], [.85, 0], [.95, .34]].slice(0, 3) }, { p: [[.55, 0], [.85, 0], [.95, .34]] }] },
    { id: 'boot', name: 'old boot', w: .65, tilt: .3, fr: .7, d: 1.2, f: [box(.62, 1.2, -.3, .2, .06), { p: [[-.61, -.72], [.68, -.72], [.72, -.45], [.45, -.2], [-.61, -.12]] }] },
    { id: 'duck', name: 'rubber duck', w: .6, tilt: .3, fr: .55, d: .6, f: [{ p: [[-.4, -.45], [.35, -.45], [.6, -.15], [.5, .12], [-.4, .12], [-.68, .18], [-.62, -.2]] }, { c: [.22, .3, .32] }] },
    { id: 'rind', name: 'melon rind', w: .95, tilt: .25, fr: .4, d: 1, f: ring(.68, .95, -Math.PI, 0, 6) },
    { id: 'plunger', name: 'plunger', w: .42, tilt: .5, fr: .6, d: .8, f: [box(.15, 1.4, 0, .35), { p: [[-.42, -.8], [.42, -.8], [.3, -.42], [.1, -.32], [-.1, -.32], [-.3, -.42]] }] },
    { id: 'cone', name: 'traffic cone', w: .62, tilt: .2, fr: .6, d: .9, f: [box(1.24, .17, 0, -.62), { p: [[-.42, -.54], [.42, -.54], [.1, .72], [-.1, .72]] }] },
    { id: 'telly', name: 'old TV', w: .85, tilt: .15, fr: .6, d: 1.1, f: [box(1.7, 1.35, 0, 0, .14)] },
    { id: 'ball', name: 'football', w: .52, tilt: 3, fr: .5, d: .5, re: .5, f: [{ c: [0, 0, .52] }] },
    { id: 'teddy', name: 'teddy bear', w: .58, tilt: .3, fr: 1, d: .6, f: [{ c: [0, -.3, .5] }, { c: [0, .42, .4] }, { c: [-.34, .72, .15] }, { c: [.34, .72, .15] }] },
    { id: 'cactus', name: 'cactus', w: .62, tilt: .2, fr: .9, d: 1, f: [{ p: [[-.32, -.85], [.32, -.85], [.44, -.3], [-.44, -.3]] }, box(.4, 1.15, 0, .27, .12), box(.4, .2, .36, .12), box(.2, .5, .52, .35, .06)] },
    { id: 'pan', name: 'frying pan', w: 1.08, tilt: .2, fr: .4, d: 1.1, f: [{ p: [[-1, -.14], [.04, -.14], [.18, .16], [-1.12, .16]] }, box(.98, .14, .62, .08, .04)] },
    { id: 'skate', name: 'skateboard', w: 1.05, tilt: .12, fr: .12, d: .8, f: [box(1.6, .15, 0, .1), { p: [[-.8, .025], [-.8, .175], [-1.05, .34], [-1.09, .22]] }, { p: [[.8, .025], [1.09, .22], [1.05, .34], [.8, .175]] }, { c: [-.55, -.11, .16] }, { c: [.55, -.11, .16] }] },
    { id: 'brolly', name: 'umbrella', w: 1.1, tilt: .15, fr: .45, d: .35, f: [{ p: [[-1.1, .2], [1.1, .2], [.82, .62], [.3, .86], [-.3, .86], [-.82, .62]] }, box(.1, 1.1, 0, -.35), box(.34, .1, .12, -.92)] },
  ];
  const CUBE = { id: 'cube', name: 'crushed cube', w: .25, tilt: 0, fr: .6, d: 1, f: [box(.5, .5, 0, 0, .05)] };
  const BIN = { top: 1.85, bottom: 1.5, y0: .3, y1: 2.5, wall: .16 };
  const BINS = [BIN, { top: 1.5, bottom: 1.3, y0: .3, y1: 3.1, wall: .16 }, { top: 2.2, bottom: 1.95, y0: .3, y1: 1.75, wall: .16 }]; // the usual one, a tall one, a low one
  const RULES = {
    gravity: 24, cooldown: .5, startKinds: 5, addAt: [10, 22, 36, 52, 70, 90, 112, 135, 160, 180, 200, 220, 240, 260, 280],
    pushCost: 3, pushDepth: 1.2,
  };

  function mulberry(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  function create(opt) {
    const pl = opt.planck, B = BINS[opt.bin || 0], R = Object.assign({ aim: B.top - .15 }, RULES, opt.rules), FS = R.grip || 1, rng = mulberry(opt.seed >>> 0);
    const pool = (opt.pool || KINDS.map((_, i) => i).slice(0, opt.level ? 14 : 99)).slice(), order = []; // a level never draws from the pool, but 14 keeps the angles its trash arrives at as they were measured
    const take = list => { const i = list[Math.floor(rng() * list.length)]; order.push(i); pool.splice(pool.indexOf(i), 1); };
    for (const q of opt.pile || []) if (q.i >= 0 && !order.includes(q.i)) { order.push(q.i); if (pool.includes(q.i)) pool.splice(pool.indexOf(q.i), 1); }
    for (const i of opt.fresh || []) if (pool.includes(i)) take([i]);
    for (let n = 0; n < 2; n++) { const easy = pool.filter(i => i < 5); if (easy.length) take(easy); }
    while (pool.length) take(pool);
    const maxKinds = order.length;
    const world = new pl.World({ gravity: { x: 0, y: -R.gravity } });
    const V = a => a.map(q => ({ x: q[0], y: q[1] }));
    const floor = world.createBody();
    floor.createFixture({ shape: new pl.Box(40, .5, { x: 0, y: -.5 }, 0), friction: .8 });
    floor.setUserData({ floor: true });
    const bin = world.createBody(), t = B.wall;
    const wall = pts => bin.createFixture({ shape: new pl.Polygon(V(pts)), friction: .35 });
    wall([[-B.bottom - t, 0], [B.bottom + t, 0], [B.bottom + t, B.y0], [-B.bottom - t, B.y0]]);
    for (const s of [-1, 1]) wall([[s * B.bottom, B.y0 - .1], [s * (B.bottom + t), B.y0 - .1], [s * (B.top + t), B.y1], [s * B.top, B.y1]]);
    bin.setUserData({ bin: true });

    const g = {
      world, B, bodies: [], events: [], count: opt.count || 0, start: opt.count || 0, time: 0, over: false, falling: null,
      left: null, sel: -1, won: false, charge: 0, crushes: 0, chain: 0, bestChain: 0, lastCrush: -9, wait: 0, held: null, next: null, top: B.y0, snap: null, pushes: 0, seen: {},
    };
    let bag = [], calm = 0, hung = 0, rest = 0;
    const emit = (type, o) => g.events.push(Object.assign({ type }, o));
    // a level: a fixed heap of trash. The player picks the order, and wins when all of it is in.
    if (opt.level) g.left = opt.level.map(i => ({ i, k: KINDS[i], a: (rng() * 2 - 1) * KINDS[i].tilt, used: false }));
    g.hold = n => { g.sel = n; g.held = n < 0 ? null : g.left[n]; };
    g.choose = i => {
      if (!g.left || g.over || g.won || g.wait > 0 || !g.held || g.held.i === i) return false;
      const n = g.left.findIndex(q => !q.used && q.i === i); if (n < 0) return false; g.hold(n); emit('choose', { kind: g.held.k }); return true;
    };
    const kindsNow = () => Math.min(maxKinds, R.startKinds + R.addAt.filter(n => g.count >= n).length);
    function draw() {
      if (!bag.length) {
        const n = kindsNow();
        for (let i = 0; i < n; i++) bag.push(order[i], order[i]);
        for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      }
      const i = bag.pop(), k = KINDS[i];
      let a = (rng() * 2 - 1) * k.tilt;
      if (g.count > 14 && rng() < .14) a += (rng() < .5 ? -1 : 1) * Math.PI / 2;
      return { i, k, a };
    }
    function spawn(k, i, x, y, a) {
      const b = world.createBody({ type: 'dynamic', position: { x, y }, angle: a, angularDamping: 1.2, linearDamping: .05 });
      for (const f of k.f) b.createFixture({ shape: f.c ? new pl.Circle({ x: f.c[0], y: f.c[1] }, f.c[2]) : new pl.Polygon(V(f.p)), density: k.d, friction: k.fr * FS, restitution: k.re || .06 });
      const u = { k, i, born: g.time, hit: false, die: 0, mate: null };
      b.setUserData(u); g.bodies.push(b); return b;
    }
    world.on('begin-contact', c => {
      const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody(), ua = a.getUserData(), ub = b.getUserData();
      for (const [me, u, o] of [[a, ua, ub], [b, ub, ua]]) if (u.k) {
        if (o.floor) { if (!g.over) { g.over = true; g.falling = me; emit('over', { kind: u.k, x: me.getPosition().x }); } }
        else if (!u.hit) { u.hit = true; const v = me.getLinearVelocity(); emit('land', { kind: u.k, x: me.getPosition().x, y: me.getPosition().y, v: Math.hypot(v.x, v.y) }); }
      }
    });
    function topOf() {
      let y = B.y0;
      for (const b of g.bodies) { const u = b.getUserData(); if (!u.hit) continue; for (let f = b.getFixtureList(); f; f = f.getNext()) y = Math.max(y, f.getAABB(0).upperBound.y); }
      return y;
    }
    g.holdY = () => Math.max(g.top + 2.3, B.y1 + 2.4);
    g.clampX = x => Math.max(-R.aim, Math.min(R.aim, x));
    g.drop = x => {
      if (g.over || g.won || g.falling || !g.held || g.wait > 0) return false;
      const h = g.held; spawn(h.k, h.i, g.clampX(x), g.holdY(), h.a);
      if (g.left) g.left[g.sel].used = true;
      g.count++; g.held = null; g.wait = R.cooldown; emit('drop', { kind: h.k }); return true;
    };
    g.swap = () => { if (g.left || g.over || g.falling || !g.held || !g.next || R.noSwap) return false; [g.held, g.next] = [g.next, g.held]; emit('swap', { kind: g.held.k }); return true; };
    g.canPush = () => !g.over && !g.won && !g.falling && g.charge >= R.pushCost;
    g.push = () => {
      if (!g.canPush()) return false;
      g.charge = 0; g.pushes++;
      const gone = [];
      g.bodies = g.bodies.filter(b => {
        const u = b.getUserData(), p = b.getPosition();
        if (u.hit && (u.k === CUBE || p.y < B.y0 + R.pushDepth)) { gone.push({ x: p.x, y: p.y, a: b.getAngle(), kind: u.k }); world.destroyBody(b); return false; }
        return true;
      });
      for (const b of g.bodies) { b.setAwake(true); if (b.getUserData().hit) b.setLinearVelocity({ x: 0, y: -7 }); }
      emit('push', { gone }); return true;
    };
    g.step = dt => {
      if (g.left && !g.held && !g.over) { g.wait -= dt; if (g.wait <= 0) { g.wait = 0; g.hold(g.left.findIndex(q => !q.used)); } }
      else if (!g.held && !g.over) { g.wait -= dt; if (g.wait <= 0) { g.held = g.next || draw(); g.next = draw(); for (const q of [g.held]) if (!g.seen[q.k.id]) { g.seen[q.k.id] = 1; emit('new', { kind: q.k }); } } }
      world.step(dt, 8, 4); g.time += dt;
      // same kinds that touch crush into one cube
      if (!g.over) for (let c = world.getContactList(); c; c = c.getNext()) {
        if (!c.isTouching()) continue;
        const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody(), ua = a.getUserData(), ub = b.getUserData();
        if (!ua.k || !ub.k || a === b || ua.k !== ub.k || ua.k === CUBE || ua.die || ub.die) continue;
        ua.die = ub.die = g.time + .11; ua.mate = b; ub.mate = null;
      }
      for (const b of g.bodies.slice()) {
        const u = b.getUserData();
        if (!u.die || g.time < u.die || !u.mate) continue;
        const m = u.mate, p = b.getPosition(), q = m.getPosition(), x = (p.x + q.x) / 2, y = (p.y + q.y) / 2;
        if (g.falling === b || g.falling === m) g.falling = null;
        world.destroyBody(b); world.destroyBody(m); g.bodies = g.bodies.filter(z => z !== b && z !== m);
        const cu = spawn(CUBE, -1, x, y, b.getAngle()).getUserData(); cu.hit = true; cu.from = u.i;
        g.chain = g.time - g.lastCrush < 1.5 ? g.chain + 1 : 1; g.lastCrush = g.time; g.bestChain = Math.max(g.bestChain, g.chain);
        g.crushes++; const was = g.charge; g.charge = Math.min(R.pushCost, g.charge + 1);
        emit('crush', { kind: u.k, x, y, chain: g.chain, ready: was < R.pushCost && g.charge === R.pushCost });
      }
      g.top = topOf();
      let fast = 0; g.worst = 0;
      for (const b of g.bodies) {
        const p = b.getPosition(), v = b.getLinearVelocity(); fast = Math.max(fast, Math.hypot(v.x, v.y));
        if (p.y > B.y1 - .2) g.worst = Math.max(g.worst, Math.min(1, Math.max(0, (Math.abs(p.x) - B.top * .55) / (B.top * .7))));
        if (!g.falling && !g.over && Math.abs(p.x) > B.top + t && p.y < B.y1 - .15 && !(p.y > b.getUserData().hook - .2)) { g.falling = b; hung = 0; emit('fall', { kind: b.getUserData().k }); }
      }
      if (g.falling && !g.over) { // something can catch on the rim and dangle there: saved, until it is knocked lower
        const f = g.falling, p = f.getPosition(), v = f.getLinearVelocity(); hung = Math.hypot(v.x, v.y) < .35 ? hung + dt : 0;
        if (hung > .2 || p.y > B.y1 + .3) { f.getUserData().hook = p.y; g.falling = null; emit('saved', { kind: f.getUserData().k, x: p.x, y: p.y }); }
      }
      calm = fast < .12 ? calm + dt : 0; rest += dt; if (g.held || g.falling || !g.bodies.length) rest = 0;
      if (g.left && !g.won && !g.over && !g.falling && !g.held && g.left.every(q => q.used) && (calm > .45 || rest > 5)) { g.won = true; for (const b of g.bodies) b.setStatic(); emit('won', {}); } // a won pile holds still, so it can never topple into a loss
      if (calm > .3 && !g.left && !g.over && !g.falling && g.bodies.length) g.snap = pack(g);
    };
    if (opt.pile) for (const q of opt.pile) { const cube = q.i < 0; spawn(cube ? CUBE : KINDS[q.i], q.i, q.x, q.y, q.a).getUserData().hit = true; }
    if (opt.charge) g.charge = Math.min(R.pushCost, opt.charge);
    if (g.left) g.hold(0); else { g.held = draw(); g.next = draw(); g.seen[g.held.k.id] = 1; }
    if (opt.pile) g.top = Math.max(B.y0, ...opt.pile.map(q => q.y + .6));
    return g;
  }

  // A pile as plain letters and digits, so it fits in a link: 9 characters per thing.
  const n36 = (v, n) => Math.max(0, Math.min(36 ** n - 1, Math.round(v))).toString(36).padStart(n, '0');
  function pack(g) {
    return n36(g.count, 3) + n36(g.charge, 1) + g.bodies.filter(b => !b.getUserData().die).map(b => { const p = b.getPosition(), u = b.getUserData(), a = ((b.getAngle() % TAU) + TAU) % TAU; return n36(u.i + 1, 1) + n36((p.x + 8) * 2900, 3) + n36(p.y * 1700, 3) + n36(a / TAU * 1295, 2); }).join('');
  }
  function unpack(s) {
    if (!/^[0-9a-z]+$/.test(s || '') || (s.length - 4) % 9 || s.length > 1200) return null;
    const v = (i, n) => parseInt(s.substr(i, n), 36), pile = [];
    for (let i = 4; i < s.length; i += 9) { const k = v(i, 1) - 1, q = { i: k, x: v(i + 1, 3) / 2900 - 8, y: v(i + 4, 3) / 1700, a: v(i + 7, 2) / 1295 * TAU }; if (k >= KINDS.length || Math.abs(q.x) > 4) return null; pile.push(q); }
    return { count: v(0, 3), charge: v(3, 1), pile };
  }
  root.NMT = { create, pack, unpack, KINDS, CUBE, BIN, BINS, RULES, mulberry };
})(typeof globalThis !== 'undefined' ? globalThis : this);
