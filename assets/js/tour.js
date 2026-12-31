// 비바짐 3D 투어: 도면 치수(m)로 세운 공간을 스크롤 카메라로 통과한다.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildGym, H } from "./gym.js?v=36";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.getElementById("gl");
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
catch (e) { renderer = null; }
if (!renderer || reduce || !window.gsap) { canvas.remove(); document.body.classList.remove("gl"); }
else start().catch(() => { canvas.remove(); document.body.classList.remove("gl"); });

async function start() {
const mobile = matchMedia("(max-width: 820px)").matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.5));
renderer.toneMapping = THREE.AgXToneMapping;          // neutral, photo-like highlight roll-off
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                // nothing moves: the soft shadows are drawn once

const QS = new URLSearchParams(location.search), FIXT = QS.has("t") ? +QS.get("t") : null;   // ?t=0.72 holds one view, ?q=high|low pins the quality
const scene = new THREE.Scene();
const roomEnv = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = roomEnv;
scene.environmentIntensity = 0.4;
scene.fog = new THREE.Fog(0x070605, 70, 150);
const camera = new THREE.PerspectiveCamera(mobile ? 70 : 55, 1, 0.1, 300);
const P = Math.PI;

// ---------- light: soft overhead key (ceiling lights) + warm fill ----------
const NIGHT = !location.search.includes("day");
scene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a8074, NIGHT ? 0.5 : 0.8));
const key = new THREE.DirectionalLight(0xfff1de, NIGHT ? 0.75 : 2.0);
key.position.set(24, 50, 13); key.target.position.set(19, 0, 5);
key.castShadow = true; key.shadow.mapSize.set(mobile ? 2048 : 4096, mobile ? 2048 : 4096); key.shadow.radius = 4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, { left: -32, right: 32, top: 20, bottom: -20, near: 1, far: 120 });
scene.add(key, key.target);
for (const [x, z] of [[5, 4], [12, 9], [16, 4], [3, 10], [22, 2.5], [29, 2], [6, -1.1], [22, -1.1], [38, -1.1], [-4.5, 9]]) { const low = z < 0 || x > 19 || x < 0; if (low && QS.has("dump")) continue;   // the light bake gets every downlight instead (below)
  const l = new THREE.PointLight(0xfff8f0, NIGHT ? 4 : 3, 8, 1.6); l.position.set(x, low ? 2.0 : 2.9, z); scene.add(l); }   // under the lowered ceilings outside the hall

// ---------- the store itself: measured walls + equipment where the plan names them (shared with floorplan.html) ----------
if (NIGHT) { scene.environmentIntensity = 0.18; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +(QS.get("exp") || 1.12); scene.fog = new THREE.Fog(0xe6e5e2, 30, 120); }
const { logo, walls, mirrors, beams, contact, motes, partCount, overhead } = await buildGym(scene, renderer, { night: NIGHT });
canvas.dataset.parts = partCount;   // how many small parts were placed (readable from outside, for checking)
const gear = scene.children.filter((o) => (o.isGroup && o !== walls) || (o.isMesh && o.geometry.type !== "PlaneGeometry" && !o.material.isMeshBasicMaterial));   // everything that drops in during the opening

// ---------- ceiling (only seen at eye height): flat slabs, round ducts, LED strips like the real store ----------
const ceiling = new THREE.Group(); scene.add(ceiling); ceiling.add(overhead);
// the hall has no finished ceiling: the slab and everything under it is painted white (photos 4, 17-19, 24); the corridor and the rooms have a plain lowered ceiling with downlights (photos 7, 8, 15)
const ceilM = new THREE.MeshStandardMaterial({ color: NIGHT ? 0xd9d9d8 : 0xd9d9d9, roughness: 0.95, side: THREE.DoubleSide });
const dropM = new THREE.MeshStandardMaterial({ color: 0xe9e9e7, roughness: 0.9, side: THREE.DoubleSide, emissive: NIGHT ? 0x444444 : 0x000000 }), DROP = 2.72;   // lifted like the walls: only bounce light reaches a ceiling, and the scene has none
for (const [x1, z1, x2, z2, y, m] of [[-0.2, 0, 19, 13.3, H, ceilM], [-2.3, -2.3, 49.4, 0, DROP, dropM], [19, 0, 32.5, 5.6, DROP, dropM], [32.4, 0, 45, 3.1, DROP, dropM], [-7.4, 3.3, -0.2, 13.9, DROP, dropM], [-2.3, 0, -0.2, 3.3, DROP, dropM]]) {
  const c = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), m); c.rotation.x = P / 2; c.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); ceiling.add(c);
}
for (const [x1, z1, x2, z2] of [[-0.2, 0.0, 19, 0.0], [-2.3, -2.25, 49.4, -2.25]]) {          // the step between the lowered ceiling and the slab, and the band over the shopfront glass
  const f = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, H - DROP, 0.05), dropM); f.position.set((x1 + x2) / 2, (H + DROP) / 2, z1); ceiling.add(f); }
{ // downlights: two rows down the corridor, a loose grid in the rooms (glowing discs, one draw call)
  const at = []; for (let x = -1.4; x < 48.5; x += 1.5) at.push([x, -1.6], [x, -0.6]);
  for (let x = 20.2; x < 32; x += 2.1) for (const z of [1.1, 2.6, 4.4]) at.push([x, z]);
  for (let x = 33.6; x < 44.5; x += 2.1) for (const z of [0.9, 2.2]) at.push([x, z]);
  for (let x = -6.6; x < -0.6; x += 1.7) for (let z = 4.2; z < 13.5; z += 1.8) at.push([x, z]); at.push([-1.25, 0.9], [-1.25, 2.4]);
  const dm = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); dm.color.multiplyScalar(2.4);
  const im = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 16), dm, at.length), ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.045, 0.062, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), at.length), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(P / 2, 0, 0));
  at.forEach(([x, z], i) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, DROP - 0.004, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m); ring.setMatrixAt(i, m); }); ceiling.add(im, ring);
  if (QS.has("dump")) window.__bakeLamps = at.map(([x, z]) => [x, DROP - 0.1, z, 0.45]); }   // only while exporting the scene for the light bake: the rooms are lit by their downlights, as in the store
