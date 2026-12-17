/* Garage du monde VitaCorsa : catalogue des voitures et des pièces, montage des modèles 3D. */
import * as T from "three";

/* Vitesse en m/s, accélération en m/s², adhérence en m/s². Les noms sont inventés. */
export const AUTOS = [
  { id: "gt", nom: "VitaCorsa GT", esprit: "La voiture de la marque", texte: "Équilibrée, parfaite pour découvrir la vallée.", max: 44, acc: 9.5, adh: 12.5, terre: 1, prix: 0, couleur: "#d81f31", jante: "etoile" },
  { id: "cevenne", nom: "Cévenne RS", esprit: "Compacte sportive française", texte: "Petite et vive. Elle tourne mieux qu'elle n'accélère.", max: 43, acc: 9.6, adh: 13.2, terre: 1, prix: 2500, couleur: "#f0a800", jante: "cinq" },
  { id: "bosco", nom: "Bosco Rally", esprit: "Légende du rallye", texte: "Née pour la terre. Elle garde son allure hors de la route.", max: 41, acc: 10, adh: 12.5, terre: 1.6, prix: 3500, couleur: "#f1f1ee", jante: "etoile", pneu: "trailforce" },
  { id: "rodeo", nom: "Rodeo 67", esprit: "Muscle car américaine", texte: "Un gros moteur et peu d'adhérence. Elle adore glisser.", max: 46, acc: 10.2, adh: 10.5, terre: 1, glisse: 1.4, prix: 4500, couleur: "#1d4a33", jante: "cinq", bandes: true },
  { id: "kaminari", nom: "Kaminari GT", esprit: "Japonaise des années 90", texte: "Ronde aux feux, franche au volant, rapide partout.", max: 48, acc: 11, adh: 13.8, terre: 1.1, glisse: 1.2, prix: 7000, couleur: "#1c49c4", jante: "cinq" },
  { id: "tramontane", nom: "Tramontane WR", esprit: "Voiture de rallye moderne", texte: "Quatre phares, gros aileron, cinq cylindres. La reine de la spéciale.", max: 47, acc: 12.4, adh: 13.4, terre: 1.9, prix: 8500, couleur: "#1c49c4", jante: "etoile", pneu: "trailforce" },
  { id: "cuneo", nom: "Cuneo 87", esprit: "Supercar des années 80", texte: "Basse, large et sans concession. Pour les lignes droites.", max: 51, acc: 11.5, adh: 13.5, terre: 0.9, prix: 11000, couleur: "#d01220", jante: "cinq" },
  { id: "falke", nom: "Falke RS", esprit: "GT de circuit allemande", texte: "Son aileron la colle à la piste. La reine des virages.", max: 50, acc: 12, adh: 16, terre: 0.9, prix: 14000, couleur: "#e9eaec", jante: "nid" },
  { id: "fiamma", nom: "Fiamma V8", esprit: "Berlinette italienne", texte: "Moteur central, réactions immédiates, vitesse folle.", max: 53, acc: 12.5, adh: 15.2, terre: 0.9, prix: 18000, couleur: "#c8101e", jante: "nid" },
  { id: "vc16", nom: "VC-16", esprit: "Monoplace de Grand Prix", texte: "Rien ne va plus vite ici. Garde-la sur la piste.", max: 60, acc: 15, adh: 22, terre: 0.55, prix: 30000, couleur: "#c9ced4", jante: "f1" },
];
export const AUTO = Object.fromEntries(AUTOS.map((a) => [a.id, a]));

