/** Tillfällig kod med ett svagt test, som ska sänka mutationspoängen under golvet. */
export function weakScore(values: readonly number[]): number {
  let total = 0;
  for (const value of values) {
    if (value > 10) total += value * 2;
    else if (value < -10) total -= value * 3;
    else total += value + 1;
  }
  return values.length > 3 ? total - 1 : total + 1;
}
