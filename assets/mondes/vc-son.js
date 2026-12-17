/* Sons du monde VitaCorsa. Aucun fichier audio : chaque moteur est calculé ici, explosion par explosion.
   Une voiture = un nombre de cylindres, un ordre d'allumage, un échappement, un turbo, un klaxon. */

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const regulier = (n) => Array.from({ length: n }, (_, i) => i / n);

/* allumage : instants dans un cycle (2 tours de moteur). force : ce que chaque cylindre fait entendre.
   echap : résonances de l'échappement [fréquence, niveau, durée]. grave, souffle, sature : couleur du son. */
export const MOTEURS = {
  gt: { nom: "V6 turbo", mini: 900, maxi: 7200, allumage: regulier(6), force: [1, 0.82, 0.95, 0.8, 1, 0.86], echap: [[115, 1, 0.02], [290, 0.6, 0.011], [760, 0.25, 0.005]], souffle: 0.3, sature: 1.6, clair: 2600, turbo: 0.5, siffle: 5200, petarade: 0.35, klaxon: [415, 523] },
  cevenne: { nom: "4 cylindres turbo", mini: 950, maxi: 6900, allumage: regulier(4), force: [1, 0.9, 0.96, 0.88], echap: [[150, 1, 0.018], [410, 0.7, 0.01], [1150, 0.3, 0.004]], souffle: 0.36, sature: 2, clair: 3000, turbo: 0.8, siffle: 6100, petarade: 0.9, klaxon: [466, 587] },
  bosco: { nom: "4 cylindres turbo de rallye", mini: 1050, maxi: 7300, allumage: regulier(4), force: [1, 0.7, 0.92, 0.74], echap: [[128, 1, 0.024], [335, 0.75, 0.013], [890, 0.4, 0.006]], souffle: 0.5, sature: 2.6, clair: 2700, turbo: 1, siffle: 4600, petarade: 1, klaxon: [392, 494] },
  tramontane: { nom: "5 cylindres turbo de rallye", mini: 1300, maxi: 8300, allumage: regulier(5), force: [1, 0.62, 0.95, 0.7, 0.84], echap: [[142, 1, 0.022], [372, 0.85, 0.013], [980, 0.45, 0.006]], souffle: 0.46, sature: 2.8, clair: 3400, turbo: 0.9, siffle: 5400, petarade: 1, klaxon: [440, 554] },
  rodeo: { nom: "Gros V8 américain", mini: 620, maxi: 5600, allumage: regulier(8), force: [1, 0.34, 1, 1, 0.34, 1, 0.34, 0.34], echap: [[68, 1, 0.045], [168, 0.75, 0.026], [430, 0.3, 0.009]], souffle: 0.24, sature: 2.2, clair: 1700, turbo: 0, siffle: 0, petarade: 0.5, klaxon: [311, 392] },
  kaminari: { nom: "6 cylindres en ligne biturbo", mini: 900, maxi: 8000, allumage: regulier(6), force: [1, 0.97, 1, 0.97, 1, 0.97], echap: [[168, 1, 0.017], [470, 0.75, 0.01], [1300, 0.3, 0.004]], souffle: 0.22, sature: 1.5, clair: 3300, turbo: 1, siffle: 6900, petarade: 0.5, klaxon: [494, 622] },
  cuneo: { nom: "V8 biturbo des années 80", mini: 1000, maxi: 7700, allumage: regulier(8), force: [1, 0.86, 1, 0.86, 1, 0.86, 1, 0.86], echap: [[138, 1, 0.02], [520, 0.8, 0.009], [1450, 0.45, 0.004]], souffle: 0.42, sature: 2.7, clair: 3600, turbo: 0.9, siffle: 4100, petarade: 0.85, klaxon: [523, 659] },
  falke: { nom: "6 cylindres à plat", mini: 950, maxi: 9000, allumage: regulier(6), force: [1, 0.72, 0.94, 0.76, 1, 0.7], echap: [[190, 1, 0.015], [640, 0.95, 0.009], [1750, 0.5, 0.004]], souffle: 0.34, sature: 2, clair: 4600, turbo: 0, siffle: 0, petarade: 0.55, klaxon: [440, 587] },
  fiamma: { nom: "V8 italien", mini: 1050, maxi: 8500, allumage: regulier(8), force: [1, 0.95, 1, 0.95, 1, 0.95, 1, 0.95], echap: [[230, 1, 0.013], [820, 1, 0.008], [2200, 0.55, 0.003]], souffle: 0.26, sature: 2.3, clair: 5200, turbo: 0.45, siffle: 7400, petarade: 0.7, klaxon: [587, 740] },
  vc16: { nom: "V6 hybride de Grand Prix", mini: 3600, maxi: 12500, allumage: regulier(6), force: [1, 0.9, 1, 0.9, 1, 0.9], echap: [[260, 1, 0.011], [980, 1, 0.006], [2700, 0.6, 0.0025]], souffle: 0.36, sature: 3, clair: 6000, turbo: 0.6, siffle: 8800, electrique: 0.5, petarade: 0.6, klaxon: [659, 880] },
};

