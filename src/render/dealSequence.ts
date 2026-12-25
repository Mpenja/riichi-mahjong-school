import type { Seat } from '../engine/tiles';
import type { Wall } from '../engine/wall';

export type DealStep = 'shuffle' | 'dice' | 'wallsRise' | 'breakWall' | 'flipDora' | 'dealHands';
export interface TimedStep { step: DealStep; at: number; duration: number; seat?: Seat }

const RING_ORDER: Seat[] = [0, 3, 2, 1];

/** Which seat's wall holds dead-wall stack `deadIdx` (0 = next to the break). */
export function deadWallSeat(breakSide: Seat, breakStack: number, deadIdx: number): Seat {
  const ring = (RING_ORDER.indexOf(breakSide) * 17 + breakStack - 1 - deadIdx + 68) % 68;
  return RING_ORDER[Math.floor(ring / 17)];
}

/** The auto-table deal, step by step (spec 6.3). */
/** `shuffle`: the first hand of a game — the tiles swirl and build the walls (instead of the walls rising), then the dice. */
/** The shuffle that builds the walls opens a new game once: its first hand, not in lessons, and not when a saved game is picked back up. */
export function opensWithShuffle(o: { handIndex: number; inLesson: boolean; resumed: boolean }): boolean {
  return o.handIndex === 0 && !o.inLesson && !o.resumed;
}

export function dealTimeline(wall: Pick<Wall, 'breakSide' | 'breakStack'>, reducedMotion: boolean, opts: { shuffle?: boolean } = {}): TimedStep[] {
  const steps: [DealStep, number, Seat?][] = [
    ...(opts.shuffle ? [['shuffle', 4300]] as [DealStep, number][] : [['dice', 1100], ['wallsRise', 1300]] as [DealStep, number][]),
    ...(opts.shuffle ? [['dice', 1100]] as [DealStep, number][] : []),
    ['breakWall', 500, wall.breakSide],
    ['flipDora', 450, deadWallSeat(wall.breakSide, wall.breakStack, 2)],
    ['dealHands', 1400],
  ];
  let at = 0;
  return steps.map(([step, d, seat]) => {
    const s: TimedStep = { step, at: reducedMotion ? 0 : at, duration: reducedMotion ? 0 : d, ...(seat !== undefined ? { seat } : {}) };
    at += d;
    return s;
  });
}

export interface DealStage {
  setDice(d: [number, number] | null | 'hidden'): void;   // 'hidden': no dice on the screen yet (the opening shuffle)
  setWalls(visible: boolean): void;
  setDeadSlid(slid: boolean, doraShown: boolean): void;
  setHandsShown(n: number): void;     // tiles per seat shown so far (0..13+)
  rise3d(durationMs: number): Promise<void>;
  shuffle3d?(durationMs: number): Promise<void>;
  sfx?(id: 'dice' | 'wallRise' | 'deadWallSlide' | 'shuffle'): void;
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Plays the auto-table deal on a stage (the renderer) following dealTimeline. */
export async function playDeal(stage: DealStage, wall: Pick<Wall, 'breakSide' | 'breakStack' | 'dice'>, reducedMotion: boolean, opts: { shuffle?: boolean } = {}): Promise<void> {
  const tl = dealTimeline(wall, reducedMotion, { shuffle: !!opts.shuffle && !!stage.shuffle3d });
  if (reducedMotion) {
    stage.setDice(wall.dice); stage.setWalls(true); stage.setDeadSlid(true, true); stage.setHandsShown(14);
    return;
  }
  stage.setHandsShown(0); stage.setWalls(false); stage.setDeadSlid(false, false);
  for (const s of tl) {
    switch (s.step) {
      case 'dice': {
        stage.sfx?.('dice');
        const rolls = 9;
        for (let i = 0; i < rolls; i++) {
          stage.setDice([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)] as [number, number]);
          await wait(s.duration / (rolls + 2));
        }
        stage.setDice(wall.dice);
        await wait((s.duration * 2) / (rolls + 2));
        break;
      }
      case 'shuffle':
        stage.setDice('hidden');
        await stage.shuffle3d!(s.duration);
        stage.sfx?.('wallRise');
        stage.setWalls(true);
        break;
      case 'wallsRise':
        stage.sfx?.('wallRise');
        await stage.rise3d(s.duration);
        stage.setWalls(true);
        break;
      case 'breakWall':
        stage.sfx?.('deadWallSlide');
        await wait(s.duration / 2);
        stage.setDeadSlid(true, false);
        await wait(s.duration / 2);
        break;
      case 'flipDora':
        stage.setDeadSlid(true, true);
        await wait(s.duration);
        break;
      case 'dealHands':
        for (const n of [4, 8, 12, 13, 14]) { stage.setHandsShown(n); await wait(s.duration / 5); }
        break;
    }
  }
}
