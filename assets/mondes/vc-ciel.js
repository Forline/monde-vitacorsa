/* Météo et heure du monde VitaCorsa : jour, coucher de soleil, nuit, pluie, phares, traces de pneus. */
import * as T from "three";

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const MOMENTS = [["jour", "Jour"], ["couchant", "Coucher de soleil"], ["nuit", "Nuit"]].map(([id, nom]) => ({ id, nom })), CIELS = [["sec", "Sec"], ["pluie", "Pluie"]].map(([id, nom]) => ({ id, nom }));
export const nomMeteo = (m) => MOMENTS.find((x) => x.id === m.moment).nom + (m.ciel === "pluie" ? ", pluie" : "");

/* Réglages de chaque moment : soleil (couleur, force), reflets, brume (couleur, densité), exposition. */
const REGLAGES = {
  jour: { soleil: [1, 0.95, 0.86, 5], reflets: 0.95, brume: [0.6, 0.67, 0.76, 0.00105], expo: 0.94 },
  couchant: { soleil: [1, 0.74, 0.46, 5.1], reflets: 0.85, brume: [0.8, 0.5, 0.37, 0.00145], expo: 0.92 },
  nuit: { soleil: [0.42, 0.58, 1, 1.15], reflets: 2.3, brume: [0.018, 0.028, 0.055, 0.0021], expo: 1.12 },
};
const PLUIE = { jour: [0.36, 0.4, 0.45], couchant: [0.33, 0.3, 0.31], nuit: [0.014, 0.019, 0.03] };
const CYCLE = [["couchant", "sec"], ["nuit", "sec"], ["jour", "sec"], ["jour", "pluie"], ["couchant", "sec"], ["nuit", "pluie"], ["jour", "sec"]], DUREE = 170;

/* Morceau de ciel : ajouté au ciel calculé dans Blender. */
export const CIEL_GLSL = {
  uniformes: () => ({ uNuit: { value: 0 }, uJour: { value: 0 }, uPluie: { value: 0 }, uEclair: { value: 0 }, uTemps: { value: 0 } }),
  tete: `uniform float uNuit, uJour, uPluie, uEclair, uTemps;
    float hasard(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float nue(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = hasard(vec3(i, 1.)), b = hasard(vec3(i + vec2(1., 0.), 1.)), c = hasard(vec3(i + vec2(0., 1.), 1.)), d = hasard(vec3(i + 1., 1.)); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
    vec3 heure(vec3 c, vec3 n, vec3 lune){
      float l = dot(c, vec3(.2126, .7152, .0722)), haut = smoothstep(-.02, .12, n.y);
      vec3 jour = c * vec3(.74, 1.0, 1.42); c = mix(c, jour, uJour);
      vec3 nuit = l * vec3(.014, .022, .048) + vec3(.0025, .004, .010) * haut;
      vec3 g = floor(n * 190.); float e = hasard(g), k = step(.9972, e) * smoothstep(.10, .42, n.y); vec3 o = fract(n * 190.) - .5; nuit += k * smoothstep(.42, .0, length(o)) * vec3(.75, .85, 1.) * (.45 + .55 * sin(uTemps * 1.6 + e * 4000.)) * (1. - uPluie);
      float m = dot(n, lune); nuit += vec3(.8, .88, 1.) * (smoothstep(.99955, .99972, m) * 1.5 + .05 * pow(max(m, 0.), 300.) + .016 * pow(max(m, 0.), 24.)) * (1. - uPluie * .9);
      c = mix(c, nuit, uNuit);
      vec2 p = n.xz / (abs(n.y) + .16) * 1.15 + uTemps * .012; float v = nue(p) * .55 + nue(p * 2.3 + 7.) * .3 + nue(p * 5.1) * .15;
      vec3 gris = mix(mix(vec3(.40, .34, .33), vec3(.42, .47, .53), uJour), vec3(.013, .017, .027), uNuit) * (.62 + .62 * v) * (.75 + .45 * clamp(l, 0., 1.2));
      c = mix(c, gris, uPluie * (.80 + .16 * haut)); return c + uEclair * vec3(.5, .56, .72) * (.4 + v) * uPluie; }`,
};

