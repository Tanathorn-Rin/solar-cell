// =====================================================================
// PRESETS for the CTS / CZTS three.js explainer
// ---------------------------------------------------------------------
// PROVENANCE TAGS - do not strip them. Every value is tagged:
//   [S]     SOURCED  - from the cited publication; location given (table/page)
//   [S:abs] SOURCED FROM ABSTRACT ONLY - full text was not accessible. Treat as
//                    weaker: no table, no figure, no uncertainty.
//   [D] DERIVED    - computed and verified in this project (method noted)
//   [U] UNSOURCED  - placeholder. MUST be replaced before any quantitative
//                    claim is made from this simulation. Render any result
//                    that depends on a [U] value with a visible warning.
//
// Device stack is substrate configuration, illuminated from the front:
//     AZO / i-ZnO / CdS / absorber / Mo
// =====================================================================

export const CONSTANTS = {
  q:    1.602176634e-19,   // C          [S] CODATA
  kB:   1.380649e-23,      // J/K        [S] CODATA
  eps0: 8.8541878128e-14,  // F/cm       [S] CODATA
  h:    6.62607015e-34,    // J s        [S] CODATA
  c:    2.99792458e8,      // m/s        [S] CODATA
  T:    300.0,             // K          [S] standard test condition
  Pin:  100.0              // mW/cm^2    [S] AM1.5G, 1000 W/m^2
};

// ---------------------------------------------------------------------
// CZTS stack. Complete published SCAPS parameter set.
// Source: A. Kumar and A. D. Thakur, "Role of contact work function, back
//   surface field and conduction band offset in CZTS solar cell",
//   Jpn. J. Appl. Phys. 57, 08RC05 (2018), DOI 10.7567/JJAP.57.08RC05,
//   Table IV. Preprint arXiv:1807.02751.
// That work benchmarks against the experimental CZTS cell of Shin et al.
// ---------------------------------------------------------------------
export const CZTS = {
  label: "CZTS (Cu2ZnSnS4)",
  layers: [
    // name      thickness_nm  Eg_eV  chi_eV  eps_r  Nc_cm3   Nv_cm3   mu_n  mu_p   doping_cm3   type
    { name:"AZO",   d:450, Eg:3.30, chi:4.52, eps:9, Nc:2.2e18, Nv:1.8e19, mu_n:30,  mu_p:5,     N:1e20, type:"n" }, // [S] Table IV
    { name:"i-ZnO", d: 80, Eg:3.30, chi:4.50, eps:9, Nc:2.2e18, Nv:1.8e19, mu_n:30,  mu_p:5,     N:1e18, type:"n" }, // [S] Table IV
    { name:"CdS",   d: 80, Eg:2.40, chi:4.25, eps:9, Nc:1.8e19, Nv:2.4e18, mu_n:50,  mu_p:5,     N:1e17, type:"n" }, // [S] Table IV
    { name:"CZTS",  d:600, Eg:1.45, chi:4.20, eps:7, Nc:2.2e18, Nv:1.8e19, mu_n:5,   mu_p:0.275, N:1e16, type:"p" }  // [S] Table IV
  ],
  alpha_absorber_cm1: 8e4,     // [S] Table IV, flat value used for CZTS
  vth_n: 1e7, vth_p: 1e7,      // [S] Table IV, cm/s

  // Multivalent bulk defect model, levels referenced to the valence band max.
  bulkDefects: [                                                        // [S] Table IV
    { species:"V_Cu, Cu_Zn",            Nt:5e14, Et_aboveVBM:0.1, sign:"acceptor", sigma_n:1e-13, sigma_p:1e-13, note:"VB tail" },
    { species:"V_Sn, Cu_Sn, Zn_Sn",     Nt:5e14, Et_aboveVBM:0.2, sign:"acceptor", sigma_n:1e-14, sigma_p:1e-14, note:"VB tail" },
    { species:"V_Sn, Cu_Sn",            Nt:5e14, Et_aboveVBM:0.5, sign:"acceptor", sigma_n:1e-14, sigma_p:1e-14, note:"VB tail" },
    { species:"Zn_Cu, Sn_Cu, Sn_Zn",    Nt:5e14, Et_aboveVBM:1.4, sign:"donor",    sigma_n:1e-13, sigma_p:1e-13, note:"CB tail" }
  ],
  interfaceDefect: { at:"CZTS/CdS", Nt_cm2:1e12, sign:"neutral", sigma_n:1e-16, sigma_p:1e-18 }, // [S] Table IV
  radiative_cm3s: 1e-13,   // [S]
  auger_cm6s:     1e-28,   // [S]

  contacts: {
    front: { SRV_n:1e7, SRV_p:1e5, workfunction:"flatband" },           // [S] Table IV
    back:  { SRV_n:1e5, SRV_p:1e7, workfunction_eV:5.0 }                // [S] Kumar & Thakur sec. 2 benchmark uses 5 eV; Table IV varies 4.6-5.6 eV
  },

  // Benchmark output of the source simulation - use as a regression target.
  benchmark: { Voc:0.66, Jsc:19.85, FF:63.6, eta:8.42 },                // [S] Kumar & Thakur, Fig. 2
  Jsc_AM15G_limit: 30.8                                                  // [D] this project, see 02_am15g.js
};

