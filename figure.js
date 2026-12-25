// Draws the 3D figure with WebGL: solves the joints from poses.js, builds a body around them and lights it.
const Figure = (() => {
  const RAD = Math.PI / 180;
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => add(a, b, -1), mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const perp = (a, axis) => { let p = add(a, axis, -dot(a, axis)); if (len(p) < .02) p = cross(axis, Math.abs(axis[1]) < .9 ? [0, 1, 0] : [1, 0, 0]); return norm(p); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  // Skeleton
  const THIGH = 42, SHIN = 40, ARM = 28, FORE = 25;
  function frame([p, r, y]) {
    const c = Math.cos, s = Math.sin, P = p * RAD, R = r * RAD, Y = y * RAD;
    const turn = ([a, b, d]) => { [a, d] = [a * c(Y) - d * s(Y), a * s(Y) + d * c(Y)]; [b, d] = [b * c(R) - d * s(R), b * s(R) + d * c(R)]; return [a * c(P) + b * s(P), b * c(P) - a * s(P), d]; };
    return { f: turn([1, 0, 0]), u: turn([0, 1, 0]), r: turn([0, 0, 1]) };
  }
  function bend(root, target, l1, l2, pole) {
    const d = sub(target, root), D = clamp(len(d), Math.abs(l1 - l2) + 3, l1 + l2 - .05), w = norm(d), a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), side = perp(pole, w);
    return { mid: add(add(root, w, a), side, Math.sqrt(Math.max(0, l1 * l1 - a * a))), end: add(root, w, D), side };
  }
  // Works out every joint. When a limb is given as a function, its numbers are written into `out` so poses can be blended.
  function joints(p, out = {}) {
    const lo = p.lo || p.pel, hi = p.hi || lo, hd = p.head || hi, F = { pel: frame(p.pel), lo: frame(lo), hi: frame(hi), head: frame(hd) }, j = { F, hip: p.hip };
    Object.assign(out, { hip: p.hip, pel: p.pel, lo, hi, head: hd });
    const get = k => out[k] = typeof p[k] === 'function' ? p[k](j) : p[k];
    const leg = (k, s) => {
      j[k + 'p'] = add(p.hip, F.pel.r, 9 * s);
      const [at, pole, toe] = get(k), b = bend(j[k + 'p'], at, THIGH, SHIN, pole);
      j[k + 'k'] = b.mid; j[k + 'a'] = b.end;
      const shin = norm(sub(b.end, b.mid)), t = norm(toe), kf = perp(b.side, shin);
      j[k + 'front'] = b.side; j[k + 'kf'] = kf; j[k + 'toe'] = t;
      j[k + 'sole'] = norm(add(mul(shin, dot(t, kf)), kf, -dot(t, shin)));
      if (len(perp(j[k + 'sole'], t)) > 0) j[k + 'sole'] = perp(j[k + 'sole'], t);
    };
    leg('L', -1); leg('R', 1);
    j.mid = add(p.hip, F.lo.u, 22); j.neck = add(j.mid, F.hi.u, 26); j.head = add(add(j.neck, F.head.u, 20), F.head.f, 2.5);
    const shoulder = (k, s) => { j[k + 's'] = add(add(j.neck, F.hi.r, 17 * s), F.hi.u, -3); };
    shoulder('L', -1); shoulder('R', 1);
    const arm = (k, leg, s) => {
      const a = get(k), rest = j[leg + 's'], d = norm(sub(a[0], rest)), up = Math.max(0, dot(d, F.hi.u)), fw = dot(d, F.hi.f);
      const root = j[k + 's'] = add(add(rest, F.hi.u, up * 7), F.hi.f, fw * 4), b = bend(root, a[0], ARM, FORE, a[1]);
      j[k + 'e'] = b.mid; j[k + 'h'] = b.end; j[k + 'dir'] = norm(a[2] || sub(b.end, b.mid)); j[k + 'n'] = perp(a[3] || [0, 1, 0], j[k + 'dir']); j[k + 'side'] = b.side;
    };
    arm('B', 'R', 1); arm('A', 'L', -1);
    return j;
  }
  const plain = p => { const out = {}; joints(p, out); out.wall = p.wall; out.chair = p.chair ? 1 : 0; return out; };
  const blendLimb = (a, b, t) => [0, 1, 2, 3].map(i => i === 3 && !a[3] && !b[3] ? undefined : lerp(a[i] || [0, 1, 0], b[i] || [0, 1, 0], t));
  const blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : { ...b, ...Object.fromEntries(['hip', 'pel', 'lo', 'hi', 'head'].map(k => [k, lerp(a[k], b[k], t)])), ...Object.fromEntries(['L', 'R', 'A', 'B'].map(k => [k, blendLimb(a[k], b[k], t)])) };
  // The other side of a stretch is a true mirror image: left and right swap.
  const mz = v => v && [v[0], v[1], -v[2]], ma = v => [v[0], -v[1], -v[2]], ml = l => l.map(mz);
  const mirror = p => ({ ...p, hip: mz(p.hip), pel: ma(p.pel), lo: ma(p.lo), hi: ma(p.hi), head: ma(p.head), L: ml(p.R), R: ml(p.L), A: ml(p.B), B: ml(p.A) });
  const swap = f => f.map(z => z.replace(/[LR]$/, c => c === 'L' ? 'R' : 'L'));
  const cache = {};
  function stretch(id, flip) {
    return cache[id + !!flip] ||= (() => {
      const p = POSES[id], m = flip ? mirror : v => v, to = m(plain(p)), from = m(plain({ ...STARTS[p.from], wall: p.wall, chair: p.chair }));
      return { id, to, from, alt: p.alt && m(plain(p.alt)), crop: !!p.crop, feel: flip ? swap(p.feel) : p.feel, az: flip ? 180 - p.cam[0] : p.cam[0], el: p.cam[1] };
    })();
  }

  // Body mesh. Vertices are position, normal, colour.
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const C = { skin: hex('#d08a66'), top: hex('#ffffff'), legs: hex('#6d45a8'), hair: hex('#3a1a4a'), dark: hex('#2b1238'), hot: hex('#ff3b1f'), chair: hex('#2f8f8a') };
  const MAXV = 12000, data = new Float32Array(MAXV * 9), index = new Uint16Array(MAXV * 6), SEG = 16;
  let nv = 0, ni = 0;
  function vert(p, n, c, h) {
    const o = nv++ * 9, k = C.hot;
    data[o] = p[0]; data[o + 1] = p[1]; data[o + 2] = p[2]; data[o + 3] = n[0]; data[o + 4] = n[1]; data[o + 5] = n[2];
    for (let i = 0; i < 3; i++) data[o + 6 + i] = c[i] + (k[i] - c[i]) * h;
  }
  // A tube through rings { c: centre, u, v: axes with u x v along the tube, a, b: radii, col }, closed at both ends.
  function tube(rings, heat) {
    const start = nv, n = rings.length, P = rings.map(r => Array.from({ length: SEG }, (_, s) => { const t = s / SEG * 2 * Math.PI; return add(add(r.c, r.u, Math.cos(t) * r.a), r.v, Math.sin(t) * r.b); }));
    const w0 = norm(sub(rings[0].c, rings[1].c)), w1 = norm(sub(rings[n - 1].c, rings[n - 2].c));
    for (let i = 0; i < n; i++) for (let s = 0; s <= SEG; s++) {
      const q = s % SEG, p = P[i][q]; let m;
      if (i === 0) m = w0; else if (i === n - 1) m = w1;
      else { m = cross(sub(P[i][(q + 1) % SEG], P[i][(q + SEG - 1) % SEG]), sub(P[i + 1][q], P[i - 1][q])); m = norm(m); }
      vert(p, m, rings[i].col, heat ? heat(p, m, i / (n - 1)) : 0);
    }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < SEG; s++) { const a = start + i * (SEG + 1) + s, b = a + SEG + 1; index[ni++] = a; index[ni++] = a + 1; index[ni++] = b; index[ni++] = a + 1; index[ni++] = b + 1; index[ni++] = b; }
  }
  // A rounded limb from a to b. wide and thick scale it across `side` and at right angles to that.
  function limb(a, b, ra, rb, col, { side = [0, 0, 1], wide = 1, thick = 1, bulge = 0, at = .4, heat } = {}) {
    const w = norm(sub(b, a)), u = perp(side, w), v = cross(w, u), L = len(sub(b, a)), rings = [], ring = (t, r) => rings.push({ c: add(a, w, t), u, v, a: Math.max(.05, r) * wide, b: Math.max(.05, r) * thick, col });
    for (const t of [90, 65, 40, 18]) ring(-ra * Math.sin(t * RAD), ra * Math.cos(t * RAD));
    for (let i = 0; i <= 6; i++) { const t = i / 6; ring(L * t, ra + (rb - ra) * t + bulge * Math.exp(-((t - at) ** 2) / .05)); }
    for (const t of [18, 40, 65, 90]) ring(L + rb * Math.sin(t * RAD), rb * Math.cos(t * RAD));
    tube(rings, heat);
  }
  const ball = (c, r, col, u = [0, 1, 0], tall = 1, side, wide = 1) => limb(add(c, u, -r * (tall - 1) - .01), add(c, u, r * (tall - 1) + .01), r, r, col, { side, wide });
  function box(x0, x1, y0, y1, z0, z1, col) {
    const f = (o, a, b) => { const n = norm(cross(a, b)), s = nv; for (const [i, k] of [[0, 0], [1, 0], [1, 1], [0, 1]]) vert(add(add(o, a, i), b, k), n, col, 0); index.set([s, s + 1, s + 2, s, s + 2, s + 3], ni); ni += 6; };
    const X = [x1 - x0, 0, 0], Y = [0, y1 - y0, 0], Z = [0, 0, z1 - z0];
    f([x0, y0, z1], X, Y); f([x1, y0, z0], mul(X, -1), Y); f([x1, y0, z1], mul(Z, -1), Y); f([x0, y0, z0], Z, Y); f([x0, y1, z1], X, mul(Z, -1)); f([x0, y0, z0], X, Z);
  }
  const curve = (p, t) => { // Catmull-Rom through p
    const n = p.length - 1, x = clamp(t, 0, .9999) * n, i = Math.floor(x), f = x - i, g = k => p[clamp(k, 0, n)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    return b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * f + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * f * f + (3 * v - a[k] - 3 * c[k] + d[k]) * f ** 3));
  };
  function body(j, feel, glow, puff) {
    nv = ni = 0;
    const F = j.F, on = k => feel.includes(k) ? glow : 0;
    // Patches that cover several parts are measured by distance, so they line up where the parts meet.
    const patch = (c, r) => q => 1 - smooth(r * .45, r, len(sub(q, c))), spot = { L: patch(add(add(j.hip, F.pel.r, -9), F.pel.f, -9), 19), R: patch(add(add(j.hip, F.pel.r, 9), F.pel.f, -9), 19) }, cap = { L: patch(j.As, 21), R: patch(j.Bs, 21) };
    // Torso: one smooth tube from the pelvis to the neck, so a rounded back looks round.
    const R = -11, spine = [add(j.hip, F.pel.u, R), j.hip, j.mid, add(j.mid, F.hi.u, 14), add(j.neck, F.hi.u, -2), add(j.neck, F.hi.u, 5)];
    const fr = [F.pel.r, F.pel.r, F.lo.r, F.hi.r, F.hi.r, F.hi.r], wide = [9, 16.5, 13, 16, 13.5, 4.5], deep = [7, 11, 9, 11, 8, 4.5], N = 26, rings = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curve(spine, t), w = norm(sub(curve(spine, Math.min(1, t + .02)), curve(spine, Math.max(0, t - .02)))), u = perp(curve(fr, t), w), e = i === 0 || i === N ? .02 : i === 1 ? .72 : 1, br = 1 + puff * smooth(.35, .6, t) * (1 - smooth(.75, .95, t));
      rings.push({ c, u, v: cross(w, u), a: curve(wide.map(v => [v]), t)[0] * e * (1 + (br - 1) * .5), b: curve(deep.map(v => [v]), t)[0] * e * br, col: t < .3 ? C.legs : C.top });
    }
    tube(rings, feel.length ? (p, n, t) => {
      const T = F[t < .3 ? 'pel' : t < .5 ? 'lo' : 'hi'], b = -dot(n, T.f), r = dot(n, T.r), rear = smooth(.15, .7, b), fore = smooth(.2, .75, -b);
      return Math.max(on('back') * rear * smooth(.2, .32, t) * (1 - smooth(.8, .92, t)), on('lowback') * rear * smooth(.18, .28, t) * (1 - smooth(.42, .56, t)), on('belly') * fore * smooth(.15, .28, t) * (1 - smooth(.45, .6, t)),
        on('chest') * fore * smooth(.5, .6, t) * (1 - smooth(.78, .9, t)), on('sideL') * smooth(.35, .8, -r) * smooth(.18, .3, t) * (1 - smooth(.68, .8, t)), on('sideR') * smooth(.35, .8, r) * smooth(.18, .3, t) * (1 - smooth(.68, .8, t)),
        on('gluL') * spot.L(p), on('gluR') * spot.R(p), on('shoL') * cap.L(p), on('shoR') * cap.R(p),
        on('hipL') * fore * smooth(0, .4, -r) * (1 - smooth(.2, .34, t)), on('hipR') * fore * smooth(0, .4, r) * (1 - smooth(.2, .34, t)));
    } : null);
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const p = j[k + 'p'], kn = j[k + 'k'], a = j[k + 'a'], ft = j[k + 'front'], kf = j[k + 'kf'], th = norm(sub(kn, p)), out = mul(F.pel.r, s);
      const inner = perp(mul(out, -1), th), g = on('glu' + k), hamH = on('ham' + k), quadH = on('quad' + k), innH = on('inn' + k), hipH = on('hip' + k), calfH = on('calf' + k);
      limb(add(add(j.hip, F.pel.r, 7 * s), F.pel.f, -3.5), add(add(p, th, 4), F.pel.f, -3), 9.5, 9, C.legs, { heat: g ? q => g * spot[k](q) : null });
      limb(p, kn, 9.2, 6, C.legs, { side: cross(th, ft), bulge: .8, heat: (q, n, t) => Math.max(hamH * smooth(-.1, .5, -dot(n, ft)) * smooth(.1, .3, t), quadH * smooth(-.1, .5, dot(n, ft)) * smooth(.1, .3, t), innH * smooth(-.1, .5, dot(n, inner)) * smooth(.05, .2, t) * (1 - smooth(.7, .92, t)), hipH * smooth(-.1, .5, dot(n, ft)) * (1 - smooth(.45, .7, t)), g * spot[k](q)) });
      limb(kn, a, 5.9, 3.6, C.legs, { side: cross(norm(sub(a, kn)), kf), bulge: 1.3, at: .28, heat: calfH ? (q, n, t) => calfH * smooth(-.2, .5, -dot(n, kf)) * smooth(.15, .3, t) * (1 - smooth(.7, .9, t)) : null });
      const toe = j[k + 'toe'], sole = j[k + 'sole'], sd = cross(toe, sole);
      limb(add(add(a, sole, 3.6), toe, -3), add(add(a, sole, 5), toe, 13), 4, 2.9, C.skin, { side: sd, wide: 1.25, bulge: .5, at: .7 });
    }
    for (const [k, l, s] of [['A', 'L', -1], ['B', 'R', 1]]) {
      const sh = j[k + 's'], e = j[k + 'e'], h = j[k + 'h'], up = norm(sub(e, sh)), sho = on('sho' + l), tri = on('arm' + l), foH = on('fore' + l);
      const hs = sho ? q => sho * cap[l](q) : tri ? (q, n) => tri * smooth(-.3, .4, dot(n, perp(j[k + 'side'], up))) * smooth(5, 12, len(sub(q, sh))) * (1 - smooth(22, 29, len(sub(q, sh)))) : null;
      limb(add(j.neck, F.hi.r, 6 * s), sh, 6, 6.2, C.top, { heat: hs && sho ? hs : null });
      limb(sh, add(sh, up, 13), 6.3, 5.6, C.top, { heat: hs });
      limb(sh, e, 5, 4, C.skin, { bulge: .4, heat: hs });
      limb(e, h, 4, 2.7, C.skin, { bulge: .7, at: .25, heat: foH ? (q, n, t) => foH * smooth(.05, .2, t) : null });
      const d = j[k + 'dir'], n = j[k + 'n'], sd = cross(d, n), th = add(mul(F.hi.f, 1), [0, .8, 0]), ts = dot(th, sd) < 0 ? -1 : 1;
      limb(add(h, d, 1), add(h, d, 14), 3, 2, C.skin, { side: sd, wide: 1.35, thick: .75, bulge: .7, at: .4, heat: foH ? (q, m, t) => foH * .8 * (1 - t) : null });
      limb(add(h, d, 3), add(add(h, d, 8), sd, 5.5 * ts), 1.7, 1.3, C.skin);
    }
    const H = F.head, nk = add(j.neck, F.hi.u, 2), nL = on('neckL'), nR = on('neckR');
    limb(nk, add(j.head, H.u, -6), 5, 4.7, C.skin, { heat: nL || nR ? (q, n) => Math.max(nL * smooth(-.1, .5, -dot(n, F.hi.r)), nR * smooth(-.1, .5, dot(n, F.hi.r))) : null });
    ball(j.head, 9.6, C.skin, H.u, 1.14, H.r, .95);
    ball(add(add(j.head, H.f, -2.1), H.u, 2.2), 10.1, C.hair, H.u, 1.1, H.r, 1);
    ball(add(add(j.head, H.f, -5), H.u, 14.5), 4.6, C.hair, H.u);
    limb(add(add(j.head, H.f, 9), H.u, -.5), add(add(j.head, H.f, 10.4), H.u, -2.2), 1.2, 1.5, C.skin);
    for (const s of [-1, 1]) { ball(add(add(add(j.head, H.f, 8.1), H.r, 3.5 * s), H.u, .6), 1.15, C.dark, H.u, 1.2); ball(add(add(j.head, H.r, 9 * s), H.u, -1), 2, C.skin, H.u, 1.3); }
    return { nv, ni };
  }

  // Camera: aims at the body and backs off until all of it fits.
  function camera(j, az, el, aspect, crop, chair, wall) {
    const a = az * RAD, e = el * RAD, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], r = norm(cross([0, 1, 0], d)), u = cross(d, r), T = Math.tan(12 * RAD), pts = [];
    const put = (p, m) => pts.push([dot(p, r), dot(p, u), dot(p, d), m]);
    put(j.head, 13); put(add(j.head, j.F.head.u, 13), 6); put(j.neck, 9); put(j.mid, 11);
    for (const k of 'AB') { put(j[k + 's'], 7); put(j[k + 'e'], 6); put(add(j[k + 'h'], j[k + 'dir'], 12), 4); put(j[k + 'h'], 5); }
    if (!crop) { put(j.hip, 14); for (const k of 'LR') { put(j[k + 'k'], 8); put(j[k + 'a'], 8); put(add(j[k + 'a'], j[k + 'toe'], 14), 4); } }
    if (chair) { put([-22, 92, 0], 20); put([-20, 0, 20], 3); }
    if (wall) put([wall + 4, 60, 0], 8);
    if (!crop && !chair) { for (const q of [j.La, j.Ra, j.Ah, j.Bh, j.head]) if (q[1] < 30) for (const z of [-24, 24]) put([q[0] + Math.sign(q[0] - j.hip[0]) * 8, 0, z], 1); }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y, , m] of pts) { x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); y0 = Math.min(y0, y - m); y1 = Math.max(y1, y + m); }
    if (!crop) y0 -= 3;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let D = 0;
    for (const [x, y, z, m] of pts) D = Math.max(D, z + (Math.abs(x - cx) + m) / (T * aspect), z + (Math.abs(y - cy) + m) / T);
    return { d, r, u, cx, cy, D: D * 1.03, T };
  }
  function matrix(c, aspect) {
    const f = 1 / c.T, n = 20, m = 3000, A = (m + n) / (n - m), B = 2 * m * n / (n - m), { r, u, d } = c, ex = -c.cx, ey = -c.cy, ez = -c.D, X = f / aspect;
    return [r[0] * X, u[0] * f, d[0] * A, -d[0], r[1] * X, u[1] * f, d[1] * A, -d[1], r[2] * X, u[2] * f, d[2] * A, -d[2], ex * X, ey * f, ez * A + B, -ez];
  }

  // WebGL: one shared surface, copied into each picture.
  let gl, surface, prog, loc, vb, ib;
  const VS = 'attribute vec3 p,n,c;uniform mat4 m;uniform vec4 k;uniform vec2 px;varying vec3 vn,vc;void main(){vn=n;vc=c;vec3 q=p;if(k.x>1.5){q=vec3(p.x-p.y*.22,.15,p.z-p.y*.12);}gl_Position=m*vec4(q,1.);if(k.x>.5&&k.x<1.5){vec2 o=(m*vec4(n,0.)).xy;o/=max(length(o/px),1e-4);gl_Position.xy+=o*gl_Position.w;}}';
  const FS = 'precision highp float;varying vec3 vn,vc;uniform vec4 k,col;uniform vec3 l,e;void main(){if(k.x>.5){gl_FragColor=vec4(col.rgb*col.a,col.a);return;}vec3 n=normalize(vn);float d=dot(n,l);float s=.62+.24*smoothstep(-.25,.15,d)+.14*smoothstep(.2,.75,d);s*=.86+.14*smoothstep(0.,.55,dot(n,e));vec3 c=mix(vc*s,vc*s*vec3(.93,.86,1.),1.-s);gl_FragColor=vec4(c,1.);}';
  function setup() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    loc = Object.fromEntries(['m', 'k', 'px', 'col', 'l', 'e'].map(k => [k, gl.getUniformLocation(prog, k)]));
    vb = gl.createBuffer(); ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index.byteLength, gl.DYNAMIC_DRAW);
    ['p', 'n', 'c'].forEach((k, i) => { const a = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, i * 12); });
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function ready() {
    if (surface) return gl && !gl.isContextLost();
    surface = document.createElement('canvas'); surface.width = surface.height = 512;
    gl = surface.getContext('webgl', { alpha: true, antialias: true, stencil: true, premultipliedAlpha: true });
    if (!gl) return false;
    setup();
    surface.addEventListener('webglcontextlost', e => e.preventDefault());
    surface.addEventListener('webglcontextrestored', () => { setup(); paintAll(); });
    return true;
  }
  const send = (from, count) => { gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, nv * 9)); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, index.subarray(0, ni)); };
  // Draws pose p into a canvas on the page.
  function draw(cv, p, { az, el, feel, crop, glow = .9, puff = 0 }) {
    if (!ready()) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    if (surface.width < w) surface.width = w; if (surface.height < h) surface.height = h;
    const j = joints(p), asp = w / h, cam = camera(j, az, el, asp, crop, p.chair, p.wall);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.uniformMatrix4fv(loc.m, false, matrix(cam, asp)); gl.uniform3fv(loc.e, cam.d); gl.uniform3fv(loc.l, norm(add(add(mul(cam.u, 1), cam.r, -.55), cam.d, .75)));
    const mode = (k, c = [0, 0, 0, 1]) => { gl.uniform4f(loc.k, k, 0, 0, 0); gl.uniform4fv(loc.col, c); }, line = Math.max(1.6, h * .0042);
    gl.uniform2f(loc.px, 2 * line / w, 2 * line / h);
    // Mat and wall, see-through, without touching depth
    nv = ni = 0;
    if (!p.chair) {
      let a = 1e9, b = -1e9, c = 26;
      for (const q of [j.La, j.Ra, j.Lk, j.Rk, j.hip, j.head, j.Ah, j.Bh]) if (q[1] < 40) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.max(c, Math.min(34, Math.abs(q[2]) + 10)); }
      const m = (a + b) / 2, l = Math.max(40, (b - a) / 2 + 20);
      let e = m + l; if (p.wall) e = Math.min(e, p.wall); box(m - l, e, -1.5, 0, -c, c, C.top);
    }
    const mat = ni;
    if (p.wall) box(p.wall, p.wall + 5, 0, 150, -44, 44, C.top);
    send(); gl.enable(gl.BLEND); gl.depthMask(false);
    if (mat) { mode(3, [1, 1, 1, .5]); mode(1, [1, 1, 1, .5]); gl.uniform2f(loc.px, 1e-6, 1e-6); gl.drawElements(gl.TRIANGLES, mat, gl.UNSIGNED_SHORT, 0); }
    if (p.wall) { mode(1, [.17, .07, .22, .22]); gl.uniform2f(loc.px, 1e-6, 1e-6); gl.drawElements(gl.TRIANGLES, ni - mat, gl.UNSIGNED_SHORT, mat * 2); }
    gl.uniform2f(loc.px, 2 * line / w, 2 * line / h);
    body(j, feel, glow, puff);
    if (p.chair) { box(-21, 21, 42, 46, -21, 21, C.chair); box(-24, -20, 42, 92, -21, 21, C.chair); for (const x of [-22, 17]) for (const z of [-20, 16]) box(x, x + 4, 0, 42, z, z + 4, C.chair); }
    send();
    // Shadow, once per pixel
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.disable(gl.CULL_FACE);
    mode(2, [.17, .07, .22, .26]); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.depthMask(true);
    // Outline, then the body
    gl.cullFace(gl.FRONT); mode(1, [.17, .07, .22, 1]); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
    gl.cullFace(gl.BACK); mode(0); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
    const c2 = cv.getContext('2d'); c2.clearRect(0, 0, w, h); c2.drawImage(surface, 0, surface.height - h, w, h, 0, 0, w, h);
  }

  // Still pictures: <canvas data-fig="id">
  function paintAll(root = document) { for (const cv of root.querySelectorAll('canvas[data-fig]')) { const s = stretch(cv.dataset.fig); draw(cv, s.to, s); } }

  // A moving figure: start position, into the stretch, then a slow sway. Drag to turn it.
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
  class Mover {
    constructor(cv, { loop = false, still = false } = {}) {
      Object.assign(this, { cv, loop, still, turn: 0, tilt: 0, now: null });
      let last = null;
      cv.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch {} });
      cv.addEventListener('pointermove', e => { if (!last) return; this.turn -= (e.clientX - last[0]) * .6; this.tilt = clamp(this.tilt + (e.clientY - last[1]) * .3, -12, 60); last = [e.clientX, e.clientY]; this.dragged = true; });
      for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { last = null; });
    }
    set(id, flip) {
      this.s = stretch(id, flip); this.t0 = performance.now(); this.a = this.now || this.s.from; this.first = !this.now;
      this.view0 = this.view || [this.s.az, this.s.el]; this.turn0 = this.turn; this.tilt0 = this.tilt; this.turn = this.tilt = 0;
    }
    frame(now, moving = true) {
      const s = this.s, D1 = this.first ? 500 : 800, D2 = 1500; let t = now - this.t0;
      if (this.loop && !s.alt && !this.still) t %= 7600;
      let p = s.to, k = 1;
      if (!this.still) {
        if (t < D1) { p = blend(this.a, s.from, ease(clamp(t / D1, 0, 1))); k = 0; }
        else if (t < D1 + D2) { k = ease((t - D1) / D2); p = blend(s.from, s.to, k); }
        else if (this.loop && !s.alt && t > 6200) { k = 1 - ease((t - 6200) / 1400); p = blend(s.from, s.to, k); this.a = s.from; }
        else if (s.alt) p = blend(s.to, s.alt, (1 - Math.cos((t - D1 - D2) / 1500)) / 2);
      }
      this.now = p;
      const v = this.still ? 1 : ease(clamp((now - this.t0) / 1500, 0, 1)), sway = this.still || !moving ? this.sway || 0 : this.sway = 13 * Math.sin((now - this.t0) / 3200) * v;
      this.view = [this.view0[0] + this.turn0 + (s.az - this.view0[0] - this.turn0) * v, this.view0[1] + this.tilt0 + (s.el - this.view0[1] - this.tilt0) * v];
      const breath = this.still ? 0 : Math.sin(now / 1400);
      draw(this.cv, p, { az: this.view[0] + sway + this.turn, el: clamp(this.view[1] + this.tilt, -4, 75), feel: s.feel, crop: s.crop, glow: k * (.82 + .18 * breath), puff: .045 * breath });
    }
  }
  return { paintAll, Mover, stretch, joints, draw };
})();
const figure = id => `<canvas class="fig" data-fig="${id}" aria-hidden="true"></canvas>`;
