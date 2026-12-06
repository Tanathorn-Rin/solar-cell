// Closed-form model of an AZO / i-ZnO / CdS / absorber / Mo cell, after 03_physics_reference.md:
// abrupt-junction depletion approximation, Beer-Lambert generation, SRH recombination; the J–V curve is the light current minus the three loss currents.
// Pure functions, no DOM: bands(P, V, Vb), generation(P), jv(P); assemble() builds P from 01_presets.js.
// SI constants; lengths in cm, densities in cm^-3, energies in eV, currents in A/cm^2.
import { CONSTANTS } from './01_presets.js';
import { AM15G } from './02_am15g.js';

const { q, kB, eps0: EPS0, h, c } = CONSTANTS;   // eps0 in F/cm
const HC = h * c / q * 1e9;                       // eV nm
const WNM = AM15G.binWidth_nm;
export const BINS = AM15G.lambda_nm.map((lam, k) => ({ lam, E: HC / lam, J: q * AM15G.flux[k] * WNM }));  // A/cm^2 per bin

// ---- guards: clamp, never NaN
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);
const pos = (x, m = 1e-300) => (Number.isFinite(x) && x > m ? x : m);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, fin(x, a)));
const sqrtg = x => Math.sqrt(Number.isFinite(x) && x > 0 ? x : 0);
const lng = x => Math.log(pos(x));
const expc = x => Math.exp(clamp(x, -700, 700));
const em1 = x => Math.expm1(clamp(x, -700, 700));
const kT = P => kB * P.common.T / q;               // eV, and the thermal voltage in V

// ---- spectrum: startup self-test and the AM1.5G ceiling
export function selfTest() {
  const J = 1e3 * BINS.reduce((s, b) => s + b.J, 0);
  return { J, ok: Math.abs(J - 52.06) < 0.01 };
}
// Jsc_max(Eg) in A/cm^2: the reference table of 03 (280-4000 nm) inside 0.80-1.45 eV, else the 300-1400 nm bins.
const CEIL = [[0.80, 54.4], [0.90, 52.1], [0.91, 52.1], [1.00, 48.2], [1.10, 44.2], [1.20, 40.0], [1.30, 35.8], [1.45, 30.8]];
export function ceiling(Eg) {
  if (Eg >= CEIL[0][0] && Eg <= CEIL[CEIL.length - 1][0]) {
    const k = CEIL.findIndex(r => r[0] >= Eg), [e1, j1] = CEIL[Math.max(0, k - 1)], [e2, j2] = CEIL[k];
    return 1e-3 * (e2 > e1 ? j1 + (j2 - j1) * (Eg - e1) / (e2 - e1) : j2);
  }
  const lg = HC / pos(Eg);
  return BINS.reduce((s, b) => s + b.J * clamp((lg - (b.lam - WNM / 2)) / WNM, 0, 1), 0);
}

// ---- vocRad(Eg, T): the radiative (Shockley–Queisser) limit of Voc. AM1.5G in, a T blackbody out of the front only;
// J0,rad = q·2π/(h³c²)·∫Eg..∞ E²e^(−E/kT) dE = q·2π/(h³c²)·kT·e^(−Eg/kT)·(Eg² + 2Eg·kT + 2kT²); the Boltzmann tail is exact to < 0.1 mV here
export function vocRad(Eg, T = 300) {
  const kT = kB * T, E = Eg * q;
  const J0 = q * 2 * Math.PI / (h ** 3 * c ** 2) * kT * Math.exp(-E / kT) * (E * E + 2 * E * kT + 2 * kT * kT) * 1e-4;   // A/cm^2
  return kT / q * Math.log1p(ceiling(Eg) / J0);
}