/* Une boucle de 8 cycles au régime donné : somme de toutes les explosions, qui se referme sans raccord. */
function boucle(ctx, m, regime) {
  const sr = ctx.sampleRate, cycles = 8, cycle = 120 / regime, n = Math.round(cycle * cycles * sr), d = new Float32Array(n);
  let graine = 11; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < cycles; c++) m.allumage.forEach((p, k) => {
    const depart = ((c + p) * cycle + (alea() - 0.5) * cycle * 0.006) * sr, force = m.force[k] * (0.92 + alea() * 0.16);
    const duree = Math.min(n, Math.round(sr * Math.min(0.12, cycle * 1.2)));
    let bruit = 0;
    for (let i = 0; i < duree; i++) {
      const t = i / sr; let v = 0;
      for (const [f, a, tau] of m.echap) v += a * Math.exp(-t / tau) * Math.sin(6.2832 * f * t * (1 + 0.5 * Math.exp(-t / 0.004)));
      bruit = bruit * 0.55 + (alea() * 2 - 1) * 0.45; v += m.souffle * bruit * Math.exp(-t / 0.006);
      d[(Math.floor(depart) + i + n) % n] += v * force;
    }
  });
  let moy = 0, eff = 0; for (let i = 0; i < n; i++) moy += d[i] / n;
  for (let i = 0; i < n; i++) { d[i] = Math.tanh((d[i] - moy) * 0.9); eff += (d[i] * d[i]) / n; }
  const g = 0.26 / Math.sqrt(eff); for (let i = 0; i < n; i++) d[i] *= g;
  const b = ctx.createBuffer(1, n, sr); b.copyToChannel(d, 0); return b;
}
const gardes = new Map();
function couches(ctx, id, nombre) {      // le même moteur enregistré à plusieurs régimes, pour garder son timbre
  const cle = id + nombre; if (gardes.has(cle)) return gardes.get(cle);
  const m = MOTEURS[id] || MOTEURS.gt, L = Array.from({ length: nombre }, (_, i) => { const r = m.mini * Math.pow((m.maxi * 0.92) / m.mini, i / (nombre - 1)); return { r, b: boucle(ctx, m, r) }; });
  gardes.set(cle, L); return L;
}
function courbe(k) { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5 - 1) * k; c[i] = Math.tanh(x) / Math.tanh(k); } return c; }

