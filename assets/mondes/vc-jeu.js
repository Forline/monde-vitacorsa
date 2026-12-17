/* Jeu du monde VitaCorsa : partie enregistrée, salon, garage, course, résultats, effets.
   La monnaie (VC) est fictive. La partie reste dans le navigateur du visiteur. */
import * as T from "three";
import { AUTOS, AUTO, PNEUS, JANTES, TEINTES, COULEURS, AMELIORATIONS, PRIX_NIVEAUX, PRIX_AILERON, PRIX_BANDES, PRIX_TEINTE, reglageDepart, perf, pointe, surSol } from "./vc-autos.js";
import { creerDefis } from "./vc-defis.js";
import { creerEpreuves } from "./vc-epreuves.js";

export const KMH = 6;      // vitesse affichée : 1 m/s du monde = 6 km/h au compteur
const $ = (id) => document.getElementById(id), borne = (v, a, b) => Math.min(b, Math.max(a, v)), doux = (k, dt) => 1 - Math.exp(-k * dt);
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)), attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const argent = (n) => Math.round(n).toLocaleString("fr-FR").replace(/\s/g, " ") + " VC", chrono = (t) => Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0").replace(".", ",");
const CLE = "vc-partie", NIVEAUX = [{ nom: "Facile", k: 0.83, gain: 1 }, { nom: "Normal", k: 0.95, gain: 1.5 }, { nom: "Expert", k: 1.05, gain: 2.2 }];
const PRIMES = [4000, 2800, 2000, 1400, 1000, 700], TOURS = 3, PILOTES = ["Nino", "Ada", "Marlo", "Suki", "Tess"], RANG = (n) => (n === 1 ? "1er" : n + "e");
const acquisDepart = (id) => { const r = reglageDepart(id); return ["pneu:" + r.pneu, "jante:" + r.jante, "teinte:" + r.teinte, "couleur:" + r.couleur]; };

/* ---------- Partie enregistrée ---------- */
export function lirePartie() {
  const p = { argent: 1000, auto: "gt", autos: {}, acquis: {}, vus: [], record: 0, camera: 0, son: true, meteo: { moment: "couchant", ciel: "sec", vivante: true }, records: {}, stats: {}, defis: [] };
  try {
    const s = JSON.parse(localStorage.getItem(CLE)) || {};
    if (Number.isFinite(s.argent)) p.argent = Math.max(0, s.argent);
    for (const a of AUTOS) if (s.autos && s.autos[a.id]) { p.autos[a.id] = { ...reglageDepart(a.id), ...s.autos[a.id] }; p.acquis[a.id] = (s.acquis && s.acquis[a.id]) || acquisDepart(a.id); }
    if (Array.isArray(s.vus)) p.vus = s.vus; if (s.record > 0) p.record = s.record; if (s.camera >= 0 && s.camera < 4) p.camera = s.camera;
    if (s.son === false) p.son = false; if (s.meteo && ["jour", "couchant", "nuit"].includes(s.meteo.moment)) p.meteo = { moment: s.meteo.moment, ciel: s.meteo.ciel === "pluie" ? "pluie" : "sec", vivante: s.meteo.vivante !== false };
    if (s.records && typeof s.records === "object") p.records = s.records; if (s.stats && typeof s.stats === "object") p.stats = s.stats; if (Array.isArray(s.defis)) p.defis = s.defis;
    if (p.autos[s.auto]) p.auto = s.auto;
  } catch (e) { /* navigation privée : la partie dure le temps de la visite */ }
  if (!p.autos.gt) { p.autos.gt = reglageDepart("gt"); p.acquis.gt = acquisDepart("gt"); }
  return p;
}

/* ---------- Flammes de nitro et fumée ---------- */
export function creerEffets(scene, infos, uAmbiance) {
  const lueur = new T.MeshBasicMaterial({ color: new T.Color(0.12, 0.5, 2.2), transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, fog: false }), coeur = new T.MeshBasicMaterial({ color: new T.Color(1.2, 1.5, 2.2), transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const cone = new T.ConeGeometry(0.075, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), N = 70, P = new Float32Array(N * 3), E = new Float32Array(N * 3), vit = new Float32Array(N * 3); let n = 0, reste = 0;
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("etat", new T.BufferAttribute(E, 3));
  const nuage = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { haut: { value: 900 }, clarte: uAmbiance },
    vertexShader: "attribute vec3 etat; varying vec2 e; uniform float haut; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = etat.x <= 0. ? 0. : min(haut * etat.y / max(-p.z, .5), 420.); e = etat.xz; }",
    fragmentShader: "varying vec2 e; uniform float clarte; void main(){ float d = length(gl_PointCoord - .5) * 2.; vec3 c = e.y > 1.5 ? vec3(.62, .67, .73) : mix(vec3(.78, .74, .72), vec3(.62, .47, .32), e.y); gl_FragColor = vec4(c * clarte, smoothstep(1., .1, d) * e.x * (e.y > 1.5 ? .20 : .34)); }",
  }));
  nuage.frustumCulled = false; scene.add(nuage);
  return {
    equiper(auto) { auto.flammes = new T.Group(); for (const [x, y, z] of infos[auto.id].echap) for (const [m, k] of [[lueur, 1], [coeur, 0.5]]) { const f = new T.Mesh(cone, m); f.position.set(x, z, -y); f.userData.k = k; auto.flammes.add(f); } auto.flammes.visible = false; auto.caisse.add(auto.flammes); },
    flammes(auto, oui) { auto.flammes.visible = oui; if (oui) for (const f of auto.flammes.children) { const k = f.userData.k; f.scale.set(k * 1.1, k * 1.1, k * (0.6 + Math.random() * 0.5)); } },
    souffler(dt, points, debit, terre) {
      reste += debit * dt;
      while (reste > 1) { reste--; const [x, y, z] = points[n % points.length]; P.set([x + Math.random() * 0.3 - 0.15, y + 0.15, z + Math.random() * 0.3 - 0.15], n * 3); E.set([1, 0.7, terre], n * 3); vit.set([Math.random() - 0.5, 0.5 + Math.random() * 0.5, Math.random() - 0.5], n * 3); n = (n + 1) % N; }
      for (let i = 0; i < N; i++) if (E[i * 3] > 0) { E[i * 3] -= dt * 1.1; E[i * 3 + 1] += dt * 2.6; for (let k = 0; k < 3; k++) P[i * 3 + k] += vit[i * 3 + k] * dt; }
      g.attributes.position.needsUpdate = g.attributes.etat.needsUpdate = true;
    },
    cadrer(h) { nuage.material.uniforms.haut.value = h; },
  };
}