// ---- parameters from a 01_presets.js entry, with provenance
// prov[path] is 'S' (value from the preset), 'inherited' (a whole layer copied from the CZTS stack, [U]),
// 'unset' (null in the preset: P holds the CZTS value as a stand-in so the page can run) or 'user'.
export const LAYERS = ['azo', 'izno', 'cds', 'abs'];
const KEYS = [['d', 'd', 1e-7], ['Eg', 'Eg', 1], ['chi', 'chi', 1], ['eps', 'eps', 1], ['Nc', 'Nc', 1], ['Nv', 'Nv', 1], ['mu_n', 'mun', 1], ['mu_p', 'mup', 1], ['N', 'N', 1]];
export function assemble(pre, ref, user = {}) {
  const P = { common: { T: CONSTANTS.T, vth: 1e7, Astar: 24 }, op: { V: 0, light: true, X: 1, Rsh: 1e9 } }, prov = {};
  LAYERS.forEach((nm, i) => {
    const l = pre.layers[i], r = ref.layers[i], same = pre !== ref && KEYS.every(([k]) => l[k] === r[k]);
    const o = { name: l.name, type: l.type };
    for (const [k, ik, f] of KEYS) {
      const path = `${nm}.${ik}`;
      if (path in user) { o[ik] = user[path]; prov[path] = 'user'; }
      else if (l[k] == null) { o[ik] = r[k] * f; prov[path] = 'unset'; }
      else { o[ik] = l[k] * f; prov[path] = same ? 'inherited' : 'S'; }
    }
    P[nm] = o;
  });
  const al = 'abs.alpha0';                         // flat absorber alpha above the gap
  if (al in user) { P.abs.alpha0 = user[al]; prov[al] = 'user'; }
  else if (pre.alpha_absorber_cm1 == null) { P.abs.alpha0 = ref.alpha_absorber_cm1; prov[al] = 'unset'; }
  else { P.abs.alpha0 = pre.alpha_absorber_cm1; prov[al] = 'S'; }
  P.abs.grade = user['abs.grade'] ?? 0;            // page control: gap rise from the junction to the back, eV
  const lev = d => ({ species: d.species, Nt: d.Nt, Et: d.Et_aboveVBM, sn: d.sigma_n, sp: d.sigma_p, kind: d.sign });
  if (user.defects) { P.defects = user.defects.map(d => ({ ...d })); P.common.vth = user.vth ?? 1e7; prov.defects = 'user'; }
  else if (pre.bulkDefects?.length) { P.defects = pre.bulkDefects.map(lev); P.common.vth = pre.vth_n ?? 1e7; prov.defects = 'S'; }
  else {                                           // stand-in: the CZTS levels that fit inside this gap
    P.defects = ref.bulkDefects.filter(d => d.Et_aboveVBM < P.abs.Eg).map(lev);
    P.common.vth = ref.vth_n ?? 1e7; prov.defects = 'unset';
  }
  // a level published without an energy (CTS: only its type and lifetime) sits at midgap, the stand-in that keeps the stated lifetime
  P.defects.forEach((d, k) => { if (d.Et == null) { d.Et = P.abs.Eg / 2; prov[`defects.${k}.Et`] = 'unset'; } });
  P.defects.forEach((d, k) => { for (const f of ['Nt', 'Et']) { const p = `defects.${k}.${f}`; if (p in user) { d[f] = user[p]; if (prov[p]) prov[p] = 'user'; } } });
  // CTS gives the interface as a recombination speed S, not a density. Only sigma*vth*N_it enters jv(), so
  // N_it = S/(sigma*vth) with the absorber's sigma reproduces S exactly; the split itself is bookkeeping.
  const S0 = pre.interface?.S_rec_cm_s, s0 = pre.layers[3].sigma_n ?? 1e-15;
  const it = user.iface ?? pre.interfaceDefect ?? (S0 != null ? { Nit: S0 / (s0 * P.common.vth), sn: s0, sp: s0 } : ref.interfaceDefect);
  prov.iface = user.iface ? 'user' : pre.interfaceDefect || S0 != null ? 'S' : 'unset';
  // ponytail: radiative recombination is not modelled (nor in scaps1d_fixed.py); CTS lists B = 1.04e-10 cm3/s.
  P.iface = { Nit: it.Nit ?? it.Nt_cm2, sn: it.sn ?? it.sigma_n, sp: it.sp ?? it.sigma_p };
  if ('iface.Nit' in user) P.iface.Nit = user['iface.Nit'];
  return { P, prov };
}
export const missing = prov => Object.keys(prov).filter(k => prov[k] === 'unset' || prov[k] === 'inherited');

// ---- optics
const alphaWin = (L, E) => (E > L.Eg ? 1e5 * sqrtg(E - L.Eg) : 0);   // SCAPS default law for window/buffer (page assumption)
export const egAt = (a, u) => a.Eg + (a.grade || 0) * clamp(u / a.d, 0, 1);   // absorber gap at depth u (grading in Ec)