/* Un moteur qui tourne. regler(régime 0 à 1, gaz 0 à 1, volume, instant). */
export function creerMoteur(ctx, sortie, id, leger = false) {
  const m = MOTEURS[id] || MOTEURS.gt, L = couches(ctx, id, leger ? 3 : 5), entree = ctx.createGain(), sature = ctx.createWaveShaper(), filtre = ctx.createBiquadFilter(), corps = ctx.createBiquadFilter(), volume = ctx.createGain(), sources = [];
  sature.curve = courbe(m.sature); filtre.type = "lowpass"; filtre.Q.value = 0.7; corps.type = "peaking"; corps.frequency.value = m.echap[1][0]; corps.Q.value = 0.8; corps.gain.value = 3; volume.gain.value = 0;
  entree.connect(sature).connect(corps).connect(filtre).connect(volume).connect(sortie);
  for (const c of L) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = c.b; s.loop = true; g.gain.value = 0; s.connect(g).connect(entree); s.start(0, Math.random() * c.b.duration); sources.push({ s, g, r: c.r }); }
  let turbine = null, aigu = null, elec = null;
  if (!leger && m.turbo) { turbine = ctx.createOscillator(); turbine.type = "sine"; aigu = ctx.createGain(); aigu.gain.value = 0; turbine.connect(aigu).connect(volume); turbine.start(); }
  if (!leger && m.electrique) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; g.gain.value = 0; o.connect(g).connect(volume); o.start(); elec = { o, g }; }
  const pas = Math.log(L[1].r / L[0].r); let pression = 0, avant = ctx.currentTime;
  return {
    m, volume,
    regler(tours, gaz, vol, t = ctx.currentTime) {
      const regime = m.mini + (m.maxi - m.mini) * borne(tours, 0, 1.03), dt = borne(t - avant, 0, 0.1); avant = t;
      for (const x of sources) { const e = Math.abs(Math.log(regime / x.r)) / pas, g = e < 1 ? Math.cos((e * Math.PI) / 2) : 0; x.g.gain.setTargetAtTime(g, t, 0.025); x.s.playbackRate.setTargetAtTime(regime / x.r, t, 0.018); }
      filtre.frequency.setTargetAtTime(m.clair * (0.28 + 0.34 * tours + 0.62 * gaz * (0.45 + 0.55 * tours)), t, 0.04);
      volume.gain.setTargetAtTime(vol * (0.42 + 0.2 * tours + 0.38 * gaz), t, 0.05);
      pression += ((gaz * borne(tours * 1.5 - 0.2, 0, 1)) - pression) * (1 - Math.exp(-dt * (gaz ? 2.4 : 7)));
      if (turbine) { turbine.frequency.setTargetAtTime(m.siffle * (0.35 + 0.65 * pression), t, 0.05); aigu.gain.setTargetAtTime(m.turbo * pression * pression * 0.035, t, 0.05); }
      if (elec) { elec.o.frequency.setTargetAtTime(500 + 2600 * tours, t, 0.03); elec.g.gain.setTargetAtTime(m.electrique * 0.05 * (0.3 + tours), t, 0.05); }
      return pression;
    },
    couper() { const t = ctx.currentTime; volume.gain.setTargetAtTime(0, t, 0.04); setTimeout(() => { for (const x of sources) x.s.stop(); if (turbine) turbine.stop(); if (elec) elec.o.stop(); volume.disconnect(); }, 300); },
  };
}

