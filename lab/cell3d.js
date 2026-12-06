// cell3d.js: what the two 3D pictures share. No imports: three.js is passed in, so Node can test the rest.

// ---- light and pairs, drawn from the model's own tables (the numbers on the page come from the same tables)
// which light a photon is (a bin of the sunlight table) and where it stops: 0-2 a front layer, 3 the absorber, 4 the Mo
export function pickPhoton(gen, winD, rnd = Math.random) {
  if (!(gen.Jtot > 0)) return null;
  let u = rnd() * gen.Jtot, k = 0; while (k < gen.bins.length - 1 && (u -= gen.bins[k].J) > 0) k++;
  const bn = gen.bins[k];
  let r = rnd() * bn.J, w = bn.J, x0 = 0, stop = 4, xc = 0;
  for (let j = 0; j < 3 && stop === 4; j++) {
    const ab = w * (1 - bn.keep[j]);
    if (r < ab) { stop = j; xc = x0 + winD[j] * rnd(); } else { r -= ab; w -= ab; x0 += winD[j]; }
  }
  if (stop === 4) for (let j = 0; j < gen.NC; j++) { if (r < bn.cells[j]) { stop = 3; xc = x0 + (j + rnd()) * gen.du; break; } r -= bn.cells[j]; }
  return { bn, stop, xc };
}

// what happens to a pair made at depth xc (cm): collected, or lost (where it ends, and at which defect level)
export function pickFate(Gm, xc, rnd = Math.random) {
  const { m, jn, b } = Gm, xi = b.xi, u = xc - xi;
  let fate, xd = 0, back = false;
  if (rnd() > m.etaC(u)) { fate = 'bulk'; back = rnd() * (1 - m.etaC(u)) < m.etaB(u); xd = back ? b.xEnd : Math.max(xi + b.xp, xc + Math.log(rnd() + 1e-9) * m.Leff); }
  else {
    let r = rnd(); fate = 'sh';
    for (const k of ['coll', 'qnr', 'scr', 'if', 'sh']) { if ((r -= jn[k]) < 0) { fate = k; break; } }
    xd = fate === 'scr' ? xi + rnd() * Math.max(b.xp, 1e-7) : fate === 'qnr' ? Math.min(xc, xi + b.xp * (1 + rnd())) : xi;
  }
  let lvl = -1, rr = rnd();                          // a lost pair ends at a defect level, by its share of the loss
  if (!back) for (let k = 0; k < m.levShare.length; k++) if ((rr -= m.levShare[k]) < 0) { lvl = k; break; }
  return { fate, xd, back, lvl };
}

// ---- the bulb: power delivered (current x voltage) against 25 mW/cm2, a 25%-efficient cell in full sunlight
export const P_FULL = 25;
export const bulbLevel = (JmA, V) => Math.min(1, Math.max(0, JmA) * Math.max(0, V) / P_FULL);

// ---- labels: in priority order, a label is shown only if it overlaps no label already shown and no blocked box
export function declutter(items, blocked = [], pad = 2) {
  const hit = (a, b) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad, shown = [];
  return items.map(it => { if (!it.r || !(it.r.w > 0) || blocked.some(b => hit(it.r, b)) || shown.some(s => hit(it.r, s))) return false; shown.push(it.r); return true; });
}