// ---------------------------------------------------------------------
// CTS stack. COMPLETED from the supplementary tables.
// Source: S. Mandal, S. Ramawat, S. Kukreti, A. Dixit, "Photovoltaic
//   Possibility of Cu2SiSe3 and Cu2SnS3 Ternary Chalcogenides", arXiv:2605.08312.
//   Supplementary Information is APPENDED TO THE arXiv PDF, pages 23-28:
//   Table S1 (materials, p.23) and Table S2 (defects, p.24).
//   Read in full. SCAPS-1D v3.3.11, AM1.5G, 300 K.
// Buffer/window values below are Mandal's own, replacing the values
// previously carried over from the CZTS stack, so the set is self-consistent.
// NOTE the buffer differs materially between the two sources: Mandal gives
// CdS chi = 4.5 eV, Kumar & Thakur give 4.25 eV. They are not interchangeable.
// ---------------------------------------------------------------------
export const CTS = {
  label: "CTS (Cu2SnS3)",
  source: "arXiv:2605.08312 Tables S1, S2 (pp. 23-24)",
  // Mandal's own CTS result (Voc 0.42 V, Jsc 48.80 mA/cm2, FF 75.74 %, PCE 15.59 %; abstract, sec. 3.2, Conclusion)
  // is their OPTIMIZED cell. The text puts it at 2 um, N_A = 5e16 and N_t = 1e15, against Table S1/S2's 1.0 um,
  // 1e17 and tau = 49 ns (N_t ~ 2.04e15). The paper is inconsistent, so that result is not a target for this preset.
  layers: [
    // all [S] Table S1, p.23, Cu2SnS3 / CdS / IZO / Al:ZnO columns
    { name:"Al:ZnO", d:200, Eg:3.37, chi:4.6, eps:9,  Nc:2.2e18, Nv:1.8e19, mu_n:150, mu_p:25, N:1e20, type:"n",
      sigma_n:1e-15, sigma_p:1e-15 },
    { name:"IZO",    d: 80, Eg:3.37, chi:4.6, eps:9,  Nc:2.2e18, Nv:1.8e19, mu_n:150, mu_p:25, N:1e17, type:"n",
      sigma_n:1e-15, sigma_p:1e-15 },
    { name:"CdS",    d: 50, Eg:2.42, chi:4.5, eps:9,  Nc:1.8e19, Nv:2.4e18, mu_n:160, mu_p:50, N:1e17, type:"n",
      sigma_n:1e-15, sigma_p:1e-13 },
    { name:"CTS",    d:1000,Eg:0.91, chi:4.4, eps:10, Nc:2.2e18, Nv:1.8e19, mu_n:100, mu_p:35, N:1e17, type:"p",
      sigma_n:1e-15, sigma_p:1e-15 }
  ],
  vth_n: 1e7, vth_p: 1e7,            // [S] Table S1, cm/s, all layers
  radiative_cm3s: 1.04e-10,          // [S] Table S1 (CTS, CdS, IZO columns; Al:ZnO is a dash)
  effective_mass: null,              // [U] the CTS column of Table S1 is a dash for both m_e and m_h
  alpha_absorber_cm1: null,          // [U] the CTS absorption-coefficient cell of Table S1 is a dash.
                                     //     Cu2SiSe3 reads "File*", CdS/IZO/AZO read "SCAPS-1D".
                                     //     What was used for CTS is not stated. DO NOT GUESS.
  bulkDefects: [{
    species: "single donor level, unspecified origin",   // [S] Table S2: "Defect type in absorber: Donor"
    sign: "donor",                                       // [S] Table S2
    tau_minority_ns: 49,                                 // [S] Table S2, 4.9e1 ns
    sigma_n: 1e-15, sigma_p: 1e-15,                      // [S] Table S1
    Nt: 2.041e15,                                        // [D] Nt = 1/(sigma*vth*tau)
                                                         //     = 1/(1e-15 * 1e7 * 4.9e-8)
    Et_aboveVBM: null                                    // [U] level not stated anywhere in S1/S2
  }],
  interface: {
    at: "CTS/CdS",
    type: "neutral",                 // [S] Table S2
    S_rec_cm_s: 1e3,                 // [S] Table S2, "Recombination speed at Absorber/CdS interface"
    Nt_cm2: null                     // [U] specified as a velocity, not a density. Do not convert:
                                     //     S = sigma*vth*Nt_areal requires a cross-section for the
                                     //     interface state, which is not given.
  },
  contacts: {
    front: { SRV_n:null, SRV_p:null, workfunction:null },  // [U] not in S1/S2 or the main text
    back:  { SRV_n:null, SRV_p:null, workfunction_eV:5.0 } // [S] Mo, 5.0 eV, main text p.4
  },

  // Derived in this project from the [S] values above.
  derived: {
    ni_cm3: 1.429e11,                // [D] sqrt(Nc*Nv*exp(-Eg/kT)), 300 K
    CBO_eV: -0.10,                   // [D] chi_CTS - chi_CdS = 4.4 - 4.5. A 0.1 eV CLIFF.
    CBO_type: "cliff",               //     Type-II. Lowers the barrier to interface recombination.
    workfunction_bulk_eV: 5.176,     // [D] chi + kT*ln(Nc/n0) with n0 from charge neutrality
    Ln_um: 3.559,                    // [D] sqrt(Vt*mu_n*tau) = sqrt(0.025852*100*4.9e-8)
    Ln_note: "3.56 um diffusion length against a 1.0 um absorber: this parameter set is " +
             "diffusion-length-unlimited, so it cannot reproduce a collection-limited Jsc."
  },
  Jsc_AM15G_limit: 52.1              // [D] this project, Eg = 0.91 eV, zero reflection, unity collection
};