/* Adhérence de chaque pneu selon le sol : route sèche, route mouillée, terre, boue. */
export const PNEUS = [
  { id: "ecocity", nom: "EcoCity", phrase: "Roule facilement, va un peu plus vite.", prix: 625, max: 1.02, sec: 1, pluie: 0.82, terre: 0.72, boue: 0.5 },
  { id: "roaddrive", nom: "RoadDrive", phrase: "Le meilleur sur route sèche et sur le circuit.", prix: 720, max: 1, sec: 1.1, pluie: 0.74, terre: 0.66, boue: 0.42 },
  { id: "urbansuv", nom: "UrbanSUV", phrase: "Le plus sûr sous la pluie, à l'aise partout.", prix: 865, max: 1, sec: 1.02, pluie: 0.94, terre: 0.86, boue: 0.72 },
  { id: "trailforce", nom: "TrailForce", phrase: "Gros crampons pour la terre et la boue.", prix: 889, max: 1, sec: 0.92, pluie: 0.84, terre: 1.04, boue: 0.96 },
];
export const JANTES = [
  { id: "etoile", nom: "Étoile", phrase: "Dix doubles branches", prix: 400 }, { id: "cinq", nom: "Cinq branches", phrase: "Larges et sportives", prix: 400 },
  { id: "nid", nom: "Nid", phrase: "Branches croisées", prix: 400 }, { id: "turbine", nom: "Turbine", phrase: "Quinze lames courbées", prix: 400 }, { id: "f1", nom: "Flasque", phrase: "Disque fermé de monoplace", prix: 400 },
];
export const TEINTES = [["argent", "Argent", "#c4c7cd", 0.24], ["noir", "Noir", "#1b1c20", 0.35], ["or", "Or", "#b88a3a", 0.28], ["rouge", "Rouge", "#c4202f", 0.3]].map(([id, nom, c, r]) => ({ id, nom, c, r }));
export const COULEURS = [["#d81f31", "Rouge VitaCorsa"], ["#e9eaec", "Blanc"], ["#17181c", "Noir"], ["#8a8f98", "Gris"], ["#1c49c4", "Bleu"], ["#0e7f86", "Pétrole"], ["#1d4a33", "Vert anglais"], ["#7cc02b", "Vert vif"], ["#f0a800", "Jaune"], ["#ee5a12", "Orange"], ["#6b2fa8", "Violet"], ["#d94f8a", "Rose"]].map(([c, nom]) => ({ id: c, c, nom, prix: 250 }));
export const AMELIORATIONS = [
  { id: "moteur", nom: "Moteur", phrase: "Plus de vitesse et de reprise" }, { id: "freins", nom: "Freins", phrase: "Arrêts plus courts" },
  { id: "chassis", nom: "Suspension", phrase: "Plus d'adhérence en virage" }, { id: "nitro", nom: "Nitro", phrase: "Réserve plus grande, recharge plus rapide" },
];
export const PRIX_NIVEAUX = [800, 1600, 3000], PRIX_AILERON = 600, PRIX_BANDES = 300, PRIX_TEINTE = 150;
export const reglageDepart = (id) => ({ couleur: AUTO[id].couleur, jante: AUTO[id].jante, teinte: "argent", pneu: AUTO[id].pneu || "ecocity", aileron: "origine", bandes: !!AUTO[id].bandes, moteur: 0, freins: 0, chassis: 0, nitro: 0 });

/* Ce que la voiture sait faire, pièces comprises. */
export function perf(id, r) {
  const a = AUTO[id], p = PNEUS.find((x) => x.id === r.pneu) || PNEUS[0], aile = r.aileron === "course" ? 1.03 : 1;
  return {
    max: a.max * p.max * (1 + 0.03 * r.moteur), acc: a.acc * (1 + 0.07 * r.moteur), frein: 17 * (1 + 0.14 * r.freins), adh: a.adh * p.sec * (1 + 0.05 * r.chassis) * aile,
    pluie: p.pluie / p.sec, terre: p.terre, boue: p.boue, allant: a.terre, glisse: a.glisse || 1, nitro: 100 * (1 + 0.25 * r.nitro), recharge: 1 + 0.3 * r.nitro,
  };
}

/* Ce que la voiture garde de ses moyens sur un sol donné.
   genre : « route », « spec » (piste de rallye) ou « herbe ». eau : route mouillée, de 0 à 1. mou : endroit boueux, de 0 à 1. */
export function surSol(p, genre, eau, mou = 0) {
  if (genre === "route") { const k = 1 + (p.pluie - 1) * eau; return { adh: p.adh * k, max: p.max, acc: 0.35 + 0.65 * Math.min(1, k + 0.06), frein: p.frein * (0.3 + 0.7 * k), boue: 0 }; }
  const b = Math.max(mou, eau * 0.7), t = p.terre + (p.boue - p.terre) * b, a = Math.min(1, 0.6 + 0.21 * p.allant);
  if (genre === "spec") return { adh: p.adh * a * t * 0.9, max: p.max * (0.52 + 0.2 * p.allant) ** 0.5 * (0.5 + 0.46 * t), acc: Math.min(1, (0.45 + 0.25 * p.allant) * (0.3 + 0.75 * t)), frein: p.frein * (0.3 + 0.5 * t), boue: b };
  return { adh: 5.4 + 3.4 * t * p.allant, max: Math.min(p.max * 0.72, 11 + 8.5 * t * p.allant), acc: 1, frein: p.frein * 0.7, boue: b };
}

