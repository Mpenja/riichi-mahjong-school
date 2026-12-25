import { AmbientLight, BoxGeometry, CanvasTexture, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer, type Texture } from 'three';
import { svgDataUri, tileFaceSvg } from './tileArt';

/** Tiles tumbling behind the home menu (design: docs/superpowers/specs/2026-12-25-tiles-3d-design.md). */
export const TUMBLERS = 20;
// a spread of suits, honors and a red five, so the faces read as mahjong at a glance
const KINDS = [0, 4, 8, 9, 13, 17, 18, 22, 26, 27, 28, 29, 30, 31, 32, 33, 2, 11, 24, 15];

/** Small repeatable random numbers per tile. */
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (x: number) => x * x * (3 - 2 * x);

export interface Pose { x: number; y: number; z: number; rx: number; ry: number; rz: number }

/** Where tile i is at time t (seconds). The home panel covers the middle of the screen, so the tiles drift sideways along the
 *  strips above and below it (and wrap around), rocking gently with their faces to you, and now and then turning right over. */
export function tumblePose(i: number, t: number): Pose {
  const top = i % 2 === 0, dir = i % 4 < 2 ? 1 : -1;
  const v = (0.28 + 0.3 * rnd(i, 1)) * dir;
  const x = ((((rnd(i, 2) * 24 + v * t) % 24) + 24) % 24) - 12;
  const y = (top ? 1 : -1) * (3.55 + 0.35 * Math.sin(0.21 * t + 6 * rnd(i, 3)));
  const z = -0.4 - rnd(i, 5) * 2.2;
  // one full turn every 26–40 s, taking 3 s; the rest of the time a gentle rock that keeps the face toward you
  const period = 26 + 14 * rnd(i, 6), turn = 3, local = t + rnd(i, 7) * period;
  const k = Math.floor(local / period), f = local - k * period;
  const flip = 2 * Math.PI * (k + (f < turn ? smooth(f / turn) : 1));
  return {
    x, y, z,
    rx: 0.22 * Math.sin(0.37 * t + 6 * rnd(i, 8)),
    ry: 0.45 * Math.sin(0.23 * t + 6 * rnd(i, 9)) + flip,
    rz: 0.35 * Math.sin(0.11 * t + 6 * rnd(i, 10)),
  };
}

/** How squarely the face points at the viewer: 1 straight on, below 0 showing the back (turns applied X, Y, Z after facing the camera). */
export const faceTowardViewer = (p: Pose) => Math.cos(p.rx) * Math.cos(p.ry);

const loadTexture = (uri: string) => new Promise<Texture>((res, rej) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 150; c.height = 200;
    c.getContext('2d')!.drawImage(img, 0, 0, 150, 200);
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4; res(tex);
  };
  img.onerror = rej;
  img.src = uri;
});

/** Starts the tumble on a canvas inside `host` (behind its panel). `still`: one arranged frame, no motion. Returns stop(). */
export function startMenuTiles(host: HTMLElement, backColor: string, still: boolean): () => void {
  let renderer: WebGLRenderer;
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true }); } catch { return () => {}; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const cv = renderer.domElement;
  cv.className = 'menu-tiles';
  cv.setAttribute('aria-hidden', 'true');
  host.prepend(cv);

  const scene = new Scene();
  const cam = new PerspectiveCamera(40, 1, 0.1, 60);
  cam.position.set(0, 0, 12);
  scene.add(new AmbientLight(0xffffff, 0.8));
  const sun = new DirectionalLight(0xffffff, 1.5); sun.position.set(3, 5, 8); scene.add(sun);
  const geo = new BoxGeometry(0.75 * 1.25, 1.25, 0.56 * 1.25);
  const ivory = new MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.55 });
  const back = new MeshStandardMaterial({ color: backColor, roughness: 0.45 });
  const faces: MeshStandardMaterial[] = [];
  const meshes: Mesh[] = [];
  let stopped = false, raf = 0;
  const t0 = performance.now();

  const size = () => { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  // each tile first turns its face to the camera (so faces read even at the screen's edges), then rocks and turns from there
  const place = (t: number) => meshes.forEach((m, i) => {
    const p = tumblePose(i, t);
    m.position.set(p.x, p.y, p.z); m.lookAt(cam.position);
    m.rotateX(p.rx); m.rotateY(p.ry); m.rotateZ(p.rz);
  });
  const frame = () => {
    if (stopped) return;
    place((performance.now() - t0) / 1000 + 8);
    renderer.render(scene, cam);
    raf = requestAnimationFrame(frame);
  };
  const onResize = () => { size(); if (still && meshes.length) { place(8); renderer.render(scene, cam); } };
  addEventListener('resize', onResize);
  size();

  void Promise.all(KINDS.map(k => loadTexture(svgDataUri(tileFaceSvg(k, k === 13))))).then(texs => {
    if (stopped) { texs.forEach(t => t.dispose()); return; }
    texs.forEach((tex, i) => {
      const face = new MeshStandardMaterial({ map: tex, roughness: 0.5 });
      faces.push(face);
      const m = new Mesh(geo, [ivory, ivory, ivory, ivory, face, back]);
      meshes.push(m); scene.add(m);
    });
    if (still) { place(8); renderer.render(scene, cam); }
    else frame();
  }).catch(() => {});

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    removeEventListener('resize', onResize);
    cv.remove();
    faces.forEach(f => { f.map?.dispose(); f.dispose(); });
    geo.dispose(); ivory.dispose(); back.dispose(); renderer.forceContextLoss(); renderer.dispose();
  };
}
