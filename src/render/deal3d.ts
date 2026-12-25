import { AmbientLight, BoxGeometry, Color, DirectionalLight, InstancedMesh, MeshStandardMaterial, Object3D, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { TableLayout } from './layout';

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
  await new Promise<void>(resolve => {
    const frame = () => {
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
  geo.dispose(); mat.dispose(); renderer.dispose();
}
