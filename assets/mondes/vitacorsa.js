/* Monde VitaCorsa : conduite, marche, lieux du projet. Le jeu (salon, garage, course) est dans vc-jeu.js, le drift et le rallye dans vc-epreuves.js,
   les défis et le menu dans vc-defis.js, les voitures dans vc-autos.js, les sons dans vc-son.js, la météo dans vc-ciel.js.
   Positions en mètres dans le repère du monde : x vers l'est, y vers le nord. À l'écran : (x, hauteur, -y). */
import * as T from "three";
import { GLTFLoader } from "../vendor/three/GLTFLoader.js";
import { DRACOLoader } from "../vendor/three/DRACOLoader.js";
import { creerFabrique, perf, pointe, surSol } from "./vc-autos.js";
import { CIEL_GLSL, creerCiel, creerTraces } from "./vc-ciel.js";
import { creerSon } from "./vc-son.js";
import { KMH, creerEffets, creerJeu, lirePartie } from "./vc-jeu.js";

const $ = (id) => document.getElementById(id), racine = document.documentElement;
const DOSSIER = new URL("./vc/", import.meta.url).href, TOUCHE = matchMedia("(hover:none)").matches, CALME = matchMedia("(prefers-reduced-motion:reduce)").matches;
const borne = (v, a, b) => Math.min(b, Math.max(a, v)), doux = (k, dt) => 1 - Math.exp(-k * dt);
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LIEUX = ["atelier", "pneu", "cinema", "parking", "site", "recyclage"].map((id, n) => {
  const s = $("lieu-" + id);
  return { id, n, nom: s.dataset.nom, phrase: s.dataset.phrase, type: s.querySelector(".lieu-type").textContent, source: s, vu: false };
});
const ZONES = [["concession", "Le salon", "Concessionnaire", "Dix voitures à regarder, essayer et acheter."], ["circuit", "Le circuit", "Course et drift", "Trois tours contre les autres pilotes, ou 90 secondes de drift."], ["rallye", "Le rallye", "Spéciale chronométrée", "1,2 km de terre, de boue et de sauts, contre la montre."]].map(([id, nom, type, phrase], k) => ({ id, n: 6 + k, nom, type, phrase, zone: true, vu: false })), TOUS = [...LIEUX, ...ZONES];

/* ---------- Démarrage ---------- */
function webgl() { try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; } }
let lance = false;
if (webgl()) {
  $("jouer").hidden = false;
  $("jouer").addEventListener("click", accueillir);
  if (!CALME && location.hash !== "#projet") accueillir();
}
function accueillir() {
  racine.classList.add("arrive"); scrollTo(0, 0);
  if (lance) return;
  lance = true;
  charger().catch((e) => { console.error(e); racine.classList.remove("arrive", "pret"); $("jouer").hidden = true; });
}
$("sans-jouer").addEventListener("click", () => { racine.classList.remove("arrive"); scrollTo(0, 0); $("jouer").focus({ preventScroll: true }); });

/* ---------- Chargement ---------- */
async function charger() {
  const gestion = new T.LoadingManager();
  gestion.onProgress = (u, fait, total) => $("jauge").style.setProperty("--p", borne(fait / Math.max(total, 30), 0, 1));
  const draco = new DRACOLoader(gestion).setDecoderPath(new URL("../vendor/three/draco/", import.meta.url).href);
  const lecteur = new GLTFLoader(gestion).setDRACOLoader(draco), images = new T.TextureLoader(gestion);
  const lire = (n, type) => new T.FileLoader(gestion).setResponseType(type).loadAsync(DOSSIER + n);
  const noms = { ciel: { donnees: 1, net: 1 }, horizon: { donnees: 1, net: 1 }, ombres: { donnees: 1 }, sol: {}, detail: { repete: 1 }, route: { repete: 1 }, piste: { repete: 1 }, terre: { repete: 1 }, beton: { repete: 1 }, branche: {}, vignette: {}, logo: {}, voiture: {}, rue: {}, vc: {}, "vc-produit": {}, "vc-demarche": {} };
  const D = { tex: {}, modeles: {} };
  await Promise.all([
    ...Object.entries(noms).map(async ([n, o]) => {
      const t = await images.loadAsync(DOSSIER + n + ".webp");
      t.colorSpace = o.donnees ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8;
      if (o.repete) t.wrapS = t.wrapT = T.RepeatWrapping;
      if (o.net) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
      D.tex[n] = t;
    }),
    ...["monde", "pin", "pilote", "mecano"].map(async (n) => { D.modeles[n] = await lecteur.loadAsync(DOSSIER + n + ".glb"); }),
    lire("relief.bin", "arraybuffer").then((b) => { D.relief = new Uint16Array(b); }),
    lire("bord.bin", "arraybuffer").then((b) => { D.bord = new Uint8Array(b); }),
    lire("monde.json", "json").then((j) => { D.monde = j; }),
    lire("solides.json", "json").then((j) => { D.solides = j; }),
    lire("autos.json", "json").then((j) => { D.infos = j; }),
  ]);
  D.lecteur = lecteur; await construire(D);
}

