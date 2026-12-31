// 3D 도면 페이지: 실측 모형 위에 사진 촬영 위치 점을 띄우고, 올리면(폰은 누르면) 실제 사진을 보여준다.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildGym, STATIONS } from "./gym.js?v=36";

const canvas = document.getElementById("gl"), mobile = matchMedia("(max-width: 820px)").matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                  // the model never moves: draw the shadows once

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
const hemi = new THREE.HemisphereLight(0xfff6ea, 0x8a8074, 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1de, 2.2);   // stands in for the ceiling lights: soft contact shadows
sun.position.set(24, 50, 13); sun.target.position.set(19, 0, 5);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 20, bottom: -20, near: 1, far: 120 });
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(mobile ? 50 : 38, 1, 0.5, 300);
const controls = new OrbitControls(camera, canvas);
// frame the whole floor (x -7.4..49.4 m, z -2.3..14 m) from the south at about 45 degrees; phones start on the main hall
const VIEW = (location.search.includes("top") ? new THREE.Vector3(0, 1, 0.02) : mobile ? new THREE.Vector3(-0.5, 0.86, 0.08) : new THREE.Vector3(0.04, 0.78, 0.62)).normalize();   // phone: long axis runs up the screen
let touched = false;
function fit() {
  const half = mobile ? 9.5 : 31, hFov = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
  controls.target.set(mobile ? 15 : 21, 0, 6);
  camera.position.copy(controls.target).addScaledVector(VIEW, Math.max(half / Math.tan(hFov / 2), 24) * 1.05);
}
canvas.addEventListener("pointerdown", () => (touched = true)); addEventListener("pointerdown", () => document.body.classList.add("used"), { once: true });   // the phone's how-to bar leaves at the first touch canvas.addEventListener("wheel", () => (touched = true), { passive: true });
Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: 1.3, minDistance: 6, maxDistance: 110, screenSpacePanning: false });
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };   // fingers use it like a map: one moves it, two zoom and turn it (the mouse is unchanged). One finger used to spin the whole floor

const NIGHT = !location.search.includes("day");     // ?day = plain bright look
if (NIGHT) { hemi.intensity = 0.65; sun.intensity = 0.9; scene.environmentIntensity = 0.2; }
await buildGym(scene, renderer, { night: NIGHT });
renderer.shadowMap.needsUpdate = true;

// ---------- photo stations: a numbered pin at the camera spot, a gold view-fan on the floor while hovered ----------
const pins = document.getElementById("pins"), card = document.getElementById("card");
const fanM = new THREE.MeshBasicMaterial({ color: 0xc9a66b, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const items = STATIONS.map(([no, , eye, look, portrait, zone, caption]) => {
  const p = new THREE.Vector3(eye[0], 1.6, eye[1]);
  const a = Math.atan2(look[0] - eye[0], look[2] - eye[1]), half = (portrait ? 34 : 38) * Math.PI / 180, R = 3.2;
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(Math.sin(a - half) * R, 0, Math.cos(a - half) * R), new THREE.Vector3(Math.sin(a + half) * R, 0, Math.cos(a + half) * R)]);
  const fan = new THREE.Mesh(g, fanM); fan.position.set(eye[0], 0.05, eye[1]); fan.visible = false; fan.renderOrder = 5; scene.add(fan);
  const el = document.createElement("button"); el.className = "pin"; el.textContent = no; el.setAttribute("aria-label", `Photo ${no}: ${zone}, ${caption}`);
  pins.appendChild(el);
  const it = { no, zone, caption, portrait, p, fan, el };
  el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") open(it); });
  el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") close(); });
  el.addEventListener("focus", () => open(it)); el.addEventListener("blur", close);
  el.addEventListener("click", () => (current === it && !mobile ? close() : open(it)));
  return it;
});

// zone names floating over each room
const ZONES = [["MAIN HALL", 9.5, 6.5], ["CARDIO", 17.6, 8], ["STRETCH", 20.6, 0.5], ["PT ROOM", 20.4, 5.0], ["LOUNGE", 27.2, 1.0], ["TANNING", 28.2, 5.0], ["CONSULT", 38, 1.4], ["CORRIDOR", 26, -1.1], ["LOCKER", -4.6, 6.8], ["SHOWER", -4.6, 12.6]];
const zones = ZONES.map(([t, x, z]) => { const el = document.createElement("span"); el.className = "zone"; el.textContent = t; pins.appendChild(el); return { el, p: new THREE.Vector3(x, 0.05, z) }; });

