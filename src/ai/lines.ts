import { CAST, personalityById } from './personality';

/** What a character says out loud. First drafts — the owner edits these (see docs/teaching/cast-lines.md). */
export type LineEvent = 'riichi' | 'win' | 'dealtIn';

export const LINES: Record<string, Record<LineEvent, [string, string, string]>> = {
  enzo: {
    riichi: ['Riichi! What could go wrong?', 'Riichi! I feel lucky today!', 'Riichi! No turning back now!'],
    win: ['Ha! Told you it was my day!', 'Who needs defense when you win?', 'Fortune favours the brave!'],
    dealtIn: ['Thanks for that one! Grazie!', 'Oh, that was exactly my tile!', 'You walked right into it!'],
  },
  martina: {
    riichi: ['Riichi! Even I closed one up!', 'Riichi, for once. Watch out!', 'A riichi from me? Surprise!'],
    win: ['Fast and cheap, just how I like it!', 'Small win, big smile!', 'Quick one! Next hand!'],
    dealtIn: ['Got you! Speed wins again.', 'Ooh, thank you, that was quick!', 'Snapped it right up!'],
  },
  paolo: {
    riichi: ['Riichi! This one is going to be huge.', 'Riichi. Dreaming big today.', 'Riichi! Feel the dora coming?'],
    win: ['Finally! A big one comes home!', 'See? Patience pays... sometimes.', 'At last, the dream hand!'],
    dealtIn: ['That tile completes my masterpiece!', 'Sorry! That was a pricey one.', 'You fed my big hand. Grazie!'],
  },
  giulia: {
    riichi: ['Riichi... is that allowed for me?', 'Um, riichi. Please be gentle.', 'Riichi! I hope this is safe.'],
    win: ['Oh! I actually won one!', 'A win! I did not expect that.', 'Safe and sound, and a win too!'],
    dealtIn: ['Oh no, sorry! But... ron.', 'I was just waiting quietly!', 'Even careful players win sometimes!'],
  },
  lorenzo: {
    riichi: ['Riichi. Good wait, good odds.', 'Riichi. The numbers like me.', 'Riichi. Textbook shape.'],
    win: ['Efficient. Just as planned.', 'Good shape wins again.', 'Clean hand, clean win.'],
    dealtIn: ['A solid wait catches a tile.', 'You pushed. I was ready.', 'That tile was live. Ron.'],
  },
  bianca: {
    riichi: ['Riichi! Closed for once, how rare!', 'Riichi! Simples all the way!', 'Riichi! Fast, as always.'],
    win: ['Tanyao! All simples, all fun!', 'Fast hands never get old!', 'Done before you started!'],
    dealtIn: ['Too slow! All simples, ron!', 'Middle tiles are dangerous!', 'I called and called. Ron!'],
  },
  parigi: {
    riichi: ['Riichi. Only when it is safe.', 'Riichi. I checked twice.', 'Riichi. My nerves can take it.'],
    win: ['Careful play pays off.', 'Quiet, careful, and a win.', 'No risks taken. A win anyway.'],
    dealtIn: ['I waited where nobody looks.', 'You missed the warning signs.', 'Patience. Then ron.'],
  },
  francesca: {
    riichi: ['Riichi. As usual.', 'Riichi. Closed, calm, ready.', 'Riichi. I did not call a thing.'],
    win: ['Closed hand, riichi, done.', 'Patience is a yaku of its own.', 'Never called once. Lovely.'],
    dealtIn: ['I was in riichi, cara. Ron.', 'You saw the stick. Ron.', 'Riichi warns you for a reason.'],
  },
  gianluigi: {
    riichi: ['Riichi. Go big or go home.', 'Riichi. This one is worth it.', 'Riichi. Count the han later.'],
    win: ['Now THAT is a hand.', 'Big or nothing. Big today.', 'Worth the wait, wasn\'t it?'],
    dealtIn: ['I passed cheap wins for this.', 'Mangan at least. Sorry!', 'You found my big one. Ron.'],
  },
  eleonora: {
    riichi: ['Riichi... or am I bluffing?', 'Riichi. Try to read me.', 'Riichi. Guess my wait.'],
    win: ['You never saw it coming.', 'Quiet hands win loud.', 'Hidden all along.'],
    dealtIn: ['No riichi, no warning. Ron.', 'That suji was a trap.', 'You thought it was safe.'],
  },
  salvatore: {
    riichi: ['Riichi. Steady as ever.', 'Riichi. Let us see.', 'Riichi. Good time for it.'],
    win: ['A good, honest win.', 'Steady play, steady points.', 'Nothing fancy. It works.'],
    dealtIn: ['Calm and ready. Ron.', 'I had a feeling about that tile.', 'Sorry, friend. Ron.'],
  },
  rita: {
    riichi: ['Riichi, tesoro. Careful now.', 'Riichi. Nonna is ready.', 'Riichi. Choose your tiles wisely.'],
    win: ['Nonna still has it!', 'Sixty years of mahjong, caro.', 'I played this out in my head.'],
    dealtIn: ['Oh, tesoro. That one was mine.', 'Nonna saw that coming. Ron.', 'Next time, read the river.'],
  },
};

/** One of the three lines, chosen by seed (any integer). */
export function pickLine(id: string, e: LineEvent, seed: number): string {
  const lines = LINES[id][e];
  return lines[((Math.trunc(seed) % 3) + 3) % 3];
}

const EVENT_TITLE: Record<LineEvent, string> = { riichi: 'Declares riichi', win: 'Wins', dealtIn: 'Wins off your tile' };

/** The review document for the owner: every line, by character. */
export function castLinesMarkdown(): string {
  const out = ['# Cast lines', '', 'What each character says in a speech bubble (generated from `src/ai/lines.ts`; edit there).', ''];
  for (const c of CAST) {
    const p = personalityById(c.id);
    out.push(`## ${p.name} ${'★'.repeat(p.stars)}`, '', `_${p.style}_`, '');
    for (const e of ['riichi', 'win', 'dealtIn'] as const) {
      out.push(`**${EVENT_TITLE[e]}**`, '');
      for (const l of LINES[c.id][e]) out.push(`- ${l}`);
      out.push('');
    }
  }
  return out.join('\n');
}