// ---- statics: equilibrium densities, work functions, Vbi, band offset (03, section 2)
export function statics(P) {
  const t = kT(P), a = P.abs, b = P.cds;
  const ni2 = a.Nc * a.Nv * expc(-a.Eg / t), ni = sqrtg(ni2);
  const p0 = 0.5 * (a.N + sqrtg(a.N * a.N + 4 * ni2)), n0a = ni2 / pos(p0);   // stable root for the minority density
  const ni2b = b.Nc * b.Nv * expc(-b.Eg / t), n0b = 0.5 * (b.N + sqrtg(b.N * b.N + 4 * ni2b));
  const dp = t * lng(a.Nv / p0), dn = t * lng(b.Nc / n0b);
  const PhiA = a.chi + t * lng(a.Nc / n0a), PhiB = b.chi + t * lng(b.Nc / n0b);
  return { kT: t, ni2, ni, p0, n0a, n0b, dp, dn, PhiA, PhiB, Vbi: PhiA - PhiB, dEc: a.chi - b.chi };
}
// Abrupt heterojunction at terminal bias V. W is clamped to the absorber and the CdS (failure mode 2).
export function depletion(P, S, V) {
  const a = P.abs, b = P.cds, en = b.eps * EPS0, ep = a.eps * EPS0, Vd = Math.max(0, S.Vbi - V);
  let xn = sqrtg(2 * en * ep * a.N * Vd / (q * pos(b.N) * (en * b.N + ep * a.N))), xp = xn * b.N / pos(a.N);
  const clamped = xp > a.d || xn > b.d;
  if (xp > a.d) { xp = a.d; xn = xp * a.N / pos(b.N); }
  if (xn > b.d) { xn = b.d; xp = xn * b.N / pos(a.N); }
  return { Vd, xn, xp, W: xn + xp, Vn: q * b.N * xn * xn / (2 * en), Vp: q * a.N * xp * xp / (2 * ep), Emax: q * a.N * xp / ep, en, ep, clamped };
}

// ---- bands(P, V, Vb): Ec, Ev, defect levels and quasi-Fermi levels along x (cm from the front). Front EF = 0.
export function bands(P, V = 0, Vb = 0) {
  const S = statics(P), D = depletion(P, S, V), a = P.abs, b = P.cds, L = [P.azo, P.izno, P.cds, P.abs];
  const e1 = P.azo.d, e2 = e1 + P.izno.d, xi = e2 + b.d, xEnd = xi + a.d, xp = D.xp, xn = D.xn;
  const psiP = V + S.dp - a.Eg - a.chi, psiN = -(S.dn + b.chi);         // bulk potentials, absorber and CdS
  const psi = x => (x >= xi
    ? psiP + (x - xi < xp ? q * a.N / (2 * D.ep) * (xp - (x - xi)) ** 2 : 0)
    : psiN - (xi - x < xn ? q * b.N / (2 * D.en) * (xn - (xi - x)) ** 2 : 0));
  const field = x => (x >= xi ? (x - xi < xp ? q * a.N * (xp - (x - xi)) / D.ep : 0) : (xi - x < xn ? q * b.N * (xn - (xi - x)) / D.en : 0));
  const chiX = (li, x) => (li === 3 ? a.chi - (a.grade || 0) * clamp((x - xi) / a.d, 0, 1) : L[li].chi);
  const egX = (li, x) => (li === 3 ? egAt(a, x - xi) : L[li].Eg);
  const pts = [];
  const run = (li, x0, x1, n) => { for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, Ec = -psi(x) - chiX(li, x); pts.push({ x, li, Ec, Ev: Ec - egX(li, x) }); } };
  run(0, 0, e1, 8); run(1, e1, e2, 4); run(2, e2, xi, 14);
  run(3, xi, xi + Math.max(xp, 1e-8), 26); run(3, xi + Math.max(xp, 1e-8), xEnd, 18);
  const pAbs = pts.filter(p => p.li === 3);
  // levels in the upper half of the junction gap (CB tails) follow E_c when the gap is graded; the rest sit at E_v + E_t
  const levels = P.defects.map(d => (d.Et > 0 && d.Et < a.Eg ? pAbs.map(p => ({ x: p.x, E: d.Et > a.Eg / 2 ? p.Ec - (a.Eg - d.Et) : p.Ev + d.Et })) : []));
  return { S, D, pts, e1, e2, xi, xEnd, xp, xn, psi, field, levels, EFp: -V, EFnJ: Vb, split: Vb + V,
    EcCdS0: -psi(xi - 1e-12) - b.chi, EcAbs0: -psi(xi) - a.chi, EvAbs0: -psi(xi) - a.chi - a.Eg };
}

