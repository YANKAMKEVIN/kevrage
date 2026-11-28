/** Petits utilitaires DOM typés. */

type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;

export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | false)[]): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== false) el.append(c);
  return el;
};

export const clear = (el: HTMLElement): void => {
  while (el.firstChild) el.removeChild(el.firstChild);
};

/** Navigation au clavier/manette entre les boutons visibles d'un écran. */
export const focusables = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), input, [data-focus]')).filter((e) => e.offsetParent !== null);

export const moveFocus = (root: HTMLElement, delta: number): void => {
  const list = focusables(root);
  if (!list.length) return;
  const i = list.indexOf(document.activeElement as HTMLElement);
  const n = i < 0 ? 0 : (i + delta + list.length) % list.length;
  list[n].focus();
};

export const fmtTime = (ticks: number): string => {
  const s = Math.floor(ticks / 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