const duct = new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: 0.5, metalness: 0.2 });
for (const z of [3, 10]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 18.6, 20), duct); d.rotation.z = P / 2; d.position.set(9.5, 2.85, z); ceiling.add(d); }
const led = (x, z, len, rotY, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); m.material.color.multiplyScalar(k); m.position.set(x, H - 0.05, z); m.rotation.y = rotY; ceiling.add(m); };
for (let x = 2; x < 19; x += 3.2) led(x, 6.6, 11.5, P / 2, 2.2);
{ // what hangs under the slab in the store photos, all painted white: branch ducts, air outlets, sprinkler pipes with heads, a cable tray, hangers (2 draw calls)
  const cyl = [], box = [], still = new THREE.Quaternion(), alongX = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, P / 2)), alongZ = new THREE.Quaternion().setFromEuler(new THREE.Euler(P / 2, 0, 0));
  const C = (x, y, z, r, len, q = still) => cyl.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(r, len, r)));
  const B = (x, y, z, w, h, d) => box.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), still, new THREE.Vector3(w, h, d)));
  for (let x = 3.6; x < 18; x += 3.2) { C(x, 2.86, 6.5, 0.11, 7, alongZ); for (const z of [4.4, 6.5, 8.6]) C(x, 2.74, z, 0.17, 0.03); }      // branch ducts between the two mains, round outlets under them
  for (const z of [3, 10]) for (let x = 1.5; x < 19; x += 2.4) { C(x, 3.03, z, 0.012, 0.34); B(x, 2.85, z, 0.03, 0.47, 0.47); }            // hanger rods and straps of the main ducts
  for (const z of [1.5, 5.0, 8.1, 11.7]) { C(9.4, 2.97, z, 0.024, 19, alongX);                                                           // sprinkler mains
    for (let x = 0.8; x < 19; x += 2.3) { C(x, 2.9, z, 0.012, 0.14); C(x, 2.82, z, 0.035, 0.025); } }                                    // drops and heads
  for (const x of [0.9, 17.6]) { B(x, 2.93, 6.65, 0.32, 0.05, 13.1); for (let z = 0.8; z < 13; z += 1.6) { B(x, 2.93, z, 0.36, 0.07, 0.03); C(x - 0.17, 3.07, z, 0.006, 0.26); C(x + 0.17, 3.07, z, 0.006, 0.26); } }   // cable trays with their rungs and rods
  for (let x = 2; x < 19; x += 3.2) for (let z = 1.6; z < 12.5; z += 2.6) C(x, 3.17, z, 0.004, 0.06);                                    // clips of the light lines
  for (let x = 3.6; x < 18; x += 3.2) B(x, 3.15, 6.65, 0.34, 0.1, 13.25);                                                                // slab ribs between the light lines
  for (const [z, s] of [[0.42, 1], [12.86, -1]]) { [[0, 0.034], [0.1, 0.022], [0.17, 0.022], [0.24, 0.014]].forEach(([d, r]) => C(9.4, 3.05, z + s * d, r, 19.1, alongX));   // pipe runs along the two long walls, on trapeze hangers
    for (let x = 0.9; x < 19; x += 2.4) { B(x, 3.005, z + s * 0.11, 0.03, 0.02, 0.4); for (const d of [-0.07, 0.29]) C(x, 3.1, z + s * d, 0.005, 0.19); } }
  for (let x = 2; x < 19; x += 3.2) { C(x + 0.09, 3.185, 6.6, 0.009, 11.5, alongZ); B(x + 0.09, 3.175, 0.95, 0.1, 0.05, 0.1); }             // conduit and junction box feeding each light line
  const put = (geo, list) => { const im = new THREE.InstancedMesh(geo, duct, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); ceiling.add(im); };
  put(new THREE.CylinderGeometry(1, 1, 1, 14), cyl); put(new THREE.BoxGeometry(1, 1, 1), box);
}