// ---- generation(P): Beer-Lambert through the windows, then through the absorber in NC cells (03, section 3)
export function generation(P) {
  const X = P.op.light ? Math.max(0, fin(P.op.X, 0)) : 0, win = [P.azo, P.izno, P.cds], a = P.abs, NC = 60, du = a.d / NC;
  const egC = Array.from({ length: NC }, (_, j) => egAt(a, (j + 0.5) * du));
  const out = { bins: [], NC, du, cellJ: new Float64Array(NC), Jwin: 0, Jabs: 0, Jthru: 0, Jtot: 0, X };
  for (const bn of BINS) {
    const J = bn.J * X, aw = win.map(L => alphaWin(L, bn.E));
    const keep = aw.map((al, j) => expc(-al * win[j].d)), T = keep.reduce((s, k) => s * k, 1);
    const cells = new Float64Array(NC);
    let w = T;
    for (let j = 0; j < NC; j++) {
      const ab = bn.E > egC[j] ? w * (1 - expc(-a.alpha0 * du)) : 0;
      cells[j] = J * ab; out.cellJ[j] += J * ab; w -= ab;
    }
    out.bins.push({ lam: bn.lam, E: bn.E, J, keep, T, cells, thru: J * w });
    out.Jwin += J * (1 - T); out.Jabs += J * (T - w); out.Jthru += J * w; out.Jtot += J;
  }
  out.Jmax = ceiling(a.Eg) * X;                                         // every photon above the junction gap
  out.G = u => out.cellJ[clamp(Math.floor(u / du), 0, NC - 1)] / q / du;   // cm^-3 s^-1 at depth u in the absorber
  return out;
}

