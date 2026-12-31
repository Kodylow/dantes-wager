import { lineAt } from '../sim/book/deeds.ts';
import { poemLine } from '../story/verse.ts';
import { canto } from '../teach/cantos.ts';
import { h } from './dom.ts';
import { cite } from './verses.ts';
import { contents, findLines, indexLines, type Place, type Reading } from './book-reader.ts';

export function readerButton(label: string, click: () => void) {
  return h('button', { type: 'button', 'data-key': label, click }, label);
}

/** Keep the index open at the chosen result while the page turns beside it. */
export function bookIndex(list: HTMLElement, levels: string[], total: (level: string) => number, reading: Reading, jump: (p: Place) => void) {
  const modes = ['Chapters', 'Cantos', 'Find', 'Marks'] as const;
  let mode: typeof modes[number] = 'Chapters';
  const panel = h('div', { class: 'reader-panel' });
  const tabs = h('nav', { 'aria-label': 'Look through the Book', class: 'reader-bar' },
    ...modes.map(m => readerButton(m, () => { mode = m; show(); })));
  let rows: ReturnType<typeof indexLines> | undefined;
  const hits = h('div', { class: 'reader-rows' });
  const status = h('p', { class: 'reader-note', role: 'status' });
  const search = h('textarea', { rows: 1, maxlength: 100, spellcheck: false, wrap: 'off',
    'aria-label': 'Find a written line', placeholder: 'Words or a line such as 3.9' });
  function result(p: Place, label: string, text: string, key: string) {
    return h('button', { type: 'button', 'data-key': key, class: 'reader-link', click: () => jump(p) },
      h('small', {}, label), text);
  }
  function passage(p: Place) {
    const at = lineAt(p.level, p.offset)!;
    return result(p, cite([at.canto, at.line, at.line]), poemLine(at.canto, at.line) ?? '', 'line-' + at.canto + '-' + at.line);
  }
  function find() {
    const query = search.value.trim();
    const found = query ? findLines(rows ??= indexLines(levels, total), query) : [];
    status.textContent = !query ? 'Search the lines you have written.' : found.length === 0 ? 'No written lines match.' :
      found.length === 1 ? 'One matching line' : found.length.toLocaleString('en') + ' matching lines';
    hits.replaceChildren();
    hits.scrollTop = 0;
    // A common word can match thousands of lines. Only create controls as needed.
    function batch(start: number) {
      const end = start + 24;
      const buttons = found.slice(start, end).map(passage);
      hits.append(...buttons);
      if (start) buttons[0]?.focus();
      if (end < found.length) {
        const more = readerButton('More lines', () => { more.remove(); batch(end); });
        more.className = 'reader-link';
        hits.append(more);
      }
    }
    batch(0);
  }
  // A textarea keeps Q and E in the query when the pause menu uses them for tabs.
  search.addEventListener('input', () => {
    if (search.value.includes('\n')) search.value = search.value.replace(/\n+/g, ' ');
    find();
  });
  search.addEventListener('beforeinput', e => {
    if (e.inputType !== 'insertLineBreak' || e.isComposing) return;
    e.preventDefault();
    hits.querySelector('button')?.click();
  });
  function marks() {
    const visible = reading.visible(levels, total);
    panel.replaceChildren(h('p', { class: 'reader-note' }, visible.length ? 'Pages marked in this browser' : 'Choose Bookmark on a written page to keep it here.'),
      h('div', { class: 'reader-rows' }, ...visible.map(passage)));
  }
  function show() {
    for (const tab of tabs.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab.dataset.key === mode));
    if (mode === 'Chapters') panel.replaceChildren(list);
    if (mode === 'Marks') marks();
    if (mode === 'Find') {
      panel.replaceChildren(search, status, hits);
      search.focus();
      find();
    }
    if (mode === 'Cantos') {
      const entries = contents(levels, total);
      const complete = entries.filter(e => e.lines === e.of).length;
      panel.replaceChildren(h('p', { class: 'reader-note' }, complete + ' of 34 cantos complete'),
        h('div', { class: 'reader-rows' }, ...entries.map(e => {
          if (!e.lines) return h('p', { class: 'reader-note' }, 'Canto ' + e.canto + ' · Unwritten');
          return result(e, 'Canto ' + e.canto + ' · ' + e.lines + ' of ' + e.of, canto(e.canto)?.title ?? e.level, 'canto-' + e.canto);
        })));
    }
  }
  show();
  return { tabs, panel, updateMarks: () => { if (mode === 'Marks') marks(); } };
}

/** Directional menu navigation focuses buttons. Give a player without a wheel
 * access to the rest of a long passage or the deeds below the fold. */
export function readerColumn(content: HTMLElement, label: string) {
  const more = readerButton('More ' + label, () => {
    content.scrollTop = atEnd() ? 0 : content.scrollTop + Math.max(24, content.clientHeight - 42);
    caption();
  });
  more.hidden = true;
  more.className = 'reader-more';
  const column = h('div', { class: 'reader-column' }, content, more);
  const atEnd = () => content.scrollTop + content.clientHeight >= content.scrollHeight - 1;
  function caption() {
    more.textContent = (atEnd() ? '↑ Start of ' : '↓ More ') + label;
  }
  function measure() {
    // Measure the full available column, including the space a visible control
    // currently occupies. This keeps it from changing its own overflow test.
    more.hidden = content.scrollHeight <= column.clientHeight + 1;
    caption();
  }
  const sizing = new ResizeObserver(measure);
  sizing.observe(column);
  content.addEventListener('scroll', caption);
  return { column, refresh: () => requestAnimationFrame(measure) };
}
