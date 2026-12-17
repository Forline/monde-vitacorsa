/* Épreuves du monde VitaCorsa : affiche de départ, drift sur le circuit, spéciale de rallye, écran de résultat. */
import * as T from "three";
import { AUTO, PNEUS, perf, surSol } from "./vc-autos.js";
import { CIELS, MOMENTS } from "./vc-ciel.js";

const $ = (id) => document.getElementById(id), borne = (v, a, b) => Math.min(b, Math.max(a, v)), angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PNEU = Object.fromEntries(PNEUS.map((p) => [p.id, p]));
export const PALIERS = [["Bronze", 4000, 900], ["Argent", 10000, 2000], ["Or", 20000, 3800]], PRIMES_RALLYE = [3600, 2500, 1800, 1200, 900, 600], DUREE_DRIFT = 90;
const PENALITE = 5, DEPART = 13, ADVERSAIRES = [["Ilona", "tramontane", 1], ["Basile", "bosco", 1.05], ["Oriane", "tramontane", 1.1], ["Milo", "kaminari", 1.17], ["Anouk", "cevenne", 1.25]];

/* Bonus de prime quand les conditions sont plus difficiles. */
export const bonusMeteo = (m) => (m.ciel === "pluie" ? 1.2 : 1) * (m.moment === "nuit" ? 1.1 : 1);
/* Ce que vaut un pneu dans une épreuve, de 0 à 1,1. */
export const valeurPneu = (id, epreuve, pluie) => { const p = PNEU[id]; return epreuve === "rallye" ? (pluie ? 0.35 * p.terre + 0.65 * p.boue : 0.75 * p.terre + 0.25 * p.boue) : pluie ? p.pluie : p.sec; };