/* Vitesse atteinte en ligne droite, quand l'air freine autant que le moteur pousse. */
export function pointe(p) { const d = 0.06 * p.max; return (p.max * (Math.sqrt(d * d + 4 * p.acc * p.acc) - d)) / (2 * p.acc); }

/* ---------- Montage ---------- */
export function creerFabrique({ lecteur, dossier, infos, cuire, taches }) {
  const modeles = {}, communes = {}, lettrages = {}; let P = null;
  const SEULES = new Set(["Peinture", "Feu", "Bande", "Jante"]), OMBRE = /^(Peinture|Carbone|Verre|Pneu)$/;      // matières propres à chaque voiture, et celles qui portent une ombre
  function habiller(m) {
    if (m.name === "Verre" || m.name === "Toit") m.envMapIntensity = 1.25;
    if (m.name === "Phare") m.emissiveIntensity = 2.2;
    if (/^Logo/.test(m.name) && m.map) { m.transparent = false; m.alphaTest = 0.45; m.map.anisotropy = 8; }
    m.shadowSide = T.FrontSide; return cuire(m, { cle: "appui", appui: true });
  }
  const commune = (m) => (communes[m.name] = communes[m.name] || habiller(m));
  function classer(scene) { const r = {}; scene.updateMatrixWorld(true); for (const o of scene.children) r[o.name] = o; return r; }
  async function pieces() { if (!P) P = lecteur.loadAsync(dossier + "pieces.glb").then((g) => classer(g.scene)); return P; }
  function modele(id) { return (modeles[id] = modeles[id] || Promise.all([lecteur.loadAsync(dossier + "auto-" + id + ".glb"), pieces()]).then(([g, p]) => ({ corps: classer(g.scene), p }))); }

  function lettrage(pneu) {      // nom du pneu sur son flanc
    if (lettrages[pneu]) return lettrages[pneu];
    const c = document.createElement("canvas"); c.width = 2048; c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "center"; g.font = "800 46px Archivo, sans-serif"; g.fontStretch = "expanded";
    const nom = PNEUS.find((x) => x.id === pneu).nom.toUpperCase(); [0, 1].forEach((k) => { g.fillText("VITACORSA", 300 + k * 1024, 34, 400); g.fillText(nom, 800 + k * 1024, 34, 400); });
    const t = new T.CanvasTexture(c); t.anisotropy = 8; t.flipY = false;
    return (lettrages[pneu] = cuire(new T.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.7, alphaMap: t, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, side: T.DoubleSide }), { cle: "appui", appui: true }));
  }

  /* `leger` : voiture d'adversaire, sans les petits détails des roues. */
  async function monter(id, reglage, leger = false) {
    const { corps, p } = await modele(id), I = infos[id], propres = {}, g = new T.Group(), caisse = new T.Group(), parts = {};
    const matiere = (m) => (SEULES.has(m.name) ? (propres[m.name] = propres[m.name] || habiller(m.clone())) : commune(m));
    const copier = (src) => { const c = src.clone(true); c.traverse((o) => { if (!o.isMesh) return; o.material = matiere(o.material); o.castShadow = OMBRE.test(o.material.name); o.receiveShadow = !leger; }); return c; };
    g.rotation.order = "YXZ"; g.add(caisse); if (taches) g.add(taches(I.large + 0.6, I.long + 0.8, 0.8));
    for (const n of ["Corps", "Cabine", "Aileron", "Bandes"]) if (corps[n]) { parts[n] = copier(corps[n]); parts[n].traverse((o) => { if (n === "Bandes") o.castShadow = false; }); caisse.add(parts[n]); }
    if (I.aileron) { parts.Course = copier(p.AileronCourse); parts.Course.position.set(0, I.aileron[1], -I.aileron[0]); parts.Course.scale.x = (I.aileron[2] * 1.02) / 0.83; caisse.add(parts.Course); }
    const roues = [[-1, 1], [1, 1], [-1, 0], [1, 0]].map(([c, av]) => {
      const R = av ? I.rav : I.rar, l = av ? I.lav : I.lar, x = c * (av ? I.vav : I.var), y = av ? I.av : I.ar, pivot = new T.Group(), axe = new T.Group(), cote = new T.Group(), fixe = new T.Group();
      pivot.position.set(x, R, -y); for (const q of [cote, fixe]) { q.scale.set(l / 0.25, R / 0.345, R / 0.345); q.rotation.y = c < 0 ? Math.PI : 0; } axe.add(cote); pivot.add(axe, fixe); g.add(pivot);
      if (!leger) { cote.add(copier(p.Disque)); const e = copier(p.Etrier); e.rotation.x = (av ? -1 : 1) * Math.PI / 2 * (c < 0 ? -1 : 1); fixe.add(e); }
      return { pivot, axe, cote, avant: !!av, x, y, r: R };
    });
    const auto = { id, g, lampes: communes.Phare || null, caisse, parts, roues, infos: I, feux: propres.Feu, peinture: propres.Peinture, reglage: null, regler, liberer: () => { g.removeFromParent(); for (const m of Object.values(propres)) m.dispose(); } };
    function regler(r) {
      const avant = auto.reglage || {}; auto.reglage = { ...r };
      if (propres.Peinture) { propres.Peinture.color.set(r.couleur); propres.Peinture.envMapIntensity = 1.3; }
      if (parts.Bandes) parts.Bandes.visible = r.bandes;
      if (propres.Bande) { const c = new T.Color(r.couleur), clair = c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.45; propres.Bande.color.set(clair ? "#b71c2b" : "#f3f3f1"); }
      if (parts.Aileron) parts.Aileron.visible = r.aileron === "origine"; if (parts.Course) parts.Course.visible = r.aileron === "course";
      if (avant.jante !== r.jante || avant.pneu !== r.pneu) for (const q of roues) {
        for (const o of [...q.cote.children]) if (o.userData.roue) q.cote.remove(o);
        const lisse = id === "vc16" && (r.pneu === "ecocity" || r.pneu === "roaddrive"), L = [copier(p[lisse ? "Pneu_course" : "Pneu_" + r.pneu]), copier(p["Jante_" + r.jante])];
        if (leger) L[1].traverse((o) => { if (o.isMesh && !["Jante", "Carbone"].includes(o.material.name)) o.visible = false; });
        else { const t = p.Lettrage.clone(true); t.traverse((o) => { if (o.isMesh) o.material = lettrage(r.pneu); }); L.push(t); }
        for (const o of L) { o.userData.roue = true; q.cote.add(o); }
      }
      const t = TEINTES.find((x) => x.id === r.teinte) || TEINTES[0]; if (propres.Jante) { propres.Jante.color.set(t.c); propres.Jante.roughness = t.r; }
    }
    regler(reglage); return auto;
  }
  /* Intérieur vu du siège, ajouté à la voiture du joueur seulement. */
  async function habitacle(auto) {
    const p = await pieces(), g = new T.Group(), o = auto.infos.oeil, volant = new T.Group(); const v = p.Volant.clone(true), h = p.Habitacle.clone(true);
    for (const x of [v, h]) { x.position.set(0, 0, 0); x.traverse((m) => { if (m.isMesh) { m.material = commune(m.material); m.receiveShadow = true; } }); }
    if (o[0] > 0) h.scale.x = -1;
    volant.add(v); volant.position.set(o[0], -0.235, -0.40); volant.rotation.order = "YXZ"; volant.rotation.x = -0.32; g.add(volant); if (auto.id === "vc16") volant.position.y = -0.43; else g.add(h);
    /* la carrosserie est pleine sous les vitres : on relève le siège juste au-dessus, avec un plancher noir */
    let leve = 0; if (auto.id !== "vc16") {
      const tir = new T.Raycaster(), bas = new T.Vector3(0, -1, 0); let haut = 0; auto.caisse.updateWorldMatrix(true, true); const y0 = auto.caisse.getWorldPosition(new T.Vector3()).y;
      for (const x of [-0.4, 0, 0.4]) for (const z of [-0.2, -0.5, -0.8, -0.95]) { tir.set(auto.caisse.localToWorld(new T.Vector3(x, 2, z - o[1])), bas); const t = tir.intersectObject(auto.parts.Corps, true)[0]; if (t) haut = Math.max(haut, t.point.y - y0); }
      leve = Math.max(0, haut + 0.05 - (o[2] - 0.22)); const fond = new T.Mesh(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x08080a })); fond.position.set(0, -0.265, 0.1); g.add(fond);
    }
    auto.leve = leve; g.position.set(0, o[2] + leve, -o[1]); g.visible = false; auto.caisse.add(g); auto.habitacle = g; auto.volant = v;
  }
  return { monter, habitacle, modele };
}