// ---------------------------------------------------------------------
// EXPERIMENTAL ANCHORS - real fabricated devices, Japanese groups.
// Digitized J-V and EQE curves were REQUESTED and are NOT PRESENT:
// no full text was obtainable for any of these three, so there are no
// figures to digitize. The curve fields are null, not empty arrays, so a
// consumer cannot mistake them for measured zeros.
// ---------------------------------------------------------------------
export const ANCHORS = [
  {
    id: "CTS_Kanai2015",
    material: "Cu₂SnS₃",
    group: "Nagaoka National College of Technology",   // corrected; see 04_references.md
    authors: "A. Kanai, K. Toyonaga, K. Chino, H. Katagiri, H. Araki",
    ref: "Jpn. J. Appl. Phys. 54, 08KC06 (2015)",
    doi: "10.7567/JJAP.54.08KC06",
    status: "ABSTRACT ONLY - full text not retrieved",
    method: "co-evaporation of Cu, Sn and cracked S; anneal 570 °C, 5 min, N₂, 100 mg S lumps, RTP", // [S:abs]
    detail: "best cell at Cu/Sn = 1.87; largest grains at slightly Sn-rich composition",            // [S:abs]
    Voc: 0.258, Jsc: 35.6, FF: 46.7, eta: 4.29,        // [S:abs] all four, abstract only
    Voc_deficit: 0.652,                                // [D] Eg/q - Voc, Eg = 0.91 eV from Mandal
    Jsc_percent_of_limit: 68.4,                        // [D] against the 52.1 mA/cm2 ceiling
    Eg_eV: null, Eg_method: null,                      // [U] requested; needs full text
    thickness_um: null, cell_area_cm2: null,           // [U] requested; needs full text
    Rs: null, Rsh: null, ideality: null,               // [U] requested; needs full text
    cu_sn_series: null,                                // [U] only the single best cell is in the abstract
    jv_curve: null,                                    // [U] no figure accessible
    eqe_curve: null                                    // [U] no figure accessible
  },
  {
    id: "CTGS_Umehara2016",
    material: "Cu₂Sn₁₋ₓGeₓS₃",
    group: "Toyota Central R&D Labs",
    authors: "M. Umehara, S. Tajima, Y. Aoki, Y. Takeda, T. Motohiro",
    ref: "Appl. Phys. Express 9, 072301 (2016)",
    doi: "10.7567/APEX.9.072301",
    status: "ABSTRACT ONLY - full text not retrieved",
    method: "band gap graded by varying Ge/Sn with depth; profile confirmed by SIMS",  // [S:abs]
    grading_direction: "Ge/Sn lower near the buffer than near the back electrode, so the gap increases with depth", // [S:abs]
    eta: 6.7,                                          // [S:abs] "over 6.7%"
    Voc: null, Jsc: null, FF: null,                    // [U] requested; not in the abstract
    Eg_front_eV: null, Eg_back_eV: null,               // [U] requested; needs full text
    grading_depth_um: null, ge_fraction_profile: null, // [U] requested; needs full text
    lab_standin_note: "The 3D lab uses a 0.2 eV rise as a stand-in. That figure is NOT from this " +
                      "paper and is not sourced. Keep it labelled as a stand-in."
  },
  {
    id: "CTS_Kanai2021",
    material: "Cu₂SnS₃",
    group: "Tokyo University of Science",
    authors: "A. Kanai, M. Sugiyama",
    ref: "Sol. Energy Mater. Sol. Cells 231, 111315 (2021)",
    doi: "10.1016/j.solmat.2021.111315",
    status: "TITLE AND BIBLIOGRAPHIC RECORD ONLY - no abstract retrieved",
    method: "Na induction",                            // [S:abs] from the title
    eta: 5.2,                                          // [S:abs] "over-5.2%", from the title
    eta_queried_5_24: null,                            // [U] the 5.24% figure could not be confirmed
    Voc: null, Jsc: null, FF: null,                    // [U] requested
    Eg_eV: null, thickness_um: null, na_method: null   // [U] requested
  },
  {
    // The only anchor READ IN FULL. Open access (CC BY) via PMC.
    id: "CTGS_Tasaki2024",
    material: "Cu₂Sn₁₋ₓGeₓS₃, Na-doped",
    group: "NIT (KOSEN) Nagaoka College",               // [S] OpenAlex raw affiliation, all five authors
    authors: "T. Tasaki, K. Jimbo, D. Motai, M. Takahashi, H. Araki",   // [S] OpenAlex/Crossref record; v2 had Y., R., T.
    ref: "Materials 17, 1886 (2024)",
    doi: "10.3390/ma17081886",
    status: "READ IN FULL",
    method: "co-evaporation of Cu₂GeS₃/Cu₂SnS₃ stacked precursors, sulfurized in an infrared " +
            "furnace; NaF stacked on the precursor for Na doping",                    // [S] Abstract/Sec.2
    Voc_best: 0.38,          // [S] Sec. 3 / Fig. 8 discussion, highest Voc, at x = 0.41
    x_at_Voc_best: 0.41,     // [S] same
    eta: 4.5,                // [S] "approximately 4.5%" at x = 0.27 and x = 0.41
    x_at_Jsc_max: 0.27,      // [S] Jsc maximises here, then falls as the gap widens
    Jsc: null, FF: null,     // [U] numeric values are in Fig. 8 only; figure not downloadable
    // Band-gap scale of the CTGS alloy, which is what the grading control needs:
    Eg_CTS_eV: 0.9,          // [S] Introduction, "approximately 0.9 eV", p-type
    Eg_CGS_eV: 1.5,          // [S] Introduction, "approximately 1.5 eV"
    Eg_linear_in_x: true,    // [S] Introduction, "almost linearly" between 0.9 and 1.5 eV
    alpha_min_cm1: 1e4,      // [S] Introduction, ">10^4 cm^-1" visible to near-IR. A LOWER BOUND,
                             //     not a value - does not resolve CTS.alpha_absorber_cm1.
    Eg_at_x: { "0.27": 1.062, "0.41": 1.146 },   // [D] 0.9 + x*(1.5-0.9), using the stated linearity
    grading_bracket_eV: [0.162, 0.246],          // [D] gap rise above CTS at x = 0.27 and 0.41
    grading_note: "The 3D lab's 0.2 eV stand-in falls inside this bracket, so it can now cite a " +
                  "composition window. It is still NOT Umehara's depth-graded profile: this work " +
                  "varied x uniformly, Umehara graded with depth."
  }
];