// ---- jv(P): recombination, one-diode terminal law, figures of merit (03, section 4)
export function jv(P) {
  const c = P.common, a = P.abs, o = P.op, S = statics(P), t = S.kT, vth = c.vth, Rsh = pos(o.Rsh, 1e-6);
  const D0 = depletion(P, S, 0), gen = generation(P);
  const lev = P.defects.map(d => {
    // n1 uses the junction gap: a level keeps its distance to E_c when grading raises E_c (see bands())
    const taun = 1 / pos(d.sn * vth * d.Nt), taup = 1 / pos(d.sp * vth * d.Nt), Et = clamp(d.Et, 0, a.Eg);
    const n1 = a.Nc * expc(-(a.Eg - Et) / t), p1 = a.Nv * expc(-Et / t), n1s = n1;
    return { taun, taup, n1, p1, n1s, p1s: p1, tauq: taun * (1 + p1 / pos(S.p0)) + taup * n1 / pos(S.p0) };
  });
  const rate = lev.map(l => 1 / l.tauq), rsum = rate.reduce((s, r) => s + r, 0);
  const taueff = rsum > 0 ? 1 / rsum : 1, levShare = rate.map(r => (rsum > 0 ? r / rsum : 0));   // 1 s if no defects
  const Dn = a.mun * t, Ln = sqrtg(Dn * taueff);
  const beta = (a.grade || 0) / pos(a.d) / (2 * t);                     // grading quasi-field / 2Vt, cm^-1
  const r0 = sqrtg(beta * beta + 1 / pos(Ln * Ln)), Leff = Ln * Ln * (r0 + beta);   // up-field collection length 1/(r0 - beta), cancellation-free
  // Collection from depth u: 1 in the field region; beyond it, with z = u - x_p and W = d - x_p, the exact solution for an
  // ohmic back contact (the contact J0dAt assumes): e^{beta z} sinh(r0 (W - z)) / sinh(r0 W). A thick layer gives e^{-z/Leff}.
  // etaB is the chance of reaching the back contact instead, e^{-beta (W - z)} sinh(r0 z) / sinh(r0 W); defects take the rest.
  const W0 = Math.max(1e-7, a.d - D0.xp), sW = -Math.expm1(-2 * r0 * W0);
  const etaC = u => (u <= D0.xp ? 1 : expc(-(r0 - beta) * (u - D0.xp)) * -Math.expm1(-2 * r0 * Math.max(0, W0 - (u - D0.xp))) / pos(sW));
  const etaB = u => (u <= D0.xp ? 0 : expc(-(r0 + beta) * Math.max(0, W0 - (u - D0.xp))) * -Math.expm1(-2 * r0 * (u - D0.xp)) / pos(sW));
  let JL = 0;
  for (let j = 0; j < gen.NC; j++) JL += gen.cellJ[j] * etaC((j + 0.5) * gen.du);
  const dq = Math.max(1e-7, a.d - D0.xp);
  // quasi-neutral diffusion: electrons injected at the depletion edge see the gap there (n0 = ni^2(x_p)/N_A), then
  // drift-diffuse against the grading field toward an ohmic back contact. Exact for a linear grade; without grading
  // it is (D_n/L_n) coth(d_qnr/L_n). Evaluated at each bias, because x_p and so the edge gap move with V.
  const J0dAt = V => {
    const xp = depletion(P, S, V).xp, z = 2 * r0 * Math.max(1e-7, a.d - xp), E = expc(-z);
    return q * a.Nc * a.Nv * expc(-egAt(a, xp) / t) / pos(a.N) * Dn * (1 / pos(Leff) + (r0 + beta) * E) / pos(-Math.expm1(-z));
  };
  // depletion-region SRH: peak rate where n = p = ni e^{V/2kT}, driving force ni^2 expm1(V/kT), times W(V); gap at mid-depletion at this bias
  const Jscr = V => {
    const D = depletion(P, S, V), ni2 = a.Nc * a.Nv * expc(-egAt(a, D.xp / 2) / t), nis = sqrtg(ni2), e2 = expc(V / (2 * t)), drive = ni2 * em1(V / t);
    return q * D.W * lev.reduce((s, l) => s + drive / pos((l.taun + l.taup) * nis * e2 + l.taup * l.n1s + l.taun * l.p1s), 0);
  };
  const Sp = P.iface.sp * vth * P.iface.Nit, Ea = a.Eg + Math.min(0, S.dEc);       // holes are the minority at the inverted interface
  const J0i = q * Sp * a.Nv * expc(-Ea / t);
  const comps = V => ({ d: J0dAt(V) * em1(V / t), s: Jscr(V), i: J0i * em1(V / t) });
  const recSum = V => { const r = comps(V); return r.d + r.s + r.i; };
  let Voc = 0;
  if (JL > 0) {
    let lo = 0, hi = a.Eg + (a.grade || 0) + 0.6;
    for (let k = 0; k < 90; k++) { const m = (lo + hi) / 2; if (JL - recSum(m) - m / Rsh > 0) lo = m; else hi = m; }
    Voc = lo;
  }
  // one-diode summary of the three currents (n_id, J_0), value and slope matched at Voc: shown on the page, not used for the curve
  const Vs = JL > 0 ? Voc : clamp(o.V, 0.3, a.Eg), r = comps(Vs), Itot = r.d + r.s + r.i;
  const nid = clamp(Itot / pos(r.d + r.i + r.s / 2), 1, 2), J0 = pos(Itot * expc(-Vs / (nid * t)));
  // spike: electrons cross dEc by thermionic emission, J = JTE (e^{qVb/kT} - 1); the drop Vb is lost from V
  const JTE = S.dEc > 0 ? c.Astar * c.T * c.T * expc(-S.dEc / t) : Infinity;
  // the J–V curve: light current minus the three loss currents at the junction voltage (a one-diode fit read FF up to 3 points high)
  const fj = Vj => JL - recSum(Vj) - Vj / Rsh;
  const Vtop = Math.max(Voc, 0.3) + 0.4, Vlo = -0.5;
  // fj falls with Vj: tabulate it once on a 1 mV grid and invert by interpolation (bisection only outside the table)
  const NT = Math.ceil((Vtop - Vlo) / 1e-3), TV = new Float64Array(NT + 1), TJ = new Float64Array(NT + 1);
  for (let k = 0; k <= NT; k++) { TV[k] = Vlo + (Vtop - Vlo) * k / NT; TJ[k] = fj(TV[k]); }
  const VjOf = J => {
    if (!(J <= TJ[0] && J >= TJ[NT])) { let lo = Vlo - 2, hi = Vtop + 2; for (let k = 0; k < 70; k++) { const m = (lo + hi) / 2; if (fj(m) > J) lo = m; else hi = m; } return (lo + hi) / 2; }
    let lo = 0, hi = NT;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TJ[m] > J) lo = m; else hi = m; }
    return TV[lo] + (TV[hi] - TV[lo]) * (TJ[lo] - J) / pos(TJ[lo] - TJ[hi], 1e-300);
  };
  const Jhi = fj(Vlo), Jlo = Math.max(fj(Vtop), Number.isFinite(JTE) ? -JTE * (1 - 1e-9) : -Infinity);
  const Js = [0];
  for (let k = 0; k <= 240; k++) Js.push(Jlo + (Jhi - Jlo) * k / 240);
  for (let k = 1; k <= 140; k++) Js.push(Jhi - (Jhi - Jlo) * 10 ** (-k / 14));
  if (Number.isFinite(JTE)) for (let k = 1; k <= 60; k++) Js.push(Jlo + (0 - Jlo) * 10 ** (-k / 6));
  const curve = [], put = (Vj, J) => { const Vb = Number.isFinite(JTE) ? t * Math.log1p(J / JTE) : 0; if (Number.isFinite(Vb)) curve.push({ V: Vj - Vb, J, Vj, Vb }); };
  for (const J of Js) if (J <= Jhi && J >= Jlo) put(J === 0 && JL > 0 ? Voc : VjOf(J), J);
  for (let k = 0; k <= 80; k++) { const Vj = Vlo + (Vtop - Vlo) * k / 80; put(Vj, fj(Vj)); }   // even steps in V as well: where J is nearly flat, steps in J skip whole stretches
  curve.sort((u, v) => u.V - v.V);
  const at = interpAt(curve);
  const Jsc = JL > 0 ? at(0).J : 0;
  let Pmax = 0, Vmp = 0, Jmp = 0;
  if (JL > 0) for (const p of curve) if (p.V >= 0 && p.J > 0 && p.V * p.J > Pmax) { Pmax = p.V * p.J; Vmp = p.V; Jmp = p.J; }
  const Pin = CONSTANTS.Pin * 1e-3 * gen.X;                             // W/cm^2
  const FF = JL > 0 && Voc > 0 && Jsc > 0 ? Pmax / (Voc * Jsc) : 0, eta = Pin > 0 ? Pmax / Pin : 0;
  const shareAtVoc = JL > 0 ? { d: r.d / pos(Itot), s: r.s / pos(Itot), i: r.i / pos(Itot) } : { d: 0, s: 0, i: 0 };
  const junction = V => {                           // fate of a pair that reaches the junction at bias V
    const st = at(V), cc = comps(st.Vj), parts = { qnr: Math.max(0, cc.d), scr: Math.max(0, cc.s), if: Math.max(0, cc.i), sh: Math.max(0, st.Vj / Rsh) };
    const sum = parts.qnr + parts.scr + parts.if + parts.sh, pColl = JL > 0 ? clamp(st.J / JL, 0, 1) : 0, rest = 1 - pColl;
    const w = k => (sum > 0 ? rest * parts[k] / sum : (k === 'if' ? rest : 0));
    return { coll: pColl, qnr: w('qnr'), scr: w('scr'), if: w('if'), sh: w('sh'), st };
  };
  const flags = { clamped: D0.clamped || depletion(P, S, o.V).clamped, beyondVbi: JL > 0 && Voc > S.Vbi - 4 * t, nearFlat: S.Vbi - o.V < 4 * t };
  return { S, D0, gen, JL, Jsc, Voc, Vmp, Jmp, Pmax, FF, eta, Pin, deficit: a.Eg - Voc, keptV: Voc / pos(a.Eg), keptJ: Jsc / pos(gen.Jmax),
    lev, levShare, taueff, Dn, Ln, Leff, dq, J0d: J0dAt(Vs), J0dAt, J0s: Jscr(Vs), J0i, Sp, Ea, JTE, nid, J0, Vs, Rsh,
    shareAtVoc, curve, at, junction, etaC, etaB, comps, flags };
}