// ---------- outside: the B1 shopping-arcade corridor of 대신센트럴자이, entrance on the storefront ----------
function canvasTex(size, draw) {
  const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const speckle = (g, n, count, rgb, alpha) => { for (let i = 0; i < count; i++) { g.fillStyle = "rgba(" + rgb + "," + (alpha * Math.random()) + ")"; g.fillRect(Math.random() * n, Math.random() * n, 2, 2); } };
const stoneTex = canvasTex(1024, (g, n) => {             // large-format grey stone tiles, 1.2 m
  const s = n / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 34 + Math.random() * 10; g.fillStyle = "rgb(" + v + "," + (v - 2) + "," + (v - 3) + ")"; g.fillRect(i * s, j * s, s, s); }
  speckle(g, n, 30000, "160,150,140", 0.06); g.strokeStyle = "#1a1917"; g.lineWidth = 3;
  for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, n); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(n, k * s); g.stroke(); }
});
stoneTex.repeat.set(70 / 4.8, 5.2 / 4.8);
const arcadeFloor = new THREE.Mesh(new THREE.PlaneGeometry(70, 5.2), new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.18 }));
arcadeFloor.rotation.x = -P / 2; arcadeFloor.position.set(21, 0.004, -4.9); scene.add(arcadeFloor);
const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); scene.add(o); return o; };
const ivoryM = new THREE.MeshStandardMaterial({ color: 0xece5d8, roughness: 0.85 }), concreteM = new THREE.MeshStandardMaterial({ color: 0x9c9890, roughness: 0.8 });
for (let x = -8; x <= 56; x += 8.4) box(0.7, 3.4, 0.7, concreteM, x, 1.7, -6.3);      // structural columns
const shopGlassM = new THREE.MeshStandardMaterial({ color: 0x1d2226, metalness: 0.6, roughness: 0.15 });
const signColors = [0xfff1d6, 0xd9ecff, 0xffe0e0, 0xfff1d6, 0xe8ffe6];
for (let i = 0; i < 7; i++) {                            // shop fronts across the narrow arcade, facing the gym
  const x = -4 + i * 9.6;
  box(8.6, 3.2, 0.25, ivoryM, x, 1.6, -7.5); box(7.4, 2.4, 0.06, shopGlassM, x, 1.25, -7.35);
  box(3.2, 0.45, 0.08, new THREE.MeshBasicMaterial({ color: signColors[i % 5], toneMapped: false }), x, 2.85, -7.3).material.color.multiplyScalar(1.3);
}
const arcade = new THREE.PointLight(0xfff6ea, 10, 30, 1.2); arcade.position.set(30, 3.2, -4.9); scene.add(arcade);
// entrance: ivory header over glass double doors (plan: x 37.4-38.8 on the storefront), the real gold logo on it
const DX = 38.1;
box(3.0, 2.1, 0.22, ivoryM, DX, 3.45, -2.42);
const sign = logo.clone(); sign.scale.setScalar(0.75); sign.position.set(DX, 3.45, -2.54); sign.rotation.y = P; scene.add(sign);
box(3.2, 0.04, 0.1, new THREE.MeshStandardMaterial({ color: 0xc9a66b, metalness: 1, roughness: 0.22 }), DX, 2.37, -2.5);
const signGlow = new THREE.SpotLight(0xffe4b8, 9, 7, 0.5, 0.7, 1.5); signGlow.position.set(DX, 4.6, -4.2); signGlow.target = sign; scene.add(signGlow);
const glassM = new THREE.MeshPhysicalMaterial({ color: 0xdfeae8, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false, envMapIntensity: 3 }); glassM.userData.shine = 3;
glassM.userData.shine = 3;   // the door glass mirrors the hall like the other glass
const frameM = new THREE.MeshStandardMaterial({ color: 0xbfc3c7, metalness: 1, roughness: 0.3 });
function glassDoor(x) {
  const g = new THREE.Group(); g.position.set(x, 0, -2.3); scene.add(g);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.66, 2.3, 0.02), glassM); pane.position.y = 1.2; g.add(pane);
  for (const [w, h, d, y, xx] of [[0.04, 2.4, 0.05, 1.2, -0.35], [0.04, 2.4, 0.05, 1.2, 0.35], [0.74, 0.05, 0.05, 2.38, 0], [0.74, 0.1, 0.05, 0.05, 0]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameM); f.position.set(xx, y, 0); g.add(f); }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 12), frameM); bar.position.set(x < DX ? 0.25 : -0.25, 1.15, -0.06); g.add(bar);
  return g;
}
const doorL = glassDoor(DX - 0.35), doorR = glassDoor(DX + 0.35);
renderer.shadowMap.needsUpdate = true;
// the surface programs are prepared before anything is drawn with them: many at once and off the page's own thread (KHR_parallel_shader_compile),
// instead of one after another inside the first draw. Same programs, same picture: a first visit only waits a few seconds less. (12/31)
const prepRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });   // same kind of target as the reflection captures and the composer, so the same programs are built
const prepare = async () => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(prepRT);
  try {
    const list = []; scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) list.push(o); });
    let t = performance.now();                           // writing the programs out is the page's own work (about a second in one go): done in slices of 10 ms, so the opening letters keep moving
    for (const o of list) { renderer.compile(o, camera, scene); if (performance.now() - t > 10) { await (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r))); t = performance.now(); } }
    await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 8000))]);   // never waits for ever: after 8 s the store is drawn the old way (programs built while it is drawn)
  } catch (e) {}
  renderer.setRenderTarget(was); };