// The story the explainer exists to tell, in one object.
export const TEACHING_POINT = {
  claim: "Both absorbers lose most of their theoretical voltage, and the loss is larger than the current loss.",
  CTS:  { Eg:0.91, Voc:0.258, deficit:0.652, Jsc_frac_of_limit:68.4 },   // [S:abs] + [D]
  CZTS: { Eg:1.45, Voc:0.66,  deficit:0.790, Jsc_frac_of_limit:64.4 },   // [S] + [D]
  reading: "A deficit of 0.65-0.79 V against gaps of 0.91-1.45 eV means the voltage loss is the " +
           "dominant loss channel in both materials, which is why the simulation puts recombination " +
           "controls in the foreground.",
  open_question: "Whether that deficit is interface-dominated or bulk-dominated is NOT settled by any " +
                 "data in this package. See 04_references.md item 3: the discriminating measurement is " +
                 "the activation energy Ea from temperature-dependent Voc. Ea < Eg indicates " +
                 "interface-dominated recombination, Ea ~ Eg indicates bulk/space-charge-region " +
                 "recombination. One Ea exists, for a TETRAGONAL CTS cell (Tiwari et al., Sustainable Energy " +
                 "Fuels 1, 899 (2017), 10.1039/c7se00150a): Ea = 0.61 eV against Eg = 1.1 eV, interface-dominated. " +
                 "None was found for monoclinic CTS, so the lab must not assert either mechanism as fact for it."
};
