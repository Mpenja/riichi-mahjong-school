import { AmbientLight, BoxGeometry, Color, DirectionalLight, InstancedMesh, MeshStandardMaterial, Object3D, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { TableLayout } from './layout';
import type { PlayerView } from '../engine/view';
import { shufflePose, SHUFFLE_TILES } from './shuffle';
import { wallStacks } from './wallModel';

/**
 * The 3D moment: four walls of 17 stacks rise out of the table.
 * Drawn on a transparent canvas over the 2D table, then removed.
 */
export async function wallsRise3d(L: TableLayout, backColor: string, durationMs: number): Promise<void> {
  if (durationMs <= 0) return;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    await new Promise(r => setTimeout(r, durationMs));
    return;
  }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(L.width, L.height);
  const cv = renderer.domElement;
  Object.assign(cv.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '5' });
  document.body.append(cv);

  const scene = new Scene();
  // Screen-aligned orthographic camera, tilted slightly so the stacks' sides show as they rise.
  const cx = L.center.x + L.center.w / 2, cy = L.center.y + L.center.h / 2;
  const cam = new OrthographicCamera(-L.width / 2, L.width / 2, L.height / 2, -L.height / 2, -2000, 2000);
  cam.position.set(cx, -cy, 0); // pivot the tilt on the table plane so stacks stay where the 2D walls are
  cam.rotation.x = 0.28;
  scene.add(new AmbientLight(0xffffff, 1.6));
  const sun = new DirectionalLight(0xffffff, 1.4);
  sun.position.set(-200, 300, 600);
  scene.add(sun);

  const geo = new BoxGeometry(1, 1, 1);
  const mat = new MeshStandardMaterial({ color: new Color(backColor), roughness: 0.55, metalness: 0.05 });
  const mesh = new InstancedMesh(geo, mat, 68);
  scene.add(mesh);
  const dummy = new Object3D();
  type Stack = { x: number; y: number; w: number; h: number; wall: number };
  const stacks: Stack[] = [];
  L.walls.forEach((r, wall) => {
    const horiz = wall === 0 || wall === 2;
    const step = (horiz ? r.w : r.h) / 18; // same slots as the 2D walls (wallModel.ts)
    for (let j = 0; j < 17; j++)
      stacks.push(horiz ? { x: r.x + (j + 1) * step, y: r.y + r.h / 2, w: step * 0.92, h: r.h, wall } : { x: r.x + r.w / 2, y: r.y + (j + 1) * step, w: r.w, h: step * 0.92, wall });
  });

  const start = performance.now();
  const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const size0 = `${window.innerWidth}x${window.innerHeight}`;
  await new Promise<void>(resolve => {
    const frame = () => {
      if (`${window.innerWidth}x${window.innerHeight}` !== size0) { resolve(); return; }   // the phone turned: end now
      const el = performance.now() - start;
      stacks.forEach((s, i) => {
        const delay = s.wall * 0.12;
        const p = ease((el / durationMs - delay) / (1 - 0.36));
        const height = Math.min(s.w, s.h) * 1.5;   // two tiles, each about 3/4 of its short side thick
        dummy.position.set(s.x, -s.y, -height + p * height + height / 2);
        dummy.scale.set(s.w, s.h, height);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, cam);
      if (el < durationMs) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
  cv.style.transition = 'opacity .25s';
  cv.style.opacity = '0';
  await new Promise(r => setTimeout(r, 250));
  cv.remove();
  geo.dispose(); mat.dispose(); renderer.forceContextLoss(); renderer.dispose();
}

/**
 * The opening shuffle: 136 tiles swirl face down in the middle of the table like an automatic table,
 * then slide into the 68 two-high wall stacks, exactly where the 2D walls are drawn (wallModel.ts).
 */
export async function shuffleIntoWalls3d(L: TableLayout, wall: Pick<PlayerView, 'breakSide' | 'breakStack'>, backColor: string, durationMs: number): Promise<void> {
  if (durationMs <= 0) return;
  let renderer: WebGLRenderer;
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true }); } catch { await new Promise(r => setTimeout(r, durationMs)); return; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(L.width, L.height);
  const cv = renderer.domElement;
  cv.className = 'shuffle-3d';
  Object.assign(cv.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '5' });
  document.body.append(cv);

  const scene = new Scene();
  const cx = L.center.x + L.center.w / 2, cy = L.center.y + L.center.h / 2;
  const cam = new OrthographicCamera(-L.width / 2, L.width / 2, L.height / 2, -L.height / 2, -2000, 2000);
  cam.position.set(cx, -cy, 0);
  cam.rotation.x = 0.28;
  scene.add(new AmbientLight(0xffffff, 1.5));
  const sun = new DirectionalLight(0xffffff, 1.4); sun.position.set(-200, 300, 600); scene.add(sun);

  const geo = new BoxGeometry(1, 1, 1);
  const ivory = new MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.55 });
  const back = new MeshStandardMaterial({ color: new Color(backColor), roughness: 0.5 });
  // face down: the back on top (+z, toward the camera), ivory sides
  const mesh = new InstancedMesh(geo, [ivory, ivory, ivory, ivory, back, ivory], SHUFFLE_TILES);
  scene.add(mesh);
  const dummy = new Object3D();

  // the 68 stacks before anything is drawn, two tiles each
  const stacks = wallStacks({ ...wall, liveCount: 122, doraIndicators: [] as never[] }, L, false);
  const spots = stacks.flatMap(st => {
    const horiz = st.seat === 0 || st.seat === 2;
    const along = horiz ? st.rect.w : st.rect.h, across = horiz ? st.rect.h : st.rect.w;
    const h = along * 0.75;
    return [0, 1].map(layer => ({ spot: { x: st.rect.x + st.rect.w / 2, y: st.rect.y + st.rect.h / 2, z: h / 2 + layer * h, yaw: horiz ? 0 : Math.PI / 2 }, along: along * 0.94, across: across * 0.96, h, floor: h / 2 }));
  });
  const radius = Math.max(20, (L.walls[0].y - cy) * 0.82);

  const start = performance.now();
  const size0 = `${window.innerWidth}x${window.innerHeight}`;
  await new Promise<void>(resolve => {
    const frame = () => {
      // the phone turned (the table moved under it): end now rather than land the tiles in the old places
      if (`${window.innerWidth}x${window.innerHeight}` !== size0) { resolve(); return; }
      const t = Math.min(1, (performance.now() - start) / durationMs);
      spots.forEach((s, i) => {
        const p = shufflePose(i, t, s.spot, { x: cx, y: cy }, radius, s.floor);
        dummy.position.set(p.x, -p.y, p.z);
        dummy.rotation.set(0, 0, -p.yaw);
        dummy.scale.set(s.along, s.across, s.h * 0.98);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, cam);
      if (t < 1) requestAnimationFrame(frame); else resolve();
    };
    requestAnimationFrame(frame);
  });
  // the 2D walls appear underneath while this fades away
  cv.style.transition = 'opacity .3s';
  cv.style.opacity = '0';
  setTimeout(() => { cv.remove(); geo.dispose(); ivory.dispose(); back.dispose(); mesh.dispose(); renderer.forceContextLoss(); renderer.dispose(); }, 320);
}
