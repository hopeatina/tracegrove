import { describe, expect, it } from 'vitest';
import { Conflict } from '../src/core/errors.ts';
import { lookupCursor, lookupOffset } from '../src/core/lookupCursor.ts';

const snapshot = 'snapshot:one';
const filter = 'a'.repeat(64);

describe('lookup cursor helpers', () => {
  it('preserves an offset through a cursor round trip', () => {
    const cursor = lookupCursor(snapshot, filter, 17);

    expect(lookupOffset(cursor, snapshot, filter)).toBe(17);
  });

  it('uses offset zero when no cursor is provided', () => {
    expect(lookupOffset(undefined, snapshot, filter)).toBe(0);
  });

  it('rejects a cursor from another snapshot with Conflict', () => {
    const cursor = lookupCursor(snapshot, filter, 3);

    expect(() => lookupOffset(cursor, 'snapshot:two', filter)).toThrow(Conflict);
  });

  it('rejects a cursor from another filter with Conflict', () => {
    const cursor = lookupCursor(snapshot, filter, 3);

    expect(() => lookupOffset(cursor, snapshot, 'b'.repeat(64))).toThrow(Conflict);
  });

  it('rejects a damaged cursor with Conflict', () => {
    expect(() => lookupOffset('not-a-valid-cursor', snapshot, filter)).toThrow(Conflict);
  });

  it('rejects an oversized cursor with Conflict', () => {
    expect(() => lookupOffset('a'.repeat(1025), snapshot, filter)).toThrow(Conflict);
  });
});