await prepare();
// mirrors: one reflection of the hall captured from its middle (cheap, reads as a mirror instead of grey metal)
const hallEnv = (() => { const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }), cube = new THREE.CubeCamera(0.1, 80, rt);
  cube.position.set(9.5, 1.6, 6.5); scene.add(cube); mirrors.forEach((m) => (m.visible = false)); cube.update(renderer, scene);
  // each mirror gets its own reflection, taken a few metres in front of it, so it shows the machines next to it
  for (const m of mirrors) {
    const r = new THREE.WebGLCubeRenderTarget(256), c = new THREE.CubeCamera(0.1, 60, r); c.position.set(...m.userData.probe); scene.add(c); c.update(renderer, scene);
    m.material.envMap = r.texture; m.material.needsUpdate = true;
  }
  mirrors.forEach((m) => (m.visible = true)); return rt.texture; })();
{ const was = scene.environmentIntensity;                                  // steel and paint mirror this gym, not a stock room...
  scene.environment = new THREE.PMREMGenerator(renderer).fromCubemap(hallEnv).texture; scene.environmentIntensity = NIGHT ? 0.5 : 0.6;
  // ...but the white walls and the ceiling keep the neutral room light, or the red frames tint them pink (Cliff: white, never warm)
  const keep = new Set(); walls.traverse((o) => { if (o.isMesh && Array.isArray(o.material)) o.material.forEach((m) => keep.add(m)); });
  keep.forEach((m) => { m.envMap = roomEnv; m.envMapIntensity = was; m.needsUpdate = true; });
  // black frames, pads, plates and glass mirror the hall more strongly than the rest: their shape reads from the highlights (a rim of light), not from their colour
  const seen = new Set(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.userData.shine && !seen.has(m)) { seen.add(m); m.envMap = scene.environment; m.envMapIntensity = scene.environmentIntensity * m.userData.shine; m.needsUpdate = true; } }); }

// ?clay: every solid surface as bare clay (its own shade kept), everything see-through hidden: to judge the shapes on their own, next to the finished look
if (QS.has("clay")) { const clay = [0, 1].map((v) => new THREE.MeshStandardMaterial({ color: 0xa8a6a2, roughness: 0.92, vertexColors: !!v }));
  scene.traverse((o) => { if (!o.isMesh && !o.isPoints) return; const m = [].concat(o.material)[0];
    if (o.isMesh && m.isMeshStandardMaterial && !m.transparent) o.material = clay[+!!o.geometry.attributes.color]; else if (!m.isMeshBasicMaterial || m.transparent) o.visible = false; }); }

// ---------- light computed ahead of time in Blender (blender/bake_light.py): a 3D grid of "how bright is it here compared with around here" ----------
// every lit surface is multiplied by it: corners, the space under ducts and between machines go darker, what hangs under the LED lines brighter
const lightVol = QS.has("dump") || QS.get("lv") === "off" ? null : await (async () => { try {
  const g = await (await fetch(new URL("../models/light.json?v=4", import.meta.url))).json(), img = await new THREE.ImageLoader().loadAsync(new URL("../models/light.png?v=4", import.meta.url).href);
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const px = x.getImageData(0, 0, c.width, c.height).data, d = new Uint8Array(g.nx * g.nz * g.ny);
  for (let y = 0; y < g.ny; y++) for (let z = 0; z < g.nz; z++) for (let i = 0; i < g.nx; i++) d[i + z * g.nx + y * g.nx * g.nz] = px[((Math.floor(y / g.cols) * g.nz + z) * c.width + (y % g.cols) * g.nx + i) * 4];
  const t = new THREE.Data3DTexture(d, g.nx, g.nz, g.ny); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { t, min: new THREE.Vector3(g.x0, g.z0, g.y0), size: new THREE.Vector3(g.x1 - g.x0, g.z1 - g.z0, g.y1 - g.y0), k: { value: QS.has("lv") ? +QS.get("lv") : 1.4 } };
} catch (e) { return null; } })();
if (lightVol) { const seen = new Set(), U = { uLv: { value: lightVol.t }, uLvMin: { value: lightVol.min }, uLvSize: { value: lightVol.size }, uLvK: lightVol.k };
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial && !seen.has(m)) { seen.add(m);
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLvPos;").replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 lvP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nlvP = instanceMatrix * lvP;\n#endif\nvLvPos = (modelMatrix * lvP).xyz; }");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nprecision highp sampler3D;\nuniform sampler3D uLv; uniform vec3 uLvMin, uLvSize; uniform float uLvK; varying vec3 vLvPos;")
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n{ vec3 q = (vLvPos.xzy - uLvMin) / uLvSize; if (all(greaterThan(q, vec3(0.0))) && all(lessThan(q, vec3(1.0)))) { float lv = max(0.42, mix(1.0, clamp(texture(uLv, q).r * 2.0, 0.3, 1.25), uLvK));   // 12/28: shade stops at 0.42 (was 0.15): walls behind partitions went near black\n reflectedLight.directDiffuse *= lv; reflectedLight.indirectDiffuse *= lv; reflectedLight.indirectSpecular *= mix(1.0, lv, 0.6); } }"); };
    m.customProgramCacheKey = () => "lv"; m.needsUpdate = true; } }); }
if (QS.has("dump") || QS.has("peek")) window.__dump = { scene, THREE, renderer, ceiling };   // blender/dump_scene.cjs reads the finished scene from here (to pre-compute light in Blender)

