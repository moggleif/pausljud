/** Otestad kod som ska sänka täckningen under golvet. */
export function untested(values: readonly number[]): number {
  let sum = 0;
  for (const value of values) {
    if (value > 0) sum += value;
    else if (value < -10) sum -= value;
    else sum += 1;
  }
  return values.length > 3 ? sum * 2 : sum;
}

export function alsoUntested(text: string): string {
  return text.length > 5 ? text.slice(0, 5) : text.padEnd(5, '.');
}

export function thirdUntested(a: number, b: number): number {
  if (a > b) return a - b;
  if (a < b) return b - a;
  return 0;
}
