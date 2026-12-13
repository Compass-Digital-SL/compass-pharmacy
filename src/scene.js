// FOLDLINE leaflet scene: a folded patient leaflet that unfolds panel by panel,
// with a blister pack held in the corner of the view. Built from primitives and
// canvas textures (no downloaded models). Bundled with esbuild into
// assets/js/scene.bundle.js (see README).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, MeshStandardMaterial,
  MeshPhysicalMaterial, CanvasTexture, SRGBColorSpace, DirectionalLight, AmbientLight,
  PMREMGenerator, Vector3, CapsuleGeometry, SphereGeometry, BoxGeometry, CircleGeometry,
  ShadowMaterial, BackSide, FrontSide, Color, Float32BufferAttribute, PCFSoftShadowMap,
  ACESFilmicToneMapping, MathUtils, Quaternion,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PANELS, chapterOf, unfoldOf, hingeAngle, pushOf, capsuleOut, cameraDistance,
  smooth, lerp, clamp,
} from './leaflet-math.js';

const W = 1;
const H = 1.42;
const TEX_W = 1024;
const TEX_H = Math.round(TEX_W * (H / W));
const INK = '#0A0A0A';
const INK_2 = '#3D3D3D';
const MUTED = '#6B6B6B';
const GREEN = '#00A86B';
const PAPER = '#FCFCFB';
const PHOTO = { x: 64, y: 360, w: TEX_W - 128, h: 640 };
// Where the photo's centre sits on the panel, in panel units (y up from centre).
const PHOTO_Y = H / 2 - ((PHOTO.y + PHOTO.h / 2) / TEX_H) * H;