// ---- a soft round glow, for light, flashes and the bulb
export function glowTexture(THREE) {
  const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const W = 12, D = 2.4, MO = 500e-7;                  // the real cell's slice: width and depth (units), Mo 500 nm

// ---- where the tour's photons stop, in units below the top (1 unit = 150 nm). Green light is absorbed within about 120 nm,
// so the first photon stops inside the electric field; the lost pair is made halfway between the field's edge and the back.
export function tourDepths(b, SX = 1 / 150e-7) {
  const jun = b.xi * SX, fBot = (b.xi + b.xp) * SX, back = b.xEnd * SX;
  return { jun, stop: jun + Math.min(120e-7 * SX, 0.6 * b.xp * SX), fTop: (b.xi - b.xn) * SX, fBot, loss: fBot + 0.5 * (back - fBot), back, mo: back + MO / 2 * SX };
}

// ---- the actual cell, to the energy picture's scale (1 unit = 150 nm): layers top to bottom, a wire and a bulb beside it.
// label(text, kind) comes from the page (HTML labels in the Lab, text sprites in the Explorer); kind: name | note | value
export function makeRealCell(THREE, { SX, label, tag = o => o, col }) {
  const GLASS = 2, NW = 18;                          // glass not to scale; dots on the wire
  const group = new THREE.Group(), stat = new THREE.Group(), labels = new THREE.Group(), v = new THREE.Vector3(), dummy = new THREE.Object3D();
  group.add(stat, labels); group.position.set(0, 4, 0);
  const std = (c, o, x = {}) => new THREE.MeshStandardMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1, roughness: 0.45, metalness: 0.05, ...x });
  const metal = () => std(col.metal, 1, { metalness: 0.85, roughness: 0.3 });
  const wire = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NW);
  wire.frustumCulled = false; wire.count = NW;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.6, 28, 20), std(0xfff3d6, 0.6, { emissive: new THREE.Color(1, 0.72, 0.2), emissiveIntensity: 0 }));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.45, 18), metal());
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE), color: new THREE.Color(1, 0.7, 0.18), transparent: true, depthWrite: false, opacity: 0 }));
  group.add(tag(wire, 'carriers'), tag(bulb, 'carriers', 0.6), tag(cap, 'carriers'), halo);
  let path = null, s0 = 0, lev = 0, H = 14, XE = 8;
  const clear = g => { for (const o of [...g.children]) { g.remove(o); o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } } };
  // edges: depths in cm [0, AZO|i-ZnO, i-ZnO|CdS, CdS|absorber, back of the absorber]; text: { front, cds, abs, mo, glass, sun, bulb }
  function build(edges, text, absCol) {
    clear(stat); clear(labels);
    const yOf = d => -d * SX, xEnd = edges[4], yMo = yOf(xEnd + MO), yGl = yMo - GLASS, yMoMid = (yOf(xEnd) + yMo) / 2;
    H = -yGl; XE = xEnd * SX;
    const slab = (y0, y1, c, o, m) => {
      const g = new THREE.BoxGeometry(W, y0 - y1, D), mesh = tag(new THREE.Mesh(g, m || std(c, o)), 'layers', o); mesh.position.set(0, (y0 + y1) / 2, 0); mesh.renderOrder = -1; stat.add(mesh);   // drawn first: particles show on top
      const e = tag(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: col.ink, transparent: true, opacity: 0.2 })), 'layers', 0.2);
      e.position.copy(mesh.position); stat.add(e);
    };
    slab(0, yOf(edges[1]), col.glass, 0.22); slab(yOf(edges[1]), yOf(edges[2]), col.glass, 0.3); slab(yOf(edges[2]), yOf(edges[3]), col.cds, 0.6);
    slab(yOf(edges[3]), yOf(xEnd), absCol, 0.72); slab(yOf(xEnd), yMo, null, 1, metal()); slab(yMo, yGl, col.glass, 0.3);
    for (const x of [-2.8, 0.6, 4]) { const f = tag(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, D), metal()), 'layers'); f.position.set(x, 0.06, 0); stat.add(f); }   // grid fingers
    const bus = tag(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, D), metal()), 'layers'); bus.position.set(-W / 2 + 0.25, 0.08, 0); stat.add(bus);
    // the wire: from the bus bar on top, out to the bulb, back into the Mo
    const xw = -W / 2 - 1.7, yTop = 1.1, yB = (yTop + yMoMid) / 2, P = [[-W / 2 + 0.25, 0.16], [-W / 2 + 0.25, yTop], [xw, yTop], [xw, yMoMid], [-W / 2, yMoMid]];
    path = new THREE.CurvePath();
    for (let i = 1; i < P.length; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(P[i - 1][0], P[i - 1][1], 0), new THREE.Vector3(P[i][0], P[i][1], 0)));
    stat.add(tag(new THREE.Mesh(new THREE.TubeGeometry(path, 64, 0.04, 8, false), std(col.ink, 0.75)), 'carriers', 0.75));
    api.wireLen = path.getLength(); api.sBulb = (P[1][1] - P[0][1] + P[1][0] - P[2][0] + yTop - yB) / api.wireLen;
    wire.material.color.copy(col.pru); bulb.position.set(xw, yB, 0); cap.position.set(xw, yB - 0.72, 0); halo.position.set(xw, yB, 0.05);
    const put = (t, kind, x, y, cx, cy, pri, z = D / 2) => { const o = label(t, kind); o.center.set(cx, cy); o.position.set(x, y, z); o.userData.pri = pri; labels.add(o); return o; };
    let prev = 1e9;                                  // layer names down the right side, never closer than 0.62 units
    for (const [t, y0, y1] of [[text.front, 0, yOf(edges[2])], [text.cds, yOf(edges[2]), yOf(edges[3])], [text.abs, yOf(edges[3]), yOf(xEnd)], [text.mo, yOf(xEnd), yMo], [text.glass, yMo, yGl]]) {
      const ym = (y0 + y1) / 2, yl = Math.min(ym, prev - 0.62); prev = yl;
      put(t, 'name', W / 2 + 0.45, yl, 0, 0.5, 1);
      labels.add(tag(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(W / 2, ym, D / 2), new THREE.Vector3(W / 2 + 0.4, yl, D / 2)]), new THREE.LineBasicMaterial({ color: col.mute })), 'layers'));
    }
    put(text.sun, 'note', -W / 2 + 0.3, 4.1, 0, 0.5, 1); put(text.bulb, 'value', xw, yB + 0.95, 0.5, 0, 2, 0);
  }
  const at = (u, d, z, out) => out.set(group.position.x + u, group.position.y - d * SX, group.position.z + z);
  function tick(h, JmA, V) {                         // the bulb shows the power; dots run round the wire at a speed set by the current
    lev = api.solo ?? bulbLevel(JmA, V); wire.visible = api.solo == null;
    bulb.material.emissiveIntensity = 2.4 * lev; halo.material.opacity = Math.min(1, 1.15 * lev); halo.scale.setScalar(1.4 + 4 * lev);
    if (!path) return;
    s0 = (s0 + h * 2.4 * Math.max(0, JmA) / 30 / path.getLength()) % 1;
    for (let i = 0; i < NW; i++) { path.getPointAt((s0 + i / NW) % 1, v); dummy.position.copy(v); dummy.updateMatrix(); wire.setMatrixAt(i, dummy.matrix); }
    wire.instanceMatrix.needsUpdate = true;
  }
  function home(C, part = 'all') {                   // framing: the whole stack with the wire and bulb, or ('top') where the light lands
    const top = part === 'top', x0 = -W / 2 - (top ? 0.4 : 2.6), x1 = W / 2 + 4.6, y0 = 4.6, y1 = top ? -XE - 0.8 : -H, tan = Math.tan(THREE.MathUtils.degToRad(C.fov / 2));
    const t = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0).add(group.position);
    const d = 1.06 * Math.max((y0 - y1) / (2 * tan), (x1 - x0) / (2 * tan * C.aspect));
    return [t, t.clone().addScaledVector(new THREE.Vector3(0.22, 0.26, 1).normalize(), d)];
  }
  const api = { group, labels, build, at, tick, home, level: () => lev, wireAt: (s, out) => path.getPointAt(s, out), wireLen: 1, sBulb: 0.5, solo: null };
  return api;
}