const img = document.getElementById("cardImg");
let current = null;
function open(it) {
  if (current) { current.fan.visible = false; current.el.classList.remove("on"); }
  current = it; it.fan.visible = true; it.el.classList.add("on");
  img.src = `assets/img/st-${String(it.no).padStart(2, "0")}.webp`; img.alt = `${it.zone} — ${it.caption} (real photo)`;
  document.getElementById("cardNo").textContent = String(it.no).padStart(2, "0");
  document.getElementById("cardZn").textContent = it.zone; document.getElementById("cardTx").textContent = it.caption;
  card.classList.toggle("portrait", !!it.portrait); card.classList.add("show"); placeCard(); reveal(); dirty = true;
}
function close() { if (!current) return; current.fan.visible = false; current.el.classList.remove("on"); current = null; card.classList.remove("show"); dirty = true; }
document.getElementById("cardX").addEventListener("click", close);
canvas.addEventListener("pointerdown", () => { slide.set(0, 0, 0); if (mobile) close(); });
addEventListener("keydown", (e) => e.key === "Escape" && close());

function placeCard() {
  if (!current || mobile) return;
  const r = current.el.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, gap = 22;
  let x = r.right + gap, y = r.top + r.height / 2 - h / 2;
  if (x + w > innerWidth - 12) x = r.left - gap - w;
  card.style.left = Math.max(12, x) + "px"; card.style.top = Math.min(Math.max(12, y), innerHeight - h - 12) + "px";
}
img.addEventListener("load", () => { placeCard(); reveal(); });
// phone: the photo card lies over the lower part of the map, so the dot just pressed is slid up into the part that stays in view
const ray = new THREE.Raycaster(), eyeLevel = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.6), hit = new THREE.Vector3(), slide = new THREE.Vector3(), ndc = new THREE.Vector2();
function reveal() {
  if (!current || !mobile) return;
  v.copy(current.p).project(camera);
  const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, top = document.querySelector(".title").getBoundingClientRect().bottom + 24, free = innerHeight - card.offsetHeight - 60;
  const tx = Math.min(Math.max(x, 36), innerWidth - 36), ty = Math.min(Math.max(y, top), Math.max(free, top));
  if (Math.abs(tx - x) < 2 && Math.abs(ty - y) < 2) return;
  ray.setFromCamera(ndc.set(tx / innerWidth * 2 - 1, 1 - ty / innerHeight * 2), camera);
  if (ray.ray.intersectPlane(eyeLevel, hit)) slide.copy(current.p).sub(hit);
}

// ---------- render only when something changed ----------
const v = new THREE.Vector3();
function project(el, p) {
  v.copy(p).project(camera);
  const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
  el.hidden = off; if (off) return;
  el.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px)` + (el.classList.contains("zone") ? " translate(-50%,-50%)" : "");
}
// pins taken a step apart from each other (e.g. 8/9, 13/24) are pushed apart on screen so every number stays readable
function spread() {
  const pts = items.filter((it) => !it.el.hidden).map((it) => { v.copy(it.p).project(camera); return { it, x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; });
  for (let k = 0; k < 4; k++) for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const a = pts[i], b = pts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = mobile ? 40 : 32;   // phone: a fingertip apart
    if (d < min) { const push = (min - d) / 2, ux = dx / d, uy = dy / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; }
  }
  for (const q of pts) q.it.el.style.transform = `translate(${q.x}px,${q.y}px)`;
}
let dirty = true;
controls.addEventListener("change", () => (dirty = true));
function resize() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (!touched) fit(); dirty = true;
}
addEventListener("resize", resize); resize();
renderer.setAnimationLoop(() => {
  if (slide.lengthSq() > 1e-4) { const step = hit.copy(slide).multiplyScalar(0.22); camera.position.add(step); controls.target.add(step); slide.sub(step); dirty = true; }
  controls.update();
  if (!dirty) return; dirty = false;
  renderer.render(scene, camera);
  for (const it of items) project(it.el, it.p);
  spread();
  for (const z of zones) project(z.el, z.p);
  placeCard();
});
document.getElementById("loading").classList.add("done");
