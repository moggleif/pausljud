import { describe, expect, it } from 'vitest';
import { weakScore } from './mutationDemo';

describe('#92 tillfälligt svagt test', () => {
  it('#92 kör koden utan att kontrollera resultatet', () => {
    expect(typeof weakScore([1, 20, -20, 5])).toBe('number');
  });
});
