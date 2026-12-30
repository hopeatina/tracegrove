import { describe, expect, it } from 'vitest';
import { durationWords } from '../src/authoring/durationWords.ts';

describe('Run times in plain words', () => {
  it('shows tenths of a second under a minute and drops a trailing ".0"', () => {
    expect([0, 49, 50, 1000, 4200, 4249, 59_900].map(durationWords)).toEqual(['0s', '0s', '0.1s', '1s', '4.2s', '4.2s', '59.9s']);
  });
  it('shows whole minutes and seconds from a minute, leaving out zero seconds', () => {
    expect([60_000, 65_000, 65_400, 65_500, 3_599_000].map(durationWords)).toEqual(['1m', '1m 5s', '1m 5s', '1m 6s', '59m 59s']);
  });
  it('shows whole hours and minutes from an hour, leaving out zero minutes', () => {
    expect([3_600_000, 3_629_000, 3_630_000, 7_380_000, 90_000_000].map(durationWords)).toEqual(['1h', '1h', '1h 1m', '2h 3m', '25h']);
  });
  it('never shows a full unit of the smaller kind when rounding reaches the next range', () => {
    expect([59_949, 59_950, 3_599_499, 3_599_500, 7_199_999].map(durationWords)).toEqual(['59.9s', '1m', '59m 59s', '1h', '2h']);
  });
  it('refuses negative, infinite and not-a-number input', () => {
    for (const ms of [-1, -0.001, Infinity, -Infinity, NaN]) expect(() => durationWords(ms)).toThrow(RangeError);
  });
});