/* ---------- Monde ---------- */
async function construire({ tex, relief, bord, solides, monde: M, modeles, infos, lecteur }) {
  const toile = $("vue"), N = M.n, L = M.taille, PAS = L / (N - 1), petit = TOUCHE || innerWidth < 800;
  const rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: "high-performance" });
  rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 0.92;
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(55, 1, 0.2, 2600);
  scene.fog = new T.FogExp2(new T.Color(0.78, 0.56, 0.44), 0.00135);

  /* hauteurs */
  const metres = (v) => M.hmin + (v / 65535) * (M.hmax - M.hmin), surface = new Float32Array(N * N), sous = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { surface[i] = metres(relief[i]); sous[i] = metres(relief[N * N + i]); }
  function lire(G, x, y) {
    const u = borne((x + L / 2) / PAS, 0, N - 1.001), v = borne((y + L / 2) / PAS, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
    return (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + N] * (1 - a) + G[k + N + 1] * a) * b;
  }
  const ecart = (x, y) => lire(bord, x, y) / 6;      // distance à la route, en mètres
  const sol = (x, y) => lire(surface, x, y) + (ecart(x, y) < 4.6 ? 0.07 : 0.03);

  /* lumière : soleil couchant et ciel calculés dans Blender */
  const e = (19 * Math.PI) / 180, h = Math.hypot(0.8, 0.36), SOLEIL = new T.Vector3((-0.8 / h) * Math.cos(e), Math.sin(e), (-0.36 / h) * Math.cos(e));
  const ciel = new T.Mesh(new T.SphereGeometry(2000, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: tex.ciel }, fin: { value: tex.horizon }, reflet: { value: 1 }, lune: { value: SOLEIL }, ...CIEL_GLSL.uniformes() },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .99999; }",
    fragmentShader: `uniform sampler2D t, fin; uniform float reflet; uniform vec3 lune; varying vec3 d;
      ${CIEL_GLSL.tete}
      void main(){
        vec3 n = normalize(d); vec2 uv = vec2(.5 + atan(n.x, -n.z) / 6.2831853, .5 + asin(clamp(n.y, -1., 1.)) / 3.1415927);
        vec3 c = texture2D(t, uv).rgb; float b = (uv.y - .46875) / .15625;
        c = mix(c, texture2D(fin, vec2(uv.x, clamp(b, .001, .999))).rgb, smoothstep(0., .06, b) * smoothstep(1., .9, b)); c = 4. * c * c; c = heure(c, n, lune); c = mix(c, vec3(.17, .125, .08) * mix(1., .05, uNuit) * mix(1., .6, uPluie), smoothstep(.0, -.06, n.y) * reflet);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  ciel.frustumCulled = false; ciel.renderOrder = -1;
  let reflets = null;
  function refleter() {      // reflets du ciel ; à refaire si la carte graphique redémarre
    const prefiltre = new T.PMREMGenerator(rendu), seul = new T.Scene(), m = ciel.material; m.uniforms.reflet.value = 1; m.toneMapped = false; m.needsUpdate = true; ciel.position.set(0, 0, 0); seul.add(ciel);
    const neufs = prefiltre.fromScene(seul, 0, 0.1, 3000); scene.environment = neufs.texture; if (reflets) reflets.dispose(); reflets = neufs; prefiltre.dispose(); m.uniforms.reflet.value = 0; m.toneMapped = true; m.needsUpdate = true; scene.add(ciel);
  }
  toile.addEventListener("webglcontextrestored", () => { reflets = null; refleter(); });
  const soleil = new T.DirectionalLight(new T.Color(1, 0.8, 0.56), 5.2), O = petit ? 30 : 40;
  soleil.castShadow = true; soleil.shadow.mapSize.setScalar(petit ? 1024 : 2048);
  Object.assign(soleil.shadow.camera, { left: -O, right: O, top: O, bottom: -O, near: 1, far: 260 });
  soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.05; scene.add(soleil, soleil.target);

  /* Ombres fixes cuites dans Blender : rouge = soleil visible, vert = creux.
     `appui` : objet mobile ou haut, l'ombre est lue là où son rayon de soleil touche le sol. */
  const uOmbre = { value: tex.ombres }, uTemps = { value: 0 }, uSol = { value: 0 }, uMouille = { value: 0 }, uAmbiance = { value: 1 }, morceau = T.ShaderChunk;
  function cuire(mat, o) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tOmbre: uOmbre, temps: uTemps, hSol: uSol, mouille: uMouille }, o.uniformes);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vMonde; uniform float temps;\n" + (o.tete || ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (o.sommet || ""))
        .replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 p = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\nvMonde = (modelMatrix * p).xyz; }");
      const [avantSoleil, ...apres] = morceau.lights_fragment_begin.split("NUM_DIR_LIGHTS > 0"), lumiere = [avantSoleil, ...apres.map((x) => x.replaceAll("RE_Direct( directLight,", "directLight.color *= cuit.r; RE_Direct( directLight,"))].join("NUM_DIR_LIGHTS > 0");
      const decale = o.appui ? `- vec2(${SOLEIL.x.toFixed(4)}, ${(-SOLEIL.z).toFixed(4)}) * max(vMonde.y - hSol, 0.) / ${SOLEIL.y.toFixed(4)}` : "";
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vMonde; uniform sampler2D tOmbre; uniform float hSol, mouille;\n" + (o.teteF || ""))
        .replace("#include <lights_fragment_begin>", `vec3 cuit = ${o.libre ? "vec3(1.)" : `texture2D(tOmbre, (vec2(vMonde.x, -vMonde.z) ${decale}) / ${L.toFixed(1)} + .5).rgb`};\n` + lumiere)
        .replace("#include <aomap_fragment>", (o.deuxFaces ? "reflectedLight.directSpecular = reflectedLight.indirectSpecular = vec3(0.);" : "") + (o.appui ? "" : "reflectedLight.indirectDiffuse *= cuit.g; reflectedLight.indirectSpecular *= cuit.g;"));
      if (o.eau) {      // sol mouillé : plus sombre, plus lisse, avec des flaques qui reflètent le ciel
        s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
          float flaque = ${o.eau[3] ?? 1}. * mouille * smoothstep(.1, .75, sin(vMonde.x * .37 + sin(vMonde.z * .23) * 2.1) * sin(vMonde.z * .41 + sin(vMonde.x * .19) * 1.7) + .32 * sin(vMonde.x * 1.7 + vMonde.z * 1.3)); diffuseColor.rgb *= 1. - mouille * ${o.eau[0].toFixed(2)} - flaque * .12;`)
          .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(${o.eau[1].toFixed(2)}, ${o.eau[2].toFixed(2)}, flaque), mouille);`);
      }
      if (o.couleur) s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", o.couleur);
      if (o.deuxFaces) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", morceau.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : ?- ?1\.0/, "1.0"));
    };
    mat.customProgramCacheKey = () => o.cle;
    return mat;
  }

  /* terrain, en 64 carrés pour ne dessiner que ce qui est visible */
  const matSol = cuire(new T.MeshStandardMaterial({ map: tex.sol, roughness: 1, envMapIntensity: 0.9 }), {
    cle: "sol", eau: [0.3, 0.85, 0.6, 0], uniformes: { tDetail: { value: tex.detail } }, teteF: "uniform sampler2D tDetail;",
    couleur: `#include <map_fragment>
      { vec3 a = texture2D(tDetail, vMonde.xz / 3.1).rgb, b = texture2D(tDetail, vMonde.zx / 13.7 + .3).rgb;
        float g = dot(a, vec3(.333)) * 1.1 + dot(b, vec3(.333)) * .9; diffuseColor.rgb *= clamp(.25 + .75 * g / .62, .5, 1.5); }`,
  });
  const normale = (i, j, v) => {
    const a = sous[j * N + Math.max(i - 1, 0)], b = sous[j * N + Math.min(i + 1, N - 1)], c = sous[Math.max(j - 1, 0) * N + i], d = sous[Math.min(j + 1, N - 1) * N + i];
    return v.set((a - b) / (2 * PAS), 1, (d - c) / (2 * PAS)).normalize();
  };
  const v1 = new T.Vector3(), v2 = new T.Vector3(), Q = 50;
  const geometrie = (P, R, U, I) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(R, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
  for (let cj = 0; cj < N - 1; cj += Q) for (let ci = 0; ci < N - 1; ci += Q) {
    const P = [], R = [], U = [], I = [];
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) {
      const a = ci + i, b = cj + j; P.push(a * PAS - L / 2, sous[b * N + a], L / 2 - b * PAS); normale(a, b, v1); R.push(v1.x, v1.y, v1.z); U.push(a / (N - 1), b / (N - 1));
      if (i < Q && j < Q) { const k = j * (Q + 1) + i; I.push(k, k + 1, k + Q + 2, k, k + Q + 2, k + Q + 1); }
    }
    const m = new T.Mesh(geometrie(P, R, U, I), matSol); m.receiveShadow = true; scene.add(m);
  }

  /* décors */
  const decor = modeles.monde.scene, parNom = {}; scene.add(decor);
  decor.traverse((o) => { parNom[o.name] = o; });
  const auSol = { Route: { map: tex.route, roughness: 0.88, envMapIntensity: 0.8 }, Accotement: { map: tex.detail, color: 0xb89a7c, roughness: 1 }, Piste: { map: tex.piste, roughness: 0.86, envMapIntensity: 0.8 }, Beton: { map: tex.beton, color: 0xa9a5a0, roughness: 0.82 }, Terre: { map: tex.terre, roughness: 0.96, envMapIntensity: 0.85 } }, neufs = {};
  decor.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true; const n = o.material.name;
    if (auSol[n]) { o.material = neufs[n] = neufs[n] || cuire(new T.MeshStandardMaterial(auSol[n]), n === "Terre" ? { cle: "terre", eau: [0.42, 0.62, 0.2], uniformes: { tSol: { value: tex.sol } }, teteF: "uniform sampler2D tSol;", couleur: "#include <map_fragment>\ndiffuseColor.rgb *= texture2D(tSol, vec2(vMonde.x, -vMonde.z) / " + L.toFixed(1) + " + .5).rgb * vec3(4.5, 4.15, 3.6);" } : { cle: "fixe", eau: [0.42, 0.34, 0.07] }); o.castShadow = false; }
  });
  const fixes = []; decor.traverse((o) => { if (o.isMesh && o.castShadow) fixes.push(o); });      // leurs ombres sont déjà dans « ombres.webp »
  const premier = (o) => { let r = null; o.traverse((x) => { if (x.isMesh && !r) r = x; }); return r; };
  const redresser = (m) => { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); u.needsUpdate = true; };
  function habiller(nom, source, force) {      // image posée sur un panneau, sans déformation
    const m = premier(parNom[nom]), d = new T.Box3().setFromBufferAttribute(m.geometry.attributes.position).getSize(v1), r = Math.hypot(d.x, d.z) / d.y, i = source.image.width / source.image.height, t = source.clone();
    redresser(m); t.needsUpdate = true; t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    if (i > r) { t.repeat.x = r / i; t.offset.x = (1 - t.repeat.x) / 2; } else { t.repeat.y = i / r; t.offset.y = 1 - t.repeat.y; }
    m.material = new T.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: force, roughness: 0.35 }); m.castShadow = false;
    return t;
  }
  const enseigne = (() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 185; const g = c.getContext("2d");
    g.fillStyle = "#17181b"; g.fillRect(0, 0, 1024, 185); g.drawImage(tex.logo.image, 60, 11, 904, 163);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  habiller("LogoFacade", enseigne, 1.6); habiller("LogoMur", enseigne, 1.2); for (const n of ["LogoSalon", "LogoPodium", "LogoDepart", "LogoArrivee"]) habiller(n, enseigne, 1.5); habiller("Affiche1", tex.voiture, 0.9); habiller("Affiche2", tex.rue, 0.9);
  const pages = [["PageA", "vc", 0], ["PageB", "vc-produit", 2], ["PageC", "vc-demarche", 4], ["Demarche", "vc-demarche", 1]].map(([n, t, d]) => ({ t: habiller(n, tex[t], 0.85), d }));
  const roue = parNom.RoueGeante;

  /* grand écran */
  const film = document.createElement("video");
  Object.assign(film, { muted: true, loop: true, playsInline: true, preload: "none", src: new URL("../video/vitacorsa.mp4", import.meta.url).href });
  const ecran = premier(parNom.Ecran); ecran.material = new T.MeshBasicMaterial({ color: 0x0a0a0c }); ecran.castShadow = false; redresser(ecran);
  film.addEventListener("playing", () => {
    const t = new T.VideoTexture(film); t.colorSpace = T.SRGBColorSpace;
    ecran.material = new T.MeshBasicMaterial({ map: t, color: new T.Color(1.25, 1.25, 1.25) });
  }, { once: true });

  /* arbres */
  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), HAUT = new T.Vector3(0, 1, 0), troncs = new Map();
  const planter = (x, y, r) => { const k = Math.floor(x / 8) + "," + Math.floor(y / 8); if (!troncs.has(k)) troncs.set(k, []); troncs.get(k).push([x, y, r]); };
  const pins = M.arbres.length / 5;
  for (let i = 0; i < pins; i++) planter(M.arbres[i * 5], M.arbres[i * 5 + 1], 0.32 * M.arbres[i * 5 + 3]);
  modeles.pin.scene.traverse((o) => {
    if (!o.isMesh) return;
    const branche = o.material.name === "PinBranche";
    const mat = cuire(new T.MeshStandardMaterial(branche ? { map: tex.branche, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.95, color: 0xd8dcc8 } : { color: 0x4a3526, roughness: 1 }), {
      cle: branche ? "branche" : "tronc", deuxFaces: branche, libre: true, appui: true,
      sommet: "{ float a = temps * 1.3 + instanceMatrix[3].x * .3 + position.y * .4, f = position.y * position.y * .0009; transformed.x += sin(a) * f; transformed.z += cos(a * .8) * f; }",
    });
    const I = new T.InstancedMesh(o.geometry, mat, pins);
    for (let i = 0; i < pins; i++) { const a = M.arbres.slice(i * 5, i * 5 + 5); I.setMatrixAt(i, m4.compose(v1.set(a[0], a[2] - 0.1, -a[1]), q4.setFromAxisAngle(HAUT, a[4]), v2.setScalar(a[3]))); }
    I.castShadow = I.receiveShadow = !petit; I.computeBoundingSphere(); scene.add(I); fixes.push(I);
  });
  {      // pins lointains : deux images croisées
    const P = [], R = [], U = [], I = []; let k = 0;
    for (const a of [0, Math.PI / 2]) {
      const c = Math.cos(a), s = Math.sin(a);
      for (const [x, y] of [[-2.4, -0.3], [2.4, -0.3], [2.4, 9.3], [-2.4, 9.3]]) { P.push(x * c, y, x * s); v1.set(x * c * 0.35, 0.75, x * s * 0.35).normalize(); R.push(v1.x, v1.y, v1.z); U.push((x + 2.4) / 4.8, (y + 0.3) / 9.6); }
      I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4;
    }
    const mat = cuire(new T.MeshStandardMaterial({ map: tex.vignette, alphaTest: 0.4, side: T.DoubleSide, roughness: 1 }), { cle: "loin", deuxFaces: true, libre: true, appui: true }), n = M.loin.length / 4, F = new T.InstancedMesh(geometrie(P, R, U, I), mat, n);
    for (let i = 0; i < n; i++) { const a = M.loin.slice(i * 4, i * 4 + 4); F.setMatrixAt(i, m4.compose(v1.set(a[0], a[2], -a[1]), q4.setFromAxisAngle(HAUT, i * 2.4), v2.setScalar(a[3] * 1.08))); planter(a[0], a[1], 0.32 * a[3]); }
    F.computeBoundingSphere(); scene.add(F);
  }

  /* herbes et blés, replantés en continu autour de la caméra */
  const uOeil = { value: new T.Vector2() }, CARRE = petit ? 46 : 84, TOUFFES = petit ? 4200 : 24000; let herbes = null;
  {
    const tH = new T.DataTexture(sous, N, N, T.RedFormat, T.FloatType); tH.needsUpdate = true;
    const tB = new T.DataTexture(bord, N, N, T.RedFormat, T.UnsignedByteType); tB.unpackAlignment = 1; tB.minFilter = tB.magFilter = T.LinearFilter; tB.needsUpdate = true;
    const g = new T.InstancedBufferGeometry(), P = [], R = [], I = []; let graine = 7; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    for (let b = 0; b < 7; b++) {
      const a = alea() * 6.28, x = (alea() - 0.5) * 0.55, z = (alea() - 0.5) * 0.55, l = 0.011 + alea() * 0.012, t = 0.6 + alea() * 0.5, p = (alea() - 0.5) * 0.35, cx = Math.cos(a) * l, cz = Math.sin(a) * l, ix = -Math.sin(a) * p, iz = Math.cos(a) * p, k = P.length / 3;
      P.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x - cx * 0.8 + ix * 0.4, t * 0.6, z - cz * 0.8 + iz * 0.4, x + cx * 0.8 + ix * 0.4, t * 0.6, z + cz * 0.8 + iz * 0.4, x + ix, t, z + iz);
      for (let i = 0; i < 5; i++) R.push(0, 1, 0);
      I.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 4);
    }
    const A = new Float32Array(TOUFFES * 3); for (let i = 0; i < TOUFFES; i++) { A[i * 3] = alea() * CARRE; A[i * 3 + 1] = alea() * CARRE; A[i * 3 + 2] = alea(); }
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(R, 3)); g.setIndex(I); g.setAttribute("place", new T.InstancedBufferAttribute(A, 3)); g.instanceCount = TOUFFES;
    const mat = cuire(new T.MeshStandardMaterial({ roughness: 1, side: T.DoubleSide, envMapIntensity: 0.9 }), {
      cle: "herbe", deuxFaces: true, uniformes: { tH: { value: tH }, tB: { value: tB }, tSol: { value: tex.sol }, oeil: uOeil },
      tete: `attribute vec3 place; uniform sampler2D tH, tB, tSol; uniform vec2 oeil; varying vec3 vTeinte; varying float vH;
        float haut(vec2 p){ vec2 u = (p / ${L.toFixed(1)} + .5) * ${(N - 1).toFixed(1)}; ivec2 i = ivec2(floor(u)); vec2 f = u - vec2(i);
          return mix(mix(texelFetch(tH, i, 0).r, texelFetch(tH, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(tH, i + ivec2(0, 1), 0).r, texelFetch(tH, i + ivec2(1, 1), 0).r, f.x), f.y); }`,
      sommet: `{ float C = ${CARRE.toFixed(1)}; vec2 p = place.xy + C * floor((oeil - place.xy) / C + .5), uv = p / ${L.toFixed(1)} + .5;
        float b = texture2D(tB, uv).r * 42.5; vec3 t = texture2D(tSol, uv).rgb;
        float ble = smoothstep(1.25, 1.75, t.r / max(t.g, .01)) * smoothstep(.2, .34, t.r), r = length(p - oeil) / (C * .5);
        float s = smoothstep(7.2, 10.5, b) * (1. - smoothstep(.72, 1., r)) * mix(.42, .92, ble) * (.65 + .6 * place.z) * step(abs(p.x), 316.) * step(abs(p.y), 316.);
        float c = cos(place.z * 40.), d = sin(place.z * 40.); vec3 q = vec3(c * position.x - d * position.z, position.y, d * position.x + c * position.z);
        float v = sin(temps * 1.7 + p.x * .22 + p.y * .13) + .5 * sin(temps * 3.1 + p.x * .9); q.x += v * .07 * position.y * position.y; q.z += v * .04 * position.y * position.y;
        transformed = vec3(p.x, haut(p) - .03, -p.y) + q * s * vec3(1.25, 1., 1.25); vTeinte = t; vH = position.y; }`,
      teteF: "varying vec3 vTeinte; varying float vH;",
      couleur: "diffuseColor.rgb = vTeinte * mix(vec3(.62, .62, .55), vec3(1.55, 1.42, 1.15), clamp(vH, 0., 1.));",
    });
    herbes = g; const H = new T.Mesh(g, mat); H.frustumCulled = false; H.receiveShadow = !petit; scene.add(H);
  }

  /* ombre douce au contact du sol */
  const flou = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), d = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    d.addColorStop(0, "rgba(0,0,0,.8)"); d.addColorStop(0.55, "rgba(0,0,0,.5)"); d.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = d; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  })();
  const tache = (w, l, o) => { const m = new T.Mesh(new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: flou, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.y = 0.035; return m; };

  /* ---------- Voiture ---------- */
  let actif = false, auVolant = false;
  const partie = lirePartie(), fabrique = creerFabrique({ lecteur, dossier: DOSSIER, infos, cuire, taches: tache }), effets = creerEffets(scene, infos, uAmbiance), son = creerSon(), traces = creerTraces(scene, sol), meteo = creerCiel({ scene, rendu, soleil, ciel, refleter, uMouille, uAmbiance, petit, CALME, partie, sonner: (n, f) => { if (actif) son.effet(n, f); }, prevenir: (n) => annoncer(n) });
  let auto = null, P = null, I = null, boite = 1;      // voiture du joueur, ce qu'elle sait faire, ses mesures
  async function prendre(id, reglage) {
    const neuve = await fabrique.monter(id, reglage); await fabrique.habitacle(neuve); effets.equiper(neuve); if (auto) auto.liberer();
    auto = neuve; son.voiture(id); I = auto.infos; scene.add(auto.g); regler(); V.jus = P.nitro; montrerCabine();
  }
  function regler(r) { if (r) auto.regler(r); P = perf(auto.id, auto.reglage); boite = pointe(P) / 46; }
  const V = { x: 0, y: 0, a: 0, vx: 0, vy: 0, v: 0, volant: 0, h: 0, tangage: 0, roulis: 0, rx: 0, rz: 0, tour: 0, rapport: 1, glisse: 0, jus: 100, vide: false, pousse: false, derive: 0, vz: 0, hs: 0, air: 0, genre: "route", boue: 0 };
  await prendre(partie.auto, partie.autos[partie.auto]);

  /* ---------- Personnages ---------- */
  function perso(g) {
    const mix = new T.AnimationMixer(g.scene), actes = {}; g.animations.forEach((c) => { actes[c.name] = mix.clipAction(c); });
    g.scene.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const t = m.material; t.envMapIntensity = 0.9;
      if (/Cheveux|Cil|Sourcil/.test(t.name)) { t.alphaTest = 0.4; t.transparent = false; t.side = T.DoubleSide; }
      cuire(t, { cle: "appui", appui: true });
    });
    const o = new T.Group(); o.add(g.scene, tache(0.9, 0.9, 0.65)); scene.add(o); return { o, mix, actes, acte: null };
  }
  function animer(p, nom, vitesse = 1) {
    const a = p.actes[nom]; a.timeScale = vitesse; if (p.acte === nom) return;
    a.reset().setEffectiveWeight(1).play(); if (p.acte) a.crossFadeFrom(p.actes[p.acte], 0.22, false); p.acte = nom;
  }
  const pilote = perso(modeles.pilote), mecano = perso(modeles.mecano), J = { x: 0, y: 0, a: 0, v: 0 };
  animer(pilote, "repos");

  /* ---------- Route et lieux ---------- */
  const R = [], nr = M.route.length / 3; for (let i = 0; i < nr; i++) R.push(M.route.slice(i * 3, i * 3 + 3));
  const tour = (i) => ((i % nr) + nr) % nr, pasRoute = R.reduce((s, p, i) => s + Math.hypot(R[tour(i + 1)][0] - p[0], R[tour(i + 1)][1] - p[1]), 0) / nr;
  TOUS.forEach((l, i) => { l.m = M.lieux[i]; l.vu = partie.vus.includes(l.id); });
  let iRoute = 0;
  /* spéciale de rallye : points tous les deux mètres, rangés par cases de 8 m */
  const SP = [], cases = new Map(); for (let i = 0; i < M.speciale.length / 4; i++) { const p = M.speciale.slice(i * 4, i * 4 + 4), k = Math.floor(p[0] / 8) + "," + Math.floor(p[1] / 8); SP.push(p); if (!cases.has(k)) cases.set(k, []); cases.get(k).push(i); }
  function surSpeciale(x, y) { const ci = Math.floor(x / 8), cj = Math.floor(y / 8); let b = -1, d = 64; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const k of cases.get(ci + i + "," + (cj + j)) || []) { const e = (SP[k][0] - x) ** 2 + (SP[k][1] - y) ** 2; if (e < d) { d = e; b = k; } } return d < 4.7 * 4.7 ? b : -1; }
  function plusPres(x, y, tout) {
    let b = iRoute, d = 1e9; const n = tout ? nr / 2 : 24;
    for (let k = -n; k <= n; k++) { const i = tour(iRoute + k), c = (R[i][0] - x) ** 2 + (R[i][1] - y) ** 2; if (c < d) { d = c; b = i; } }
    if (!tout && d > 400) return plusPres(x, y, true);
    return (iRoute = b);
  }
  const cap = (i) => Math.atan2(-(R[tour(i + 1)][0] - R[i][0]), R[tour(i + 1)][1] - R[i][1]);
  function poserSur(i, sens = 0) { const a = cap(i) + sens; V.a = a; V.x = R[i][0] + Math.cos(a) * 2; V.y = R[i][1] + Math.sin(a) * 2; V.vx = V.vy = V.v = V.volant = V.derive = V.vz = V.air = 0; V.h = V.hs = sol(V.x, V.y); iRoute = i; }
  const garer = (l, recul = 14) => poserSur(tour(l.m.i - Math.round(recul / pasRoute)));
  {
    const m = LIEUX[0].m, u = 4.0, w = 3.4; Object.assign(mecano, { x: m.x + m.ny * u + m.nx * w, y: m.y - m.nx * u + m.ny * w });
    mecano.o.position.set(mecano.x, sol(mecano.x, mecano.y) + 0.05, -mecano.y); mecano.o.rotation.y = Math.atan2(-m.ny, m.nx * -1) ; animer(mecano, "repare");
  }
  const neon = new T.PointLight(0xfff1dc, 120, 26, 1.7); scene.add(neon);      // éclaire l'atelier, ou la baie du garage
  function neonAtelier() { const m = LIEUX[0].m; neon.position.set(m.x + m.nx * 5.5, m.z + 4.6, -(m.y + m.ny * 5.5)); }
  neonAtelier();
  function neonProche() {      // la nuit, la lampe éclaire le lieu le plus proche
    if (meteo.etat.nuit < 0.3) return neonAtelier(); const p = auVolant ? V : J; let m = null, d = 1e9; for (const l of TOUS) { const e = (l.m.x - p.x) ** 2 + (l.m.y - p.y) ** 2; if (e < d) { d = e; m = l.m; } } neon.position.set(m.x + m.nx * -3, m.z + 6.5, -(m.y + m.ny * -3));
  }

  /* ---------- Chocs ---------- */
  const cubes = solides.map(([x, y, hx, hy, a, t]) => ({ x, y, hx, hy, c: Math.cos(a), s: Math.sin(a), h: t, r: Math.hypot(hx, hy) }));
  const choc = { x: 0, y: 0, nx: 0, ny: 0 };
  function pousser(x, y, r, autre) {
    let oui = false; choc.x = x; choc.y = y;
    for (const b of autre ? [...cubes, autre] : cubes) {
      const dx = choc.x - b.x, dy = choc.y - b.y; if (dx * dx + dy * dy > (b.r + r) ** 2) continue;
      const u = dx * b.c + dy * b.s, v = -dx * b.s + dy * b.c; let nu = u - borne(u, -b.hx, b.hx), nv = v - borne(v, -b.hy, b.hy), p; const d = Math.hypot(nu, nv);
      if (d > r) continue;
      if (d > 1e-4) { nu /= d; nv /= d; p = r - d; } else if (b.hx - Math.abs(u) < b.hy - Math.abs(v)) { nu = Math.sign(u) || 1; nv = 0; p = b.hx - Math.abs(u) + r; } else { nu = 0; nv = Math.sign(v) || 1; p = b.hy - Math.abs(v) + r; }
      choc.nx = nu * b.c - nv * b.s; choc.ny = nu * b.s + nv * b.c; choc.x += choc.nx * p; choc.y += choc.ny * p; oui = true;
    }
    const ci = Math.floor(choc.x / 8), cj = Math.floor(choc.y / 8);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const t of troncs.get(ci + i + "," + (cj + j)) || []) {
      const dx = choc.x - t[0], dy = choc.y - t[1], d = Math.hypot(dx, dy);
      if (d < r + t[2] && d > 1e-4) { choc.nx = dx / d; choc.ny = dy / d; choc.x = t[0] + choc.nx * (r + t[2]); choc.y = t[1] + choc.ny * (r + t[2]); oui = true; }
    }
    const loin = Math.hypot(choc.x, choc.y); if (loin > 292) { choc.nx = -choc.x / loin; choc.ny = -choc.y / loin; choc.x *= 292 / loin; choc.y *= 292 / loin; oui = true; }
    return oui;
  }
  const boiteAuto = () => ({ x: V.x, y: V.y, hx: I.large / 2, hy: I.long / 2, c: Math.cos(V.a), s: Math.sin(V.a), r: 3, h: 1.4 });

  /* ---------- Commandes ---------- */
  const touches = {}, C = { av: 0, dr: 0, frein: false, vite: false, nitro: false }, manche = { id: null, x: 0, y: 0, x0: 0, y0: 0 };
  const CODES = { KeyW: "haut", ArrowUp: "haut", KeyS: "bas", ArrowDown: "bas", KeyA: "gauche", ArrowLeft: "gauche", KeyD: "droite", ArrowRight: "droite", Space: "frein", ShiftLeft: "vite", ShiftRight: "vite" };
  addEventListener("keydown", (ev) => {
    if (!actif || $("panneau").open || jeu.occupe() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (jeu.touche(ev)) return;
    const surBouton = ev.target.closest && ev.target.closest("button, a");
    if (CODES[ev.code] && !(ev.code === "Space" && surBouton)) { touches[CODES[ev.code]] = true; ev.preventDefault(); }
    if (ev.repeat) return;
    if (ev.code === "KeyF") changer();
    else if (ev.code === "KeyE" && proche) { ev.preventDefault(); visiter(proche); }
    else if (ev.code === "KeyG" && proche === LIEUX[0] && jeu.mode() === "libre") jeu.entrerGarage();
    else if (ev.code === "KeyC" && auVolant) changerCamera();
    else if (ev.code === "KeyL" && auVolant) annoncer(meteo.forcerPhares() ? "Phares allumés" : "Phares éteints");
    else if (ev.code === "KeyH" && auVolant) son.klaxon(true);
    else if (ev.code === "KeyR" && auVolant) { const i = plusPres(V.x, V.y, true); poserSur(i, Math.cos(cap(i) - V.a) < 0 ? Math.PI : 0); }
  });
  addEventListener("keyup", (ev) => { if (ev.code === "KeyH") son.klaxon(false); if (CODES[ev.code]) touches[CODES[ev.code]] = false; });
  const zone = $("manche"), dessinerManche = () => { zone.style.setProperty("--dx", manche.x * 38 + "px"); zone.style.setProperty("--dy", manche.y * 38 + "px"); };
  function relacher() { for (const k in touches) touches[k] = false; manche.id = null; manche.x = manche.y = 0; dessinerManche(); }
  addEventListener("blur", relacher);
  zone.addEventListener("pointerdown", (ev) => {
    if (manche.id !== null) return;
    manche.id = ev.pointerId; zone.setPointerCapture(ev.pointerId); const b = zone.getBoundingClientRect(); manche.x0 = ev.clientX; manche.y0 = ev.clientY;
    zone.style.setProperty("--x", ev.clientX - b.left + "px"); zone.style.setProperty("--y", ev.clientY - b.top + "px");
  });
  zone.addEventListener("pointermove", (ev) => {
    if (ev.pointerId !== manche.id) return;
    const x = (ev.clientX - manche.x0) / 46, y = (ev.clientY - manche.y0) / 46, l = Math.max(1, Math.hypot(x, y)); manche.x = x / l; manche.y = y / l; dessinerManche();
  });
  for (const n of ["pointerup", "pointercancel"]) zone.addEventListener(n, (ev) => {
    if (ev.pointerId !== manche.id) return;
    manche.id = null; manche.x = manche.y = 0; zone.style.removeProperty("--x"); zone.style.removeProperty("--y"); dessinerManche();
  });
  const vue = { a: 0, b: 0.16, libre: 0, d: 1, id: null, x: 0, y: 0 };
  toile.addEventListener("pointerdown", (ev) => { vue.id = ev.pointerId; vue.x = ev.clientX; vue.y = ev.clientY; toile.setPointerCapture(ev.pointerId); });
  toile.addEventListener("pointermove", (ev) => {
    if (ev.pointerId !== vue.id) return;
    const k = TOUCHE ? 0.007 : 0.0045; vue.a -= (ev.clientX - vue.x) * k; vue.b = borne(vue.b + (ev.clientY - vue.y) * k * 0.7, -0.12, 0.9); vue.x = ev.clientX; vue.y = ev.clientY; vue.libre = 2.2;
  });
  for (const n of ["pointerup", "pointercancel"]) toile.addEventListener(n, (ev) => { if (ev.pointerId === vue.id) vue.id = null; });
  toile.addEventListener("wheel", (ev) => { ev.preventDefault(); vue.d = borne(vue.d * (1 + ev.deltaY * 0.0008), 0.65, 1.9); }, { passive: false });
  let pouce = false, poigne = false;      // nitro et frein à main au doigt
  function commander() {
    C.av = (touches.haut ? 1 : 0) - (touches.bas ? 1 : 0); C.dr = (touches.droite ? 1 : 0) - (touches.gauche ? 1 : 0); C.frein = !!touches.frein || poigne; C.vite = !!touches.vite; C.nitro = C.vite || pouce;
    if (manche.id === null) return;
    if (auVolant) { C.av = Math.abs(manche.y) < 0.18 ? 0 : -manche.y; C.dr = Math.sign(manche.x) * manche.x ** 2; } else { C.av = -manche.y; C.dr = manche.x; }
  }

  /* ---------- Conduite ---------- */
  const VITESSES = [0, 9, 17, 25, 33, 41, 99];
  function conduire(dt) {
    const fx = -Math.sin(V.a), fy = Math.cos(V.a), rx = fy, ry = -fx; let av = V.vx * fx + V.vy * fy, lat = V.vx * rx + V.vy * ry, acc = 0;
    const route = ecart(V.x, V.y) < 6.4, is = route ? -1 : surSpeciale(V.x, V.y), genre = route ? "route" : is >= 0 ? "spec" : "herbe", eau = meteo.etat.mouille, S = surSol(P, genre, eau, is >= 0 ? SP[is][3] : 0), vole = V.air > 0.06, fige = jeu.fige(), max = S.max, g = vole ? 0 : auVolant && !fige ? C.av : 0, d = auVolant && !fige ? C.dr : 0, main = auVolant ? C.frein || fige : true, glisse = main && auVolant && !fige && Math.abs(av) > 6;
    V.genre = genre; V.boue = S.boue; V.place = is;
    if (!C.nitro) V.vide = false; V.pousse = auVolant && !fige && C.nitro && !V.vide && V.jus > 0 && g >= 0 && av > 2;
    if (V.pousse) { V.jus = Math.max(0, V.jus - 28 * dt); if (!V.jus) V.vide = true; acc = (P.acc * S.acc * g + 4 + 5 * S.acc) * Math.max(0, 1 - (av / (max * 1.22)) ** 2); }
    else {
      V.jus = Math.min(P.nitro, V.jus + (Math.abs(av) < 3 ? 0 : glisse || V.glisse > 2.6 ? 14 : av > P.max * 0.7 ? 4 : 1.5) * P.recharge * dt);
      if (g > 0) acc = av < -0.5 ? 14 * g : P.acc * S.acc * g * Math.max(0, 1 - (av / max) ** 2);
      else if (g < 0) acc = av > 0.6 ? S.frein * g : av > -9 ? 6 * g : 0;
    }
    acc *= 1 - 0.5 * V.derive * (acc > 0 ? 1 : 0); if (vole) acc = 0; else acc -= av * (route ? 0.06 : genre === "spec" ? 0.09 + 0.1 * S.boue : 0.35) + (g ? 0 : Math.sign(av) * Math.min(Math.abs(av) / dt, 1.1));
    if (main && !vole) acc -= Math.sign(av) * Math.min(Math.abs(av) / dt, auVolant && !fige ? 6.5 : 12);
    if (!vole) acc -= ((lire(surface, V.x + fx * 1.5, V.y + fy * 1.5) - lire(surface, V.x - fx * 1.5, V.y - fy * 1.5)) / 3) * 4;
    if (!g && Math.abs(av) < 0.4) acc = av = 0;
    av += acc * dt;
    V.volant += ((d * 0.56) / (1 + (Math.abs(av) / 15) ** 1.6) - V.volant) * doux(Math.abs(d) > 0.05 ? 5.5 : 8, dt);
    const tient = S.adh / Math.max(Math.abs(av), 1), envie = (av * Math.tan(V.volant)) / Math.min(I.av - I.ar, 3), va = Math.hypot(av, lat);
    /* glisse entretenue : lancée au frein à main, ou d'elle-même quand le sol accroche mal, tenue par les gaz et le volant */
    const lance = glisse && Math.abs(d) > 0.15, part = g > 0.3 && va > 9 && Math.abs(envie) > tient * (route ? 2.4 - eau * 0.9 : 1.25), tenue = g > 0.2 && va > 7 && Math.abs(lat) > 1.6;
    V.derive = lance ? Math.min(1, V.derive + 5 * dt) : part && !route ? Math.max(V.derive, Math.min(0.7, V.derive + 2 * dt)) : part && eau > 0.4 ? Math.max(V.derive, Math.min(0.6, V.derive + 1.5 * dt)) : Math.max(0, V.derive - (tenue ? (d * lat > 0.1 ? 0.9 : Math.abs(d) < 0.1 ? 0.3 : 0.06) : 2.6) * dt);
    const ferme = route ? 8 * (0.45 + 0.55 * (S.adh / P.adh)) : genre === "spec" ? 4.2 : 4.5, lache = 1.9 / P.glisse, tourne = Math.abs(lat) > 0.8 ? -Math.sign(lat) : Math.sign(d), pente = Math.atan2(Math.abs(lat), Math.max(Math.abs(av), 1)), dans = d * tourne, k = Math.min(1, V.derive * 1.25);
    /* en glisse, le volant choisit l'angle : plus on tourne dedans, plus la voiture se met de travers */
    const angleVoulu = (dans > 0.1 ? 0.34 + 0.34 * dans : dans < -0.1 ? 0.05 : 0.3) * (0.85 + 0.15 * P.glisse), part2 = tourne * (lache * Math.sin(pente) + borne((angleVoulu - pente) * 4.2, -2.2, 1.9));
    const lacet = (borne(envie, -tient, tient) * (glisse && !lance ? 1.3 : 1) * (1 - k) + part2 * k) * (vole ? 0.1 : 1);
    if (!vole) { const v0 = Math.hypot(av, lat); lat *= Math.exp(-(ferme + ((glisse ? 1.5 : lache) - ferme) * Math.max(V.derive, glisse ? 1 : 0)) * dt); const garde = 1 + 0.8 * k * (v0 / Math.max(Math.hypot(av, lat), 0.1) - 1); av *= garde; lat *= garde; }
    V.glisse = Math.abs(lat);
    V.vx = fx * av + rx * lat; V.vy = fy * av + ry * lat; V.a -= lacet * dt; V.x += V.vx * dt; V.y += V.vy * dt; V.v = av;
    const nx = -Math.sin(V.a), ny = Math.cos(V.a);      // trois cercles suffisent pour la carrosserie
    const bout = I.long / 2 - 0.8, demi = I.large / 2;
    for (const k of [bout, 0, -bout]) {
      const px = V.x + nx * k, py = V.y + ny * k; if (!pousser(px, py, demi)) continue;
      V.x += choc.x - px; V.y += choc.y - py; const vn = V.vx * choc.nx + V.vy * choc.ny; if (vn >= 0) continue; if (vn < -5) { jeu.choc(-vn); son.effet("choc", -vn / 14); secouer(Math.min(-vn * 0.014, 0.16)); }
      const t = Math.exp(-2.5 * dt); V.vx = (V.vx - choc.nx * vn * 1.25) * t; V.vy = (V.vy - choc.ny * vn * 1.25) * t; V.a -= k * (nx * choc.ny - ny * choc.nx) * vn * 0.012;
    }
    const s = auto.roues.map((r) => sol(V.x + ny * r.x + nx * r.y, V.y - nx * r.x + ny * r.y));      // hauteur sous chaque roue
    const hs = (s[0] + s[1] + s[2] + s[3]) / 4; V.vz -= 10.5 * dt; const saut = V.h + V.vz * dt;
    if ((V.air > 0 || genre === "spec") && saut > hs + 0.012 && Math.abs(av) > 9) { if (!V.air) V.vz *= 1.15; V.h = saut; V.air += dt; }      // les roues quittent le sol
    else { if (V.air > 0.16) { son.effet("atterrir", 0.35 + V.air * 0.7); secouer(Math.min(V.air * 0.12, 0.14)); jeu.saut(V.air); V.tangage = -0.05; } V.air = 0; V.h += (hs - V.h) * doux(22, dt); V.vz += (borne((hs - V.hs) / dt, -9, 9) - V.vz) * 0.35; } V.hs = hs;
    if (V.air > 0.06) { V.rx -= 0.16 * dt; } else V.rx += (Math.atan2((s[0] + s[1] - s[2] - s[3]) / 2, I.av - I.ar) - V.rx) * doux(14, dt); if (!V.air) V.rz += (Math.atan2((s[1] + s[3] - s[0] - s[2]) / 2, 1.65) - V.rz) * doux(14, dt);
    V.tangage += (borne(acc * 0.0042, -0.05, 0.04) - V.tangage) * doux(6, dt); V.roulis += (borne(-lacet * av * 0.0042, -0.055, 0.055) - V.roulis) * doux(6, dt);
    auto.g.position.set(V.x, V.h, -V.y); auto.g.rotation.set(V.rx, V.a, V.rz); const caisse = auto.caisse; caisse.rotation.set(V.tangage, 0, V.roulis);
    caisse.position.y = route ? 0 : Math.sin(uTemps.value * 23) * Math.min(Math.abs(av), 12) * 0.0011;
    V.tour += av * dt; for (const r of auto.roues) { r.axe.rotation.x = -V.tour / r.r; if (r.avant) r.pivot.rotation.y = -V.volant - borne(V.derive * lat * 0.05, -0.5, 0.5); }
    if (auto.volant) auto.volant.rotation.z = -V.volant * 4.5;
    if (auto.feux) auto.feux.emissiveIntensity = auVolant && ((g < 0 && av > 0.5) || main) ? 7 : 1.2 + (meteo.phares() ? 1.2 : 0);
    V.rapport = 1; while (V.rapport < 6 && Math.abs(av) > VITESSES[V.rapport] * boite) V.rapport++;
    effets.flammes(auto, V.pousse);
    const arriere = auto.roues.filter((r) => !r.avant).map((r) => [V.x + ny * r.x + nx * r.y, V.h + 0.1, -(V.y - nx * r.x + ny * r.y)]), vif = !V.air && Math.abs(av) > 5, fume = V.glisse > 2.6 && vif, terre = !route && vif, gerbe = eau > 0.4 && Math.abs(av) > 12 && !V.air;
    effets.souffler(dt, arriere, CALME ? 0 : terre ? (fume ? 34 : 20) : gerbe ? 26 : fume ? 34 : 0, gerbe && (route || S.boue > 0.6) ? 2 : terre ? 1 : 0);
    traces.marquer(arriere, V.air ? 0 : genre === "spec" ? 0.16 + Math.min(V.glisse * 0.05, 0.3) : route ? borne((V.glisse - 2.2) * 0.14, 0, 0.62) * (1 - eau * 0.8) : 0, I.lar * 0.9);
  }

  /* ---------- Marche ---------- */
  function marcher(dt) {
    const m = Math.min(1, Math.hypot(C.av, C.dr)); let cible = 0;
    if (m > 0.12) { J.a += angle(vue.a + Math.atan2(-C.dr, C.av) - J.a) * doux(11, dt); cible = C.vite ? 5.6 : m < 0.6 ? 1.5 : 3.4; }
    J.v += (cible - J.v) * doux(9, dt); J.x -= Math.sin(J.a) * J.v * dt; J.y += Math.cos(J.a) * J.v * dt;
    if (pousser(J.x, J.y, 0.36, boiteAuto())) { J.x = choc.x; J.y = choc.y; }
    if (J.v < 0.25) animer(pilote, "repos"); else if (J.v < 2.2) animer(pilote, "marche", J.v / 1.35); else if (J.v < 4.6) animer(pilote, "trot", J.v / 3.3); else animer(pilote, "course", J.v / 5.4);
    const p = pilote.o.position; p.set(J.x, p.y + (sol(J.x, J.y) - p.y) * doux(18, dt), -J.y); pilote.o.rotation.y = J.a + Math.PI;
  }
  const distAuto = () => Math.hypot(J.x - V.x, J.y - V.y);
  function changer() {
    if (jeu.mode() !== "libre") return;
    if (auVolant) {
      if (Math.abs(V.v) > 3) return annoncer("Ralentis pour descendre");
      auVolant = false; V.vx = V.vy = 0;
      for (const c of [-1.75, 1.75]) { J.x = V.x + Math.cos(V.a) * c; J.y = V.y + Math.sin(V.a) * c; if (!pousser(J.x, J.y, 0.36)) break; J.x = choc.x; J.y = choc.y; }
      J.a = V.a; J.v = 0; pilote.o.visible = true; pilote.o.position.set(J.x, sol(J.x, J.y), -J.y); vue.b = 0.16;
    } else { if (distAuto() > 4.2) return; auVolant = true; pilote.o.visible = false; vue.libre = 0; $("annonce").classList.remove("la"); }
    montrerCabine(); etat();
  }
  function conduireVers(l) { auVolant = true; pilote.o.visible = false; montrerCabine(); garer(l); conduire(0.016); vue.a = V.a; vue.libre = 0; filmer(0, true); etat(); }

  /* ---------- Caméra ---------- */
  const PRISES = ["Vue proche", "Vue large", "Vue capot", "Vue cockpit"], RECULS = [5.2, 8.4], T3 = new T.Vector3(), Q3 = new T.Quaternion(); let secousse = 0;
  const dedans = () => auVolant && partie.camera > 1 && actif && !jeu.foyer(), secouer = (f) => { if (!CALME) secousse = Math.max(secousse, f); };
  function montrerCabine() { const c = auVolant && actif && partie.camera === 3 && !jeu.foyer(); if (auto.parts.Cabine) auto.parts.Cabine.visible = !c; if (auto.habitacle) auto.habitacle.visible = c; if (auto.parts.Bandes) auto.parts.Bandes.visible = !c && auto.reglage.bandes; }
  function changerCamera() { partie.camera = (partie.camera + 1) % 4; jeu.garder(); vue.libre = 0; vue.b = 0.15; vue.d = 1; montrerCabine(); annoncer(PRISES[partie.camera]); filmer(0, true); }
  const oeil = new T.Vector3(), vise = new T.Vector3(), voulu = new T.Vector3(), but = new T.Vector3(); let recul = 6;
  function suivre(p, b, k, max) { p.lerp(b, k); const d = p.distanceTo(b); if (d > max) p.lerp(b, (d - max) / d); }
  function filmer(dt, direct) {
    const proche2 = dedans() ? 0.08 : 0.2; if (camera.near !== proche2) { camera.near = proche2; camera.updateProjectionMatrix(); }
    montrerCabine(); if (jeu.filmer(dt, direct)) return;
    const portrait = innerWidth < innerHeight, pied = !auVolant, px = pied ? J.x : V.x, py = pied ? J.y : V.y, ph = pied ? pilote.o.position.y : V.h;
    if (vue.id === null) vue.libre -= dt;
    if (vue.libre <= 0) {
      if (pied) { if (J.v > 0.5 && C.av >= 0) vue.a += angle(J.a - vue.a) * doux(0.9, dt); } else {
        const dir = V.v < -1.5 ? V.a + Math.PI : V.v > 3 ? Math.atan2(-V.vx, V.vy) : V.a; vue.a += angle(dir - vue.a) * doux(3.2, dt); vue.b += (0.15 - vue.b) * doux(2, dt);
      }
    }
    secousse *= Math.exp(-6 * dt); const tremble = secousse + (V.pousse && !CALME ? 0.012 : 0);
    if (dedans()) {      // capot ou siège : la caméra est fixée à la voiture
      const [cx, cy, cz] = partie.camera === 2 ? I.capot : I.oeil; auto.g.updateMatrixWorld(); auto.caisse.localToWorld(T3.set(cx, cz + (partie.camera === 3 ? auto.leve : 0), -cy)); T3.y += (Math.random() - 0.5) * tremble; camera.position.copy(T3); auto.caisse.getWorldQuaternion(camera.quaternion);
      const regard = vue.libre > 0 ? angle(vue.a - V.a) : C.arriere ? Math.PI : 0; camera.quaternion.multiply(Q3.setFromEuler(new T.Euler(partie.camera === 3 ? -0.07 : -0.04, regard, 0, "YXZ"))); oeil.copy(T3); vise.set(V.x, V.h + 1, -V.y);
      const c = (portrait ? 78 : 62) + Math.min(Math.abs(V.v) * 0.22, 10) + (V.pousse ? 7 : 0); camera.fov += (c - camera.fov) * (direct ? 1 : doux(3, dt)); camera.updateProjectionMatrix(); return;
    }
    const dist = (pied ? 3.7 : RECULS[Math.min(partie.camera, 1)] + I.long * 0.25 + Math.abs(V.v) * 0.035) * vue.d * (portrait ? 1.35 : 1), cb = Math.cos(vue.b), dx = Math.sin(vue.a) * cb, dz = Math.cos(vue.a) * cb, dy = Math.sin(vue.b); let libre = dist;
    but.set(px, ph + (pied ? 1.45 : 1.05), -py);
    const obstacles = pied ? [...cubes, boiteAuto()] : cubes;
    for (let t = 0.8; t <= dist; t += 0.35) {      // rien entre la caméra et le joueur
      const x = but.x + dx * t, y = -(but.z + dz * t), z = but.y + dy * t - ph;
      if (obstacles.some((c) => { const ex = x - c.x, ey = y - c.y; return c.h > 1 && z < c.h + 0.1 && Math.abs(ex * c.c + ey * c.s) < c.hx + 0.25 && Math.abs(-ex * c.s + ey * c.c) < c.hy + 0.25; })) { libre = Math.max(0.9, t - 0.4); break; }
    }
    recul += (libre - recul) * (direct ? 1 : doux(libre < recul ? 18 : 3, dt));
    voulu.set(but.x + dx * recul, but.y + dy * recul, but.z + dz * recul); voulu.y = Math.max(voulu.y, lire(surface, voulu.x, -voulu.z) + 0.45);
    if (direct) { oeil.copy(voulu); vise.copy(but); } else { suivre(oeil, voulu, doux(15, dt), 1.6); suivre(vise, but, doux(22, dt), 1); }
    camera.position.copy(oeil); if (tremble > 0.002) camera.position.add(T3.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(tremble * 1.6)); camera.lookAt(vise);
    const champ = (portrait ? 66 : 52) + (pied ? 0 : Math.min(Math.abs(V.v) * 0.3, 14) + (V.pousse ? 9 : 0)); camera.fov += (champ - camera.fov) * (direct ? 1 : doux(3, dt)); camera.updateProjectionMatrix();
  }
  function survoler(t) {      // plan d'arrivée, autour de la voiture
    const portrait = innerWidth < innerHeight, a = V.a + 2.2 + Math.sin(t * 0.09) * 0.2, d = portrait ? 10.5 : 7.8, x = V.x - Math.sin(a) * d, y = V.y + Math.cos(a) * d;
    camera.position.set(x, Math.max(lire(surface, x, y) + 1.25, V.h + 1.15), -y); const g = portrait ? 0 : 1.5; camera.lookAt(V.x - Math.cos(a) * g, V.h + (portrait ? -0.6 : 0.5), -V.y + Math.sin(a) * g); camera.fov = portrait ? 62 : 46; camera.updateProjectionMatrix();
  }

  /* ---------- Interface ---------- */
  let proche = null, cible = LIEUX[1], zoom = 2, minuteur = 0, compte = 0, ouvert = null;
  const pt = (p) => p[0].toFixed(1) + " " + (-p[1]).toFixed(1), trace = "M" + R.map(pt).join("L") + "Z", etapes = document.querySelector(".etapes"), panneau = $("panneau");
  $("carte-route").setAttribute("d", trace); $("carte-route-bord").setAttribute("d", trace);
  function ligne(clic) { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.addEventListener("click", clic); li.append(b); $("etapes-liste").append(li); return b; }
  TOUS.forEach((l) => {
    l.rond = document.createElementNS("http://www.w3.org/2000/svg", "circle"); l.rond.setAttribute("cx", l.m.x); l.rond.setAttribute("cy", -l.m.y); $("carte-lieux").append(l.rond);
    l.bouton = ligne(() => { cible = l; etat(); toile.focus(); }); l.bouton.innerHTML = "<i></i><span></span><em></em>"; l.bouton.children[1].textContent = l.nom; l.texte = l.bouton.children[2];
  });
  const direct = ligne(() => { conduireVers(cible); etapes.classList.remove("ouvert"); $("etapes-ouvrir").setAttribute("aria-expanded", "false"); toile.focus(); }); direct.className = "aller"; direct.textContent = "Y aller directement";
  $("etapes-ouvrir").addEventListener("click", () => $("etapes-ouvrir").setAttribute("aria-expanded", etapes.classList.toggle("ouvert")));
  const zooms = document.querySelectorAll("[data-zoom]"); zooms.forEach((b) => b.addEventListener("click", () => { zoom = +b.dataset.zoom; zooms.forEach((x) => x.setAttribute("aria-pressed", x === b)); toile.focus(); }));
  const visiter = (l) => (l.id === "concession" ? jeu.entrerSalon() : l.id === "circuit" ? jeu.inscrire("course") : l.id === "rallye" ? jeu.inscrire("rallye") : ouvrir(l));
  function annoncer(t) { const a = $("annonce"); a.textContent = t; a.classList.add("la"); clearTimeout(minuteur); minuteur = setTimeout(() => a.classList.remove("la"), 3600); }
  function etat() {
    $("vus").textContent = LIEUX.filter((l) => l.vu).length; $("compteur").classList.toggle("off", !auVolant); $("cible-nom").textContent = cible.nom; $("monter-texte").textContent = auVolant ? "Descendre" : "Monter en voiture";
    TOUS.forEach((l) => { l.bouton.setAttribute("aria-current", l === cible); l.bouton.classList.toggle("vu", l.vu); l.rond.setAttribute("class", (l.zone ? "zone " : "") + (l === cible ? "cible" : l.vu ? "vu" : "")); });
  }
  const ecartRoute = (i) => { const d = tour(i - iRoute); return d <= nr / 2 ? d : d - nr; };
  function dansLieu(l, x, y) { const dx = x - l.m.x, dy = y - l.m.y, w = dx * l.m.nx + dy * l.m.ny; return Math.abs(dx * l.m.ny - dy * l.m.nx) < l.m.larg / 2 + 7 && w > -l.m.prof / 2 - 11 && w < l.m.prof / 2 + 3; }
  function afficher() {
    const x = auVolant ? V.x : J.x, y = auVolant ? V.y : J.y, a = auVolant ? V.a : J.a, v = Math.abs(V.v) * KMH, deg = (-a * 180) / Math.PI; plusPres(x, y);
    if (auVolant) { $("vitesse").textContent = Math.round(v); $("arc").style.strokeDashoffset = 184.3 * (1 - borne(v / (pointe(P) * KMH * 1.22), 0, 1)); $("rapport").textContent = V.v < -0.5 ? "R" : v < 1 ? "N" : V.rapport; $("nitro").style.setProperty("--n", V.jus / P.nitro); $("nitro").classList.toggle("feu", V.pousse); $("bouton-nitro").disabled = V.jus < 2; }
    if (compte++ % 3) return;
    const k = zoom === 1 ? 0.43 : zoom === 2 ? 0.8 : 1.7, r = 3.1 / k;
    if (zoom === 1) { $("carte-monde").setAttribute("transform", `scale(${k}) translate(0 7)`); $("carte-moi").setAttribute("transform", `translate(${x * k} ${(7 - y) * k}) rotate(${deg}) scale(.8)`); }
    else { $("carte-monde").setAttribute("transform", `translate(0 18) rotate(${-deg}) scale(${k}) translate(${-x} ${y})`); $("carte-moi").setAttribute("transform", "translate(0 18)"); }
    const dir = ecartRoute(cible.m.i), fil = [[x, y]]; for (let i = 0; i <= Math.abs(dir); i += 2) fil.push(R[tour(iRoute + Math.sign(dir) * i)]); fil.push([cible.m.x, cible.m.y]);
    $("carte-trajet").setAttribute("d", "M" + fil.map(pt).join("L")); $("cible-dist").textContent = Math.round(Math.abs(dir) * pasRoute) + " m";
    jeu.afficher(r * 1.1); TOUS.forEach((l) => { l.rond.setAttribute("r", r * (l === cible ? 1.5 : 1.15)); l.texte.textContent = l.vu && !l.zone ? "vu" : Math.round((Math.abs(ecartRoute(l.m.i)) * pasRoute) / 10) * 10 + " m"; });
    const p = (jeu.mode() === "libre" && TOUS.find((l) => dansLieu(l, x, y))) || null;
    if (p !== proche) { proche = p; $("fiche").hidden = !p; if (p) { $("fiche-num").textContent = "0" + (p.n + 1); $("fiche-type").textContent = p.type; $("fiche-nom").textContent = p.nom; $("fiche-phrase").textContent = p.phrase; $("voir-texte").textContent = p.zone ? (p.id === "circuit" ? "Courir" : p.id === "rallye" ? "Prendre le départ" : "Entrer") : "Découvrir"; $("voir-garage").hidden = p !== LIEUX[0]; $("voir-drift").hidden = p.id !== "circuit"; } }
    $("invite").hidden = jeu.mode() !== "libre" || auVolant ? Math.abs(V.v) > 2.5 : distAuto() > 4.2;
  }
  const suite = (l) => { for (let k = 1; k < 6; k++) { const s = LIEUX[(l.n + k) % 6]; if (!s.vu) return s; } return null; };
  function ouvrir(l) {
    ouvert = l; relacher(); $("panneau-nom").textContent = "0" + (l.n + 1) + " " + l.nom;
    const corps = $("panneau-corps"), a = l.source.cloneNode(true); a.removeAttribute("id"); a.querySelectorAll("img").forEach((i) => { i.loading = "eager"; }); corps.replaceChildren(a);
    if (!panneau.open) panneau.showModal(); corps.scrollTop = 0; corps.focus(); film.pause();
    if (!l.vu) { l.vu = true; partie.vus.push(l.id); jeu.crediter(500, "Lieu découvert"); jeu.noter("lieux", partie.vus.filter((x) => LIEUX.some((y) => y.id === x)).length, true); } const s = suite(l); if (cible.vu && s) cible = s; $("suivant").hidden = !s; etat();
  }
  panneau.addEventListener("close", () => { $("panneau-corps").replaceChildren(); toile.focus(); if (LIEUX.every((l) => l.vu)) annoncer("Tu as vu les six lieux. La route reste à toi."); });
  panneau.addEventListener("click", (ev) => { if (ev.target === panneau) panneau.close(); });
  for (const id of ["fermer", "reprendre"]) $(id).addEventListener("click", () => panneau.close());
  $("suivant").addEventListener("click", () => { const s = suite(ouvert); panneau.close(); if (s) { cible = s; conduireVers(s); } });
  $("voir").addEventListener("click", () => proche && visiter(proche));
  $("voir-garage").addEventListener("click", () => jeu.entrerGarage());
  $("voir-drift").addEventListener("click", () => jeu.inscrire("drift"));
  $("bouton-camera").addEventListener("click", () => { changerCamera(); toile.focus(); });
  for (const [n, v] of [["pointerdown", true], ["pointerup", false], ["pointercancel", false], ["pointerleave", false]]) { $("bouton-nitro").addEventListener(n, () => { pouce = v; }); $("bouton-frein").addEventListener(n, () => { poigne = v; }); }
  $("monter").addEventListener("click", () => { changer(); toile.focus(); });
  $("plein").addEventListener("click", () => { if (document.fullscreenElement) document.exitFullscreen(); else if (racine.requestFullscreen) racine.requestFullscreen().catch(() => {}); toile.focus(); });

  /* ---------- Sons ---------- */
  function reglerSon(oui) { partie.son = oui; $("son").setAttribute("aria-pressed", oui); son.allumer(oui); if (jeu) jeu.garder(); }
  $("son").addEventListener("click", () => { reglerSon(!partie.son); toile.focus(); });
  document.addEventListener("visibilitychange", () => { if (actif && partie.son) son.allumer(!document.hidden); });
  addEventListener("click", (ev) => { if (actif && ev.target.closest && ev.target.closest("button")) son.effet("clic"); });
  function bruiter(dt) {
    if (!son.actif()) return;
    const v = Math.abs(V.v), n = V.rapport, bas = n === 1 ? 0 : VITESSES[n - 1] * boite * 0.52, haut = Math.min(VITESSES[n], 47) * boite, menu = panneau.open || jeu.menu();
    son.suivre({ v, glisse: V.glisse, rapport: n, r: (v - bas) / (haut - bas), gaz: C.av > 0 && !jeu.calme() ? 1 : 0, arret: v < 0.6, terre: V.genre === "route" ? 0 : 1, mouille: meteo.etat.mouille, nitro: V.pousse, air: V.air > 0.06, dedans: dedans(), joue: actif && auVolant && !menu, menu, pluie: meteo.etat.pluie, nuit: meteo.etat.nuit }, dt);
    if ((voisins = (voisins + 1) % 6) === 0) son.autour(menu ? [] : jeu.voisins());
  }

  /* ---------- Lien avec le jeu ---------- */
  let apied = false, voisins = 0; const poser = (x, y, a) => { V.x = x; V.y = y; V.a = a; V.vx = V.vy = V.v = V.volant = V.tangage = V.roulis = V.derive = V.vz = V.air = 0; V.h = V.hs = sol(x, y); conduire(0.016); vue.a = a; vue.libre = 0; };
  const jeu = creerJeu({
    scene, camera, M, V, J, SP, vue, sol, fabrique, infos, partie, petit, parNom, toile, TOUCHE, CALME, TOUS, LIEUX, annoncer, relacher, son, meteo, traces, secouer, prendre, poser, visiter, conduireVers,
    cibler: (l) => { cible = l; etat(); }, auVolant: () => auVolant, reglerSon, genre: () => V.genre,
    regler: (r) => regler(r), auto: () => auto, perf: () => P, route: () => ecart(V.x, V.y) < 6.4, bord: ecart, lieu: (id) => TOUS.find((l) => l.id === id),
    immobiliser() { V.vx = V.vy = V.v = 0; apied = !auVolant; pilote.o.visible = false; conduire(0.016); $("fiche").hidden = $("invite").hidden = true; proche = null; },
    reprendre() { pilote.o.visible = apied; auVolant = !apied; montrerCabine(); conduire(0.016); etat(); },
    partir(l) { neonAtelier(); conduireVers(l); }, pilote(v) { pilote.o.visible = v; auVolant = !v; montrerCabine(); etat(); }, poserCamera: () => filmer(0, true), neon: (x, h, y) => neon.position.set(x, h, -y),
    tenir(x, y, h, a) { J.x = x; J.y = y; J.a = a; J.v = 0; pilote.o.position.set(x, h, -y); pilote.o.rotation.y = a + Math.PI; pilote.o.visible = true; animer(pilote, "repos"); },
  });

  /* ---------- Image par image ---------- */
  const QMAX = Math.min(devicePixelRatio || 1, petit ? 1.5 : 2), QMIN = petit ? 0.8 : 0.75; let detail = 0, qualite = QMAX, charge = 0, mesures = 0, avant = 0;
  function alleger(n) { detail = n; for (const o of fixes) o.castShadow = n < 1 && !petit; herbes.instanceCount = Math.round(TOUFFES * [1, 0.7, 0.4][n]); }
  function cadrer() { effets.cadrer(innerHeight * qualite * 1.2); rendu.setPixelRatio(qualite); rendu.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  addEventListener("resize", cadrer);
  const grain = (2 * O) / soleil.shadow.mapSize.x, cote = new T.Vector3().crossVectors(HAUT, SOLEIL).normalize(), dessus = new T.Vector3().crossVectors(SOLEIL, cote);
  function eclairer() {      // la carte d'ombre suit le joueur, calée au pixel pour ne pas scintiller
    const f = jeu.foyer(), pied = actif && !auVolant, hh = f ? f.h : pied ? pilote.o.position.y : V.h; camera.getWorldDirection(v2); uSol.value = hh;
    v1.set((f || (pied ? J : V)).x + v2.x * O * 0.45, hh, -(f || (pied ? J : V)).y + v2.z * O * 0.45); const u = v1.dot(cote), w = v1.dot(dessus);
    v1.addScaledVector(cote, Math.round(u / grain) * grain - u).addScaledVector(dessus, Math.round(w / grain) * grain - w); soleil.target.position.copy(v1); soleil.position.copy(v1).addScaledVector(SOLEIL, 130);
  }
  function avancer(dt) {
    uTemps.value += dt; const t = uTemps.value, pause = panneau.open || jeu.menu();
    if (!pause) { if (actif) commander(); conduire(dt); if (actif && !auVolant) marcher(dt); } if (actif && !panneau.open) jeu.avancer(dt); meteo.avancer(dt, camera.position, actif ? jeu.mode() === "libre" && !pause : null); if (V.genre !== "spec" && !V.air) V.vz = 0;
    roue.rotateX(dt * 0.12); pages.forEach((p) => { p.t.offset.y = (1 - p.t.repeat.y) * (0.5 + 0.5 * Math.cos(t * 0.16 + p.d)); });
    const ici = auVolant ? V : J, d = Math.hypot(ici.x - LIEUX[2].m.x, ici.y - LIEUX[2].m.y); if (actif && !pause && jeu.mode() === "libre" && d < 110 && film.paused) film.play().catch(() => {}); else if (d > 130 && !film.paused) film.pause();
    if (pilote.o.visible) pilote.mix.update(dt); if (camera.position.distanceToSquared(mecano.o.position) < 6400) mecano.mix.update(dt);
  }
  let pasImage = 0.016;
  function dessiner() { eclairer(); meteo.eclairerRoute(auto, actif ? auVolant && !jeu.foyer() : true); meteo.montrer(!dedans() || !CALME); meteo.vent(V.vx, V.vy); if (actif && jeu.mode() === "libre" && compte % 40 === 0) neonProche(); uOeil.value.set(camera.position.x, -camera.position.z); ciel.position.copy(camera.position); rendu.render(scene, camera); if (actif && !jeu.foyer()) afficher(); bruiter(pasImage); }
  function image(t) {
    const brut = (t - avant) / 1000; avant = t; const dt = borne(brut, 0.001, 0.05); pasImage = dt; avancer(dt); if (actif) filmer(dt); else survoler(uTemps.value); dessiner();
    if (brut > 0.5) return;
    charge += brut; if (++mesures < 45) return;      // détail, puis finesse, réglés selon la machine
    const m = charge / 45; charge = mesures = 0; if (m > 0.0195 && detail < 2) return alleger(detail + 1);
    const q = m > 0.024 ? Math.max(QMIN, qualite * 0.86) : m < 0.0125 ? Math.min(QMAX, qualite * 1.08) : qualite; if (q !== qualite) { qualite = q; cadrer(); }
  }

  /* départ : le pilote est à côté de sa voiture, devant l'atelier */
  garer(LIEUX[0], 9); const ca = Math.cos(V.a), sa = Math.sin(V.a);
  J.x = V.x - 1.75 * ca - 0.6 * sa; J.y = V.y - 1.75 * sa + 0.6 * ca; J.a = V.a + 2.1; pilote.o.position.set(J.x, sol(J.x, J.y), -J.y); pilote.o.rotation.y = J.a + Math.PI; vue.a = V.a - 0.35; avant = performance.now();
  cadrer(); conduire(0.016); etat(); montrerCabine(); racine.classList.add("pret"); rendu.setAnimationLoop(image);
  $("entrer").disabled = false; $("entrer-texte").textContent = "Entrer dans le monde";
  $("entrer").addEventListener("click", () => {
    $("arrivee").classList.add("part"); racine.classList.add("joue"); $("jeu").hidden = false; actif = true; J.a = V.a - 0.4; filmer(0, true); toile.focus();
    reglerSon(partie.son); annoncer(TOUCHE ? "Touche « Monter en voiture » pour partir" : "Appuie sur F pour monter en voiture"); partie.camera > 1 && montrerCabine();
  });
  $("sans-jouer").addEventListener("click", () => { rendu.setAnimationLoop(null); racine.classList.remove("pret"); });
  $("jouer").addEventListener("click", () => { racine.classList.add("pret"); rendu.setAnimationLoop(image); });
  if (location.hostname === "localhost") window.MONDE = { jeu, partie, son, meteo, SP, surSpeciale, effets, changerCamera, alleger, auto: () => auto, perf: () => P, conduire, V, J, C, vue, LIEUX, touches, scene, camera, rendu, garer, conduireVers, changer, filmer, avancer, dessiner, ouvrir, etat: () => ({ auVolant, qualite, detail, proche: proche && proche.id, cible: cible.id, film: film.paused }) };
}