export function creerEpreuves(K, G) {
  const { M, V, SP, partie, annoncer, scene, son } = K, { terrain, argent, chrono, RANG } = G, { CC, tg, DS, LONG, courbe, reperer, point } = terrain, n = CC.length, au = (i) => ((i % n) + n) % n;

  /* ---------- Affiche : réglages avant le départ ---------- */
  const affiche = $("affiche"), choix = { epreuve: "course", moment: "jour", ciel: "sec", pneu: "ecocity", niveau: 0 };
  const svg = (nom, o) => { const e = document.createElementNS("http://www.w3.org/2000/svg", nom); for (const k in o) e.setAttribute(k, o[k]); return e; }, f1 = (v) => v.toFixed(1);
  const cadre = (P) => { const x = P.map((p) => p[0]), y = P.map((p) => -p[1]), a = Math.min(...x), b = Math.min(...y); return `${f1(a - 14)} ${f1(b - 14)} ${f1(Math.max(...x) - a + 28)} ${f1(Math.max(...y) - b + 28)}`; };
  const chemin = (P) => "M" + P.map((p) => f1(p[0]) + " " + f1(-p[1])).join("L"), plans = { circuit: { vue: cadre(CC), d: chemin(CC) + "Z" }, rallye: { vue: cadre(SP), d: chemin(SP.filter((_, i) => i % 2 === 0)) } };
  { const p = CC[M.depart], t = tg[M.depart]; plans.circuit.ligne = `M${p[0] - t[1] * 8} ${-(p[1] + t[0] * 8)}L${p[0] + t[1] * 8} ${-(p[1] - t[0] * 8)}`; const q = SP[DEPART], u = SP[DEPART + 1], l = Math.hypot(u[0] - q[0], u[1] - q[1]), a = (u[0] - q[0]) / l, b = (u[1] - q[1]) / l; plans.rallye.ligne = `M${q[0] - b * 10} ${-(q[1] + a * 10)}L${q[0] + b * 10} ${-(q[1] - a * 10)}`; }
  const FICHES = {
    course: { titre: "Course", phrase: "Trois tours contre les autres pilotes.", plan: "circuit", niveaux: true, faits: () => [["Longueur", Math.round(LONG) + " m"], ["Virages", G.virages], ["Tours", G.TOURS]], primes: () => [0, 1, 2].map((i) => [RANG(i + 1), G.PRIMES[i] * G.NIVEAUX[choix.niveau].gain]), record: () => ["Ton meilleur tour", partie.record ? chrono(partie.record) : "Aucun"] },
    drift: { titre: "Drift", phrase: "Glisse le plus longtemps possible. Les virages jaunes comptent double.", plan: "circuit", faits: () => [["Temps", DUREE_DRIFT + " s"], ["Virages doublés", zones.length], ["Multiplicateur", "× 5"]], primes: () => PALIERS.map(([nom, seuil, g]) => [nom + ", " + seuil.toLocaleString("fr-FR") + " pts", g]).reverse(), record: () => ["Ton meilleur score", partie.records.drift ? Math.round(partie.records.drift).toLocaleString("fr-FR") + " pts" : "Aucun"] },
    rallye: { titre: "Rallye", phrase: "Une spéciale contre la montre. Écoute ton copilote.", plan: "rallye", faits: () => [["Longueur", "1,2 km"], ["Virages", notes.filter((x) => x.type === "virage").length], ["Sauts", M.sauts.length]], primes: () => [0, 1, 2].map((i) => [RANG(i + 1), PRIMES_RALLYE[i]]), record: () => ["Ton meilleur temps", partie.records.rallye ? chrono(partie.records.rallye) : "Aucun"] },
  };
  function boutons(boite, L, cle) { for (const { id, nom } of L) { const b = document.createElement("button"); b.type = "button"; b.textContent = nom; b.dataset.val = id; b.addEventListener("click", () => { choix[cle] = cle === "niveau" ? +id : id; remplir(); }); $(boite).append(b); } }
  boutons("affiche-epreuves", Object.entries(FICHES).map(([id, f]) => ({ id, nom: f.titre })), "epreuve"); boutons("affiche-niveaux", G.NIVEAUX.map((v, i) => ({ id: i, nom: v.nom })), "niveau"); boutons("affiche-moments", MOMENTS.map((m) => ({ id: m.id, nom: m.id === "couchant" ? "Couchant" : m.nom })), "moment"); boutons("affiche-ciels", CIELS, "ciel");
  const cartes = PNEUS.map((p) => { const b = document.createElement("button"); b.type = "button"; b.className = "gomme"; b.innerHTML = "<span><b></b><em>Conseillé</em></span><i></i><small></small>"; b.querySelector("b").textContent = p.nom; b.addEventListener("click", () => { choix.pneu = p.id; remplir(); }); $("affiche-pneus").append(b); return b; });
  const possede = (id) => partie.acquis[partie.auto].includes("pneu:" + id);
  function remplir() {
    const F = FICHES[choix.epreuve], pluie = choix.ciel === "pluie", P = plans[F.plan], bonus = bonusMeteo(choix); affiche.dataset.epreuve = choix.epreuve; $("affiche-titre").textContent = F.plan === "rallye" ? "Spéciale de la vallée" : "Circuit VitaCorsa"; $("affiche-phrase").textContent = F.phrase;
    for (const [b, c] of [["affiche-epreuves", "epreuve"], ["affiche-niveaux", "niveau"], ["affiche-moments", "moment"], ["affiche-ciels", "ciel"]]) for (const x of $(b).children) x.setAttribute("aria-pressed", x.dataset.val === String(choix[c]));
    $("affiche-carte").setAttribute("viewBox", P.vue); for (const i of ["affiche-bord", "affiche-piste"]) $(i).setAttribute("d", P.d); $("affiche-ligne").setAttribute("d", P.ligne); $("affiche-zones").setAttribute("d", choix.epreuve === "drift" ? zones.map((z) => chemin(z.map((i) => CC[i]))).join("") : choix.epreuve === "rallye" ? boues.map((z) => chemin(z.map((i) => SP[i]))).join("") : "");
    $("affiche-niveau").hidden = !F.niveaux; $("affiche-faits").replaceChildren(...F.faits().map(([a, b]) => { const d = document.createElement("div"); d.innerHTML = "<dt></dt><dd></dd>"; d.firstChild.textContent = a; d.lastChild.textContent = b; return d; }));
    $("affiche-primes").replaceChildren(...F.primes().map(([a, g]) => { const li = document.createElement("li"); li.innerHTML = "<b></b><span></span>"; li.firstChild.textContent = a; li.lastChild.textContent = argent(g * bonus); return li; })); $("affiche-bonus").textContent = bonus > 1 ? "+" + Math.round((bonus - 1) * 100) + " % pour la météo" : "Nuit et pluie paient plus"; $("affiche-bonus").classList.toggle("la", bonus > 1);
    const V4 = PNEUS.map((p) => valeurPneu(p.id, choix.epreuve, pluie)), mieux = Math.max(...V4); cartes.forEach((b, i) => { const p = PNEUS[i]; b.setAttribute("aria-pressed", p.id === choix.pneu); b.classList.toggle("conseil", V4[i] === mieux); b.style.setProperty("--v", borne((V4[i] - 0.3) / 0.8, 0.06, 1)); b.querySelector("small").textContent = possede(p.id) ? "À toi" : argent(p.prix); });
    const [r, t] = F.record(); $("affiche-record-nom").textContent = r; $("affiche-record").textContent = t; $("affiche-auto").textContent = AUTO[partie.auto].nom;
    const prix = possede(choix.pneu) ? 0 : PNEU[choix.pneu].prix, b = $("affiche-partir"), manque = prix - partie.argent; b.disabled = manque > 0; b.textContent = manque > 0 ? "Il te manque " + argent(manque) : prix ? "Acheter " + PNEU[choix.pneu].nom + " et partir" : choix.epreuve === "course" ? "Rejoindre la grille" : "Prendre le départ";
  }
  function inscrire(epreuve) { K.relacher(); Object.assign(choix, { epreuve: epreuve || "course", moment: partie.meteo.moment, ciel: partie.meteo.ciel, pneu: partie.autos[partie.auto].pneu, niveau: G.course.niveau }); remplir(); son.effet("ouvrir"); if (!affiche.open) affiche.showModal(); $("affiche-partir").focus(); }
  $("affiche-fermer").addEventListener("click", () => affiche.close()); affiche.addEventListener("click", (ev) => { if (ev.target === affiche) affiche.close(); }); affiche.addEventListener("close", () => K.toile.focus());
  $("affiche-partir").addEventListener("click", () => {
    const r = partie.autos[partie.auto]; if (!possede(choix.pneu)) { const p = PNEU[choix.pneu]; if (partie.argent < p.prix) return; partie.argent -= p.prix; partie.acquis[partie.auto].push("pneu:" + p.id); G.compter(); G.noter("pieces", 1); }
    r.pneu = choix.pneu; G.garder(); G.course.niveau = choix.niveau; K.cibler(K.lieu(choix.epreuve === "rallye" ? "rallye" : "circuit")); affiche.close(); relancer(choix.epreuve);
  });
  function relancer(e) { if (e === "course") G.lancer(); else if (e === "drift") lancerDrift(); else lancerRallye(); }
  function preparer() { K.meteo.changer(choix.moment, choix.ciel, true); K.meteo.figer(true); K.auto().regler(partie.autos[partie.auto]); K.regler(); }
  const prime = (g) => Math.round(g * bonusMeteo(K.meteo.cible) / 10) * 10;

  /* ---------- Décompte commun ---------- */
  const D = { phase: "", t: 0 }; let chiffre = 0;
  function decompter(dt) { D.t += dt; const k = 3 - Math.floor(D.t); if (k !== chiffre) { chiffre = k; const e = $("decompte"); e.hidden = false; e.textContent = k > 0 ? k : "Partez !"; e.classList.remove("bat"); void e.offsetWidth; e.classList.add("bat"); son.effet(k > 0 ? "feu" : "vert"); } if (k > 0) return false; setTimeout(() => { $("decompte").hidden = true; }, 900); return true; }

  /* ---------- Drift ---------- */
  const zones = (() => {      // les virages les plus marqués comptent double
    const L = []; let z = null; for (let i = 0; i < n; i++) { if (courbe[i] > 1 / 52) { z = z || []; z.push(i); } else if (z) { if (z.length * DS > 16) L.push(z); z = null; } } const poids = (a) => a.reduce((s, i) => s + courbe[i], 0);
    return L.sort((a, b) => poids(b) - poids(a)).slice(0, 4).map((a) => { const m = Math.round(7 / DS); return Array.from({ length: a.length + 2 * m }, (_, k) => au(a[0] - m + k)); });
  })(), dansZone = new Uint8Array(n); zones.forEach((z, k) => z.forEach((i) => { dansZone[i] = k + 1; }));
  const ruban = (() => {
    const P = [], C = [], I = []; for (const z of zones) z.forEach((i, j) => { const b = P.length / 3; for (const [o, a] of [[-5.3, 0.85], [-4.95, 0.85], [-4.94, 0.1], [4.94, 0.1], [4.95, 0.85], [5.3, 0.85]]) { const x = CC[i][0] - tg[i][1] * o, y = CC[i][1] + tg[i][0] * o; P.push(x, K.sol(x, y) + 0.05, -y); C.push(1, 0.78, 0.16, a); } if (j) for (let k = 0; k < 5; k++) I.push(b - 6 + k, b - 5 + k, b + k, b - 5 + k, b + 1 + k, b + k); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 4)); g.setIndex(I); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; scene.add(m); return m;
  })();
  $("carte-zones").setAttribute("d", zones.map((z) => chemin(z.map((i) => CC[i]))).join(""));
  const dr = { reste: 0, score: 0, chaine: 0, mult: 1, tenu: 0, calme: 0, meilleure: 0, deg: 0, ref: {}, dit: "" };
  const lancerDrift = () => G.voile(async () => {
    G.entrer("drift"); preparer(); const p = point(terrain.S0 + LONG - 6, 0); K.poser(p.x, p.y, p.a); Object.assign(dr, { reste: DUREE_DRIFT, score: 0, chaine: 0, mult: 1, tenu: 0, calme: 0, meilleure: 0, deg: 0, ref: { i: p.i }, palier: -1 }); D.phase = "decompte"; D.t = 0; chiffre = 0; V.jus = K.perf().nitro; ruban.visible = true; $("carte-zones").style.display = ""; $("derive").hidden = false; afficherDrift(true); K.toile.focus();
  });
  const total = () => dr.score + dr.chaine * dr.mult;
  function encaisser() { if (!dr.chaine) return; const g = dr.chaine * dr.mult; dr.score += g; dr.meilleure = Math.max(dr.meilleure, g); G.noter("driftChaine", g, "max"); if (g > 150) { flotter("+" + Math.round(g).toLocaleString("fr-FR"), "bien"); son.effet("passage"); } vider(); }
  function vider() { dr.chaine = 0; dr.mult = 1; dr.tenu = 0; dr.calme = 0; }
  function perdre(mot) { if (D.phase !== "jeu" || dr.chaine < 1) return; if (dr.chaine > 60) { flotter(mot, "perdu"); son.effet("perdu"); } vider(); }
  let effacer = 0; function flotter(t, genre) { const e = $("derive-mot"); e.textContent = t; e.className = "la " + genre; clearTimeout(effacer); effacer = setTimeout(() => { e.className = ""; }, 1300); }
  function deriver(dt) {
    if (D.phase === "decompte") { if (decompter(dt)) D.phase = "jeu"; return; } if (D.phase !== "jeu") { if (D.phase === "fini" && (D.t -= dt) < 0) { D.phase = ""; finirDrift(); } return; }
    dr.reste -= dt; reperer(dr.ref, V.x, V.y); const piste = K.route() && dr.ref.loin < 9; dr.deg = Math.abs(V.v) > 7 ? (Math.atan2(V.glisse, Math.abs(V.v)) * 180) / Math.PI : 0; dr.zone = dansZone[dr.ref.i] > 0;
    if (!piste) perdre("Sortie de piste"); else if (dr.deg > 8) { dr.chaine += (Math.min(dr.deg, 50) / 24) * Math.abs(V.v) * 3.4 * (dr.zone ? 2 : 1) * dt; dr.tenu += dt; dr.calme = 0; const m = Math.min(5, 1 + Math.floor(dr.tenu / 2)); if (m > dr.mult) { dr.mult = m; son.effet("multiple", m - 1); } } else if (dr.chaine && (dr.calme += dt) > 1.3) encaisser();
    if (dr.reste <= 0) { dr.reste = 0; encaisser(); D.phase = "fini"; D.t = 1.6; annoncer("Temps écoulé"); son.effet("vert"); }
  }
  function afficherDrift() {
    const s = total(), k = PALIERS.filter(([, seuil]) => s >= seuil).length, but = PALIERS[Math.min(k, 2)]; $("derive-temps").textContent = Math.ceil(dr.reste); $("derive-score").textContent = Math.round(dr.score).toLocaleString("fr-FR"); $("derive-but").textContent = k === 3 ? "Or atteint" : but[0] + " à " + but[1].toLocaleString("fr-FR"); $("derive").style.setProperty("--p", borne(s / PALIERS[2][1], 0, 1));
    [...$("derive-paliers").children].forEach((e, i) => e.classList.toggle("la", i < k)); if (k - 1 > dr.palier && D.phase === "jeu") { dr.palier = k - 1; annoncer(PALIERS[k - 1][0] + " atteint"); son.effet("etoile"); }
    const c = $("derive-chaine"); c.classList.toggle("la", dr.chaine > 20); c.classList.toggle("double", !!dr.zone && dr.deg > 8); if (dr.chaine > 0) { $("derive-points").textContent = Math.round(dr.chaine).toLocaleString("fr-FR"); $("derive-mult").textContent = "× " + dr.mult; $("derive-angle").textContent = Math.round(dr.deg) + "°"; c.style.setProperty("--a", borne(dr.deg / 50, 0, 1)); c.style.setProperty("--m", dr.mult === 5 ? 1 : (dr.tenu % 2) / 2); }
  }
  PALIERS.forEach(([, seuil]) => { const i = document.createElement("i"); i.style.left = (seuil / PALIERS[2][1]) * 100 + "%"; $("derive-paliers").append(i); });
  function finirDrift() {
    const s = dr.score, k = PALIERS.filter(([, seuil]) => s >= seuil).length, gain = prime((k ? PALIERS[k - 1][2] : s < 500 ? 0 : 200) + Math.min(s / 25, 1200)), neuf = s > (partie.records.drift || 0); if (neuf) partie.records.drift = s; G.noter("drifts", 1); G.noter("driftScore", s, "max"); G.noter("driftMedaille", k, "max");
    G.montrerBilan({ lieu: "circuit", rang: k ? 4 - k : 9, titre: k ? PALIERS[k - 1][0] : Math.round(s).toLocaleString("fr-FR"), mot: k === 3 ? "Drift parfaitement maîtrisé" : k ? "Encore " + Math.round(PALIERS[k][1] - s).toLocaleString("fr-FR") + " points pour " + (k === 1 ? "l'argent" : "l'or") : "Vise " + PALIERS[0][1].toLocaleString("fr-FR") + " points pour le bronze", paliers: PALIERS.map(([nom, seuil], i) => ({ nom, seuil: seuil.toLocaleString("fr-FR"), la: i < k })), faits: [["Score", Math.round(s).toLocaleString("fr-FR") + " pts", neuf], ["Meilleure glisse", Math.round(dr.meilleure).toLocaleString("fr-FR") + " pts"]], gain, encore: lancerDrift, fete: k === 3 });
  }

  /* ---------- Rallye ---------- */
  const NS = SP.length, ARRIVEE = NS - 12, PARTIELS = [1, 2].map((k) => Math.floor(DEPART + ((NS - 25) * k) / 3)), ts = SP.map((_, i) => { const a = SP[Math.max(0, i - 1)], b = SP[Math.min(NS - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const virage = (() => { const c = SP.map((_, i) => { const a = ts[Math.max(0, i - 2)], b = ts[Math.min(NS - 1, i + 2)]; return angle(Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])) / 8; }); return c.map((_, i) => { let s = 0, w = 0; for (let k = -3; k <= 3; k++) if (c[i + k] !== undefined) { s += c[i + k]; w++; } return s / w; }); })();
  const boues = (() => { const L = []; let z = null; SP.forEach((p, i) => { if (p[3] > 0.45) { z = z || []; z.push(i); } else if (z) { L.push(z); z = null; } }); return L; })();
  const MOTS = { 2: "serré", 3: "", 4: "", 5: "", 6: "à fond" }, notes = (() => {      // ce que lit le copilote : 2 très serré, 6 presque droit
    const L = []; let z = null; const clore = () => { if (!z) return; const fort = Math.max(...z.map((i) => Math.abs(virage[i]))), r = 1 / fort, k = r < 20 ? 2 : r < 30 ? 3 : r < 48 ? 4 : r < 80 ? 5 : 6, total = z.reduce((s, i) => s + virage[i] * 2, 0); if (Math.abs(total) > 0.2) L.push({ i: z[0], fin: z[z.length - 1], type: "virage", sens: total > 0 ? "Gauche" : "Droite", k, texte: (total > 0 ? "Gauche " : "Droite ") + k, mot: MOTS[k] }); z = null; };
    for (let i = DEPART; i < ARRIVEE; i++) { const v = virage[i]; if (Math.abs(v) > 1 / 130) { if (z && Math.sign(virage[z[0]]) !== Math.sign(v)) clore(); z = z || []; z.push(i); } else clore(); } clore();
    for (const s of M.sauts) L.push({ i: Math.max(DEPART, s - 4), fin: s + 4, type: "saut", texte: "Saut" }); for (const b of boues) L.push({ i: b[0], fin: b[b.length - 1], type: "boue", texte: "Boue" }); return L.sort((a, b) => a.i - b.i);
  })();
  function allure(id, eau) {      // temps de passage d'un pilote, calculé avec sa voiture et les mêmes conditions que toi
    const P = perf(id, { pneu: "trailforce", aileron: "origine", moteur: 1, freins: 1, chassis: 1, nitro: 0 }), v = new Float32Array(NS), t = new Float32Array(NS); for (let i = 0; i < NS; i++) { const s = surSol(P, "spec", eau, SP[i][3]); v[i] = Math.min(s.max * 0.9, Math.sqrt(s.adh / Math.max(Math.abs(virage[i]), 1e-3))); }
    for (let i = NS - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 8 * 2)); v[DEPART] = 1; for (let i = DEPART + 1; i < NS; i++) { v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * 6.5 * 2)); t[i] = t[i - 1] + 2 / ((v[i] + v[i - 1]) / 2); } return t;
  }
  const ra = { t: 0, i: 0, loin: 0, perdu: 0, pen: 0, note: 0, partiel: 0, temps: [], rivaux: [], bout: 0 };
  const poserSpec = (i) => { const p = SP[i], t = ts[i]; K.poser(p[0], p[1], Math.atan2(-t[0], t[1])); };
  const lancerRallye = () => G.voile(async () => {
    G.entrer("rallye"); preparer(); const eau = choix.ciel === "pluie" ? 1 : 0; ra.rivaux = ADVERSAIRES.map(([nom, id, k]) => { const t = allure(id, eau); return { nom, id, t: t.map((x) => x * k * 1.04) }; }).sort((a, b) => a.t[ARRIVEE] - b.t[ARRIVEE]);
    poserSpec(DEPART - 3); Object.assign(ra, { t: 0, i: DEPART - 3, loin: 0, perdu: 0, pen: 0, note: 0, partiel: 0, temps: [], remplace: 0, air: 0, dit: -1 }); D.phase = "decompte"; D.t = -0.6; chiffre = 9; V.jus = K.perf().nitro; $("rallye").hidden = false; $("rallye-ecart").textContent = ""; afficherRallye(); K.toile.focus();
  });
  function situer() { let b = ra.i, d = 1e9; for (let k = Math.max(0, ra.i - 6); k <= Math.min(NS - 1, ra.i + 16); k++) { const e = (SP[k][0] - V.x) ** 2 + (SP[k][1] - V.y) ** 2; if (e < d) { d = e; b = k; } } ra.loin = Math.sqrt(d); if (ra.loin < 22) ra.i = b; }
  function remettre() { if (D.phase !== "jeu") return; poserSpec(Math.max(DEPART, ra.i - 1)); ra.pen += PENALITE; ra.remplace++; ra.perdu = 0; annoncer("Remis en piste, +" + PENALITE + " s"); }
  function rouler(dt) {
    if (D.phase === "decompte") { if (decompter(dt)) D.phase = "jeu"; return; } if (D.phase !== "jeu") { if (D.phase === "fini" && (D.t -= dt) < 0) { D.phase = ""; finirRallye(); } return; }
    ra.t += dt; situer(); const temps = ra.t + ra.pen;
    if (ra.partiel < 2 && ra.i >= PARTIELS[ra.partiel]) { const e = temps - ra.rivaux[0].t[PARTIELS[ra.partiel]]; ra.temps.push(temps); ra.partiel++; $("rallye-ecart").textContent = (e > 0 ? "+" : "−") + Math.abs(e).toFixed(1).replace(".", ",") + " s"; $("rallye-ecart").className = e > 0 ? "moins" : "mieux"; annoncer("Partiel " + ra.partiel + "  " + chrono(temps)); son.effet("passage"); }
    const v = Math.max(Math.abs(V.v), 6); while (ra.note < notes.length && notes[ra.note].fin < ra.i) ra.note++; const N = notes[ra.note]; if (N && ra.dit < ra.note && (N.i - ra.i) * 2 < v * 2.3 + 12) { ra.dit = ra.note; const S = notes[ra.note + 1]; let t = N.texte + (N.mot ? " " + N.mot : ""); if (S && (S.i - N.fin) * 2 < 22) { t += ", " + S.texte.toLowerCase(); ra.dit++; } son.dire(t); }
    ra.perdu = ra.loin > 10 ? ra.perdu + dt : Math.min(ra.perdu, 0); if (ra.perdu > 1.4) { ra.perdu = -4; annoncer(K.TOUCHE ? "Touche « Revenir en piste »" : "Appuie sur R pour revenir en piste"); }
    if (ra.i >= ARRIVEE) { ra.fin = temps; D.phase = "fini"; D.t = 1.8; const rang = 1 + ra.rivaux.filter((r) => r.t[ARRIVEE] < temps).length; annoncer("Arrivée  " + chrono(temps)); son.effet(rang < 4 ? "foule" : "passage"); }
  }
  const COURBES = { 6: 18, 5: 34, 4: 55, 3: 82, 2: 125 };
  function dessin(N) {      // flèche courbée selon le virage
    if (N.type === "saut") return "M4 24h7l7-9M18 15c3-5 7-5 10 0M24 14.500l4 .8.600-4"; if (N.type === "boue") return "M16 5c5 7 7 10 7 13a7 7 0 01-14 0c0-3 2-6 7-13z";
    const a = (COURBES[N.k] * Math.PI) / 180, s = N.sens === "Gauche" ? -1 : 1, r = 15 / Math.max(a, 0.5), P = []; let x = 16, y = 22, t = 0; for (let i = 0; i <= 12; i++) { P.push(f1(x) + " " + f1(y)); x += s * Math.sin(t) * (r * a) / 12; y -= Math.cos(t) * (r * a) / 12; t += a / 12; } const u = (d) => `L${f1(x + s * Math.sin(a + d) * 6)} ${f1(y - Math.cos(a + d) * 6)}`; return `M16 29V22L${P.join("L")}M${f1(x)} ${f1(y)}${u(2.5)}M${f1(x)} ${f1(y)}${u(-2.5)}`;
  }
  function afficherRallye() {
    $("rallye-temps").textContent = chrono(D.phase === "fini" ? ra.fin : ra.t + ra.pen); const p = borne((ra.i - DEPART) / (ARRIVEE - DEPART), 0, 1); $("rallye-barre").style.setProperty("--p", p); $("rallye-reste").textContent = Math.max(0, Math.round(((ARRIVEE - ra.i) * 2) / 10) * 10) + " m";
    const N = notes[ra.note], S = notes[ra.note + 1]; $("note").hidden = !N; if (!N) return; const cle = ra.note; if (cle !== ra.vu) { ra.vu = cle; $("note").className = "note " + N.type + (N.k ? " n" + N.k : ""); $("note-dessin").setAttribute("d", dessin(N)); $("note-texte").textContent = N.texte; $("note-suite").textContent = S ? "puis " + S.texte.toLowerCase() : "puis l'arrivée"; } const d = Math.max(0, (N.i - ra.i) * 2); $("note-dist").textContent = d < 8 ? "Maintenant" : Math.round(d / 10) * 10 + " m";
  }
  PARTIELS.forEach((i) => { const e = document.createElement("i"); e.style.left = ((i - DEPART) / (ARRIVEE - DEPART)) * 100 + "%"; $("rallye-barre").append(e); });
  $("carte-spec").setAttribute("d", plans.rallye.d);
  function finirRallye() {
    const moi = ra.fin, L = [...ra.rivaux.map((r) => ({ nom: r.nom, auto: AUTO[r.id].nom, t: r.t[ARRIVEE] })), { nom: "Toi", moi: true, auto: AUTO[partie.auto].nom, t: moi }].sort((a, b) => a.t - b.t), rang = L.findIndex((x) => x.moi) + 1, neuf = !partie.records.rallye || moi < partie.records.rallye, pluie = K.meteo.cible.ciel === "pluie", pneu = partie.autos[partie.auto].pneu; if (neuf) partie.records.rallye = moi;
    G.noter("rallyes", 1); if (!ra.remplace) G.noter("rallyePropre", 1); if (rang < 4) { G.noter("rallyePodium", 1); if (pluie) G.noter("podiumPluie", 1); } if (rang === 1) G.noter("rallyeVictoire", 1); if (pneu === "trailforce") G.noter("trailforce", 1);
    G.montrerBilan({ lieu: "rallye", rang, titre: RANG(rang), mot: rang === 1 ? "Meilleur temps de la spéciale" : valeurPneu(pneu, "rallye", pluie) < 0.8 ? "Avec des pneus TrailForce, tu gagnerais beaucoup de temps" : rang < 4 ? "Tu montes sur le podium" : "Termine dans les trois premiers pour le podium", lignes: L, faits: [["Temps", chrono(moi), neuf], ...(ra.pen ? [["Pénalités", "+" + ra.pen + " s"]] : []), ["Écart avec le premier", rang === 1 ? "Aucun" : "+" + (moi - L[0].t).toFixed(1).replace(".", ",") + " s"]], gain: prime(PRIMES_RALLYE[rang - 1]), encore: lancerRallye, fete: rang === 1 });
  }
  for (const b of document.querySelectorAll(".epreuve-quitter")) b.addEventListener("click", () => { const l = G.mode() === "rallye" ? "rallye" : "circuit"; G.voile(() => G.sortir(K.lieu(l))); }); $("rallye-replacer").addEventListener("click", () => { remettre(); K.toile.focus(); });

  return {
    inscrire, choix, preparer, prime, ouvert: () => affiche.open, D, dr, ra, notes, zones, boues, ARRIVEE, ts, virage, allure, lancerDrift, lancerRallye, relancer,
    ranger() { D.phase = ""; ruban.visible = false; $("carte-zones").style.display = "none"; for (const i of ["derive", "rallye", "decompte"]) $(i).hidden = true; },
    fige: (m) => (m === "drift" || m === "rallye") && D.phase !== "jeu" && D.phase !== "fini", choc(f) { if (f > 3) perdre("Choc"); }, remettre, revenir() { const p = point(dr.ref.i * DS + LONG, 0); perdre("Remis en piste"); K.poser(p.x, p.y, p.a); },
    avancer(m, dt) { if (m === "drift") deriver(dt); else rouler(dt); }, afficher(m) { if (m === "drift") afficherDrift(); else afficherRallye(); },
  };
}
