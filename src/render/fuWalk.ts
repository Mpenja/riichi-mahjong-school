import type { FuStep } from '../calc/fuSteps';
import type { FuRowId } from '../explain/fuSheet';
import { svgDataUri, tileFaceSvg } from './tileArt';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** "Show me how": the fu count one piece at a time. Resolves when closed. `onRow` opens that piece's row on the Fu tab. */
export function showFuWalk(steps: FuStep[], onRow?: (row: FuRowId) => void): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay fu-walk-overlay';
  let i = 0;
  const draw = () => {
    const s = steps[i], last = i === steps.length - 1;
    const tiles = s.tiles.length ? `<div class="mini-hand">${s.tiles.map(k => `<img alt="" src="${svgDataUri(tileFaceSvg(k, false))}">`).join('')}</div>` : '';
    const total = steps.some(x => x.fu > 0) ? `<div class="fw-total">${last ? 'Fu' : 'So far'}: ${s.running}</div>` : '';
    wrap.innerHTML = `<div class="panel fu-walk" role="dialog" aria-label="How the fu add up">
      <div class="fw-count">Step ${i + 1} of ${steps.length}</div>
      <h3>${esc(s.title)}</h3>${tiles}<p>${esc(s.text)}</p>${total}
      <div class="row">
        ${i > 0 ? '<button class="btn small" data-back>Back</button>' : ''}
        ${s.row && onRow ? '<button class="btn small ghost" data-row>See the fu list</button>' : ''}
        ${last ? '<button class="btn small" data-done>Done</button>' : '<button class="btn small" data-next>Next</button>'}
      </div></div>`;
  };
  draw();
  document.body.append(wrap);
  return new Promise(res => {
    wrap.addEventListener('click', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-back], [data-next], [data-done], [data-row]');
      if (!el) return;
      if (el.dataset.done !== undefined) { wrap.remove(); res(); return; }
      if (el.dataset.row !== undefined) { onRow?.(steps[i].row!); return; }
      i += el.dataset.next !== undefined ? 1 : -1;
      draw();
    });
  });
}
