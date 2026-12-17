/* Défis, radars et menu du monde VitaCorsa. */
import { AUTO, AUTOS } from "./vc-autos.js";
import { CIELS, MOMENTS } from "./vc-ciel.js";

const $ = (id) => document.getElementById(id), borne = (v, a, b) => Math.min(b, Math.max(a, v)), nombre = (n) => Math.round(n).toLocaleString("fr-FR"), km = (v) => (v < 10 ? v.toFixed(1).replace(".", ",") : Math.round(v)) + " km";
export const RADARS = [580, 319, 69];      // places des radars sur la route, calculées dans blender/vc/monde.py

/* stat : ce qui est compté. but : valeur à atteindre. gain : récompense en VC. */
const DEFIS = [
  { id: "route", genre: "Route", nom: "Premiers tours de roue", phrase: "Parcours 5 km.", stat: "km", but: 5, gain: 300, dire: km },
  { id: "voyage", genre: "Route", nom: "Grand voyageur", phrase: "Parcours 60 km.", stat: "km", but: 60, gain: 1800, dire: km },
  { id: "lieux", genre: "Route", nom: "Le tour du projet", phrase: "Découvre les six lieux.", stat: "lieux", but: 6, gain: 1200 },
  { id: "flash", genre: "Route", nom: "Souris", phrase: "Passe un radar à 200 km/h.", stat: "radar", but: 200, gain: 500, dire: (v) => Math.round(v) + " km/h" },
  { id: "bolide", genre: "Route", nom: "Pied au plancher", phrase: "Passe un radar à 300 km/h.", stat: "radar", but: 300, gain: 2000, dire: (v) => Math.round(v) + " km/h" },
  { id: "nuit", genre: "Météo", nom: "Oiseau de nuit", phrase: "Roule 8 km de nuit.", stat: "kmNuit", but: 8, gain: 800, dire: km },
  { id: "pluie", genre: "Météo", nom: "Essuie-glaces", phrase: "Roule 8 km sous la pluie.", stat: "kmPluie", but: 8, gain: 800, dire: km },
  { id: "podiumpluie", genre: "Météo", nom: "Bons pneus, bon moment", phrase: "Monte sur un podium sous la pluie.", stat: "podiumPluie", but: 1, gain: 1800 },
  { id: "podium", genre: "Course", nom: "Premier podium", phrase: "Finis dans les trois premiers au circuit.", stat: "podiums", but: 1, gain: 800 },
  { id: "victoire", genre: "Course", nom: "Trois victoires", phrase: "Gagne trois courses.", stat: "victoires", but: 3, gain: 2500 },
  { id: "expert", genre: "Course", nom: "Parmi les experts", phrase: "Gagne une course en Expert.", stat: "experts", but: 1, gain: 4000 },
  { id: "glisse", genre: "Drift", nom: "Ça glisse", phrase: "Enchaîne 2 000 points en une glisse.", stat: "driftChaine", but: 2000, gain: 900, dire: nombre },
  { id: "bronze", genre: "Drift", nom: "Médaille de drift", phrase: "Obtiens le bronze en drift.", stat: "driftMedaille", but: 1, gain: 700 },
  { id: "or", genre: "Drift", nom: "Roi du drift", phrase: "Obtiens l'or en drift.", stat: "driftMedaille", but: 3, gain: 3500 },
  { id: "saut", genre: "Rallye", nom: "Quatre roues en l'air", phrase: "Reste 0,5 seconde en l'air.", stat: "air", but: 0.5, gain: 600, dire: (v) => v.toFixed(1).replace(".", ",") + " s" },
  { id: "speciale", genre: "Rallye", nom: "Spéciale terminée", phrase: "Va au bout de la spéciale.", stat: "rallyes", but: 1, gain: 800 },
  { id: "propre", genre: "Rallye", nom: "Sans une faute", phrase: "Finis la spéciale sans te faire remettre en piste.", stat: "rallyePropre", but: 1, gain: 1200 },
  { id: "terre", genre: "Rallye", nom: "Crampons aux pieds", phrase: "Finis la spéciale en pneus TrailForce.", stat: "trailforce", but: 1, gain: 900 },
  { id: "rallye", genre: "Rallye", nom: "Roi de la spéciale", phrase: "Signe le meilleur temps du rallye.", stat: "rallyeVictoire", but: 1, gain: 3500 },
  { id: "pieces", genre: "Garage", nom: "Sur mesure", phrase: "Achète cinq pièces au garage.", stat: "pieces", but: 5, gain: 700 },
  { id: "autos", genre: "Garage", nom: "Collection", phrase: "Possède quatre voitures.", stat: "autos", but: 4, gain: 3000 },
];
const ICONES = {
  Route: "M9 3L5 21M15 3l4 18M12 4v3M12 10.500v3M12 17v3", Météo: "M7 15a4 4 0 01.5-8A5 5 0 0117 8.500a3.300 3.300 0 01.5 6.500zM8.500 18l-1 2.500M12.500 18l-1 2.500M16.500 18l-1 2.500", Course: "M5 21V4M5 4h14l-3 4.500 3 4.500H5",
  Drift: "M4 19c9 0 5-7 9-10s5-1 7-4M9 21c9-1 6-7 9-9", Rallye: "M3 19l5.500-9 3.500 5 3-4.500L21 19z", Garage: "M14.500 6.500a4 4 0 015-1.300L17 7.700l1.300 1.300 2.500-2.500a4 4 0 01-5.300 5L8 19l-3-3 7.500-7.500a4 4 0 012-2z",
};
const picto = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function creerDefis(K, G) {
  const { partie, son, V, M } = K, S = partie.stats, file = []; let montre = 0;
  const avance = (d) => Math.min(S[d.stat] || 0, d.but), fait = (d) => partie.defis.includes(d.id);
  function noter(stat, v, genre) {      // « max » garde le meilleur, true remplace, sinon ajoute
    S[stat] = genre === "max" ? Math.max(S[stat] || 0, v) : genre ? v : (S[stat] || 0) + v;
    for (const d of DEFIS) if (d.stat === stat && !fait(d) && S[stat] >= d.but) { partie.defis.push(d.id); partie.argent += d.gain; G.garder(); G.compter(); file.push(d); }
  }
  function saluer(dt) {
    if (montre > 0) { montre -= dt; if (montre <= 0) $("toast").classList.remove("la"); return; } if (montre > -0.5) { montre -= dt; return; } const d = file.shift(); if (!d) return;
    $("toast-icone").innerHTML = picto(ICONES[d.genre]); $("toast-nom").textContent = d.nom; $("toast-gain").textContent = "+" + G.argent(d.gain); $("toast").classList.add("la"); son.effet("defi"); montre = 4;
  }

  /* radars au bord de la route */
  const postes = RADARS.map((i) => { const p = M.route.slice(i * 3, i * 3 + 3), q = M.route.slice(i * 3 + 3, i * 3 + 6), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: p[0], y: p[1], tx: (q[0] - p[0]) / l, ty: (q[1] - p[1]) / l, avant: 0 }; });
  function controler() {
    postes.forEach((r, k) => {
      const dx = V.x - r.x, dy = V.y - r.y, u = dx * r.tx + dy * r.ty, w = Math.abs(dx * r.ty - dy * r.tx), coupe = r.avant * u < 0 && Math.abs(u) < 5 && w < 6.5; r.avant = u; if (!coupe) return;
      const v = Math.abs(V.v) * G.KMH; if (v < 60) return; const rec = partie.records.radars || (partie.records.radars = []), neuf = v > (rec[k] || 0) + 1; if (neuf) rec[k] = v; son.effet("radar"); K.annoncer("Radar " + Math.round(v) + " km/h" + (neuf ? ", nouveau record" : ", record à " + Math.round(rec[k]))); if (!K.CALME) { const f = $("flash"); f.classList.remove("la"); void f.offsetWidth; f.classList.add("la"); } noter("radar", v, "max"); G.garder();
    });
  }
  postes.forEach((r) => { const c = document.createElementNS("http://www.w3.org/2000/svg", "path"); c.setAttribute("class", "radar-poste"); c.setAttribute("d", `M${r.x} ${-r.y - 4}l4 4-4 4-4-4z`); $("carte-lieux").before(c); });

  /* ---------- fenêtre des défis ---------- */
  const fenetre = $("defis");
  function lister() {
    const L = [...DEFIS].sort((a, b) => fait(a) - fait(b) || avance(b) / b.but - avance(a) / a.but); $("defis-compte").textContent = partie.defis.length + " / " + DEFIS.length; $("defis-gagne").textContent = G.argent(DEFIS.filter(fait).reduce((s, d) => s + d.gain, 0));
    $("defis-liste").replaceChildren(...L.map((d) => {
      const li = document.createElement("li"), v = avance(d), f = d.dire || nombre; li.className = fait(d) ? "fait" : ""; li.innerHTML = `<i>${picto(ICONES[d.genre])}</i><div><b></b><span></span><u></u><small></small></div><em></em>`;
      li.querySelector("b").textContent = d.nom; li.querySelector("span").textContent = d.phrase; li.querySelector("u").style.setProperty("--p", fait(d) ? 1 : v / d.but); li.querySelector("small").textContent = fait(d) ? "Réussi" : f(v) + " / " + f(d.but); li.querySelector("em").textContent = (fait(d) ? "+" : "") + G.argent(d.gain); return li;
    }));
  }
  const ouvrirDefis = () => { lister(); son.effet("ouvrir"); fenetre.showModal(); $("defis-liste").scrollTop = 0; };
  $("defis-fermer").addEventListener("click", () => fenetre.close()); $("defis-retour").addEventListener("click", () => { fenetre.close(); ouvrirMenu(); }); fenetre.addEventListener("click", (ev) => { if (ev.target === fenetre) fenetre.close(); });

  /* ---------- menu ---------- */
  const menu = $("menu"), choisir = (boite, L, cle) => L.forEach(({ id, nom }) => { const b = document.createElement("button"); b.type = "button"; b.textContent = id === "couchant" ? "Couchant" : nom; b.dataset.val = id; b.addEventListener("click", () => { partie.meteo[cle] = id; partie.meteo.vivante = false; K.meteo.changer(partie.meteo.moment, partie.meteo.ciel); G.garder(); remplir(); }); $(boite).append(b); });
  choisir("menu-moments", MOMENTS, "moment"); choisir("menu-ciels", CIELS, "ciel");
  $("menu-vivante").addEventListener("click", () => { partie.meteo.vivante = !partie.meteo.vivante; G.garder(); remplir(); });
  $("menu-son").addEventListener("click", () => { K.reglerSon(!partie.son); remplir(); });
  K.LIEUX.forEach((l) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = "<i></i><span></span>"; b.lastChild.textContent = l.nom; b.l = l; b.addEventListener("click", () => { menu.close(); K.cibler(l); G.voile(async () => K.conduireVers(l)); }); $("menu-lieux").append(b); });
  function remplir() {
    for (const [b, v] of [["menu-moments", partie.meteo.moment], ["menu-ciels", partie.meteo.ciel]]) for (const x of $(b).children) x.setAttribute("aria-pressed", x.dataset.val === v);
    $("menu-vivante").setAttribute("aria-checked", partie.meteo.vivante); $("menu-son").setAttribute("aria-checked", partie.son); for (const b of $("menu-lieux").children) b.classList.toggle("vu", b.l.vu);
    $("menu-course").textContent = partie.record ? "Meilleur tour " + G.chrono(partie.record) : "Trois tours, des adversaires"; $("menu-drift").textContent = partie.records.drift ? "Record " + nombre(partie.records.drift) + " pts" : "90 secondes de glisse"; $("menu-rallye").textContent = partie.records.rallye ? "Meilleur temps " + G.chrono(partie.records.rallye) : "Une spéciale sur la terre";
    $("menu-garage").textContent = AUTO[partie.auto].nom; $("menu-salon").textContent = Object.keys(partie.autos).length + " sur " + AUTOS.length + " dans ton garage"; const suite = DEFIS.filter((d) => !fait(d)).sort((a, b) => avance(b) / b.but - avance(a) / a.but)[0]; $("menu-defis").textContent = partie.defis.length + " / " + DEFIS.length; $("menu-defis-suite").textContent = suite ? "À suivre : " + suite.nom : "Tous réussis"; $("menu-defis-barre").style.setProperty("--p", partie.defis.length / DEFIS.length);
  }
  function ouvrirMenu() { K.relacher(); remplir(); son.effet("ouvrir"); menu.showModal(); $("menu-tuile-course").focus({ preventScroll: true }); menu.querySelector(".menu-corps").scrollTop = 0; }
  $("menu-ouvrir").addEventListener("click", ouvrirMenu); $("menu-fermer").addEventListener("click", () => menu.close()); menu.addEventListener("click", (ev) => { if (ev.target === menu) menu.close(); });
  for (const d of [menu, fenetre]) d.addEventListener("close", () => { if (!menu.open && !fenetre.open) K.toile.focus(); });
  const aller = { course: () => G.inscrire("course"), drift: () => G.inscrire("drift"), rallye: () => G.inscrire("rallye"), defis: ouvrirDefis, garage: () => G.entrerGarage(), salon: () => G.entrerSalon() };
  for (const b of menu.querySelectorAll("[data-aller]")) b.addEventListener("click", () => { menu.close(); aller[b.dataset.aller](); });

  let depuis = 0;
  return {
    noter, DEFIS, ouvrirMenu, ouvrirDefis, ouvert: () => menu.open || fenetre.open, remplir,
    avancer(dt, roule, libre) {
      saluer(dt); if (!roule) return; const d = (Math.abs(V.v) * G.KMH * dt) / 3600, E = K.meteo.etat; S.km = (S.km || 0) + d; if (E.nuit > 0.5) S.kmNuit = (S.kmNuit || 0) + d; if (E.pluie > 0.5) S.kmPluie = (S.kmPluie || 0) + d;
      if (libre) controler(); if ((depuis += dt) > 2) { depuis = 0; for (const x of ["km", "kmNuit", "kmPluie"]) noter(x, 0); G.garder(); }
    },
  };
}