export function creerSon() {
  let ctx = null, N = null, marche = false, moteur = null, voulue = "gt", tours = 0, vitesse = 1, gazAvant = 0, pression = 0, coupe = 0, rivaux = [], voix = null;

  function ouvrir() {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); const sr = ctx.sampleRate;
    const limite = ctx.createDynamicsCompressor(), sortie = ctx.createGain(), moteurs = ctx.createGain(), bruits = ctx.createGain(), effets = ctx.createGain(), ambiance = ctx.createGain();
    limite.threshold.value = -14; limite.ratio.value = 5; limite.attack.value = 0.004; limite.release.value = 0.18; sortie.gain.value = 0.8;
    for (const g of [moteurs, bruits, effets, ambiance]) g.connect(limite); limite.connect(sortie).connect(ctx.destination);
    const blanc = ctx.createBuffer(1, sr * 2, sr), b = blanc.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    const gravier = ctx.createBuffer(1, sr * 2, sr), r = gravier.getChannelData(0); for (let k = 0; k < 900; k++) { const d = Math.floor(Math.random() * r.length), a = Math.random() ** 2, f = 500 + Math.random() * 2600; for (let i = 0; i < 500; i++) r[(d + i) % r.length] += a * Math.exp(-i / 70) * Math.sin((6.2832 * f * i) / sr); }
    const grillons = ctx.createBuffer(1, sr * 4, sr), q = grillons.getChannelData(0); for (const [d0, f, a, p] of [[0.1, 4300, 1, 0.62], [0.4, 4720, 0.6, 0.81], [0.25, 3900, 0.45, 1]]) for (let d = d0; d < 3.8; d += p) for (let k = 0; k < 4; k++) { const s = Math.floor((d + k * 0.035) * sr); for (let i = 0; i < sr * 0.022; i++) q[(s + i) % q.length] += a * 0.5 * Math.sin((Math.PI * i) / (sr * 0.022)) * Math.sin((6.2832 * f * i) / sr); }
    const nappe = (tampon, dest, type, f, Q) => { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = tampon; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = Q; g.gain.value = 0; s.connect(k).connect(g).connect(dest); s.start(); return { s, k, g }; };
    N = {
      sortie, moteurs, bruits, effets, ambiance, blanc,
      gomme: nappe(blanc, bruits, "bandpass", 1050, 9), gomme2: nappe(blanc, bruits, "bandpass", 1630, 14), mouille: nappe(blanc, bruits, "highpass", 1900, 0.5), terre: nappe(gravier, bruits, "lowpass", 2600, 0.5), grave: nappe(blanc, bruits, "lowpass", 170, 0.8),
      vent: nappe(blanc, bruits, "bandpass", 620, 0.5), nitro: nappe(blanc, bruits, "bandpass", 1500, 0.9), pluie: nappe(blanc, ambiance, "bandpass", 3600, 0.35), grillons: nappe(grillons, ambiance, "highpass", 2500, 0.5), brise: nappe(blanc, ambiance, "lowpass", 320, 0.4),
    };
  }
  const vers = (p, x, k = 0.06) => p.setTargetAtTime(x, ctx.currentTime, k);

  /* briques des effets courts */
  function note(hz, debut, duree, niveau, type = "triangle", fin = hz, dest = N.effets) { const t = ctx.currentTime + debut, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t); if (fin !== hz) o.frequency.exponentialRampToValueAtTime(fin, t + duree); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(niveau, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); o.connect(g).connect(dest); o.start(t); o.stop(t + duree + 0.02); }
  function souffle(debut, duree, niveau, f0, f1 = f0, Q = 0.8, type = "bandpass") { const t = ctx.currentTime + debut, s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = N.blanc; k.type = type; k.Q.value = Q; k.frequency.setValueAtTime(f0, t); k.frequency.exponentialRampToValueAtTime(f1, t + duree); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(niveau, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); s.connect(k).connect(g).connect(N.effets); s.start(t, Math.random()); s.stop(t + duree + 0.02); }
  const EFFETS = {
    clic: () => note(1900, 0, 0.035, 0.05, "square", 1300),
    valider: () => { note(660, 0, 0.09, 0.09); note(990, 0.07, 0.16, 0.09); },
    refus: () => { note(220, 0, 0.12, 0.1, "square", 170); },
    argent: () => { note(1320, 0, 0.1, 0.08); note(1760, 0.06, 0.22, 0.08); note(2640, 0.1, 0.25, 0.03, "sine"); },
    ouvrir: () => souffle(0, 0.22, 0.05, 500, 2200), fermer: () => souffle(0, 0.18, 0.04, 2000, 400),
    feu: () => note(440, 0, 0.18, 0.14, "square"), vert: () => { note(880, 0, 0.55, 0.16, "square"); note(1320, 0, 0.5, 0.05, "sine"); },
    rapport: (f) => { souffle(0, 0.05, 0.1 * f, 260, 140, 0.7, "lowpass"); note(95, 0, 0.06, 0.12 * f, "sine", 60); },
    decharge: (f) => { souffle(0, 0.32, 0.11 * f, 4200, 900, 1.4); souffle(0.02, 0.16, 0.05 * f, 2400, 700, 4); },
    petarade: (f) => { for (let i = 0, t = 0; i < 2 + Math.random() * 4; i++, t += 0.04 + Math.random() * 0.09) { souffle(t, 0.05, 0.26 * f * (0.5 + Math.random() * 0.5), 900, 220, 0.6); note(130 + Math.random() * 60, t, 0.05, 0.18 * f, "sawtooth", 60); } },
    choc: (f) => { souffle(0, 0.2, 0.5 * f, 700, 130, 0.5, "lowpass"); note(110, 0, 0.18, 0.5 * f, "sine", 42); souffle(0.01, 0.12, 0.16 * f, 3400, 1500, 2); },
    atterrir: (f) => { note(78, 0, 0.22, 0.6 * f, "sine", 36); souffle(0, 0.16, 0.3 * f, 420, 120, 0.5, "lowpass"); souffle(0.03, 0.25, 0.1 * f, 2600, 900, 0.5); },
    allume: () => { souffle(0, 0.05, 0.12, 1500, 900, 3); note(2100, 0, 0.03, 0.04, "square"); },
    portiere: () => { souffle(0, 0.09, 0.4, 420, 110, 0.6, "lowpass"); note(90, 0.02, 0.1, 0.3, "sine", 50); },
    demarre: () => { for (let i = 0; i < 5; i++) souffle(i * 0.085, 0.06, 0.12, 620, 380, 2); },
    multiple: (f) => { const b = 520 * Math.pow(1.122, f); note(b, 0, 0.12, 0.08); note(b * 1.5, 0.05, 0.2, 0.07); },
    perdu: () => note(330, 0, 0.35, 0.1, "sawtooth", 120),
    etoile: () => [784, 988, 1175, 1568].forEach((h, i) => note(h, i * 0.08, 0.35, 0.09)),
    defi: () => { [523, 659, 784, 1047].forEach((h, i) => note(h, i * 0.09, 0.4, 0.09)); note(2093, 0.36, 0.6, 0.03, "sine"); },
    passage: () => { note(988, 0, 0.1, 0.1); note(1319, 0.08, 0.22, 0.1); },
    radar: () => { note(1600, 0, 0.05, 0.1, "square"); souffle(0.02, 0.3, 0.12, 5000, 2500, 1); },
    tonnerre: (f) => { souffle(0, 2.8, 0.5 * f, 190, 45, 0.4, "lowpass"); souffle(0.25, 1.8, 0.32 * f, 110, 40, 0.5, "lowpass"); },
    foule: (f) => { for (let i = 0; i < 5; i++) souffle(i * 0.22, 1.6, 0.07 * f, 800 + Math.random() * 500, 1200 + Math.random() * 700, 1.2); [523, 659, 784, 1047, 784, 1047].forEach((h, i) => note(h, i * 0.13, 0.3, 0.07, "square")); },
  };

  return {
    contexte: () => ctx, actif: () => marche, regime: () => tours,
    allumer(oui) {
      marche = oui; if (!oui) { if (ctx) ctx.suspend(); if (window.speechSynthesis) speechSynthesis.cancel(); return; }
      if (!ctx) ouvrir(); ctx.resume(); if (!moteur) moteur = creerMoteur(ctx, N.moteurs, voulue); },
    voiture(id) { if (id === voulue && moteur) return; voulue = id; if (moteur) { moteur.couper(); moteur = creerMoteur(ctx, N.moteurs, id); } },
    effet(nom, force = 1) { if (marche && ctx.state === "running" && EFFETS[nom]) EFFETS[nom](borne(force, 0, 1.5) || 0.001); },
    klaxon(oui) {
      if (!marche || !!voix === oui) return;
      if (!oui) { const v = voix; voix = null; vers(v.g.gain, 0, 0.02); v.o.forEach((o) => o.stop(ctx.currentTime + 0.2)); return; }
      const g = ctx.createGain(), k = ctx.createBiquadFilter(); g.gain.value = 0; k.type = "bandpass"; k.frequency.value = 1500; k.Q.value = 0.4; k.connect(g).connect(N.effets); vers(g.gain, 0.2, 0.01);
      voix = { g, o: (MOTEURS[voulue] || MOTEURS.gt).klaxon.map((h) => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = h; o.connect(k); o.start(); return o; }) };
    },
    /* e : ce que vit la voiture. v, glisse (m/s), rapport, r (place dans le rapport, 0 à 1), gaz, terre, mouille, nitro, air, dedans, joue */
    suivre(e, dt) {
      if (!marche || !ctx || ctx.state !== "running") return;
      const m = moteur.m, joue = e.joue ? 1 : 0, sourd = e.dedans ? 0.72 : 1; let but = e.arret ? (e.gaz > 0 ? 0.62 + Math.random() * 0.05 : 0.015) : 0.14 + 0.82 * borne(e.r, 0, 1.06) + (e.air && e.gaz ? 0.16 : 0) + Math.min(e.glisse * 0.012, 0.1) * e.gaz;
      if (e.rapport !== vitesse) { if (joue && e.rapport > vitesse && e.gaz) { coupe = 0.09; EFFETS.rapport(1); if (Math.random() < m.petarade * 0.6 && tours > 0.7) EFFETS.petarade(0.35); } vitesse = e.rapport; }
      coupe = Math.max(0, coupe - dt); const k = e.arret ? 5 : but > tours ? 13 : 9; tours += (but - tours) * (1 - Math.exp(-k * dt)); if (tours > 0.985 && e.gaz) tours -= 0.03;
      const gaz = coupe > 0 ? 0.1 : e.gaz;
      if (joue && gazAvant > 0.5 && e.gaz < 0.1) { if (m.turbo && pression > 0.45) EFFETS.decharge(m.turbo * pression); if (tours > 0.6 && Math.random() < m.petarade) EFFETS.petarade(0.7 * tours); } gazAvant = e.gaz;
      pression = moteur.regler(tours, gaz, joue * 0.62);
      const v = e.v, g = borne((e.glisse - 2) / 7, 0, 1) * joue * (e.air ? 0 : 1), sec = (1 - e.mouille) * (1 - e.terre);
      vers(N.gomme.g.gain, g * 1.5 * sec); vers(N.gomme2.g.gain, g * g * 0.9 * sec); vers(N.gomme.k.frequency, 820 + v * 9 + g * 260); vers(N.gomme2.k.frequency, 1350 + v * 12);
      vers(N.mouille.g.gain, joue * (1 - e.terre) * e.mouille * borne(v / 40, 0, 1) * (0.1 + 0.16 * g)); vers(N.terre.g.gain, joue * e.terre * (e.air ? 0 : 1) * borne(v / 16, 0, 1) * (0.5 + 0.6 * g)); vers(N.grave.g.gain, joue * (e.air ? 0 : 1) * borne(v / 45, 0, 1) * (0.22 + e.terre * 0.5) * (e.dedans ? 1.3 : 1));
      vers(N.vent.g.gain, joue * borne(v / 55, 0, 1) ** 2 * 0.2 * sourd); vers(N.vent.k.frequency, 420 + v * 11); vers(N.nitro.g.gain, joue && e.nitro ? 0.3 : 0, 0.05); vers(N.nitro.k.frequency, e.nitro ? 2600 : 900, 0.35);
      vers(N.pluie.g.gain, (e.joue || e.menu ? 1 : 0.4) * e.pluie * 0.17 * sourd, 0.4); vers(N.grillons.g.gain, e.nuit * (1 - e.pluie) * 0.06 * borne(1 - v / 18, 0, 1), 0.5); vers(N.brise.g.gain, 0.05, 0.6);
      vers(N.moteurs.gain, sourd, 0.1);
    },
    /* les deux adversaires les plus proches : [{ cle, id, dist, pan, tours, gaz }] */
    autour(L) {
      if (!marche || !ctx) return; const la = new Set(L.map((x) => x.cle));
      rivaux = rivaux.filter((r) => la.has(r.cle) || (r.moteur.couper(), false));
      for (const x of L) { let r = rivaux.find((y) => y.cle === x.cle); if (!r) { const pan = ctx.createStereoPanner(); pan.connect(N.moteurs); r = { cle: x.cle, pan, moteur: creerMoteur(ctx, pan, x.id, true) }; rivaux.push(r); } vers(r.pan.pan, borne(x.pan, -0.9, 0.9)); r.moteur.regler(x.tours, x.gaz, 0.42 / (1 + (x.dist / 9) ** 1.6)); }
    },
    /* copilote : voix française installée sur l'appareil, si elle existe */
    dire(texte) { if (!marche || !window.speechSynthesis) return; const fr = speechSynthesis.getVoices().find((v) => v.lang.startsWith("fr") && v.localService); if (!fr) return; speechSynthesis.cancel(); const p = new SpeechSynthesisUtterance(texte); p.voice = fr; p.lang = "fr-FR"; p.rate = 1.3; p.volume = 0.9; speechSynthesis.speak(p); },
  };
}
