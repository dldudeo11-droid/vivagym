// 비바짐 대신점 실측 3D: 도면(A3 1/200, 59.07px/m)에서 뽑은 벽 + 도면 이름표 자리의 기구.
// 좌표 = 미터. x = 도면 가로(홀 서쪽 안벽 = 0), z = 도면 세로(복도 쪽이 음수, 홀 남쪽 벽 = 13.2).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

export const H = 3.2;
const P = Math.PI, UP = new THREE.Vector3(0, 1, 0);

// [photo no., tour group, eye [x, z], look-at [x, y, z], portrait?, zone, caption] - where Cliff said each photo was taken, in walking order
export const STATIONS = [
  [8, "corridor", [33.6, -1.4], [1, 1.4, -1.4], 1, "CORRIDOR", "Corridor from the entrance"],
  [9, "corridor", [33.6, -0.3], [33.6, 1.6, -2.2], 0, "CORRIDOR", "Gold logo on the corridor wall"],
  [10, "tanning", [33.6, 1.6], [33.6, 1.6, 3.2], 0, "TANNING", "Tanning sign"],
  [6, "tanning", [29.6, 1.0], [29.6, 1.0, 4.0], 0, "TANNING", "Tanning machines"],
  [5, "tanning", [29.6, 2.6], [31.5, 1.2, 3.3], 1, "LOUNGE", "Water & storage"],
  [16, "stretch", [23.5, 1.6], [19.5, 1.1, 0.4], 0, "STRETCH", "Mirror wall"],
  [14, "stretch", [21.0, 3.2], [24.5, 0.6, 4.8], 0, "PT ROOM", "Mat deck"],
  [15, "stretch", [24.0, 3.6], [19.2, 1.2, 4.6], 0, "PT ROOM", "Mirror wall"],
  [13, "stretch", [16.6, 2.4], [19, 1.2, 2.4], 0, "MAIN HALL", "Wash basin & water"],
  [7, "machine", [17.35, -1.4], [1, 1.4, -1.4], 0, "CORRIDOR", "Shoe lockers"],
  [12, "machine", [2.6, -0.4], [2.6, 1.2, -2.2], 1, "CORRIDOR", "Towels & lockers"],
  [19, "machine", [13.3, 2.4], [1, 1.2, 2.4], 0, "MAIN HALL", "Machine line"],
  [4, "machine", [5.1, 2.4], [9.2, 1.1, 6.2], 0, "MAIN HALL", "Jungle gym side"],
  [17, "machine", [5.1, 10], [9.2, 1.1, 6.2], 0, "MAIN HALL", "Leg press & jungle gym"],
  [18, "machine", [13.3, 10], [1, 1.1, 2.4], 0, "MAIN HALL", "Across the hall"],
  [24, "cardio", [16.0, 2.8], [17.6, 1.0, 13], 1, "CARDIO", "8 treadmills"],
  [11, "free", [9.2, 9.6], [9.2, 1.2, 13], 0, "FREE WEIGHT", "Power racks & smith"],
  [22, "free", [5.1, 10.6], [5.1, 1.1, 13], 1, "FREE WEIGHT", "Power rack"],
  [20, "free", [1.2, 6.2], [5.1, 1.0, 13], 0, "FREE WEIGHT", "Benches & racks"],
  [21, "free", [3.0, 10.0], [0, 0.8, 10], 0, "FREE WEIGHT", "Dumbbells"],
  [1, "shower", [-2.8, 6.2], [-5, 1.5, 6.2], 0, "LOCKER", "Locker room door"],
  [3, "shower", [-4.6, 9.6], [-4.6, 1.5, 13], 1, "SHOWER", "Shower stalls"],
  [2, "shower", [-3.0, 11.6], [-6.5, 1.5, 11.0], 0, "SHOWER", "Showers"],
];

