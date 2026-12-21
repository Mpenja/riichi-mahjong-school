import { Texture } from 'pixi.js';
import { svgDataUri, tileBackSvg, tileFaceSvg } from './tileArt';

/** Rasterizes the SVG tile art once into textures (crisp at device resolution). */
export class TextureBank {
  private faces = new Map<string, Texture>();
  private backs = new Map<string, Texture>();
  constructor(private scale = Math.min(4, Math.max(2, Math.ceil((globalThis.devicePixelRatio ?? 2) * 1.5)))) {}

  private async raster(svg: string): Promise<Texture> {
    const img = new Image();
    img.decoding = 'async';
    img.src = svgDataUri(svg);
    await img.decode().catch(() => new Promise(r => { img.onload = r; }));
    const c = document.createElement('canvas');
    c.width = 60 * this.scale; c.height = 80 * this.scale;
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return Texture.from(c);
  }

  async load(backColors: string[]): Promise<void> {
    const jobs: Promise<void>[] = [];
    for (const back of backColors) for (let k = 0; k < 34; k++) for (const red of [false, true]) {
      if (red && ![4, 13, 22].includes(k)) continue;
      const key = `${k}${red ? 'r' : ''}${back}`;
      if (!this.faces.has(key)) jobs.push(this.raster(tileFaceSvg(k, red, back)).then(t => { this.faces.set(key, t); }));
    }
    for (const c of backColors) if (!this.backs.has(c)) jobs.push(this.raster(tileBackSvg(c)).then(t => { this.backs.set(c, t); }));
    await Promise.all(jobs);
  }

  /** A face-up tile of the set whose backs are `back` (its edge shows that colour). */
  face(kind: number, red: boolean, back: string): Texture { return this.faces.get(`${kind}${red ? 'r' : ''}${back}`) ?? Texture.WHITE; }
  back(color: string): Texture { return this.backs.get(color) ?? Texture.WHITE; }
}
