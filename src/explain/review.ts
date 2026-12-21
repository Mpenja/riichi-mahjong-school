import { YAKU_IDS, type YakuId } from '../engine/yaku';
import { GLOSSARY } from './glossary';
import { NEW_TERM_IDS, TERM_IDS } from './terms';
import { tileCard } from './tileCards';
import { valueLine } from './yakuValue';

const plain = (s: string) => s.replace(/\[\[(\w+)\|([^\]]+)\]\]/g, '$2');

/** Every card's text, for the owner to review. The app reads the same text (tests keep this file in step). */
export function cardsMarkdown(): string {
  const lines = ['# Term cards (review copy)', '', 'Generated from the app. Edit the wording here in chat and it will be changed in the app.', ''];
  const section = (title: string, ids: string[], extra: (id: string) => string = () => '') => {
    lines.push(`## ${title}`, '');
    for (const id of ids) {
      const t = GLOSSARY[id as keyof typeof GLOSSARY];
      lines.push(`**${t.kanji} · ${t.romaji} · ${t.english}**${extra(id)}${t.lessonId ? ` (lesson ${t.lessonId})` : ''}`, '', plain(t.body), '');
    }
  };
  section('New in stage 2', [...NEW_TERM_IDS]);
  section('Table and game terms', TERM_IDS.filter(id => !(NEW_TERM_IDS as readonly string[]).includes(id)));
  section('Yaku', YAKU_IDS, id => ` — ${valueLine(id as YakuId)}`);
  lines.push('## Tile cards (Everything level)', '');
  for (const k of [0, 4, 9, 18, 27, 31]) { const c = tileCard(k); lines.push(`**${c.kanji} · ${c.romaji} · ${c.english}**`, '', plain(c.body), ''); }
  return lines.join('\n');
}