// warm charcoal studio backdrop instead of flat black (one small canvas, drawn once)
export function backdrop() {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
  const f = g.createRadialGradient(256, 220, 20, 256, 256, 380);
  f.addColorStop(0, "#fbfbfa"); f.addColorStop(0.55, "#ecebe8"); f.addColorStop(1, "#d3d2ce");   // light, to match the white walls (Cliff)
  g.fillStyle = f; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(90,90,90,${Math.random() * 0.03})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function buildGym(scene, renderer, { night = true } = {}) {
  try { await document.fonts.load('700 100px "Barlow Semi Condensed"'); } catch (e) {}   // the sign texture is drawn with it
  const tex = new THREE.TextureLoader();

  // ---------- surfaces drawn in code (colours sampled from the store photos) ----------
  function canvasTex(size, draw) {
    const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  const speckle = (g, n, count, rgb, alpha) => { for (let i = 0; i < count; i++) { g.fillStyle = "rgba(" + rgb + "," + (alpha * Math.random()) + ")"; g.fillRect(Math.random() * n, Math.random() * n, 2, 2); } };
  const grid = (g, n, k, colour, w) => { g.strokeStyle = colour; g.lineWidth = w; for (let i = 0; i <= k; i++) { const s = i * n / k; g.beginPath(); g.moveTo(s, 0); g.lineTo(s, n); g.stroke(); g.beginPath(); g.moveTo(0, s); g.lineTo(n, s); g.stroke(); } };
  let seed = 20261228; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;   // same small randomness on every visit
  // height canvas -> tangent-space normal map (central differences, wraps so it tiles); cells/tilt = a tiny lean per tile
  function normalFrom(src, strength, cells = 0, tilt = null) {
    const n = src.width, d = src.getContext("2d").getImageData(0, 0, n, n).data, c = document.createElement("canvas"); c.width = c.height = n;
    const g = c.getContext("2d"), out = g.createImageData(n, n), o = out.data, h = (x, y) => d[(((y + n) % n) * n + (x + n) % n) * 4] / 255;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = cells ? (Math.floor(y * cells / n) * cells + Math.floor(x * cells / n)) * 2 : 0;
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength + (tilt ? tilt[k] : 0), dy = (h(x, y + 1) - h(x, y - 1)) * strength + (tilt ? tilt[k + 1] : 0), l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      o[i] = (-dx * l * 0.5 + 0.5) * 255; o[i + 1] = (dy * l * 0.5 + 0.5) * 255; o[i + 2] = (l * 0.5 + 0.5) * 255; o[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;   // data, not colour: no colour space
  }
  const dataTex = (size, draw) => { const t = canvasTex(size, draw); t.colorSpace = THREE.NoColorSpace; return t; };
  const tileTex = canvasTex(1024, (g, n) => {          // 600 mm beige porcelain, 4 x 4 per texture
    const s = n / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 240 + Math.random() * 8; g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(i * s, j * s, s, s); }
    speckle(g, n, 18000, "120,115,110", 0.05); grid(g, n, 4, "#c6c0b6", 3);
  });
  const greyTile = canvasTex(1024, (g, n) => {          // shower: grey stone-look 300 mm tiles
    g.fillStyle = "#d6d6d4"; g.fillRect(0, 0, n, n); speckle(g, n, 40000, "110,110,112", 0.1); grid(g, n, 8, "#b0b0ae", 3);   // light grey (Cliff)
  });
  const rubberTex = canvasTex(512, (g, n) => { g.fillStyle = "#3b3a37"; g.fillRect(0, 0, n, n); speckle(g, n, 16000, "170,165,158", 0.2); grid(g, n, 1, "#232220", 5); });   // dark grey rubber tiles with their seams (photos 21-23)
  const woodTex = canvasTex(512, (g, n) => {            // stretch / PT deck: light oak boards
    for (let i = 0; i < 8; i++) { const v = 190 + Math.random() * 20; g.fillStyle = `rgb(${v},${v - 38},${v - 92})`; g.fillRect(0, i * n / 8, n, n / 8); }
    speckle(g, n, 9000, "120,80,40", 0.1); g.fillStyle = "rgba(80,50,20,.35)"; for (let i = 0; i <= 8; i++) g.fillRect(0, i * n / 8, n, 2);
  });
  const wallTex = canvasTex(256, (g, n) => { g.fillStyle = "#fbfbfa"; g.fillRect(0, 0, n, n); speckle(g, n, 3000, "120,120,120", 0.05);
    for (const [y0, y1, a] of [[n, n * 0.8, 0.2], [n, n * 0.94, 0.14], [0, n * 0.1, 0.1]]) { const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, `rgba(60,58,54,${a})`); f.addColorStop(1, "rgba(60,58,54,0)"); g.fillStyle = f; g.fillRect(0, Math.min(y0, y1), n, Math.abs(y1 - y0)); }   // each wall face runs floor (bottom) to ceiling (top): corner shade   // white walls (Cliff)
    const f = g.createLinearGradient(0, n, 0, 0);          // the shade where a wall meets the floor and the ceiling (grey, never warm)
    f.addColorStop(0, "rgba(70,72,76,.34)"); f.addColorStop(0.035, "rgba(70,72,76,.12)"); f.addColorStop(0.09, "rgba(70,72,76,0)"); f.addColorStop(0.94, "rgba(70,72,76,0)"); f.addColorStop(1, "rgba(70,72,76,.14)");
    g.fillStyle = f; g.fillRect(0, 0, n, n); });
  // tile: grout sits lower and is matte, every tile leans a hair and shines a little differently (what makes a tiled floor read as tiles)
  const tileTilt = Array.from({ length: 32 }, () => (rnd() - 0.5) * 0.018);
  const tileNormal = normalFrom(canvasTex(1024, (g, n) => { g.fillStyle = "#fff"; g.fillRect(0, 0, n, n); grid(g, n, 4, "#777", 6); grid(g, n, 4, "#333", 3); }).image, 1.6, 4, tileTilt);
  const tileRough = dataTex(512, (g, n) => { const s = n / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = Math.round(40 + rnd() * 18); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * s, j * s, s, s); }
    speckle(g, n, 5000, "84,84,84", 0.25); grid(g, n, 4, "#c8c8c8", 3); });
  const rubberNormal = normalFrom(canvasTex(512, (g, n) => { g.fillStyle = "#808080"; g.fillRect(0, 0, n, n); speckle(g, n, 30000, "255,255,255", 0.5); speckle(g, n, 30000, "0,0,0", 0.5); }).image, 1.2);
  const EXTRA = new Map([[tileTex, { normalMap: tileNormal, roughnessMap: tileRough }], [rubberTex, { normalMap: rubberNormal, normalScale: 0.5 }]]);

  // ---------- materials ----------
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const wallM = M({ map: wallTex, roughness: 0.85 }), capM = M({ color: 0xdedede, roughness: 0.9 }), partCapM = M({ color: 0xe8e8e8, roughness: 0.9 });
  const showerWallM = M({ color: 0xcfcfcd, roughness: 0.5 });   // shower room: light grey (Cliff)
  const redM = new THREE.MeshPhysicalMaterial({ color: 0xc0161c, roughness: 0.34, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.12 }),   // powder coat: a clear glossy skin over the red
     blackM = M({ color: 0x151515, roughness: 0.4, metalness: 0.4 });
  const grain = rubberNormal.clone(); grain.needsUpdate = true; grain.repeat.set(3, 3);
  const padM = M({ color: 0x1c1c1c, roughness: 0.6, normalMap: grain, normalScale: new THREE.Vector2(0.4, 0.4) }),   // upholstery grain
     steelM = M({ color: 0xd4d7da, roughness: 0.2, metalness: 1 });
  const plateM = M({ color: 0x121212, roughness: 0.55, metalness: 0.2 }), beltM = M({ color: 0x0b0b0b, roughness: 0.95 });
  const whiteM = M({ color: 0xf3f1ec, roughness: 0.4 }), woodM = M({ color: 0xc99a62, roughness: 0.5 }), lockerM = M({ color: 0x4c4d50, roughness: 0.35, metalness: 0.35 });
  const screenM = new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(128, (g, n) => {      // a workout display, not a blank blue card
    const f = g.createLinearGradient(0, 0, 0, n); f.addColorStop(0, "#3d86e0"); f.addColorStop(1, "#1b4f9e"); g.fillStyle = f; g.fillRect(0, 0, n, n);
    g.strokeStyle = "#d8ecff"; g.lineWidth = 5; g.lineJoin = "round"; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(10 + i * 13.5, 78 - Math.sin(i * 0.9) * 16 - i * 2.5); g.stroke();
    g.fillStyle = "#ffffff"; g.fillRect(10, 14, 50, 12); g.fillStyle = "#a9d2ff"; for (let i = 0; i < 4; i++) g.fillRect(10 + i * 28, 98, 20, 14); }) });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xd6ece9, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false, envMapIntensity: 3 });
  const glassCapM = new THREE.MeshBasicMaterial({ color: 0x8fd3d0, toneMapped: false });
  const mirrorM = M({ color: 0xe9ecee, metalness: 1, roughness: 0.04 });

  const add = (o) => (scene.add(o), o);
  // machine parts get a small bevel: a real edge is never razor sharp, and the bevel is what catches the light (walls and thin sheets stay plain boxes)
  const soft = new Set([redM, blackM, plateM, steelM]); blackM.userData.shine = 1.8; plateM.userData.shine = 2.2; padM.userData.shine = 1.8; glassM.userData.shine = 3;   // shine = how strongly the tour lets them mirror the hall
  function bx(g, w, h, d, m, x, y, z) { const e = Math.min(w, h, d), o = new THREE.Mesh(soft.has(m) && e >= 0.04 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.012, e * 0.22)) : new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; }
  function pad(g, w, h, d, x, y, z, rx = 0) { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.35), padM); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; }
  function tube(g, a, b, r, m) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 12), m);
    o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize()); g.add(o); return o;
  }
  function rig(x, z, ry) { const g = new THREE.Group(), j = x || z ? 1 : 0;   // nothing in a real gym stands perfectly square: +-1.5 cm, +-1 degree
    g.position.set(x + (rnd() - 0.5) * 0.03 * j, 0, z + (rnd() - 0.5) * 0.03 * j); g.rotation.y = ry + (rnd() - 0.5) * 0.035 * j; scene.add(g); return g; }
  function slab(x1, z1, x2, z2, map, rough, tile, y = 0.005) {
    const t = map.clone(); t.needsUpdate = true; t.repeat.set((x2 - x1) / tile, (z2 - z1) / tile);
    const ex = EXTRA.get(map) || {}, same = (src) => { if (!src) return null; const c = src.clone(); c.needsUpdate = true; c.repeat.copy(t.repeat); return c; };
    const mat = M({ map: t, roughness: ex.roughnessMap ? 1 : rough, metalness: 0.02, normalMap: same(ex.normalMap), roughnessMap: same(ex.roughnessMap) });
    if (ex.normalScale) mat.normalScale.setScalar(ex.normalScale);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), mat); m.userData.gloss = rough < 0.5;
    m.rotation.x = -P / 2; m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.receiveShadow = true; return add(m);
  }

  // ---------- a plain gold 1 m grid under the model (no drawing, no dimensions: nothing to read off it) ----------
  { const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("2d");
    for (let i = 0; i <= 80; i++) { const p = i * 1024 / 80; g.strokeStyle = i % 5 ? "rgba(120,120,120,.28)" : "rgba(120,120,120,.55)"; g.lineWidth = i % 5 ? 1 : 2;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 1024); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(1024, p); g.stroke(); }
    g.globalCompositeOperation = "destination-in"; const f = g.createRadialGradient(512, 512, 120, 512, 512, 512); f.addColorStop(0, "#000"); f.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = f; g.fillRect(0, 0, 1024, 1024);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const d = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.5, depthWrite: false })));
    d.rotation.x = -P / 2; d.position.set(21, -0.015, 6); }
  scene.background = backdrop();

  // ---------- floors (inside the gym footprint only) ----------
  slab(-2.3, -2.3, 49.4, 0, tileTex, 0.3, 2.4);           // corridor
  slab(-0.2, 0, 19.0, 13.3, tileTex, 0.26, 2.4);          // main hall
  slab(19.0, 0, 32.5, 5.6, tileTex, 0.32, 2.4);           // stretch / PT / lounge
  slab(32.4, 0, 45.0, 3.1, tileTex, 0.32, 2.4);           // tanning / consult / restrooms
  slab(-7.4, 3.3, -0.2, 9.2, tileTex, 0.32, 2.4);         // locker room
  slab(-2.3, 0, -0.2, 3.3, tileTex, 0.32, 2.4);           // west entry strip
  slab(-7.4, 9.2, -2.3, 13.9, greyTile, 0.22, 2.4);       // showers
  slab(-2.3, 9.2, -0.2, 13.4, tileTex, 0.32, 2.4);
  slab(4.2, 11.0, 15.6, 13.15, rubberTex, 0.95, 1.0, 0.012);   // free-weight rubber
  slab(4.8, 3.0, 8.65, 8.5, rubberTex, 0.95, 1.0, 0.012);      // jungle-gym pad
  slab(-0.2, 0.0, 4.2, 13.15, rubberTex, 0.95, 1.0, 0.012);    // west strip: dumbbells, arc trainers, leg machines, up to the doors (Cliff)
  const deck = bx(scene, 5.6, 0.15, 1.3, M({ map: woodTex, roughness: 0.55 }), 22.1, 0.075, 4.75); deck.castShadow = deck.receiveShadow = true;   // PT room: low deck in front of the mirror (photo 14)

  // ---------- walls: every box traced from the floor plan ----------
  const W = await (await fetch("assets/data/walls.json")).json();
  // ponytail: thin partitions the tracer missed on the drawing (read by hand off the plan)
  W.push([26.55, 3.25, 26.7, 5.5, "part"], [26.6, 3.2, 29.5, 3.3, "part"], [30.4, 3.2, 32.4, 3.3, "part"], [32.3, 3.1, 45, 3.25, "wall"]);
  const walls = new THREE.Group(); scene.add(walls);   // walls, glass and mirrors in one group (the tour raises them out of the plan)
  for (const [x1, z1, x2, z2, kind] of W) {
    if (x1 > 32.55 && z1 > 3.3) continue;          // stair core of the building, not part of the gym
    if (kind === "part" && z2 < 0.3 && x2 - x1 > 1 && x1 > 16) continue;   // corridor side of the rooms is glass (Cliff), drawn below
    const w = Math.max(x2 - x1, 0.06), d = Math.max(z2 - z1, 0.06), cap = kind === "wall" ? capM : partCapM;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, sm = cx < -2.2 && cz > 9.1 ? showerWallM : wallM;
    const o = bx(walls, w, H, d, [sm, sm, cap, sm, sm, sm], cx, H / 2, cz);
    o.castShadow = o.receiveShadow = true;
  }

  // ---------- glass: storefront + corridor side of the hall and lounge (all full-height glass) ----------
  for (const [x1, z, x2] of [[-2.2, -2.18, 37.4], [38.8, -2.18, 49.3], [-0.2, -0.05, 14.0], [16.6, -0.06, 32.4], [37.4, 0.11, 40.46]]) {
    const len = x2 - x1, cx = (x1 + x2) / 2;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, H), glassM); pane.position.set(cx, H / 2, z); walls.add(pane);
    bx(walls, len, 0.025, 0.06, glassCapM, cx, H + 0.01, z);   // plan read: thin teal line on top = glass
    for (let x = x1; x <= x2 + 0.01; x += 1.2) bx(walls, 0.03, H, 0.04, steelM, x, H / 2, z);
  }

  // ---------- mirrors: plan note "거울 설치" ----------
  const mirrors = [];
  function mirror(x1, z1, x2, z2, nx, nz, h = 2.4) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), mirrorM.clone()); walls.add(m);
    m.userData.probe = [(x1 + x2) / 2 + nx * 3.5, 1.5, (z1 + z2) / 2 + nz * 3.5];   // where the tour captures this mirror's reflection
    mirrors.push(m);
    m.position.set((x1 + x2) / 2 + nx * 0.03, 0.15 + h / 2, (z1 + z2) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz);
  }
  mirror(0.0, 3.4, 0.0, 12.9, 1, 0);            // hall west wall (dumbbells), on the partition face
  mirror(0.2, 13.1, 18.7, 13.1, 0, -1);         // hall south wall (racks)
  mirror(19.08, 0.3, 19.08, 2.6, 1, 0);         // stretching room west wall (north side is corridor glass)
  mirror(19.3, 5.35, 24.8, 5.35, 0, -1);        // PT room south wall

  // ---------- small parts: bolts, pulleys, cables, guide rods, rack holes, wheels. Thousands of them, drawn in a handful of calls (instanced) ----------
  const parts = new Map(), slot = (m, k) => { if (!parts.has(m)) parts.set(m, { cyl: [], hex: [], box: [] }); return parts.get(m)[k]; }, noTurn = new THREE.Quaternion();
  function rod(g, m, a, b, r, k = "cyl") {        // a round bar from a to b in the machine's own coordinates
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    slot(m, k).push([g, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), new THREE.Vector3(r, d.length(), r))]);
  }
  const bolt = (g, a, b) => rod(g, steelM, a, b, 0.014, "hex");
  function block(g, m, w, h, d, x, y, z) { slot(m, "box").push([g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), noTurn, new THREE.Vector3(w, h, d))]); }
  function flushParts() {
    const geo = { cyl: new THREE.CylinderGeometry(1, 1, 1, 14), hex: new THREE.CylinderGeometry(1, 1, 1, 6), box: new THREE.BoxGeometry(1, 1, 1) }, w = new THREE.Matrix4(); let n = 0;
    for (const [m, kinds] of parts) for (const k in kinds) { const list = kinds[k]; if (!list.length) continue;
      const im = new THREE.InstancedMesh(geo[k], m, list.length); list.forEach(([g, mtx], i) => { g.updateWorldMatrix(true, false); im.setMatrixAt(i, w.multiplyMatrices(g.matrixWorld, mtx)); });
      im.castShadow = im.receiveShadow = true; add(im); n += list.length; }
    return n;
  }
  // weight stack: one box, the plate seams and the number stickers drawn on it
  const stackTex = canvasTex(64, (g, n) => { g.fillStyle = "#1c1d20"; g.fillRect(0, 0, n, n); g.fillStyle = "#3b3d42"; g.fillRect(0, 0, n, 4); g.fillStyle = "#040404"; g.fillRect(0, n - 8, n, 8); g.fillStyle = "#c9ccd0"; g.fillRect(n * 0.43, n * 0.28, n * 0.14, n * 0.3); });
  stackTex.repeat.set(1, 15);
  const stackM = M({ map: stackTex, roughness: 0.42, metalness: 0.6 }); stackM.userData.shine = 2;
  const shieldM = M({ color: 0x0f0f0f, roughness: 0.15, transparent: true, opacity: 0.4 });      // smoked guard in front of the stack
  // weight plate: raised rim, sunken face, hub (a turned profile, one shared shape per size)
  const plateGeos = {}, plateGeo = (R) => plateGeos[R.toFixed(3)] ||= new THREE.LatheGeometry([[0.027, -0.022], [0.07, -0.022], [0.082, -0.012], [R - 0.04, -0.012], [R - 0.028, -0.025], [R, -0.025], [R, 0.025], [R - 0.028, 0.025], [R - 0.04, 0.012], [0.082, 0.012], [0.07, 0.022], [0.027, 0.022], [0.027, -0.022]].map(([x, y]) => new THREE.Vector2(x, y)), 28);

  // ---------- machines modelled in Blender (blender/kit.py -> glb2json.py -> assets/models/kit.json): each kind is drawn once per paint, however many stand in the hall ----------
  // the .glb travels as base64 inside JSON: the artifact host serves .glb as a download only, which visitors on the public link do not get
  const kitBytes = await fetch(new URL("../models/kit.json?v=8", import.meta.url)).then((r) => r.json()).then((j) => Uint8Array.from(atob(j.glb), (c) => c.charCodeAt(0)).buffer).catch(() => null);
  const DRACO = "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/";
  const loadKit = (viaScript) => new Promise((done) => { const d = new DRACOLoader().setDecoderPath(DRACO);
    // a host that blocks fetch() to the CDN but allows its scripts (the claude.ai artifact frame): the worker pulls the plain-JS decoder in as a script instead
    if (viaScript) { d.setDecoderConfig({ type: "js" }); d._loadLibrary = () => Promise.resolve(`importScripts("${DRACO}draco_decoder.js");`); }
    if (!kitBytes) return done(null);
    try { new GLTFLoader().setDRACOLoader(d).parse(kitBytes.slice(0), "", (g) => done(g.scene), () => done(null)); } catch (e) { done(null); } });
  const kit = (!location.search.includes("dracojs") && await loadKit(false)) || await loadKit(true);    // neither works or no file: the code-built shapes below stand in
  const placed = new Map(), SHINE = { black: 1.6, silver: 1.5, steel: 1, chrome: 1.2, stack: 1.2, rubber: 0.6, red: 1.2, pad: 1.4, plate: 1.6, locker: 1.2 };
  // surfaces made in code (no image files): the models carry box-mapped UVs in metres, each paint gets a small tiling map
  const rep = (t, k) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(k, k); return c; };
  const peel = normalFrom(canvasTex(256, (g, n) => { g.fillStyle = "#808080"; g.fillRect(0, 0, n, n);                      // orange peel of powder coat and moulded plastic: soft shallow bumps
    for (let i = 0; i < 1500; i++) { const x = rnd() * n, y = rnd() * n, r = 4 + rnd() * 7, v = rnd() < 0.5 ? 255 : 0;
      for (const [ox, oy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); f.addColorStop(0, `rgba(${v},${v},${v},.22)`); f.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = f; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } }).image, 0.9);
  const brushed = dataTex(256, (g, n) => { for (let y = 0; y < n; y++) { const v = Math.round(95 + rnd() * 90); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, n, 1); }   // brushed metal: fine streaks that are a little glossier or duller
    for (let i = 0; i < 160; i++) { const v = Math.round(60 + rnd() * 160); g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd() * n, rnd() * n, 20 + rnd() * 120, 1); } });
  const SKIN = { pad: { normalMap: rep(rubberNormal, 3), bump: 0.45, c: 0.036 }, rubber: { normalMap: rep(rubberNormal, 8), bump: 0.5, c: 0.04 }, belt: { normalMap: rep(rubberNormal, 9), bump: 0.6, c: 0.024 }, plate: { normalMap: rep(rubberNormal, 6), bump: 0.35, c: 0.032 },
    black: { normalMap: rep(peel, 12), bump: 0.22, c: 0.045 }, red: { normalMap: rep(peel, 14), bump: 0.16, coat: 0.7 }, silver: { normalMap: rep(peel, 14), bump: 0.14 }, grey: { normalMap: rep(peel, 12), bump: 0.2 }, locker: { normalMap: rep(peel, 12), bump: 0.14 },
    white: { normalMap: rep(peel, 12), bump: 0.12 }, steel: { roughnessMap: rep(brushed, 5), rough: 0.5 }, chrome: { roughnessMap: rep(brushed, 5), rough: 0.36 }, stack: { roughnessMap: rep(brushed, 4), rough: 0.85 } };
  // props: wood keeps its Blender colour and gets a grain drawn in code (light streaks, multiplied in); glowing faces, glass and mirror panels become the page's own materials
  const woodGrain = canvasTex(256, (g, n) => { g.fillStyle = "#fff"; g.fillRect(0, 0, n, n); let r = 11; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { const v = Math.round(196 + rnd() * 50); g.fillStyle = `rgba(${v},${v - 6},${v - 14},.55)`; g.fillRect(0, rnd() * n, n, 1 + rnd() * 2.5); } });
  for (const w of ["oak", "birch", "pine"]) SKIN[w] = { map: rep(woodGrain, 1.6) };
  SKIN.gloss = { coat: 0.6 }; SKIN.ball = { coat: 0.25 }; SKIN.matblue = { normalMap: rep(rubberNormal, 7), bump: 0.5 }; SKIN.towel = { normalMap: rep(rubberNormal, 10), bump: 0.7 };
  const emitM = new THREE.MeshBasicMaterial({ color: 0xfff4e2, toneMapped: false }); emitM.color.multiplyScalar(1.9);
  const propMirrorM = M({ color: 0xe9eeee, metalness: 1, roughness: 0.04 }); propMirrorM.userData.shine = 2.2;
  const skinned = new Map();
  function skin(m) {
    if (skinned.has(m)) return skinned.get(m);
    const k = SKIN[m.name]; let out = { screen: screenM, shield: shieldM, emit: emitM, glass: glassM, mirror: propMirrorM }[m.name] || m;
    if (k) { if (k.coat) { out = new THREE.MeshPhysicalMaterial({ color: m.color, roughness: m.roughness, metalness: m.metalness, vertexColors: m.vertexColors, clearcoat: k.coat, clearcoatRoughness: 0.12 }); out.name = m.name; }
      if (k.map) out.map = k.map;
      if (k.normalMap) { out.normalMap = k.normalMap; out.normalScale.setScalar(k.bump); } if (k.roughnessMap) { out.roughnessMap = k.roughnessMap; out.roughness = k.rough; } }
    if (k?.c) out.color.setScalar(k.c);      // the blacks a little up from the modelled value: on screen pure black swallows every shape the clay view shows
    if (SHINE[out.name]) out.userData.shine = SHINE[out.name];
    skinned.set(m, out); return out;
  }
  const overhead = new THREE.Group(), placedUp = new Map();      // what hangs from the ceiling: handed to the tour, which shows it together with the ceiling
  function put(name, m, up) { const src = kit?.getObjectByName(name), to = up ? placedUp : placed; if (!src) return false; (to.get(src) || to.set(src, []).get(src)).push(m); return true; }
  // exact placement (wall-mounted and built-in things): front of the model toward local +z, y lifts it
  const fix = (name, x, z, ry = 0, y = 0, up = false, sc = 1) => put(name, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sc, sc, sc)), up);
  const mid = new Map();     // props are placed by the middle of their footprint, wherever the modeller put the origin
  function prop(name, x, z, ry = 0, y = 0) { const src = kit?.getObjectByName(name); if (!src) return false;
    const c = mid.get(name) || mid.set(name, new THREE.Box3().setFromObject(src).getCenter(new THREE.Vector3()).setY(0)).get(name), o = c.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    return fix(name, x - o.x, z - o.z, ry, y); }
  function model(name, x, z, ry) {                 // true if the Blender model of that name exists and was placed (same +-1.5 cm, +-1 degree as rig)
    if (!kit?.getObjectByName(name)) return false;
    const g = rig(x, z, ry); g.updateMatrix(); scene.remove(g); return put(name, g.matrix.clone());
  }
  function flushModels() {
    for (const [to, parent] of [[placed, scene], [placedUp, overhead]]) for (const [src, list] of to) { src.updateWorldMatrix(true, true);
      src.traverse((o) => { if (!o.isMesh) return;
        const m = skin(o.material), g = o.geometry;
        if (!g.attributes.uv) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);      // box mapping in metres, for the tiling surface maps
          for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
            uv[i * 2] = ax > ay && ax > az ? p.getZ(i) : p.getX(i); uv[i * 2 + 1] = ay > ax && ay > az ? p.getZ(i) : p.getY(i); }
          g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
        const im = new THREE.InstancedMesh(o.geometry, m, list.length), w = new THREE.Matrix4();
        list.forEach((at, i) => im.setMatrixAt(i, w.multiplyMatrices(at, o.matrixWorld))); im.castShadow = im.receiveShadow = true; im.userData.kit = src.name; parent.add(im); }); }
  }

  // ---------- equipment builders (shapes taken from the store photos) ----------
  function treadmill(x, z, ry) {                 // console end = local -z
    if (model("treadmill", x, z, ry)) return;
    const g = rig(x, z, ry);
    pad(g, 0.86, 0.22, 2.0, 0, 0.13, 0); bx(g, 0.56, 0.02, 1.65, beltM, 0, 0.25, 0.08);
    for (const s of [-1, 1]) { tube(g, [s * 0.38, 0.22, -0.82], [s * 0.36, 1.32, -0.98], 0.04, blackM); tube(g, [s * 0.36, 1.08, -0.92], [s * 0.36, 1.08, -0.4], 0.025, blackM); }
    pad(g, 0.82, 0.42, 0.14, 0, 1.42, -1.0, -0.45); bx(g, 0.44, 0.25, 0.01, screenM, 0, 1.45, -0.92).rotation.x = -0.45;
    for (const s of [-1, 1]) { block(g, steelM, 0.045, 0.03, 1.7, s * 0.335, 0.255, 0.08); rod(g, beltM, [s * 0.4, 0.05, -0.92], [s * 0.445, 0.05, -0.92], 0.045); rod(g, blackM, [s * 0.3, 0.2, 0.93], [s * 0.42, 0.2, 0.93], 0.04);
      for (const pz of [-0.6, 0.7]) bolt(g, [s * 0.335, 0.27, pz], [s * 0.335, 0.282, pz]); }
  }
  function cage(g, hw, hd, h, m) {
    for (const [px, pz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) bx(g, 0.075, h, 0.075, m, px, h / 2, pz);
    for (const pz of [-hd, hd]) bx(g, hw * 2 + 0.075, 0.075, 0.075, m, 0, h, pz);
    for (const px of [-hw, hw]) bx(g, 0.075, 0.075, hd * 2 + 0.075, m, px, h, 0);
    for (const [px, pz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) { const o = Math.sign(pz), f = pz + o * 0.0375;
      const ox = Math.sign(px), fx = px + ox * 0.0375;                       // holes on the outer face and on the side face of every post
      for (let y = 0.4; y < h - 0.15; y += 0.1) { rod(g, beltM, [px, y, f - o * 0.001], [px, y, f + o * 0.002], 0.011); rod(g, beltM, [fx - ox * 0.001, y, pz], [fx + ox * 0.002, y, pz], 0.011); }
      for (const y of [0.06, h]) bolt(g, [px, y, f], [px, y, f + o * 0.012]); }
  }
  function plates(g, x, y, z, n = 3) {
    for (let i = 0; i < n; i++) { const r = 0.225 - i * 0.03, p = new THREE.Mesh(plateGeo(r), plateM); p.rotation.z = P / 2; p.position.set(x + i * 0.055 * Math.sign(x), y, z); g.add(p); }
  }
  function barbell(g, y, z, w = 2.2) { tube(g, [-w / 2, y, z], [w / 2, y, z], 0.016, steelM); plates(g, -0.85, y, z); plates(g, 0.85, y, z);
    for (const s of [-1, 1]) { rod(g, steelM, [s * 0.74, y, z], [s * w / 2, y, z], 0.025); rod(g, steelM, [s * 0.7, y, z], [s * 0.74, y, z], 0.04); } }   // sleeves and collars
  function powerRack(x, z, ry) {
    if (model("power_rack", x, z, ry)) return;
    const g = rig(x, z, ry); cage(g, 0.6, 0.55, 2.3, redM);
    for (const px of [-0.6, 0.6]) { bx(g, 0.075, 0.075, 1.18, redM, px, 0.04, 0); bx(g, 0.05, 0.05, 1.0, steelM, px, 0.75, 0); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) tube(g, [s * 0.78, 0.4 + k * 0.35, -0.55], [s * 0.95, 0.4 + k * 0.35, -0.55], 0.02, steelM);   // plate horns
    barbell(g, 1.35, -0.45); pad(g, 0.32, 0.1, 1.15, 0, 0.45, 0.1);
    for (const px of [-0.6, 0.6]) block(g, steelM, 0.06, 0.09, 0.12, px, 1.32, -0.47);   // hooks under the bar
  }
  function smith(x, z, ry) {
    if (model("smith", x, z, ry)) return;
    const g = rig(x, z, ry); cage(g, 1.1, 0.48, 2.3, redM);
    for (const px of [-0.85, 0.85]) tube(g, [px, 0.05, 0], [px, 2.25, 0], 0.022, steelM);
    barbell(g, 1.3, 0, 2.2); pad(g, 0.32, 0.1, 1.15, 0, 0.45, 0.3);
  }
  function benchPress(x, z, ry) {
    if (model("bench_press", x, z, ry)) return;
    const g = rig(x, z, ry); pad(g, 0.32, 0.1, 1.2, 0, 0.45, 0.2);
    for (const s of [-0.55, 0.55]) { bx(g, 0.08, 1.2, 0.08, redM, s, 0.6, -0.45); tube(g, [s, 1.05, -0.45], [s, 1.12, -0.3], 0.02, steelM); }
    bx(g, 1.3, 0.08, 0.6, redM, 0, 0.04, -0.45); barbell(g, 1.12, -0.32);
  }
  function legPress(x, z, ry) {
    if (model("leg_press", x, z, ry)) return;
    const g = rig(x, z, ry);
    bx(g, 0.9, 0.1, 2.0, redM, 0, 0.05, 0);
    for (const s of [-0.32, 0.32]) tube(g, [s, 0.3, -0.85], [s, 1.5, 0.65], 0.045, redM);
    pad(g, 0.7, 0.08, 0.6, 0, 1.2, 0.42, -0.95); bx(g, 0.72, 0.55, 0.05, steelM, 0, 1.42, 0.7).rotation.x = -0.95;
    pad(g, 0.55, 0.12, 0.6, 0, 0.55, -0.7, 0.3); pad(g, 0.55, 0.6, 0.12, 0, 0.85, -1.0, -0.5);
    plates(g, -0.45, 1.22, 0.48, 4); plates(g, 0.45, 1.22, 0.48, 4);
    for (const s of [-1, 1]) for (const pz of [-0.85, 0.85]) bolt(g, [s * 0.38, 0.1, pz], [s * 0.38, 0.112, pz]);
  }
  function selector(x, z, ry, seat = "up", kind = seat === "up" ? "press" : "flat") {    // red frame, black weight stack (stack side = local -z)
    if (model("selector_" + kind, x, z, ry)) return;
    const g = rig(x, z, ry);
    bx(g, 1.1, 0.04, 1.2, blackM, 0, 0.02, 0); for (const px of [-0.5, 0.5]) bx(g, 0.07, 0.07, 1.2, redM, px, 0.05, 0);
    bx(g, 0.08, 1.95, 0.08, redM, -0.42, 0.98, -0.52); bx(g, 0.08, 1.95, 0.08, redM, 0.42, 0.98, -0.52); bx(g, 0.92, 0.08, 0.08, redM, 0, 1.95, -0.52);
    bx(g, 0.34, 1.05, 0.16, stackM, 0, 0.6, -0.52); bx(g, 0.5, 1.3, 0.02, shieldM, 0, 0.75, -0.42);
    for (const s of [-1, 1]) { rod(g, steelM, [s * 0.1, 0.08, -0.52], [s * 0.1, 1.9, -0.52], 0.011); bolt(g, [s * 0.42, 1.95, -0.48], [s * 0.42, 1.95, -0.468]); for (const pz of [-0.5, 0.5]) bolt(g, [s * 0.5, 0.085, pz], [s * 0.5, 0.097, pz]); }
    rod(g, steelM, [0, 0.46, -0.44], [0, 0.46, -0.37], 0.011); rod(g, redM, [0, 0.46, -0.37], [0, 0.46, -0.35], 0.022);      // selector pin and its red knob
    bx(g, 0.06, 0.06, 0.4, redM, 0, 1.93, -0.34);                                                                        // top arm carrying the pulleys
    for (const pz of [-0.52, -0.18]) { rod(g, blackM, [-0.013, 1.84, pz], [0.013, 1.84, pz], 0.06); rod(g, steelM, [-0.02, 1.84, pz], [0.02, 1.84, pz], 0.012); }
    rod(g, beltM, [0, 1.13, -0.52], [0, 1.84, -0.58], 0.005); rod(g, beltM, [0, 1.9, -0.52], [0, 1.9, -0.18], 0.005); rod(g, beltM, [0, 1.84, -0.12], [0, 1.37, -0.2], 0.005);   // cable: stack -> over both pulleys -> down to the arms
    rod(g, steelM, [-0.4, 1.35, -0.2], [0.4, 1.35, -0.2], 0.018);
    if (seat === "up") { pad(g, 0.48, 0.1, 0.48, 0, 0.5, 0.22); pad(g, 0.46, 0.65, 0.1, 0, 0.9, -0.02, 0.12); tube(g, [0, 0.07, 0.22], [0, 0.45, 0.22], 0.035, redM); }
    else { pad(g, 0.45, 0.12, 1.1, 0, 0.58, 0.2); tube(g, [0, 0.07, 0.2], [0, 0.52, 0.2], 0.04, redM); }
    tube(g, [-0.4, 1.35, -0.2], [-0.4, 1.0, 0.45], 0.035, redM); tube(g, [0.4, 1.35, -0.2], [0.4, 1.0, 0.45], 0.035, redM);
    tube(g, [-0.5, 1.0, 0.45], [-0.3, 1.0, 0.45], 0.028, padM); tube(g, [0.3, 1.0, 0.45], [0.5, 1.0, 0.45], 0.028, padM);
  }
  function plateLoaded(x, z, ry, kind = "press") {   // black plate-loaded machine with red accents (photos 4, 19)
    if (model("plate_" + kind, x, z, ry)) return;
    const g = rig(x, z, ry);
    bx(g, 1.0, 0.08, 1.5, blackM, 0, 0.04, 0);
    tube(g, [0, 0.08, -0.6], [0, 1.6, -0.45], 0.06, blackM); tube(g, [0, 1.6, -0.45], [0, 1.25, 0.45], 0.05, blackM);
    for (const s of [-1, 1]) { tube(g, [s * 0.15, 1.45, -0.4], [s * 0.55, 1.05, 0.5], 0.04, blackM); plates(g, s * 0.62, 0.9, 0.15, 2); tube(g, [s * 0.55, 1.05, 0.5], [s * 0.55, 0.85, 0.65], 0.025, padM); }
    pad(g, 0.46, 0.1, 0.5, 0, 0.55, -0.1); pad(g, 0.45, 0.62, 0.1, 0, 0.92, -0.38, 0.15); tube(g, [0, 0.08, -0.1], [0, 0.5, -0.1], 0.04, redM);
    bx(g, 0.12, 0.12, 1.3, redM, 0, 0.12, 0);
    rod(g, steelM, [-0.09, 1.6, -0.45], [0.09, 1.6, -0.45], 0.045); for (const s of [-1, 1]) for (const pz of [-0.6, 0.6]) bolt(g, [s * 0.42, 0.085, pz], [s * 0.42, 0.097, pz]);   // pivot bearing, floor bolts
  }
  function bike(x, z, ry, upright = false) {
    if (model(upright ? "bike_upright" : "bike_recumbent", x, z, ry)) return;
    const g = rig(x, z, ry); bx(g, 0.5, 0.06, 1.2, blackM, 0, 0.03, 0);
    if (upright) { tube(g, [0, 0.06, 0.3], [0, 0.85, 0.2], 0.05, blackM); pad(g, 0.26, 0.08, 0.3, 0, 0.9, 0.2); }
    else { pad(g, 0.46, 0.42, 0.55, 0, 0.32, 0.25); pad(g, 0.46, 0.55, 0.12, 0, 0.75, 0.52, -0.25); }
    tube(g, [0, 0.4, -0.45], [0, 1.15, -0.5], 0.05, blackM); tube(g, [-0.25, 1.1, -0.48], [0.25, 1.1, -0.48], 0.02, blackM); bx(g, 0.3, 0.2, 0.02, screenM, 0, 1.25, -0.52);
    rod(g, blackM, [-0.035, 0.3, -0.28], [0.035, 0.3, -0.28], 0.2); rod(g, steelM, [-0.012, 0.3, -0.28], [0.012, 0.3, -0.28], 0.207); rod(g, steelM, [-0.17, 0.3, -0.28], [0.17, 0.3, -0.28], 0.012);   // flywheel, its steel rim, crank
    for (const s of [-1, 1]) { block(g, beltM, 0.09, 0.02, 0.07, s * 0.2, 0.3 + s * 0.1, -0.28 + s * 0.06); rod(g, beltM, [s * 0.2, 0.035, -0.58], [s * 0.245, 0.035, -0.58], 0.035); }                 // pedals, transport wheels
  }
  function stepmill(x, z, ry) {
    if (model("stepmill", x, z, ry)) return;
    const g = rig(x, z, ry); pad(g, 0.88, 1.65, 0.9, 0, 0.83, -0.25);
    for (let i = 0; i < 6; i++) bx(g, 0.66, 0.04, 0.24, steelM, 0, 0.2 + i * 0.22, 0.42 - i * 0.12);
    for (const s of [-1, 1]) tube(g, [s * 0.44, 0.6, 0.55], [s * 0.44, 1.4, 0.15], 0.03, blackM);
    bx(g, 0.5, 0.3, 0.02, screenM, 0, 1.75, 0.21);
  }
  function arcTrainer(x, z, ry) {
    if (model("arc_trainer", x, z, ry)) return;
    const g = rig(x, z, ry); pad(g, 0.7, 0.35, 1.0, 0, 0.25, 0.3);
    for (const s of [-1, 1]) { bx(g, 0.18, 0.04, 0.42, steelM, s * 0.18, 0.5, 0.15); tube(g, [s * 0.25, 0.4, 0.2], [s * 0.3, 1.55, -0.3], 0.03, blackM); }
    tube(g, [0, 0.3, -0.25], [0, 1.25, -0.4], 0.06, blackM); bx(g, 0.34, 0.24, 0.03, screenM, 0, 1.35, -0.42);
  }
  function hipThrust(x, z, ry) {
    if (model("hip_thrust", x, z, ry)) return;
    const g = rig(x, z, ry); bx(g, 1.6, 0.08, 1.2, blackM, 0, 0.04, 0);
    pad(g, 1.1, 0.4, 0.3, 0, 0.35, -0.4); tube(g, [-0.7, 0.55, 0.1], [0.7, 0.55, 0.1], 0.04, redM); plates(g, -0.75, 0.55, 0.1, 2); plates(g, 0.75, 0.55, 0.1, 2);
    pad(g, 0.9, 0.12, 0.25, 0, 0.6, 0.1);
  }
  function cableTower(x, z, ry) {
    if (model("cable_tower", x, z, ry)) return;
    const g = rig(x, z, ry);
    for (const s of [-1, 1]) { bx(g, 0.45, 2.35, 0.08, redM, s * 0.75, 1.18, 0); bx(g, 0.26, 1.0, 0.16, stackM, s * 0.75, 0.6, 0.12); tube(g, [s * 0.6, 0.1, 0.25], [s * 0.6, 2.2, 0.25], 0.03, steelM);
      for (const e of [-0.07, 0.07]) rod(g, steelM, [s * 0.75 + e, 0.08, 0.12], [s * 0.75 + e, 2.25, 0.12], 0.01);
      rod(g, beltM, [s * 0.75, 1.1, 0.12], [s * 0.75, 2.2, 0.12], 0.005); rod(g, blackM, [s * 0.75 - 0.013, 2.2, 0.14], [s * 0.75 + 0.013, 2.2, 0.14], 0.055);
      block(g, blackM, 0.1, 0.16, 0.1, s * 0.6, 1.5, 0.25); rod(g, blackM, [s * 0.6 - 0.013, 1.5, 0.33], [s * 0.6 + 0.013, 1.5, 0.33], 0.045);          // sliding carriage with its pulley
      rod(g, beltM, [s * 0.6, 1.5, 0.36], [s * 0.48, 1.2, 0.55], 0.005); rod(g, padM, [s * 0.48 - 0.07, 1.18, 0.56], [s * 0.48 + 0.07, 1.18, 0.56], 0.016);   // cable out to the handle
      for (const pz of [-0.1, 0.7]) bolt(g, [s * 0.9, 0.085, pz], [s * 0.9, 0.097, pz]); }
    bx(g, 1.95, 0.08, 0.3, redM, 0, 2.35, 0); bx(g, 1.95, 0.08, 1.0, blackM, 0, 0.04, 0.3);
  }
  function jungleGym(x0, z0, x1, z1) {          // multi-station cage ("정글짐" on the plan)
    if (put("jungle_gym", new THREE.Matrix4().makeTranslation((x0 + x1) / 2, 0, (z0 + z1) / 2))) return;
    const g = rig(0, 0, 0), dx = (x1 - x0) / 3, dz = (z1 - z0) / 4;
    for (let i = 0; i <= 3; i++) for (const zz of [z0, z1]) bx(g, 0.09, 2.6, 0.09, redM, x0 + i * dx, 1.3, zz);
    for (let j = 1; j < 4; j++) for (const xx of [x0, x1]) bx(g, 0.09, 2.6, 0.09, redM, xx, 1.3, z0 + j * dz);
    for (const zz of [z0, z1]) bx(g, x1 - x0, 0.09, 0.09, redM, (x0 + x1) / 2, 2.6, zz);
    for (const xx of [x0, x1]) bx(g, 0.09, 0.09, z1 - z0, redM, xx, 2.6, (z0 + z1) / 2);
    for (let z = z0 + 0.6; z < z1; z += 1.3) tube(g, [x0 + 0.1, 2.45, z], [x1 - 0.1, 2.45, z], 0.02, steelM);
    for (const zz of [z0 + 1.0, z1 - 1.0]) { const r = rig(x0 + 1.2, zz, P / 2); barbell(r, 1.3, 0); }
    for (const [bxp, bzp] of [[x0 + 2.3, (z0 + z1) / 2], [x1 - 1.0, (z0 + z1) / 2 - 0.8]]) { const r = rig(bxp, bzp, 0); pad(r, 0.3, 0.1, 1.2, 0, 0.45, 0); for (const pz of [-0.45, 0.45]) tube(r, [0, 0.03, pz], [0, 0.4, pz], 0.035, redM); }
  }
  function dumbbellRack(x, z, len, ry) {
    if (model("dumbbell_rack", x, z, ry)) return;
    const g = rig(x, z, ry);
    for (const [y, d] of [[0.55, 0.15], [0.85, -0.15]]) bx(g, len, 0.05, 0.3, blackM, 0, y, d);
    for (let s = -len / 2 + 0.05; s <= len / 2 - 0.05; s += len / 4) tube(g, [s, 0.02, 0], [s, 0.85, 0], 0.03, blackM);
    const n = Math.floor(len / 0.3), inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), plateM, n * 4), mtx = new THREE.Matrix4();
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(P / 2, 0, 0)); let k = 0;
    for (const [y, d] of [[0.62, 0.15], [0.92, -0.15]]) for (let i = 0; i < n; i++) for (const e of [-0.12, 0.12]) {
      const r = 0.06 + (i / n) * 0.05;
      mtx.compose(new THREE.Vector3(-len / 2 + 0.15 + i * 0.3, y + r, d + e), rot, new THREE.Vector3(r, 0.07, r)); inst.setMatrixAt(k++, mtx);
    }
    for (const [y, d] of [[0.62, 0.15], [0.92, -0.15]]) for (let i = 0; i < n; i++) { const r = 0.06 + (i / n) * 0.05, hx = -len / 2 + 0.15 + i * 0.3; rod(g, steelM, [hx, y + r, d - 0.12], [hx, y + r, d + 0.12], 0.014); }   // dumbbell handles
    inst.castShadow = true; g.add(inst);
  }
  function lockers(x, z, len, h, ry, depth = 0.45, col = "locker_col") {   // dark-grey lockers, door grid drawn on the face
    if (kit?.getObjectByName(col)) {             // Blender column (0.4 x 1.9 x 0.45, doors toward local +z) repeated along the run
      const n = Math.round(len / 0.4), w = len / n, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), sc = new THREE.Vector3(w / 0.4, h / 1.9, depth / 0.45);
      for (let i = 0; i < n; i++) put(col, new THREE.Matrix4().compose(new THREE.Vector3((i + 0.5) * w - len / 2, 0, 0).applyQuaternion(q).add(new THREE.Vector3(x, 0, z)), q, sc));
      return;
    }
    const t = canvasTex(512, (g, n) => { g.fillStyle = "#4e5053"; g.fillRect(0, 0, n, n); grid(g, n, 4, "#2b2c2e", 5); g.fillStyle = "#a3a6aa"; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillRect(i * n / 4 + n / 4 - 20, j * n / 4 + n / 8 - 8, 6, 18); });
    t.repeat.set(len / 1.2, h / 1.2);
    const face = M({ map: t, roughness: 0.35, metalness: 0.35 });
    const o = new THREE.Mesh(new THREE.BoxGeometry(len, h, depth), [lockerM, lockerM, lockerM, lockerM, face, lockerM]);
    o.position.set(x, h / 2, z); o.rotation.y = ry; o.castShadow = true; return add(o);
  }

  // ---------- main hall: positions read off the plan's name tags (m) ----------
  // top row along the corridor glass, stacks toward the glass
  
  bike(3.18, 1.0, 0); bike(4.3, 1.0, 0); bike(5.4, 0.9, 0, true); bike(6.5, 0.9, 0, true);
  [7.92, 9.44, 11.03, 12.47, 13.67].forEach((x, i) => selector(x, 0.85, 0, "up", ["lat", "press", "lat", "press", "legext"][i]));
  // west column: leg machines, stacks toward the mirror wall
  selector(3.07, 4.58, P / 2, "up", "legext"); selector(2.7, 5.94, P / 2, "flat"); selector(3.0, 7.45, P / 2); hipThrust(2.67, 9.15, P / 2);
  cableTower(5.42, 9.3, P);
  jungleGym(4.99, 3.2, 8.45, 8.3);
  selector(7.71, 9.5, P);                                                  // shoulder press
  [4.37, 7.1, 8.7, 9.78].forEach((z, i) => plateLoaded(10.9, z, -P / 2, ["row", "row", "row", "tbar"][i]));    // rows: low row, DY row, seated row, T-bar
  [3.87, 5.68, 7.57, 9.53].forEach((z, i) => plateLoaded(14.5, z, P / 2, ["incline", "press", "incline", "press"][i]));  // chest: incline, pec-deck, hammer incline, chest press
  // south row in front of the mirror, on rubber
  arcTrainer(1.67, 12.5, P); arcTrainer(3.27, 12.5, P);
  legPress(4.88, 12.0, P); plateLoaded(6.28, 12.35, P); benchPress(7.97, 12.25, P);   // 12/28: the row closed up so that no bar or plate runs into its neighbour (Cliff: fine as long as it does not look odd)
  smith(9.885, 12.37, 0); powerRack(11.8, 12.28, 0); powerRack(13.69, 12.28, 0);   // Cliff: racks shifted toward pin 22
  stepmill(15.1, 12.52, P); stepmill(16.05, 12.52, P);                    // 천국의 계단 x2 against the south wall, facing the mirror
  for (let i = 0; i < 8; i++) treadmill(17.6, 3.58 + i * 1.255, -P / 2);  // 8 treadmills, consoles toward the east wall (photo 24)
  dumbbellRack(0.6, 10.3, 2.8, P / 2);                                     // dumbbells against the west mirror (photo 21)
  // water / towel cabinets in the north-east corner, hand-wash counter on the G2/H2 wall
  if (prop("low_cabinet", 17.25, 0.3)) prop("plant_pot", 18.35, 0.42, 0.6); else bx(scene, 2.2, 0.9, 0.5, woodM, 17.7, 0.45, 0.3).castShadow = true;
  if (prop("sink_counter", 18.65, 2.4, -P / 2)) prop("water_purifier", 18.62, 3.4, -P / 2);                              // photo 13
  else { const g = rig(18.65, 2.4, -P / 2); bx(g, 1.5, 0.85, 0.5, whiteM, 0, 0.43, 0); bx(g, 0.32, 1.1, 0.32, whiteM, 0.95, 0.55, 0); }
  prop("towel_locker", 2.6, -1.95) || lockers(2.6, -1.95, 1.6, 2.0, 0, 0.45);   // C2 door, corridor side: lockers + towel cubby (photo 12)
  for (const [z, r] of [[7.7, P + 0.03], [5.85, P - 0.04]]) prop("adj_bench", 0.62, z, r);                              // adjustable benches along the west mirror (photos 20, 23)
  prop("plyo_box", 12.75, 11.9, 0.05);                                                                                  // red step box by the racks (photo 11)
  // screens and lamps on the two hall columns (photo 18) and facing the treadmills
  fix("tv_wall", 4.19, 6.0); fix("tv_wall", 11.68, 5.915); for (const z of [6.9, 10.7]) fix("tv_wall", 18.88, z, -P / 2);
  const SCONCES = [[4.06, 5.6, -P / 2], [4.32, 5.6, P / 2], [11.505, 5.6, -P / 2], [11.855, 5.6, P / 2]].filter(([x, z, r]) => fix("sconce", x, z, r));
  fix("exit_sign", -1.86, -0.7, P / 2); fix("exit_sign", 36.3, 3.028, P);
  // under the ceiling (shown with it, inside the walk only): air conditioners, speakers, cameras
  for (const [x, z] of [[4.4, 6.6], [10.8, 6.6], [17.2, 6.6], [7.6, 11.7]]) fix("ac_cassette", x, z, 0, 0, true);
  for (const [x, z] of [[27, 2.6], [22, 1.4], [40, 1.6], [-4, 8]]) fix("ac_cassette", x, z, 0, -0.03, true);              // set into the lowered ceilings: only the panel shows
  for (const [x, z, r] of [[7.6, 1.7, 0.6], [7.6, 8.4, 2.4], [14.0, 1.7, -0.6], [14.0, 8.4, -2.4]]) fix("speaker", x, z, r, 0, true);
  for (const [x, z, y] of [[9.3, 0.55, 0], [1.0, 12.3, 0], [18.2, 12.4, 0], [20, -1.1, -0.25], [36, -1.1, -0.25]]) fix("cctv", x, z, 0, y, true);
  lockers(15.3, -1.97, 7.2, 1.8, 0, 0.37, "locker_col7");                                 // corridor shoe lockers (photos 7, 8)

  // ---------- stretch / PT rooms ----------
  const matM = M({ color: 0x2e62b0, roughness: 0.85 }), ballM = M({ color: 0x6b2fc0, roughness: 0.35 });
  for (const x of [19.9, 21.6, 23.3]) bx(scene, 1.0, 0.012, 1.9, matM, x, 0.008, 1.1);                    // 3 mats, stretching room
  for (const x of [20.2, 21.0, 21.8, 22.6, 23.4, 24.2]) bx(scene, 0.6, 0.012, 1.15, matM, x, 0.156, 4.75); // mats on the PT deck
  for (const [x, z, r] of [[24.35, 3.45, 0.4], [23.6, 3.6, 2.1]]) if (!prop("gym_ball", x, z, r)) { const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 20), ballM)); b.position.set(x, 0.32, z); b.castShadow = true; }
  prop("balance_dome", 22.6, 3.5); prop("step_platform", 21.35, 3.5, 0.03); prop("slant_board", 20.25, 3.55, P - 0.1);     // photo 14
  for (const z of [4.45, 4.72]) prop("mat_roll", 19.6, z, P / 2 + (z - 4.5) * 0.3, 0.15); prop("mat_stand", 24.98, 1.02, -P / 2);   // rolled mats on the deck, mats on end by the wall (photo 16)
  bx(scene, 0.36, 2.0, 0.6, woodM, 24.98, 1.0, 0.5);                                                         // tool cabinet

  // ---------- lounge: info desk (plan), water + cabinets (photo 5) ----------
  if (!prop("info_desk", 31.4, 1.85, P)) { const g = rig(31.4, 2.15, 0); bx(g, 2.0, 1.05, 0.6, whiteM, 0, 0.52, 0); bx(g, 2.05, 0.04, 0.65, woodM, 0, 1.06, 0); pad(g, 0.5, 0.1, 0.5, -0.2, 0.48, 0.65); }
  if (prop("cabinet_niche", 31.2, 3.0, P)) prop("water_purifier", 32.15, 3.0, P);
  else { const g = rig(31.2, 3.0, P); bx(g, 1.4, 2.4, 0.45, woodM, 0, 1.2, 0); bx(g, 0.32, 1.1, 0.32, whiteM, -0.95, 0.55, 0); }
  // tanning (Cliff: the room behind the lounge): two wooden tanning boxes (photo 6)
  for (const x of [29.1, 30.4]) { if (prop("sauna_box", x, 4.9, P + (x - 29.7) * 0.05)) continue; const g = rig(x, 4.9, P); bx(g, 0.9, 0.85, 1.0, woodM, 0, 0.45, 0); bx(g, 0.6, 0.35, 0.25, woodM, 0, 1.05, 0.3); }
  // tanning sign + plant on the lobby wall, gold mirror beside (photo 10)
  { // TANNING'S COOL light box (photo 10), drawn in the sign's own type
    const c = document.createElement("canvas"); c.width = 1024; c.height = 410; const g = c.getContext("2d");
    g.fillStyle = "#fbfaf7"; g.fillRect(0, 0, 1024, 410); g.strokeStyle = g.fillStyle = "#4b4d55"; g.lineWidth = 22; g.lineCap = "round";
    const cx = 200, cy = 205; g.beginPath(); g.arc(cx, cy, 52, 0, 7); g.stroke();
    for (let k = 0; k < 8; k++) { const a = k * P / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); g.lineTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140); g.stroke(); }
    g.textBaseline = "middle"; g.textAlign = "center"; g.font = '700 150px "Barlow Semi Condensed", Arial Narrow, sans-serif'; g.fillText("TANNING'S", 640, 140);
    g.font = '700 132px "Barlow Semi Condensed", Arial Narrow, sans-serif'; g.fillText("COOL", 640, 300); g.fillRect(470, 296, 60, 12); g.fillRect(750, 296, 60, 12);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const side = M({ color: 0xfbfaf7, emissive: 0x8a8378 }), face = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    bx(scene, 1.5, 0.6, 0.12, [side, side, side, side, side, face], 33.6, 1.9, 3.02);
  }
  if (!prop("plant_pot", 33.6, 2.75)) { const pot = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 24), whiteM)); pot.position.set(33.6, 0.21, 2.8);
    const leaves = add(new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), M({ color: 0x3f7a3a, roughness: 0.8 }))); leaves.position.set(33.6, 0.75, 2.8); leaves.scale.y = 1.2; }
  { const gm = add(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.2), M({ color: 0xc9a66b, metalness: 1, roughness: 0.15 }))); gm.position.set(34.8, 1.25, 3.03); gm.rotation.y = P; }
  // consultation (Cliff: the small room past the lobby): desk, monitor, chairs, InBody
  if (!prop("consult_set", 38.4, 1.7, P)) { const g = rig(38.4, 1.7, P); bx(g, 1.8, 0.05, 0.7, woodM, 0, 0.74, 0); for (const s of [-0.85, 0.85]) bx(g, 0.05, 0.72, 0.65, whiteM, s, 0.36, 0);
    bx(g, 0.6, 0.37, 0.03, blackM, -0.3, 1.02, 0.2); for (const [cx, cz] of [[0, 0.6], [-0.4, -0.6], [0.4, -0.6]]) pad(g, 0.46, 0.08, 0.46, cx, 0.46, cz); }
  if (!prop("inbody", 36.9, 0.8, P / 2)) { const g = rig(36.9, 0.8, P / 2); pad(g, 0.5, 0.08, 0.6, 0, 0.04, 0.1); tube(g, [0, 0.08, -0.15], [0, 1.0, -0.2], 0.06, whiteM); pad(g, 0.42, 0.32, 0.1, 0, 1.12, -0.18, -0.4); }

  // ---------- locker room + showers (left block) ----------
  lockers(-6.85, 7.2, 2.6, 2.0, P / 2, 0.42);    // west wall
  lockers(-5.2, 8.85, 3.0, 2.0, P, 0.42);        // south wall
  lockers(-6.3, 5.65, 0.8, 2.0, 0, 0.42);
  lockers(-1.7, 8.8, 4.4, 2.0, -P / 2, 0.42);    // strip next to the hall
  prop("low_cabinet", -3.3, 6.75) || bx(scene, 1.4, 0.85, 0.45, woodM, -3.3, 0.43, 6.75);   // 하부장 (low cabinet)
  prop("washer", -6.95, 4.6, P / 2) || bx(scene, 0.7, 0.9, 0.6, whiteM, -6.9, 0.45, 4.6);     // washing machine
  for (const x of [-3.55, -0.65]) prop("shoe_rack", x, 5.05, P) || bx(scene, 1.05, 1.0, 0.35, lockerM, x, 0.5, 5.05);   // shoe racks
  { const chromeM = M({ color: 0xffffff, roughness: 0.1, metalness: 1 });
    for (const [x, z] of [[-6.5, 10.3], [-5.2, 10.3], [-3.9, 10.3], [-2.7, 10.3], [-3.4, 11.9], [-2.6, 11.9], [-6.9, 11.8]]) {
      if (fix("shower_set", x, z - 0.02)) continue;
      tube(scene, [x, 1.2, z], [x, 2.1, z], 0.015, chromeM); const hd = add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.03, 20), chromeM)); hd.position.set(x, 2.12, z + 0.15);
    }
    for (const x of [-6.1, -4.9, -3.6]) { const p = add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.0, 1.0), glassM)); p.position.set(x, 1.0, 10.0); }
  }

  // ---------- entrance (east end): ivory header with the real gold logo ----------
  const logoTex = tex.load("assets/img/logo-gold.webp"); logoTex.colorSpace = THREE.SRGBColorSpace; logoTex.anisotropy = 8;
  const logo = add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.41), M({ map: logoTex, transparent: true, alphaTest: 0.25, metalness: 0.3, roughness: 0.45 })));
  logo.position.set(33.6, 1.75, -2.08);          // K1: gold logo on the corridor wall (photo 9)

  { // white painted brick behind the gold logo (photo 9): running bond drawn in code, the joints sunk
    const draw = (bg, joint) => (g, n) => { g.fillStyle = bg; g.fillRect(0, 0, n, n); g.fillStyle = joint; const rows = 8, bw = n / 4, bh = n / rows;
      for (let r = 0; r < rows; r++) { g.fillRect(0, r * bh, n, 5); for (let c = 0; c < 5; c++) g.fillRect(((c + (r % 2) * 0.5) * bw) % n, r * bh, 5, bh); } };
    const map = canvasTex(512, (g, n) => { draw("#f6f5f1", "#deddd6")(g, n); speckle(g, n, 6000, "120,120,115", 0.05); }), nrm = normalFrom(canvasTex(512, draw("#fff", "#555")).image, 2.2);
    for (const t of [map, nrm]) t.repeat.set(5.2 / 0.84, H / 0.56);
    const brick = M({ map, normalMap: nrm, roughness: 0.8 });
    bx(walls, 5.2, H, 0.08, [wallM, wallM, capM, wallM, brick, brick], 33.6, H / 2, -2.14); }

  // ---------- glowing LED lines (both looks) ----------
  const strip = (x1, z1, x2, z2, color, k, y = 0.04, t = 0.05) => {
    const len = Math.hypot(x2 - x1, z2 - z1), m = new THREE.Mesh(new THREE.BoxGeometry(len, t, t), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    m.material.color.multiplyScalar(k); m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); return add(m);
  };
  // white along the foot of every mirror (as in the PT-room photo)
  for (const [x1, z1, x2, z2] of [[0.08, 3.4, 0.08, 12.9], [0.2, 13.0, 18.7, 13.0], [19.15, 0.3, 19.15, 2.6], [19.3, 5.28, 24.8, 5.28]]) strip(x1, z1, x2, z2, 0xffffff, 3.2);
  for (const [x1, z1, x2, z2] of [[19.15, 0.3, 19.15, 2.6], [19.3, 5.28, 24.8, 5.28]]) strip(x1, z1, x2, z2, 0xffffff, 2.6, 2.62);      // and along the top of the room mirrors (photos 15, 16)
  // red: free-weight floor edges and the jungle-gym pad; gold: the corridor line that leads to the logo
  const RED = 0xff2418;
  for (const [x1, z1, x2, z2] of [[4.2, 11.0, 15.6, 11.0], [4.2, 0.1, 4.2, 11.0],
    [4.8, 3.0, 8.65, 3.0], [8.65, 3.0, 8.65, 8.5], [8.65, 8.5, 4.8, 8.5], [4.8, 8.5, 4.8, 3.0]]) strip(x1, z1, x2, z2, RED, 3.5);
  strip(-2.2, -2.05, 37.2, -2.05, 0xffffff, 2.4);

  flushModels();
  const partCount = flushParts();
  const beams = [];
  // ---------- night look (default; ?day = the plain bright version) ----------
  // no extra real lights: dimmer walls + dark glossy floor + painted light pools and soft beams under the ceiling LEDs
  if (night) {
    wallM.color.set(0xffffff); wallM.emissive.set(0x2a2a2a); wallM.emissiveMap = wallTex;   // brighter ivory (Cliff): lifted so the dim night light does not turn it beige
    scene.traverse((o) => {
      if (o.isMesh && o.geometry.type === "PlaneGeometry" && o.position.y < 0.02 && o.material.map) {
        const rubber = o.material.roughness > 0.5 && !o.userData.gloss; if (rubber) o.material.color.setScalar(0.75); else o.material.color.set(0xf4eee4); if (!rubber && !o.material.roughnessMap) o.material.roughness = 0.2;   // white glossy tile (Cliff), 12/28: a touch warmer and softer, toward the photos ("살짝")
      }
    });
    const grad = (w, h, stops, radial) => {
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
      const f = radial ? g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2) : g.createLinearGradient(0, 0, 0, h);
      stops.forEach(([o, a]) => f.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = f; g.fillRect(0, 0, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const glow = (map, color, opacity) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const poolM = glow(grad(256, 256, [[0, 0.9], [0.35, 0.45], [1, 0]], true), 0xfff6ee, 0.32);
    const beamM = glow(grad(8, 256, [[0, 0.5], [0.6, 0.06], [1, 0]], false), 0xfff0dc, 0.07);
    const POOLS = [[3, 2.8, 2.2], [9.5, 2.6, 2.4], [15.6, 3.2, 2.2], [3, 7, 2.2], [11.8, 7, 2.4], [15.6, 8.4, 2.2], [2.4, 11.4, 2.2], [9.5, 11.8, 2.6], [14.4, 12, 2.2],
      [6, -1.1, 1.6], [14, -1.1, 1.6], [22, -1.1, 1.6], [30, -1.1, 1.6], [38.1, -1.1, 1.8], [22, 1.4, 2], [22, 4.1, 2], [28.6, 1.6, 1.8], [30, 4.4, 1.4],
      [38.4, 1.5, 1.6], [-4.6, 7.2, 2], [-4.6, 11.4, 1.8], [-1.2, 1.5, 1.2]];
    for (const [x, z, r] of POOLS) {
      const p = add(new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), poolM)); p.rotation.x = -P / 2; p.position.set(x, 0.025, z); p.renderOrder = 3;
      const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, r * 0.55, H - 0.05, 28, 1, true), beamM.clone())); b.position.set(x, (H - 0.05) / 2, z); b.renderOrder = 4; b.userData.r = r * 0.55; b.userData.low = z < 0 || x > 19 || x < 0; beams.push(b);   // low = under a lowered ceiling: downlights there, no tall shafts
    }
    { // each wall lamp washes the column under it (photo 18): a fan of light drawn in code, brightest at the lamp
      const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), f = g.createRadialGradient(64, 0, 0, 64, 0, 128);
      [[0, 0.95], [0.2, 0.5], [0.55, 0.14], [1, 0]].forEach(([o, a]) => f.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const washM = glow(t, 0xfff1dc, 0.6);
      for (const [x, z, r] of SCONCES) { const w = add(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.25), washM)); w.position.set(x + Math.sin(r) * 0.004, 1.84 - 0.625, z + Math.cos(r) * 0.004); w.rotation.y = r; w.renderOrder = 3; } }
  }

  // everything casts / receives the static shadow
  scene.traverse((o) => { if (o.isMesh && !o.material.transparent && o.geometry.type !== "PlaneGeometry") { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- contact shade: whatever stands within 0.45 m of the floor, seen once from below and blurred ----------
  // (the dark that grounds machines and wall feet; drawn once, costs one flat plane afterwards)
  const contact = (() => {
    const X0 = -8, X1 = 50, Z0 = -2.6, Z1 = 14.4, W = 2048, Hh = Math.round(W * (Z1 - Z0) / (X1 - X0));
    const rt = new THREE.WebGLRenderTarget(W, Hh), cam = new THREE.OrthographicCamera((X0 - X1) / 2, (X1 - X0) / 2, (Z1 - Z0) / 2, (Z0 - Z1) / 2, 0, 0.45);
    cam.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2); cam.rotation.x = P / 2;      // looks straight up: image x = plan x, image up = plan z
    const off = []; scene.traverse((o) => { if (o.isMesh && o.visible && (o.material.isMeshBasicMaterial || o.material.transparent || (o.geometry.type === "PlaneGeometry" && o.position.y < 0.03))) { o.visible = false; off.push(o); } });
    const bg = scene.background, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), was = renderer.getRenderTarget();
    scene.background = null; scene.overrideMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });      // white = touching the floor
    renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    const px = new Uint8Array(W * Hh * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, Hh, px);
    renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha); scene.overrideMaterial = null; scene.background = bg; off.forEach((o) => (o.visible = true)); rt.dispose();
    const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const a = mk(W, Hh), ag = a.getContext("2d"), img = ag.createImageData(W, Hh);
    for (let i = 0; i < W * Hh; i++) img.data[i * 4 + 3] = px[i * 4];                  // black, as opaque as the thing above is close
    ag.putImageData(img, 0, 0);
    const shrink = (src, k) => { const c = mk(src.width / k, src.height / k), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, c.width, c.height); return c; };
    const out = mk(W / 2, Hh / 2), og = out.getContext("2d"), near = shrink(shrink(a, 2), 2), wide = shrink(shrink(near, 2.5), 2.5);   // scaling down and back up is the blur (works in every browser)
    og.imageSmoothingQuality = "high"; og.globalAlpha = 0.6; og.drawImage(near, 0, 0, out.width, out.height); og.drawImage(wide, 0, 0, out.width, out.height);
    const t = new THREE.CanvasTexture(out); t.colorSpace = THREE.SRGBColorSpace;
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false })));
    m.rotation.x = -P / 2; m.position.set((X0 + X1) / 2, 0.02, (Z0 + Z1) / 2); m.renderOrder = 2; return m;
  })();
  // dust hanging in the light shafts (only inside them: air you can see, not glitter)
  let motes = null;
  if (beams.length) {
    const mp = [];
    for (const b of beams) for (let i = 0; i < 26; i++) { const h = 0.15 + rnd() * (H - 0.4), rr = (0.1 + (b.userData.r - 0.1) * (1 - h / H)) * Math.sqrt(rnd()), a = rnd() * P * 2; mp.push(b.position.x + Math.cos(a) * rr, h, b.position.z + Math.sin(a) * rr); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(mp, 3));
    const dot = canvasTex(32, (g, n) => { const f = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); f.addColorStop(0, "rgba(255,255,255,1)"); f.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = f; g.fillRect(0, 0, n, n); });
    motes = add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.013, map: dot, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
  return { walls, logo, mirrors, beams, contact, motes, partCount, overhead };
}