/* ---------- Jeu ---------- */
export function creerJeu(K) {
  const { scene, camera, M, V, J, vue, sol, fabrique, infos, partie, annoncer, petit, parNom, son } = K, jeu = $("jeu");
  let mode = "libre", occupe = false, adresse = null;
  const changerMode = (m) => { mode = jeu.dataset.mode = m; document.documentElement.dataset.mode = m; if (K.meteo) K.meteo.abriter(m === "salon" || m === "garage" ? 1 : m === "bilan" ? 0.5 : 0); };
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(partie)); } catch (e) { /* sans effet */ } };
  const bourses = document.querySelectorAll(".bourse b");
  function compter() { bourses.forEach((b) => { b.textContent = argent(partie.argent).slice(0, -3); }); }
  function crediter(n, motif) { partie.argent += n; garder(); compter(); son.effet("argent"); if (motif) annoncer(motif + "  +" + argent(n), true); document.querySelectorAll(".bourse").forEach((b) => { b.classList.remove("plus"); void b.offsetWidth; b.classList.add("plus"); }); }
  compter(); changerMode("libre");
  async function voile(faire) {
    if (occupe) return; occupe = true; K.relacher(); $("voile").classList.add("la"); await attendre(280);
    try { await faire(); } catch (e) { console.error(e); annoncer("Un modèle 3D n'a pas pu se charger. Réessaie."); await sortir(K.lieu("atelier")).catch(() => {}); }
    K.poserCamera(); $("voile").classList.remove("la"); occupe = false;
  }

  /* mesures comparées à la voiture du joueur */
  const MESURES = [["Vitesse", (p) => pointe(p) / 56, (p) => Math.round(pointe(p) * KMH) + " km/h"], ["Accélération", (p) => p.acc / 18], ["Route sèche", (p) => p.adh / 26], ["Sous la pluie", (p) => surSol(p, "route", 1).adh / 26], ["Terre et boue", (p) => (surSol(p, "spec", 0, 0).adh + surSol(p, "spec", 0, 1).adh) / 2 / 13]];
  function mesurer(boite, p, ref) {
    if (!boite.children.length) for (const [n] of MESURES) { const d = document.createElement("div"); d.innerHTML = `<dt>${n}</dt><dd><i></i><b></b></dd>`; boite.append(d); }
    MESURES.forEach(([, f, texte], i) => { const d = boite.children[i], v = borne(f(p), 0.04, 1), r = ref ? borne(f(ref), 0.04, 1) : v; d.style.setProperty("--v", v); d.style.setProperty("--r", r); d.classList.toggle("mieux", v > r + 0.004); d.classList.toggle("moins", v < r - 0.004); d.querySelector("b").textContent = texte ? texte(p) : (v * 10).toFixed(1).replace(".", ","); });
  }
  const maPerf = () => perf(partie.auto, partie.autos[partie.auto]);

  /* plan tournant, partagé par le salon, le garage et le podium */
  const plan = { x: 0, y: 0, h: 0, d: 6, but: new T.Vector3(), oeil: new T.Vector3(), vise: new T.Vector3(), base: 0, marge: 9, haut: 0.12 }, v3 = new T.Vector3();
  const repere = (l, u, w, z) => ({ x: l.x + l.ny * u + l.nx * w, y: l.y - l.nx * u + l.ny * w, h: l.z + z, face: Math.atan2(-l.nx, l.ny) });
  function viser(p, d, marge = 9) { Object.assign(plan, { x: p.x, y: p.y, h: p.h, d, base: p.face, marge }); plan.but.set(p.x, p.h + 0.62, -p.y); vue.a = p.face; vue.b = plan.haut; vue.d = 1; vue.libre = 0; }
  function cadrerPlan(dt, direct) {
    const portrait = innerWidth < innerHeight, large = innerWidth > 799 || innerHeight <= 520, cb = Math.cos(vue.b), d = plan.d * vue.d * (portrait ? 1.85 : 1);
    vue.a = plan.base + borne(angle(vue.a - plan.base), -plan.marge, plan.marge); vue.b = borne(vue.b, 0.02, 0.75);
    if (vue.id === null && vue.libre <= 0 && plan.marge < 4) vue.a += angle(plan.base - vue.a) * doux(1.5, dt); if (vue.id === null) vue.libre -= dt;
    v3.set(plan.but.x + Math.sin(vue.a) * cb * d, plan.but.y + Math.sin(vue.b) * d, plan.but.z + Math.cos(vue.a) * cb * d); v3.y = Math.max(v3.y, sol(v3.x, -v3.z) + 0.3);
    const k = direct ? 1 : doux(6, dt); plan.oeil.lerp(v3, k); plan.vise.lerp(plan.but, k); camera.position.copy(plan.oeil); camera.lookAt(plan.vise); camera.fov = portrait ? 46 : 38;
    const W = innerWidth, H = innerHeight, dx = large && mode !== "salon" ? Math.min(innerHeight <= 520 ? 0.24 : 0.17, 300 / W) : 0, dy = large ? (mode === "salon" ? 0.11 : 0) : mode === "salon" ? 0.17 : 0.2;
    camera.setViewOffset(W, H, W * dx, H * dy, W, H);
  }

  /* ---------- Salon ---------- */
  const vitrine = {}, salon = { n: 0, auto: null, jeton: 0 }, pSalon = () => repere(K.lieu("concession").m, 0, -5.6, 0.3), ordre = [...AUTOS];
  ordre.forEach((a) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", a.nom); b.addEventListener("click", () => montrer(ordre.indexOf(a))); $("salon-points").append(b); });
  async function montrer(n) {
    salon.n = (n + ordre.length) % ordre.length; const a = ordre[salon.n], mien = partie.autos[a.id], r = mien || reglageDepart(a.id), jeton = ++salon.jeton;
    $("salon-nom").textContent = a.nom; $("salon-esprit").textContent = a.esprit; $("salon-texte").textContent = a.texte; $("salon-num").textContent = String(salon.n + 1).padStart(2, "0"); $("salon-total").textContent = String(ordre.length).padStart(2, "0"); son.effet("clic");
    [...$("salon-points").children].forEach((b, i) => { b.setAttribute("aria-current", i === salon.n); b.classList.toggle("mien", !!partie.autos[ordre[i].id]); });
    mesurer($("salon-mesures"), perf(a.id, r), a.id === partie.auto ? null : maPerf()); $("salon-repere").hidden = a.id === partie.auto; etiqueter();
    $("salon").classList.add("charge"); const v = vitrine[a.id] || (vitrine[a.id] = await fabrique.monter(a.id, r, false)); if (jeton !== salon.jeton || mode !== "salon") return;
    v.regler(r); if (salon.auto && salon.auto !== v) salon.auto.g.removeFromParent(); salon.auto = v; const p = pSalon(); v.g.position.set(p.x, p.h, -p.y); if (!v.g.parent) v.g.rotation.y = p.face + Math.PI + 0.65; scene.add(v.g); $("salon").classList.remove("charge");
    const s = ordre[(salon.n + 1) % ordre.length].id; fabrique.modele(s).catch(() => {});
  }
  function etiqueter() {
    const a = ordre[salon.n], mien = !!partie.autos[a.id], b = $("salon-acheter"), manque = a.prix - partie.argent; $("salon-prix").textContent = mien ? (a.id === partie.auto ? "Ta voiture actuelle" : "Dans ton garage") : argent(a.prix);
    b.disabled = !mien && manque > 0; b.textContent = mien ? "Prendre le volant" : manque > 0 ? "Il te manque " + argent(manque) : "Acheter"; $("salon-essayer").hidden = mien;
  }
  const entrerSalon = (n) => voile(async () => { changerMode("salon"); K.immobiliser(); viser(pSalon(), 6.6); K.neon(pSalon().x, pSalon().h + 5, pSalon().y); $("salon").hidden = false; await montrer(n ?? ordre.findIndex((a) => a.id === partie.auto)); cadrerPlan(0, true); $("salon-suivante").focus({ preventScroll: true }); });
  function fermerSalon() { $("salon").hidden = true; salon.jeton++; if (salon.auto) { salon.auto.g.removeFromParent(); salon.auto = null; } }
  $("salon-precedente").addEventListener("click", () => montrer(salon.n - 1)); $("salon-suivante").addEventListener("click", () => montrer(salon.n + 1));
  $("salon-fermer").addEventListener("click", quitterSalon);
  function quitterSalon() { voile(async () => { fermerSalon(); await sortir(null); }); }
  $("salon-acheter").addEventListener("click", () => {
    const a = ordre[salon.n];
    if (!partie.autos[a.id]) { if (partie.argent < a.prix) return; partie.argent -= a.prix; partie.autos[a.id] = reglageDepart(a.id); partie.acquis[a.id] = acquisDepart(a.id); garder(); compter(); etiqueter(); $("salon-points").children[salon.n].classList.add("mien"); son.effet("valider"); son.effet("portiere"); noter("autos", Object.keys(partie.autos).length, true); annoncer(a.nom + " est à toi"); return; }
    partie.auto = a.id; garder(); voile(async () => { fermerSalon(); await sortir(K.lieu("concession")); });
  });
  $("salon-essayer").addEventListener("click", () => { const a = ordre[salon.n]; voile(async () => { fermerSalon(); await K.prendre(a.id, reglageDepart(a.id)); changerMode("essai"); essai.reste = 60; essai.n = salon.n; $("essai-nom").textContent = a.nom; K.partir(K.lieu("concession")); annoncer("Une minute pour l'essayer"); }); });
  const essai = { reste: 0, n: 0 }; const finirEssai = () => mode === "essai" && voile(async () => { changerMode("libre"); await K.prendre(partie.auto, partie.autos[partie.auto]); changerMode("salon"); K.partir(K.lieu("concession")); K.immobiliser(); viser(pSalon(), 6.6); $("salon").hidden = false; await montrer(essai.n); cadrerPlan(0, true); });
  $("essai-finir").addEventListener("click", finirEssai);
  /* retour au monde, au volant devant le lieu donné (ou là où on était) */
  async function sortir(l) {
    camera.clearViewOffset(); ranger2(); epreuves.ranger(); changerMode("libre"); K.meteo.figer(false); K.meteo.changer(partie.meteo.moment, partie.meteo.ciel, true); for (const i of ["salon", "garage", "bilan", "course"]) $(i).hidden = true;
    if (K.auto().id !== partie.auto || !l) { if (K.auto().id !== partie.auto) await K.prendre(partie.auto, partie.autos[partie.auto]); }
    K.auto().regler(partie.autos[partie.auto]); K.regler(); if (l) K.partir(l); else K.reprendre();
  }

  /* ---------- Garage ---------- */
  const ONGLETS = [["voitures", "Mes voitures"], ["pneus", "Pneus"], ["jantes", "Jantes"], ["couleur", "Couleur"], ["style", "Style"], ["moteur", "Performances"]], garage = { onglet: "pneus", choix: null, tourne: 0.6, vue: 0.6 };
  const pGarage = () => repere(K.lieu("atelier").m, -8.7, 5.4, 0.09), mien = () => partie.autos[partie.auto], possede = (o) => o.prix === 0 || partie.acquis[partie.auto].includes(o.champ + ":" + o.val);
  function offres() {
    const id = partie.auto, r = mien(), bandes = !!K.auto().parts.Bandes, aile = !!infos[id].aileron;
    switch (garage.onglet) {
      case "voitures": return AUTOS.filter((a) => partie.autos[a.id]).map((a) => ({ champ: "auto", val: a.id, nom: a.nom, phrase: a.esprit, prix: 0, couleur: partie.autos[a.id].couleur }));
      case "pneus": return PNEUS.map((p) => ({ champ: "pneu", val: p.id, nom: p.nom, phrase: p.phrase, prix: p.prix }));
      case "jantes": return [...JANTES.map((j) => ({ champ: "jante", val: j.id, nom: j.nom, phrase: j.phrase, prix: j.prix })), ...TEINTES.map((t) => ({ champ: "teinte", val: t.id, nom: t.nom, phrase: "Teinte des jantes", prix: PRIX_TEINTE, couleur: t.c }))];
      case "couleur": return COULEURS.map((c) => ({ champ: "couleur", val: c.c, nom: c.nom, prix: c.prix, couleur: c.c }));
      case "style": return [...(aile ? [["origine", "Aileron d'origine", "Celui de la voiture", 0], ["course", "Aileron de course", "Un peu plus d'adhérence", PRIX_AILERON], ["sans", "Sans aileron", "Ligne plus simple", 0]].map(([v, n, p, x]) => ({ champ: "aileron", val: v, nom: n, phrase: p, prix: x })) : []), ...(bandes ? [[true, "Bandes de course", "Deux bandes sur la carrosserie", AUTO[id].bandes ? 0 : PRIX_BANDES], [false, "Sans bandes", "Carrosserie unie", 0]].map(([v, n, p, x]) => ({ champ: "bandes", val: v, nom: n, phrase: p, prix: x })) : [])];
      default: return AMELIORATIONS.map((a) => ({ champ: a.id, val: Math.min(3, r[a.id] + 1), niveau: r[a.id], nom: a.nom, phrase: a.phrase, prix: PRIX_NIVEAUX[r[a.id]] || 0 }));
    }
  }
  const tabs = ONGLETS.map(([id, nom]) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.id = "onglet-" + id; b.setAttribute("aria-controls", "garage-liste"); b.textContent = nom; b.addEventListener("click", () => ranger(id)); $("garage-onglets").append(b); return b; });
  $("garage-onglets").addEventListener("keydown", (ev) => { const s = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0; if (!s) return; ev.stopPropagation(); const i = (ONGLETS.findIndex((o) => o[0] === garage.onglet) + s + 6) % 6; ranger(ONGLETS[i][0]); tabs[i].focus(); });
  function ranger(id, garde) {
    garage.onglet = id; garage.choix = null; tabs.forEach((b, i) => { const la = ONGLETS[i][0] === id; b.setAttribute("aria-selected", la); b.tabIndex = la ? 0 : -1; if (la) b.scrollIntoView({ block: "nearest", inline: "center" }); });
    const L = offres(), r = mien(), liste = $("garage-liste"), haut = liste.scrollTop; liste.setAttribute("aria-labelledby", "onglet-" + id); liste.className = "garage-liste " + id;
    liste.replaceChildren(...L.map((o) => {
      const b = document.createElement("button"), la = o.champ === "auto" ? o.val === partie.auto : o.niveau === undefined && r[o.champ] === o.val, plein = o.niveau === 3; b.type = "button"; b.o = o; b.className = "offre" + (la ? " posee" : ""); b.setAttribute("aria-pressed", "false");
      b.innerHTML = `${o.couleur ? `<i class="pastille" style="--c:${o.couleur}"></i>` : ""}<span><b></b>${o.phrase ? "<small></small>" : ""}${o.niveau !== undefined ? `<u style="--n:${o.niveau}"></u>` : ""}</span><em></em>`; b.querySelector("b").textContent = o.nom; if (o.phrase) b.querySelector("small").textContent = o.phrase;
      b.querySelector("em").textContent = la ? "Monté" : plein ? "Au maximum" : o.champ === "auto" ? "Prête" : o.niveau === undefined && possede(o) ? "À toi" : argent(o.prix); if (o.champ === "auto" && la) b.querySelector("em").textContent = "Actuelle"; b.addEventListener("click", () => choisir(b)); return b;
    }));
    liste.scrollTop = garde ? haut : 0; garage.tourne = id === "style" ? Math.PI - 0.62 : id === "pneus" || id === "jantes" ? 1.12 : 0.6; plan.d = id === "pneus" || id === "jantes" ? 3.3 : 6.3; vue.d = 1; vue.libre = 0; if (!L.length) liste.textContent = "Rien à changer sur cette voiture.";
    K.auto().regler(r); valider(); $("garage-nom").textContent = AUTO[partie.auto].nom;
  }
  function choisir(b) { garage.choix = b.o; for (const x of $("garage-liste").children) x.setAttribute && x.setAttribute("aria-pressed", x === b); const o = b.o; if (o.champ !== "auto" && o.niveau !== 3) K.auto().regler({ ...mien(), [o.champ]: o.val }); valider(); }
  function valider() {
    const o = garage.choix, b = $("garage-valider"), r = mien(), ref = maPerf(); let p = ref;
    if (o && o.champ === "auto") p = perf(o.val, partie.autos[o.val]); else if (o) p = perf(partie.auto, { ...r, [o.champ]: o.val }); mesurer($("garage-mesures"), p, ref);
    const la = o && (o.champ === "auto" ? o.val === partie.auto : o.niveau === undefined ? r[o.champ] === o.val : o.niveau === 3), gratuit = o && (o.champ === "auto" || (o.niveau === undefined && possede(o))), manque = o && !gratuit ? o.prix - partie.argent : 0;
    b.disabled = !o || la || manque > 0; b.textContent = !o ? "Choisis une pièce" : la ? (o.niveau === 3 ? "Niveau maximum" : "Déjà en place") : manque > 0 ? "Il te manque " + argent(manque) : gratuit ? (o.champ === "auto" ? "Prendre cette voiture" : "Monter") : "Acheter pour " + argent(o.prix); if (!o && garage.onglet === "voitures") b.textContent = "Choisis une voiture";
  }
  $("garage-valider").addEventListener("click", async () => {
    const o = garage.choix; if (!o || occupe) return;
    if (o.champ === "auto") { partie.auto = o.val; garder(); return voile(async () => { await K.prendre(o.val, partie.autos[o.val]); garerAtelier(); ranger("voitures"); }); }
    if (o.niveau !== undefined || !possede(o)) { if (partie.argent < o.prix) return; partie.argent -= o.prix; if (o.niveau === undefined) partie.acquis[partie.auto].push(o.champ + ":" + o.val); noter("pieces", 1); }
    mien()[o.champ] = o.val; garder(); compter(); K.regler(mien()); son.effet("valider"); annoncer(o.niveau !== undefined ? o.nom + " : niveau " + o.val : o.nom + " en place"); ranger(garage.onglet, true); $("garage-liste").querySelector(".posee, .offre")?.focus({ preventScroll: true });
  });
  function garerAtelier() { const p = pGarage(), g = K.auto(); g.g.position.set(p.x, p.h, -p.y); g.g.rotation.set(0, p.face + Math.PI + garage.vue, 0); g.caisse.rotation.set(0, 0, 0); g.caisse.position.y = 0; for (const r of g.roues) r.pivot.rotation.y = 0; K.neon(p.x, p.h + 4.1, p.y); }
  const entrerGarage = () => voile(async () => { changerMode("garage"); K.immobiliser(); garage.vue = garage.tourne; viser(pGarage(), 6.3, 0.85); ranger("pneus"); garerAtelier(); tournerGarage(1, true); $("garage").hidden = false; cadrerPlan(0, true); tabs[1].focus({ preventScroll: true }); });
  function tournerGarage(dt, direct) {
    const g = K.auto(), p = pGarage(); garage.vue += angle(garage.tourne - garage.vue) * (direct ? 1 : doux(3.5, dt)); g.g.rotation.y = p.face + Math.PI + garage.vue;
    if (garage.onglet === "pneus" || garage.onglet === "jantes") { const r = g.roues[1]; g.g.updateMatrixWorld(); plan.but.set(r.x * 0.6, r.r + 0.1, -r.y + 0.35).applyMatrix4(g.g.matrixWorld); } else plan.but.set(p.x, p.h + 0.62, -p.y);
  }
  const quitterGarage = () => voile(async () => { $("garage").hidden = true; await sortir(K.lieu("atelier")); });
  $("garage-fermer").addEventListener("click", quitterGarage);

  /* ---------- Circuit ---------- */
  const CC = [], n = M.circuit.length / 3, au = (i) => ((i % n) + n) % n; for (let i = 0; i < n; i++) CC.push(M.circuit.slice(i * 3, i * 3 + 3));
  const LONG = CC.reduce((s, p, i) => s + Math.hypot(CC[au(i + 1)][0] - p[0], CC[au(i + 1)][1] - p[1]), 0), DS = LONG / n, S0 = M.depart * DS, tg = CC.map((_, i) => { const a = CC[au(i - 1)], b = CC[au(i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; });
  const ligne = new Float32Array(n), courbe = new Float32Array(n);      // trajectoire : corde dans les virages
  {
    const q = (i) => { const k = au(i); return [CC[k][0] - tg[k][1] * ligne[k], CC[k][1] + tg[k][0] * ligne[k]]; };
    for (let t = 0; t < 420; t++) for (let i = 0; i < n; i++) { const a = q(i - 6), b = q(i + 6), c = q(i); ligne[i] = borne(ligne[i] + 0.5 * (((a[0] + b[0]) / 2 - c[0]) * -tg[i][1] + ((a[1] + b[1]) / 2 - c[1]) * tg[i][0]), -3.3, 3.3); }
    for (let i = 0; i < n; i++) { const a = q(i - 5), b = q(i), c = q(i + 5); courbe[i] = Math.abs(angle(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))) / (5 * DS); }
  }
  let virages = 0; { let dedans = false, s0 = 0; for (let i = 0; i < n; i++) { const t = tg[i], u = tg[au(i + 8)], k = angle(Math.atan2(u[1], u[0]) - Math.atan2(t[1], t[0])), s = Math.abs(k) > 0.14 ? Math.sign(k) : 0; if (s && (!dedans || s !== s0)) virages++; dedans = !!s; if (s) s0 = s; } }
  function allures(p) { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = Math.min(p.max, Math.sqrt((p.adh * 0.88) / Math.max(courbe[i], 1e-3))); for (let t = 0; t < 2; t++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[au(i + 1)] ** 2 + 2 * p.frein * 0.75 * DS)); return v; }
  function point(s, off) { const u = s / DS, i = Math.floor(u), f = u - i, a = CC[au(i)], b = CC[au(i + 1)], t = tg[au(i)], w = tg[au(i + 1)], tx = t[0] + (w[0] - t[0]) * f, ty = t[1] + (w[1] - t[1]) * f; return { x: a[0] + (b[0] - a[0]) * f - ty * off, y: a[1] + (b[1] - a[1]) * f + tx * off, a: Math.atan2(-tx, ty), tx, ty, i: au(i) }; }
  const trace = "M" + CC.map((p) => p[0].toFixed(1) + " " + (-p[1]).toFixed(1)).join("L") + "Z"; $("carte-piste").setAttribute("d", trace); $("carte-piste-bord").setAttribute("d", trace);
  const feux = [1, 2, 3, 4, 5].map((i) => { let m = null; parNom["Feu" + i].traverse((o) => { if (o.isMesh) m = o; }); m.material = m.material.clone(); m.material.emissive.set(0xff1010); m.material.emissiveIntensity = 0; return m.material; }), allumer = (k) => { feux.forEach((f, i) => { f.emissiveIntensity = i < k ? 7 : 0; }); [...$("feux").children].forEach((e, i) => e.classList.toggle("on", i < k)); };

  const moi = { moi: true, nom: "Toi" }, course = { phase: "", t: 0, niveau: 1, liste: [], bots: [], rang: 1, perdu: 0, envers: 0, tour: 0, depuis: 0, meilleur: 0 }, dist = (d) => { d %= LONG; return d > LONG / 2 ? d - LONG : d < -LONG / 2 ? d + LONG : d; };
  const ronds = []; { for (let i = 0; i < 5; i++) { const c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("class", "rival"); c.style.display = "none"; $("carte-lieux").append(c); ronds.push(c); } }
  function reperer(c, x, y, tout) { let b = c.i || 0, d = 1e9; const w = tout ? n / 2 : 12; for (let k = -w; k <= w; k++) { const i = au((c.i || 0) + k), e = (CC[i][0] - x) ** 2 + (CC[i][1] - y) ** 2; if (e < d) { d = e; b = i; } } const p = CC[b], t = tg[b]; c.i = b; c.off = -(x - p[0]) * t[1] + (y - p[1]) * t[0]; c.loin = Math.sqrt(d); return b * DS + (x - p[0]) * t[0] + (y - p[1]) * t[1]; }

  function placer(c, rang) { const s = S0 - 5 - 7.5 * rang, off = rang % 2 ? -2.7 : 2.7; Object.assign(c, { s, off, av: -5 - 7.5 * rang, v: 0, fini: 0, tours: 0, lat: 0 }); return point(s + LONG, off); }
  const lancer = () => voile(async () => {
    G.entrer("course"); epreuves.ranger(); epreuves.preparer(); const N = petit ? 3 : 5, formule = partie.auto === "vc16", pluie = K.meteo.cible.ciel === "pluie", P = perf(partie.auto, { ...mien(), pneu: pluie ? "urbansuv" : "roaddrive" }), q = pluie ? surSol(P, "route", 1).adh * 0.95 : P.adh * 0.95, v = allures({ ...P, adh: q }), libres = AUTOS.filter((a) => a.id !== partie.auto && a.id !== "vc16"), teintes = COULEURS.filter((c) => c.c !== mien().couleur);
    libres.sort((a, b) => Math.abs(a.max - AUTO[partie.auto].max) - Math.abs(b.max - AUTO[partie.auto].max)); if (K.auto().id !== partie.auto) await K.prendre(partie.auto, mien());
    if (!course.bots.length) course.bots = await Promise.all(Array.from({ length: N }, async (_, i) => { const id = formule ? "vc16" : libres[i].id, r = { ...reglageDepart(id), couleur: teintes[(i * 5 + 2) % teintes.length].c, pneu: formule ? "roaddrive" : ["roaddrive", "ecocity", "urbansuv"][i % 3] }; return { nom: PILOTES[i], id, auto: await fabrique.monter(id, r, true) }; }));
    const place = Math.ceil(N / 2); course.liste = [moi, ...course.bots]; let g = 0;
    course.bots.forEach((b, i) => { if (g === place) g++; b.vl = v; b.max = P.max; b.acc = P.acc; b.frein = P.frein; b.forme = 1.02 - i * 0.018; b.ecart = (i % 2 ? 1 : -1) * (0.3 + i * 0.12); b.tour = 0; b.auto.feux.emissiveIntensity = 1.2; placer(b, g++); scene.add(b.auto.g); poserBot(b, 0.016, true); ronds[i].style.display = ""; });
    const p = placer(moi, place); K.poser(p.x, p.y, p.a); moi.i = p.i; V.jus = K.perf().nitro; Object.assign(course, { phase: "feux", t: -1, perdu: 0, envers: 0, tour: 1, depuis: 0, meilleur: 0, fin: 0.5 + Math.random() * 0.9, cle: "" }); allumer(0); $("course").hidden = false; $("feux").hidden = false; $("feux").classList.remove("part"); $("course-tours").textContent = TOURS; classer(); afficherCourse(); K.toile.focus();
  });
  const enSol = new Float32Array(4);
  function poserBot(b, dt, direct) {
    const p = point(b.s + LONG, b.off), g = b.auto, a = p.a - Math.atan2(b.lat, Math.max(b.v, 6)), c = Math.cos(a), s = Math.sin(a); g.roues.forEach((r, i) => { enSol[i] = sol(p.x + c * r.x - s * r.y, p.y + s * r.x + c * r.y); }); const [A, B, D, E] = enSol, k = direct ? 1 : doux(18, dt), I = g.infos;
    b.x = p.x; b.y = p.y; b.a = a; b.h = direct ? (A + B + D + E) / 4 : b.h + ((A + B + D + E) / 4 - b.h) * k; b.rx = (b.rx || 0) + (Math.atan2((A + B - D - E) / 2, I.av - I.ar) - (b.rx || 0)) * k; b.rz = (b.rz || 0) + (Math.atan2((B + E - A - D) / 2, 1.6) - (b.rz || 0)) * k;
    g.g.position.set(p.x, b.h, -p.y); g.g.rotation.set(b.rx, a, b.rz); const q = p.i, vir = angle(Math.atan2(tg[au(q + 3)][1], tg[au(q + 3)][0]) - Math.atan2(tg[q][1], tg[q][0])) / (3 * DS); g.caisse.rotation.z += (borne(-vir * b.v * b.v * 0.0035, -0.05, 0.05) - g.caisse.rotation.z) * k; b.tour += b.v * dt; for (const r of g.roues) { r.axe.rotation.x = -b.tour / r.r; if (r.avant) r.pivot.rotation.y = borne(vir * 3, -0.4, 0.4); }
  }
  function piloter(b, dt) {
    const i = au(Math.floor(b.s / DS)), loin = course.phase === "feux", niv = NIVEAUX[course.niveau].k * b.forme, retard = moi.av - b.av, elan = borne(1 + retard * 0.0009, 0.94, 1.06), depart = borne((b.av + 10) / 70, 0, 1); let cible = ligne[au(i + 5)] * 0.85 + b.ecart, va = Math.min(b.vl[i], b.vl[au(i + 3)]) * niv * elan, frein = false; if (b.fini) va *= 0.6;
    cible = b.off * (1 - depart) + cible * depart;
    for (const o of course.liste) {
      if (o === b) continue; const d = dist(o.s - b.s), e = o.off - b.off;
      if (d > -1 && d < 6 + b.v * 0.45 && Math.abs(o.off - cible) < 2.5) { const c = o.off > 0 ? -2.7 : 2.7; cible = o.off + (Math.abs(o.off + c) > 4.4 ? -c : c); }
      if (d > 0 && d < 7.5 && Math.abs(e) < 2) { va = Math.min(va, Math.max(o.v - (6 - d) * 0.8, 0)); frein = true; }
      if (Math.abs(d) < 4.8 && Math.abs(o.off - cible) < 2.3) cible = o.off - Math.sign(e || 1) * 2.4;
    }
    cible = borne(cible, -4.5, 4.5); if (loin) return;
    b.v += (b.v > va ? -Math.min((b.v - va) / dt, b.frein * (frein ? 1 : 0.8)) : Math.min((va - b.v) / dt, b.acc * niv * Math.max(0, 1 - (b.v / b.max) ** 2))) * dt; b.v = Math.max(0, b.v); b.auto.feux.emissiveIntensity = b.v > va + 0.5 ? 7 : K.meteo.phares() ? 2.4 : 1.2;
    const l = borne((cible - b.off) * 1.5, -0.13 * b.v, 0.13 * b.v); b.lat += (l - b.lat) * doux(5, dt); b.off += b.lat * dt; b.s += b.v * dt; b.av += b.v * dt; if (b.s > LONG) b.s -= LONG;
    if (!b.fini && b.av >= TOURS * LONG) b.fini = course.t;
  }
  function heurter(dt) {      // chocs entre le joueur et les autres voitures
    const c = Math.cos(V.a), s = Math.sin(V.a);
    for (const b of course.bots) {
      if (Math.hypot(b.x - V.x, b.y - V.y) > 6) continue; const bc = Math.cos(b.a), bs = Math.sin(b.a);
      for (const k of [1.3, -1.3]) for (const m of [1.3, -1.3]) {
        const dx = V.x - s * k - b.x + bs * m, dy = V.y + c * k - b.y - bc * m, d = Math.hypot(dx, dy); if (d > 1.9 || d < 1e-3) continue; const nx = dx / d, ny = dy / d, p = 1.9 - d, t = tg[au(Math.floor(b.s / DS))];
        V.x += nx * p * 0.6; V.y += ny * p * 0.6; b.off = borne(b.off - (-nx * t[1] + ny * t[0]) * p * 0.5, -5, 5); const bx = t[0] * b.v, by = t[1] * b.v, vn = (V.vx - bx) * nx + (V.vy - by) * ny; if (vn >= 0) continue;
        V.vx -= nx * vn * 0.7; V.vy -= ny * vn * 0.7; b.v = Math.max(0, b.v + (nx * t[0] + ny * t[1]) * vn * 0.45); V.a -= k * (-s * ny - c * nx) * vn * 0.006; K.secouer(Math.min(-vn * 0.02, 0.12)); if (vn < -1.5) son.effet("choc", -vn / 12);
      }
    }
  }
  function classer() { course.liste.sort((a, b) => (a.fini && b.fini ? a.fini - b.fini : a.fini ? -1 : b.fini ? 1 : b.av - a.av)); course.rang = course.liste.indexOf(moi) + 1; }
  function afficherCourse() {
    const L = course.liste, cle = L.map((c) => c.nom).join(), ol = $("classement"); $("course-place").textContent = course.rang; $("course-sur").textContent = "/ " + L.length; $("course-tour").textContent = borne(Math.floor(moi.av / LONG) + 1, 1, TOURS); $("course-temps").textContent = chrono(Math.max(0, moi.fini || course.t));
    if (cle !== course.cle) { course.cle = cle; ol.replaceChildren(...L.map((c, i) => { const li = document.createElement("li"); li.innerHTML = "<b></b><i></i><span></span><em></em>"; li.children[0].textContent = i + 1; li.children[1].style.background = c.moi ? mien().couleur : c.auto.reglage.couleur; li.children[2].textContent = c.nom; if (c.moi) li.className = "moi"; return li; })); }
    L.forEach((c, i) => { ol.children[i].lastElementChild.textContent = i ? (c.fini ? "+" + (c.fini - L[0].fini).toFixed(1).replace(".", ",") + " s" : "+" + Math.max(0, Math.round(L[0].av - c.av)) + " m") : "En tête"; });
  }
  function courir(dt) {
    course.t += dt;
    if (course.phase === "feux") { const t = course.t + 1, k = borne(Math.floor(t / 0.75), 0, 5); if (k !== course.k) { course.k = k; allumer(k); if (k) son.effet("feu"); } if (t > 5 * 0.75 + course.fin) { course.phase = "course"; course.t = 0; course.depuis = 0; allumer(0); $("feux").classList.add("part"); setTimeout(() => { $("feux").hidden = true; }, 900); son.effet("vert"); } }
    for (const b of course.bots) { piloter(b, dt); poserBot(b, dt); } if (course.phase === "feux") return;
    heurter(dt); const s = reperer(moi, V.x, V.y), d = dist(s - moi.s); moi.s = s; moi.av += d; moi.v = Math.max(0, V.v);
    const tour = Math.floor(moi.av / LONG) + 1; if (tour > course.tour && !moi.fini) { const t = course.t - course.depuis; course.depuis = course.t; course.tour = tour; course.meilleur = course.meilleur ? Math.min(course.meilleur, t) : t; if (tour <= TOURS) annoncer(tour === TOURS ? "Dernier tour  " + chrono(t) : "Tour en " + chrono(t)); }
    if (!moi.fini && moi.av >= TOURS * LONG) { moi.fini = course.t; classer(); course.phase = "fini"; course.attente = 2.2; annoncer(course.rang === 1 ? "Victoire !" : RANG(course.rang) + " à l'arrivée"); son.effet(course.rang === 1 ? "foule" : "passage"); }
    if (!moi.fini) { classer(); const t = tg[moi.i], dos = V.vx * t[0] + V.vy * t[1] < -3; course.envers = dos ? course.envers + dt : 0; course.perdu = moi.loin > 15 ? course.perdu + dt : 0; if (course.envers > 1.2) { course.envers = -3; annoncer("Demi-tour, tu roules à l'envers"); } if (course.perdu > 1) { course.perdu = -4; annoncer(K.TOUCHE ? "Touche « Revenir en piste »" : "Appuie sur R pour revenir en piste"); } }
    else if (course.phase === "fini" && (course.attente -= dt) < 0) { course.phase = "bilan"; terminer(); }
  }
  const replacer = () => { const p = point(moi.s + LONG, borne(ligne[moi.i], -3, 3)); K.poser(p.x, p.y, p.a); };
  $("course-replacer").addEventListener("click", () => { replacer(); K.toile.focus(); });
  const ranger2 = () => { for (const b of course.bots) b.auto.liberer(); course.bots = []; course.liste = []; ronds.forEach((r) => { r.style.display = "none"; }); allumer(0); $("feux").hidden = true; $("course").hidden = true; };
  $("course-quitter").addEventListener("click", () => voile(async () => { ranger2(); await sortir(K.lieu("circuit")); }));
  const terminer = () => {
    const L = [...course.liste], rang = course.rang, neuf = course.meilleur && (!partie.record || course.meilleur < partie.record), temps = moi.fini, k = course.niveau; if (neuf) partie.record = course.meilleur;
    noter("courses", 1); if (rang < 4) { noter("podiums", 1); if (K.meteo.cible.ciel === "pluie") noter("podiumPluie", 1); } if (rang === 1) { noter("victoires", 1); if (k === 2) noter("experts", 1); }
    montrerBilan({ lieu: "circuit", rang, titre: RANG(rang), mot: rang === 1 ? "Victoire au circuit VitaCorsa" : rang < 4 ? "Tu montes sur le podium" : "Termine dans les trois premiers pour le podium", lignes: L.map((c) => ({ nom: c.nom, moi: c.moi, auto: AUTO[c.moi ? partie.auto : c.id].nom })), faits: [["Temps", chrono(temps)], ["Meilleur tour", chrono(course.meilleur), neuf]], gain: epreuves.prime(PRIMES[rang - 1] * NIVEAUX[k].gain), encore: lancer, plus: k < 2 ? () => { course.niveau = k + 1; lancer(); } : null, fete: rang === 1 });
  };

  /* ---------- Écran de résultat, commun aux trois épreuves ---------- */
  let resultat = null;
  const montrerBilan = (o) => voile(async () => {
    resultat = o; ranger2(); epreuves.ranger(); changerMode("bilan"); const m = K.lieu(o.lieu).m;
    if (o.lieu === "circuit") { const a = repere(m, 4.6, -3.2, 0), u = [9.4, 7.2, 11.6][o.rang - 1] ?? 6.6, st = repere(m, u, o.rang < 4 ? -0.3 : -3.2, [0.95, 0.65, 0.42][o.rang - 1] ?? 0.05); K.poser(a.x, a.y, a.face + Math.PI - 0.95); K.tenir(st.x, st.y, st.h, a.face + Math.PI); viser(repere(m, 7.3, -2.2, 0.35), 9.6, 1.1); }
    else { const a = repere(m, -0.6, -3.4, 0), st = repere(m, 2.3, -4.2, 0.05); K.poser(a.x, a.y, a.face + Math.PI - 0.8); K.tenir(st.x, st.y, st.h, a.face + Math.PI); viser(repere(m, 0.6, -3, 0.25), 8.6, 1.1); }
    const c = plan.but; K.neon(c.x, c.y + 5.5, -c.z - 0); cadrerPlan(0, true); $("bilan").hidden = false; $("bilan-rang").textContent = o.titre; $("bilan-mot").textContent = o.mot;
    const carte = (l, i) => { const li = document.createElement("li"); li.innerHTML = "<p><b></b><span></span></p><i></i>"; li.querySelector("b").textContent = l.nom; li.querySelector("span").textContent = l.auto; li.querySelector("i").textContent = i + 1; li.className = "p" + (i + 1) + (l.moi ? " moi" : ""); return li; }, L = o.lignes || []; $("bilan-podium").hidden = $("bilan-reste").hidden = !o.lignes; $("bilan-podium").replaceChildren(...L.slice(0, 3).map(carte)); $("bilan-reste").replaceChildren(...L.slice(3).map((l, i) => carte(l, i + 3)));
    $("bilan-paliers").hidden = !o.paliers; $("bilan-paliers").replaceChildren(...(o.paliers || []).map((p, i) => { const li = document.createElement("li"); li.className = "m" + i + (p.la ? " la" : ""); li.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3l4 7 4-7"/><circle cx="12" cy="15.500" r="5.500"/></svg><b></b><span></span>'; li.querySelector("b").textContent = p.nom; li.querySelector("span").textContent = p.seuil; return li; }));
    $("bilan-faits").replaceChildren(...o.faits.map(([a, b, neuf]) => { const d = document.createElement("div"); d.innerHTML = "<dt></dt><dd><span></span></dd>"; d.firstChild.textContent = a; d.querySelector("span").textContent = b; if (neuf) { const e = document.createElement("em"); e.textContent = "Record"; d.lastChild.append(e); } return d; }), (() => { const d = document.createElement("div"); d.className = "gain"; d.innerHTML = "<dt>Prime</dt><dd></dd>"; d.lastChild.textContent = "+" + argent(o.gain); return d; })());
    $("bilan-niveau").hidden = !o.plus; crediter(o.gain); if (o.fete) son.effet("foule"); $("bilan-encore").focus({ preventScroll: true });
  });
  $("bilan-encore").addEventListener("click", () => resultat.encore()); $("bilan-niveau").addEventListener("click", () => resultat.plus()); $("bilan-quitter").addEventListener("click", () => voile(() => sortir(K.lieu(resultat.lieu))));

  /* ---------- Dérapages ---------- */
  const derive = { total: 0, calme: 0 };
  function deraper(dt) {
    const oui = V.glisse > 2.6 && Math.abs(V.v) > 9 && K.route(); if (oui) { derive.total += V.glisse * 7 * dt; derive.calme = 0; } else if (derive.total) derive.calme += dt;
    const el = $("derapage"), n = Math.floor(derive.total / 5) * 5; el.classList.toggle("la", n >= 10); if (n >= 10) el.lastElementChild.textContent = "+" + argent(n);
    if (derive.total && derive.calme > 0.9) { if (n >= 10 && mode !== "essai") { partie.argent += n; garder(); compter(); } derive.total = 0; }
  }

  /* les adversaires les plus proches, pour entendre leur moteur */
  function voisins() {
    if (mode !== "course" || course.phase === "bilan") return []; const c = Math.cos(V.a), s = Math.sin(V.a);
    return course.bots.map((b) => ({ b, dist: Math.hypot(b.x - V.x, b.y - V.y) })).sort((a, b) => a.dist - b.dist).slice(0, 2).map(({ b, dist: d }) => { const x = (b.v / b.max) * 6; return { cle: b.nom, id: b.id, dist: d, pan: ((b.x - V.x) * c + (b.y - V.y) * s) / Math.max(d, 4), tours: b.v < 1 ? 0.12 : 0.42 + 0.5 * (x % 1), gaz: b.v < 1 ? 0 : 1 }; });
  }

  /* ---------- Épreuves, défis, menu ---------- */
  const G = { KMH, TOURS, PRIMES, NIVEAUX, RANG, argent, chrono, virages, course, terrain: { CC, tg, DS, LONG, S0, ligne, courbe, allures, point, reperer }, voile, sortir, montrerBilan, garder, compter, lancer: () => lancer(), mode: () => mode, noter: (...a) => noter(...a), inscrire: (e) => epreuves.inscrire(e), entrerGarage: () => entrerGarage(), entrerSalon: () => entrerSalon(),
    entrer(m) { changerMode(m); for (const i of ["bilan", "salon", "garage"]) $(i).hidden = true; K.pilote(false); camera.clearViewOffset(); } };
  const epreuves = creerEpreuves(K, G), defis = creerDefis(K, G), noter = defis.noter, EPREUVE = () => mode === "drift" || mode === "rallye"; noter("autos", Object.keys(partie.autos).length, true); noter("lieux", K.LIEUX.filter((l) => l.vu).length, true);
  const fenetre = () => epreuves.ouvert() || defis.ouvert();

  return {
    mode: () => mode, occupe: () => occupe, crediter, garder, noter, voisins, inscrire: epreuves.inscrire, epreuves, defis,
    menu: () => mode === "salon" || mode === "garage" || mode === "bilan" || fenetre(), calme: () => false,
    fige: () => (mode === "course" && course.phase !== "course") || epreuves.fige(mode),
    foyer: () => (mode === "salon" || mode === "garage" || mode === "bilan" ? plan : null),
    filmer(dt, direct) { if (mode !== "salon" && mode !== "garage" && mode !== "bilan") return false; cadrerPlan(dt, direct); return true; },
    avancer(dt) {
      const ouvert = fenetre();
      if (mode === "salon" && salon.auto && vue.libre <= 0 && vue.id === null && !K.CALME) salon.auto.g.rotation.y += dt * 0.28; else if (mode === "garage") tournerGarage(dt);
      else if (mode === "course") courir(dt); else if (EPREUVE()) epreuves.avancer(mode, dt); else if (mode === "essai" && !occupe) { essai.reste -= dt; $("essai-temps").textContent = "0:" + String(Math.max(0, Math.ceil(essai.reste))).padStart(2, "0"); if (essai.reste <= 0) finirEssai(); }
      if (mode === "libre" || mode === "essai" || mode === "course") { if (!ouvert) deraper(dt); } defis.avancer(dt, K.auVolant() && !ouvert && !["salon", "garage", "bilan"].includes(mode), mode === "libre");
    },
    choc(f) { derive.total = 0; epreuves.choc(f); }, saut(t) { noter("air", t, "max"); if (t > 0.45) annoncer("Saut  " + t.toFixed(1).replace(".", ",") + " s"); },
    afficher(r) { if (EPREUVE()) return epreuves.afficher(mode); if (mode === "course") { afficherCourse(); course.bots.forEach((b, i) => { ronds[i].setAttribute("cx", b.x); ronds[i].setAttribute("cy", -b.y); ronds[i].setAttribute("r", r); }); } },
    touche(ev) {
      if (mode === "salon") { if (ev.code === "ArrowLeft" || ev.code === "ArrowRight") { ev.preventDefault(); montrer(salon.n + (ev.code === "ArrowLeft" ? -1 : 1)); } else if (ev.code === "Escape") quitterSalon(); return true; }
      if (mode === "garage") { if (ev.code === "Escape") quitterGarage(); return true; }
      if (mode === "bilan" || fenetre()) return true; if (ev.key && ev.key.toLowerCase() === "m" && mode === "libre" && !ev.repeat) { defis.ouvrirMenu(); return true; }
      if (ev.code === "KeyR" && mode === "course") { if (course.phase === "course") replacer(); return true; } if (ev.code === "KeyR" && mode === "rallye") { epreuves.remettre(); return true; } if (ev.code === "KeyR" && mode === "drift") { epreuves.revenir(); return true; } return false;
    },
    entrerSalon, entrerGarage, lancer, terrain: G.terrain, course, moi, salon, garage, plan, finirEssai,
  };
}