// ---- eqe(P): external quantum efficiency per AM1.5G bin at short circuit, no reflection (as for Jsc).
// A ratio, so it is taken under full light whatever the page shows; summed against the spectrum it gives JL.
export function eqe(P) {
  const m = jv({ ...P, op: { ...P.op, light: true, X: 1 } }), { gen } = m, eta = Array.from({ length: gen.NC }, (_, j) => m.etaC((j + 0.5) * gen.du));
  return gen.bins.map(b => ({ lam: b.lam, E: b.E, win: 1 - b.T, eqe: b.J > 0 ? b.cells.reduce((s, c, j) => s + c * eta[j], 0) / b.J : 0 }));
}

// ---- vocT(P, Ts): Voc at several temperatures, gap held fixed, band densities ~T^1.5, vth ~T^0.5 (mobility fixed).
// The straight line through Voc(T) meets T = 0 at Ea/q: about Eg for loss in the absorber, Eg - |cliff| at the CdS boundary.
export function vocT(P, Ts = [180, 200, 220, 240, 260, 280, 300, 320]) {
  const T0 = P.common.T, pts = Ts.map(T => {
    const f = (T / T0) ** 1.5, Q = { ...P, common: { ...P.common, T, vth: P.common.vth * Math.sqrt(T / T0) }, op: { ...P.op, light: true, X: P.op.light ? P.op.X : 1 } };
    for (const k of ['abs', 'cds']) Q[k] = { ...P[k], Nc: P[k].Nc * f, Nv: P[k].Nv * f };
    return { T, Voc: jv(Q).Voc };
  });
  const n = pts.length, mT = pts.reduce((s, p) => s + p.T, 0) / n, mV = pts.reduce((s, p) => s + p.Voc, 0) / n;
  const slope = pts.reduce((s, p) => s + (p.T - mT) * (p.Voc - mV), 0) / pts.reduce((s, p) => s + (p.T - mT) ** 2, 0);
  return { pts, slope, Ea: mV - slope * mT };
}