// ---------- post: bloom ----------
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
composer.addPass(new RenderPass(scene, camera));

const BEAM = QS.has("beam") ? +QS.get("beam") : 0.6;
const BL = (QS.get("bl") || "").split(",").map(Number);
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BL[0] >= 0 && QS.has("bl") ? BL[0] : mobile ? 0.27 : 0.3, 0.45, BL[1] || 0.97);   // 12/28: only the lamps glow; at 0.93 the white walls and ceiling joined in and the corridor went milky   // glow on the LED lines only, not a haze over the room
composer.addPass(bloom); composer.addPass(new OutputPass());

let baseFov = 55, fovNow = 55;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h; baseFov = camera.fov = w < h ? 72 : 55; camera.updateProjectionMatrix();
  for (const r of refl) r.getRenderTarget().setSize(...rtSize(r.userData.k));
}
// ---------- extras, switched on one by one while the device keeps up: 1 = true hall mirrors, 2 = + the polished floor reflects the room, 3 = + 4x MSAA ----------
// measured on this laptop (Iris Xe, 1366x768): see context.md
const refl = [], real = [], glossM = [], buf = new THREE.Vector2(), rtSize = (k) => { renderer.getDrawingBufferSize(buf); return [Math.round(buf.x * k), Math.round(buf.y * k)]; };
const Q = QS.get("q"), PIN = { low: 0, mirror: 1, floor: 2, high: 3 }[Q];      // ?q=low | mirror | floor | high pins the level (for checking and measuring)
let level = 0, cap = PIN ?? 3, busy = false, floorR = null, floorK = 0, inRefl = false;
// the floor shows the room the way polished tile does: faint underfoot, strong at a glancing angle (Fresnel), a little soft
const FloorShader = { name: "FloorReflection",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 0 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vView;
    void main() { vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vView = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float strength; varying vec4 vUv; varying vec3 vView;
    void main() {
      float c = clamp(normalize(vView).y, 0.0, 1.0), f = 0.05 + 0.95 * pow(1.0 - c, 5.0);
      vec4 dx = vec4(vUv.w * 0.003, 0.0, 0.0, 0.0), dy = vec4(0.0, vUv.w * 0.006, 0.0, 0.0);
      vec3 s = texture2DProj(tDiffuse, vUv).rgb * 0.36 + (texture2DProj(tDiffuse, vUv + dx).rgb + texture2DProj(tDiffuse, vUv - dx).rgb + texture2DProj(tDiffuse, vUv + dy).rgb + texture2DProj(tDiffuse, vUv - dy).rgb) * 0.16;
      gl_FragColor = vec4(s * color, min(f * 1.4, 0.64) * strength);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` };
async function setLevel(n) {
  if (busy || n === level) return; busy = true;
  try {
    if (n >= 1 && !refl.length) {
      const { Reflector } = await import("three/addons/objects/Reflector.js");
      const mk = (geo, k, o) => { const [w, h] = rtSize(k), r = new Reflector(geo, { textureWidth: w, textureHeight: h, clipBias: 0.003, multisample: 0, ...o }), f = r.onBeforeRender;
        r.onBeforeRender = function (...a) { if (inRefl) return; inRefl = true; try { f.apply(this, a); } finally { inRefl = false; } };   // a reflection never renders another reflection
        r.userData.k = k; r.visible = false; refl.push(r); return r; };
      for (const m of mirrors.slice(0, 2)) {                 // the two hall mirrors the walk runs along (west wall, south wall)
        const r = mk(m.geometry, 0.6, { color: 0x7b7f7e }); r.position.copy(m.position); r.rotation.copy(m.rotation); r.userData.flat = m;
        r.userData.n = new THREE.Vector3(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)); walls.add(r); real.push(r);
      }
      floorR = mk(new THREE.PlaneGeometry(47, 16.1), 0.35, { color: 0xe6e9ec, shader: FloorShader });      // just above the tile, under the rubber mats
      floorR.rotation.x = -P / 2; floorR.position.set(15.9, 0.009, 5.85); floorR.material.transparent = true; floorR.material.depthWrite = false; floorR.renderOrder = 1; scene.add(floorR);
      // the floor's second drawing of the room leaves out everything see-through (glass, light shafts, dust, floor shade): they cost the most pixels and barely show in a soft reflection
      scene.traverse((o) => { if ((o.isMesh || o.isPoints) && !o.isReflector && !Array.isArray(o.material) && o.material.transparent) o.layers.set(1); });
      camera.layers.enable(1); for (const r of real) r.camera.layers.enable(1);
    }
    if ((n >= 3) !== (level >= 3)) for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = n >= 3 ? 4 : 0; rt.dispose(); }
    if (n < 1) { for (const r of real) { r.visible = false; r.userData.flat.visible = true; } if (floorR) floorR.visible = false; floorK = 0; for (const m of glossM) m.envMapIntensity = 0.8; }
    level = n; warm = true; canvas.dataset.level = n;      // readable from outside: which extras this device is running
  } finally { busy = false; }
}
// one true reflection at a time (each costs a second drawing of the room): a hall mirror within 6.5 m, otherwise the floor
function pickReflection(dt) {
  if (level < 1) return;
  const c = camera.position, low = c.y < 3.1, inHall = low && c.x > -0.2 && c.x < 19 && c.z > 0 && c.z < 13.3;
  let best = null, bd = 6.5;
  if (inHall) for (const r of real) { const d = tmp.subVectors(c, r.position).dot(r.userData.n); if (d > 0 && d < bd) { bd = d; best = r; } }
  for (const r of real) { r.visible = r === best; r.userData.flat.visible = r !== best; }
  floorK = THREE.MathUtils.clamp(floorK + (level >= 2 && low && !best ? 1 : -1) * Math.min(dt, 0.05) * 2.5, 0, 1);      // the floor fades over to the mirror, no pop
  floorR.visible = floorK > 0; floorR.material.uniforms.strength.value = floorK;
  for (const m of glossM) m.envMapIntensity = 0.8 - 0.6 * floorK;                 // the captured-cube shine steps back where the true reflection is
}
let gN = 0, gT = 0, warm = false;
function govern(dt) {
  if (PIN != null) { setLevel(PIN); return; }
  if (intro < END || dt > 0.25) return;
  gT += dt; if (++gN < 90) return;
  const avg = gT / gN; gN = gT = 0;
  if (warm) { warm = false; return; }                    // the stretch right after a switch holds one-off shader compiles: not counted
  let l = level; const drawing = [0, real.some((r) => r.visible), floorK > 0, true]; while (l > 0 && !drawing[l]) l--;   // the costliest extra that is on screen right now
  if (avg < 0.019 && level < cap) setLevel(level + 1);                       // 53 fps or better: one more extra
  else if (avg > 0.026 && l > 0) { cap = l - 1; setLevel(cap); }            // under 38 fps: that extra goes, for good
}
addEventListener("resize", resize); resize();

// ---------- the walk: eye height, one clean loop drawn by Cliff on the plan (12/28) ----------
// gate -> glass corridor west -> hall door -> south along the treadmills -> west past the racks -> north between the dumbbell mirror and the leg machines (pins 21, 20) -> west door (lockers)
// [x, z] footsteps checked against the plan walls and machines (0.27 m or more clear), caption group per step
const STEPS = [
  [[38.1, -6.6], "door"], [[38.1, -3.6], "door"], [[38.1, -1.7], "door"],
  [[37.3, -1.05], "tanning"], [[35.5, -1.0], "tanning"], [[32.0, -1.0], "tanning"],
  [[28.0, -1.0], "corridor"], [[24.0, -1.0], "stretch"], [[20.0, -1.0], "stretch"],
  [[17.6, -1.0], ""], [[16.3, -0.7], ""], [[15.8, 0.4], ""],
  [[15.9, 2.2], "cardio"], [[15.9, 4.5], "cardio"], [[15.9, 7.0], "cardio"], [[15.9, 9.3], "cardio"],
  [[15.55, 10.3], "free"], [[14.5, 10.65], "free"], [[12.0, 10.65], "free"], [[9.0, 10.65], "free"], [[6.3, 10.65], "free"], [[4.0, 10.7], "free"], [[2.3, 10.6], "free"],
  [[1.6, 9.7], "machine"], [[1.5, 8.0], "machine"], [[1.5, 6.0], "machine"], [[1.45, 4.4], "machine"],
  [[1.1, 3.3], "shower"], [[0.2, 3.0], "shower"], [[-1.0, 3.0], "shower"],
];
const EYE = 1.6, T0 = 0.15, T1 = 0.92;
const walk = new THREE.CatmullRomCurve3(STEPS.map(([[x, z]]) => new THREE.Vector3(x, EYE, z)), false, "centripetal");
const LEN = walk.getLength(), AHEAD = 2.2 / LEN;                       // look 2.2 m ahead, like a person walking
const lookOn = (u, out) => walk.getPointAt(Math.min(u + AHEAD, 1), out).setY(EYE - 0.12);
// time of each footstep along the walk (by distance), for captions and the doors
const cum = [0]; for (let i = 1; i < STEPS.length; i++) cum.push(cum[i - 1] + Math.hypot(STEPS[i][0][0] - STEPS[i - 1][0][0], STEPS[i][0][1] - STEPS[i - 1][0][1]));
const stepT = (i) => T0 + (cum[i] / cum[cum.length - 1]) * (T1 - T0);

// before / after the walk: overview of the measured model -> down to the arcade, and the final rise
const start = walk.getPointAt(0), startLook = lookOn(0, new THREE.Vector3()), end = walk.getPointAt(1), endLook = new THREE.Vector3(-4.5, 1.4, 6.0);   // through the west door, into the locker room
const K0 = mobile
  ? [[0.00, [-7, 29, 8.7], [10, 0, 6]], [0.10, [30, 8, -9], [36, 1.5, -3]]]
  : [[0.00, [22.4, 27.4, 27.8], [21, 0, 6]], [0.10, [32, 8, -9.5], [37, 1.5, -3]]];
K0.push([T0, start.toArray(), [DX, 2.4, -2.2]]);
const K1 = [[T1, end.toArray(), endLook.toArray()], [0.97, [-3, 11, 3], [6, 0, 6]], [1.0, [22.4, 27.4, 27.8], [21, 0, 6]]];

const ease = (x) => x * x * (3 - 2 * x);
const v3 = (a) => new THREE.Vector3(...a);
const pos = new THREE.Vector3(), tgt = new THREE.Vector3(), tmp = new THREE.Vector3();
function keyed(K, t) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const [t0, p0, g0] = K[i], [t1, p1, g1] = K[i + 1];
  const u = ease(THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1));
  pos.lerpVectors(v3(p0), v3(p1), u); tgt.lerpVectors(v3(g0), v3(g1), u);
}
function cameraAt(t) {
  if (t <= T0) keyed(K0, t);
  else if (t >= T1) keyed(K1, t);
  else {
    const u = (t - T0) / (T1 - T0);
    walk.getPointAt(u, pos); lookOn(u, tgt); pos.y += Math.sin(u * LEN * 3.9) * 0.022;   // a step every ~1.6 m
    // ease the gaze in from the logo at the start and out toward the showers at the end
    const a = THREE.MathUtils.clamp(u / 0.02, 0, 1), b = THREE.MathUtils.clamp((1 - u) / 0.06, 0, 1);
    tgt.lerpVectors(tmp.set(DX, 2.4, -2.2), tgt, ease(a)); tgt.lerpVectors(endLook, tgt, ease(b));
  }
  camera.position.copy(pos); camera.lookAt(tgt);
}
const tDoor = stepT(1);

// ---------- shine (all cheap: glowing strips + one captured reflection, no extra lights) ----------
// glossy tile floors reflect the hall (same captured cube as the mirrors); rubber stays matte
scene.traverse((o) => {
  if (o.isMesh && (o.userData.gloss || o === arcadeFloor)) {
    if (o.userData.gloss) glossM.push(o.material);
    o.material.envMap = hallEnv; o.material.envMapIntensity = 0.8; if (!o.material.roughnessMap) o.material.roughness = 0.14; o.material.needsUpdate = true;
  }
});
// wall tops glow gold from above: the floor plan drawn in light (strong during the opening, soft after)
const caps = []; walls.traverse((o) => { if (o.isMesh && Array.isArray(o.material)) caps.includes(o.material[2]) || caps.push(o.material[2]); });
caps.forEach((m) => m.emissive.set(0x000000));   // no gold tint on wall tops (Cliff)

// ---------- opening: the store is scanned in as points, east to west (red and blue at first, then their real colours), and then turns solid (once, 4.6 s) ----------
const kit = gear.map((o) => ({ o, y: o.position.y }));
const END = 4.6; let intro = 0, scan = null;
function solid(on) {
  walls.scale.y = on ? 1 : 0.02; contact.material.opacity = on ? 0.6 : 0; caps.forEach((m) => (m.emissiveIntensity = 0.6));
  for (const k of kit) k.o.visible = !!on; renderer.shadowMap.needsUpdate = true;
}
function capture() {       // one picture of the finished store from the opening viewpoint, with its depth: each pixel becomes a point, placed by the graphics card
  cameraAt(0); camera.updateMatrixWorld(); const cam = camera.clone();
  const h = Math.round(Math.sqrt(560000 / cam.aspect)), w = Math.round(h * cam.aspect);
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h) });
  solid(1); ceiling.visible = false; const was = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(was); solid(0);
  const pos = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) { pos[i * 3] = (i % w + 0.5) / w; pos[i * 3 + 1] = (Math.floor(i / w) + 0.5) / h; pos[i * 3 + 2] = Math.random(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scan = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, uInv: { value: cam.matrixWorld.clone().multiply(cam.projectionMatrixInverse) }, uFront: { value: 60 }, uFade: { value: 1 }, uSize: { value: renderer.getDrawingBufferSize(new THREE.Vector2()).y / h } },
    vertexShader: `uniform sampler2D tColor, tDepth; uniform mat4 uInv; uniform float uFront, uFade, uSize; varying vec3 vC;
      void main() {
        vec2 uv = position.xy; float d = texture2D(tDepth, uv).x, r = position.z;
        vec4 w = uInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); w /= w.w;
        float age = (w.x - uFront) / 11.0 - r * 0.3, k = smoothstep(0.2, 0.8, age);         // the front runs from the entrance to the far wall
        vC = mix(fract(r * 57.0) < 0.55 ? vec3(1.0, 0.1, 0.06) : vec3(0.08, 0.28, 1.0), texture2D(tColor, uv).rgb, k);
        w.y += (1.0 - smoothstep(0.0, 0.35, age)) * 0.6 * r;                                    // each point settles down into place
        gl_Position = projectionMatrix * viewMatrix * w; gl_PointSize = uSize * mix(3.6, 1.9, k);
        if (age < 0.0 || d > 0.9999 || w.y < 0.06 || fract(r * 91.7) > uFade) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `varying vec3 vC;
      void main() { vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard; gl_FragColor = vec4(vC, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  scan.frustumCulled = false; scan.userData.rt = rt; scene.add(scan);
}
function opening(dt) {
  if (intro >= END) return;
  if (dt && dt < 3 && document.querySelector(".loader")) return;    // wait until the letter curtain has lifted
  if (dt && dt < 3) { if (!scan) capture(); dt = Math.min(dt, 0.05); }
  const before = intro; intro = Math.min(intro + dt, QS.has("scan") && dt < 3 ? +QS.get("scan") : END);   // ?scan=1.2 holds the scan at that second (for checking)
  if (scan) { scan.material.uniforms.uFront.value = 52 - intro / 3.5 * 80; scan.material.uniforms.uFade.value = 1 - THREE.MathUtils.clamp((intro - 3.7) / 0.8, 0, 1); }
  if (before < 3.6 && intro >= 3.6) solid(1);                       // the solid store takes over under the points
  if (intro >= END && scan) { scene.remove(scan); scan.geometry.dispose(); scan.material.dispose(); scan.userData.rt.depthTexture.dispose(); scan.userData.rt.dispose(); scan = null; }
}
solid(0);

// captions follow the station groups
document.querySelectorAll(".round[data-g]").forEach((r) => {
  const idx = STEPS.map((st, i) => (st[1] === r.dataset.g ? i : -1)).filter((i) => i >= 0); if (!idx.length) return;
  const last = idx[idx.length - 1]; r.dataset.t = stepT(idx[0]).toFixed(4) + "," + ((stepT(last) + stepT(Math.min(last + 1, STEPS.length - 1))) / 2).toFixed(4);
});

// ---------- scroll → scene ----------
const rounds = [...document.querySelectorAll(".round")];
const endBtn = document.querySelector(".round--end .btn-red");   // CSS keeps it pressable the whole time (see style.css: no redraw when its caption comes on), so a pointer press counts only while the caption is up
if (endBtn) endBtn.addEventListener("click", (e) => { if (e.detail && !endBtn.parentElement.classList.contains("on")) e.preventDefault(); });
const mouse = { x: 0, y: 0 }, look = { x: 0, y: 0 };
addEventListener("pointermove", (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });
let progress = 0, shown = 0, alive = true;
function apply(p) {
  progress = p;
  const open = ease(THREE.MathUtils.clamp((p - tDoor + 0.02) / 0.015, 0, 1));                      // doors slide open
  doorL.position.x = DX - 0.35 - open * 0.7; doorR.position.x = DX + 0.35 + open * 0.7;
  rounds.forEach((r) => { const [a, b] = r.dataset.t.split(",").map(Number); r.classList.toggle("on", p >= a && p < b); });
}
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.create({ trigger: ".tour", start: "top top", end: "bottom bottom", scrub: true,
  onUpdate: (s) => apply(s.progress),
  onLeave: () => rounds.forEach((r) => r.classList.remove("on")),
  onToggle: (s) => { alive = s.isActive || s.progress < 1; canvas.style.opacity = s.progress >= 1 ? 0 : 1; } });
apply(0);

const clock = new THREE.Clock();
await prepare();   // again for the finished look (the reflections and the baked light changed the programs)
let FR = 0;
renderer.setAnimationLoop(() => {
  if (!alive && progress >= 1) return;
  const dt = clock.getDelta(); opening(dt);
  if (FIXT != null) { if (intro < END) opening(9); if (progress !== FIXT) apply(FIXT); shown = FIXT; }   // ?t=0.72 holds the camera at one point of the scroll (for checking a view)
  govern(dt);
  const speed = Math.abs(progress - shown);
  shown += (progress - shown) * 0.12;                    // inertia so the camera glides
  cameraAt(shown);
  if (camera.position.y < 3.1 && !reduce) {              // on foot: a footstep bob tied to the distance walked, and the head turns a little toward the pointer
    const ph = (shown - T0) / (T1 - T0) * LEN / 0.75 * Math.PI * 2;
    camera.position.y += Math.sin(ph) * 0.013; camera.rotateZ(Math.sin(ph / 2) * 0.003);
    look.x += (mouse.x - look.x) * 0.06; look.y += (mouse.y - look.y) * 0.06;
    camera.rotateY(-look.x * 0.16); camera.rotateX(-look.y * 0.08);
  }
  fovNow += (baseFov + Math.min(speed * 900, 14) - fovNow) * 0.1;   // lens opens up when scrolling fast
  if (Math.abs(camera.fov - fovNow) > 0.05) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
  ceiling.visible = camera.position.y < 3.1;
  camera.position.x += mouse.x * 0.35; camera.position.y -= mouse.y * 0.2;   // hand-held sway
  if (shown < 0.1) { const a = clock.elapsedTime * 0.12, k = 1 - shown / 0.1; camera.position.x += Math.sin(a) * 4 * k; camera.lookAt(tgt); }   // slow drift over the model while the title is up
  // light shafts thin out as the camera walks into them (a shaft seen from inside is only a white haze)
  const eye = camera.position.y < 3.1 ? 0.6 : 1;
  for (const b of beams) b.material.opacity = 0.07 * BEAM * (b.userData.low ? 0.45 : 1) * eye * THREE.MathUtils.smoothstep(Math.hypot(camera.position.x - b.position.x, camera.position.z - b.position.z), b.userData.r + 0.4, b.userData.r + 4);
  if (motes) { const e = clock.elapsedTime; motes.visible = camera.position.y < 3.1; motes.position.set(Math.sin(e * 0.11) * 0.14, Math.sin(e * 0.07) * 0.1, Math.cos(e * 0.09) * 0.14); }
  pickReflection(dt);
  document.body.classList.toggle("over", camera.position.y > 5);      // seen from above the model gets a tilt-shift blur (CSS), like a miniature
  composer.render(); if (!FR) { FR = 1; performance.mark("tour-ready"); }   // the first picture is up (read by _확인도구/loadtime.cjs)
});
}
