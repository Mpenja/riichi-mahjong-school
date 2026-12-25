import type { Seat } from '../engine/tiles';
import type { Rect } from './layout';
import type { Action } from '../engine/round';
import type { TermId } from '../explain/terms';
import type { TileKind } from '../engine/tiles';

export type HitTarget = { kind: 'discard'; seat: Seat; index: number; rect: Rect } | { kind: 'handTile'; tileId: number } | { kind: 'action'; action: Action } | { kind: 'term'; termId: TermId } | { kind: 'tile'; tileKind: TileKind };

const same = (a: Action, b: Action) => JSON.stringify(a) === JSON.stringify(b);

/** Accepts exactly one valid human action per offer; everything else is ignored. */
export class InputGate {
  private resolve: ((a: Action) => void) | null = null;
  private legal: Action[] = [];
  private riichiArmed = false;
  private listeners = new Set<() => void>();

  get pending(): boolean { return this.resolve !== null; }
  get armed(): boolean { return this.riichiArmed; }
  get offered(): Action[] { return this.legal; }

  offer(legal: Action[]): Promise<Action> {
    this.legal = legal;
    this.riichiArmed = false;
    const p = new Promise<Action>(res => { this.resolve = res; });
    this.emit();
    return p;
  }

  /** Tile ids that may be discarded with a riichi declaration. */
  riichiTiles(): number[] {
    return this.legal.flatMap(a => (a.type === 'discard' && a.riichi ? [a.tileId] : []));
  }

  armRiichi(on: boolean): void {
    if (!this.pending) return;
    this.riichiArmed = on && this.riichiTiles().length > 0;
    this.emit();
  }

  tap(t: HitTarget): void {
    if (!this.resolve || t.kind === 'term' || t.kind === 'tile' || t.kind === 'discard') return;
    let chosen: Action | undefined;
    if (t.kind === 'handTile') {
      chosen = this.legal.find(a => a.type === 'discard' && a.tileId === t.tileId && !!a.riichi === this.riichiArmed);
    } else {
      chosen = this.legal.find(a => same(a, t.action));
    }
    if (!chosen) return;
    const res = this.resolve;
    this.resolve = null;
    this.legal = [];
    this.riichiArmed = false;
    this.emit();
    res(chosen);
  }

  /** Withdraw the current offer without choosing (a lesson was closed). */
  cancel(): void {
    this.resolve = null;
    this.legal = [];
    this.riichiArmed = false;
    this.emit();
  }

  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  private emit() { this.listeners.forEach(cb => cb()); }
}
