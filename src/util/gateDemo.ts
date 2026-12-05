export function showRaw(el: HTMLElement, html: string, a: number, b: number): void {
  el.innerHTML = html + String(a + b);
}