// ---- the guided tour: one photon followed through the real cell in seven scenes, a caption beside each event.
// Each scene sets every tour object from its progress k (0-1), so Back and Next jump cleanly; with reduced motion
// a scene shows its telling moment (still) and nothing moves on by itself.
// deps from the page: rc (the real cell), camera C and controls ctl, the figure element, tr, col (colours, read live),
// model() → the model with its bands, tex() → [electron, hole] sign textures, enter(), leave(keep)
export function makeTour(THREE, { rc, C, ctl, fig, tr, col, model, tex, enter, leave }) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, Z = D / 2 - 0.2, TOP = 4.2, u0 = 3, u1 = -0.6;
  const GREEN = new THREE.Color(0x2fd36b), BURST = new THREE.Color(0xe9ffe9), SPARK = new THREE.Color(0xdff0ff);
  const g = new THREE.Group(), glow = glowTexture(THREE), v = new THREE.Vector3();
  g.visible = false; rc.group.add(g);
  const mat = (x = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...x });
  const add = (o, r = 30) => { o.renderOrder = r; g.add(o); return o; };
  const sprite = map => add(new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, alphaTest: 0.02 })), 31);
  const photon = add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mat({ color: GREEN })), 32), pglow = sprite(glow), flash = sprite(glow), e = sprite(null), hl = sprite(null);
  pglow.material.color.copy(GREEN);
  const defect = add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), mat()));
  const field = add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, 1, D + 0.02), mat({ depthTest: true })), 0);
  const arrow = () => {                              // a thick arrow along +y; turned round to point down
    const m = mat(), a = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 10), m), head = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.38, 14), m);
    shaft.renderOrder = head.renderOrder = 30; a.add(shaft, head); g.add(a); return a;
  };
  const up = arrow(), dn = arrow();
  const ez = t => t * t * (3 - 2 * t), seg = (k, a, b) => Math.min(1, Math.max(0, (k - a) / (b - a))), bump = (k, a, b) => Math.sin(Math.PI * seg(k, a, b));
  let K = 1;                                         // the tour's things are drawn K times larger on small pictures, so they stay easy to see
  const show = (o, x, y, s, k = K) => { o.visible = s > 0.005; o.position.set(x, y, Z); o.scale.setScalar(Math.max(s * k, 1e-4)); };
  const ph = (x, y) => { show(photon, x, y, 1); show(pglow, x, y, 1.3); };
  const pair = (xe, ye, xh, yh, s = 1) => { show(e, xe, ye, 0.5 * s); show(hl, xh, yh, 0.5 * s); };
  const fx = (x, y, s, c) => { show(flash, x, y, s); flash.material.color.copy(c); };
  function setArrow(a, x, y0, y1, c, s) {
    a.visible = s > 0.01; if (!a.visible) return;
    const L = Math.abs(y1 - y0), [shaft, head] = a.children;
    a.position.set(x, y0, Z); a.rotation.z = y1 > y0 ? 0 : Math.PI; a.scale.set(K, 1, K);
    shaft.scale.y = Math.max(0.01, L - 0.34); shaft.position.y = shaft.scale.y / 2; head.position.y = L - 0.19;
    shaft.material.color.copy(c); shaft.material.opacity = s;
  }
  // the scenes: camera framing, motion time (s), the still moment for reduced motion, and set(k, T) → the caption's anchor
  // the scenes: camera framing, motion time (s), the still moment for reduced motion, and set(k, T) →
  // [anchor x, anchor y, points the caption should not cover]
  const SC = [
    { cam: 'top', m: 3.2, still: 1, set: k => { ph(u0, TOP * (1 - k)); return [u0, 0, [[u0, TOP], [u0, TOP / 2]]]; } },
    { cam: 'top', m: 2.4, still: 1, set: (k, T) => { ph(u0, -T.jun * k); return [u0, -T.jun / 2, [[u0, 0], [u0, -T.jun]]]; } },
    { cam: 'top', m: 3.4, still: 0.62, set: (k, T) => {
      const o = 0.3 * K;
      if (k < 0.42) ph(u0, -(T.jun + (T.stop - T.jun) * seg(k, 0, 0.4)));
      fx(u0, -T.stop, 1.7 * bump(k, 0.38, 0.8), BURST);
      pair(u0 - o, -T.stop, u0 + o, -T.stop, ez(seg(k, 0.42, 0.56)));
      return [u0, -T.stop, [[u0, -T.jun]]];
    } },
    { cam: 'top', m: 3.6, still: 1, set: (k, T) => {
      const o = 0.3 * K, yf = -(T.fTop + T.fBot) / 2;
      show(field, 0, yf, 1, 1); field.scale.set(1, Math.max(0.05, T.fBot - T.fTop), 1);
      field.material.color.copy(col.sun); field.material.opacity = 0.3 * ez(seg(k, 0, 0.25));
      const a = ez(seg(k, 0.1, 0.3)), qe = ez(seg(k, 0.25, 0.8)), qh = ez(seg(k, 0.25, 1));
      pair(u0 - o, -T.stop + (T.stop - 0.12) * qe, u0 + o, -T.stop - (T.back - 0.2 - T.stop) * qh);
      setArrow(up, u0 - 2.8 * o, -T.stop, -T.stop + 1.3, col.pru, a); setArrow(dn, u0 + 2.8 * o, -T.stop, -T.stop - 1.3, col.car, a);
      return [u0, yf, [[u0, -0.12], [u0, -T.back + 0.2], [u0, -T.stop], [u0 - 2.8 * o, -T.stop + 1.3], [u0 + 2.8 * o, -T.stop - 1.3]]];
    } },
    { cam: 'all', m: 4.6, still: 1, set: (k, T) => {   // along the top to the wire, then round to the bulb
      const o = 0.3 * K, xe = u0 - o, xb = rc.wireAt(0, v).x, la = xe - xb, qb = la + rc.wireLen * rc.sBulb, q = ez(seg(k, 0, 0.9)) * (la + rc.wireLen * (rc.sBulb + 0.05));
      if (q < la) show(e, xe - q, -0.12, 0.5); else { rc.wireAt(Math.min(1, (q - la) / rc.wireLen), v); show(e, v.x, v.y, 0.5); }
      show(hl, u0 + o, -(T.back - 0.2), 0.5);
      const d = q - qb; rc.solo = d < -0.4 ? 0 : d < 0 ? (d + 0.4) / 0.4 : 0.6 + 0.4 * Math.exp(-d / 0.5);
      const top = rc.wireAt(0.12, v).toArray().slice(0, 2); rc.wireAt(rc.sBulb, v);
      return [v.x, v.y, [[xe, -0.12], [(xe + xb) / 2, -0.12], [xb, -0.12], top]];
    } },
    { cam: 'all', m: 4.6, still: 0.9, set: (k, T) => {   // on round the wire into the metal, along it, and up into the hole
      const s0 = rc.sBulb + 0.05, xh = u0 + 0.3 * K, yh = -(T.back - 0.2), lw = rc.wireLen * (1 - s0), x0 = rc.wireAt(1, v).x, lx = xh - x0, ly = T.mo + yh, q = ez(seg(k, 0, 0.85)) * (lw + lx + ly);
      const low = rc.wireAt(0.85, v).toArray().slice(0, 2);
      if (q < lw) rc.wireAt(s0 + q / rc.wireLen, v); else if (q < lw + lx) v.set(x0 + q - lw, -T.mo, 0); else v.set(xh, -T.mo + q - lw - lx, 0);
      const s = 1 - seg(k, 0.85, 0.93);
      pair(v.x, v.y, xh, yh, s); fx(xh, yh, 1.5 * bump(k, 0.84, 1), SPARK);
      rc.solo = k < 0.9 ? 0.65 * (1 - ez(seg(k, 0, 0.35))) : null;   // then the whole loop runs: current
      return [xh, yh, [low, [x0, -T.mo], [(x0 + xh) / 2, -T.mo]]];
    } },
    { cam: 'top', m: 6, still: 0.8, set: (k, T) => {   // a second photon, beyond the field: its pair wanders and a defect catches it
      rc.solo = null;
      const o = 0.3 * K, y0 = -T.loss, xd = u1 + 0.9, yd = y0 - 0.5, q = ez(seg(k, 0.32, 0.76)), w = (1 - q) * K;
      if (k < 0.3) ph(u1, TOP + (y0 - TOP) * k / 0.3);
      if (k < 0.6) fx(u1, y0, 1.3 * bump(k, 0.28, 0.5), BURST); else fx(xd, yd, 1.9 * bump(k, 0.74, 1), col.gold);
      show(defect, xd, yd, ez(seg(k, 0.3, 0.42))); defect.material.color.copy(col.gold);
      const s = ez(seg(k, 0.3, 0.42)) * (1 - seg(k, 0.76, 0.82));
      pair(u1 - o + (xd - u1 + o) * q + 0.35 * w * Math.sin(9 * q), y0 + (yd - y0) * q + 0.3 * w * Math.cos(7 * q + 1),
        u1 + o + (xd - u1 - o) * q + 0.3 * w * Math.sin(8 * q + 2), y0 + (yd - y0) * q - 0.3 * w * Math.sin(6 * q), s);
      return [xd, yd, [[u1, TOP], [u1, TOP / 2], [u1, 0], [u1, y0]]];
    } },
  ];
  // the page's parts: the start button, a caption with a pointer line, and a bar of controls
  fig.insertAdjacentHTML('beforeend', '<svg class="tourln" aria-hidden="true"><line/><circle r="3"/></svg><div class="tourcap" role="status"><b class="n"></b><span class="t"></span></div>'
    + '<div class="tourbar" role="group" data-ta="tour.aria"><button class="tb" data-t="tour.back"></button><button class="tp"></button><button class="tn"></button><button class="tx" data-ta="tour.end">×</button></div>');
  const q$ = s => fig.querySelector(s), btn = q$('.tourbtn'), ln = q$('.tourln'), line = ln.firstChild, dot = ln.lastChild, cap = q$('.tourcap'), bar = q$('.tourbar');
  const [bBack, bPlay, bNext, bEnd] = bar.children;
  let on = false, i = 0, t = 0, paused = false, fly = null, side = '', readT = 0;
  function relabel() {
    const txt = tr(`tour.s.${i}`);
    cap.firstChild.textContent = `${i + 1} / ${SC.length}`; cap.lastChild.textContent = txt;
    readT = 2 + txt.length / (/[぀-ヿ一-鿿]/.test(txt) ? 8 : 15);   // time to read it: Japanese is denser
    bBack.disabled = i === 0; bPlay.hidden = reduce; bPlay.textContent = tr(paused ? 'play' : 'pause');
    bNext.textContent = tr(i === SC.length - 1 ? 'tour.done' : 'tour.next');
  }
  const frame = () => rc.home(C, SC[i].cam);
  function refit() { const [t1, p1] = frame(); ctl.target.copy(t1); C.position.copy(p1); ctl.update(); fly = null; }
  function go(n) {
    i = Math.max(0, Math.min(SC.length - 1, n)); t = 0; relabel();
    if (reduce) refit(); else { const [t1, p1] = frame(); fly = { t: 0, t0: ctl.target.clone(), p0: C.position.clone(), t1, p1 }; }
  }
  function start() {
    if (on || !model()) return;
    on = true; paused = false; side = ''; enter(); fig.classList.add('touring'); g.visible = true; go(0); bNext.focus({ preventScroll: true });
  }
  function end(keep = false) {
    if (!on) return;
    on = false; fly = null; g.visible = false; rc.solo = null; fig.classList.remove('touring'); leave(keep);
    if (!keep) btn.focus({ preventScroll: true });
  }
  const clamp = (x, a, b) => Math.min(Math.max(x, a), Math.max(a, b));
  let ppu = 50;                                      // pixels per unit at the picture's centre, set each frame
  function place(ax, ay, pts) {                      // the caption beside its event, inside the picture, above the bar, off the moving things
    const fw = fig.clientWidth, fh = fig.clientHeight, m = 10, R = 6 + 0.55 * K * ppu, gap = R + 22, bot = bar.offsetTop - 10;   // R: the pointer stops just outside the event
    C.updateMatrixWorld();
    const scr = (x, y) => { v.set(x, y, Z); g.localToWorld(v).project(C); return [(v.x + 1) / 2 * fw, (1 - v.y) / 2 * fh, v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1]; };
    let [px, py, inside] = scr(ax, ay); px = clamp(px, m, fw - m); py = clamp(py, m, bot);
    const keep = [[px, py], ...pts.map(([x, y]) => scr(x, y))];
    cap.style.maxWidth = `${Math.min(330, fw - 2 * m)}px`;
    const w = cap.offsetWidth, h = cap.offsetHeight, cx = clamp(px - w / 2, m, fw - m - w), cy = clamp(py - h / 2, m, bot - h);
    // beside (r, l), just above or below (a, b), or pinned to the picture's top or bottom edge (T, B)
    const at = { r: [px + gap, cy], l: [px - gap - w, cy], a: [cx, py - gap - h], b: [cx, py + gap], T: [cx, m], B: [cx, bot - h] };
    const room = { r: fw - m - px - gap - w, l: px - gap - m - w, a: py - gap - m - h, b: bot - py - gap - h, T: py - gap - m - h, B: bot - py - gap - h };
    const cost = { r: 0, l: 0, a: 2, b: 2, T: 3, B: 3 };
    const rect = sd => [clamp(at[sd][0], m, fw - m - w), clamp(at[sd][1], m, bot - h)];
    const score = sd => { const [x, y] = rect(sd), hit = keep.filter(([qx, qy]) => qx > x - R && qx < x + w + R && qy > y - R && qy < y + h + R).length;
      return (room[sd] >= 0 ? 0 : 100) + 10 * hit + cost[sd] - (sd === side ? 3 : 0) - room[sd] / 1e4; };
    side = Object.keys(at).sort((p, q) => score(p) - score(q))[0];   // the current side wins ties, so the caption stays put
    const [x, y] = rect(side), qx = clamp(px, x, x + w), qy = clamp(py, y, y + h), d = Math.hypot(px - qx, py - qy);
    cap.style.left = `${x}px`; cap.style.top = `${y}px`;
    ln.style.display = inside && d > R + 8 ? '' : 'none';
    const ex = px + (qx - px) * R / Math.max(d, 1), ey = py + (qy - py) * R / Math.max(d, 1);
    for (const [k, val] of [['x1', qx], ['y1', qy], ['x2', ex], ['y2', ey]]) line.setAttribute(k, val.toFixed(1));
    dot.setAttribute('cx', ex.toFixed(1)); dot.setAttribute('cy', ey.toFixed(1));
  }
  function tick(h) {
    if (!on) return;
    const M = model(); if (!M) return;
    if (fly) {
      fly.t = Math.min(1, fly.t + h / 0.9); const q = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      ctl.target.lerpVectors(fly.t0, fly.t1, q); C.position.lerpVectors(fly.p0, fly.p1, q); if (fly.t >= 1) fly = null;
    }
    if (!paused && !reduce) t += h;
    const [te, th] = tex();
    for (const [s, m] of [[e, te], [hl, th]]) if (s.material.map !== m) { s.material.map = m; s.material.needsUpdate = true; }
    for (const o of g.children) o.visible = false;
    rc.solo = 0;                                     // the bulb stays dark until the photon's electron gets there
    ppu = fig.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(C.fov / 2)) * C.position.distanceTo(ctl.target));
    K = Math.min(3, Math.max(1, 26 / (0.5 * ppu)));   // pixels per unit at the picture's centre → the pair at least ~26 px
    const S = SC[i], [ax, ay, pts] = S.set(reduce ? S.still : Math.min(1, t / S.m), tourDepths(M.b));
    place(ax, ay, pts);
    if (!paused && !reduce && i < SC.length - 1 && t >= Math.max(S.m, readT)) go(i + 1);
  }
  bBack.onclick = () => go(i - 1);
  bPlay.onclick = () => { paused = !paused; relabel(); };
  bNext.onclick = () => (i === SC.length - 1 ? end() : go(i + 1));
  bEnd.onclick = () => end();
  document.addEventListener('keydown', ev => { if (on && ev.key === 'Escape') end(); });
  ctl.addEventListener('start', () => { fly = null; });   // the reader turns the picture: stop flying
  btn.hidden = false; btn.onclick = start;
  return { start, end, tick, refit, relabel: () => on && relabel(), active: () => on, scene: () => (on ? i : -1) };
}