export function creerCiel({ scene, rendu, soleil, ciel, refleter, uMouille, uAmbiance, petit, CALME, partie, dureeCycle = DUREE, sonner, prevenir }) {
  const U = ciel.material.uniforms, etat = { nuit: 0, jour: 0, pluie: 0, mouille: 0, eclair: 0 }, cible = { moment: partie.meteo.moment, ciel: partie.meteo.ciel }, cs = new T.Color(), cf = new T.Color(), tmp = new T.Color();
  let depuis = 0, rang = 0, abrite = 0, figee = false, dernier = null, refait = 0, orage = 14, phares = null, phareVoulu = null, allume = false;

  /* ---------- pluie : traits qui tombent autour de la caméra ---------- */
  const NG = petit ? 700 : 1700, P = new Float32Array(NG * 6), B = new Float32Array(NG * 2), BX = 30, BY = 16;
  for (let i = 0; i < NG; i++) { const x = Math.random() * BX, y = Math.random() * BY, z = Math.random() * BX; P.set([x, y, z, x, y, z], i * 6); B[i * 2] = 0; B[i * 2 + 1] = 1; }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("bout", new T.BufferAttribute(B, 1));
  const uGouttes = { temps: { value: 0 }, oeil: { value: new T.Vector3() }, chute: { value: new T.Vector3(1.2, -21, 0.6) }, force: { value: 0 }, teinte: { value: new T.Color(0.7, 0.76, 0.84) } };
  const gouttes = new T.LineSegments(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: uGouttes,
    vertexShader: `attribute float bout; uniform float temps; uniform vec3 oeil, chute; varying float a;
      void main(){ vec3 b = vec3(${BX.toFixed(1)}, ${BY.toFixed(1)}, ${BX.toFixed(1)}), v = chute * (.85 + .3 * fract(position.x * 7.3));
        vec3 q = position + vec3(v.x, v.y, v.z) * temps; q = mod(q - oeil + b * .5, b) - b * .5 + oeil; float d = length(q.xz - oeil.xz); q += v * bout * .026; a = (1. - bout * .75) * smoothstep(${(BX / 2).toFixed(1)}, 6., d) * smoothstep(.5, 1.6, d);
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragmentShader: "uniform float force; uniform vec3 teinte; varying float a; void main(){ gl_FragColor = vec4(teinte, a * force); }",
  })); gouttes.frustumCulled = false; gouttes.visible = false; gouttes.renderOrder = 5; scene.add(gouttes);

  /* ---------- phares de la voiture du joueur : une lumière toujours présente, éteinte le jour ---------- */
  const lampe = new T.SpotLight(0xfff0d8, 0, 110, 0.78, 0.95, 1.2), viseur = new T.Object3D(); lampe.target = viseur; scene.add(lampe, viseur);
  const cone = new T.Mesh(new T.ConeGeometry(3.4, 13, 24, 1, true).translate(0, -6.5, 0).rotateX(Math.PI / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { force: { value: 0 } },
    vertexShader: "varying float d; varying vec3 n, v; void main(){ d = -position.z / 13.; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform float force; varying float d; varying vec3 n, v; void main(){ float b = pow(abs(dot(normalize(n), normalize(v))), 1.6); gl_FragColor = vec4(vec3(1., .93, .8) * force * b * pow(1. - clamp(d, 0., 1.), 2.2) * smoothstep(0., .05, d), 1.); }",
  })); cone.visible = false; const faisceaux = [cone, cone.clone()]; faisceaux[1].material = cone.material; scene.add(...faisceaux);
  const v1 = new T.Vector3(), v2 = new T.Vector3();
  function eclairerRoute(auto, actif) {
    const veut = actif && (phareVoulu === null ? etat.nuit > 0.35 || etat.pluie > 0.5 : phareVoulu); if (veut !== allume) { allume = veut; if (sonner && actif) sonner("allume", 0.8); }
    const f = allume ? 0.1 + 0.9 * Math.max(etat.nuit, etat.pluie * 0.22) : 0; lampe.intensity += (f * 560 - lampe.intensity) * 0.25; if (lampe.intensity < 0.5) lampe.intensity = 0;
    const I = auto.infos, av = I.long / 2; auto.g.updateMatrixWorld(); lampe.position.copy(auto.caisse.localToWorld(v1.set(0, 0.95, -av - 0.25))); viseur.position.copy(auto.caisse.localToWorld(v2.set(0, -0.9, -av - 13))); viseur.updateMatrixWorld();
    const q = f * (0.05 + 0.10 * etat.pluie) * etat.nuit; cone.material.uniforms.force.value = q;
    faisceaux.forEach((c, k) => { c.visible = q > 0.004; if (!c.visible) return; c.position.copy(auto.caisse.localToWorld(v1.set((k ? 1 : -1) * I.large * 0.33, 0.66, -av + 0.12))); auto.caisse.getWorldQuaternion(c.quaternion); c.rotateX(-0.05); });
    if (auto.lampes) auto.lampes.emissiveIntensity = allume ? 11 : 2.2;
  }

  /* ---------- passage d'une heure à l'autre ---------- */
  const A = { soleil: new T.Vector4(), brume: new T.Vector4(), reflets: 0, expo: 0 };
  function lire(m, pl) {
    const r = REGLAGES[m], p = PLUIE[m], w = pl ? 1 : 0, s = r.soleil;
    return { soleil: [s[0] + (0.8 - s[0]) * w * 0.7, s[1] + (0.86 - s[1]) * w * 0.7, s[2] + (0.95 - s[2]) * w * 0.7, s[3] * (1 - 0.8 * w)], reflets: r.reflets * (1 - 0.12 * w), brume: [0, 1, 2].map((i) => r.brume[i] + (p[i] - r.brume[i]) * w).concat(r.brume[3] * (1 + 1.6 * w)), expo: r.expo * (1 + 0.06 * w) };
  }
  function approcher(k) {
    const c = lire(cible.moment, cible.ciel === "pluie"); for (const n of ["soleil", "brume"]) { const a = A[n], b = c[n]; a.x += (b[0] - a.x) * k; a.y += (b[1] - a.y) * k; a.z += (b[2] - a.z) * k; a.w += (b[3] - a.w) * k; } A.reflets += (c.reflets - A.reflets) * k; A.expo += (c.expo - A.expo) * k;
    const vise = { nuit: cible.moment === "nuit" ? 1 : 0, jour: cible.moment === "jour" ? 1 : 0, pluie: cible.ciel === "pluie" ? 1 : 0 }; for (const n in vise) { etat[n] += (vise[n] - etat[n]) * k; if (Math.abs(vise[n] - etat[n]) < 0.003) etat[n] = vise[n]; }
    return Math.abs(vise.nuit - etat.nuit) + Math.abs(vise.jour - etat.jour) + Math.abs(vise.pluie - etat.pluie);
  }
  const plafonnier = new T.HemisphereLight(0xfff6ea, 0xb8b4b0, 0); scene.add(plafonnier);
  function poser() {
    soleil.color.setRGB(A.soleil.x, A.soleil.y, A.soleil.z); soleil.intensity = A.soleil.w; const abri = abrite * etat.nuit; if (abri) { soleil.color.setRGB(1, 0.97, 0.92); soleil.intensity = 3 * abri; } plafonnier.intensity = abri * 2.4;   // au garage et au salon, la nuit, les lampes éclairent la voiture
    scene.fog.color.setRGB(A.brume.x, A.brume.y, A.brume.z); scene.fog.density = A.brume.w; scene.environmentIntensity = A.reflets * (1 - 0.4 * abri); rendu.toneMappingExposure = A.expo;
    U.uNuit.value = etat.nuit; U.uJour.value = etat.jour; U.uPluie.value = etat.pluie; U.uEclair.value = etat.eclair; uMouille.value = etat.mouille; uAmbiance.value = 1 - 0.9 * etat.nuit;
    uGouttes.force.value = etat.pluie * (0.42 - 0.2 * etat.nuit); uGouttes.teinte.value.setRGB(0.72 - 0.3 * etat.nuit, 0.78 - 0.3 * etat.nuit, 0.86 - 0.26 * etat.nuit);
  }
  function changer(moment, temps, net) {
    cible.moment = moment; cible.ciel = temps; depuis = 0; const cle = moment + temps; if (cle === dernier && (!net || !refait)) return; dernier = cle;
    if (net) { approcher(1); etat.mouille = temps === "pluie" ? 1 : 0; poser(); refleter(); refait = 0; } else refait = 1;
  }
  changer(cible.moment, cible.ciel, true);

  return {
    etat, cible, phares: () => allume, forcerPhares() { phareVoulu = !allume; return phareVoulu; },
    changer, nom: () => nomMeteo(cible),
    abriter(force) { abrite = force; },      // 1 au garage et au salon, moins sur le podium
    figer(oui) { figee = oui; },      // pendant une épreuve, la météo choisie ne change pas
    avancer(dt, oeil, libre) {
      depuis += dt; if (partie.meteo.vivante && libre && !figee && depuis > dureeCycle) { rang = CYCLE.findIndex(([m, c]) => m === cible.moment && c === cible.ciel); rang = (rang + 1) % CYCLE.length; if (CYCLE[rang][0] === cible.moment && CYCLE[rang][1] === cible.ciel) rang = (rang + 1) % CYCLE.length; changer(...CYCLE[rang]); partie.meteo.moment = cible.moment; partie.meteo.ciel = cible.ciel; if (prevenir) prevenir(nomMeteo(cible)); }
      const reste = approcher(1 - Math.exp(-dt * 0.55)); etat.mouille += ((cible.ciel === "pluie" ? 1 : 0) - etat.mouille) * (1 - Math.exp(-dt * (cible.ciel === "pluie" ? 0.35 : 0.06)));
      if (refait === 1 && reste < 0.7) { refait = 2; refleter(); } else if (refait === 2 && reste < 0.2) { refait = 3; refleter(); } else if (refait === 3 && reste < 0.02) { refait = 0; refleter(); }
      if (etat.pluie > 0.8 && !CALME && libre !== null) { orage -= dt; if (orage < 0) { orage = 16 + Math.random() * 26; etat.eclair = 0.55; if (sonner) setTimeout(() => sonner("tonnerre", 0.5 + Math.random() * 0.5), 500 + Math.random() * 1600); } } etat.eclair *= Math.exp(-dt * 5);
      U.uTemps.value += dt; uGouttes.temps.value = (uGouttes.temps.value + dt) % 600; uGouttes.oeil.value.copy(oeil); poser();
    },
    montrer(dehors) { gouttes.visible = dehors && etat.pluie > 0.02; },
    vent(vx, vy) { uGouttes.chute.value.set(1.2 - vx * 0.25, -21, 0.6 + vy * 0.25); },
    eclairerRoute,
  };
}

/* ---------- traces de gomme et ornières : un ruban par roue arrière, réutilisé en boucle ---------- */
export function creerTraces(scene, sol) {
  const N = 420, G = [0, 1].map(() => {
    const p = new Float32Array(N * 12), a = new Float32Array(N * 4), I = []; for (let i = 0; i < N; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("force", new T.BufferAttribute(a, 1)); g.setIndex(I); return g;
  });
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: "attribute float force; varying float f; void main(){ f = force; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying float f; void main(){ gl_FragColor = vec4(.018, .016, .015, f); }" });
  for (const g of G) { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; scene.add(o); }
  let n = 0; const der = [null, null];
  return {
    marquer(roues, force, large) {      // roues : [[x, hauteur, z], …]
      if (force < 0.05) { der[0] = der[1] = null; return; }
      let pose = false;
      roues.forEach((r, k) => {
        const d = der[k]; if (!d) { der[k] = { x: r[0], z: r[2], f: 0, a: null }; return; } const dx = r[0] - d.x, dz = r[2] - d.z, l = Math.hypot(dx, dz); if (l < 0.45) return; if (l > 4) { der[k] = null; return; }
        const ux = (-dz / l) * large * 0.5, uz = (dx / l) * large * 0.5, P = G[k].attributes.position, F = G[k].attributes.force, i = n * 4, h = sol(r[0], -r[2]) + 0.035, fin = [r[0] - ux, h, r[2] - uz, r[0] + ux, h, r[2] + uz], deb = d.a || [d.x - ux, h, d.z - uz, d.x + ux, h, d.z + uz];
        P.array.set(deb, i * 3); P.array.set(fin, i * 3 + 6); F.array.set([d.f, d.f, force, force], i); P.needsUpdate = F.needsUpdate = true; der[k] = { x: r[0], z: r[2], f: force, a: fin }; pose = true;
      });
      if (pose) n = (n + 1) % N;
    },
    effacer() { for (const g of G) { g.attributes.force.array.fill(0); g.attributes.force.needsUpdate = true; } der[0] = der[1] = null; },
  };
}