// Terminal state at bias V, interpolated on a curve sorted by V.
function interpAt(curve) {
  return V => {
    if (!curve.length) return { V, J: 0, Vj: V, Vb: 0 };
    if (V <= curve[0].V) return { ...curve[0], V };
    if (V >= curve[curve.length - 1].V) return { ...curve[curve.length - 1], V };
    let lo = 0, hi = curve.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (curve[m].V <= V) lo = m; else hi = m; }
    const A = curve[lo], B = curve[hi], f = (V - A.V) / pos(B.V - A.V, 1e-15);
    return { V, J: A.J + f * (B.J - A.J), Vj: A.Vj + f * (B.Vj - A.Vj), Vb: A.Vb + f * (B.Vb - A.Vb) };
  };
}

// One-diode curve through a measured Voc, Jsc (A/cm^2) and FF: ideality assumed, J0 from Voc, Rs fitted to FF.
export function fitDiode(Voc, Jsc, FF, n = 2, T = CONSTANTS.T) {
  const Vt = kB * T / q;
  let Jph = Jsc, j0 = 0, rs = 0;
  const Vof = (J, r) => n * Vt * Math.log1p((Jph - J) / j0) - J * r;
  const best = r => { let b = { P: 0, V: 0, J: 0 }; for (let s = 0; s < 400; s++) { const J = Jsc * s / 400, v = Vof(J, r); if (J * v > b.P) b = { P: J * v, V: v, J }; } return b; };
  for (let it = 0; it < 8; it++) {                 // the curve passes through (Voc, 0) and (0, Jsc) exactly
    j0 = Jph / em1(Voc / (n * Vt));
    let lo = 0, hi = best(0).P / (Voc * Jsc) > FF ? 50 : 0;   // already below the target at Rs = 0: keep Rs = 0
    for (let k = 0; k < 60 && hi > 0; k++) { const m = (lo + hi) / 2; if (best(m).P / (Voc * Jsc) > FF) lo = m; else hi = m; }
    rs = (lo + hi) / 2; Jph = Jsc + j0 * em1(Jsc * rs / (n * Vt));
  }
  const Js = [];
  for (let s = 0; s <= 200; s++) Js.push(Jsc * (1 - s / 200));
  for (let s = 1; s <= 80; s++) Js.push(-5 * Jsc * s / 80);   // forward bias past Voc
  const curve = Js.map(J => ({ V: Vof(J, rs), J, Vj: Vof(J, 0), Vb: 0 })).sort((u, v) => u.V - v.V);
  return { n, j0, rs, Jph, Voc, Jsc, FF, mpp: best(rs), curve, at: interpAt(curve) };
}
