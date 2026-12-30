/** A length of time in milliseconds as short words for a report: "0s", "4.2s", "1m 5s", "2h 3m". Each range rounds to its
 *  smallest shown unit before the range is picked, so 59_960 reads "1m", never "60s". */
export function durationWords(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) throw new RangeError(`durationWords needs a finite, non-negative number of milliseconds, got ${ms}`);
  const tenths = Math.round(ms / 100);
  if (tenths < 600) return `${tenths / 10}s`;
  const seconds = Math.round(ms / 1000);
  if (seconds < 3600) return pair(Math.floor(seconds / 60), 'm', seconds % 60, 's');
  const minutes = Math.round(ms / 60_000);
  return pair(Math.floor(minutes / 60), 'h', minutes % 60, 'm');
}

const pair = (big: number, bigUnit: string, small: number, smallUnit: string) =>
  small === 0 ? `${big}${bigUnit}` : `${big}${bigUnit} ${small}${smallUnit}`;
