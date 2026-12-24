/** A once-only celebration card for a first big hand (mangan and up) or graduation. Tap to continue. */
export function showFanfare(title: string, line: string): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay fanfare-wrap';
  const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  wrap.innerHTML = `<div class="panel fanfare" role="dialog" aria-label="${esc(title)}"><div class="burst" aria-hidden="true">🎉</div>
    <h2>${esc(title)}</h2><p>${esc(line)}</p><div class="row"><button class="btn">Wonderful!</button></div></div>`;
  document.body.append(wrap);
  return new Promise(res => wrap.querySelector('button')!.addEventListener('click', () => { wrap.remove(); res(); }));
}
