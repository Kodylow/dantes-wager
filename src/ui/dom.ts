type Kid = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | null | undefined | ((e: Event) => void)>;
/** Make an element. Attributes that are functions become listeners; `false` and `null` are left out. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (typeof v === 'function') e.addEventListener(k, v); else e.setAttribute(k, v === true ? '' : String(v)); }
  for (const c of kids) if (c) e.append(c); return e;
}
/** Decoration from our own SVG strings. Never pass outside text here. */
export function art(cls: string, svg: string): HTMLElement { const d = h('div', { class: cls, 'aria-hidden': 'true' }); d.innerHTML = svg; return d; }
