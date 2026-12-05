import { describe, expect, it } from 'vitest';
import { formatDuration, formatTime, parseTime } from './time';

describe('#23 tidsfält', () => {
  it.each([
    ['83', 83_000],
    ['83.5', 83_500],
    ['83,5', 83_500],
    ['1:23', 83_000],
    ['1:23.4', 83_400],
    ['1:23,4', 83_400],
    [' 0:05 ', 5_000],
  ])('#23 "%s" ger %i ms', (input, ms) => {
    expect(parseTime(input)).toBe(ms);
  });

  it.each(['', 'abc', '1:75', '-3', '1:2:3'])('#23 "%s" är ogiltigt', (input) => {
    expect(parseTime(input)).toBeNull();
  });

  it('#23 tider visas som m:ss med tiondelar och valt decimaltecken', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(83_450)).toBe('1:23.4');
    expect(formatTime(5_000, ',')).toBe('0:05,0');
  });

  it('#23 visad tid går att läsa tillbaka', () => {
    for (const ms of [0, 100, 59_900, 61_000, 754_300]) expect(parseTime(formatTime(ms))).toBe(ms);
  });

  it('#23 låtlängd visas som m:ss', () => {
    expect(formatDuration(225_000)).toBe('3:45');
    expect(formatDuration(9_400)).toBe('0:09');
  });
});