const DISPLAY = '"Familjen Grotesk", "Arial Narrow", sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawCover(ctx, img, x, y, w, h) {
  const r = Math.max(w / img.width, h / img.height);
  const sw = w / r; const sh = h / r;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function drawFront(canvas, ch, img) {
  const ctx = canvas.getContext('2d');
  const { width: cw, height: chh } = canvas;
  const s = cw / TEX_W;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, TEX_W, TEX_H);
  // Swiss grid hairlines
  ctx.strokeStyle = '#E6E6E4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(TEX_W - 64, 64); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(64, TEX_H - 96); ctx.lineTo(TEX_W - 64, TEX_H - 96); ctx.stroke();
  ctx.fillStyle = MUTED; ctx.font = `500 26px ${MONO}`; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Package leaflet · panel ${ch.num} of 06`, 64, 112);
  ctx.textAlign = 'right'; ctx.fillText('FOLDLINE', TEX_W - 64, 112); ctx.textAlign = 'left';
  // Section number + heading
  ctx.fillStyle = INK; ctx.font = `700 200px ${DISPLAY}`;
  ctx.fillText(ch.num, 52, 310);
  ctx.fillStyle = GREEN; ctx.fillRect(340, 160, 22, 150);
  ctx.fillStyle = INK; ctx.font = `600 56px ${DISPLAY}`;
  wrap(ctx, ch.title, TEX_W - 400 - 64).slice(0, 3).forEach((l, i) => ctx.fillText(l, 400, 200 + i * 58));
  // Photo
  if (img && img.complete && img.naturalWidth) drawCover(ctx, img, PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
  else {
    ctx.fillStyle = '#EFEFEC'; ctx.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
    ctx.fillStyle = MUTED; ctx.font = `400 26px ${MONO}`;
    ctx.fillText('Photograph loading…', PHOTO.x + 32, PHOTO.y + 60);
  }
  // Crop marks round the photo
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  const m = 18;
  [[PHOTO.x, PHOTO.y], [PHOTO.x + PHOTO.w, PHOTO.y], [PHOTO.x, PHOTO.y + PHOTO.h], [PHOTO.x + PHOTO.w, PHOTO.y + PHOTO.h]].forEach(([x, y]) => {
    const sx = x === PHOTO.x ? -1 : 1; const sy = y === PHOTO.y ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(x + sx * 8, y); ctx.lineTo(x + sx * (8 + m), y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + sy * 8); ctx.lineTo(x, y + sy * (8 + m)); ctx.stroke();
  });
  // Body lines
  ctx.fillStyle = INK_2; ctx.font = `400 30px ${MONO}`;
  wrap(ctx, ch.body, TEX_W - 128).slice(0, 6).forEach((l, i) => ctx.fillText(l, 64, PHOTO.y + PHOTO.h + 74 + i * 44));
  // Footer: fold mark
  ctx.fillStyle = MUTED; ctx.font = `400 22px ${MONO}`;
  ctx.fillText('Concept leaflet by Compass Digital · sample content, not medical advice', 64, TEX_H - 52);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  void chh;
}

function drawBack(canvas, i) {
  const ctx = canvas.getContext('2d');
  const s = canvas.width / TEX_W;
  // Drawn mirrored, because the back face shows the texture flipped.
  ctx.setTransform(-s, 0, 0, s, canvas.width, 0);
  ctx.fillStyle = '#F6F6F4'; ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.strokeStyle = '#E2E2DF'; ctx.lineWidth = 2;
  for (let y = 180; y < TEX_H - 120; y += 44) {
    ctx.beginPath(); ctx.moveTo(64, y); ctx.lineTo(TEX_W - 64 - ((y * 7) % 260), y); ctx.stroke();
  }
  ctx.fillStyle = GREEN; ctx.fillRect(64, 96, 120, 14);
  ctx.fillStyle = MUTED; ctx.font = `500 26px ${MONO}`;
  ctx.fillText(`Reverse of panel 0${i + 1} · fold along the line`, 64, 150);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function bowGeometry(segments) {
  const g = new PlaneGeometry(W, H, segments, 1);
  g.translate(W / 2, 0, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, 0.012 * Math.sin((Math.PI * x) / W));
  }
  g.computeVertexNormals();
  return g;
}

function capsuleGeometry() {
  const g = new CapsuleGeometry(0.026, 0.05, 6, 16);
  g.rotateZ(Math.PI / 2);
  const pos = g.attributes.position;
  const colors = [];
  const a = new Color('#00A86B'); const b = new Color('#F4F4F1');
  for (let i = 0; i < pos.count; i++) {
    const c = pos.getX(i) < 0 ? a : b;
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

function foilTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 360;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#C9CCCB'; ctx.fillRect(0, 0, 512, 360);
  ctx.fillStyle = '#8E9392'; ctx.font = `500 22px ${MONO}`;
  for (let y = 40; y < 360; y += 60) for (let x = 20; x < 512; x += 170) ctx.fillText('FOLDLINE', x + ((y / 60) % 2) * 60, y);
  ctx.fillStyle = GREEN; ctx.fillRect(0, 0, 512, 10);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

export function createScene({ canvas, chapters, photos, lite = false }) {
  const renderer = new WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.setClearColor(0xffffff, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;

  const camera = new PerspectiveCamera(35, 1, 0.05, 60);
  scene.add(camera);

  scene.add(new AmbientLight(0xffffff, 0.35));
  const sun = new DirectionalLight(0xffffff, 1.7);
  sun.position.set(-2.5, 3.2, 4);
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 4, bottom: -4, near: 0.5, far: 14 });
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);

  const catcher = new Mesh(new PlaneGeometry(40, 30), new ShadowMaterial({ color: 0x000000, opacity: 0.12 }));
  catcher.position.z = -0.42;
  catcher.receiveShadow = true;
  scene.add(catcher);

  // ---- Leaflet --------------------------------------------------------------
  const texW = lite ? 768 : 1024;
  const root = new Group();
  scene.add(root);
  const geo = bowGeometry(lite ? 8 : 16);
  const nodes = [];
  const fronts = [];
  const images = [];
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  for (let i = 0; i < PANELS; i++) {
    const node = new Group();
    if (i > 0) { node.position.x = W; nodes[i - 1].add(node); } else root.add(node);
    const fc = document.createElement('canvas');
    fc.width = texW; fc.height = Math.round(texW * (TEX_H / TEX_W));
    drawFront(fc, chapters[i], null);
    const ft = new CanvasTexture(fc); ft.colorSpace = SRGBColorSpace; ft.anisotropy = maxAniso;
    const front = new Mesh(geo, new MeshStandardMaterial({ map: ft, roughness: 0.82, metalness: 0, side: FrontSide }));
    const bc = document.createElement('canvas');
    bc.width = 512; bc.height = Math.round(512 * (TEX_H / TEX_W));
    drawBack(bc, i);
    const bt = new CanvasTexture(bc); bt.colorSpace = SRGBColorSpace;
    const back = new Mesh(geo, new MeshStandardMaterial({ map: bt, roughness: 0.9, side: BackSide }));
    front.castShadow = back.castShadow = !lite;
    node.add(front, back);
    nodes.push(node);
    fronts.push({ canvas: fc, tex: ft });
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => { drawFront(fc, chapters[i], img); ft.needsUpdate = true; dirty = true; };
    img.src = photos[i];
    images.push(img);
  }
  // Redraw once the web fonts are ready (canvas text falls back until then).
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      fronts.forEach((f, i) => { drawFront(f.canvas, chapters[i], images[i]); f.tex.needsUpdate = true; });
      dirty = true;
    });
  }

  // ---- Blister pack (held by the camera, bottom right) ---------------------
  const blister = new Group();
  camera.add(blister);
  const card = new Mesh(new BoxGeometry(0.42, 0.29, 0.008),
    new MeshStandardMaterial({ map: foilTexture(), metalness: 0.9, roughness: 0.32 }));
  blister.add(card);
  const domeGeo = new SphereGeometry(0.048, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  domeGeo.rotateX(Math.PI / 2);
  const domeMat = new MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.92, thickness: 0.01, roughness: 0.06, ior: 1.45, transparent: true, opacity: 0.55, clearcoat: 1 });
  const capGeo = capsuleGeometry();
  const capMat = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const holeMat = new MeshStandardMaterial({ color: 0x6e7372, metalness: 0.6, roughness: 0.6 });
  const caps = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const x = (c - 1) * 0.13; const y = (0.5 - r) * 0.13;
      const dome = new Mesh(domeGeo, domeMat); dome.position.set(x, y, 0.004); dome.scale.z = 0.8;
      const cap = new Mesh(capGeo, capMat); cap.position.set(x, y, 0.026); cap.rotation.z = 0.35 * (c - 1);
      const hole = new Mesh(new CircleGeometry(0.04, 24), holeMat); hole.position.set(x, y, 0.0045); hole.visible = false;
      blister.add(dome, cap, hole);
      caps.push({ dome, cap, hole, x, y, rz: cap.rotation.z });
    }
  }

  // ---- State and layout -----------------------------------------------------
  let s = 0;          // 0..6 story progress
  let rise = 0;       // 0..1 hero entrance
  let px = 0; let py = 0; let tpx = 0; let tpy = 0;
  let aspect = 1;
  let running = false; let raf = 0; let dirty = true;
  const v = new Vector3(); const n = new Vector3(); const look = new Vector3();
  const base = new Vector3(); const baseLook = new Vector3();
  const v2 = new Vector3(); const l2 = new Vector3(); const v3 = new Vector3(); const l3 = new Vector3();
  const q = new Quaternion();

  function heroPose() {
    const narrow = aspect < 0.8;
    return {
      pos: narrow ? new Vector3(-0.42, -1.05 - (1 - rise) * 1.4, 0) : new Vector3(0.42, -0.42 - (1 - rise) * 1.8, 0),
      rot: new Vector3(-0.32, -0.62, 0.1),
      cam: new Vector3(0, 0, narrow ? 5.2 : 4.1),
      look: new Vector3(0, 0, 0),
    };
  }

  function framePose(k, push, out, outLook) {
    const node = nodes[k];
    node.localToWorld(v.set(W / 2, lerp(0, PHOTO_Y, 0.35 + 0.65 * push), 0.02));
    n.set(0, 0, 1).applyQuaternion(node.getWorldQuaternion(q));
    const d = cameraDistance(push, aspect);
    out.copy(v).addScaledVector(n, d);
    // Offset the frame so the panel sits right of the chapter card on wide screens.
    if (aspect >= 0.8 && push < 1) out.x -= 0.42 * (1 - push);
    if (aspect < 0.8 && push < 1) out.y += 0.4 * (1 - push);
    outLook.copy(v);
    if (aspect >= 0.8) outLook.x -= 0.42 * (1 - push);
    if (aspect < 0.8) outLook.y += 0.4 * (1 - push);
  }

  function update() {
    const { k, t } = chapterOf(s);
    // Hinges
    for (let i = 1; i < PANELS; i++) nodes[i].rotation.y = hingeAngle(i, unfoldOf(i, s));
    for (let i = 1; i < PANELS; i++) nodes[i].position.z = (i % 2 ? -1 : 1) * 0.0015;
    // Root pose: hero (folded, tilted) to reading pose during chapter 01.
    const hp = heroPose();
    const w0 = smooth(s / 0.45);
    root.position.set(lerp(hp.pos.x, -W / 2, w0), lerp(hp.pos.y, 0, w0), 0);
    root.rotation.set(lerp(hp.rot.x, 0, w0), lerp(hp.rot.y, 0, w0) + px * 0.08 * (1 - w0), lerp(hp.rot.z, 0, w0));
    root.updateMatrixWorld(true);

    // Camera
    const pull = smooth(t / 0.45);
    const push = pushOf(t);
    if (k === 0) { base.copy(hp.cam); baseLook.copy(hp.look); }
    else framePose(k - 1, 1, base, baseLook);
    framePose(k, 0, v2, l2);
    framePose(k, push, v3, l3);
    const a = k === 0 ? w0 : pull;
    camera.position.copy(base).lerp(v2, a).lerp(v3, push);
    look.copy(baseLook).lerp(l2, a).lerp(l3, push);
    camera.position.x += px * 0.06 * (1 - push);
    camera.position.y += -py * 0.04 * (1 - push);
    camera.lookAt(look);
    sun.position.set(camera.position.x - 2.5, 3.2, 4);
    sun.target.position.set(camera.position.x, 0, 0);
    catcher.position.x = camera.position.x;

    // Blister in the view's lower right
    const dist = 1.6;
    const halfH = dist * Math.tan(MathUtils.degToRad(camera.fov / 2));
    const halfW = halfH * aspect;
    const narrow = aspect < 0.8;
    const sc = narrow ? 0.62 : 0.9;
    blister.scale.setScalar(sc);
    blister.position.set(halfW - (narrow ? 0.2 : 0.34), -halfH + (narrow ? 0.16 : 0.24), -dist);
    blister.rotation.set(-0.55 + py * 0.1, -0.4 + px * 0.25, 0.12);
    caps.forEach((c, i) => {
      const o = capsuleOut(i, s);
      c.cap.position.z = 0.026 + o * 0.16;
      c.cap.position.x = c.x + o * 0.05;
      c.cap.position.y = c.y + o * 0.06;
      c.cap.rotation.set(o * 1.2, o * 0.6, c.rz + o * 2.4);
      c.dome.scale.z = lerp(0.8, 0.25, o);
      c.hole.visible = o > 0.05;
    });
  }

  function render() {
    px = lerp(px, tpx, 0.08); py = lerp(py, tpy, 0.08);
    update();
    renderer.render(scene, camera);
    dirty = false;
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const moving = Math.abs(px - tpx) > 0.001 || Math.abs(py - tpy) > 0.001;
    if (dirty || moving) render();
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    dirty = true;
  }
  resize();

  return {
    setProgress(value) { const nv = clamp(value, 0, 6); if (nv !== s) { s = nv; dirty = true; } },
    setRise(value) { rise = clamp(value); dirty = true; },
    setPointer(x, y) { tpx = clamp(x, -1, 1); tpy = clamp(y, -1, 1); },
    resize,
    start() { if (!running) { running = true; dirty = true; loop(); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderOnce() { render(); },
    get progress() { return s; },
    dispose() {
      this.stop();
      renderer.dispose(); envRT.dispose(); pmrem.dispose();
    },
  };
}
